import { describe, expect, it } from 'vitest';
import { isSolidKind, isStickyKind, parseLevel as parseMap, TileKind } from './level.js';
import { Slime } from './slime.js';
import { END_RADIUS, TILE } from './constants.js';
import { solveLevel } from './solver.js';
import { floatingPlatforms, SkyStuff, TRAIN_SPEED } from './sky.js';
import { chaserPosition, findHazard } from './hazards.js';
import {
  BALL_HEIGHT,
  BALL_RADIUS,
  bearFront,
  bearHits,
  bearPosition,
  fallingBlock,
  JACK_POP,
  JACK_SPEED,
  simulateJack,
  TOP_FLING,
  toppleNow,
  TOWER_DROP,
  TOWER_TIP,
  towerLandings,
  ToysStuff,
  WINDUP_REST,
  WINDUP_RUN,
  WINDUP_SPEED,
  windupState,
} from './toys.js';

/** Little test maps don't all need an exit door. */
function parseLevel(def) {
  return parseMap(def.map.some(r => r.includes('E')) ? def : { ...def, type: 'boss' });
}

function slimeAt(x, y) {
  const slime = new Slime({ x, y });
  slime.falling = null;
  return slime;
}

/** Where a slime end sits on top of the floor in row `row`, in column `col`. */
const onTop = (col, row) => ({ x: (col + 0.5) * TILE, y: row * TILE - END_RADIUS - 1 });

/** Run the slime and the toys (and the trains, if there's a SkyStuff) together; returns the hurts. */
function run(toys, slime, level, seconds, sky = null) {
  const hurts = [];
  let t = toys.time;
  for (let k = 0; k < Math.round(seconds * 60); k++) {
    t += 1 / 60;
    if (sky) {
      sky.update(1 / 60, slime, [], t);
    }
    slime.update(1 / 60, level);
    const h = toys.update(1 / 60, slime, t);
    if (h) {
      hurts.push(h);
    }
  }
  return hurts;
}

const types = toys => toys.takeEvents().map(e => e.type);

/** A slime sitting on the floor (row `row` is the floor) in column `col`, far from anything. */
function sittingAt(col, row) {
  const p = onTop(col, row);
  return slimeAt(p.x, p.y);
}

describe('toy box map characters', () => {
  it('parses jack-in-the-boxes, wind-up toys and spinning tops', () => {
    const level = parseLevel({ id: 't', map: ['#S7)`7#', '#######'], jacks: ['up-right'] });
    expect(level.jacks.map(j => j.col)).toEqual([2, 5]);
    expect(level.jacks.map(j => j.dir)).toEqual(['up-right', 'up']);
    expect(level.windups.map(w => w.col)).toEqual([3]);
    expect(level.tops.map(t => t.col)).toEqual([4]);
    // They're all just things standing in empty cells.
    expect(level.tiles[0].slice(2, 6)).toEqual([0, 0, 0, 0]);
  });

  it('complains about bad jack-in-the-box directions and too many of them', () => {
    expect(() => parseLevel({ id: 't', map: ['#S7#', '####'], jacks: ['sideways'] })).toThrow();
    expect(() => parseLevel({ id: 't', map: ['#S7#', '####'], jacks: ['up', 'up'] })).toThrow();
  });

  it('stands towers of toy blocks up: solid, but not sticky', () => {
    const level = parseLevel({
      id: 't',
      map: ['#....#', '#....#', '#S...#', '######'],
      towers: [{ at: [3, 2], height: 3, fall: 'left' }],
    });
    expect(level.towers).toHaveLength(1);
    const t = level.towers[0];
    expect(t.dir).toBe(-1);
    expect(t.cells).toEqual([
      { col: 3, row: 2 },
      { col: 3, row: 1 },
      { col: 3, row: 0 },
    ]);
    for (const c of t.cells) {
      expect(level.tiles[c.row][c.col]).toBe(TileKind.TOY_TOWER);
    }
    expect(isSolidKind(TileKind.TOY_TOWER)).toBe(true);
    expect(isStickyKind(TileKind.TOY_TOWER)).toBe(false);
    // Knocked-over blocks are sticky.
    expect(isSolidKind(TileKind.TOY_BLOCK)).toBe(true);
    expect(isStickyKind(TileKind.TOY_BLOCK)).toBe(true);
    expect(() =>
      parseLevel({ id: 't', map: ['#S..#', '#####'], towers: [{ at: [2, 0], fall: 'up' }] })
    ).toThrow();
  });
});

describe('jack-in-the-boxes', () => {
  const map = [
    '##########',
    '#........#',
    '#........#',
    '#........#',
    '#........#',
    '#........#',
    '#........#',
    '#S....7..#',
    '##########',
  ];

  it('pops up and launches you its way when you touch it (it never hurts)', () => {
    const level = parseLevel({ id: 't', map });
    const toys = new ToysStuff(level);
    const jack = toys.jacks[0];
    const slime = slimeAt(jack.x - 20, jack.y + 9);
    expect(toys.update(1 / 60, slime)).toBe(null);
    expect(types(toys)).toContain('jackPop');
    expect(slime.isFalling).toBe(true);
    expect(slime.falling.vy).toBeCloseTo(-JACK_SPEED);
    expect(jack.pop).toBeCloseTo(JACK_POP);
    // Up it goes, and sticks to the ceiling.
    const hurts = run(toys, slime, level, 1.5);
    expect(hurts).toEqual([]);
    expect(slime.isFalling).toBe(false);
    expect(slime.center.y).toBeLessThan(2 * TILE);
    // The landing the level checker uses is the same.
    const landing = simulateJack(level, level.jacks[0]);
    expect(Math.abs(landing.y - slime.center.y)).toBeLessThan(4);
  });

  it("can't launch you again until the clown is back in the box", () => {
    const level = parseLevel({ id: 't', map });
    const toys = new ToysStuff(level);
    const jack = toys.jacks[0];
    const slime = slimeAt(jack.x - 20, jack.y + 9);
    toys.update(1 / 60, slime);
    slime.falling = null;
    slime.ends.forEach(e => {
      e.x = jack.x - 20;
      e.y = jack.y + 9;
    });
    toys.update(1 / 60, slime);
    expect(slime.isFalling).toBe(false);
    run(toys, slime, level, JACK_POP);
    expect(slime.isFalling).toBe(true);
  });
});

describe('wind-up toys', () => {
  const map = ['#..........#', '#..........#', '#S...)...^.#', '############'];

  it('march, slow down as they wind down, stop, and wind back up', () => {
    expect(windupState(0).state).toBe('marching');
    expect(windupState(0).speed).toBe(WINDUP_SPEED);
    expect(windupState(WINDUP_RUN / 2).speed).toBeCloseTo(WINDUP_SPEED / 2);
    expect(windupState(WINDUP_RUN + 0.1)).toEqual({ state: 'winding', speed: 0 });
    expect(windupState(WINDUP_RUN + WINDUP_REST + 0.01).state).toBe('marching');
  });

  it('turn around at walls, and stay on their floor', () => {
    const level = parseLevel({ id: 't', map });
    const toys = new ToysStuff(level);
    const slime = slimeAt(-999, -999);
    const xs = [];
    for (let k = 0; k < 60 * 30; k++) {
      toys.update(1 / 60, slime);
      xs.push(toys.windups[0].x);
    }
    expect(Math.min(...xs)).toBeGreaterThan(TILE);
    expect(Math.max(...xs)).toBeLessThan(11 * TILE);
    // It went both ways.
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(4 * TILE);
    const kinds = types(toys);
    expect(kinds).toContain('windupStop');
    expect(kinds).toContain('windupGo');
  });

  it('stand still while they wind back up', () => {
    const level = parseLevel({ id: 't', map });
    const toys = new ToysStuff(level);
    const slime = slimeAt(-999, -999);
    run(toys, slime, level, WINDUP_RUN + 0.2);
    const x = toys.windups[0].x;
    run(toys, slime, level, WINDUP_REST - 0.4);
    expect(toys.windups[0].x).toBe(x);
  });

  it('hurt you if you touch them', () => {
    const level = parseLevel({ id: 't', map });
    const toys = new ToysStuff(level);
    const w = toys.windups[0];
    expect(toys.update(1 / 60, slimeAt(w.x + 6, onTop(5, 3).y))).toBe('windup');
    // Up above it is fine.
    const toys2 = new ToysStuff(parseLevel({ id: 't', map }));
    expect(toys2.update(1 / 60, slimeAt(w.x, TILE * 0.5))).toBe(null);
  });
});

describe('spinning tops', () => {
  const map = ['#..........#', '#..........#', '#S...`.....#', '############'];

  it('spin back and forth along their floor', () => {
    const level = parseLevel({ id: 't', map });
    const toys = new ToysStuff(level);
    const slime = slimeAt(-999, -999);
    const xs = [];
    for (let k = 0; k < 60 * 12; k++) {
      toys.update(1 / 60, slime);
      xs.push(toys.tops[0].x);
    }
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(6 * TILE);
  });

  it('fling you off sideways, but never hurt', () => {
    const level = parseLevel({ id: 't', map });
    const toys = new ToysStuff(level);
    const top = toys.tops[0];
    const slime = slimeAt(top.x + 24, onTop(5, 3).y);
    expect(toys.update(1 / 60, slime)).toBe(null);
    expect(types(toys)).toContain('topBump');
    expect(slime.isFalling).toBe(true);
    expect(slime.falling.vx).toBe(TOP_FLING);
    expect(slime.falling.vy).toBeLessThan(0);
    // It spins off the other way, and lands you safely.
    expect(top.dir).toBe(-1);
    expect(run(toys, slime, level, 2)).toEqual([]);
    expect(slime.isFalling).toBe(false);
  });
});

describe('bouncy balls', () => {
  const map = [
    '##############',
    '#............#',
    '#............#',
    '#............#',
    '#............#',
    '#............#',
    '#S...........#',
    '##############',
  ];

  it('bounce around, always getting back up just as high', () => {
    const level = parseLevel({ id: 't', map, balls: [{ at: [6, 2] }] });
    const toys = new ToysStuff(level);
    const slime = slimeAt(-999, -999);
    const ys = [];
    const xs = [];
    let bounces = 0;
    for (let k = 0; k < 60 * 20; k++) {
      toys.update(1 / 60, slime);
      bounces += types(toys).filter(t => t === 'ballBounce').length;
      if (k > 60 * 4) {
        ys.push(toys.balls[0].y);
      }
      xs.push(toys.balls[0].x);
    }
    expect(bounces).toBeGreaterThan(5);
    const floor = 7 * TILE - BALL_RADIUS;
    const peak = floor - Math.min(...ys);
    expect(peak).toBeGreaterThan(BALL_HEIGHT * TILE - 12);
    expect(peak).toBeLessThan(BALL_HEIGHT * TILE + 12);
    // And it bounced off the walls.
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(8 * TILE);
    expect(Math.min(...xs)).toBeGreaterThan(TILE);
  });

  it('knock you away, but never hurt', () => {
    const level = parseLevel({ id: 't', map, balls: [{ at: [6, 6] }] });
    const toys = new ToysStuff(level);
    const ball = toys.balls[0];
    const slime = slimeAt(ball.x - 20, ball.y);
    expect(toys.update(1 / 60, slime)).toBe(null);
    expect(types(toys)).toContain('ballBump');
    expect(slime.isFalling).toBe(true);
    expect(slime.falling.vx).toBeLessThan(0);
    expect(ball.vx).toBeGreaterThan(0);
    expect(run(toys, slime, level, 2)).toEqual([]);
  });

  it('pop back home if something lands on them', () => {
    const level = parseLevel({ id: 't', map, balls: [{ at: [6, 2] }] });
    const toys = new ToysStuff(level);
    const ball = toys.balls[0];
    ball.x = 3.5 * TILE;
    ball.y = 5.5 * TILE;
    level.tiles[5][3] = TileKind.TOY_BLOCK;
    toys.update(1 / 60, slimeAt(-999, -999));
    expect(ball.x).toBeCloseTo(6.5 * TILE, 0);
  });
});

describe('towers of toy blocks', () => {
  // A plastic slide: one step higher in each column, too slippery to climb.
  const slide = {
    id: 't',
    map: [
      'IIIIIIIIIIIII',
      'I...........#',
      'I...........#',
      'I.......I####',
      'I......II####',
      'I.....III####',
      '#S...IIII####',
      '#############',
    ],
    towers: [{ at: [4, 6], height: 5, fall: 'right' }],
  };

  it('land one block on top of whatever is in each column', () => {
    const level = parseLevel(slide);
    const landings = toppleNow(level, level.towers[0]);
    expect(landings).toEqual([
      { col: 5, row: 5 },
      { col: 6, row: 4 },
      { col: 7, row: 3 },
      { col: 8, row: 2 },
    ]);
    // The bottom block stays, and they're all sticky blocks now.
    expect(level.tiles[6][4]).toBe(TileKind.TOY_BLOCK);
    for (const c of landings) {
      expect(level.tiles[c.row][c.col]).toBe(TileKind.TOY_BLOCK);
    }
    for (let row = 2; row <= 5; row++) {
      expect(level.tiles[row][4]).toBe(TileKind.EMPTY);
    }
  });

  it('drop blocks to the floor, and lose ones that would fall out of the level', () => {
    const level = parseLevel({
      id: 't',
      map: ['.......', '.......', '.S.....', '####...'],
      towers: [{ at: [2, 2], height: 3, fall: 'right' }],
    });
    const t = level.towers[0];
    for (const c of t.cells) {
      level.tiles[c.row][c.col] = TileKind.EMPTY;
    }
    expect(towerLandings(level, t)).toEqual([{ col: 3, row: 2 }, null]);
    expect(() =>
      parseLevel({ id: 't', map: ['.S..', '####'], towers: [{ at: [2, 0], height: 2 }] })
    ).toThrow();
  });

  it('topple over when you bump them, and the falling blocks hurt', () => {
    const level = parseLevel(slide);
    const toys = new ToysStuff(level);
    const t = toys.towers[0];
    // Stuck to the floor, just left of the tower, with an end touching it.
    const slime = slimeAt(4 * TILE - END_RADIUS - 2, onTop(3, 7).y);
    expect(toys.update(1 / 60, slime)).toBe(null);
    expect(t.state).toBe('falling');
    expect(types(toys)).toContain('topple');
    // It's falling away from you, so you're fine...
    expect(run(toys, slime, level, TOWER_TIP + TOWER_DROP)).toEqual([]);
    expect(t.state).toBe('down');
    expect(types(toys)).toContain('crash');
    expect(level.tiles[2][8]).toBe(TileKind.TOY_BLOCK);
  });

  it('hurt you if they fall on you', () => {
    const level = parseLevel(slide);
    const toys = new ToysStuff(level);
    const t = toys.towers[0];
    toys.topple(t, slimeAt(-999, -999));
    // A slime sitting on the second step, where a block is about to land.
    const spot = onTop(6, 5);
    const slime = slimeAt(spot.x, spot.y);
    expect(run(toys, slime, level, TOWER_TIP + TOWER_DROP + 0.05)).toContain('blocks');
  });

  it('tip over around the corner of the bottom block, then drop into place', () => {
    const level = parseLevel(slide);
    const t = level.towers[0];
    const landing = { col: 8, row: 2 };
    const start = fallingBlock(t, 4, 0, landing);
    expect(start.x).toBeCloseTo(4.5 * TILE);
    expect(start.y).toBeCloseTo(2.5 * TILE);
    const tipped = fallingBlock(t, 4, TOWER_TIP, landing);
    expect(tipped.x).toBeCloseTo(8.5 * TILE);
    expect(tipped.y).toBeCloseTo(5.5 * TILE);
    const landed = fallingBlock(t, 4, TOWER_TIP + TOWER_DROP, landing);
    expect(landed.x).toBeCloseTo(8.5 * TILE);
    expect(landed.y).toBeCloseTo(2.5 * TILE);
  });

  it('stay knocked over after you die (and a falling one lands)', () => {
    const level = parseLevel(slide);
    const toys = new ToysStuff(level);
    toys.topple(toys.towers[0], slimeAt(-999, -999));
    toys.resetAfterDeath();
    expect(toys.towers[0].state).toBe('down');
    expect(level.tiles[2][8]).toBe(TileKind.TOY_BLOCK);
  });

  it('are what the level checker climbs up the slide with', () => {
    const def = { ...slide, map: slide.map.slice() };
    def.map[2] = 'I..........E#';
    const level = parseLevel(def);
    const result = solveLevel(level);
    expect(result.towers).toEqual([true]);
    expect(result.exit).toBe(true);
    // Without the tower there's no way up the slippery slide.
    expect(solveLevel(parseLevel({ ...def, towers: [] })).exit).toBe(false);
  });
});

describe('toy trains', () => {
  // Everything's slippery plastic, apart from where you start.
  const map = [
    'IIIIIIIIIIIIII',
    'I............I',
    'I............I',
    'IS...........I',
    '##IIIIIIIIIIII',
  ];
  const def = { id: 't', map, trains: [{ at: [2, 3], to: 9 }] };

  it('are floating platforms that chug along their track', () => {
    const [train] = floatingPlatforms(def);
    expect(train).toEqual({ from: [2, 3], to: [9, 3], width: 3, speed: TRAIN_SPEED, train: true });
    const level = parseLevel(def);
    const sky = new SkyStuff(level);
    const toys = new ToysStuff(level, sky);
    expect(toys.trains).toHaveLength(1);
    expect(level.tiles[3].slice(2, 5)).toEqual(Array(3).fill(TileKind.SKY_ISLAND));
  });

  it('give you a ride on the roof', () => {
    const level = parseLevel(def);
    const sky = new SkyStuff(level);
    const toys = new ToysStuff(level, sky);
    const spot = onTop(3, 3);
    const slime = slimeAt(spot.x, spot.y);
    const hurts = run(toys, slime, level, 6, sky);
    expect(hurts).toEqual([]);
    expect(slime.center.x).toBeGreaterThan(spot.x + 4 * TILE);
    expect(types(toys)).toContain('trainGo');
  });

  it('run you over if you get in front of one', () => {
    const level = parseLevel(def);
    const sky = new SkyStuff(level);
    const toys = new ToysStuff(level, sky);
    // Sitting on the plastic floor, in the train's way.
    const slime = slimeAt(7.5 * TILE, 3.6 * TILE);
    const hurts = run(toys, slime, level, 6, sky);
    expect(hurts).toContain('train');
  });

  it("don't hurt you behind them", () => {
    const level = parseLevel(def);
    const sky = new SkyStuff(level);
    const toys = new ToysStuff(level, sky);
    // Let it get going to the right, then be right behind it.
    run(toys, slimeAt(-999, -999), level, 2.5, sky);
    const train = toys.trains[0];
    const slime = slimeAt(train.x - 20, 3.6 * TILE);
    expect(toys.update(1 / 60, slime)).toBe(null);
  });

  it('are what the level checker crosses a slippery floor with', () => {
    const exitDef = { ...def, map: map.slice() };
    exitDef.map[3] = 'IS..........EI';
    expect(solveLevel(parseLevel(exitDef)).exit).toBe(true);
    expect(solveLevel(parseLevel({ ...exitDef, trains: [] })).exit).toBe(false);
  });
});

describe('the giant teddy bear', () => {
  const level = parseLevel({ id: 't', map: Array(14).fill('#S'.padEnd(60, '.')) });
  const chaser = { kind: 'bear', delay: 3, speed: 30 };

  it('is as tall as the whole level, and starts off the left edge', () => {
    const pos = chaserPosition(chaser, level, 0);
    expect(pos.size).toBe(level.pixelHeight - 1.5 * TILE);
    expect(pos.x).toBe(-TILE);
    expect(pos.dir).toBe(1);
  });

  it('lurches forward one step at a time, but never goes backwards', () => {
    let last = -Infinity;
    for (let t = 0; t < 60; t += 0.05) {
      const pos = bearPosition(chaser, level, t);
      expect(pos.x).toBeGreaterThanOrEqual(last - 1e-9);
      last = pos.x;
    }
    // On average it goes `speed` pixels per second.
    expect(bearPosition(chaser, level, 14).x + TILE).toBeCloseTo(30 * 14, 0);
  });

  it('reaches forward to its snout and paws, and covers everything behind it', () => {
    const pos = bearPosition(chaser, level, 0);
    let most = -Infinity;
    for (let y = 0; y < level.pixelHeight; y += 4) {
      most = Math.max(most, bearFront(pos, y));
    }
    expect(most).toBeLessThanOrEqual(0.5);
    expect(most).toBeGreaterThan(-2);
    // Every height a slime can be at is covered (the bear fills the level).
    for (let y = TILE + END_RADIUS; y < level.pixelHeight - TILE; y += 8) {
      expect(bearFront(pos, y)).toBeGreaterThan(-pos.size * 0.2);
    }
    const middle = pos.top + pos.size * 0.66;
    expect(bearHits(pos, { x: pos.x - 300, y: middle })).toBe(true);
    expect(bearHits(pos, { x: pos.x + 40, y: middle })).toBe(false);
  });

  it('squishes you when it catches you', () => {
    const slime = slimeAt(5 * TILE, 13 * TILE - END_RADIUS - 1);
    expect(findHazard(level, slime, [], 0, chaser)).toBe(null);
    let t = 0;
    while (!findHazard(level, slime, [], t, chaser) && t < 60) {
      t += 0.1;
    }
    // Caught once its front gets there, not before.
    expect(t).toBeGreaterThan(3 + (5 * TILE - END_RADIUS) / 30 - 3);
    expect(t).toBeLessThan(30);
  });
});
