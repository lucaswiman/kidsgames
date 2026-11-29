import { END_RADIUS, GRAVITY, MAX_FALL_SPEED, MAX_STRETCH } from './constants.js';
import { circleHitsDeadly, circleHitsSolid, dist, isTouchingSticky } from './collision.js';
import { gravityDir, outOfWorld } from './level.js';

// Slime shot: a reward for beating the crystal robot. The slime fires a blob
// of itself. Each blob out in the world makes the slime smaller and cuts its
// reach by 25%. Blobs stick to the first sticky thing they hit (or fall until
// they do). A blob that lands in water or lava, or falls out of the level,
// comes right back. Touch a blob to soak it back up.
//
// While Slime Jet is on (see slimeJet.js) the slime fires GIANT shots
// instead: as many as you like, they don't make the slime any smaller, and
// they leave nothing behind (they go splat and vanish on the first thing
// they hit). They still do what a normal shot does on the way: power slime
// machines, wake sleeping clouds, delete viruses, flip crabs...

export const MAX_BLOBS = 3;
export const BLOB_RADIUS = 8;
export const BLOB_SPEED = 800;
const REACH_PER_BLOB = 0.25;
const ABSORB_DELAY = 0.4; // seconds before a new blob can be soaked back up
export const GIANT_RADIUS = 18;
export const GIANT_SPEED = 950;
const GIANT_GRAVITY = 0.3; // giant shots fly much straighter
const GIANT_LIFE = 2.5; // a giant shot that hits nothing is gone after this long
const SPLAT_TIME = 0.08; // a giant shot sits splatted this long, then vanishes

export class SlimeShots {
  constructor() {
    this.blobs = [];
    this.events = [];
  }

  /** The blobs that are really bits of the slime (not giant Slime Jet shots). */
  get mine() {
    return this.blobs.filter(b => !b.giant);
  }

  get count() {
    return this.mine.length;
  }

  /**
   * How far the slime can stretch with this many blobs out. `lost` is extra
   * blobs missing for other reasons (a seagull ate them).
   */
  reach(lost = 0) {
    return MAX_STRETCH * Math.max(0.25, 1 - REACH_PER_BLOB * (this.count + lost));
  }

  /** How big the slime looks (1 = full size). */
  size(lost = 0) {
    return Math.max(0.46, 1 - 0.18 * (this.count + lost));
  }

  /** Can another blob be fired, with `lost` blobs already missing? */
  canFire(lost = 0) {
    return this.count + lost < MAX_BLOBS;
  }

  /** Fire a blob from `from` toward `toward`. Returns false if 3 are already out. */
  fire(from, toward, lost = 0) {
    if (!this.canFire(lost)) {
      return false;
    }
    const d = dist(from, toward) || 1;
    this.blobs.push({
      x: from.x,
      y: from.y,
      vx: ((toward.x - from.x) / d) * BLOB_SPEED,
      vy: ((toward.y - from.y) / d) * BLOB_SPEED,
      state: 'flying',
      age: 0,
    });
    this.events.push('shoot');
    return true;
  }

  /** Fire a GIANT shot (Slime Jet): there's no limit, and it doesn't shrink the slime. */
  fireGiant(from, toward) {
    const d = dist(from, toward) || 1;
    this.blobs.push({
      x: from.x,
      y: from.y,
      vx: ((toward.x - from.x) / d) * GIANT_SPEED,
      vy: ((toward.y - from.y) / d) * GIANT_SPEED,
      state: 'flying',
      age: 0,
      giant: true,
      r: GIANT_RADIUS,
    });
    this.events.push('giantShoot');
  }

  /**
   * Move the blobs. `onHit(blob)` is called while a blob is flying, so the
   * game can let it knock down stalactites.
   */
  update(dt, level, slime, onHit = () => {}) {
    for (const b of this.blobs) {
      b.age += dt;
      if (b.giant) {
        this.updateGiant(b, dt, level, onHit);
        continue;
      }
      if (b.state === 'flying' || b.state === 'falling') {
        this.moveBlob(b, dt, level);
        if (b.state === 'flying') {
          onHit(b);
        }
      }
      if (circleHitsDeadly(level, b, BLOB_RADIUS) || outOfWorld(level, b)) {
        // Lost in water, lava or off the screen: it comes right back.
        b.gone = true;
        this.events.push('return');
        continue;
      }
      const touching = slime.ends.some(e => dist(e, b) < END_RADIUS + BLOB_RADIUS + 4);
      if (b.state === 'stuck' && b.age > ABSORB_DELAY && touching && !slime.frozen) {
        b.gone = true;
        this.events.push('absorb');
      }
    }
    this.blobs = this.blobs.filter(b => !b.gone);
  }

  /** A giant shot flies until it hits something, goes splat, and vanishes. */
  updateGiant(b, dt, level, onHit) {
    if (b.state === 'splat') {
      b.splat += dt;
      b.gone = b.splat >= SPLAT_TIME;
      return;
    }
    if (b.state !== 'flying') {
      // (Something used it up, like a slime machine it powered.)
      b.gone = true;
      return;
    }
    b.vy = Math.min(MAX_FALL_SPEED, b.vy + GRAVITY * GIANT_GRAVITY * gravityDir(level) * dt);
    const steps = Math.max(1, Math.ceil((Math.hypot(b.vx, b.vy) * dt) / 3));
    for (let i = 0; i < steps; i++) {
      const next = { x: b.x + (b.vx * dt) / steps, y: b.y + (b.vy * dt) / steps };
      if (circleHitsSolid(level, next, b.r)) {
        b.state = 'splat';
        b.splat = 0;
        this.events.push('giantSplat');
        break;
      }
      b.x = next.x;
      b.y = next.y;
    }
    if (b.state === 'flying') {
      onHit(b);
    }
    if (circleHitsDeadly(level, b, BLOB_RADIUS) || outOfWorld(level, b) || b.age > GIANT_LIFE) {
      b.gone = true;
      this.events.push('giantPoof');
    }
  }

  moveBlob(b, dt, level) {
    // Blobs fall whichever way is down (a gravity switch can flip it).
    if (gravityDir(level) > 0) {
      b.vy = Math.min(MAX_FALL_SPEED, b.vy + GRAVITY * dt);
    } else {
      b.vy = Math.max(-MAX_FALL_SPEED, b.vy - GRAVITY * dt);
    }
    const steps = Math.max(1, Math.ceil((Math.hypot(b.vx, b.vy) * dt) / 3));
    for (let i = 0; i < steps; i++) {
      const nx = b.x + (b.vx * dt) / steps;
      const ny = b.y + (b.vy * dt) / steps;
      if (circleHitsSolid(level, { x: nx, y: ny }, BLOB_RADIUS)) {
        if (isTouchingSticky(level, { x: nx, y: ny }, BLOB_RADIUS, 2)) {
          b.state = 'stuck';
          this.events.push('splat');
          return;
        }
        // Not sticky (ice): stop sideways and slide down until something sticky.
        b.vx = 0;
        b.state = 'falling';
        if (circleHitsSolid(level, { x: b.x, y: ny }, BLOB_RADIUS)) {
          // Resting on top of something slippery: just sit there.
          b.vy = 0;
          b.state = 'stuck';
          return;
        }
        b.y = ny;
      } else {
        b.x = nx;
        b.y = ny;
      }
    }
  }

  /** Everything comes back (for example when the level restarts). */
  reset() {
    this.blobs = [];
  }

  takeEvents() {
    const e = this.events;
    this.events = [];
    return e;
  }
}
