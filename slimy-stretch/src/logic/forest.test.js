import { describe, expect, it } from 'vitest';
import {
  isBouncyKind,
  isDeadlyKind,
  isSolidKind,
  isStickyKind,
  parseLevel as parseMap,
  TileKind,
} from './level.js';
import { Slime } from './slime.js';
import { END_RADIUS, TILE } from './constants.js';
import { circleHitsDeadly, findStickSpot } from './collision.js';
import { solveLevel } from './solver.js';
import { simulateBounce } from './island.js';
import {
  BEE_CHASE,
  BEE_REST,
  BEE_WARN,
  ForestStuff,
  HIVE_HANG,
  insideHollowLog,
  LOG_REST,
  PECK_TIME,
  rollingLogs,
  SQUIRREL_WINDUP,
  woodpeckerPerches,
} from './forest.js';

/** Little test maps don't all need an exit door. */
function parseLevel(def) {
  return parseMap(def.map.some(r => r.includes('E')) ? def : { ...def, type: 'boss' });
}

function slimeAt(x, y) {
  const slime = new Slime({ x, y });
  slime.falling = null;
  return slime;
}

/** A slime sitting on top of the floor in row `row`, in column `col`. */
function sittingAt(col, row) {
  return slimeAt((col + 0.5) * TILE, row * TILE - END_RADIUS - 1);
}

/** Run the slime and the forest together for a while; returns the hurts. */
function run(forest, slime, level, seconds) {
  const hurts = [];
  for (let k = 0; k < Math.round(seconds * 60); k++) {
    slime.update(1 / 60, level);
    const h = forest.update(1 / 60, slime);
    if (h) {
      hurts.push(h);
    }
  }
  return hurts;
}

const types = forest => forest.takeEvents().map(e => e.type);

describe('forest level fields', () => {
  it('puts giant mushroom caps in: solid, sticky and bouncy', () => {
    const level = parseLevel({
      id: 't',
      map: ['#......#', '#S.....#', '########'],
      mushrooms: [{ at: [3, 1] }],
    });
    expect(level.mushrooms).toEqual([
      {
        col: 3,
        row: 1,
        width: 3,
        cells: [
          { col: 3, row: 1 },
          { col: 4, row: 1 },
          { col: 5, row: 1 },
        ],
      },
    ]);
    expect(level.tiles[1].slice(3, 6)).toEqual([
      TileKind.MUSHROOM,
      TileKind.MUSHROOM,
      TileKind.MUSHROOM,
    ]);
    expect(isSolidKind(TileKind.MUSHROOM)).toBe(true);
    expect(isStickyKind(TileKind.MUSHROOM)).toBe(true);
    expect(isBouncyKind(TileKind.MUSHROOM)).toBe(true);
    // Only in empty cells.
    expect(() =>
      parseLevel({ id: 't', map: ['#S..#', '#####'], mushrooms: [{ at: [1, 1] }] })
    ).toThrow();
  });

  it('lays hollow logs down: sticky bark above and below, hollow inside', () => {
    const level = parseLevel({
      id: 't',
      map: ['#......#', '#S..T..#', '#......#', '########'],
      hollowLogs: [{ at: [2, 1], length: 4 }],
    });
    for (let col = 2; col < 6; col++) {
      expect(level.tiles[0][col]).toBe(TileKind.HOLLOW_LOG);
      expect(level.tiles[1][col]).toBe(TileKind.EMPTY);
      expect(level.tiles[2][col]).toBe(TileKind.HOLLOW_LOG);
    }
    expect(isSolidKind(TileKind.HOLLOW_LOG)).toBe(true);
    expect(isStickyKind(TileKind.HOLLOW_LOG)).toBe(true);
    expect(insideHollowLog(level, { x: 3 * TILE, y: 1.5 * TILE })).toBe(true);
    expect(insideHollowLog(level, { x: 3 * TILE, y: 2.5 * TILE })).toBe(false);
    expect(insideHollowLog(level, { x: 7 * TILE, y: 1.5 * TILE })).toBe(false);
  });

  it('piles leaves up: safe piles you sink into and stick, soggy ones hiding water', () => {
    const level = parseLevel({
      id: 't',
      map: ['#S..T.WW#', '#########'],
      leafPiles: [{ at: [3, 0] }, { at: [6, 0] }],
    });
    expect(level.leafPiles.map(p => p.water)).toEqual([false, true]);
    // (A token can hide in a safe pile.)
    expect(level.tiles[0].slice(3, 8)).toEqual([
      TileKind.LEAF_PILE,
      TileKind.LEAF_PILE,
      TileKind.EMPTY,
      TileKind.WATER,
      TileKind.WATER,
    ]);
    expect(isSolidKind(TileKind.LEAF_PILE)).toBe(false);
    expect(isStickyKind(TileKind.LEAF_PILE)).toBe(true);
    expect(isDeadlyKind(TileKind.LEAF_PILE)).toBe(false);
    // An end let go in a safe pile sticks right there, even off the floor.
    const p = { x: 3.5 * TILE, y: 0.3 * TILE };
    expect(findStickSpot(level, p, END_RADIUS, 34)).toEqual(p);
    // A pile hides one thing or the other, never both.
    expect(() =>
      parseLevel({ id: 't', map: ['#S.W#', '#####'], leafPiles: [{ at: [2, 0] }] })
    ).toThrow();
  });

  it('bounces you up high off a giant mushroom', () => {
    const level = parseLevel({
      id: 't',
      map: ['########', ...Array(5).fill('#......#'), '#S.....#', '########'],
      mushrooms: [{ at: [3, 6] }],
    });
    const landing = simulateBounce(level, { x: 4.5 * TILE, y: 6 * TILE - END_RADIUS - 1 });
    expect(landing).toBeTruthy();
    // All the way up to the ceiling, 5 tiles up.
    expect(landing.y).toBeLessThan(2 * TILE);
  });
});

describe('woodpeckers', () => {
  const map = [
    '#....I....#',
    '#....I....#',
    '#....I....#',
    '#....I....#',
    '#....I....#',
    '#S...I....#',
    '###########',
  ];
  const def = {
    id: 't',
    map,
    woodpeckers: [
      {
        holes: [
          [5, 4],
          [5, 1],
        ],
      },
    ],
  };

  it('clings to the open side of the trunk', () => {
    const level = parseLevel(def);
    const perches = woodpeckerPerches(level, def.woodpeckers[0]);
    expect(perches.map(p => p.side)).toEqual([-1, -1]);
    expect(perches[0].x).toBeLessThan(5 * TILE);
    const right = parseLevel({ ...def, map: map.map(r => `${r.slice(0, 4)}#${r.slice(5)}`) });
    expect(woodpeckerPerches(right, def.woodpeckers[0])[0].side).toBe(1);
  });

  it('wakes up when you come close and pecks sticky holes, one after another', () => {
    const level = parseLevel(def);
    const forest = new ForestStuff(level);
    const far = sittingAt(1, 6);
    far.ends.forEach(e => (e.x = -10 * TILE));
    run(forest, far, level, 1);
    expect(forest.woodpeckers[0].state).toBe('sleep');
    expect(level.tiles[4][5]).toBe(TileKind.ICE);
    const slime = sittingAt(3, 6);
    expect(forest.update(1 / 60, slime)).toBe(null);
    expect(types(forest)).toContain('peck');
    run(forest, slime, level, PECK_TIME + 0.05);
    expect(level.tiles[4][5]).toBe(TileKind.BARK_HOLE);
    expect(level.tiles[1][5]).toBe(TileKind.ICE);
    expect(isStickyKind(TileKind.BARK_HOLE)).toBe(true);
    expect(isSolidKind(TileKind.BARK_HOLE)).toBe(true);
    // It flies up to the next spot and pecks that one too, then it's done.
    expect(run(forest, slime, level, 4)).toEqual([]);
    expect(level.tiles[1][5]).toBe(TileKind.BARK_HOLE);
    expect(forest.woodpeckers[0].state).toBe('done');
    expect(forest.holes).toBe(2);
    // The holes stay after you lose a life.
    forest.resetAfterDeath();
    expect(level.tiles[4][5]).toBe(TileKind.BARK_HOLE);
  });

  it('makes the level checker wait for the holes until you can get close', () => {
    // Without the holes the slime can't get past the slippery trunk.
    const wide = [
      'IIIIIIIIIIIIIIIIII',
      'I................I',
      'I.........I......I',
      'I.........I......I',
      'I.........I......I',
      'I.........I......I',
      'I.........I......I',
      'IS........I.....EI',
      '##################',
    ];
    const holes = [
      [10, 6],
      [10, 4],
      [10, 2],
    ];
    expect(solveLevel(parseLevel({ id: 't', map: wide })).exit).toBe(false);
    const solved = solveLevel(parseLevel({ id: 't', map: wide, woodpeckers: [{ holes }] }));
    expect(solved.woodpeckers).toEqual([true]);
    expect(solved.exit).toBe(true);
    // A woodpecker you can never get close to never pecks.
    const walled = wide.map((r, i) => (i > 0 && i < 8 ? `${r.slice(0, 3)}I${r.slice(4)}` : r));
    const stuck = solveLevel(parseLevel({ id: 't', map: walled, woodpeckers: [{ holes }] }));
    expect(stuck.woodpeckers).toEqual([false]);
    expect(stuck.exit).toBe(false);
  });
});

describe('squirrels', () => {
  const map = [
    '#............#',
    '#.....----...#',
    '#............#',
    '#............#',
    '#............#',
    '#............#',
    '#S...........#',
    '##############',
  ];
  const def = { id: 't', map, squirrels: [{ at: [6, 0], to: 9 }] };

  it('scampers over you, holds up an acorn, and drops it on you (it hurts)', () => {
    const level = parseLevel(def);
    const forest = new ForestStuff(level);
    forest.squirrels[0].cooldown = 0;
    const slime = sittingAt(9, 7);
    run(forest, slime, level, 1.6);
    const s = forest.squirrels[0];
    expect(s.x).toBeCloseTo(9.5 * TILE);
    expect(s.state).toBe('windup');
    expect(types(forest)).toContain('chitter');
    const hurts = run(forest, slime, level, SQUIRREL_WINDUP + 1.5);
    expect(hurts).toContain('acorn');
  });

  it("misses if you move away while it's holding the acorn up", () => {
    const level = parseLevel(def);
    const forest = new ForestStuff(level);
    forest.squirrels[0].cooldown = 0;
    let slime = sittingAt(9, 7);
    run(forest, slime, level, 1.6);
    expect(forest.squirrels[0].state).toBe('windup');
    // Out of the way (and then out of its reach entirely).
    slime = sittingAt(1, 7);
    slime.ends.forEach(e => (e.x = 1.2 * TILE));
    forest.squirrels[0].min = forest.squirrels[0].max = forest.squirrels[0].x;
    const hurts = run(forest, slime, level, 2.5);
    expect(hurts).toEqual([]);
    expect(types(forest)).toContain('thud');
  });

  it("doesn't bother you if you're not under its branch", () => {
    const level = parseLevel(def);
    const forest = new ForestStuff(level);
    forest.squirrels[0].cooldown = 0;
    const slime = slimeAt(9.5 * TILE, 0.5 * TILE);
    expect(run(forest, slime, level, 3)).toEqual([]);
    expect(forest.acorns).toEqual([]);
  });
});

describe('beehives', () => {
  const map = [
    '#.........................#',
    '#.........................#',
    '#.........................#',
    '#--.......................#',
    '#.....................###.#',
    '#.........................#',
    '#S........................#',
    '###########################',
  ];
  const def = { id: 't', map, hives: [{ at: [1, 4] }] };
  const logDef = { ...def, hollowLogs: [{ at: [13, 5], length: 3 }] };

  it('hangs under its branch', () => {
    const forest = new ForestStuff(parseLevel(def));
    expect(forest.hives[0].home).toEqual({ x: 1.5 * TILE, y: 4 * TILE + HIVE_HANG });
  });

  it('buzzes when you get close, then the bees chase you and sting (it hurts)', () => {
    const level = parseLevel(def);
    const forest = new ForestStuff(level);
    const slime = sittingAt(3, 7);
    run(forest, slime, level, 0.1);
    expect(forest.hives[0].state).toBe('warn');
    expect(types(forest)).toContain('buzz');
    run(forest, slime, level, BEE_WARN);
    expect(forest.hives[0].state).toBe('chase');
    const hurts = run(forest, slime, level, 4);
    expect(hurts).toEqual(['bees']);
    // After stinging they fly home and rest.
    expect(['return', 'rest']).toContain(forest.hives[0].state);
  });

  it('gives up when you get far enough away', () => {
    const level = parseLevel(def);
    const forest = new ForestStuff(level);
    const near = sittingAt(3, 7);
    run(forest, near, level, BEE_WARN + 0.2);
    expect(forest.hives[0].state).toBe('chase');
    const far = sittingAt(20, 7);
    run(forest, far, level, 0.1);
    expect(forest.hives[0].state).toBe('return');
    expect(types(forest)).toContain('beesHome');
    expect(run(forest, far, level, 3 + BEE_REST)).toEqual([]);
    expect(forest.hives[0].state).toBe('home');
  });

  it('gets tired of chasing after a while', () => {
    const level = parseLevel(def);
    const forest = new ForestStuff(level);
    run(forest, sittingAt(3, 7), level, BEE_WARN + 0.1);
    const h = forest.hives[0];
    expect(h.state).toBe('chase');
    expect(h.timer).toBeCloseTo(BEE_CHASE, 0);
    // (Pretend they've been chasing you for a long time already.)
    h.timer = 0.5;
    const away = sittingAt(7, 7);
    expect(run(forest, away, level, 0.6)).toEqual([]);
    expect(h.state).toBe('return');
  });

  it("can't follow you into a hollow log", () => {
    const level = parseLevel(logDef);
    const forest = new ForestStuff(level);
    run(forest, sittingAt(3, 7), level, BEE_WARN + 0.1);
    expect(forest.hives[0].state).toBe('chase');
    const hidden = slimeAt(14.5 * TILE, 6 * TILE - END_RADIUS - 1);
    expect(forest.hiding(hidden)).toBe(true);
    expect(run(forest, hidden, level, 3)).toEqual([]);
    expect(['return', 'rest']).toContain(forest.hives[0].state);
  });

  it('flies around walls, not through them', () => {
    const level = parseLevel(def);
    const forest = new ForestStuff(level);
    const h = forest.hives[0];
    h.x = 23.5 * TILE;
    h.y = 3.5 * TILE;
    forest.moveBees(h, { x: 23.5 * TILE, y: 6 * TILE }, 30);
    expect(h.y).toBeCloseTo(3.5 * TILE);
    // (Without the wall in the way, they'd get there.)
    h.x = 20.5 * TILE;
    forest.moveBees(h, { x: 20.5 * TILE, y: 6 * TILE }, 30);
    expect(h.y).toBeCloseTo(3.5 * TILE + 30);
  });
});

describe('rolling logs', () => {
  const map = ['#...........#', '#S..........#', '#############'];
  const def = { id: 't', map, rollingLogs: [{ at: [3, 1], to: 9, speed: 120 }] };

  it('rolls back and forth along the floor, stopping at each end', () => {
    const level = parseLevel(def);
    expect(rollingLogs(def)[0]).toMatchObject({ from: 3.5 * TILE, to: 9.5 * TILE, speed: 120 });
    const forest = new ForestStuff(level);
    const slime = sittingAt(1, 2);
    run(forest, slime, level, 6 * (TILE / 120) + 0.1);
    const l = forest.logs[0];
    expect(l.x).toBeCloseTo(9.5 * TILE);
    expect(l.pause).toBeGreaterThan(0);
    expect(types(forest)).toContain('logStop');
    run(forest, slime, level, LOG_REST + 1);
    expect(l.x).toBeLessThan(9.5 * TILE);
  });

  it('hurts if it runs you over, but not while it has stopped', () => {
    const level = parseLevel(def);
    const forest = new ForestStuff(level);
    const l = forest.logs[0];
    // Stopped right next to you: no hurt.
    l.x = 9.5 * TILE;
    l.pause = LOG_REST;
    const slime = sittingAt(9, 2);
    expect(forest.update(1 / 60, slime)).toBe(null);
    // Rolling into you: ouch.
    l.x = 7.5 * TILE;
    l.dir = 1;
    l.pause = 0;
    expect(run(forest, slime, level, 1)).toContain('log');
  });
});

describe('leaf piles', () => {
  const map = ['#S......#', '#....WW.#', '#########'];
  const def = { id: 't', map, leafPiles: [{ at: [2, 1] }, { at: [5, 1] }] };

  it('rustle when you sink into a safe one', () => {
    const level = parseLevel(def);
    const forest = new ForestStuff(level);
    const slime = sittingAt(2, 2);
    expect(forest.update(1 / 60, slime)).toBe(null);
    expect(types(forest)).toEqual(['rustle']);
    expect(forest.piles[0].rustle).toBe(1);
    // Only once, until you come back.
    forest.update(1 / 60, slime);
    expect(types(forest)).toEqual([]);
  });

  it('uncover the water under a soggy one when you find it, for good', () => {
    const level = parseLevel(def);
    const forest = new ForestStuff(level);
    const slime = sittingAt(5, 2);
    forest.update(1 / 60, slime);
    expect(types(forest)).toEqual(['splash']);
    expect(forest.piles[1].revealed).toBe(true);
    forest.resetAfterDeath();
    expect(forest.piles[1].revealed).toBe(true);
  });

  it("are never part of the checker's way when they hide water", () => {
    const across = ['#..............#', '#S....WW..WW..E#', '#IIIIIIIIIIIIII#'];
    const piles = [3, 6, 8, 10, 12].map(col => ({ at: [col, 1] }));
    const solved = solveLevel(parseLevel({ id: 't', map: across, leafPiles: piles }));
    expect(solved.exit).toBe(true);
    const water = parseLevel({ id: 't', map: across });
    for (const p of solved.reached) {
      expect(circleHitsDeadly(water, p, END_RADIUS * 0.6)).toBe(false);
    }
    // Without the safe piles there's nothing to stick to on the slippery logs.
    expect(solveLevel(parseLevel({ id: 't', map: across })).exit).toBe(false);
  });
});
