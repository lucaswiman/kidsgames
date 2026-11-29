import { END_RADIUS, TILE } from './constants.js';
import { circleHitsSolid, dist, pointSegmentDist } from './collision.js';
import { isPlatformKind, isSolidKind, TileKind, tileAt } from './level.js';
import { simulateShot } from './warehouse.js';

// Things in the Toy Box, where the slime is TINY and everything else is a
// giant toy. Wind-up toys march back and forth (they slowly wind down, stop,
// then wind back up), and they hurt. Towers of toy blocks topple over when you
// bump into them: the falling blocks hurt, and then they stay where they
// land, as sticky blocks to climb on. Toy trains chug back and forth along
// their tracks: one running you over hurts, but you can ride on its roof
// (trains are floating platforms, see floatingPlatforms in sky.js). Bouncy
// balls and spinning tops knock you away, but never hurt, and a
// jack-in-the-box pops up and launches you like a spring pad. In the last
// level a kid's hand walks a GIANT teddy bear after you (it's a chaser, see
// chaserPosition in hazards.js).

export const JACK_SPEED = 950;
export const JACK_ENTER = END_RADIUS + 18; // how close to a jack-in-the-box you have to touch it
export const JACK_GRIP = 5;
export const JACK_POP = 1.2; // the clown stays popped up this long (and can't launch again)

export const WINDUP_SPEED = 75; // a freshly wound-up toy marches this fast...
export const WINDUP_RUN = 5; // ...slowing down for this long until it stops...
export const WINDUP_REST = 1.5; // ...then its key turns and winds it back up for this long
export const WINDUP_STAGGER = 1.9; // wind-up toys take turns, this far apart
// What of a wind-up toy hurts: a fat line, `WINDUP_RADIUS` thick around it. A
// clockwork mouse is long and low, and a tin soldier is tall and thin.
export const WINDUP_RADIUS = 15;
export const WINDUP_SHAPES = {
  mouse: { from: { x: -18, y: -20 }, to: { x: 18, y: -20 } },
  soldier: { from: { x: 0, y: -16 }, to: { x: 0, y: -72 } },
};

export const TOP_SPEED = 120;
export const TOP_RADIUS = 24;
export const TOP_HEIGHT = 26; // the middle of a spinning top is this far above its floor
export const TOP_FLING = 420; // a spinning top flings you off sideways this hard...
export const TOP_LIFT = 360; // ...and up this hard
const TOP_REST = 1; // and then it can't fling you again for this long

export const BALL_RADIUS = 26;
export const BALL_GRAVITY = 900;
export const BALL_SPEED = 90; // sideways, in pixels per second
export const BALL_HEIGHT = 3; // how high (in tiles) a bouncy ball bounces, by default
export const BALL_KNOCK = 460; // a bouncy ball knocks you away this hard...
export const BALL_LIFT = 380; // ...and up this hard
const BALL_REST = 0.8;

export const TOWER_TOUCH = END_RADIUS + 4; // this close to a tower and you've bumped it
export const TOWER_TIP = 0.45; // a toppling tower tips over for this long...
export const TOWER_DROP = 0.3; // ...then its blocks drop into place for this long
export const BLOCK_RADIUS = TILE * 0.45; // a falling block hurts this close to its middle

export const BEAR_STEP = 1.4; // the hand walks the teddy bear one step this often
const BEAR_LURCH = 0.75; // how much faster (and slower) it goes during a step
const BEAR_HOP = 0.04; // the bear hops up this much of its size with each step

// The giant teddy bear, as ellipses: the middle (cx, cy) and radii (rx, ry),
// all as parts of its size. cx is measured from the front of the bear (its
// snout and paws), cy down from the top of its ears.
export const BEAR_PARTS = [
  { part: 'ear', cx: -0.38, cy: 0.09, rx: 0.07, ry: 0.07 },
  { part: 'ear', cx: -0.13, cy: 0.09, rx: 0.07, ry: 0.07 },
  { part: 'body', cx: -0.27, cy: 0.66, rx: 0.25, ry: 0.27 },
  { part: 'foot', cx: -0.42, cy: 0.92, rx: 0.12, ry: 0.08 },
  { part: 'foot', cx: -0.15, cy: 0.92, rx: 0.12, ry: 0.08 },
  { part: 'head', cx: -0.25, cy: 0.27, rx: 0.2, ry: 0.19 },
  { part: 'snout', cx: -0.09, cy: 0.32, rx: 0.09, ry: 0.07 },
  { part: 'paw', cx: -0.07, cy: 0.55, rx: 0.07, ry: 0.09 },
];

/** Where (from 0 to `period`) a repeating timer is at `time`. */
function cycle(time, period) {
  return ((time % period) + period) % period;
}

/** Blast off from a jack-in-the-box and see where the slime sticks (or null). */
export function simulateJack(level, jack) {
  return simulateShot(level, jack, jack.angle, 4, JACK_SPEED, JACK_GRIP);
}

/**
 * How fast a wind-up toy marches at `time` (it slows down as it winds down),
 * and whether it's 'marching' or being wound back up ('winding').
 */
export function windupState(time, offset = 0) {
  const t = cycle(time + offset, WINDUP_RUN + WINDUP_REST);
  if (t >= WINDUP_RUN) {
    return { state: 'winding', speed: 0 };
  }
  return { state: 'marching', speed: WINDUP_SPEED * (1 - t / WINDUP_RUN) };
}

/** The bouncy balls in a level (def.balls), ready to bounce. */
export function toyBalls(def) {
  return (def.balls || []).map(b => ({
    home: { x: (b.at[0] + 0.5) * TILE, y: (b.at[1] + 0.5) * TILE },
    dir: b.dir || 1,
    speed: b.speed || BALL_SPEED,
    // Bouncing off the floor this fast, it always gets back up this high.
    bounce: Math.sqrt(2 * BALL_GRAVITY * (b.height || BALL_HEIGHT) * TILE),
  }));
}

/**
 * Walk something along its floor (in row `row`) by `step` pixels, turning
 * around at walls and edges. Returns the new direction.
 */
function walkFloor(level, thing, step, radius) {
  const ahead = thing.x + thing.dir * (radius + 4);
  const col = Math.floor(ahead / TILE);
  const blocked = isSolidKind(tileAt(level, col, thing.row));
  const below = tileAt(level, col, thing.row + 1);
  if (blocked || !(isSolidKind(below) || isPlatformKind(below))) {
    thing.dir = -thing.dir;
  } else {
    thing.x += thing.dir * step;
  }
}

/** Is cell (col, row) somewhere a falling block can't go? */
function blocksFall(level, col, row) {
  return isSolidKind(tileAt(level, col, row));
}

/**
 * Where the blocks of a toppling tower land: block k (counting up from the
 * one above the bottom block, which stays put) tips over into column
 * col + dir * k, just above the bottom block's top, and drops straight down
 * until it lands on something (or, if something's already there, sits on top
 * of it). A block that would fall out of the level is lost (null). The
 * tower's own standing blocks must already be gone from `level`.
 */
export function towerLandings(level, tower) {
  const landings = [];
  for (let k = 1; k < tower.height; k++) {
    const col = tower.col + tower.dir * k;
    let row = tower.row - 1;
    if (col < 0 || col >= level.width) {
      landings.push(null);
      continue;
    }
    while (row >= 0 && blocksFall(level, col, row)) {
      row--;
    }
    while (
      row + 1 < level.height &&
      !blocksFall(level, col, row + 1) &&
      !isPlatformKind(tileAt(level, col, row + 1))
    ) {
      row++;
    }
    landings.push(row >= 0 && row + 1 < level.height ? { col, row } : null);
  }
  return landings;
}

/** Knock a tower down in `level`'s tiles: its blocks go, and the bottom one becomes a block. */
export function clearTower(level, tower) {
  for (const c of tower.cells) {
    level.tiles[c.row][c.col] = TileKind.EMPTY;
  }
  level.tiles[tower.row][tower.col] = TileKind.TOY_BLOCK;
}

/** Topple a tower right away (used by the level checker): returns where its blocks landed. */
export function toppleNow(level, tower) {
  clearTower(level, tower);
  const landings = towerLandings(level, tower);
  for (const c of landings) {
    if (c) {
      level.tiles[c.row][c.col] = TileKind.TOY_BLOCK;
    }
  }
  return landings;
}

/**
 * Where block k (1 and up) of a toppling tower is, `t` seconds after it
 * started toppling, and how far it's turned. It tips over around the top
 * corner of the bottom block, then drops down to `landing`.
 */
export function fallingBlock(tower, k, t, landing) {
  const pivot = { x: (tower.col + (tower.dir > 0 ? 1 : 0)) * TILE, y: tower.row * TILE };
  const rel = { x: (-tower.dir * TILE) / 2, y: -(k - 0.5) * TILE };
  const tip = Math.min(1, t / TOWER_TIP);
  const angle = tower.dir * (Math.PI / 2) * tip * tip;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const tipped = {
    x: pivot.x + rel.x * cos - rel.y * sin,
    y: pivot.y + rel.x * sin + rel.y * cos,
  };
  if (t <= TOWER_TIP || !landing) {
    return { ...tipped, angle };
  }
  const drop = Math.min(1, (t - TOWER_TIP) / TOWER_DROP);
  const to = { x: (landing.col + 0.5) * TILE, y: (landing.row + 0.5) * TILE };
  const ease = drop * drop;
  return {
    x: tipped.x + (to.x - tipped.x) * ease,
    y: tipped.y + (to.y - tipped.y) * ease,
    angle,
  };
}

/**
 * The giant teddy bear chasing you through an escape level
 * (chaser: { kind: 'bear', delay, speed }), `t` seconds after it starts
 * walking. A kid's hand walks it in from the left edge one step at a time:
 * it lurches forward and hops a little with each step, but never goes
 * backwards, and on average it moves `speed` pixels per second. It's as tall
 * as the whole level. `x` is its front (snout and paws), `top` is the top of
 * its ears, and `size` is how tall it is.
 */
export function bearPosition(chaser, level, t) {
  const w = (Math.PI * 2) / BEAR_STEP;
  const size = level.pixelHeight - 1.5 * TILE;
  const lift = ((1 - Math.cos(w * t)) / 2) * BEAR_HOP * size;
  return {
    x: -TILE + chaser.speed * (t - (BEAR_LURCH / w) * Math.sin(w * t)),
    dir: 1,
    size,
    top: TILE * 0.5 - lift,
    lift,
    step: t / BEAR_STEP,
  };
}

/**
 * How far forward (from `pos.x`) the bear reaches at height `y`, with every
 * part of it grown by `margin`; -Infinity if no part of it is at that height.
 */
export function bearFront(pos, y, margin = 0) {
  let front = -Infinity;
  for (const p of BEAR_PARTS) {
    const ry = p.ry * pos.size + margin;
    const dy = (y - (pos.top + p.cy * pos.size)) / ry;
    if (Math.abs(dy) < 1) {
      const rx = p.rx * pos.size + margin;
      front = Math.max(front, p.cx * pos.size + rx * Math.sqrt(1 - dy * dy));
    }
  }
  return front;
}

/**
 * Is point `p` (within `margin`) touching the bear, or behind its front
 * (it's walked over everything behind it)?
 */
export function bearHits(pos, p, margin = 0) {
  return p.x < pos.x + bearFront(pos, p.y, margin);
}

export class ToysStuff {
  /**
   * `sky` is the level's SkyStuff, which moves the toy trains (they're
   * floating platforms), and checks what's still holding the slime up when a
   * tower topples over.
   */
  constructor(level, sky = null) {
    this.level = level;
    this.sky = sky;
    this.jacks = level.jacks.map(j => ({ ...j, pop: 0 }));
    this.windups = level.windups.map((w, i) => ({
      ...w,
      home: w.x,
      dir: i % 2 ? -1 : 1,
      offset: i * WINDUP_STAGGER,
      state: 'marching',
      speed: WINDUP_SPEED,
      kind: i % 2 ? 'soldier' : 'mouse', // just for looks
      walked: 0, // how far it's walked (for its legs and its key)
    }));
    this.tops = level.tops.map((t, i) => ({
      ...t,
      home: t.x,
      dir: i % 2 ? -1 : 1,
      rest: 0,
      spin: 0, // just for looks
    }));
    this.balls = toyBalls(level.def).map(b => ({ ...b, x: b.home.x, y: b.home.y, vx: 0, vy: 0 }));
    this.balls.forEach(b => this.resetBall(b));
    this.towers = level.towers.map(t => ({
      ...t,
      state: 'standing', // then 'falling', then 'down'
      timer: 0,
      landings: [],
      wobble: 0, // just for looks
    }));
    this.time = 0;
    this.events = [];
  }

  /** Toy trains, for drawing (SkyStuff moves them). */
  get trains() {
    return this.sky ? this.sky.islands.filter(i => i.train) : [];
  }

  /** Is the slime settled somewhere, free to touch things (not falling or carried)? */
  free(slime) {
    return !slime.isFalling && !slime.frozen;
  }

  /**
   * Advance everything. `time` is the level time (the wind-up toys run on
   * it). Returns 'windup', 'blocks' or 'train' if the slime got hurt,
   * otherwise null.
   */
  update(dt, slime, time = this.time + dt) {
    this.time = time;
    const pts = slime.frozen ? [] : slime.bodyPoints(8);
    this.updateJacks(dt, slime);
    this.updateTops(dt, slime, pts);
    this.updateBalls(dt, slime, pts);
    const windup = this.updateWindups(dt, pts);
    const blocks = this.updateTowers(dt, slime, pts);
    const train = this.trainHits(pts);
    for (const t of this.trains) {
      // Toot toot! A train setting off again.
      const moving = t.pause <= 0;
      if (moving && t.wasMoving === false) {
        this.events.push({ type: 'trainGo', x: t.x, y: t.y });
      }
      t.wasMoving = moving;
    }
    return windup || blocks || train;
  }

  // -------------------------------------------------------- jack-in-the-boxes

  updateJacks(dt, slime) {
    for (const j of this.jacks) {
      j.pop = Math.max(0, j.pop - dt);
    }
    if (!this.free(slime)) {
      return;
    }
    const jack = this.jacks.find(j => j.pop <= 0 && slime.ends.some(e => dist(e, j) < JACK_ENTER));
    if (jack) {
      // POP! goes the clown, and off you go, sticking to the first sticky thing you hit.
      const cos = Math.cos(jack.angle);
      const sin = Math.sin(jack.angle);
      slime.launch(
        jack.x + cos * 30,
        jack.y + sin * 30,
        cos * JACK_SPEED,
        sin * JACK_SPEED,
        JACK_GRIP
      );
      jack.pop = JACK_POP;
      this.events.push({ type: 'jackPop', x: jack.x, y: jack.y });
    }
  }

  // ------------------------------------------------------------ wind-up toys

  /** The ends of the line through a wind-up toy that hurts to touch (see WINDUP_SHAPES). */
  windupShape(w) {
    const shape = WINDUP_SHAPES[w.kind];
    const floor = (w.row + 1) * TILE;
    return {
      from: { x: w.x + shape.from.x, y: floor + shape.from.y },
      to: { x: w.x + shape.to.x, y: floor + shape.to.y },
    };
  }

  updateWindups(dt, pts) {
    let hurt = null;
    this.windups.forEach(w => {
      const { state, speed } = windupState(this.time, w.offset);
      if (state !== w.state) {
        w.state = state;
        this.events.push({ type: state === 'winding' ? 'windupStop' : 'windupGo', x: w.x, y: w.y });
      }
      w.speed = speed;
      const before = w.x;
      walkFloor(this.level, w, speed * dt, WINDUP_RADIUS);
      w.walked += Math.abs(w.x - before);
      const { from, to } = this.windupShape(w);
      if (pts.some(p => pointSegmentDist(p, from, to) < WINDUP_RADIUS + END_RADIUS * 0.6)) {
        hurt = 'windup';
      }
    });
    return hurt;
  }

  // ----------------------------------------------------------- spinning tops

  /** Where a spinning top's middle is. */
  topCenter(t) {
    return { x: t.x, y: (t.row + 1) * TILE - TOP_HEIGHT };
  }

  updateTops(dt, slime, pts) {
    for (const top of this.tops) {
      top.rest = Math.max(0, top.rest - dt);
      top.spin += dt * 18;
      walkFloor(this.level, top, TOP_SPEED * dt, TOP_RADIUS);
      const c = this.topCenter(top);
      const hit = pts.find(p => dist(p, c) < TOP_RADIUS + END_RADIUS * 0.8);
      if (hit && top.rest <= 0 && this.free(slime)) {
        // Whirr-WHACK! It flings you off (and spins away the other way).
        const away = Math.sign(slime.center.x - c.x) || -top.dir;
        slime.knockLoose(away * TOP_FLING, -TOP_LIFT);
        top.dir = -away;
        top.rest = TOP_REST;
        this.events.push({ type: 'topBump', x: c.x, y: c.y });
      }
    }
  }

  // ------------------------------------------------------------ bouncy balls

  resetBall(b) {
    b.x = b.home.x;
    b.y = b.home.y;
    b.vx = b.dir * b.speed;
    b.vy = 0;
    b.rest = 0;
  }

  updateBalls(dt, slime, pts) {
    for (const b of this.balls) {
      b.rest = Math.max(0, b.rest - dt);
      this.moveBall(b, dt);
      const hit = pts.find(p => dist(p, b) < BALL_RADIUS + END_RADIUS * 0.8);
      if (hit && b.rest <= 0 && this.free(slime)) {
        // BONK! It knocks you away, and bounces off the other way.
        const away = Math.sign(slime.center.x - b.x) || -Math.sign(b.vx) || 1;
        slime.knockLoose(away * BALL_KNOCK, -BALL_LIFT);
        b.vx = -away * b.speed;
        b.rest = BALL_REST;
        this.events.push({ type: 'ballBump', x: b.x, y: b.y });
      }
    }
  }

  moveBall(b, dt) {
    const level = this.level;
    if (circleHitsSolid(level, b, BALL_RADIUS - 2)) {
      // Something landed on it (or moved into it): it pops back home.
      this.resetBall(b);
      return;
    }
    b.vy = Math.min(1100, b.vy + BALL_GRAVITY * dt);
    const steps = Math.max(1, Math.ceil((Math.hypot(b.vx, b.vy) * dt) / 4));
    for (let i = 0; i < steps; i++) {
      const nx = b.x + (b.vx * dt) / steps;
      if (circleHitsSolid(level, { x: nx, y: b.y }, BALL_RADIUS)) {
        b.vx = -b.vx;
      } else {
        b.x = nx;
      }
      const ny = b.y + (b.vy * dt) / steps;
      if (circleHitsSolid(level, { x: b.x, y: ny }, BALL_RADIUS)) {
        if (b.vy > 0) {
          // Boing! Off the floor, always back up just as high.
          b.vy = -b.bounce;
          this.events.push({ type: 'ballBounce', x: b.x, y: b.y });
        } else {
          b.vy = Math.abs(b.vy) * 0.5;
        }
      } else {
        b.y = ny;
      }
    }
    if (b.y > level.pixelHeight + TILE) {
      this.resetBall(b);
    }
  }

  // --------------------------------------------------------- toy block towers

  /** Is point `p` touching the standing tower `t`? */
  touchesTower(t, p) {
    const left = t.col * TILE;
    const top = (t.row - t.height + 1) * TILE;
    const dx = Math.max(left - p.x, 0, p.x - (left + TILE));
    const dy = Math.max(top - p.y, 0, p.y - (t.row + 1) * TILE);
    return dx * dx + dy * dy < TOWER_TOUCH * TOWER_TOUCH;
  }

  updateTowers(dt, slime, pts) {
    let hurt = null;
    const body = slime.isFalling ? [slime.falling] : pts;
    for (const t of this.towers) {
      t.wobble = Math.max(0, t.wobble - dt);
      if (t.state === 'standing') {
        if (body.some(p => this.touchesTower(t, p))) {
          this.topple(t, slime);
        }
        continue;
      }
      if (t.state !== 'falling') {
        continue;
      }
      t.timer += dt;
      for (let k = 1; k < t.height; k++) {
        const b = fallingBlock(t, k, t.timer, t.landings[k - 1]);
        if (pts.some(p => dist(p, b) < BLOCK_RADIUS + END_RADIUS * 0.6)) {
          hurt = 'blocks';
        }
      }
      if (t.timer >= TOWER_TIP + TOWER_DROP) {
        this.landBlocks(t);
        // A block that lands on you hurts, too.
        if (t.landings.some(c => c && pts.some(p => touchesCell(p, END_RADIUS - 2, c)))) {
          hurt = 'blocks';
        }
      }
    }
    return hurt;
  }

  /** Bump! The tower wobbles and starts to topple over. */
  topple(t, slime) {
    clearTower(this.level, t);
    t.landings = towerLandings(this.level, t);
    t.state = 'falling';
    t.timer = 0;
    this.events.push({ type: 'topple', x: (t.col + 0.5) * TILE, y: (t.row - 1) * TILE });
    // Anything leaning on the tower lets go.
    if (this.sky) {
      this.sky.checkSupport(slime);
    } else if (this.free(slime)) {
      slime.checkSupport(this.level);
    }
  }

  /** CRASH! The blocks land, and stay there as sticky blocks. */
  landBlocks(t) {
    for (const c of t.landings) {
      if (c) {
        this.level.tiles[c.row][c.col] = TileKind.TOY_BLOCK;
      }
    }
    t.state = 'down';
    this.events.push({ type: 'crash', x: (t.col + t.dir * 2 + 0.5) * TILE, y: t.row * TILE });
  }

  // -------------------------------------------------------------- toy trains

  /**
   * Is the slime in front of a moving toy train (about to be run over)?
   * Riding on its roof is fine, and so is being behind it.
   */
  trainHits(pts) {
    for (const train of this.trains) {
      const heading = this.trainHeading(train);
      if (!heading) {
        continue;
      }
      const front = heading > 0 ? train.x + train.width * TILE : train.x;
      const hit = pts.some(p => {
        const ahead = (p.x - front) * heading;
        return ahead > -14 && ahead < TILE / 2 + 6 && p.y > train.y + 6 && p.y < train.y + TILE + 4;
      });
      if (hit) {
        return 'train';
      }
    }
    return null;
  }

  /** Which way a toy train is heading right now (1 right, -1 left, 0 stopped). */
  trainHeading(train) {
    if (train.pause > 0) {
      return 0;
    }
    const target = train.dir > 0 ? train.to : train.from;
    return Math.sign(target.x - train.x);
  }

  // ---------------------------------------------------------------- general

  /**
   * After really dying: the moving toys go back where they started, and the
   * jack-in-the-boxes close. Toppled towers stay toppled (their blocks might
   * be the only way across), and a tower that was still falling lands.
   */
  resetAfterDeath() {
    for (const w of this.windups) {
      w.x = w.home;
    }
    for (const t of this.tops) {
      t.x = t.home;
      t.rest = 0;
    }
    for (const b of this.balls) {
      this.resetBall(b);
    }
    for (const j of this.jacks) {
      j.pop = 0;
    }
    for (const t of this.towers) {
      if (t.state === 'falling') {
        this.landBlocks(t);
      }
    }
  }

  takeEvents() {
    const e = this.events;
    this.events = [];
    return e;
  }
}

/** Is a circle at `p` touching cell { col, row }? */
function touchesCell(p, r, c) {
  const dx = Math.max(c.col * TILE - p.x, 0, p.x - (c.col + 1) * TILE);
  const dy = Math.max(c.row * TILE - p.y, 0, p.y - (c.row + 1) * TILE);
  return dx * dx + dy * dy < r * r;
}
