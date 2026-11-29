import { END_RADIUS, TILE } from './constants.js';
import { castCircle, dist, pointSegmentDist } from './collision.js';
import { BOOSTER_DIRS, isSolidKind, TileKind, tileAt } from './level.js';
import { simulateShot } from './warehouse.js';

// Things inside the Pyramid, an ancient tomb of sandstone blocks covered in
// hieroglyphs, lit by flickering torches and full of gold.
//
// - Mummies (def.mummies) shuffle back and forth along the floor. If one
//   grabs you, it lifts you up over its head and THROWS you (it never hurts):
//   straight back the way you came, unless it says otherwise. You always stick to
//   whatever you hit, like a robot arm's toss. Then it stops for a moment,
//   dizzy, so you can sneak past.
// - Scarab beetles (def.scarabs) scuttle around on the floor. They never hurt
//   and never chase you: they run away from you, and if they can't run any
//   farther they hide in a crack until you've gone.
// - Rolling boulders (def.rollingBoulders) rumble in their alcove as a
//   warning, then roll along their path (down corridors, off ledges and down
//   steps) and smash at the end; a new one comes every few seconds. They hurt.
// - Dart traps (def.darts) are holes in the walls. When you pass in front of
//   one it clicks and glows red for a moment, then shoots a dart. They hurt.
// - Sandfalls (def.sandfalls) pour sand down from the ceiling on a timer,
//   trickling a little as a warning first. The sand hurts, and pushes you down.
// - Secret doors (def.secretDoors) are hidden walls that slide up into the
//   ceiling, for good, when you press their button or pull their lever.
// - Sliding stone blocks (def.stoneBlocks) are floating islands (see sky.js).
// - Torch flames are lava (L), an underground oasis is water (W), spikes are
//   harmless as always, and crumbling sandstone (X) falls apart.
// - The last level is an escape: the pyramid collapses from the top down
//   (chaser kind 'collapse', see hazards.js).

export const MUMMY_SPEED = 32; // mummies shuffle slowly...
export const MUMMY_HALF = 14; // ...are this wide (each side of the middle)...
export const MUMMY_HEIGHT = 64; // ...and this tall
export const MUMMY_REACH = 12; // they grab this far out in front of them
export const MUMMY_LIFT = 0.8; // they hold you up over their head this long...
export const MUMMY_TOSS_SPEED = 800; // ...then throw you this hard...
export const MUMMY_GRIP = 5; // ...and you stick to what you hit, like a robot arm's toss
export const MUMMY_DIZZY = 2.5; // then they stand there, dizzy, this long (sneak past!)

export const SCARAB_SPEED = 28; // scarabs wander about slowly...
export const SCARAB_FLEE_SPEED = 150; // ...and run away fast
export const SCARAB_SCARE = 2.5 * TILE; // they run away when you come this close
export const SCARAB_SAFE = 3.5 * TILE; // and come out of hiding once you're this far away...
export const SCARAB_PEEK = 1.2; // ...for this long

export const BOULDER_RADIUS = 20;
export const BOULDER_SPEED = 140; // boulders roll this fast (faster when they drop)
export const BOULDER_EVERY = 5; // a new one comes this often...
export const BOULDER_WARN = 1; // ...after rumbling in its alcove this long
export const BOULDER_SMASH = 0.5; // it takes this long to crumble at the end

export const DART_WARN = 0.6; // a dart trap clicks and glows this long before it shoots...
export const DART_RELOAD = 1.6; // ...then reloads this long
export const DART_SPEED = 420;
export const DART_LENGTH = 22;
export const DART_RANGE = 8; // a dart trap sees (and shoots) this many tiles out at most
export const DART_LANE = 0.6 * TILE; // you trigger it if you're this close to its line

export const SAND_OFF = 3; // a sandfall stops this long (trickling for the last bit)...
export const SAND_WARN = 1; // ...trickles this long as a warning...
export const SAND_ON = 2.5; // ...then pours this long
export const SAND_STAGGER = 1.8; // sandfalls take turns, this far apart
export const SAND_HALF = 16; // half the width of the pouring sand
export const SAND_PUSH = 420; // the sand pushes you down this fast

export const SWITCH_TOUCH = END_RADIUS + 14; // touch a button or lever this close...
export const DOOR_SLIDE = 1.2; // ...and its secret door slides open this long (then it's open)

/** Where (from 0 to `period`) a repeating timer is at `time`. */
function cycle(time, period) {
  return ((time % period) + period) % period;
}

// ------------------------------------------------------------------ mummies

/** The mummies in a level (def.mummies), with where they walk. */
export function pyramidMummies(def) {
  return (def.mummies || []).map(m => {
    const [col, row] = m.at;
    const to = m.to ?? col;
    const a = (col + 0.5) * TILE;
    const b = (to + 0.5) * TILE;
    if (m.toss && !BOOSTER_DIRS[m.toss]) {
      throw new Error(`${def.id}: unknown mummy toss direction '${m.toss}'`);
    }
    return {
      col,
      row,
      to,
      from: Math.min(a, b),
      until: Math.max(a, b),
      home: a,
      floor: (row + 1) * TILE,
      speed: m.speed || MUMMY_SPEED,
      toss: m.toss || null,
    };
  });
}

/**
 * Which way a mummy throws a slime it grabbed on its `side` (-1 left, 1
 * right of it): its own `toss` direction, or back the way the slime came.
 */
export function mummyToss(mummy, side) {
  const dir = mummy.toss || (side < 0 ? 'left' : 'right');
  return { dir, ...BOOSTER_DIRS[dir] };
}

/** Where a mummy standing at `x` holds a slime up over its head. */
export function mummyLiftSpot(level, mummy, x) {
  const from = { x, y: mummy.floor - TILE / 2 };
  return castCircle(level, from, { x, y: mummy.floor - MUMMY_HEIGHT - 10 }, END_RADIUS, 4);
}

/**
 * Where a slime thrown by a mummy from `from` ends up (or null if it would
 * land somewhere deadly). The level tests use this to check every throw is
 * only a setback.
 */
export function simulateMummyToss(level, from, toss) {
  return simulateShot(level, from, Math.atan2(toss.y, toss.x), 4, MUMMY_TOSS_SPEED, MUMMY_GRIP);
}

/** Is point `p` (thickened by `r`) where a mummy at `x` can grab it? */
export function inMummyReach(mummy, x, p, r = 0) {
  const half = MUMMY_HALF + MUMMY_REACH + r;
  return Math.abs(p.x - x) < half && p.y > mummy.floor - MUMMY_HEIGHT - r && p.y < mummy.floor + r;
}

// ------------------------------------------------------------------ scarabs

/** The scarab beetles in a level (def.scarabs), with where they scuttle about. */
export function pyramidScarabs(def) {
  return (def.scarabs || []).map((s, i) => {
    const [col, row] = s.at;
    const to = s.to ?? col;
    const a = (col + 0.5) * TILE;
    const b = (to + 0.5) * TILE;
    return {
      from: Math.min(a, b),
      until: Math.max(a, b),
      home: a,
      y: (row + 1) * TILE - 6,
      seed: i * 1.7 + col * 0.31,
    };
  });
}

// --------------------------------------------------------- rolling boulders

/**
 * The rolling boulders in a level (def.rollingBoulders): each one rolls along
 * its `path` of cells, sitting on the floor of each one, so the points are
 * where its middle is (on a row or column with the one before).
 */
export function pyramidBoulders(def) {
  return (def.rollingBoulders || []).map((b, i) => {
    const points = b.path.map(([col, row]) => ({
      col,
      row,
      x: (col + 0.5) * TILE,
      y: (row + 1) * TILE - BOULDER_RADIUS,
    }));
    for (let k = 1; k < points.length; k++) {
      const [p, q] = [points[k - 1], points[k]];
      if (p.col !== q.col && p.row !== q.row) {
        throw new Error(`${def.id}: a boulder's path has to go straight from cell to cell`);
      }
    }
    // How far along the path each point is.
    const along = [0];
    for (let k = 1; k < points.length; k++) {
      along.push(along[k - 1] + dist(points[k - 1], points[k]));
    }
    return {
      points,
      along,
      length: along[along.length - 1],
      every: b.every || BOULDER_EVERY,
      offset: b.offset ?? i * 1.3,
      speed: b.speed || BOULDER_SPEED,
    };
  });
}

/** Where a boulder is when it's `d` pixels along its path. */
export function boulderAt(boulder, d) {
  const { points, along } = boulder;
  if (d <= 0) {
    return { x: points[0].x, y: points[0].y };
  }
  for (let k = 1; k < points.length; k++) {
    if (d <= along[k]) {
      const t = (d - along[k - 1]) / (along[k] - along[k - 1] || 1);
      const [p, q] = [points[k - 1], points[k]];
      return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t };
    }
  }
  const last = points[points.length - 1];
  return { x: last.x, y: last.y };
}

/** Every cell a boulder rolls through (for the level checker's tests). */
export function boulderCells(boulder) {
  const cells = [];
  const seen = new Set();
  const add = (col, row) => {
    if (!seen.has(`${col},${row}`)) {
      seen.add(`${col},${row}`);
      cells.push({ col, row });
    }
  };
  const { points } = boulder;
  add(points[0].col, points[0].row);
  for (let k = 1; k < points.length; k++) {
    const [p, q] = [points[k - 1], points[k]];
    const dc = Math.sign(q.col - p.col);
    const dr = Math.sign(q.row - p.row);
    let [c, r] = [p.col, p.row];
    while (c !== q.col || r !== q.row) {
      c += dc;
      r += dr;
      add(c, r);
    }
  }
  return cells;
}

// --------------------------------------------------------------- dart traps

const DART_DIRS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };

/**
 * The dart traps in a level (def.darts): a hole in the wall cell `at` that
 * shoots darts `dir`, out along a lane of open cells until something solid
 * (or DART_RANGE tiles).
 */
export function pyramidDarts(level) {
  return (level.def.darts || []).map(d => {
    const [col, row] = d.at;
    const step = DART_DIRS[d.dir];
    if (!step) {
      throw new Error(`${level.def.id}: unknown dart direction '${d.dir}'`);
    }
    const [dx, dy] = step;
    const cells = [];
    let [c, r] = [col + dx, row + dy];
    while (cells.length < (d.range || DART_RANGE) && !isSolidKind(tileAt(level, c, r))) {
      cells.push({ col: c, row: r });
      c += dx;
      r += dy;
    }
    const half = TILE / 2;
    const hole = { x: (col + 0.5) * TILE + dx * half, y: (row + 0.5) * TILE + dy * half };
    const end = {
      x: hole.x + dx * cells.length * TILE,
      y: hole.y + dy * cells.length * TILE,
    };
    return { col, row, dx, dy, hole, end, cells };
  });
}

// ---------------------------------------------------------------- sandfalls

/**
 * The sandfalls in a level (def.sandfalls): sand pours down from the ceiling
 * just above the empty cell `at`, until it hits the floor.
 */
export function pyramidSandfalls(level) {
  return (level.def.sandfalls || []).map((s, i) => {
    const [col, row] = s.at;
    let r = row;
    while (r < level.height && !isSolidKind(tileAt(level, col, r))) {
      r++;
    }
    return {
      col,
      row,
      x: (col + 0.5) * TILE,
      top: row * TILE,
      bottom: r * TILE,
      on: s.on || SAND_ON,
      off: s.off || SAND_OFF,
      offset: s.offset ?? i * SAND_STAGGER,
    };
  });
}

/** Is a sandfall stopped ('off'), trickling as a warning ('warn') or pouring ('on')? */
export function sandfallState(sand, time) {
  const t = cycle(time + sand.offset, sand.off + sand.on);
  if (t < sand.off - SAND_WARN) {
    return 'off';
  }
  return t < sand.off ? 'warn' : 'on';
}

/** Is point `p` in a sandfall's stream of sand? */
export function inSand(sand, p) {
  return (
    Math.abs(p.x - sand.x) < SAND_HALF + END_RADIUS * 0.6 &&
    p.y > sand.top &&
    p.y < sand.bottom + END_RADIUS * 0.5
  );
}

/** The cells a sandfall pours through (for the level checker's tests). */
export function sandCells(sand) {
  const cells = [];
  for (let r = sand.row; r * TILE < sand.bottom; r++) {
    cells.push({ col: sand.col, row: r });
  }
  return cells;
}

// ------------------------------------------------------------- secret doors

/**
 * The secret doors in a level (def.secretDoors): the cells from `from` to `to`
 * (walls in the map) slide open when you touch the `button` (on a floor) or
 * the `lever` (on a wall) in an empty cell.
 */
export function secretDoors(def) {
  return (def.secretDoors || []).map(d => {
    const [c0, c1] = [d.from[0], d.to[0]].sort((a, b) => a - b);
    const [r0, r1] = [d.from[1], d.to[1]].sort((a, b) => a - b);
    const cells = [];
    for (let row = r0; row <= r1; row++) {
      for (let col = c0; col <= c1; col++) {
        cells.push({ col, row });
      }
    }
    const kind = d.lever ? 'lever' : 'button';
    const at = d.lever || d.button;
    if (!at) {
      throw new Error(`${def.id}: a secret door needs a button or a lever`);
    }
    const [col, row] = at;
    // A button is a plate on the floor; a lever sticks out of the middle of its cell.
    const y = kind === 'button' ? (row + 1) * TILE - 8 : (row + 0.5) * TILE;
    return { c0, c1, r0, r1, cells, kind, col, row, x: (col + 0.5) * TILE, y };
  });
}

/** Mark a secret door's cells as hidden walls (`open` false) or empty (`open` true). */
export function setSecretDoor(level, door, open) {
  for (const c of door.cells) {
    level.tiles[c.row][c.col] = open ? TileKind.EMPTY : TileKind.SECRET_DOOR;
  }
}

// ------------------------------------------------------------------ torches

/**
 * The open cells outside the pyramid (the night sky around it, when the map
 * shows the whole pyramid): the empty cells joined up to an empty corner of
 * the map. Returns a set of 'col,row' keys.
 */
export function outsideCells(level) {
  const outside = new Set();
  const queue = [];
  const corners = [
    [0, 0],
    [level.width - 1, 0],
    [0, level.height - 1],
    [level.width - 1, level.height - 1],
  ];
  for (const [col, row] of corners) {
    if (level.def.map[row][col] === '.') {
      outside.add(`${col},${row}`);
      queue.push([col, row]);
    }
  }
  while (queue.length) {
    const [col, row] = queue.shift();
    for (const [dc, dr] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const [c, r] = [col + dc, row + dr];
      const k = `${c},${r}`;
      if (level.def.map[r]?.[c] === '.' && !outside.has(k)) {
        outside.add(k);
        queue.push([c, r]);
      }
    }
  }
  return outside;
}

/**
 * Where the flickering torches hang on the pyramid's walls, just for looks:
 * here and there on a wall beside an open cell (not right on the floor, and
 * not outside the pyramid).
 */
export function torchSpots(level) {
  const spots = [];
  const outside = outsideCells(level);
  for (let row = 1; row < level.height - 1; row++) {
    for (let col = 1; col < level.width - 1; col++) {
      if (tileAt(level, col, row) !== TileKind.EMPTY || (col * 7 + row * 13) % 9 !== 0) {
        continue;
      }
      if (outside.has(`${col},${row}`)) {
        continue;
      }
      if (tileAt(level, col, row + 1) !== TileKind.EMPTY) {
        continue;
      }
      for (const side of [-1, 1]) {
        if (tileAt(level, col + side, row) === TileKind.WALL) {
          spots.push({ x: side < 0 ? col * TILE + 8 : (col + 1) * TILE - 8, y: row * TILE + 22 });
          break;
        }
      }
    }
  }
  return spots;
}

// ------------------------------------------------------------- PyramidStuff

export class PyramidStuff {
  constructor(level) {
    this.level = level;
    this.mummies = pyramidMummies(level.def).map(m => ({
      ...m,
      x: m.home,
      dir: m.home >= m.until ? -1 : 1,
      state: 'walk', // then 'lift', 'dizzy', 'walk'...
      timer: 0,
      side: 1,
      step: 0,
    }));
    this.scarabs = pyramidScarabs(level.def).map(s => ({
      ...s,
      x: s.home,
      dir: 1,
      state: 'wander', // 'flee', 'hidden'
      timer: 0,
      legs: 0,
      hide: 0, // how far into its crack it is (0 out, 1 hidden)
    }));
    this.boulders = pyramidBoulders(level.def).map(b => ({
      ...b,
      state: 'wait', // 'warn', 'roll', 'smash'
      d: 0,
      x: b.points[0].x,
      y: b.points[0].y,
      spin: 0,
      timer: b.every - BOULDER_WARN - b.offset,
    }));
    this.darts = pyramidDarts(level).map(d => ({
      ...d,
      state: 'ready', // 'warn', 'reload'
      timer: 0,
      flying: [], // darts in the air: { x, y, d }
    }));
    this.sandfalls = pyramidSandfalls(level).map(s => ({ ...s, state: 'off' }));
    this.doors = secretDoors(level.def).map(d => ({
      ...d,
      state: 'shut', // 'opening', 'open'
      slide: 0, // how far open it is (0 to 1)
    }));
    this.inMummy = null; // the mummy holding the slime
    this.time = 0;
    this.events = [];
  }

  /** Can pyramid things get the slime? (Not inside a cannon or carried along.) */
  canHurt(slime) {
    return !slime.frozen;
  }

  /**
   * Advance everything. `time` is the level time (sandfalls run on it).
   * Returns 'boulder', 'dart' or 'sand' if the slime got hurt, otherwise null.
   */
  update(dt, slime, time = this.time + dt) {
    this.time = time;
    // Something else let go of the slime (like splitting in two): the mummy lets go.
    if (this.inMummy !== null && !slime.frozen) {
      const m = this.mummies[this.inMummy];
      m.state = 'dizzy';
      m.timer = MUMMY_DIZZY;
      this.inMummy = null;
    }
    const pts = this.canHurt(slime) ? slime.bodyPoints(8) : [];
    this.updateDoors(dt, slime);
    this.updateMummies(dt, slime, pts);
    this.updateScarabs(dt, slime);
    const boulder = this.updateBoulders(dt, pts);
    const dart = this.updateDarts(dt, pts);
    const sand = this.updateSandfalls(dt, slime, pts);
    return boulder || dart || sand;
  }

  // -------------------------------------------------------------- mummies

  updateMummies(dt, slime, pts) {
    this.mummies.forEach((m, i) => {
      m.timer -= dt;
      if (m.state === 'walk') {
        const grab =
          this.inMummy === null && pts.find(p => inMummyReach(m, m.x, p, END_RADIUS * 0.6));
        if (grab) {
          // Got you! Up over its head you go...
          m.state = 'lift';
          m.timer = MUMMY_LIFT;
          m.side = grab.x < m.x ? -1 : 1;
          m.dir = m.side;
          this.inMummy = i;
          const spot = mummyLiftSpot(this.level, m, m.x);
          slime.holdAt(spot.x, spot.y);
          this.events.push({ type: 'mummyGrab', x: m.x, y: m.floor });
          return;
        }
        m.x += m.dir * m.speed * dt;
        m.step += dt;
        if (m.x >= m.until || m.x <= m.from) {
          m.x = Math.max(m.from, Math.min(m.until, m.x));
          m.dir = -m.dir;
        }
      } else if (m.state === 'lift') {
        const spot = mummyLiftSpot(this.level, m, m.x);
        slime.holdAt(spot.x, spot.y);
        if (m.timer <= 0) {
          // ...and THROW! You stick to the first sticky thing you hit.
          const toss = mummyToss(m, m.side);
          this.inMummy = null;
          m.state = 'dizzy';
          m.timer = MUMMY_DIZZY;
          slime.launch(
            spot.x,
            spot.y,
            toss.x * MUMMY_TOSS_SPEED,
            toss.y * MUMMY_TOSS_SPEED,
            MUMMY_GRIP
          );
          this.events.push({ type: 'mummyThrow', x: m.x, y: m.floor });
        }
      } else if (m.state === 'dizzy' && m.timer <= 0) {
        m.state = 'walk';
      }
    });
  }

  // -------------------------------------------------------------- scarabs

  updateScarabs(dt, slime) {
    const ends = slime.frozen || slime.ends[0].x < -1000 ? [] : slime.bodyPoints(16);
    for (const s of this.scarabs) {
      const near = ends.reduce(
        (best, p) => {
          const d = dist(p, s);
          return d < best.d ? { d, p } : best;
        },
        { d: Infinity, p: null }
      );
      s.legs += dt * (s.state === 'flee' ? 30 : s.state === 'wander' ? 10 : 0);
      if (s.state === 'hidden') {
        s.hide = Math.min(1, s.hide + dt * 4);
        if (near.d > SCARAB_SAFE) {
          s.timer -= dt;
          if (s.timer <= 0) {
            s.state = 'wander';
          }
        } else {
          s.timer = SCARAB_PEEK;
        }
        continue;
      }
      s.hide = Math.max(0, s.hide - dt * 2);
      if (near.d < SCARAB_SCARE) {
        if (s.state !== 'flee') {
          this.events.push({ type: 'scarabFlee', x: s.x, y: s.y });
        }
        // Run away from the slime!
        s.state = 'flee';
        s.dir = near.p.x < s.x ? 1 : -1;
        if ((s.dir > 0 && s.x >= s.until) || (s.dir < 0 && s.x <= s.from)) {
          // Nowhere left to run: hide in a crack.
          s.state = 'hidden';
          s.timer = SCARAB_PEEK;
          continue;
        }
        s.x = Math.max(s.from, Math.min(s.until, s.x + s.dir * SCARAB_FLEE_SPEED * dt));
        continue;
      }
      // Wander about, stopping now and then.
      s.state = 'wander';
      s.timer -= dt;
      if (s.timer <= 0) {
        const r = Math.sin(this.time * 3.1 + s.seed * 17) * 0.5 + 0.5;
        s.dir = r < 0.45 ? -1 : r < 0.9 ? 1 : 0;
        s.timer = 0.8 + r * 1.5;
      }
      s.x += s.dir * SCARAB_SPEED * dt;
      if (s.x >= s.until || s.x <= s.from) {
        s.x = Math.max(s.from, Math.min(s.until, s.x));
        s.dir = -s.dir;
      }
    }
  }

  // ------------------------------------------------------------- boulders

  updateBoulders(dt, pts) {
    let hurt = null;
    for (const b of this.boulders) {
      b.timer -= dt;
      if (b.state === 'wait' && b.timer <= 0) {
        b.state = 'warn';
        b.timer = BOULDER_WARN;
        this.events.push({ type: 'boulderWarn', x: b.x, y: b.y });
      } else if (b.state === 'warn' && b.timer <= 0) {
        b.state = 'roll';
        b.d = 0;
        this.events.push({ type: 'boulderRoll', x: b.x, y: b.y });
      } else if (b.state === 'roll') {
        const before = boulderAt(b, b.d);
        // It speeds up when it drops down.
        const ahead = boulderAt(b, b.d + 4);
        const falling = ahead.y > before.y + 1;
        b.d += b.speed * (falling ? 1.8 : 1) * dt;
        const at = boulderAt(b, b.d);
        b.spin += (at.x - before.x) / BOULDER_RADIUS;
        b.x = at.x;
        b.y = at.y;
        if (b.d >= b.length) {
          b.state = 'smash';
          b.timer = BOULDER_SMASH;
          this.events.push({ type: 'boulderSmash', x: b.x, y: b.y });
        } else if (pts.some(p => dist(p, b) < BOULDER_RADIUS + END_RADIUS * 0.6)) {
          hurt = 'boulder';
        }
      } else if (b.state === 'smash' && b.timer <= 0) {
        // A new boulder in the alcove.
        b.state = 'wait';
        b.timer = Math.max(0, b.every - BOULDER_WARN - b.length / b.speed - BOULDER_SMASH);
        b.d = 0;
        b.x = b.points[0].x;
        b.y = b.points[0].y;
      }
    }
    return hurt;
  }

  // ----------------------------------------------------------- dart traps

  /** Is the slime in front of a dart trap, where it can see it? */
  inLane(d, pts) {
    if (!d.cells.length) {
      return false;
    }
    return pts.some(p => pointSegmentDist(p, d.hole, d.end) < DART_LANE);
  }

  updateDarts(dt, pts) {
    let hurt = null;
    for (const d of this.darts) {
      d.timer -= dt;
      if (d.state === 'ready' && this.inLane(d, pts)) {
        d.state = 'warn';
        d.timer = DART_WARN;
        this.events.push({ type: 'dartWarn', x: d.hole.x, y: d.hole.y });
      } else if (d.state === 'warn' && d.timer <= 0) {
        d.state = 'reload';
        d.timer = DART_RELOAD;
        d.flying.push({ d: 0, x: d.hole.x, y: d.hole.y });
        this.events.push({ type: 'dartShoot', x: d.hole.x, y: d.hole.y });
      } else if (d.state === 'reload' && d.timer <= 0) {
        d.state = 'ready';
      }
      const range = d.cells.length * TILE;
      for (const f of d.flying) {
        f.d += DART_SPEED * dt;
        f.x = d.hole.x + d.dx * f.d;
        f.y = d.hole.y + d.dy * f.d;
        const tail = { x: f.x - d.dx * DART_LENGTH, y: f.y - d.dy * DART_LENGTH };
        if (pts.some(p => pointSegmentDist(p, tail, f) < 4 + END_RADIUS * 0.6)) {
          hurt = 'dart';
          f.d = Infinity; // it sticks in you and is gone
        }
      }
      // A dart that hits the far wall is gone.
      d.flying = d.flying.filter(f => f.d < range);
    }
    return hurt;
  }

  // ------------------------------------------------------------ sandfalls

  updateSandfalls(dt, slime, pts) {
    let hurt = null;
    for (const s of this.sandfalls) {
      const state = sandfallState(s, this.time);
      if (state !== s.state) {
        s.state = state;
        if (state !== 'off') {
          this.events.push({ type: state === 'warn' ? 'sandWarn' : 'sandOn', x: s.x, y: s.top });
        }
      }
      if (state !== 'on' || !pts.some(p => inSand(s, p))) {
        continue;
      }
      hurt = 'sand';
      // The sand pushes you down: you're knocked loose and fall (unless
      // you're already down on the floor under it).
      if (slime.falling) {
        slime.falling.vy = Math.max(slime.falling.vy, SAND_PUSH);
        slime.falling.vx *= 0.5;
      } else if (slime.center.y < s.bottom - END_RADIUS - 6) {
        slime.knockLoose(0, SAND_PUSH);
      }
    }
    return hurt;
  }

  // --------------------------------------------------------- secret doors

  /** Is an end of the slime touching a door's button or lever? */
  touchingSwitch(door, slime) {
    return slime.ends.some(e => dist(e, door) < SWITCH_TOUCH);
  }

  updateDoors(dt, slime) {
    for (const door of this.doors) {
      if (door.state === 'shut' && !slime.frozen && this.touchingSwitch(door, slime)) {
        door.state = 'opening';
        this.events.push({
          type: door.kind === 'lever' ? 'lever' : 'button',
          x: door.x,
          y: door.y,
        });
        this.events.push({ type: 'doorOpening', x: (door.c0 + door.c1 + 1) * (TILE / 2) });
      } else if (door.state === 'opening') {
        door.slide = Math.min(1, door.slide + dt / DOOR_SLIDE);
        if (door.slide >= 1) {
          door.state = 'open';
          setSecretDoor(this.level, door, true);
          // Anything stuck to the door lets go.
          slime.checkSupport(this.level);
          this.events.push({ type: 'doorOpen', x: (door.c0 + door.c1 + 1) * (TILE / 2) });
        }
      }
    }
  }

  // -------------------------------------------------------------- general

  /**
   * After really dying: mummies go back to where they started and boulders
   * back to their alcoves. Secret doors that are open stay open.
   */
  resetAfterDeath() {
    for (const m of this.mummies) {
      m.x = m.home;
      m.dir = m.home >= m.until ? -1 : 1;
      m.state = 'walk';
    }
    this.inMummy = null;
    for (const b of this.boulders) {
      b.state = 'wait';
      b.timer = b.every - BOULDER_WARN;
      b.d = 0;
      b.x = b.points[0].x;
      b.y = b.points[0].y;
    }
    for (const d of this.darts) {
      d.state = 'ready';
      d.flying = [];
    }
  }

  takeEvents() {
    const e = this.events;
    this.events = [];
    return e;
  }
}
