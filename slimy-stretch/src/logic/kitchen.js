import { END_RADIUS, TILE } from './constants.js';
import { dist } from './collision.js';
import { BOOSTER_DIRS, TileKind, tileAt } from './level.js';
import { simulateShot } from './warehouse.js';

// Things in the Kitchen, where the slime is TINY and everything else is a
// GIANT kitchen: counters as tall as cliffs, floor tiles as big as rooms, and
// appliances like buildings.
//
// - Stove burners (def.burners) take turns: off, then glowing orange as a
//   warning, then roaring blue flames. A hot burner hurts.
// - Blenders and mixers (def.blenders) rest, rattle as a warning, then whirl.
//   While they whirl they suck the slime toward them (gently far away, harder
//   up close, never so hard you can't stretch away), and getting sucked right
//   in hurts.
// - Rolling pins (def.rollingPins) roll back and forth along the counter,
//   stopping for a moment at each end, and flatten you if they roll over you.
// - A faucet (def.faucets) drips as a warning, then pours a stream of water
//   down into the sink below it and fills it up; when it turns off, the sink
//   drains again. The stream and the water both hurt, like all water.
// - A toaster (def.toasters) pops when you touch it: it launches you like a
//   spring pad, and the toast flies out and lands as a sticky platform (for
//   good).
// - A fridge (def.fridges) has slippery icy shelves inside (ice walls, I, in
//   the map) and a door that swings shut for a while, then open again. It
//   never shuts on you: it waits until you're out of the doorway.

export const BURNER_OFF = 3; // a burner is off this long...
export const BURNER_WARN = 1; // ...glows this long as a warning...
export const BURNER_ON = 2; // ...then is hot this long
export const BURNER_STAGGER = 1.4; // burners take turns, this far apart
export const FLAME_HEIGHT = 30; // the flames reach this far up from the stove top

export const BLENDER_IDLE = 3; // a blender rests this long...
export const BLENDER_WARN = 1; // ...rattles this long as a warning...
export const BLENDER_WHIRL = 3; // ...then whirls (and sucks) this long
export const BLENDER_STAGGER = 1.7;
export const PULL_RANGE = 3.5 * TILE; // a whirling blender pulls on you this far away...
export const SUCK_RADIUS = 0.75 * TILE; // ...and this close to the middle of its jar, you're in!
export const BLENDER_TUG = 70; // the end you're dragging gets pulled at most this far
export const BLENDER_PULL = 700; // how hard it pulls a falling slime (pixels per second per second)
export const JAR_HEIGHT = 1.8 * TILE; // how tall a blender (or mixer) stands

export const PIN_RADIUS = 18;
export const PIN_SPEED = 100;
export const PIN_REST = 1.5; // it stops and wobbles this long at each end (sneak past now!)

export const FAUCET_OFF = 4; // a faucet is off this long (the last bit of it dripping)...
export const FAUCET_WARN = 0.8; // ...drips this long as a warning...
export const FAUCET_ON = 3; // ...then pours this long, filling the sink...
export const FAUCET_DRAIN = 1.5; // ...which drains this fast once it's off
export const FAUCET_FILL = 1; // the sink fills up this many tiles above its water
export const STREAM_HALF = 10; // half the width of the stream of water
export const SPOUT_DROP = 14; // the water comes out this far below the top of the faucet's cell

export const TOASTER_SPEED = 1000;
export const TOASTER_ENTER = END_RADIUS + 18; // how close to a toaster you have to touch it
export const TOASTER_GRIP = 5; // like a spring pad, a fast launch always sticks to what it hits
export const TOASTER_REST = 1.5; // it can't pop again for this long
export const TOAST_FLY = 0.6; // the toast flies this long before it lands

export const FRIDGE_OPEN = 4; // a fridge door stays open this long...
export const FRIDGE_WARN = 0.7; // ...rattles this long as a warning...
export const FRIDGE_CLOSED = 3; // ...then stays shut this long

/** Where (from 0 to `period`) a repeating timer is at `time`. */
function cycle(time, period) {
  return ((time % period) + period) % period;
}

// ----------------------------------------------------------------- burners

/** The stove burners in a level (def.burners). */
export function kitchenBurners(def) {
  return (def.burners || []).map((b, i) => {
    const [col, row] = b.at;
    const width = b.width || 2;
    return {
      col,
      row,
      width,
      on: b.on || BURNER_ON,
      off: b.off || BURNER_OFF,
      offset: b.offset ?? i * BURNER_STAGGER,
      left: col * TILE,
      right: (col + width) * TILE,
      bottom: (row + 1) * TILE,
      top: (row + 1) * TILE - FLAME_HEIGHT,
    };
  });
}

/** Is a burner 'off', glowing as a warning ('warn') or hot ('on') at `time`? */
export function burnerState(burner, time) {
  const t = cycle(time + burner.offset, burner.off + burner.on);
  if (t < burner.off - BURNER_WARN) {
    return 'off';
  }
  return t < burner.off ? 'warn' : 'on';
}

/** Is point `p` (thickened by `r`) in a burner's flames? */
export function inFlames(burner, p, r = 0) {
  const dx = Math.max(burner.left + 4 - p.x, 0, p.x - (burner.right - 4));
  const dy = Math.max(burner.top - p.y, 0, p.y - burner.bottom);
  return dx * dx + dy * dy < r * r || (dx === 0 && dy === 0);
}

// ---------------------------------------------------------------- blenders

/** The blenders and mixers in a level (def.blenders). */
export function kitchenBlenders(def) {
  return (def.blenders || []).map((b, i) => {
    const [col, row] = b.at;
    const floor = (row + 1) * TILE;
    return {
      col,
      row,
      kind: b.kind === 'mixer' ? 'mixer' : 'blender',
      idle: b.idle || BLENDER_IDLE,
      whirl: b.whirl || BLENDER_WHIRL,
      offset: b.offset ?? i * BLENDER_STAGGER,
      floor,
      // The middle of its jar (or its mixing bowl): what sucks you in.
      x: (col + 0.5) * TILE,
      y: floor - JAR_HEIGHT * 0.45,
    };
  });
}

/** Is a blender resting ('idle'), rattling as a warning ('warn') or whirling ('whirl')? */
export function blenderState(blender, time) {
  const t = cycle(time + blender.offset, blender.idle + BLENDER_WARN + blender.whirl);
  if (t < blender.idle) {
    return 'idle';
  }
  return t < blender.idle + BLENDER_WARN ? 'warn' : 'whirl';
}

/**
 * How hard a whirling blender pulls something at `p`: a direction toward
 * its jar, times `k`, which grows from 0 at the edge of its range to 1 right
 * in the middle. (Gentle far away, so you can always stretch away.)
 */
export function blenderPull(blender, p) {
  const d = dist(blender, p);
  if (d >= PULL_RANGE || d < 1) {
    return { x: 0, y: 0, k: 0 };
  }
  const k = (1 - d / PULL_RANGE) ** 2;
  return { x: (blender.x - p.x) / d, y: (blender.y - p.y) / d, k };
}

// ------------------------------------------------------------ rolling pins

/** The rolling pins in a level (def.rollingPins), ready to roll. */
export function rollingPins(def) {
  return (def.rollingPins || []).map(p => {
    const y = (p.at[1] + 1) * TILE - PIN_RADIUS;
    const a = (p.at[0] + 0.5) * TILE;
    const b = (p.to + 0.5) * TILE;
    return { from: Math.min(a, b), to: Math.max(a, b), home: a, y, speed: p.speed || PIN_SPEED };
  });
}

// ----------------------------------------------------------------- faucets

/**
 * The faucets in a level (def.faucets), with where their water goes: it
 * falls straight down from the spout until it hits something. If that's
 * water (W), that's the sink: the run of water cells it lands in, which
 * fills up `fill` tiles while the faucet pours.
 */
export function kitchenFaucets(level) {
  return (level.def.faucets || []).map((f, i) => {
    const [col, row] = f.at;
    let r = row;
    while (r < level.height && tileAt(level, col, r) === TileKind.EMPTY) {
      r++;
    }
    let sink = null;
    if (tileAt(level, col, r) === TileKind.WATER) {
      let c0 = col;
      let c1 = col;
      while (tileAt(level, c0 - 1, r) === TileKind.WATER) {
        c0--;
      }
      while (tileAt(level, c1 + 1, r) === TileKind.WATER) {
        c1++;
      }
      sink = { from: c0, to: c1, row: r, left: c0 * TILE, right: (c1 + 1) * TILE, y: r * TILE };
    }
    return {
      col,
      row,
      x: (col + 0.5) * TILE,
      top: row * TILE + SPOUT_DROP,
      floor: r * TILE, // where the stream stops when the sink is empty
      sink,
      fill: f.fill || FAUCET_FILL,
      on: f.on || FAUCET_ON,
      off: f.off || FAUCET_OFF,
      offset: f.offset || i * 1.9,
    };
  });
}

/**
 * What a faucet is doing at `time`: 'off', 'drip' (about to pour) or 'on',
 * and how full its sink is (`fill`, from 0 to 1): it fills up while the
 * faucet pours and drains once it's off.
 */
export function faucetState(faucet, time) {
  const t = cycle(time + faucet.offset, faucet.off + faucet.on);
  if (t >= faucet.off) {
    return { state: 'on', fill: (t - faucet.off) / faucet.on };
  }
  const fill = Math.max(0, 1 - t / FAUCET_DRAIN);
  return { state: t >= faucet.off - FAUCET_WARN ? 'drip' : 'off', fill };
}

/** The top of the water in a faucet's sink when it's this full (or null with no sink). */
export function sinkSurface(faucet, fill) {
  return faucet.sink ? faucet.sink.y - fill * faucet.fill * TILE : null;
}

/**
 * The cells a sink's water can rise into (above its water cells). The level
 * checker treats them as water, since the sink can be full when you get there.
 */
export function sinkCells(faucet) {
  const cells = [];
  if (!faucet.sink) {
    return cells;
  }
  for (let k = 1; k <= Math.ceil(faucet.fill); k++) {
    for (let col = faucet.sink.from; col <= faucet.sink.to; col++) {
      cells.push({ col, row: faucet.sink.row - k });
    }
  }
  return cells;
}

// ---------------------------------------------------------------- toasters

/** The toasters in a level (def.toasters), aimed, with where their toast lands. */
export function kitchenToasters(def) {
  return (def.toasters || []).map(t => {
    const [col, row] = t.at;
    const dir = t.dir || 'up';
    if (!BOOSTER_DIRS[dir]) {
      throw new Error(`${def.id}: unknown toaster direction '${dir}'`);
    }
    const toast = t.toast ? { col: t.toast[0], row: t.toast[1], width: t.width || 2 } : null;
    return {
      col,
      row,
      x: (col + 0.5) * TILE,
      y: (row + 0.5) * TILE,
      dir,
      angle: Math.atan2(BOOSTER_DIRS[dir].y, BOOSTER_DIRS[dir].x),
      toast,
    };
  });
}

/** The cells a toaster's toast lands in (it's a platform there for good). */
export function toastCells(toaster) {
  const cells = [];
  if (toaster.toast) {
    for (let k = 0; k < toaster.toast.width; k++) {
      cells.push({ col: toaster.toast.col + k, row: toaster.toast.row });
    }
  }
  return cells;
}

/** The toast lands: its cells become sticky toast. */
export function landToast(level, toaster) {
  for (const c of toastCells(toaster)) {
    level.tiles[c.row][c.col] = TileKind.TOAST;
  }
}

/** Pop! from a toaster and see where the slime sticks (or null). */
export function simulateToaster(level, toaster) {
  return simulateShot(level, toaster, toaster.angle, 4, TOASTER_SPEED, TOASTER_GRIP);
}

// ----------------------------------------------------------------- fridges

/**
 * The fridges in a level (def.fridges): { from, to } is the inside of the
 * fridge (its shelves are ice walls in the map), and `door` says which side
 * it opens on: the column just outside the inside on that side is the
 * doorway, where the door is when it's shut.
 */
export function kitchenFridges(def) {
  return (def.fridges || []).map(f => {
    const [c0, c1] = [f.from[0], f.to[0]].sort((a, b) => a - b);
    const [r0, r1] = [f.from[1], f.to[1]].sort((a, b) => a - b);
    const side = f.door === 'left' ? -1 : 1;
    const doorCol = side < 0 ? c0 - 1 : c1 + 1;
    const cells = [];
    for (let row = r0; row <= r1; row++) {
      cells.push({ col: doorCol, row });
    }
    return {
      left: c0 * TILE,
      right: (c1 + 1) * TILE,
      top: r0 * TILE,
      bottom: (r1 + 1) * TILE,
      c0,
      c1,
      r0,
      r1,
      side,
      doorCol,
      cells,
      open: f.open || FRIDGE_OPEN,
      closed: f.closed || FRIDGE_CLOSED,
      offset: f.offset || 0,
    };
  });
}

/** Is cell (col, row) inside a fridge (for drawing its shelves frosty)? */
export function inFridge(fridges, col, row) {
  return fridges.some(f => col >= f.c0 && col <= f.c1 && row >= f.r0 && row <= f.r1);
}

// ------------------------------------------------------------- KitchenStuff

export class KitchenStuff {
  constructor(level) {
    this.level = level;
    this.burners = kitchenBurners(level.def).map(b => ({ ...b, state: 'off' }));
    this.blenders = kitchenBlenders(level.def).map(b => ({ ...b, state: 'idle', spin: 0 }));
    this.pins = rollingPins(level.def).map(p => ({
      ...p,
      x: p.home,
      dir: p.home >= p.to ? -1 : 1,
      pause: 0,
      spin: 0,
    }));
    this.faucets = kitchenFaucets(level).map(f => ({ ...f, state: 'off', fill: 0 }));
    this.toasters = kitchenToasters(level.def).map(t => ({
      ...t,
      rest: 0,
      popped: false, // has the toast come out yet?
      toastTime: -1, // how long the toast has been flying (-1: not yet)
    }));
    this.fridges = kitchenFridges(level.def).map(f => ({
      ...f,
      state: 'open', // then 'warn', 'closed', 'open'...
      timer: f.open - f.offset,
      swing: 1, // how far open the door is drawn (0 shut, 1 open)
    }));
    this.time = 0;
    this.events = [];
  }

  /** Can kitchen things get the slime? (Not inside a cannon or carried along.) */
  canHurt(slime) {
    return !slime.frozen;
  }

  /**
   * Whirling blenders tug on the end you're dragging (call once a frame,
   * before the slime moves, like the wind).
   */
  pullSlime(slime) {
    const end = slime.heldEnd;
    if (!end) {
      return;
    }
    for (const b of this.blenders) {
      if (b.state === 'whirl') {
        const pull = blenderPull(b, end);
        slime.wind.x += pull.x * pull.k * BLENDER_TUG;
        slime.wind.y += pull.y * pull.k * BLENDER_TUG;
      }
    }
  }

  /**
   * Advance everything. `time` is the level time (burners, blenders and
   * faucets run on it). Returns 'burner', 'blender', 'pin' or 'water' if the
   * slime got hurt, otherwise null.
   */
  update(dt, slime, time = this.time + dt) {
    this.time = time;
    const pts = this.canHurt(slime) ? slime.bodyPoints(8) : [];
    this.updateToasters(dt, slime);
    this.updateFridges(dt, slime);
    const burner = this.updateBurners(pts);
    const blender = this.updateBlenders(dt, slime, pts);
    const pin = this.updatePins(dt, pts);
    const water = this.updateFaucets(pts);
    return burner || blender || pin || water;
  }

  // -------------------------------------------------------------- burners

  updateBurners(pts) {
    let hurt = null;
    for (const b of this.burners) {
      const state = burnerState(b, this.time);
      if (state !== b.state) {
        b.state = state;
        if (state !== 'off') {
          this.events.push({ type: state === 'warn' ? 'burnerWarn' : 'burnerOn', x: b.left });
        }
      }
      if (state === 'on' && pts.some(p => inFlames(b, p, END_RADIUS * 0.6))) {
        hurt = 'burner';
      }
    }
    return hurt;
  }

  // ------------------------------------------------------------- blenders

  updateBlenders(dt, slime, pts) {
    let hurt = null;
    for (const b of this.blenders) {
      const state = blenderState(b, this.time);
      if (state !== b.state) {
        b.state = state;
        if (state !== 'idle') {
          this.events.push({ type: state === 'warn' ? 'blenderWarn' : 'whirl', x: b.x });
        }
      }
      b.spin += dt * (state === 'whirl' ? 30 : state === 'warn' ? 4 : 0);
      if (state !== 'whirl') {
        continue;
      }
      // A slime flying or falling past gets pulled in a little.
      if (slime.falling && !slime.frozen) {
        const pull = blenderPull(b, slime.falling);
        slime.falling.vx += pull.x * pull.k * BLENDER_PULL * dt;
        slime.falling.vy += pull.y * pull.k * BLENDER_PULL * dt;
      }
      if (pts.some(p => dist(p, b) < SUCK_RADIUS)) {
        hurt = 'blender';
      }
    }
    return hurt;
  }

  // --------------------------------------------------------- rolling pins

  /** Is the rolling pin `p` rolling right now (when it hurts)? */
  rolling(p) {
    return p.pause <= 0;
  }

  updatePins(dt, pts) {
    let hurt = null;
    for (const p of this.pins) {
      if (p.pause > 0) {
        p.pause -= dt;
        if (p.pause <= 0) {
          this.events.push({ type: 'pinGo', x: p.x });
        }
        continue;
      }
      const before = p.x;
      p.x += p.dir * p.speed * dt;
      if (p.x >= p.to || p.x <= p.from) {
        // Bonk! It bumps the end of its path and wobbles to a stop.
        p.x = Math.max(p.from, Math.min(p.to, p.x));
        p.dir = -p.dir;
        p.pause = PIN_REST;
        this.events.push({ type: 'pinStop', x: p.x });
      }
      p.spin += (p.x - before) / PIN_RADIUS;
      if (pts.some(q => dist(q, p) < PIN_RADIUS + END_RADIUS * 0.6)) {
        hurt = 'pin';
      }
    }
    return hurt;
  }

  // -------------------------------------------------------------- faucets

  /** Where a faucet's stream stops right now (the water in its sink, or the floor). */
  streamBottom(f) {
    return f.sink ? sinkSurface(f, f.fill) : f.floor;
  }

  updateFaucets(pts) {
    let hurt = null;
    for (const f of this.faucets) {
      const { state, fill } = faucetState(f, this.time);
      if (state !== f.state) {
        f.state = state;
        if (state !== 'off') {
          this.events.push({ type: state === 'drip' ? 'drip' : 'pour', x: f.x });
        }
      }
      f.fill = fill;
      const bottom = this.streamBottom(f);
      const inStream = p =>
        state === 'on' &&
        Math.abs(p.x - f.x) < STREAM_HALF + END_RADIUS * 0.6 &&
        p.y > f.top &&
        p.y < bottom;
      const inSink = p =>
        f.sink &&
        p.x > f.sink.left &&
        p.x < f.sink.right &&
        p.y + END_RADIUS * 0.6 > sinkSurface(f, fill) + 4 &&
        p.y < f.sink.y + TILE;
      if (pts.some(p => inStream(p) || inSink(p))) {
        hurt = 'water';
      }
    }
    return hurt;
  }

  // ------------------------------------------------------------- toasters

  updateToasters(dt, slime) {
    for (const t of this.toasters) {
      t.rest = Math.max(0, t.rest - dt);
      if (t.toastTime >= 0) {
        t.toastTime += dt;
        if (t.toastTime >= TOAST_FLY && !t.popped) {
          // The toast lands: a new platform!
          t.popped = true;
          landToast(this.level, t);
          this.events.push({ type: 'toast', x: t.x });
        }
      }
    }
    if (slime.isFalling || slime.frozen) {
      return;
    }
    const toaster = this.toasters.find(
      t => t.rest <= 0 && slime.ends.some(e => dist(e, t) < TOASTER_ENTER)
    );
    if (!toaster) {
      return;
    }
    // POP! Off you go, sticking to the first sticky thing you hit...
    const cos = Math.cos(toaster.angle);
    const sin = Math.sin(toaster.angle);
    slime.launch(
      toaster.x + cos * 30,
      toaster.y + sin * 30,
      cos * TOASTER_SPEED,
      sin * TOASTER_SPEED,
      TOASTER_GRIP
    );
    toaster.rest = TOASTER_REST;
    // ...and the toast flies out (the first time) and lands as a platform.
    if (toaster.toast && toaster.toastTime < 0) {
      toaster.toastTime = 0;
    }
    this.events.push({ type: 'pop', x: toaster.x, y: toaster.y });
  }

  // -------------------------------------------------------------- fridges

  /** Is any of the slime in a fridge's doorway (so the door has to wait)? */
  inDoorway(f, slime) {
    const left = f.doorCol * TILE - END_RADIUS;
    const right = (f.doorCol + 1) * TILE + END_RADIUS;
    return slime
      .bodyPoints(8)
      .some(p => p.x > left && p.x < right && p.y > f.top - END_RADIUS && p.y < f.bottom);
  }

  setDoor(f, kind) {
    for (const c of f.cells) {
      this.level.tiles[c.row][c.col] = kind;
    }
  }

  updateFridges(dt, slime) {
    for (const f of this.fridges) {
      f.timer -= dt;
      if (f.state === 'open' && f.timer <= 0) {
        f.state = 'warn';
        f.timer = FRIDGE_WARN;
        this.events.push({ type: 'fridgeWarn', x: f.doorCol * TILE });
      } else if (f.state === 'warn' && f.timer <= 0) {
        if (this.inDoorway(f, slime)) {
          // It never shuts on you: it waits until you're out of the way.
          f.timer = 0.2;
        } else {
          f.state = 'closed';
          f.timer = f.closed;
          this.setDoor(f, TileKind.FRIDGE_DOOR);
          this.events.push({ type: 'fridgeShut', x: f.doorCol * TILE });
        }
      } else if (f.state === 'closed' && f.timer <= 0) {
        f.state = 'open';
        f.timer = f.open;
        this.setDoor(f, TileKind.EMPTY);
        this.events.push({ type: 'fridgeOpen', x: f.doorCol * TILE });
      }
      const target = f.state === 'closed' ? 0 : 1;
      const step = dt * 4;
      f.swing =
        Math.abs(target - f.swing) <= step ? target : f.swing + Math.sign(target - f.swing) * step;
    }
  }

  // -------------------------------------------------------------- general

  /**
   * After really dying: rolling pins start over, and fridge doors swing open.
   * Toast that popped out stays where it landed.
   */
  resetAfterDeath() {
    for (const p of this.pins) {
      p.x = p.home;
      p.dir = p.home >= p.to ? -1 : 1;
      p.pause = PIN_REST;
    }
    for (const f of this.fridges) {
      if (f.state === 'closed') {
        this.setDoor(f, TileKind.EMPTY);
      }
      f.state = 'open';
      f.timer = f.open;
    }
  }

  takeEvents() {
    const e = this.events;
    this.events = [];
    return e;
  }
}
