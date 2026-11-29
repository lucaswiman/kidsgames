import { END_RADIUS, TILE } from './constants.js';
import { circleHitsDeadly, circleHitsSolid, dist } from './collision.js';
import { isPlatformKind, isSolidKind, TileKind, tileAt } from './level.js';

// Things in the Forest, a big old woodland with tall trees, logs and
// mushrooms. Squirrels sit up on branches and drop acorns and pinecones on
// you (they hurt). Woodpeckers peck holes in the smooth tree trunks, and each
// hole is a new spot to stick to. Beehives buzz when you get close, and then
// the bees chase you (they hurt if they catch you), until you get far enough
// away, hide inside a hollow log, or they get tired, and fly back home. Some
// logs roll back and forth along the floor and hurt if they run you over;
// hollow logs (see placeHollowLogs in level.js) are tunnels to squeeze
// through. Giant mushrooms bounce you up like hammocks (see island.js), and
// leaf piles you sink into hide what's under them: sometimes nothing, and
// sometimes water (see placeLeafPiles in level.js). Soggy piles hiding water
// sparkle a little, and once you've found one it stays uncovered.

export const WOODPECKER_WAKE = 6 * TILE; // come this close and a woodpecker starts pecking
export const PECK_TIME = 1.4; // it pecks this long to make each hole...
export const WOODPECKER_SPEED = 170; // ...then flies to the next spot this fast
export const WOODPECKER_CLING = 12; // it clings this far out from the side of the trunk

export const SQUIRREL_RANGE = 4 * TILE; // a squirrel notices you this far past the ends of its branch...
export const SQUIRREL_DEPTH = 9 * TILE; // ...and this far below it
export const SQUIRREL_AIM = 0.75 * TILE; // it only drops one when it's about right over you
export const SQUIRREL_SPEED = 110; // it scampers along its branch this fast to get above you
export const SQUIRREL_WINDUP = 0.75; // it holds up its acorn this long first, as a warning
export const SQUIRREL_EVERY = 2.4; // then it rests this long before the next one
export const SQUIRREL_SIT = 14; // it sits this far above its branch
export const ACORN_RADIUS = 10; // acorns (pinecones are a bit bigger)
export const PINECONE_RADIUS = 13;
const ACORN_GRAVITY = 1000;

export const HIVE_RANGE = 3.5 * TILE; // come this close to a beehive and the bees come out...
export const BEE_WARN = 0.8; // ...after buzzing louder and louder for this long
export const BEE_SPEED = 95; // they chase you this fast (slower than you can stretch)...
export const BEE_CHASE = 6; // ...for this long at most...
export const BEE_GIVE_UP = 7 * TILE; // ...or until you're this far from their hive
export const BEE_RETURN = 180; // then they fly home this fast...
export const BEE_REST = 3; // ...and rest this long before they can chase you again
export const BEE_RADIUS = 16; // how big the swarm is
export const HIVE_HANG = 22; // a hive's middle hangs this far below the top of its cell

export const LOG_RADIUS = 21; // a rolling log
export const LOG_SPEED = 90;
export const LOG_REST = 1.5; // it stops and rocks this long at each end (sneak past now!)

/** The spots a woodpecker clings to while pecking each of its holes, in order. */
export function woodpeckerPerches(level, wp) {
  return wp.holes.map(([col, row]) => {
    // It clings to whichever side of the trunk is open (the left if both are).
    const side = isSolidKind(tileAt(level, col - 1, row)) ? 1 : -1;
    const x = side < 0 ? col * TILE - WOODPECKER_CLING : (col + 1) * TILE + WOODPECKER_CLING;
    return { x, y: (row + 0.5) * TILE, col, row, side };
  });
}

/** Peck a hole in a tree trunk: that cell becomes sticky. */
export function peckHole(level, col, row) {
  level.tiles[row][col] = TileKind.BARK_HOLE;
}

/** Where a beehive (def.hives) hangs: the middle of the hive. */
export function hiveCenter(h) {
  return { x: (h.at[0] + 0.5) * TILE, y: h.at[1] * TILE + HIVE_HANG };
}

/** Is point `p` inside one of the level's hollow logs (hiding from the bees)? */
export function insideHollowLog(level, p) {
  return level.hollowLogs.some(
    h =>
      p.x > h.col * TILE &&
      p.x < (h.col + h.length) * TILE &&
      p.y > h.row * TILE &&
      p.y < (h.row + 1) * TILE
  );
}

/** The rolling logs in a level (def.rollingLogs), ready to roll. */
export function rollingLogs(def) {
  return (def.rollingLogs || []).map(l => {
    const y = (l.at[1] + 1) * TILE - LOG_RADIUS;
    const a = (l.at[0] + 0.5) * TILE;
    const b = (l.to + 0.5) * TILE;
    return { from: Math.min(a, b), to: Math.max(a, b), home: a, y, speed: l.speed || LOG_SPEED };
  });
}

/** Is point `p` (thickened by `r`) touching any cell of the leaf pile `pile`? */
export function touchesPile(pile, p, r = 0) {
  const left = pile.col * TILE;
  const right = (pile.col + pile.width) * TILE;
  const top = pile.row * TILE;
  const dx = Math.max(left - p.x, 0, p.x - right);
  const dy = Math.max(top - p.y, 0, p.y - (top + TILE));
  return dx * dx + dy * dy <= r * r;
}

export class ForestStuff {
  constructor(level) {
    this.level = level;
    this.woodpeckers = (level.def.woodpeckers || []).map(wp => {
      const perches = woodpeckerPerches(level, wp);
      return {
        perches,
        x: perches[0].x,
        y: perches[0].y,
        side: perches[0].side,
        state: 'sleep', // then 'peck', 'fly', 'peck'... and 'done'
        index: 0, // which hole it's working on
        timer: 0,
      };
    });
    this.squirrels = (level.def.squirrels || []).map((s, i) => {
      const a = (s.at[0] + 0.5) * TILE;
      const b = ((s.to ?? s.at[0]) + 0.5) * TILE;
      return {
        x: a,
        home: a,
        y: (s.at[1] + 1) * TILE - SQUIRREL_SIT,
        min: Math.min(a, b),
        max: Math.max(a, b),
        dir: 1,
        state: 'sit', // or 'windup'
        timer: 0,
        cooldown: 1 + i * 0.7,
        pinecone: i % 2 === 1, // what it drops next (they take turns)
        tail: 0, // just for looks
      };
    });
    this.acorns = [];
    this.hives = (level.def.hives || []).map(h => {
      const home = hiveCenter(h);
      return { home, x: home.x, y: home.y, state: 'home', timer: 0, shake: 0 };
    });
    this.logs = rollingLogs(level.def).map(l => ({
      ...l,
      x: l.home,
      dir: l.home >= l.to ? -1 : 1,
      pause: 0,
      spin: 0,
    }));
    this.piles = level.leafPiles.map(p => ({ ...p, revealed: false, rustle: 0, touched: false }));
    this.mushrooms = level.mushrooms.map(m => ({ ...m, squash: 0 }));
    this.time = 0;
    this.events = [];
  }

  /** Is the slime somewhere forest critters can get it? (Not inside a cannon or a claw.) */
  canHurt(slime) {
    return !slime.frozen;
  }

  /**
   * Advance everything. Returns 'acorn', 'bees' or 'log' if the slime got
   * hurt, otherwise null.
   */
  update(dt, slime, time = this.time + dt) {
    this.time = time;
    const pts = this.canHurt(slime) ? slime.bodyPoints(8) : [];
    this.updateWoodpeckers(dt, slime);
    this.updatePiles(dt, pts);
    this.updateMushrooms(dt, slime);
    const acorn = this.updateSquirrels(dt, slime, pts);
    const bees = this.updateBees(dt, slime, pts);
    const log = this.updateLogs(dt, pts);
    return acorn || bees || log;
  }

  // ------------------------------------------------------------ woodpeckers

  updateWoodpeckers(dt, slime) {
    const c = slime.center;
    for (const wp of this.woodpeckers) {
      if (wp.state === 'sleep') {
        if (dist(c, wp.perches[0]) < WOODPECKER_WAKE) {
          // Knock knock! It wakes up and gets to work.
          wp.state = 'peck';
          wp.timer = PECK_TIME;
          this.events.push({ type: 'peck', x: wp.x, y: wp.y });
        }
      } else if (wp.state === 'peck') {
        wp.timer -= dt;
        if (wp.timer <= 0) {
          const hole = wp.perches[wp.index];
          peckHole(this.level, hole.col, hole.row);
          this.events.push({ type: 'hole', x: (hole.col + 0.5) * TILE, y: hole.y });
          wp.index++;
          wp.state = wp.index < wp.perches.length ? 'fly' : 'done';
        }
      } else if (wp.state === 'fly') {
        const to = wp.perches[wp.index];
        const d = dist(wp, to);
        const step = WOODPECKER_SPEED * dt;
        if (d <= step) {
          wp.x = to.x;
          wp.y = to.y;
          wp.side = to.side;
          wp.state = 'peck';
          wp.timer = PECK_TIME;
          this.events.push({ type: 'peck', x: wp.x, y: wp.y });
        } else {
          wp.x += ((to.x - wp.x) / d) * step;
          wp.y += ((to.y - wp.y) / d) * step;
          wp.side = to.x > wp.x ? 1 : -1;
        }
      }
    }
  }

  /** How many holes have been pecked so far (all the woodpeckers together). */
  get holes() {
    return this.woodpeckers.reduce((n, wp) => n + wp.index, 0);
  }

  // ------------------------------------------------------------- leaf piles

  updatePiles(dt, pts) {
    for (const pile of this.piles) {
      pile.rustle = Math.max(0, pile.rustle - dt * 1.5);
      const touching = pts.some(p => touchesPile(pile, p, END_RADIUS * 0.6));
      if (touching && !pile.touched) {
        pile.rustle = 1;
        const x = (pile.col + pile.width / 2) * TILE;
        const y = (pile.row + 0.5) * TILE;
        if (pile.water && !pile.revealed) {
          // SPLASH! There was water under there. Now you know.
          pile.revealed = true;
          this.events.push({ type: 'splash', x, y });
        } else {
          this.events.push({ type: 'rustle', x, y });
        }
      }
      pile.touched = touching;
    }
  }

  // -------------------------------------------------------------- mushrooms

  updateMushrooms(dt, slime) {
    for (const m of this.mushrooms) {
      const on =
        !slime.isFalling &&
        slime.ends.some(
          e =>
            e.state === 'stuck' &&
            e.x > m.col * TILE &&
            e.x < (m.col + m.width) * TILE &&
            Math.abs(e.y - (m.row * TILE - END_RADIUS)) < 10
        );
      m.squash = on ? Math.min(1, m.squash + dt * 8) : Math.max(0, m.squash - dt * 4);
    }
  }

  // -------------------------------------------------------------- squirrels

  updateSquirrels(dt, slime, pts) {
    const c = slime.center;
    const target = this.canHurt(slime);
    for (const s of this.squirrels) {
      s.cooldown = Math.max(0, s.cooldown - dt);
      s.tail += dt;
      const below = c.y > s.y + TILE * 0.5 && c.y - s.y < SQUIRREL_DEPTH;
      const off = Math.max(s.min - c.x, 0, c.x - s.max);
      const near = target && below && off < SQUIRREL_RANGE;
      if (s.state === 'windup') {
        s.timer -= dt;
        if (s.timer <= 0) {
          this.dropAcorn(s);
          s.state = 'sit';
          s.cooldown = SQUIRREL_EVERY;
        }
        continue;
      }
      if (!near) {
        continue;
      }
      // Scamper along the branch to get right above you...
      const goal = Math.max(s.min, Math.min(s.max, c.x));
      const step = SQUIRREL_SPEED * dt;
      if (Math.abs(goal - s.x) > step) {
        s.dir = Math.sign(goal - s.x);
        s.x += s.dir * step;
      } else {
        s.x = goal;
      }
      // ...and when it's right over you, hold up an acorn (that's your warning!).
      if (s.cooldown <= 0 && s.x === goal && Math.abs(c.x - s.x) < SQUIRREL_AIM) {
        s.state = 'windup';
        s.timer = SQUIRREL_WINDUP;
        this.events.push({ type: 'chitter', x: s.x, y: s.y });
      }
    }
    return this.updateAcorns(dt, pts);
  }

  /** Let go of an acorn (or a pinecone): it falls straight down. */
  dropAcorn(s) {
    this.acorns.push({
      x: s.x + s.dir * 6,
      y: s.y + 4,
      vy: 40,
      pinecone: s.pinecone,
      r: s.pinecone ? PINECONE_RADIUS : ACORN_RADIUS,
      spin: 0,
    });
    s.pinecone = !s.pinecone;
    this.events.push({ type: 'drop', x: s.x, y: s.y });
  }

  updateAcorns(dt, pts) {
    let hurt = null;
    for (const a of this.acorns) {
      a.vy = Math.min(900, a.vy + ACORN_GRAVITY * dt);
      a.spin += dt * 6;
      const steps = Math.max(1, Math.ceil((a.vy * dt) / 4));
      for (let i = 0; i < steps && !a.gone; i++) {
        a.y += (a.vy * dt) / steps;
        if (pts.some(p => dist(p, a) < a.r + END_RADIUS * 0.6)) {
          hurt = 'acorn';
          a.gone = true;
          this.events.push({ type: 'bonk', x: a.x, y: a.y });
        } else if (
          circleHitsSolid(this.level, a, a.r * 0.6) ||
          circleHitsDeadly(this.level, a, a.r * 0.6)
        ) {
          a.gone = true;
          this.events.push({ type: 'thud', x: a.x, y: a.y, pinecone: a.pinecone });
        }
      }
      if (a.y > this.level.pixelHeight + TILE) {
        a.gone = true;
      }
    }
    this.acorns = this.acorns.filter(a => !a.gone);
    return hurt;
  }

  // ------------------------------------------------------------------- bees

  /** Is the slime hiding where the bees won't follow (inside a hollow log)? */
  hiding(slime) {
    return slime.ends.every(e => insideHollowLog(this.level, e));
  }

  updateBees(dt, slime, pts) {
    let hurt = null;
    const c = slime.center;
    const target = this.canHurt(slime) && !this.hiding(slime);
    for (const h of this.hives) {
      h.shake = Math.max(0, h.shake - dt);
      if (h.state === 'home') {
        if (target && pts.some(p => dist(p, h.home) < HIVE_RANGE)) {
          // Bzzz... BZZZZ! Get away from the hive!
          h.state = 'warn';
          h.timer = BEE_WARN;
          this.events.push({ type: 'buzz', x: h.home.x, y: h.home.y });
        }
      } else if (h.state === 'warn') {
        h.shake = 0.2;
        h.timer -= dt;
        if (h.timer <= 0) {
          h.state = 'chase';
          h.timer = BEE_CHASE;
          this.events.push({ type: 'swarm', x: h.home.x, y: h.home.y });
        }
      } else if (h.state === 'chase') {
        h.timer -= dt;
        if (!target || h.timer <= 0 || dist(c, h.home) > BEE_GIVE_UP) {
          // They give up and fly home.
          this.beesGoHome(h);
          continue;
        }
        this.moveBees(h, c, BEE_SPEED * dt);
        if (pts.some(p => dist(p, h) < BEE_RADIUS + END_RADIUS * 0.6)) {
          hurt = 'bees';
          this.beesGoHome(h);
        }
      } else if (h.state === 'return') {
        // (Flying home they go over and around things, so they never get stuck.)
        const d = dist(h, h.home);
        const step = BEE_RETURN * dt;
        if (d <= step) {
          h.x = h.home.x;
          h.y = h.home.y;
          h.state = 'rest';
          h.timer = BEE_REST;
        } else {
          h.x += ((h.home.x - h.x) / d) * step;
          h.y += ((h.home.y - h.y) / d) * step;
        }
      } else if (h.state === 'rest') {
        h.timer -= dt;
        if (h.timer <= 0) {
          h.state = 'home';
        }
      }
    }
    return hurt;
  }

  beesGoHome(h) {
    h.state = 'return';
    this.events.push({ type: 'beesHome', x: h.x, y: h.y });
  }

  /** Chase toward `to`, sliding along walls (bees can't fly through trees). */
  moveBees(h, to, step) {
    const d = dist(h, to);
    if (d < 1) {
      return;
    }
    const nx = h.x + ((to.x - h.x) / d) * step;
    const ny = h.y + ((to.y - h.y) / d) * step;
    const r = BEE_RADIUS * 0.6;
    if (!circleHitsSolid(this.level, { x: nx, y: h.y }, r)) {
      h.x = nx;
    }
    if (!circleHitsSolid(this.level, { x: h.x, y: ny }, r)) {
      h.y = ny;
    }
  }

  /** Are any bees out chasing (or about to)? */
  get beesOut() {
    return this.hives.some(h => h.state === 'warn' || h.state === 'chase');
  }

  // ------------------------------------------------------------ rolling logs

  /** Is the rolling log `l` rolling right now (when it hurts)? */
  rolling(l) {
    return l.pause <= 0;
  }

  updateLogs(dt, pts) {
    let hurt = null;
    for (const l of this.logs) {
      if (l.pause > 0) {
        l.pause -= dt;
        if (l.pause <= 0) {
          this.events.push({ type: 'logGo', x: l.x, y: l.y });
        }
      } else {
        const before = l.x;
        l.x += l.dir * l.speed * dt;
        if (l.x >= l.to || l.x <= l.from) {
          // Thunk! It bumps the end of its path and rocks to a stop.
          l.x = Math.max(l.from, Math.min(l.to, l.x));
          l.dir = -l.dir;
          l.pause = LOG_REST;
          this.events.push({ type: 'logStop', x: l.x, y: l.y });
        }
        l.spin += (l.x - before) / LOG_RADIUS;
        if (pts.some(p => dist(p, l) < LOG_RADIUS + END_RADIUS * 0.6)) {
          hurt = 'log';
        }
      }
    }
    return hurt;
  }

  // ---------------------------------------------------------------- general

  /**
   * After really dying: squirrels go back to their spots, acorns vanish, the
   * bees go home to rest, and rolling logs start over. Woodpecker holes stay
   * pecked, and leaf piles you've found water under stay uncovered.
   */
  resetAfterDeath() {
    for (const s of this.squirrels) {
      s.x = s.home;
      s.state = 'sit';
      s.cooldown = 1.5;
    }
    this.acorns = [];
    for (const h of this.hives) {
      h.x = h.home.x;
      h.y = h.home.y;
      h.state = 'rest';
      h.timer = BEE_REST;
    }
    for (const l of this.logs) {
      l.x = l.home;
      l.dir = l.home >= l.to ? -1 : 1;
      l.pause = LOG_REST;
    }
    for (const pile of this.piles) {
      pile.touched = false;
    }
  }

  takeEvents() {
    const e = this.events;
    this.events = [];
    return e;
  }
}

/** Is cell (col, row) somewhere a squirrel can sit (a branch or a one-way platform under it)? */
export function squirrelPerch(level, col, row) {
  return tileAt(level, col, row) === TileKind.EMPTY && isPlatformKind(tileAt(level, col, row + 1));
}
