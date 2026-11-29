import { END_RADIUS, GRAVITY, TILE } from './constants.js';
import { circleHitsSolid, dist } from './collision.js';
import { BOOSTER_DIRS, drawbridgeShape, outOfWorld, TileKind } from './level.js';
import { simulateLaunch } from './dino.js';
import { SWITCH_TOUCH } from './pyramid.js';

// Things in the Castle, a medieval stone castle with banners, torches and a
// throne room (and no knights).
//
// - Drawbridges (def.drawbridges) are heavy wooden bridges over the moat,
//   hinged by a castle wall. On a timer, each one stays down for a while,
//   rattles its chains as a warning, then swings UP against its wall, stays
//   up, and comes back down. One with a lever instead goes up or down each
//   time you pull the lever. It HURTS if it closes on you (swinging up into
//   you, whether you're sitting on it or standing in the gateway).
// - Catapults (def.catapults) sit on the floor. Touch one and it loads you
//   into its bucket, then FLINGS you across the room (you stick to the first
//   sticky thing you hit). Some catapults throw BOULDERS instead, on a timer:
//   they crank back with a boulder loaded as a warning, then let fly. The
//   boulders hurt.
// - Moats are just water (W) around the castle walls. They hurt, like all
//   water. Nothing lurks in them.
// - Portcullis gates (def.portcullises) are heavy spiked iron gates that hang
//   in a doorway. Each one rattles and drops a little as a warning, then
//   SLAMS down, stays down for a while (a solid wall you can't stick to), and
//   slowly cranks back up. It hurts if it slams down on you.
// - Swinging axes and maces (def.axes) hang on pendulums from the ceiling and
//   swing back and forth. Their blades (and spiky balls) hurt.
// - Crumbling castle stones (X), harmless spikes, boxes and crates (M) and the
//   haunted house's dumbwaiters (def.dumbwaiters) work just like they always do.

export const CATAPULT_SPEED = 950; // a catapult flings you this fast (default)...
export const CATAPULT_LOAD = 0.5; // ...after holding you in its bucket this long
export const CATAPULT_REST = 1; // then it rests this long before it can load you again
export const CATAPULT_GRIP = 5; // you stick to the first sticky thing you hit
export const CATAPULT_ENTER = END_RADIUS + 14; // touch the bucket this close to get loaded
export const BOULDER_EVERY = 4; // a boulder catapult throws a boulder this often (default)...
export const BOULDER_WARN = 1; // ...cranking back with it loaded this long first
export const BOULDER_RADIUS = 17;

export const BRIDGE_DOWN = 4; // a drawbridge on a timer stays down this long (default)...
export const BRIDGE_WARN = 1; // ...rattling its chains for the last bit as a warning...
export const BRIDGE_RAISE = 0.7; // ...swings up this fast...
export const BRIDGE_UP = 3; // ...stays up this long (default)...
export const BRIDGE_LOWER = 1.2; // ...and comes back down this slowly
export const LEVER_WARN = 0.6; // pull a lever and a lowered bridge rattles this long before it goes up

export const GATE_UP = 3.5; // a portcullis stays up this long (default; rattling for the last bit)...
export const GATE_WARN = 1; // ...rattles and drops a little this long as a warning...
export const GATE_SLAM = 0.2; // ...SLAMS down this fast...
export const GATE_DOWN = 2.5; // ...stays down this long (default)...
export const GATE_RISE = 1.2; // ...and cranks back up this slowly
export const GATE_HALF = 18; // the gate is this wide (each side of the middle of its column)

export const AXE_LENGTH = 2.5; // a pendulum is this many tiles long (default)...
export const AXE_SWING = 1; // ...swings this far each way (radians, default)...
export const AXE_PERIOD = 3; // ...there and back in this many seconds (default)
export const AXE_RADIUS = 22; // the blade (or spiky ball) on the end hurts this close

/** Where (from 0 to `period`) a repeating timer is at `time`. */
function cycle(time, period) {
  return ((time % period) + period) % period;
}

function cellCenter(col, row) {
  return { x: (col + 0.5) * TILE, y: (row + 0.5) * TILE };
}

// ---------------------------------------------------------------- catapults

/**
 * The catapults in a level (def.catapults): { at: [col, row], dir, speed }
 * standing on the floor in the empty cell `at`, flinging you `dir` (a
 * direction like boosters use, default 'up-right') at `speed`. With
 * `boulder: true` it throws a boulder that way every `every` seconds instead
 * (`offset` shifts its timer).
 */
export function castleCatapults(def) {
  return (def.catapults || []).map((c, i) => {
    const [col, row] = c.at;
    const dir = c.dir || 'up-right';
    if (!BOOSTER_DIRS[dir]) {
      throw new Error(`${def.id}: unknown catapult direction '${dir}'`);
    }
    const d = BOOSTER_DIRS[dir];
    const speed = c.speed || CATAPULT_SPEED;
    return {
      col,
      row,
      dir,
      side: d.x < 0 ? -1 : 1, // which way it faces (for drawing)
      // The bucket, where you sit loaded (and fly off from).
      x: (col + 0.5) * TILE,
      y: (row + 1) * TILE - END_RADIUS - 8,
      vx: d.x * speed,
      vy: d.y * speed,
      boulder: !!c.boulder,
      every: c.every || BOULDER_EVERY,
      offset: c.offset ?? i * 1.7,
    };
  });
}

/** Where a catapult flings a slime (the level checker and the level tests use this). */
export function simulateCatapult(level, catapult) {
  return simulateLaunch(level, catapult, catapult.vx, catapult.vy, CATAPULT_GRIP);
}

/**
 * The path a boulder thrown by a boulder catapult takes, until it smashes
 * into something solid (or leaves the level): a list of points.
 */
export function boulderFlight(level, catapult) {
  const b = { x: catapult.x, y: catapult.y, vx: catapult.vx, vy: catapult.vy };
  const points = [{ x: b.x, y: b.y }];
  const dt = 1 / 60;
  for (let t = 0; t < 5; t += dt) {
    if (!stepBoulder(level, b, dt)) {
      break;
    }
    points.push({ x: b.x, y: b.y });
  }
  return points;
}

/** Move a flying boulder for `dt`. Returns false once it has smashed into something. */
function stepBoulder(level, b, dt) {
  b.vy += GRAVITY * dt;
  const steps = Math.max(1, Math.ceil((Math.hypot(b.vx, b.vy) * dt) / 6));
  for (let i = 0; i < steps; i++) {
    const next = { x: b.x + (b.vx * dt) / steps, y: b.y + (b.vy * dt) / steps };
    if (circleHitsSolid(level, next, BOULDER_RADIUS) || outOfWorld(level, next)) {
      return false;
    }
    b.x = next.x;
    b.y = next.y;
  }
  return true;
}

/** The cells a boulder catapult's boulders fly through (for the level tests). */
export function boulderCells(level, catapult) {
  const seen = new Map();
  for (const p of boulderFlight(level, catapult)) {
    const col = Math.floor(p.x / TILE);
    const row = Math.floor(p.y / TILE);
    seen.set(`${col},${row}`, { col, row });
  }
  return [...seen.values()];
}

// --------------------------------------------------------------- drawbridges

/**
 * The drawbridges in a level (def.drawbridges, see drawbridgeShape in
 * level.js), with their timers: down for `down` seconds (default 4), up for
 * `up` (default 3), `offset` shifting the timer. With a `lever` (an empty
 * cell beside a wall) it has no timer: pull the lever to raise or lower it.
 */
export function castleDrawbridges(def) {
  return (def.drawbridges || []).map((d, i) => {
    const shape = drawbridgeShape(d);
    const lever = d.lever
      ? { ...cellCenter(d.lever[0], d.lever[1]), col: d.lever[0], row: d.lever[1] }
      : null;
    return {
      ...shape,
      down: d.down || BRIDGE_DOWN,
      up: d.up || BRIDGE_UP,
      offset: d.offset ?? i * 2.3,
      lever,
      // The level checker touches the lever at this spot.
      x: lever ? lever.x : 0,
      y: lever ? lever.y : 0,
    };
  });
}

/**
 * How far up a drawbridge on a timer is at `time` (0 = down, 1 = up), and
 * whether it's rattling as a warning.
 */
export function drawbridgeTimer(bridge, time) {
  const t = cycle(time + bridge.offset, bridge.down + BRIDGE_RAISE + bridge.up + BRIDGE_LOWER);
  if (t < bridge.down) {
    return { up: 0, warn: t > bridge.down - BRIDGE_WARN };
  }
  if (t < bridge.down + BRIDGE_RAISE) {
    return { up: (t - bridge.down) / BRIDGE_RAISE, warn: false };
  }
  if (t < bridge.down + BRIDGE_RAISE + bridge.up) {
    return { up: 1, warn: false };
  }
  return { up: 1 - (t - bridge.down - BRIDGE_RAISE - bridge.up) / BRIDGE_LOWER, warn: false };
}

/**
 * Put a drawbridge's tiles down (`lowered`) or up. While it's swinging, call
 * it with `null`: then none of it is solid.
 */
export function setDrawbridge(level, bridge, lowered) {
  for (const c of [...bridge.lowered, ...bridge.raised]) {
    level.tiles[c.row][c.col] = TileKind.EMPTY;
  }
  if (lowered !== null) {
    for (const c of lowered ? bridge.lowered : bridge.raised) {
      level.tiles[c.row][c.col] = TileKind.DRAWBRIDGE;
    }
  }
}

/** Which way along a drawbridge (and across it, through its thickness) when it's swung `up`. */
export function drawbridgeAxes(bridge, up) {
  const a = (up * Math.PI) / 2;
  return {
    along: { x: bridge.dir * Math.cos(a), y: -Math.sin(a) },
    across: { x: bridge.dir * Math.sin(a), y: Math.cos(a) },
  };
}

/**
 * Is point `p` (thickened by `r`) inside a drawbridge swung `up` of the way
 * up (0 = down, 1 = up)? The bridge is a thick plank turning on its pivot.
 */
export function inDrawbridge(bridge, up, p, r = 0) {
  const { along: u, across: w } = drawbridgeAxes(bridge, up);
  const dx = p.x - bridge.pivot.x;
  const dy = p.y - bridge.pivot.y;
  const along = dx * u.x + dy * u.y;
  const across = dx * w.x + dy * w.y;
  return along > -r && along < bridge.length * TILE + r && across > -r && across < TILE + r;
}

// --------------------------------------------------------------- portcullis

/**
 * The portcullis gates in a level (def.portcullises): { at: [col, row],
 * height, up, down, offset } hangs in column `col` from just under the
 * ceiling (`at` is its top cell), `height` cells tall (default 2), down to the
 * floor. Up (open) for `up` seconds (default 3.5, rattling for the last bit),
 * then it slams down and stays down for `down` (default 2.5).
 */
export function castlePortcullises(def) {
  return (def.portcullises || []).map((p, i) => {
    const [col, row] = p.at;
    const height = p.height || 2;
    const cells = [];
    for (let k = 0; k < height; k++) {
      cells.push({ col, row: row + k });
    }
    return {
      col,
      row,
      height,
      cells,
      x: (col + 0.5) * TILE,
      top: row * TILE,
      bottom: (row + height) * TILE,
      up: p.up || GATE_UP,
      down: p.down || GATE_DOWN,
      offset: p.offset ?? i * 1.9,
    };
  });
}

/**
 * Where a portcullis is at `time`: `state` is 'open', 'warn' (rattling),
 * 'slam', 'down' or 'rise', and `shut` how far down it is (0 = up, 1 = down).
 */
export function portcullisState(gate, time) {
  const t = cycle(time + gate.offset, gate.up + GATE_SLAM + gate.down + GATE_RISE);
  if (t < gate.up - GATE_WARN) {
    return { state: 'open', shut: 0 };
  }
  if (t < gate.up) {
    return { state: 'warn', shut: 0 };
  }
  if (t < gate.up + GATE_SLAM) {
    return { state: 'slam', shut: (t - gate.up) / GATE_SLAM };
  }
  if (t < gate.up + GATE_SLAM + gate.down) {
    return { state: 'down', shut: 1 };
  }
  return { state: 'rise', shut: 1 - (t - gate.up - GATE_SLAM - gate.down) / GATE_RISE };
}

/** The bottom edge of a portcullis that's `shut` of the way down, in pixels. */
export function gateBottom(gate, shut) {
  return gate.top + (gate.bottom - gate.top) * shut;
}

/** Is point `p` (thickened by `r`) under a portcullis that's `shut` of the way down? */
export function underGate(gate, shut, p, r = 0) {
  return (
    Math.abs(p.x - gate.x) < GATE_HALF + r && p.y > gate.top - r && p.y < gateBottom(gate, shut) + r
  );
}

// ------------------------------------------------------------ swinging axes

/**
 * The swinging axes and maces in a level (def.axes): { at: [col, row], length,
 * kind, swing, period, offset } hangs from the top of the empty cell `at`
 * (just under the ceiling) on a pole `length` tiles long (default 2.5), with
 * an axe blade (kind 'axe', the default) or a spiky ball on a chain ('mace')
 * on the end. It swings `swing` radians each way (default 1), there and back
 * in `period` seconds (default 3).
 */
export function castleAxes(def) {
  return (def.axes || []).map((a, i) => {
    const [col, row] = a.at;
    return {
      col,
      row,
      kind: a.kind === 'mace' ? 'mace' : 'axe',
      x: (col + 0.5) * TILE,
      y: row * TILE,
      length: (a.length || AXE_LENGTH) * TILE,
      swing: a.swing ?? AXE_SWING,
      period: a.period || AXE_PERIOD,
      offset: a.offset ?? i * 0.8,
    };
  });
}

/** How far a pendulum has swung at `time` (radians; 0 is straight down). */
export function axeAngle(axe, time) {
  return axe.swing * Math.sin(((time + axe.offset) / axe.period) * Math.PI * 2);
}

/** Where a pendulum's blade (or spiky ball) is when it's swung `angle`. */
export function axeHead(axe, angle) {
  return { x: axe.x + Math.sin(angle) * axe.length, y: axe.y + Math.cos(angle) * axe.length };
}

/** The cells a pendulum's blade swings through (for the level tests). */
export function axeCells(axe) {
  const seen = new Map();
  for (let k = 0; k <= 40; k++) {
    const head = axeHead(axe, -axe.swing + (2 * axe.swing * k) / 40);
    for (const [dx, dy] of [
      [0, 0],
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ]) {
      const col = Math.floor((head.x + dx * AXE_RADIUS * 0.7) / TILE);
      const row = Math.floor((head.y + dy * AXE_RADIUS * 0.7) / TILE);
      seen.set(`${col},${row}`, { col, row });
    }
  }
  return [...seen.values()];
}

// ---------------------------------------------------------------- CastleStuff

export class CastleStuff {
  constructor(level) {
    this.level = level;
    this.catapults = castleCatapults(level.def).map(c => ({
      ...c,
      state: 'ready', // 'load' (you're in the bucket), 'rest' (just threw you)
      timer: 0,
      arm: 0, // how far its arm has swung up (0 = cocked back, 1 = thrown), for drawing
      phase: -1, // (boulder catapults) where they were in their timer last frame
    }));
    this.bridges = castleDrawbridges(level.def).map(b => ({
      ...b,
      // How far up it is (0 = down, 1 = up). (A timer bridge starts wherever its timer says.)
      upness: b.lever ? 1 : drawbridgeTimer(b, 0).up,
      target: b.lever ? 1 : 0, // (lever bridges) where it's going
      warn: false,
      warnTimer: 0,
      pulled: false, // (levers) pulled down, so it's lowered
      leverReady: true, // (levers) let go of it before you can pull it again
      placed: b.lever ? 1 : 0, // which tiles are in place: 0 down, 1 up, null swinging
    }));
    this.gates = castlePortcullises(level.def).map(g => ({ ...g, state: 'open', shut: 0 }));
    this.axes = castleAxes(level.def).map(a => ({ ...a, angle: 0, whoosh: false }));
    this.boulders = []; // flying boulders: { x, y, vx, vy, spin }
    this.smashes = []; // boulders that just smashed, for drawing: { x, y, age }
    this.loaded = null; // which catapult has you in its bucket
    this.time = 0;
    this.events = [];
  }

  /** Can castle things hurt the slime? (Not while a catapult is holding it.) */
  canHurt(slime) {
    return !slime.frozen;
  }

  /**
   * Advance everything. `time` is the level time (the timers run on it).
   * Returns 'drawbridge', 'portcullis', 'axe' or 'boulder' if something hurt
   * the slime, otherwise null.
   */
  update(dt, slime, time = this.time + dt) {
    this.time = time;
    // Something else took the slime out of the bucket (like splitting in two).
    if (this.loaded !== null && !slime.frozen) {
      this.catapults[this.loaded].state = 'rest';
      this.catapults[this.loaded].timer = CATAPULT_REST;
      this.loaded = null;
    }
    this.updateCatapults(dt, slime);
    const pts = () => (this.canHurt(slime) ? slime.bodyPoints(8) : []);
    let hurt = this.updateBridges(dt, slime, pts());
    hurt = this.updateGates(slime, pts()) || hurt;
    hurt = this.updateAxes(pts()) || hurt;
    hurt = this.updateBoulders(dt, pts()) || hurt;
    return hurt;
  }

  // ------------------------------------------------------------- catapults

  updateCatapults(dt, slime) {
    this.catapults.forEach((c, i) => {
      if (c.boulder) {
        this.updateBoulderCatapult(c);
        return;
      }
      c.timer -= dt;
      if (c.state === 'rest') {
        c.arm = Math.max(0, c.arm - dt * 1.5);
        if (c.timer <= 0) {
          c.state = 'ready';
          c.arm = 0;
        }
      } else if (c.state === 'ready') {
        const free = this.loaded === null && !slime.isFalling && !slime.frozen;
        if (free && slime.ends.some(e => dist(e, c) < CATAPULT_ENTER)) {
          // Into the bucket you go...
          c.state = 'load';
          c.timer = CATAPULT_LOAD;
          this.loaded = i;
          slime.holdAt(c.x, c.y);
          this.events.push({ type: 'load', x: c.x, y: c.y });
        }
      } else if (c.state === 'load') {
        slime.holdAt(c.x, c.y);
        if (c.timer <= 0) {
          // ...and WHOOSH! Off you fly, sticking to the first sticky thing you hit.
          c.state = 'rest';
          c.timer = CATAPULT_REST;
          c.arm = 1;
          this.loaded = null;
          slime.launch(c.x, c.y, c.vx, c.vy, CATAPULT_GRIP);
          this.events.push({ type: 'fling', x: c.x, y: c.y });
        }
      }
    });
  }

  updateBoulderCatapult(c) {
    const t = cycle(this.time + c.offset, c.every);
    c.state = t > c.every - BOULDER_WARN ? 'warn' : 'ready';
    // Cranking back while it's warning, then the arm flies up and settles.
    c.arm = c.state === 'warn' ? 0 : Math.max(0, 1 - t * 1.5);
    if (c.phase >= 0 && t < c.phase) {
      // THWACK! There goes a boulder.
      this.boulders.push({ x: c.x, y: c.y, vx: c.vx, vy: c.vy, spin: 0 });
      this.events.push({ type: 'throw', x: c.x, y: c.y });
    } else if (c.state === 'warn' && c.phase < c.every - BOULDER_WARN) {
      this.events.push({ type: 'crank', x: c.x, y: c.y });
    }
    c.phase = t;
  }

  updateBoulders(dt, pts) {
    let hurt = null;
    this.smashes = this.smashes.filter(s => (s.age += dt) < 0.5);
    for (const b of this.boulders) {
      b.spin += dt * 8 * Math.sign(b.vx || 1);
      if (!stepBoulder(this.level, b, dt)) {
        b.gone = true;
        this.smashes.push({ x: b.x, y: b.y, age: 0 });
        this.events.push({ type: 'smash', x: b.x, y: b.y });
      } else if (pts.some(p => dist(p, b) < BOULDER_RADIUS + END_RADIUS * 0.6)) {
        hurt = 'boulder';
      }
    }
    this.boulders = this.boulders.filter(b => !b.gone);
    return hurt;
  }

  // ----------------------------------------------------------- drawbridges

  updateBridges(dt, slime, pts) {
    let hurt = null;
    for (const b of this.bridges) {
      const before = b.upness;
      if (b.lever) {
        this.updateLever(dt, b, slime);
      } else {
        const { up, warn } = drawbridgeTimer(b, this.time);
        if (warn && !b.warn) {
          this.events.push({ type: 'bridgeWarn', x: b.pivot.x, y: b.pivot.y });
        }
        b.warn = warn;
        b.upness = up;
      }
      if (b.upness > before && before === 0) {
        this.events.push({ type: 'bridgeUp', x: b.pivot.x, y: b.pivot.y });
      } else if (b.upness < before && before === 1) {
        this.events.push({ type: 'bridgeDown', x: b.pivot.x, y: b.pivot.y });
      }
      // Swinging up into you hurts (sitting on it, or standing in the gateway).
      if (b.upness > before && pts.some(p => inDrawbridge(b, b.upness, p, END_RADIUS * 0.6))) {
        hurt = 'drawbridge';
        slime.knockLoose(b.dir * 240, -200);
      }
      this.placeBridge(b, slime);
    }
    return hurt;
  }

  /** A lever bridge: pull the lever to send it up or down. */
  updateLever(dt, b, slime) {
    const touching = !slime.frozen && slime.ends.some(e => dist(e, b.lever) < SWITCH_TOUCH);
    if (touching && b.leverReady && b.warnTimer <= 0 && (b.upness === 0 || b.upness === 1)) {
      b.leverReady = false;
      b.pulled = !b.pulled;
      this.events.push({ type: 'lever', x: b.lever.x, y: b.lever.y });
      if (b.pulled) {
        b.target = 0;
      } else {
        // Going up: it rattles first, so you can get off.
        b.warnTimer = LEVER_WARN;
        b.warn = true;
        this.events.push({ type: 'bridgeWarn', x: b.pivot.x, y: b.pivot.y });
      }
    } else if (!touching) {
      b.leverReady = true;
    }
    if (b.warnTimer > 0) {
      b.warnTimer -= dt;
      if (b.warnTimer <= 0) {
        b.warn = false;
        b.target = 1;
      }
    }
    if (b.target > b.upness) {
      b.upness = Math.min(1, b.upness + dt / BRIDGE_RAISE);
    } else if (b.target < b.upness) {
      b.upness = Math.max(0, b.upness - dt / BRIDGE_LOWER);
    }
  }

  /** Keep a drawbridge's tiles where it is; anything it lands on gets knocked off. */
  placeBridge(b, slime) {
    const at = b.upness === 0 ? 0 : b.upness === 1 ? 1 : null;
    if (at === b.placed) {
      return;
    }
    b.placed = at;
    setDrawbridge(this.level, b, at === null ? null : at === 0);
    if (at === null) {
      // Ends stuck to it lose their grip.
      slime.checkSupport(this.level);
      return;
    }
    if (slime.isFalling || slime.frozen) {
      return;
    }
    const cells = at === 0 ? b.lowered : b.raised;
    const inside = slime.ends.some(e =>
      cells.some(c => {
        const cx = Math.max(c.col * TILE, Math.min(e.x, (c.col + 1) * TILE));
        const cy = Math.max(c.row * TILE, Math.min(e.y, (c.row + 1) * TILE));
        return (e.x - cx) ** 2 + (e.y - cy) ** 2 < (END_RADIUS - 3) ** 2;
      })
    );
    if (inside) {
      // Out you pop: off the end of the raised bridge (away from its wall), or
      // up on top of the lowered one.
      slime.knockLoose(at === 1 ? b.dir * 200 : 0, -200);
      const f = slime.falling;
      if (at === 1) {
        f.x = b.dir > 0 ? (b.col + 1) * TILE + END_RADIUS + 1 : b.col * TILE - END_RADIUS - 1;
      } else {
        f.y = b.row * TILE - END_RADIUS - 1;
      }
      for (const e of slime.ends) {
        e.x = f.x;
        e.y = f.y;
      }
    }
  }

  // ------------------------------------------------------------ portcullis

  updateGates(slime, pts) {
    let hurt = null;
    for (const g of this.gates) {
      const { state, shut } = portcullisState(g, this.time);
      if (state !== g.state) {
        if (state === 'warn') {
          this.events.push({ type: 'gateWarn', x: g.x, y: g.top });
        } else if (state === 'slam') {
          this.events.push({ type: 'gateSlam', x: g.x, y: g.bottom });
        } else if (state === 'rise') {
          this.events.push({ type: 'gateRise', x: g.x, y: g.top });
        }
      }
      g.state = state;
      g.shut = shut;
      if (state === 'slam' && pts.some(p => underGate(g, shut, p, END_RADIUS * 0.6))) {
        // SLAM! It hurts, and it knocks you out from under it.
        hurt = 'portcullis';
        this.shoveOut(g, slime, 260);
      }
      this.placeGate(g, slime);
    }
    return hurt;
  }

  /** A portcullis that's down (or cranking up) is a solid gate you can't stick to. */
  placeGate(g, slime) {
    const solid = g.state === 'down' || g.state === 'rise';
    const bottom = gateBottom(g, g.shut);
    let changed = false;
    for (const c of g.cells) {
      const kind = solid && c.row * TILE < bottom - 4 ? TileKind.PORTCULLIS : TileKind.EMPTY;
      if (this.level.tiles[c.row][c.col] !== kind) {
        this.level.tiles[c.row][c.col] = kind;
        changed = true;
      }
    }
    if (!changed || !solid || slime.isFalling || slime.frozen) {
      if (changed) {
        slime.checkSupport(this.level);
      }
      return;
    }
    // (Something slipped under it while it slammed shut: out you go.)
    if (slime.ends.some(e => underGate(g, g.shut, e, END_RADIUS - 6))) {
      this.shoveOut(g, slime, 200);
    }
  }

  /** Knock the slime out from under a portcullis, to the side it's mostly on. */
  shoveOut(g, slime, speed) {
    const toward = slime.center.x < g.x ? -1 : 1;
    slime.knockLoose(0, 0);
    const f = slime.falling;
    const y = Math.min(f.y, g.bottom - END_RADIUS - 1);
    for (const side of [toward, -toward]) {
      const x = side < 0 ? g.col * TILE - END_RADIUS - 1 : (g.col + 1) * TILE + END_RADIUS + 1;
      if (!circleHitsSolid(this.level, { x, y }, END_RADIUS)) {
        f.x = x;
        f.y = y;
        f.vx = side * speed * 0.5;
        f.vy = -speed * 0.5;
        break;
      }
    }
    for (const e of slime.ends) {
      e.x = f.x;
      e.y = f.y;
    }
  }

  // ---------------------------------------------------------- swinging axes

  updateAxes(pts) {
    let hurt = null;
    for (const a of this.axes) {
      a.angle = axeAngle(a, this.time);
      // Whoosh! (as it swings through the bottom)
      const low = Math.abs(a.angle) < a.swing * 0.3;
      if (low && !a.whoosh) {
        this.events.push({ type: 'whoosh', x: a.x, y: a.y + a.length });
      }
      a.whoosh = low;
      const head = axeHead(a, a.angle);
      if (pts.some(p => dist(p, head) < AXE_RADIUS + END_RADIUS * 0.6)) {
        hurt = 'axe';
      }
    }
    return hurt;
  }

  // --------------------------------------------------------------- general

  /** After really dying: boulders in the air are gone, and catapults let go. */
  resetAfterDeath() {
    this.boulders = [];
    if (this.loaded !== null) {
      this.catapults[this.loaded].state = 'ready';
    }
    this.loaded = null;
  }

  takeEvents() {
    const e = this.events;
    this.events = [];
    return e;
  }
}
