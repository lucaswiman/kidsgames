import { END_RADIUS, TILE } from './constants.js';
import { circleHitsSolid, dist } from './collision.js';
import { isPlatformKind, isSolidKind, TileKind, tileAt } from './level.js';

// The Castle boss: THE DRAGON, a big green dragon in the throne room. He
// flies back and forth along the top of his arena, and he's too high up to
// reach by stretching (the arena's walls and ceiling are too slippery to
// climb). To hit him, use a CATAPULT on the arena floor to fling yourself
// onto him.
//
// His body is SOLID and STICKY: you can climb around on him like he's part
// of the castle, while he flies (ends stuck to him ride along). WHACK HIS
// BELLY (the soft yellow spot underneath: drag an end into it) and he roars,
// SHAKES you off (you fall back to the arena floor) and starts his next
// phase. Hit him 3 times to win (each hit is a checkpoint).
//
// - Phase 1: when he's right over you he takes a deep breath (his mouth
//   glows and smokes, as a warning), then breathes FIRE straight down. The
//   fire hurts.
// - Phase 2: he also ROARS (his eyes glow red and a target shows where he's
//   aiming), then SWOOPS down at that spot to EAT you. Being eaten hurts. Move
//   away while he's roaring! (He's too fast to grab onto while he swoops: use
//   a catapult.)
// - Phase 3: he wears a CHEST PLATE over his belly. The plate isn't sticky,
//   and you can't whack his belly through it: EAT the plate with your tongue
//   first, then whack the belly.
//
// When he's beaten he crashes down, dazed, and drops the last crown jewel of
// the level (the one he was hoarding), which opens the door.
//
// def.arena: { from: [col, row], to: [col, row] } is the rectangle he flies
// around in (between its sides, at the height of R); its floor is the bottom.

export const TORSO_HALF_W = 70; // his body (solid and sticky) is this wide each side of his middle...
export const TORSO_HALF_H = 28; // ...and this tall each side
export const HEAD_REACH = 34; // his head is this far in front of his body...
export const HEAD_RADIUS = 24; // ...this big (being in his mouth when he swoops hurts)
export const BELLY_HALF = 30; // the soft spot on his belly is this wide each side of his middle
export const PLATE_HALF = 36; // in phase 3 a chest plate this wide (each side)...
export const PLATE_THICK = 12; // ...and this thick covers his belly (solid, NOT sticky)
export const DRAGON_SPEEDS = [0, 70, 90, 110]; // how fast he flies, in each phase
export const RIDE_MARGIN = 7; // a stuck end this close to his body rides along with him

export const FIRE_INHALE = 1; // a deep breath (mouth glowing) this long as a warning...
export const FIRE_BREATH = 1.2; // ...then fire for this long
export const FIRE_EVERY = [0, 2.6, 3.2, 2.6]; // seconds between breaths, in each phase
export const FIRE_AIM = 0.6 * TILE; // he breathes when his mouth is about right over you
export const FIRE_TOP = 14; // the fire is this wide (each side) at his mouth...
export const FIRE_BOTTOM = 40; // ...and this wide where it hits the floor

export const SWOOP_EVERY = [0, 0, 6.5, 5.5]; // seconds between swoops (phase 2 on)
export const ROAR_TIME = 1.1; // he roars (and aims) this long before swooping...
export const SWOOP_TIME = 1.8; // ...then swoops down and back up this fast

const INTRO_TIME = 1.6; // roaring when you first come into his arena
const SHAKE_TIME = 1.2; // after a whack he shakes this long...
const RECOVER_TIME = 1.2; // ...then flies back up
const FALL_GRAVITY = 1800; // beaten, he crashes down
const RESPAWN_GRACE = 2.5; // after you lose a life he waits this long before breathing fire

export class DragonBoss {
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
    // R marks his middle; he flies at that height, keeping clear of the walls.
    this.homeX = level.robot.x;
    this.flyY = level.robot.y;
    const margin = TORSO_HALF_W + HEAD_REACH + HEAD_RADIUS;
    this.minX = this.arena.left + margin;
    this.maxX = this.arena.right - margin;
    this.floorY = this.arena.bottom;
    this.hp = 3;
    this.state = 'perch'; // napping in the air until you come into the arena
    this.x = this.homeX;
    this.y = this.flyY;
    this.dir = -1;
    this.vy = 0;
    this.timer = 0;
    this.fireRest = 1.5;
    this.swoopRest = SWOOP_EVERY[2];
    this.swoop = null; // { x0, bx, by, x1, target, ate }
    this.plate = false; // wearing his chest plate (phase 3, until you eat it)
    this.prize = null; // the crown jewel he drops when he's beaten: { x, y }
    this.events = [];
    // His body and chest plate, for the collision code (see collision.js).
    this.torso = { left: 0, top: 0, right: 0, bottom: 0, kind: TileKind.DRAGON };
    this.plateBody = { left: 0, top: 0, right: 0, bottom: 0, kind: TileKind.ICE };
    this.bodies = [];
    level.bodies = this.bodies;
    this.placeBody();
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

  /** Is he flying about (and doing his phase's attacks)? */
  get flying() {
    return ['fly', 'inhale', 'breathe', 'roar', 'swoop'].includes(this.state);
  }

  /** His head (where he eats you from). */
  get head() {
    const dip = this.state === 'swoop' ? 10 : -6;
    return { x: this.x + this.dir * (TORSO_HALF_W + HEAD_REACH), y: this.y + dip };
  }

  /** Where the fire comes out. */
  get mouth() {
    const h = this.head;
    return { x: h.x + this.dir * 8, y: h.y + 16 };
  }

  /** The soft spot under his belly. */
  get belly() {
    return { x: this.x, y: this.y + TORSO_HALF_H };
  }

  inArena(p) {
    const a = this.arena;
    return p.x >= a.left && p.x < a.right && p.y >= a.top && p.y < a.bottom;
  }

  /** Keep his body (and plate) where he is, for the collision code. */
  placeBody() {
    const t = this.torso;
    t.left = this.x - TORSO_HALF_W;
    t.right = this.x + TORSO_HALF_W;
    t.top = this.y - TORSO_HALF_H;
    t.bottom = this.y + TORSO_HALF_H;
    // While he's swooping (too fast to grab) or shaking you off (too wriggly)
    // you can't stick to him.
    const grabbable = this.state !== 'swoop' && this.state !== 'shake' && this.state !== 'recover';
    t.kind = grabbable ? TileKind.DRAGON : TileKind.ICE;
    const p = this.plateBody;
    p.left = this.x - PLATE_HALF;
    p.right = this.x + PLATE_HALF;
    p.top = t.bottom - 2;
    p.bottom = t.bottom + PLATE_THICK;
    this.bodies.length = 0;
    if (this.state === 'fall' || this.state === 'defeated') {
      return;
    }
    this.bodies.push(t);
    if (this.plate) {
      this.bodies.push(p);
    }
  }

  /** How far point `p` is from his body (0 inside it). */
  bodyDist(p) {
    let best = Infinity;
    for (const b of this.bodies) {
      const cx = Math.max(b.left, Math.min(p.x, b.right));
      const cy = Math.max(b.top, Math.min(p.y, b.bottom));
      best = Math.min(best, Math.hypot(p.x - cx, p.y - cy));
    }
    return best;
  }

  /** Which ends of the slime are stuck to him (so they ride along). */
  riders(slime) {
    if (slime.isFalling || slime.frozen) {
      return [false, false];
    }
    return slime.ends.map(e => e.state === 'stuck' && this.bodyDist(e) < END_RADIUS + RIDE_MARGIN);
  }

  /** Is the slime on him (an end stuck to him)? */
  ridden(slime) {
    return this.riders(slime).some(Boolean);
  }

  /**
   * Advance the fight. Returns 'fire' or 'eat' if the slime got hurt,
   * otherwise null.
   */
  update(dt, slime) {
    const pts = slime.frozen ? [] : slime.bodyPoints(8);
    const riding = this.riders(slime);
    const before = { x: this.x, y: this.y };
    let hurt = null;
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
      case 'inhale':
      case 'breathe':
      case 'roar':
      case 'swoop':
        hurt = this.updateFlying(dt, slime, pts, riding);
        break;
      case 'shake':
        this.timer -= dt;
        if (this.timer <= 0) {
          this.state = 'recover';
          this.timer = RECOVER_TIME;
          this.recoverFrom = this.y;
          this.events.push('recover');
        }
        break;
      case 'recover': {
        this.timer -= dt;
        const k = Math.max(0, this.timer / RECOVER_TIME);
        this.y = this.flyY + (this.recoverFrom - this.flyY) * k * k;
        if (this.timer <= 0) {
          this.y = this.flyY;
          this.state = 'fly';
          this.fireRest = 1.5;
          this.swoopRest = SWOOP_EVERY[this.phase] || 0;
        }
        break;
      }
      case 'fall': {
        this.vy += FALL_GRAVITY * dt;
        this.y += this.vy * dt;
        const lying = this.floorY - TORSO_HALF_H;
        if (this.y >= lying) {
          this.y = lying;
          this.state = 'defeated';
          this.events.push('crash');
        }
        break;
      }
      default:
        break;
    }
    this.placeBody();
    this.carry(slime, riding, this.x - before.x, this.y - before.y);
    this.pushOut(slime);
    if (this.flying && this.whacked(slime)) {
      this.hit(slime);
    }
    return hurt;
  }

  // ---------------------------------------------------------------- flying

  updateFlying(dt, slime, pts, riding) {
    const onHim = riding.some(Boolean);
    const target = pts.length && !onHim && this.inArena(slime.center) ? slime.center : null;
    this.fireRest -= dt;
    if (this.phase >= 2 && this.state === 'fly') {
      this.swoopRest -= dt;
    }
    let hurt = null;
    switch (this.state) {
      case 'fly': {
        this.x += this.dir * DRAGON_SPEEDS[this.phase] * dt;
        if (this.x <= this.minX || this.x >= this.maxX) {
          this.x = Math.max(this.minX, Math.min(this.maxX, this.x));
          this.dir = -this.dir;
        }
        const mouth = this.mouth;
        if (this.phase >= 2 && this.swoopRest <= 0 && target && !slime.isFalling) {
          // ROAR! Here he comes...
          this.state = 'roar';
          this.timer = ROAR_TIME;
          this.swoop = { target: { x: target.x, y: target.y } };
          this.events.push('roar');
        } else if (
          this.fireRest <= 0 &&
          target &&
          target.y > mouth.y &&
          Math.abs(target.x - mouth.x) < FIRE_AIM
        ) {
          // A deep breath...
          this.state = 'inhale';
          this.timer = FIRE_INHALE;
          this.events.push('inhale');
        }
        break;
      }
      case 'inhale':
        this.timer -= dt;
        if (this.timer <= 0) {
          // ...FWOOOSH!
          this.state = 'breathe';
          this.timer = FIRE_BREATH;
          this.events.push('fire');
        }
        break;
      case 'breathe':
        this.timer -= dt;
        if (pts.some(p => this.inFire(p, END_RADIUS * 0.6))) {
          hurt = 'fire';
        }
        if (this.timer <= 0) {
          this.state = 'fly';
          this.fireRest = FIRE_EVERY[this.phase];
        }
        break;
      case 'roar':
        this.timer -= dt;
        if (this.timer <= 0) {
          this.startSwoop();
        }
        break;
      case 'swoop':
        hurt = this.updateSwoop(dt, pts);
        break;
      default:
        break;
    }
    return hurt;
  }

  /** The fire coming down from his mouth, while he's breathing it: { x, top, bottom }. */
  get fire() {
    if (this.state !== 'breathe') {
      return null;
    }
    const m = this.mouth;
    return { x: m.x, top: m.y, bottom: this.groundBelow(m.x, m.y) };
  }

  /** Where something falling from (x, y) would land: the top of the first floor or platform. */
  groundBelow(x, y) {
    const col = Math.floor(x / TILE);
    for (let row = Math.floor(y / TILE) + 1; row < this.level.height; row++) {
      const kind = tileAt(this.level, col, row);
      if (isSolidKind(kind) || isPlatformKind(kind)) {
        return row * TILE;
      }
    }
    return this.level.pixelHeight;
  }

  /** Is point `p` (thickened by `r`) in his fire? */
  inFire(p, r = 0) {
    const f = this.fire;
    if (!f || p.y < f.top - r || p.y > f.bottom + r) {
      return false;
    }
    const k = Math.max(0, Math.min(1, (p.y - f.top) / Math.max(1, f.bottom - f.top)));
    return Math.abs(p.x - f.x) < FIRE_TOP + (FIRE_BOTTOM - FIRE_TOP) * k + r;
  }

  startSwoop() {
    const target = this.swoop.target;
    if (Math.abs(target.x - this.x) > 10) {
      this.dir = target.x > this.x ? 1 : -1;
    }
    const clampX = x => Math.max(this.minX, Math.min(this.maxX, x));
    const bx = clampX(target.x - this.dir * (TORSO_HALF_W + HEAD_REACH));
    const lowest = this.floorY - TORSO_HALF_H - 10;
    const by = Math.max(this.flyY, Math.min(lowest, target.y - 10));
    this.swoop = { target, x0: this.x, bx, by, x1: clampX(2 * bx - this.x), t: 0, ate: false };
    this.state = 'swoop';
    this.events.push('swoop');
  }

  updateSwoop(dt, pts) {
    const s = this.swoop;
    s.t += dt;
    const k = Math.min(1, s.t / SWOOP_TIME);
    const ease = u => u * u * (3 - 2 * u);
    this.x = k < 0.5 ? s.x0 + (s.bx - s.x0) * ease(k * 2) : s.bx + (s.x1 - s.bx) * ease(k * 2 - 1);
    this.y = this.flyY + (s.by - this.flyY) * Math.sin(Math.PI * k);
    let hurt = null;
    const head = this.head;
    if (!s.ate && pts.some(p => dist(p, head) < HEAD_RADIUS + END_RADIUS * 0.6)) {
      // CHOMP!
      s.ate = true;
      hurt = 'eat';
      this.events.push('chomp');
    }
    if (k >= 1) {
      this.y = this.flyY;
      this.state = 'fly';
      this.swoopRest = SWOOP_EVERY[this.phase];
      this.fireRest = Math.max(this.fireRest, 1);
    }
    return hurt;
  }

  // ------------------------------------------------- riding and bumping

  /** Ends stuck to him fly along with him (unless a wall is in the way). */
  carry(slime, riding, dx, dy) {
    if ((!dx && !dy) || !riding.some(Boolean)) {
      return;
    }
    const terrain = { ...this.level, bodies: null };
    const blocked = [false, false];
    slime.ends.forEach((e, i) => {
      if (!riding[i]) {
        return;
      }
      const next = { x: e.x + dx, y: e.y + dy };
      if (circleHitsSolid(terrain, next, END_RADIUS)) {
        blocked[i] = true;
      } else {
        e.x = next.x;
        e.y = next.y;
      }
    });
    if (blocked[0] && blocked[1]) {
      slime.knockLoose(0, 0);
      return;
    }
    // Stretched too far (or scraped off against a wall)? That end lets go.
    slime.ends.forEach((e, i) => {
      const other = slime.ends[1 - i];
      const tooFar = dist(e, other) > slime.reach && !riding[i] && e.state === 'stuck';
      if ((blocked[i] || tooFar) && other.state !== 'snapping') {
        e.state = 'snapping';
        slime.lead = 1 - i;
      }
    });
  }

  /**
   * Nothing can be inside him: an end he bumps into (or that falls into
   * him) gets pushed out to his surface.
   */
  pushOut(slime) {
    if (slime.frozen || !this.bodies.length) {
      return;
    }
    const terrain = { ...this.level, bodies: null };
    const points = slime.isFalling ? [slime.falling] : slime.ends;
    for (const p of points) {
      for (const b of this.bodies) {
        const out = pushOutOf(b, p, END_RADIUS);
        if (!out) {
          continue;
        }
        if (circleHitsSolid(terrain, out, END_RADIUS)) {
          // Squeezed between him and a wall: knocked loose.
          if (!slime.isFalling) {
            slime.knockLoose(0, 0);
          }
          return;
        }
        p.x = out.x;
        p.y = out.y;
      }
    }
    if (slime.isFalling) {
      for (const e of slime.ends) {
        e.x = slime.falling.x;
        e.y = slime.falling.y;
      }
    }
  }

  // ---------------------------------------------------------------- whack!

  /** Is an end of the slime being dragged (or boinging) into his belly? */
  whacked(slime) {
    if (this.plate || slime.isFalling || slime.frozen) {
      return false;
    }
    const b = this.belly;
    return slime.ends.some(
      e =>
        (e.state === 'held' || e.state === 'snapping') &&
        Math.abs(e.x - b.x) < BELLY_HALF + END_RADIUS * 0.5 &&
        e.y > b.y - 4 &&
        e.y < b.y + END_RADIUS + 8
    );
  }

  /** WHACK! He roars and shakes you off, and starts his next phase. */
  hit(slime) {
    this.hp--;
    this.swoop = null;
    this.events.push('hit');
    if (!slime.isFalling && !slime.frozen && this.nearBody(slime)) {
      const side = slime.center.x < this.x ? -1 : 1;
      slime.knockLoose(side * 260, -240);
    }
    if (this.hp <= 0) {
      this.state = 'fall';
      this.vy = 0;
      const x = Math.max(this.arena.left + TILE, Math.min(this.arena.right - TILE, this.x));
      this.prize = { x, y: this.floorY - TILE / 2 };
      this.events.push('defeated');
    } else {
      this.state = 'shake';
      this.timer = SHAKE_TIME;
      // In his last phase he puts on a chest plate.
      this.plate = this.phase >= 3;
    }
    this.placeBody();
  }

  /** Is any of the slime close to him (on him, or touching him)? */
  nearBody(slime) {
    return slime.ends.some(e => this.bodyDist(e) < END_RADIUS * 2.5);
  }

  /**
   * The tongue's tip at `tip` (radius `r`): if it touches his chest plate, he
   * loses it (GULP!). Returns true if the plate got eaten.
   */
  eatPlate(tip, r) {
    if (!this.plate || !this.flying) {
      return false;
    }
    const p = this.plateBody;
    const cx = Math.max(p.left, Math.min(tip.x, p.right));
    const cy = Math.max(p.top, Math.min(tip.y, p.bottom));
    if (Math.hypot(tip.x - cx, tip.y - cy) > r + 6) {
      return false;
    }
    this.plate = false;
    this.placeBody();
    this.events.push('plateEaten');
    return true;
  }

  /**
   * After the slime really dies he keeps his damage (each hit is a
   * checkpoint), but flies back to where he started and waits a moment, and
   * he puts his chest plate back on (in phase 3).
   */
  resetAfterSlimeDeath() {
    if (this.state === 'perch' || this.state === 'intro' || this.defeated) {
      return;
    }
    this.state = 'fly';
    this.x = this.homeX;
    this.y = this.flyY;
    this.swoop = null;
    this.fireRest = RESPAWN_GRACE;
    this.swoopRest = RESPAWN_GRACE + 2;
    this.plate = this.phase >= 3;
    this.placeBody();
  }

  takeEvents() {
    const e = this.events;
    this.events = [];
    return e;
  }
}

/**
 * If a circle at `p` (radius `r`) overlaps rectangle `b`, where it should be
 * pushed out to (just touching its surface); otherwise null.
 */
export function pushOutOf(b, p, r) {
  const cx = Math.max(b.left, Math.min(p.x, b.right));
  const cy = Math.max(b.top, Math.min(p.y, b.bottom));
  const d = Math.hypot(p.x - cx, p.y - cy);
  if (d >= r - 1) {
    return null;
  }
  if (d > 0) {
    return { x: cx + ((p.x - cx) / d) * (r + 0.5), y: cy + ((p.y - cy) / d) * (r + 0.5) };
  }
  // The middle is inside: out the nearest side.
  const sides = [
    { d: p.x - b.left, x: b.left - r - 0.5, y: p.y },
    { d: b.right - p.x, x: b.right + r + 0.5, y: p.y },
    { d: p.y - b.top, x: p.x, y: b.top - r - 0.5 },
    { d: b.bottom - p.y, x: p.x, y: b.bottom + r + 0.5 },
  ];
  sides.sort((a, c) => a.d - c.d);
  return { x: sides[0].x, y: sides[0].y };
}
