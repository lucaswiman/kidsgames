import { describe, expect, it } from 'vitest';
import { isSolidKind, isStickyKind, parseLevel as parseMap, TileKind, tileAt } from './level.js';
import { Slime } from './slime.js';
import { END_RADIUS, TILE } from './constants.js';
import { solveLevel } from './solver.js';
import { chaserPosition, findHazard } from './hazards.js';
import { floatingPlatforms } from './sky.js';
import {
  BOULDER_EVERY,
  BOULDER_RADIUS,
  BOULDER_WARN,
  boulderAt,
  boulderCells,
  DART_RELOAD,
  DART_WARN,
  DOOR_SLIDE,
  inSand,
  MUMMY_DIZZY,
  MUMMY_LIFT,
  mummyLiftSpot,
  mummyToss,
  PyramidStuff,
  pyramidBoulders,
  pyramidDarts,
  pyramidMummies,
  pyramidSandfalls,
  SAND_OFF,
  SAND_WARN,
  sandCells,
  sandfallState,
  SCARAB_SAFE,
  secretDoors,
  simulateMummyToss,
  torchSpots,
} from './pyramid.js';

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

/** Run the slime and the pyramid together for a while; returns the hurts. */
function run(pyramid, slime, level, seconds) {
  const hurts = [];
  for (let k = 0; k < Math.round(seconds * 60); k++) {
    slime.update(1 / 60, level);
    const hurt = pyramid.update(1 / 60, slime, pyramid.time + 1 / 60);
    if (hurt) {
      hurts.push(hurt);
    }
  }
  return hurts;
}

// A long corridor, 2 tiles tall, with room above it at the left end.
const CORRIDOR = [
  '################',
  '#..............#',
  '#..............#',
  '#..............#',
  '###############E',
  '#S.............#',
  '#..............#',
  '################',
];

describe('mummies', () => {
  const def = { id: 'm', map: CORRIDOR, mummies: [{ at: [10, 6], to: 4 }] };

  it('shuffle back and forth along their floor', () => {
    const level = parseLevel(def);
    const pyramid = new PyramidStuff(level);
    const m = pyramid.mummies[0];
    expect(m.x).toBe(10.5 * TILE);
    expect(m.dir).toBe(-1);
    // Far away up in the room above, so it never grabs you.
    const slime = sittingAt(2, 4);
    slime.ends[0].y = slime.ends[1].y = 2 * TILE;
    const xs = [];
    for (let k = 0; k < 60 * 20; k++) {
      pyramid.update(1 / 60, slime);
      xs.push(m.x);
    }
    expect(Math.min(...xs)).toBeCloseTo(4.5 * TILE, 0);
    expect(Math.max(...xs)).toBeCloseTo(10.5 * TILE, 0);
  });

  it('grab you, lift you up, and THROW you back the way you came (it never hurts)', () => {
    const level = parseLevel(def);
    const pyramid = new PyramidStuff(level);
    const m = pyramid.mummies[0];
    const slime = sittingAt(8, 7);
    const hurts = run(pyramid, slime, level, 2.2);
    expect(hurts).toEqual([]);
    expect(m.state).toBe('lift');
    expect(pyramid.inMummy).toBe(0);
    expect(slime.frozen).toBe(true);
    expect(pyramid.takeEvents().map(e => e.type)).toContain('mummyGrab');
    // It grabbed you on its left, so it throws you back to the left.
    expect(m.side).toBe(-1);
    const before = slime.center.x;
    const more = run(pyramid, slime, level, MUMMY_LIFT + 1.5);
    expect(more).toEqual([]);
    expect(pyramid.takeEvents().map(e => e.type)).toContain('mummyThrow');
    expect(slime.frozen).toBe(false);
    expect(slime.isFalling).toBe(false);
    // Far away, back on the floor.
    expect(slime.center.x).toBeLessThan(before - 2 * TILE);
    expect(slime.center.y).toBeGreaterThan(6 * TILE);
    expect(m.state).toBe('dizzy');
  });

  it("can't reach you on the ceiling of a low corridor, and rest while they're dizzy", () => {
    const level = parseLevel(def);
    const pyramid = new PyramidStuff(level);
    const m = pyramid.mummies[0];
    const slime = slimeAt(8.5 * TILE, 5 * TILE + END_RADIUS + 1);
    run(pyramid, slime, level, 8);
    expect(pyramid.inMummy).toBe(null);
    expect(m.state).toBe('walk');
    m.state = 'dizzy';
    m.timer = MUMMY_DIZZY;
    const x = m.x;
    run(pyramid, slime, level, MUMMY_DIZZY - 0.2);
    expect(m.x).toBe(x);
    run(pyramid, slime, level, 0.4);
    expect(m.state).toBe('walk');
  });

  it('throw the way they say, if they say', () => {
    const [m] = pyramidMummies({ mummies: [{ at: [3, 4], toss: 'up' }] });
    expect(mummyToss(m, -1).dir).toBe('up');
    const [n] = pyramidMummies({ mummies: [{ at: [3, 4] }] });
    expect(mummyToss(n, -1).dir).toBe('left');
    expect(mummyToss(n, 1).dir).toBe('right');
    expect(() =>
      pyramidMummies({ id: 'x', mummies: [{ at: [3, 4], toss: 'sideways' }] })
    ).toThrow();
  });

  it('throws land somewhere you stick (or nowhere, if that would be deadly)', () => {
    const level = parseLevel(def);
    const [m] = pyramidMummies(def);
    const spot = mummyLiftSpot(level, m, 8.5 * TILE);
    // Held up over its head, but not inside the ceiling.
    expect(spot.y).toBeLessThan(m.floor - TILE);
    expect(spot.y).toBeGreaterThan(5 * TILE);
    expect(simulateMummyToss(level, spot, mummyToss(m, 1))).toBeTruthy();
    const lava = parseLevel({
      id: 'l',
      map: [
        '######################',
        '#....................#',
        '#....................#',
        '#....................#',
        '#..................S.#',
        '#LLLLLLLLLLLLLLLLLLL##',
        '######################',
      ],
    });
    expect(simulateMummyToss(lava, { x: 15 * TILE, y: 3 * TILE }, mummyToss(m, -1))).toBe(null);
  });

  it('go home after you really die', () => {
    const level = parseLevel(def);
    const pyramid = new PyramidStuff(level);
    const slime = sittingAt(8, 7);
    run(pyramid, slime, level, 2.2);
    expect(pyramid.inMummy).toBe(0);
    pyramid.resetAfterDeath();
    expect(pyramid.inMummy).toBe(null);
    expect(pyramid.mummies[0].x).toBe(10.5 * TILE);
    expect(pyramid.mummies[0].state).toBe('walk');
  });
});

describe('scarabs', () => {
  const def = { id: 's', map: CORRIDOR, scarabs: [{ at: [6, 6], to: 12 }] };

  it('run away from you, never toward you, and never hurt', () => {
    const level = parseLevel(def);
    const pyramid = new PyramidStuff(level);
    const s = pyramid.scarabs[0];
    const slime = sittingAt(4, 7);
    const hurts = run(pyramid, slime, level, 0.1);
    expect(s.state).toBe('flee');
    expect(pyramid.takeEvents().map(e => e.type)).toContain('scarabFlee');
    let x = s.x;
    for (let k = 0; k < 30; k++) {
      hurts.push(...run(pyramid, slime, level, 0.05));
      expect(s.x).toBeGreaterThanOrEqual(x);
      x = s.x;
    }
    expect(hurts).toEqual([]);
  });

  it('hide in a crack when they can run no farther, and come out once you go', () => {
    const level = parseLevel(def);
    const pyramid = new PyramidStuff(level);
    const s = pyramid.scarabs[0];
    // Chase it into the right end of its floor.
    const slime = sittingAt(11, 7);
    s.x = 12.4 * TILE;
    run(pyramid, slime, level, 1);
    expect(s.state).toBe('hidden');
    expect(s.hide).toBeGreaterThan(0.9);
    run(pyramid, slime, level, 3);
    expect(s.state).toBe('hidden');
    // Far away now.
    slime.ends.forEach(e => {
      e.x = 1.5 * TILE;
      e.y = 2 * TILE;
    });
    expect(Math.abs(slime.ends[0].x - s.x)).toBeGreaterThan(SCARAB_SAFE);
    run(pyramid, slime, level, 2);
    expect(s.state).toBe('wander');
  });

  it('wander about on their own, staying on their floor', () => {
    const level = parseLevel(def);
    const pyramid = new PyramidStuff(level);
    const s = pyramid.scarabs[0];
    const slime = sittingAt(2, 4);
    slime.ends[0].y = slime.ends[1].y = 2 * TILE;
    const xs = [];
    for (let k = 0; k < 60 * 30; k++) {
      pyramid.update(1 / 60, slime);
      xs.push(s.x);
    }
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(6.5 * TILE);
    expect(Math.max(...xs)).toBeLessThanOrEqual(12.5 * TILE);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(TILE);
  });
});

describe('rolling boulders', () => {
  const map = ['##########', '#........#', '#.....####', '#.....####', '#S.......E', '##########'];
  const def = {
    id: 'b',
    map,
    rollingBoulders: [
      {
        path: [
          [5, 1],
          [8, 1],
          [8, 4],
          [2, 4],
        ],
      },
    ],
  };

  it('follow their path along floors and down drops, cell to cell', () => {
    const [b] = pyramidBoulders(def);
    expect(boulderAt(b, 0)).toEqual({ x: 5.5 * TILE, y: 2 * TILE - BOULDER_RADIUS });
    expect(boulderAt(b, 3 * TILE).x).toBeCloseTo(8.5 * TILE);
    expect(boulderAt(b, 4.5 * TILE).y).toBeCloseTo(3.5 * TILE - BOULDER_RADIUS);
    expect(boulderAt(b, 1e6)).toEqual({ x: 2.5 * TILE, y: 5 * TILE - BOULDER_RADIUS });
    expect(boulderCells(b)).toHaveLength(4 + 3 + 6);
    expect(() =>
      pyramidBoulders({
        id: 'x',
        rollingBoulders: [
          {
            path: [
              [1, 1],
              [2, 2],
            ],
          },
        ],
      })
    ).toThrow();
  });

  it('rumble first, then roll, smash at the end and come again', () => {
    const level = parseLevel(def);
    const pyramid = new PyramidStuff(level);
    const b = pyramid.boulders[0];
    const slime = sittingAt(2, 2);
    slime.ends[0].y = slime.ends[1].y = 1.5 * TILE;
    slime.ends[0].x = slime.ends[1].x = 1.5 * TILE;
    const seen = [];
    for (let k = 0; k < 60 * BOULDER_EVERY * 2.5; k++) {
      pyramid.update(1 / 60, slime);
      for (const e of pyramid.takeEvents()) {
        seen.push(e.type);
      }
    }
    expect(seen.slice(0, 3)).toEqual(['boulderWarn', 'boulderRoll', 'boulderSmash']);
    expect(seen.filter(t => t === 'boulderRoll').length).toBeGreaterThanOrEqual(2);
    expect(b.state).not.toBe(undefined);
  });

  it('hurt you if they roll into you', () => {
    const level = parseLevel(def);
    const pyramid = new PyramidStuff(level);
    const slime = sittingAt(5, 5);
    const hurts = run(pyramid, slime, level, BOULDER_EVERY + BOULDER_WARN + 3);
    expect(hurts).toContain('boulder');
  });
});

describe('dart traps', () => {
  const map = ['##########', '#........#', '#........#', '#S.......E', '##########'];
  const def = { id: 'd', map, darts: [{ at: [9, 2], dir: 'left' }] };

  it('see along a lane of open cells from their hole', () => {
    const level = parseLevel(def);
    const [d] = pyramidDarts(level);
    expect(d.cells).toHaveLength(8);
    expect(d.hole).toEqual({ x: 9 * TILE, y: 2.5 * TILE });
    expect(() => pyramidDarts(parseLevel({ ...def, darts: [{ at: [9, 2], dir: 'x' }] }))).toThrow();
  });

  it('click and glow when you pass, then shoot a dart that hurts', () => {
    const level = parseLevel(def);
    const pyramid = new PyramidStuff(level);
    const d = pyramid.darts[0];
    const slime = sittingAt(1, 4);
    expect(run(pyramid, slime, level, 1)).toEqual([]);
    expect(d.state).toBe('ready');
    // Up in front of the hole.
    slime.ends.forEach(e => {
      e.x = 4.5 * TILE;
      e.y = 2.5 * TILE;
    });
    run(pyramid, slime, level, 0.05);
    expect(d.state).toBe('warn');
    expect(pyramid.takeEvents().map(e => e.type)).toEqual(['dartWarn']);
    // Not yet...
    expect(run(pyramid, slime, level, DART_WARN - 0.15)).toEqual([]);
    const hurts = run(pyramid, slime, level, 1.2);
    expect(hurts).toContain('dart');
    expect(d.state).toBe('reload');
  });

  it('reload before they can shoot again, and their darts stop at the wall', () => {
    const level = parseLevel(def);
    const pyramid = new PyramidStuff(level);
    const d = pyramid.darts[0];
    const slime = sittingAt(1, 4);
    d.state = 'warn';
    d.timer = 0;
    run(pyramid, slime, level, 0.05);
    expect(d.flying).toHaveLength(1);
    run(pyramid, slime, level, 1);
    expect(d.flying).toHaveLength(0);
    run(pyramid, slime, level, DART_RELOAD);
    expect(d.state).toBe('ready');
  });
});

describe('sandfalls', () => {
  const map = ['##########', '#........#', '#........#', '#S.......E', '##########'];
  const def = { id: 'f', map, sandfalls: [{ at: [5, 1] }] };

  it('pour from the ceiling to the floor on a timer, trickling first', () => {
    const level = parseLevel(def);
    const [s] = pyramidSandfalls(level);
    expect(s.top).toBe(TILE);
    expect(s.bottom).toBe(4 * TILE);
    expect(sandCells(s)).toHaveLength(3);
    expect(sandfallState(s, 0)).toBe('off');
    expect(sandfallState(s, SAND_OFF - SAND_WARN + 0.1)).toBe('warn');
    expect(sandfallState(s, SAND_OFF + 0.1)).toBe('on');
    expect(inSand(s, { x: 5.5 * TILE, y: 3 * TILE })).toBe(true);
    expect(inSand(s, { x: 3.5 * TILE, y: 3 * TILE })).toBe(false);
  });

  it('hurt you and push you down', () => {
    const level = parseLevel(def);
    const pyramid = new PyramidStuff(level);
    // Stuck to the ceiling right under the sand, while it's off.
    const slime = slimeAt(5.5 * TILE, TILE + END_RADIUS + 1);
    expect(run(pyramid, slime, level, SAND_OFF - 0.2)).toEqual([]);
    expect(slime.isFalling).toBe(false);
    const hurts = [];
    for (let k = 0; k < 30 && !hurts.length; k++) {
      slime.update(1 / 60, level);
      const hurt = pyramid.update(1 / 60, slime, pyramid.time + 1 / 60);
      if (hurt) {
        hurts.push(hurt);
      }
    }
    expect(hurts).toEqual(['sand']);
    expect(slime.isFalling).toBe(true);
    expect(slime.falling.vy).toBeGreaterThan(300);
    expect(pyramid.takeEvents().map(e => e.type)).toEqual(['sandWarn', 'sandOn']);
  });
});

describe('secret doors', () => {
  const map = ['##########', '#.....#..#', '#.....#..#', '#S....#.E#', '##########'];
  const def = { id: 'g', map, secretDoors: [{ from: [6, 1], to: [6, 3], button: [4, 3] }] };

  it('are hidden walls you can stick to', () => {
    const level = parseLevel(def);
    expect(tileAt(level, 6, 2)).toBe(TileKind.SECRET_DOOR);
    expect(isSolidKind(TileKind.SECRET_DOOR)).toBe(true);
    expect(isStickyKind(TileKind.SECRET_DOOR)).toBe(true);
    const [d] = secretDoors(def);
    expect(d.kind).toBe('button');
    expect(d.cells).toHaveLength(3);
  });

  it('must be in walls, with a button or a lever in an empty cell', () => {
    expect(() =>
      parseLevel({ ...def, secretDoors: [{ from: [5, 1], to: [5, 3], button: [4, 3] }] })
    ).toThrow();
    expect(() => parseLevel({ ...def, secretDoors: [{ from: [6, 1], to: [6, 3] }] })).toThrow();
    expect(() =>
      parseLevel({ ...def, secretDoors: [{ from: [6, 1], to: [6, 3], button: [0, 3] }] })
    ).toThrow();
  });

  it('slide open for good when you touch the button', () => {
    const level = parseLevel(def);
    const pyramid = new PyramidStuff(level);
    const door = pyramid.doors[0];
    const slime = sittingAt(2, 4);
    run(pyramid, slime, level, 1);
    expect(door.state).toBe('shut');
    slime.ends[1].x = 4.5 * TILE;
    run(pyramid, slime, level, 0.1);
    expect(door.state).toBe('opening');
    expect(pyramid.takeEvents().map(e => e.type)).toEqual(['button', 'doorOpening']);
    expect(tileAt(level, 6, 2)).toBe(TileKind.SECRET_DOOR);
    run(pyramid, slime, level, DOOR_SLIDE);
    expect(door.state).toBe('open');
    expect(tileAt(level, 6, 2)).toBe(TileKind.EMPTY);
    pyramid.resetAfterDeath();
    expect(tileAt(level, 6, 2)).toBe(TileKind.EMPTY);
  });

  it('open in the level checker once you can touch their button', () => {
    const level = parseLevel(def);
    const r = solveLevel(level);
    expect(r.doors).toEqual([true]);
    expect(r.exit).toBe(true);
    expect(solveLevel(parseLevel({ ...def, secretDoors: [] })).exit).toBe(false);
  });

  it('can be pulled open with a lever on a wall, too', () => {
    const lever = { ...def, secretDoors: [{ from: [6, 1], to: [6, 3], lever: [5, 2] }] };
    const level = parseLevel(lever);
    const pyramid = new PyramidStuff(level);
    expect(pyramid.doors[0].kind).toBe('lever');
    const slime = sittingAt(2, 4);
    slime.ends[1].x = 5.5 * TILE;
    slime.ends[1].y = 2.5 * TILE;
    run(pyramid, slime, level, DOOR_SLIDE + 0.2);
    expect(pyramid.doors[0].state).toBe('open');
  });
});

describe('the rest of the pyramid', () => {
  it('has sliding stone blocks, which are floating islands', () => {
    const [stone] = floatingPlatforms({ stoneBlocks: [{ from: [1, 2], to: [5, 2] }] });
    expect(stone.stone).toBe(true);
    expect(stone.width).toBe(2);
  });

  it('collapses from the top down, after a moment', () => {
    const level = parseLevel({ id: 'c', map: CORRIDOR });
    const chaser = { kind: 'collapse', delay: 2, speed: 20 };
    expect(chaserPosition(chaser, level, 0).y).toBe(-TILE);
    expect(chaserPosition(chaser, level, 2).y).toBe(-TILE);
    expect(chaserPosition(chaser, level, 4).y).toBe(-TILE + 40);
    const slime = sittingAt(5, 7);
    expect(findHazard(level, slime, [], 10, chaser)).toBe(null);
    expect(findHazard(level, slime, [], 2 + (8 * TILE) / 20, chaser)).toBe('chaser');
  });

  it('has torches on its walls', () => {
    const level = parseLevel({ id: 't', map: CORRIDOR });
    for (const t of torchSpots(level)) {
      expect(isSolidKind(tileAt(level, Math.floor(t.x / TILE), Math.floor(t.y / TILE)))).toBe(
        false
      );
    }
  });
});
