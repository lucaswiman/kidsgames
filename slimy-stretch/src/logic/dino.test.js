import { describe, expect, it } from 'vitest';
import {
  isPlatformKind,
  isSolidKind,
  isStickyKind,
  parseLevel as parseMap,
  TileKind,
} from './level.js';
import { Slime } from './slime.js';
import { END_RADIUS, MAX_STRETCH, TILE } from './constants.js';
import { solveLevel } from './solver.js';
import { floatingPlatforms, SkyStuff } from './sky.js';
import {
  DinoStuff,
  dinoFerns,
  dinoGeysers,
  dinoStompers,
  FERN_BEND,
  GEYSER_OFF,
  GEYSER_ON,
  GEYSER_WARN,
  geyserState,
  inGeyser,
  onFernLeaf,
  simulateFern,
  simulateGeyser,
  STOMPER_PAUSE,
  STOMPER_STEP,
  stomperCells,
  TAR_HOLD,
  TAR_REACH,
  touchingTar,
  underFoot,
} from './dino.js';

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

/** Run the slime and the valley together for a while; returns the hurts. */
function run(dino, slime, level, seconds) {
  const hurts = [];
  for (let k = 0; k < Math.round(seconds * 60); k++) {
    slime.update(1 / 60, level);
    const hurt = dino.update(1 / 60, slime, dino.time + 1 / 60);
    if (hurt) {
      hurts.push(hurt);
    }
  }
  return hurts;
}

describe('tar pits', () => {
  const def = {
    id: 't',
    map: ['..............', '..............', '.S............', '###......#####', '##############'],
    tarPits: [{ at: [3, 3], width: 6 }],
  };

  it('fills empty cells with solid, sticky tar', () => {
    const level = parseLevel(def);
    expect(level.tiles[3][3]).toBe(TileKind.TAR);
    expect(level.tiles[3][8]).toBe(TileKind.TAR);
    expect(level.tiles[3][9]).toBe(TileKind.WALL);
    expect(isSolidKind(TileKind.TAR)).toBe(true);
    expect(isStickyKind(TileKind.TAR)).toBe(true);
    expect(level.tarPits).toHaveLength(1);
    expect(() => parseLevel({ ...def, tarPits: [{ at: [8, 3], width: 3 }] })).toThrow(/tar pit/);
  });

  it('holds a slime that lands in it still for a while, then lets it stretch a little', () => {
    const level = parseLevel(def);
    const dino = new DinoStuff(level);
    const slime = new Slime({ x: 5.5 * TILE, y: 1.5 * TILE });
    const hurts = run(dino, slime, level, 1);
    expect(slime.isFalling).toBe(false);
    expect(touchingTar(level, slime.ends[0])).toBe(true);
    expect(slime.glued).toBe(true);
    expect(dino.takeEvents().map(e => e.type)).toContain('tar');
    expect(slime.grab(slime.ends[0])).toBe(false);
    run(dino, slime, level, TAR_HOLD);
    expect(slime.glued).toBe(false);
    expect(dino.takeEvents().map(e => e.type)).toContain('tarFree');
    // Still in the tar, you can only stretch a little way. It never hurts.
    expect(dino.reachScale).toBe(TAR_REACH);
    expect(slime.grab(slime.ends[0])).toBe(true);
    expect(hurts).toEqual([]);
  });

  it('catches a fresh stretch into it, but lets go once you are out', () => {
    const level = parseLevel(def);
    const dino = new DinoStuff(level);
    const slime = sittingAt(2, 3);
    run(dino, slime, level, 0.2);
    expect(slime.glued).toBe(false);
    expect(dino.reachScale).toBe(1);
    slime.grab(slime.ends[1]);
    slime.moveFinger({ x: 4.5 * TILE, y: 3 * TILE - END_RADIUS });
    run(dino, slime, level, 0.4);
    slime.release(level);
    run(dino, slime, level, 0.1);
    expect(slime.glued).toBe(true);
    run(dino, slime, level, TAR_HOLD + 0.1);
    expect(slime.glued).toBe(false);
    // Out of the tar again, you stretch as far as ever.
    slime.ends.forEach(e => {
      e.x = 2.5 * TILE;
      e.y = 3 * TILE - END_RADIUS - 1;
    });
    run(dino, slime, level, 0.1);
    expect(dino.reachScale).toBe(1);
  });

  it('cuts how far the level checker stretches, but it can still get across', () => {
    // A tar pit too wide to stretch over: you have to go through the tar.
    const wide = {
      id: 'tw',
      type: 'normal',
      map: [
        '................',
        '................',
        '.S............E.',
        '###..........###',
        '################',
      ],
      tarPits: [{ at: [3, 3], width: 10 }],
    };
    const result = solveLevel(parseLevel(wide));
    expect(result.exit).toBe(true);
    const inTar = result.reached.filter(p => touchingTar(parseLevel(wide), p));
    expect(inTar.length).toBeGreaterThan(0);
    // From the tar you can't stretch over a gap you could stretch over from
    // solid ground.
    const gap = {
      id: 'tg',
      type: 'normal',
      map: [
        '................',
        '................',
        '.S............E.',
        '###.....LLL#####',
        '################',
      ],
      tarPits: [{ at: [3, 3], width: 5 }],
    };
    expect(3 * TILE).toBeGreaterThan(TAR_REACH * MAX_STRETCH);
    expect(solveLevel(parseLevel(gap)).exit).toBe(false);
    const ground = gap.map.map((r, i) => (i === 3 ? '########LLL#####' : r));
    expect(solveLevel(parseLevel({ ...gap, map: ground, tarPits: [] })).exit).toBe(true);
  });
});

describe('geysers', () => {
  const def = {
    id: 'g',
    map: [
      '..........',
      '..####....',
      '....III...',
      '....III...',
      '....III...',
      '....III...',
      '....III...',
      '.S..III...',
      '##########',
    ],
    geysers: [{ at: [3, 7] }],
  };

  it('rest, bubble as a warning, then blast on a timer', () => {
    const [g] = dinoGeysers(def);
    expect(g.offset).toBe(0);
    expect(geyserState(g, 0.5)).toBe('off');
    expect(geyserState(g, GEYSER_OFF - GEYSER_WARN + 0.1)).toBe('warn');
    expect(geyserState(g, GEYSER_OFF + 0.1)).toBe('on');
    expect(geyserState(g, GEYSER_OFF + GEYSER_ON + 0.1)).toBe('off');
    // Geysers take turns.
    expect(dinoGeysers({ geysers: [{ at: [1, 1] }, { at: [3, 1] }] })[1].offset).toBeGreaterThan(0);
    expect(inGeyser(g, { x: g.x, y: g.ground - TILE })).toBe(true);
    expect(inGeyser(g, { x: g.x + TILE, y: g.ground - TILE })).toBe(false);
  });

  it('launches a slime waiting by it up under the overhang, without hurting it', () => {
    const level = parseLevel(def);
    const dino = new DinoStuff(level);
    const slime = sittingAt(3, 8);
    const before = run(dino, slime, level, GEYSER_OFF - 0.1);
    expect(slime.isFalling).toBe(false);
    expect(dino.takeEvents().map(e => e.type)).toContain('geyserWarn');
    const hurts = [...before, ...run(dino, slime, level, 0.3)];
    expect(dino.takeEvents().map(e => e.type)).toContain('geyserLaunch');
    expect(slime.isFalling).toBe(true);
    expect(slime.falling.vy).toBeLessThan(0);
    run(dino, slime, level, 1.5);
    // Stuck to the bottom of the overhang.
    expect(slime.isFalling).toBe(false);
    expect(slime.center.y).toBeCloseTo(2 * TILE + END_RADIUS, -1);
    expect(hurts).toEqual([]);
    // The level checker agrees.
    const landing = simulateGeyser(level, dinoGeysers(def)[0]);
    expect(landing.y).toBeCloseTo(2 * TILE + END_RADIUS, -1);
  });

  it('is the only way up for the level checker', () => {
    const climb = {
      ...def,
      type: 'normal',
      map: def.map.map((r, i) => (i === 0 ? '...E......' : r)),
    };
    expect(solveLevel(parseLevel(climb)).exit).toBe(true);
    expect(solveLevel(parseLevel({ ...climb, geysers: [] })).exit).toBe(false);
  });
});

describe('giant ferns', () => {
  const def = {
    id: 'f',
    map: [
      '...........',
      '...####....',
      '.....III...',
      '.....III...',
      '.....III...',
      '.....III...',
      '.....III...',
      '.S...III...',
      '###########',
    ],
    ferns: [{ at: [3, 6] }],
  };

  it('are one-way platforms', () => {
    const level = parseLevel(def);
    expect(level.tiles[6][3]).toBe(TileKind.FERN);
    expect(level.tiles[6][4]).toBe(TileKind.FERN);
    expect(isPlatformKind(TileKind.FERN)).toBe(true);
    expect(isSolidKind(TileKind.FERN)).toBe(false);
    const [f] = dinoFerns(def);
    expect(f.x).toBe(4 * TILE);
    expect(onFernLeaf(f, { x: 3.5 * TILE, y: 6 * TILE - END_RADIUS - 1 })).toBe(true);
    expect(onFernLeaf(f, { x: 3.5 * TILE, y: 6 * TILE - 2 })).toBe(true);
    expect(onFernLeaf(f, { x: 6.5 * TILE, y: 6 * TILE - END_RADIUS - 1 })).toBe(false);
    expect(() => dinoFerns({ id: 'x', ferns: [{ at: [1, 1], dir: 'sideways' }] })).toThrow();
  });

  it('bend down under a slime, then fling it, without hurting it', () => {
    const level = parseLevel(def);
    const dino = new DinoStuff(level);
    const slime = new Slime({ x: 3.5 * TILE, y: 4.5 * TILE });
    const hurts = run(dino, slime, level, 0.5);
    expect(dino.ferns[0].state).toBe('bend');
    expect(dino.onFern).toBe(0);
    expect(slime.frozen).toBe(true);
    hurts.push(...run(dino, slime, level, FERN_BEND));
    expect(dino.takeEvents().map(e => e.type)).toEqual(['fernBend', 'fernFling']);
    expect(dino.onFern).toBe(null);
    hurts.push(...run(dino, slime, level, 1.5));
    // Stuck to the bottom of the overhang.
    expect(slime.isFalling).toBe(false);
    expect(slime.center.y).toBeCloseTo(2 * TILE + END_RADIUS, -1);
    expect(hurts).toEqual([]);
    const landing = simulateFern(level, dinoFerns(def)[0]);
    expect(landing.y).toBeCloseTo(2 * TILE + END_RADIUS, -1);
    expect(landing.x).toBeCloseTo(slime.center.x, 0);
  });

  it('wait while you are still stretching', () => {
    const level = parseLevel(def);
    const dino = new DinoStuff(level);
    const slime = sittingAt(3, 6);
    slime.grab(slime.ends[0]);
    run(dino, slime, level, 0.5);
    expect(dino.ferns[0].state).toBe('still');
    slime.release(level);
    run(dino, slime, level, 0.2);
    expect(dino.ferns[0].state).toBe('bend');
  });

  it('only fling you for the level checker (no stretching off a leaf)', () => {
    const fling = {
      ...def,
      type: 'normal',
      map: def.map.map((r, i) => (i === 0 ? '....E......' : r)),
    };
    expect(solveLevel(parseLevel(fling)).exit).toBe(true);
    expect(solveLevel(parseLevel({ ...fling, ferns: [] })).exit).toBe(false);
    // A leaf over the lava that flings you back the way you came doesn't get
    // you across (you can never stretch on from the leaf itself).
    const lava = {
      id: 'fl',
      type: 'normal',
      map: [
        '..............',
        '..............',
        '..............',
        '..............',
        '..............',
        '...........E..',
        '.S.........###',
        '###LLLLLLLL###',
      ],
      ferns: [{ at: [3, 5], width: 2, dir: 'up-left' }],
    };
    expect(solveLevel(parseLevel(lava)).exit).toBe(false);
    // Flinging the right way, it gets you over.
    const over = { ...lava, ferns: [{ at: [3, 5], width: 2, dir: 'up-right' }] };
    expect(solveLevel(parseLevel(over)).exit).toBe(true);
  });
});

describe('stomping dinosaurs', () => {
  const def = {
    id: 's',
    map: [
      '..............',
      '..............',
      '..............',
      '.....----.....',
      '..............',
      '.S............',
      '##############',
    ],
    stompers: [{ at: [2, 5], to: 11 }],
  };

  it('walk back and forth, stopping at each end, and every step goes THOOM', () => {
    const level = parseLevel(def);
    const dino = new DinoStuff(level);
    const slime = sittingAt(6, 3); // up on the log, out of the way
    const [s] = dino.stompers;
    expect(s.dir).toBe(1);
    const walk = (11 - 2) * TILE;
    const hurts = run(dino, slime, level, walk / s.speed + 0.2);
    expect(s.x).toBeCloseTo(11.5 * TILE, 0);
    expect(s.pause).toBeGreaterThan(0);
    expect(s.dir).toBe(-1);
    const steps = dino.takeEvents().filter(e => e.type === 'stomp');
    expect(steps.length).toBeGreaterThanOrEqual(Math.floor(walk / s.speed / STOMPER_STEP) - 1);
    run(dino, slime, level, STOMPER_PAUSE - 0.4);
    expect(s.x).toBeCloseTo(11.5 * TILE, 0);
    expect(dino.takeEvents().filter(e => e.type === 'stomp')).toEqual([]);
    run(dino, slime, level, 1);
    expect(s.x).toBeLessThan(11.5 * TILE);
    // It walked right under you, and never hurt you up there.
    expect(hurts).toEqual([]);
  });

  it('hurt you if they step on you, but not while they stand still', () => {
    const level = parseLevel(def);
    const dino = new DinoStuff(level);
    const slime = sittingAt(6, 6);
    expect(run(dino, slime, level, 4)).toContain('stomp');
    const [s] = dinoStompers(def);
    expect(underFoot(s, s.home, { x: s.home, y: s.floor - END_RADIUS })).toBe(true);
    expect(underFoot(s, s.home, { x: s.home, y: s.floor - 2 * TILE })).toBe(false);
    expect(stomperCells(s)).toHaveLength(10);
    // Standing at the end of its walk, it doesn't step on anything.
    const resting = new DinoStuff(level);
    resting.stompers[0].pause = 10;
    const near = sittingAt(2, 6);
    expect(run(resting, near, level, 2)).toEqual([]);
  });

  it('go back where they started after you die', () => {
    const level = parseLevel(def);
    const dino = new DinoStuff(level);
    run(dino, sittingAt(6, 3), level, 3);
    dino.resetAfterDeath();
    expect(dino.stompers[0].x).toBe(2.5 * TILE);
    expect(dino.stompers[0].dir).toBe(1);
  });
});

describe('long-neck dinosaurs', () => {
  const def = {
    id: 'n',
    map: [
      '................',
      '................',
      '................',
      '................',
      '.S..............',
      '###WWWWWWWWWW###',
      '################',
    ],
    longNecks: [{ at: [3, 2], to: 10 }],
  };

  it('are floating islands that walk back and forth', () => {
    const [neck] = floatingPlatforms(def);
    expect(neck).toMatchObject({ from: [3, 2], to: [10, 2], width: 3, longNeck: true });
    const level = parseLevel(def);
    const sky = new SkyStuff(level);
    expect(sky.islands[0].longNeck).toBe(true);
    expect(level.tiles[2][3]).toBe(TileKind.SKY_ISLAND);
  });

  it('carry a slime on their back across the lake', () => {
    const level = parseLevel(def);
    const sky = new SkyStuff(level);
    const dino = new DinoStuff(level);
    const slime = sittingAt(4, 2);
    for (let k = 0; k < 60 * 8; k++) {
      slime.update(1 / 60, level);
      sky.update(1 / 60, slime);
      expect(dino.update(1 / 60, slime)).toBe(null);
    }
    expect(slime.isFalling).toBe(false);
    expect(slime.center.x).toBeGreaterThan(7 * TILE);
    expect(slime.center.y).toBeCloseTo(2 * TILE - END_RADIUS - 1, 0);
  });

  it('are the only way across for the level checker', () => {
    const lake = {
      ...def,
      type: 'normal',
      map: def.map.map((r, i) => (i === 4 ? r.slice(0, 14) + 'E.' : r)),
    };
    expect(solveLevel(parseLevel(lake)).exit).toBe(true);
    expect(solveLevel(parseLevel({ ...lake, longNecks: [] })).exit).toBe(false);
  });
});
