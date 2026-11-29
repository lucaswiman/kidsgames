import { END_RADIUS } from './constants.js';
import { circleHitsSolid, isTouchingSticky, platformLanding } from './collision.js';
import { gravityDir } from './level.js';

// Slime Jet: the reward for beating the Fried Bombird. Tap 🚀 and for 10
// seconds the slime is a jetpack: it sprays slime down to fly up (hold ⬆, the
// up arrow or space), and steers left and right (◀ ▶ or the arrow keys). Let
// go of ⬆ and it sinks gently. When it wears off, gravity comes back: you
// stay stuck if you're touching something sticky, otherwise you fall. Then
// it needs 20 seconds to rest.
//
// While it's on, tapping anywhere fires a GIANT slime shot (see
// slimeShot.js): as many as you like, they never make you smaller, and they
// leave nothing behind.
//
// - You can still get hurt while you fly (it isn't Mega Slime!). Getting hurt
//   stops the jet (and its rest time starts).
// - It can't be used while you're in pieces (bring them together first),
//   while you're Mega Slime, or while something is holding or carrying you.
//   Mega Slime can't start while you're jetting either.
// - Your size (double, regular, half) stays the same; a jetting slime is
//   just a little ball with a jetpack.
//
// Slime Jet is never needed to finish a level (the level checker doesn't use it).

export const JET_TIME = 10;
export const JET_COOLDOWN = 20;
export const JET_THRUST = 2600; // holding ⬆ pushes you up this hard (pixels per second per second)
export const JET_GRAVITY = 700; // while jetting, gravity is gentler...
export const JET_RISE = 400; // ...you go up at most this fast...
export const JET_SINK = 240; // ...and sink at most this fast
export const JET_SIDE = 330; // steering left and right, at most this fast...
export const JET_STEER = 1900; // ...speeding up this hard...
export const JET_BRAKE = 1400; // ...and slowing down this hard when you let go

export class SlimeJet {
  constructor() {
    this.state = 'ready'; // 'ready' (or resting, see cooldown) or 'jet'
    this.cooldown = 0;
    this.timeLeft = 0;
    this.x = 0;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.input = { left: false, right: false, up: false };
    this.spray = 0; // just for looks: how hard it's spraying right now (0 to 1)
    this.events = [];
  }

  get active() {
    return this.state === 'jet';
  }

  get ready() {
    return !this.active && this.cooldown <= 0;
  }

  /**
   * Turn on the jet for `slime`. Returns true if it worked (false if it's
   * still resting, or the slime is being held, carried or glued down).
   */
  start(level, slime) {
    if (!this.ready || slime.frozen || slime.glued) {
      return false;
    }
    // Fly from the middle of the slime, or from its head if the middle is in a wall.
    let p = slime.center;
    if (circleHitsSolid(level, p, END_RADIUS)) {
      p = slime.ends[slime.lead];
    }
    this.state = 'jet';
    this.timeLeft = JET_TIME;
    this.x = p.x;
    this.y = p.y;
    const f = slime.falling;
    this.vx = f ? f.vx : 0;
    this.vy = f ? f.vy : 0;
    this.input = { left: false, right: false, up: false };
    this.park(slime);
    this.events.push('start');
    return true;
  }

  /** Count down the rest time. Call every frame, jetting or not. */
  tick(dt) {
    if (!this.active) {
      this.cooldown = Math.max(0, this.cooldown - dt);
    }
  }

  /**
   * Fly for a frame. Returns true on the frame Slime Jet wears off. (Call it
   * before the slime itself moves.)
   */
  update(dt, level, slime) {
    if (!this.active) {
      return false;
    }
    this.timeLeft -= dt;
    if (this.timeLeft <= 0) {
      this.end(level, slime);
      return true;
    }
    if (slime.frozen) {
      // Something's holding or carrying you (a claw, a tube...): go along with it.
      this.x = slime.center.x;
      this.y = slime.center.y;
      this.vx = 0;
      this.vy = 0;
      this.spray = 0;
      return false;
    }
    if (slime.falling) {
      // Something launched you (a spring, a toaster, a knock): fly off that way.
      this.x = slime.falling.x;
      this.y = slime.falling.y;
      this.vx = slime.falling.vx;
      this.vy = slime.falling.vy;
    }
    this.fly(dt, level);
    this.park(slime);
    return false;
  }

  fly(dt, level) {
    // Which way is up (a gravity switch can flip it).
    const down = gravityDir(level);
    const steer = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
    if (steer) {
      this.vx += steer * JET_STEER * dt;
    } else {
      const brake = Math.min(Math.abs(this.vx), JET_BRAKE * dt);
      this.vx -= Math.sign(this.vx) * brake;
    }
    this.vx = Math.max(-JET_SIDE, Math.min(JET_SIDE, this.vx));
    // Up and down, measured the way gravity pulls (+ is down).
    let fall = this.vy * down + (JET_GRAVITY - (this.input.up ? JET_THRUST : 0)) * dt;
    fall = Math.max(-JET_RISE, Math.min(JET_SINK, fall));
    this.vy = fall * down;
    this.spray += ((this.input.up ? 1 : 0.25) - this.spray) * Math.min(1, dt * 10);
    // Move in small steps, bumping into walls (one-way platforms only from above).
    const steps = Math.max(1, Math.ceil(((Math.abs(this.vx) + Math.abs(this.vy)) * dt) / 4));
    for (let i = 0; i < steps; i++) {
      const nx = this.x + (this.vx * dt) / steps;
      if (circleHitsSolid(level, { x: nx, y: this.y }, END_RADIUS)) {
        this.vx = 0;
      } else {
        this.x = nx;
      }
      const ny = this.y + (this.vy * dt) / steps;
      const platformY =
        this.vy > 0 && down > 0 ? platformLanding(level, this.x, this.y, ny, END_RADIUS) : null;
      if (platformY !== null) {
        this.y = platformY;
        this.vy = 0;
      } else if (circleHitsSolid(level, { x: this.x, y: ny }, END_RADIUS)) {
        this.vy = 0;
      } else {
        this.y = ny;
      }
    }
  }

  /** The slime rides along as a little ball at the jet (both ends right there). */
  park(slime) {
    slime.falling = null;
    slime.heldIndex = -1;
    for (const end of slime.ends) {
      end.x = this.x;
      end.y = this.y;
      end.state = 'stuck';
    }
  }

  /**
   * Slime Jet wears off (or you got hurt): gravity comes back. Touching
   * something sticky you stay stuck to it; otherwise you fall. Then it rests.
   */
  end(level, slime) {
    if (!this.active) {
      return;
    }
    this.state = 'ready';
    this.timeLeft = 0;
    this.cooldown = JET_COOLDOWN;
    this.input = { left: false, right: false, up: false };
    this.spray = 0;
    if (slime && !slime.frozen) {
      this.park(slime);
      if (!isTouchingSticky(level, { x: this.x, y: this.y }, END_RADIUS, 6)) {
        slime.knockLoose(this.vx * 0.5, 0);
      }
    }
    this.events.push('end');
  }

  takeEvents() {
    const e = this.events;
    this.events = [];
    return e;
  }
}
