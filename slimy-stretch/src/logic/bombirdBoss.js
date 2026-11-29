import { END_RADIUS, TILE } from './constants.js';
import { dist } from './collision.js';
import { isPlatformKind, isSolidKind, tileAt } from './level.js';

// The Kitchen boss: the Fried Bombird, a big grumpy bird with a frying pan on
// its back. It flies back and forth along the top of its arena and drops
// EXPLOSIVE EGGS on you: when it's about to drop one it stops and squawks,
// and a shadow shows where the egg will land. The blast hurts.
//
// To hit it, climb the arena's platforms and get into the frying pan on its
// back (stretch an end into it). Down it goes! It crashes to the floor and
// gets squashed under its own frying pan (BONK!), and you're dropped back at
// the bottom of the arena. Then it wriggles out, puts on more armor and flies
// up again. Hit it 3 times to win (each hit is a checkpoint).
//
// - Phase 2: it wears a motorcycle helmet, and every so often the frying pan
//   turns on: it glows orange (and steams) as a warning, then it's red hot for
//   a few seconds. Getting into it while it's hot hurts. It cools down again
//   for longer than it's hot, every time.
// - Phase 3: it wears a chest plate too, and every other egg is a FRIED egg:
//   it splats where it lands and sits there for 15 seconds, sizzling. Touching
//   one hurts.
//
// When it's beaten it lays the last golden egg of the level, which opens the
// door.
//
// def.arena: { from: [col, row], to: [col, row], drop: [col, row] } is the
// rectangle it fights in (it flies between its sides, at the height of R,
// and crashes onto its floor); `drop` is where you're dropped after a hit.

export const BIRD_WIDTH = 2 * TILE; // its body, for drawing and crashing
export const BIRD_HEIGHT = 1.3 * TILE;
export const BIRD_SPEEDS = [0, 95, 115, 135]; // how fast it flies, in each phase
export const PAN_HALF = 52; // half the width of the frying pan on its back...
export const PAN_DEPTH = 28; // ...how deep it is...
export const PAN_RISE = 30; // ...and how far above its middle the bottom of the pan is
export const PAN_COOL = 6; // in phase 2 and 3 the pan is cool this long...
export const PAN_WARM = 1.5; // ...glows orange this long as a warning...
export const PAN_HOT = 3; // ...then it's red hot this long

export const EGG_RADIUS = 12;
export const EGG_GRAVITY = 900;
export const EGG_WARN = 0.7; // it stops and squawks this long before dropping an egg
export const EGG_EVERY = [0, 2.6, 2.2, 1.9]; // seconds between eggs, in each phase
export const EGG_AIM = 0.5 * TILE; // it drops one when it's about right over you
export const BLAST_RADIUS = 46; // an exploding egg hurts this close
export const BLAST_TIME = 0.45; // (how long the boom is drawn)
export const FRIED_TIME = 15; // a fried egg sits on the ground this long
export const FRIED_HALF = 26; // half the width of a fried egg
export const FRIED_THICK = 10; // how thick it is
const MAX_FRIED = 4;

const INTRO_TIME = 1.4; // squawking when you first come into its arena
const FALL_GRAVITY = 1800; // crashing down...
const CRUSH_TIME = 1.4; // ...and lying squashed under its pan this long...
const RISE_TIME = 1.6; // ...then wriggling out and flying back up
const RESPAWN_GRACE = 2.5; // after you lose a life it waits this long before dropping eggs

export class BombirdBoss {
  constructor(level) {
    this.level = level;
    const arena = level.def.arena || { from: [0, 0], to: [level.width - 1, level.height - 1] };
    const [c0, c1] = [arena.from[0], arena.to[0]].sort((a, b) => a - b);
    const [r0, r1] = [arena.from[1], arena.to[1]].sort((a, b) => a - b);
    this.arena = {
      left: c0 * TILE,
      right: (c1 + 1) * TILE,
      top: r0 * TILE,
      bottom: (r1 + 1) * TILE,
    };
    // R marks its middle; it flies at that height.
    this.homeX = level.robot.x;
    this.flyY = level.robot.y;
    this.minX = this.arena.left + BIRD_WIDTH * 0.6;
    this.maxX = this.arena.right - BIRD_WIDTH * 0.6;
    this.floorY = this.arena.bottom;
    const drop = arena.drop || [Math.floor((c0 + c1) / 2), r1];
    this.drop = { x: (drop[0] + 0.5) * TILE, y: (drop[1] + 0.5) * TILE };
    this.hp = 3;
    this.state = 'perch'; // napping until you come into the arena
    this.x = this.homeX;
    this.y = this.flyY;
    this.dir = -1;
    this.vy = 0;
    this.timer = 0;
    this.eggRest = 1.5;
    this.panTime = 0;
    this.panWas = 'cool';
    this.eggs = []; // falling eggs: { x, y, vy, fried }
    this.blasts = []; // explosions, just for drawing: { x, y, age }
    this.fried = []; // fried eggs sitting on the ground: { x, y, age }
    this.eggCount = 0;
    this.prize = null; // the golden egg it lays when it's beaten: { x, y }
    this.events = [];
  }

  get phase() {
    return Math.min(3, 4 - this.hp);
  }

  get defeated() {
    return this.hp <= 0;
  }

  get awake() {
    return this.state !== 'perch';
  }

  /** Is it wearing its motorcycle helmet (phase 2 on)? And its chest plate (phase 3)? */
  get helmet() {
    return this.phase >= 2 || (this.state === 'rise' && this.hp <= 2);
  }

  get armor() {
    return this.phase >= 3 || (this.state === 'rise' && this.hp <= 1);
  }

  /** The frying pan on its back, as a rectangle (the inside of the pan). */
  get pan() {
    const bottom = this.y - PAN_RISE;
    return {
      left: this.x - PAN_HALF,
      right: this.x + PAN_HALF,
      top: bottom - PAN_DEPTH,
      bottom,
    };
  }

  /** Is the pan 'cool', glowing as a warning ('warm') or 'hot'? Only from phase 2 on. */
  get panState() {
    if (this.phase < 2 || this.state !== 'fly') {
      return 'cool';
    }
    const t = this.panTime % (PAN_COOL + PAN_WARM + PAN_HOT);
    if (t < PAN_COOL) {
      return 'cool';
    }
    return t < PAN_COOL + PAN_WARM ? 'warm' : 'hot';
  }

  inArena(p) {
    const a = this.arena;
    return p.x >= a.left && p.x < a.right && p.y >= a.top && p.y < a.bottom;
  }

  /** Is point `p` (thickened by `r`) in the frying pan? */
  inPan(p, r = 0) {
    const pan = this.pan;
    return p.x > pan.left - r && p.x < pan.right + r && p.y > pan.top - r && p.y < pan.bottom + r;
  }

  /**
   * Advance the fight. Returns 'egg', 'fried' or 'pan' if the slime got
   * hurt, otherwise null.
   */
  update(dt, slime) {
    const pts = slime.frozen ? [] : slime.bodyPoints(8);
    this.blasts = this.blasts.filter(b => (b.age += dt) < BLAST_TIME);
    let hurt = this.updateEggs(dt, pts);
    hurt = this.updateFried(dt, pts) || hurt;
    switch (this.state) {
      case 'perch':
        if (!slime.frozen && this.inArena(slime.center)) {
          this.state = 'intro';
          this.timer = INTRO_TIME;
          this.events.push('wake');
        }
        break;
      case 'intro':
        this.timer -= dt;
        if (this.timer <= 0) {
          this.state = 'fly';
        }
        break;
      case 'fly':
      case 'windup':
        hurt = this.updateFlying(dt, slime, pts) || hurt;
        break;
      case 'tumble':
        this.updateTumble(dt, slime);
        break;
      case 'crushed':
        this.timer -= dt;
        if (this.timer <= 0) {
          this.state = 'rise';
          this.timer = RISE_TIME;
          this.events.push('rise');
        }
        break;
      case 'rise': {
        this.timer -= dt;
        const k = Math.max(0, this.timer / RISE_TIME);
        this.y = this.flyY + (this.floorY - BIRD_HEIGHT / 2 - this.flyY) * k * k;
        if (this.timer <= 0) {
          this.y = this.flyY;
          this.state = 'fly';
          this.eggRest = 1.5;
          this.panTime = 0;
        }
        break;
      }
      default:
        break;
    }
    return hurt;
  }

  // ---------------------------------------------------------------- flying

  updateFlying(dt, slime, pts) {
    const target = pts.length ? slime.center : null;
    if (this.phase >= 2) {
      this.panTime += dt;
      const pan = this.panState;
      if (pan !== this.panWas) {
        this.panWas = pan;
        this.events.push(pan === 'warm' ? 'panWarm' : pan === 'hot' ? 'panHot' : 'panCool');
      }
    }
    if (this.state === 'windup') {
      // Hovering and squawking: here comes an egg!
      this.timer -= dt;
      if (this.timer <= 0) {
        this.dropEgg();
        this.state = 'fly';
      }
    } else {
      this.x += this.dir * BIRD_SPEEDS[this.phase] * dt;
      if (this.x <= this.minX || this.x >= this.maxX) {
        this.x = Math.max(this.minX, Math.min(this.maxX, this.x));
        this.dir = -this.dir;
      }
      this.eggRest -= dt;
      const over = target && this.inArena(target) && Math.abs(target.x - this.x) < EGG_AIM;
      if (this.eggRest <= 0 && over && target.y > this.y) {
        this.state = 'windup';
        this.timer = EGG_WARN;
        this.events.push('squawk');
      }
    }
    // Did the slime get into the frying pan?
    const inPan = slime.ends.some(e => this.inPan(e, END_RADIUS * 0.5));
    if (!pts.length || !inPan) {
      return null;
    }
    if (this.panState === 'hot') {
      this.events.push('sizzle');
      return 'pan';
    }
    this.startTumble(slime);
    return null;
  }

  // ------------------------------------------------------------------ eggs

  /** Where an egg dropped at (x, y) lands: the top of the first floor (or platform) under it. */
  eggLanding(x, y) {
    const col = Math.floor(x / TILE);
    let row = Math.floor(y / TILE) + 1;
    while (row < this.level.height) {
      const kind = tileAt(this.level, col, row);
      if (isSolidKind(kind) || isPlatformKind(kind)) {
        return row * TILE;
      }
      row++;
    }
    return this.level.pixelHeight;
  }

  /** The egg it's about to drop (or dropping) lands here: for the shadow. */
  get aimSpot() {
    return this.state === 'windup' ? { x: this.x, y: this.eggLanding(this.x, this.y) } : null;
  }

  dropEgg() {
    this.eggCount++;
    // In phase 3, every other egg is a fried egg.
    const fried = this.phase >= 3 && this.eggCount % 2 === 0;
    this.eggs.push({ x: this.x, y: this.y + BIRD_HEIGHT / 2, vy: 60, fried });
    this.eggRest = EGG_EVERY[this.phase];
    this.events.push('drop');
  }

  updateEggs(dt, pts) {
    let hurt = null;
    for (const egg of this.eggs) {
      egg.vy = Math.min(900, egg.vy + EGG_GRAVITY * dt);
      const steps = Math.max(1, Math.ceil((egg.vy * dt) / 4));
      for (let i = 0; i < steps && !egg.gone; i++) {
        egg.y += (egg.vy * dt) / steps;
        const ground = this.eggLanding(egg.x, egg.y - EGG_RADIUS - 4);
        if (pts.some(p => dist(p, egg) < EGG_RADIUS + END_RADIUS * 0.6)) {
          // Right on you!
          egg.gone = true;
          if (egg.fried) {
            this.events.push('splat');
            hurt = 'fried';
          } else {
            hurt = this.explode(egg, pts) || hurt;
          }
        } else if (egg.y + EGG_RADIUS >= ground) {
          egg.gone = true;
          if (egg.fried) {
            this.landFried(egg.x, ground);
          } else {
            hurt = this.explode({ x: egg.x, y: ground - EGG_RADIUS }, pts) || hurt;
          }
        }
      }
      if (egg.y > this.level.pixelHeight + TILE) {
        egg.gone = true;
      }
    }
    this.eggs = this.eggs.filter(e => !e.gone);
    return hurt;
  }

  /** BOOM! Returns 'egg' if the slime was close enough to get hurt. */
  explode(at, pts) {
    this.blasts.push({ x: at.x, y: at.y, age: 0 });
    this.events.push('boom');
    return pts.some(p => dist(p, at) < BLAST_RADIUS) ? 'egg' : null;
  }

  /** A giant slime shot (Slime Jet) hit something: it pops any falling egg it touches. */
  shootEggs(shot) {
    let popped = false;
    for (const egg of this.eggs) {
      if (!egg.gone && dist(shot, egg) < EGG_RADIUS + (shot.r || 8) + 4) {
        egg.gone = true;
        popped = true;
        this.blasts.push({ x: egg.x, y: egg.y, age: 0, small: true });
        this.events.push('pop');
      }
    }
    this.eggs = this.eggs.filter(e => !e.gone);
    return popped;
  }

  landFried(x, y) {
    this.fried.push({ x, y, age: 0 });
    if (this.fried.length > MAX_FRIED) {
      this.fried.shift();
    }
    this.events.push('splat');
  }

  /** Is point `p` touching a fried egg? */
  onFried(f, p) {
    const dx = (p.x - f.x) / (FRIED_HALF + END_RADIUS * 0.6);
    const dy = (p.y - (f.y - FRIED_THICK / 2)) / (FRIED_THICK / 2 + END_RADIUS * 0.6);
    return dx * dx + dy * dy < 1;
  }

  updateFried(dt, pts) {
    let hurt = null;
    for (const f of this.fried) {
      f.age += dt;
      if (pts.some(p => this.onFried(f, p))) {
        hurt = 'fried';
      }
    }
    this.fried = this.fried.filter(f => f.age < FRIED_TIME);
    return hurt;
  }

  // -------------------------------------------------------------- the hit

  startTumble(slime) {
    this.state = 'tumble';
    this.vy = 0;
    this.eggs = [];
    this.fried = [];
    slime.holdAt(this.x, this.pan.bottom - 12);
    this.events.push('hit');
  }

  updateTumble(dt, slime) {
    this.vy += FALL_GRAVITY * dt;
    this.y += this.vy * dt;
    // You ride down in the pan.
    slime.holdAt(this.x, this.pan.bottom - 12);
    const lying = this.floorY - BIRD_HEIGHT / 2;
    if (this.y < lying) {
      return;
    }
    // CRASH! And down comes the frying pan on top of it: BONK!
    this.y = lying;
    this.hp--;
    this.events.push('crush');
    // You're dropped back at the bottom of the arena.
    slime.spawn(this.drop);
    if (this.hp <= 0) {
      this.state = 'defeated';
      this.prize = { x: this.x, y: this.floorY - TILE / 2 };
      this.events.push('defeated');
      return;
    }
    this.state = 'crushed';
    this.timer = CRUSH_TIME;
  }

  /**
   * After the slime really dies it keeps its damage (each hit is a
   * checkpoint), but flies back to where it started and waits a moment, and
   * the eggs are cleared away.
   */
  resetAfterSlimeDeath() {
    this.eggs = [];
    this.fried = [];
    if (this.state !== 'fly' && this.state !== 'windup') {
      return;
    }
    this.state = 'fly';
    this.x = this.homeX;
    this.y = this.flyY;
    this.eggRest = RESPAWN_GRACE;
    this.panTime = 0;
    this.panWas = 'cool';
  }

  takeEvents() {
    const e = this.events;
    this.events = [];
    return e;
  }
}
