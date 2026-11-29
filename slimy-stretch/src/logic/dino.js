import { END_RADIUS, TILE } from './constants.js';
import { circleHitsDeadly, circleTouches, dist } from './collision.js';
import { BOOSTER_DIRS, outOfWorld, TileKind } from './level.js';
import { Slime } from './slime.js';

// Things in Dinosaur Valley, a prehistoric valley with a smoking volcano in
// the background, giant ferns, palm-like cycads and rocky cliffs.
//
// - Tar pits (def.tarPits) are sticky black tar. Stick to the tar and it
//   holds you still for a while; then you can stretch again, but only a
//   little way while you're still in the tar. It never hurts.
// - Geysers (def.geysers) bubble and steam for a moment, then blast hot water
//   straight up on a timer, and LAUNCH you up with it (like the factory's
//   steam vents). They never hurt.
// - Stomping dinosaurs (def.stompers) walk back and forth along the floor,
//   stopping for a moment at each end. Their big feet hurt if they step on
//   you (only while they're walking). Every footstep shakes the screen (just
//   for looks: it never knocks you loose).
// - Long-neck dinosaurs (def.longNecks) are friendly rides: they walk back
//   and forth along the floor, and their backs are floating islands you can
//   stick to and ride (see floatingPlatforms in sky.js). They never hurt, and
//   you can go under them, between their legs.
// - Giant ferns (def.ferns) have big leaves that are one-way platforms. Sit on
//   one and it bends down under you, then springs back and FLINGS you (like a
//   jack-in-the-box). They never hurt.
// - Lava from the volcano, water, crumbling rock ledges, quicksand and
//   swinging vines all work just like they do everywhere else.
// - Collect levels have you collect chunks of amber (P), with a tiny bug inside.

export const TAR_HOLD = 2; // stick to tar and you can't move for this long...
export const TAR_REACH = 0.5; // ...and then, still in the tar, you can only stretch this much

export const GEYSER_OFF = 3; // a geyser rests this long (bubbling for the last bit)...
export const GEYSER_WARN = 1; // ...bubbles and steams this long as a warning...
export const GEYSER_ON = 1.5; // ...then blasts this long
export const GEYSER_SPEED = 950; // it launches you up this fast (like a steam vent)
export const GEYSER_REACH = 3 * TILE; // the water reaches this high above the ground...
export const GEYSER_HALF = 16; // ...and is this wide (each side of the middle)
export const GEYSER_GRIP = 5; // you stick to the first sticky thing you hit
export const GEYSER_ENTER = END_RADIUS + 10; // (the level checker) touch the mouth this close

export const STOMPER_SPEED = 45; // stomping dinosaurs walk this fast...
export const STOMPER_PAUSE = 1.6; // ...and stop this long at each end of their walk
export const STOMPER_STEP = 0.55; // a footstep (THOOM!) this often while walking
export const STOMPER_HALF = 44; // they're this wide (each side of the middle)...
export const STOMPER_HEIGHT = 2.6 * TILE; // ...and this tall
export const STOMPER_FEET = TILE; // their feet and legs (this high off the floor) hurt

export const FERN_BEND = 0.6; // a fern leaf bends down under you this long...
export const FERN_SPEED = 1000; // ...then springs back and flings you this fast
export const FERN_GRIP = 5; // and you stick to the first sticky thing you hit
export const FERN_REST = 0.8; // then it waves about for this long before it can fling again
export const FERN_SINK = 14; // how far a leaf bends down (just for looks)

/** Where (from 0 to `period`) a repeating timer is at `time`. */
function cycle(time, period) {
  return ((time % period) + period) % period;
}

/**
 * Launch a slime from `from` at (vx, vy), sticking to the first sticky thing
 * it hits, and see where it ends up, using the real game physics. Returns
 * null if it lands somewhere deadly or falls out of the level.
 */
export function simulateLaunch(level, from, vx, vy, grip) {
  const slime = new Slime(from);
  slime.launch(from.x, from.y, vx, vy, grip);
  const dt = 1 / 60;
  for (let t = 0; t < 4; t += dt) {
    slime.update(dt, level);
    const p = slime.ends[0];
    if (circleHitsDeadly(level, p, END_RADIUS * 0.6) || outOfWorld(level, p)) {
      return null;
    }
    if (!slime.isFalling) {
      return { x: p.x, y: p.y };
    }
  }
  return null;
}

// ----------------------------------------------------------------- tar pits

const isTar = k => k === TileKind.TAR;

/** True if a slime end at `e` is touching sticky tar. */
export function touchingTar(level, e) {
  return circleTouches(level, e, END_RADIUS + 4, isTar);
}

// ------------------------------------------------------------------ geysers

/**
 * The geysers in a level (def.geysers): a hole in the ground at the bottom of
 * the empty cell `at` (on a floor) that blasts hot water straight up.
 */
export function dinoGeysers(def) {
  return (def.geysers || []).map((g, i) => {
    const [col, row] = g.at;
    const ground = (row + 1) * TILE;
    return {
      col,
      row,
      x: (col + 0.5) * TILE,
      ground,
      // Where the water launches you from, and what the level checker touches.
      y: ground - END_RADIUS - 2,
      on: g.on || GEYSER_ON,
      off: g.off || GEYSER_OFF,
      offset: g.offset ?? i * 1.3,
      speed: g.speed || GEYSER_SPEED,
    };
  });
}

/** Is a geyser resting ('off'), bubbling as a warning ('warn') or blasting ('on')? */
export function geyserState(geyser, time) {
  const t = cycle(time + geyser.offset, geyser.off + geyser.on);
  if (t < geyser.off - GEYSER_WARN) {
    return 'off';
  }
  return t < geyser.off ? 'warn' : 'on';
}

/** Is point `p` in a blasting geyser's column of water? */
export function inGeyser(geyser, p) {
  return (
    Math.abs(p.x - geyser.x) < GEYSER_HALF + END_RADIUS * 0.5 &&
    p.y < geyser.ground + 2 &&
    p.y > geyser.ground - GEYSER_REACH
  );
}

/** Where a geyser blasts a slime from its mouth (the level checker uses this). */
export function simulateGeyser(level, geyser) {
  return simulateLaunch(level, geyser, 0, -geyser.speed, GEYSER_GRIP);
}

// -------------------------------------------------------------------- ferns

/**
 * The giant ferns in a level (def.ferns): a leaf `width` cells wide (default
 * 2) in row `row` starting at `at`, that flings you `dir` (a direction like
 * boosters use, default 'up').
 */
export function dinoFerns(def) {
  return (def.ferns || []).map(f => {
    const [col, row] = f.at;
    const width = f.width || 2;
    const dir = f.dir || 'up';
    if (!BOOSTER_DIRS[dir]) {
      throw new Error(`${def.id}: unknown fern direction '${dir}'`);
    }
    const d = BOOSTER_DIRS[dir];
    const cells = [];
    for (let k = 0; k < width; k++) {
      cells.push({ col: col + k, row });
    }
    return {
      col,
      row,
      width,
      dir,
      cells,
      // The middle of the top of the leaf, where it flings you from...
      x: (col + width / 2) * TILE,
      y: row * TILE - END_RADIUS - 2,
      // ...this fast, this way.
      vx: d.x * FERN_SPEED,
      vy: d.y * FERN_SPEED,
    };
  });
}

/** Where a fern flings a slime (the level checker and the level tests use this). */
export function simulateFern(level, fern) {
  return simulateLaunch(level, fern, fern.vx, fern.vy, FERN_GRIP);
}

/**
 * Is a slime end at `p` sitting on top of a fern leaf? (Stuck to a one-way
 * platform, an end can be anywhere from just touching its top to halfway
 * sunk into it.)
 */
export function onFernLeaf(fern, p) {
  const top = fern.row * TILE;
  return (
    p.y > top - END_RADIUS - 8 &&
    p.y <= top + 1 &&
    p.x > fern.col * TILE - END_RADIUS * 0.7 &&
    p.x < (fern.col + fern.width) * TILE + END_RADIUS * 0.7
  );
}

/** The stuck ends of a slime sitting on top of a fern leaf. */
function endsOnLeaf(slime, fern) {
  if (slime.isFalling || slime.frozen) {
    return [];
  }
  return slime.ends.filter(e => e.state === 'stuck' && onFernLeaf(fern, e));
}

// ------------------------------------------------------- stomping dinosaurs

/** The stomping dinosaurs in a level (def.stompers), with where they walk. */
export function dinoStompers(def) {
  return (def.stompers || []).map(s => {
    const [col, row] = s.at;
    const to = s.to ?? col;
    const a = (col + 0.5) * TILE;
    const b = (to + 0.5) * TILE;
    return {
      col,
      row,
      to,
      from: Math.min(a, b),
      until: Math.max(a, b),
      home: a,
      floor: (row + 1) * TILE,
      speed: s.speed || STOMPER_SPEED,
    };
  });
}

/** Is point `p` (thickened by `r`) under the feet of a stomping dinosaur at `x`? */
export function underFoot(stomper, x, p, r = 0) {
  return (
    Math.abs(p.x - x) < STOMPER_HALF + r &&
    p.y > stomper.floor - STOMPER_FEET - r &&
    p.y < stomper.floor + r
  );
}

/** The cells a stomping dinosaur's feet stomp through (for the level tests). */
export function stomperCells(stomper) {
  const [c0, c1] = [stomper.col, stomper.to].sort((a, b) => a - b);
  const cells = [];
  for (let col = c0; col <= c1; col++) {
    cells.push({ col, row: stomper.row });
  }
  return cells;
}

// ---------------------------------------------------------------- DinoStuff

export class DinoStuff {
  constructor(level) {
    this.level = level;
    this.geysers = dinoGeysers(level.def).map(g => ({ ...g, state: 'off', blast: 0 }));
    this.ferns = dinoFerns(level.def).map(f => ({
      ...f,
      state: 'still', // 'bend' (with you on it), 'spring' (waving about after a fling)
      timer: 0,
      bend: 0, // how far it's bent down (0 to 1)
    }));
    this.stompers = dinoStompers(level.def).map(s => ({
      ...s,
      x: s.home,
      dir: s.home >= s.until ? -1 : 1,
      pause: 0,
      stepTimer: STOMPER_STEP,
      foot: 0, // which foot is down (for drawing)
      walk: 0, // how far it has walked (for drawing its legs)
    }));
    this.tar = 0; // seconds left being held by tar
    this.tarSlime = null; // the slime (or half) the tar is holding
    this.wasLoose = [false, false];
    this.inTar = false; // stuck in the tar (so you can't stretch far)
    this.onFern = null; // the fern bending under the slime
    this.time = 0;
    this.events = [];
  }

  /** Stuck in tar, you can only stretch a little way. */
  get reachScale() {
    return this.inTar ? TAR_REACH : 1;
  }

  /** Can dinosaurs step on the slime? (Not while something is carrying it.) */
  canHurt(slime) {
    return !slime.frozen;
  }

  /**
   * Advance everything. `time` is the level time (geysers run on it). Returns
   * 'stomp' if a stomping dinosaur stepped on the slime, otherwise null.
   */
  update(dt, slime, time = this.time + dt) {
    this.time = time;
    // Something else let go of the slime (like splitting in two): off the fern.
    if (this.onFern !== null && !slime.frozen) {
      this.ferns[this.onFern].state = 'still';
      this.onFern = null;
    }
    this.updateTar(dt, slime);
    this.updateFerns(dt, slime);
    this.updateGeysers(dt, slime);
    const pts = this.canHurt(slime) ? slime.bodyPoints(8) : [];
    return this.updateStompers(dt, pts);
  }

  // -------------------------------------------------------------- tar pits

  updateTar(dt, slime) {
    const settled = !slime.isFalling && !slime.frozen;
    this.inTar = settled && slime.ends.some(e => e.state === 'stuck' && touchingTar(this.level, e));
    if (this.tar > 0) {
      this.tar -= dt;
      // Knocked loose (or carried off): the tar lets go too.
      if (this.tarSlime === slime && !settled) {
        this.tar = 0;
      }
      if (this.tar <= 0) {
        this.release();
      }
    } else if (settled) {
      // Only a fresh stick (letting go of a stretch, or landing) gets caught,
      // not an end boinging back to the other one after a missed stretch.
      const caught = slime.ends.some(
        (e, i) => this.wasLoose[i] && e.state === 'stuck' && touchingTar(this.level, e)
      );
      if (caught) {
        this.tar = TAR_HOLD;
        this.tarSlime = slime;
        slime.glued = true;
        const e = slime.ends.find(end => touchingTar(this.level, end));
        this.events.push({ type: 'tar', x: e.x, y: e.y });
      }
    }
    this.wasLoose = slime.ends.map(e => !settled || e.state === 'held');
  }

  /** The tar lets go: you can stretch again (a little way). */
  release() {
    this.tar = 0;
    if (this.tarSlime) {
      this.tarSlime.glued = false;
      this.events.push({ type: 'tarFree' });
    }
    this.tarSlime = null;
  }

  /** How stuck in the tar the slime is, from 1 (just caught) to 0 (free). */
  get tarHold() {
    return Math.max(0, this.tar / TAR_HOLD);
  }

  // --------------------------------------------------------------- geysers

  updateGeysers(dt, slime) {
    for (const g of this.geysers) {
      const state = geyserState(g, this.time);
      if (state !== g.state) {
        g.state = state;
        if (state !== 'off') {
          this.events.push({ type: state === 'warn' ? 'geyserWarn' : 'geyserBlast', x: g.x });
        }
      }
      // The water shoots up fast, and sinks back down at the end.
      g.blast = state === 'on' ? Math.min(1, g.blast + dt * 6) : Math.max(0, g.blast - dt * 4);
      if (state !== 'on' || slime.isFalling || slime.frozen) {
        continue;
      }
      const end = slime.ends.find(e => inGeyser(g, e));
      if (end) {
        // WHOOSH! Up you go, sticking to the first sticky thing you hit. (The
        // hot water never hurts.)
        slime.launch(g.x, Math.min(end.y, g.y), 0, -g.speed, GEYSER_GRIP);
        this.events.push({ type: 'geyserLaunch', x: g.x, y: g.ground });
        return;
      }
    }
  }

  // ----------------------------------------------------------------- ferns

  updateFerns(dt, slime) {
    this.ferns.forEach((f, i) => {
      f.timer -= dt;
      if (f.state === 'still') {
        f.bend = Math.max(0, f.bend - dt * 4);
        // Sitting on the leaf (not in the middle of a stretch), it bends down...
        if (this.onFern === null && slime.heldIndex < 0 && endsOnLeaf(slime, f).length) {
          f.state = 'bend';
          f.timer = FERN_BEND;
          this.onFern = i;
          slime.holdAt(f.x, f.y);
          this.events.push({ type: 'fernBend', x: f.x, y: f.y });
        }
      } else if (f.state === 'bend') {
        f.bend = Math.min(1, 1 - f.timer / FERN_BEND);
        slime.holdAt(f.x, f.y + f.bend * FERN_SINK);
        if (f.timer <= 0) {
          // ...and springs back: BOING! Off you go.
          this.onFern = null;
          f.state = 'spring';
          f.timer = FERN_REST;
          slime.launch(f.x, f.y, f.vx, f.vy, FERN_GRIP);
          this.events.push({ type: 'fernFling', x: f.x, y: f.y });
        }
      } else if (f.state === 'spring') {
        f.bend = -Math.sin((f.timer / FERN_REST) * Math.PI * 3) * (f.timer / FERN_REST);
        if (f.timer <= 0) {
          f.state = 'still';
          f.bend = 0;
        }
      }
    });
  }

  // ---------------------------------------------------- stomping dinosaurs

  updateStompers(dt, pts) {
    let hurt = null;
    for (const s of this.stompers) {
      if (s.pause > 0) {
        s.pause -= dt;
        continue;
      }
      s.x += s.dir * s.speed * dt;
      s.walk += dt;
      if (s.x >= s.until || s.x <= s.from) {
        // At the end of its walk it stops for a moment, then turns around.
        s.x = Math.max(s.from, Math.min(s.until, s.x));
        s.dir = -s.dir;
        s.pause = STOMPER_PAUSE;
      }
      s.stepTimer -= dt;
      if (s.stepTimer <= 0) {
        // THOOM!
        s.stepTimer += STOMPER_STEP;
        s.foot = 1 - s.foot;
        this.events.push({ type: 'stomp', x: s.x, y: s.floor });
      }
      if (pts.some(p => underFoot(s, s.x, p, END_RADIUS * 0.6))) {
        hurt = 'stomp';
      }
    }
    return hurt;
  }

  // --------------------------------------------------------------- general

  /** After really dying: the dinosaurs go back to where they started. */
  resetAfterDeath() {
    for (const s of this.stompers) {
      s.x = s.home;
      s.dir = s.home >= s.until ? -1 : 1;
      s.pause = 0;
    }
    if (this.onFern !== null) {
      this.ferns[this.onFern].state = 'still';
    }
    this.onFern = null;
    this.release();
  }

  takeEvents() {
    const e = this.events;
    this.events = [];
    return e;
  }
}
