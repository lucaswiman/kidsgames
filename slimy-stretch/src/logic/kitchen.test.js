import { describe, expect, it } from 'vitest';
import { isSolidKind, isStickyKind, parseLevel as parseMap, TileKind } from './level.js';
import { Slime } from './slime.js';
import { END_RADIUS, TILE } from './constants.js';
import { solveLevel } from './solver.js';
import {
  BLENDER_IDLE,
  BLENDER_TUG,
  BLENDER_WARN,
  blenderPull,
  blenderState,
  BURNER_OFF,
  BURNER_WARN,
  burnerState,
  FAUCET_DRAIN,
  faucetState,
  FRIDGE_CLOSED,
  FRIDGE_OPEN,
  FRIDGE_WARN,
  inFlames,
  KitchenStuff,
  kitchenBlenders,
  kitchenBurners,
  kitchenFaucets,
  kitchenFridges,
  kitchenToasters,
  PIN_REST,
  PULL_RANGE,
  rollingPins,
  simulateToaster,
  sinkCells,
  sinkSurface,
  SUCK_RADIUS,
  TOAST_FLY,
  toastCells,
} from './kitchen.js';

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

/** Run the slime and the kitchen together for a while; returns the hurts. */
function run(kitchen, slime, level, seconds, from = kitchen.time) {
  const hurts = [];
  let t = from;
  for (let k = 0; k < Math.round(seconds * 60); k++) {
    t += 1 / 60;
    kitchen.pullSlime(slime);
    slime.update(1 / 60, level);
    slime.wind = { x: 0, y: 0 };
    const h = kitchen.update(1 / 60, slime, t);
    if (h) {
      hurts.push(h);
    }
  }
  return hurts;
}

const types = kitchen => kitchen.takeEvents().map(e => e.type);

describe('stove burners', () => {
  const map = ['#..........#', '#S.........#', '############'];

  it('are off, then glow as a warning, then get hot', () => {
    const [b] = kitchenBurners({ burners: [{ at: [4, 1] }] });
    expect(b).toMatchObject({ col: 4, row: 1, width: 2, left: 4 * TILE, right: 6 * TILE });
    expect(burnerState(b, 0)).toBe('off');
    expect(burnerState(b, BURNER_OFF - BURNER_WARN + 0.1)).toBe('warn');
    expect(burnerState(b, BURNER_OFF + 0.1)).toBe('on');
    expect(burnerState(b, BURNER_OFF + 2.1)).toBe('off');
  });

  it('take turns', () => {
    const burners = kitchenBurners({ burners: [{ at: [2, 1] }, { at: [6, 1] }] });
    expect(burners[1].offset).toBeGreaterThan(0);
    expect(kitchenBurners({ burners: [{ at: [2, 1], offset: 0.5 }] })[0].offset).toBe(0.5);
  });

  it('only hurt while they are hot', () => {
    const level = parseLevel({ id: 't', map, burners: [{ at: [4, 1] }] });
    const kitchen = new KitchenStuff(level);
    const slime = sittingAt(4, 2);
    // Off, then glowing: nothing happens yet.
    expect(run(kitchen, slime, level, BURNER_OFF - 0.1, 0)).toEqual([]);
    expect(types(kitchen)).toEqual(['burnerWarn']);
    // Hot! Ouch.
    expect(run(kitchen, slime, level, 0.3)).toContain('burner');
    expect(types(kitchen)).toEqual(['burnerOn']);
  });

  it('never burn you just next to them', () => {
    const [b] = kitchenBurners({ burners: [{ at: [4, 1] }] });
    expect(inFlames(b, { x: 5 * TILE, y: 2 * TILE - 10 })).toBe(true);
    expect(inFlames(b, { x: 3.5 * TILE, y: 2 * TILE - END_RADIUS }, END_RADIUS * 0.6)).toBe(false);
    expect(inFlames(b, { x: 5 * TILE, y: TILE }, END_RADIUS * 0.6)).toBe(false);
  });
});

describe('blenders and mixers', () => {
  const map = ['#..........#', '#..........#', '#S.........#', '############'];

  it('rest, rattle as a warning, then whirl', () => {
    const [b, m] = kitchenBlenders({
      blenders: [{ at: [5, 2] }, { at: [8, 2], kind: 'mixer' }],
    });
    expect(b.kind).toBe('blender');
    expect(m.kind).toBe('mixer');
    expect(blenderState(b, 0)).toBe('idle');
    expect(blenderState(b, BLENDER_IDLE + 0.1)).toBe('warn');
    expect(blenderState(b, BLENDER_IDLE + BLENDER_WARN + 0.1)).toBe('whirl');
  });

  it('pull gently far away and harder up close, never past their range', () => {
    const [b] = kitchenBlenders({ blenders: [{ at: [5, 2] }] });
    const far = blenderPull(b, { x: b.x + PULL_RANGE * 0.8, y: b.y });
    const near = blenderPull(b, { x: b.x + SUCK_RADIUS * 1.2, y: b.y });
    expect(far.k).toBeGreaterThan(0);
    expect(near.k).toBeGreaterThan(far.k);
    expect(near.x).toBeLessThan(0); // toward the blender
    expect(blenderPull(b, { x: b.x + PULL_RANGE + 1, y: b.y }).k).toBe(0);
    // Even right next to it the tug is much less than a stretch: you can always pull away.
    expect(near.k * BLENDER_TUG).toBeLessThan(BLENDER_TUG);
  });

  it('tug on the end you drag while whirling, and suck you in if you get too close', () => {
    const level = parseLevel({ id: 't', map, blenders: [{ at: [5, 2], offset: 0 }] });
    const kitchen = new KitchenStuff(level);
    const slime = sittingAt(2, 3);
    // Idle: no tug.
    kitchen.update(1 / 60, slime, 0.1);
    slime.grab({ x: slime.ends[0].x, y: slime.ends[0].y });
    slime.wind = { x: 0, y: 0 };
    kitchen.pullSlime(slime);
    expect(slime.wind.x).toBe(0);
    // Whirling: the held end gets pulled toward it.
    kitchen.update(1 / 60, slime, BLENDER_IDLE + BLENDER_WARN + 0.1);
    expect(kitchen.blenders[0].state).toBe('whirl');
    kitchen.pullSlime(slime);
    expect(slime.wind.x).toBeGreaterThan(0);
    // Right up close, it gets you.
    const close = sittingAt(5, 3);
    expect(kitchen.update(1 / 60, close, BLENDER_IDLE + BLENDER_WARN + 0.2)).toBe('blender');
    // But not while it rests.
    const k2 = new KitchenStuff(level);
    expect(k2.update(1 / 60, sittingAt(5, 3), 0.5)).toBe(null);
  });

  it('pull a slime falling past', () => {
    const level = parseLevel({ id: 't', map, blenders: [{ at: [5, 2], offset: 0 }] });
    const kitchen = new KitchenStuff(level);
    const slime = slimeAt(3 * TILE, TILE);
    slime.knockLoose(0, 0);
    kitchen.update(1 / 60, slime, BLENDER_IDLE + BLENDER_WARN + 0.1);
    expect(slime.falling.vx).toBeGreaterThan(0);
  });
});

describe('rolling pins', () => {
  const map = ['#..........#', '#S.........#', '############'];

  it('roll back and forth, resting at each end', () => {
    const level = parseLevel({ id: 't', map, rollingPins: [{ at: [2, 1], to: 8 }] });
    const [p] = rollingPins(level.def);
    expect(p.from).toBe(2.5 * TILE);
    expect(p.to).toBe(8.5 * TILE);
    const kitchen = new KitchenStuff(level);
    const far = slimeAt(-999, -999);
    run(kitchen, far, level, (6 * TILE) / 100 + 0.1);
    expect(kitchen.pins[0].x).toBe(8.5 * TILE);
    expect(kitchen.rolling(kitchen.pins[0])).toBe(false);
    expect(types(kitchen)).toContain('pinStop');
    run(kitchen, far, level, PIN_REST);
    expect(kitchen.pins[0].x).toBeLessThan(8.5 * TILE);
  });

  it('flatten you while rolling, but not while resting', () => {
    const level = parseLevel({ id: 't', map, rollingPins: [{ at: [2, 1], to: 8 }] });
    const kitchen = new KitchenStuff(level);
    expect(run(kitchen, sittingAt(4, 2), level, 1.5)).toContain('pin');
    const resting = new KitchenStuff(level);
    resting.pins[0].pause = 1;
    expect(run(resting, sittingAt(2, 2), level, 0.5)).toEqual([]);
  });

  it('start over after you die', () => {
    const level = parseLevel({ id: 't', map, rollingPins: [{ at: [8, 1], to: 2 }] });
    const kitchen = new KitchenStuff(level);
    run(kitchen, slimeAt(-999, -999), level, 2);
    kitchen.resetAfterDeath();
    expect(kitchen.pins[0].x).toBe(8.5 * TILE);
    expect(kitchen.pins[0].dir).toBe(-1);
    expect(kitchen.pins[0].pause).toBe(PIN_REST);
  });
});

describe('faucets and sinks', () => {
  const map = ['##########', '#........#', '#........#', '#S..#..#.#', '#...#WW#.#', '##########'];
  const def = { id: 't', map, faucets: [{ at: [5, 1] }] };

  it('pour into the sink below them', () => {
    const level = parseLevel(def);
    const [f] = kitchenFaucets(level);
    expect(f.sink).toMatchObject({ from: 5, to: 6, row: 4 });
    expect(f.x).toBe(5.5 * TILE);
    expect(sinkCells(f)).toEqual([
      { col: 5, row: 3 },
      { col: 6, row: 3 },
    ]);
    expect(sinkSurface(f, 0)).toBe(4 * TILE);
    expect(sinkSurface(f, 1)).toBe(3 * TILE);
  });

  it('drip as a warning, pour and fill the sink, then drain it', () => {
    const [f] = kitchenFaucets(parseLevel(def));
    f.offset = 0;
    expect(faucetState(f, 0.1).state).toBe('off');
    expect(faucetState(f, 0.1).fill).toBeCloseTo(1 - 0.1 / FAUCET_DRAIN);
    expect(faucetState(f, FAUCET_DRAIN + 0.1).fill).toBe(0);
    expect(faucetState(f, f.off - 0.3).state).toBe('drip');
    const pouring = faucetState(f, f.off + f.on / 2);
    expect(pouring.state).toBe('on');
    expect(pouring.fill).toBeCloseTo(0.5);
  });

  it('hurt you in the stream or in the water, but not when off and drained', () => {
    const level = parseLevel(def);
    const kitchen = new KitchenStuff(level);
    kitchen.faucets[0].offset = 0;
    const under = slimeAt(5.5 * TILE, 2 * TILE);
    expect(kitchen.update(1 / 60, under, 2)).toBe(null);
    expect(kitchen.update(1 / 60, under, kitchen.faucets[0].off + 0.5)).toBe('water');
    // Sitting in the sink: the water gets you once it's filling up.
    const inSink = slimeAt(6.5 * TILE, 4 * TILE - 20);
    expect(kitchen.update(1 / 60, inSink, 3)).toBe(null);
    expect(kitchen.update(1 / 60, inSink, kitchen.faucets[0].off + 2.9)).toBe('water');
  });

  it('count as full for the level checker', () => {
    const level = parseLevel({ ...def, map: map.map(r => r.replace('E', '.')) });
    const tiles = level.tiles.map(r => r.slice());
    expect(tiles[3][5]).toBe(TileKind.EMPTY);
    // The checker never goes into the space the sink fills up.
    const result = solveLevel(level);
    expect(result.reached.some(p => p.x > 5 * TILE && p.x < 7 * TILE && p.y > 3 * TILE)).toBe(
      false
    );
  });
});

describe('toasters', () => {
  const map = ['#########', '#.......#', '#.......#', '#.......#', '#S......#', '#########'];
  const def = { id: 't', map, toasters: [{ at: [3, 4], toast: [5, 2] }] };

  it('are aimed like boosters, with toast that lands as a sticky platform', () => {
    const [t] = kitchenToasters(def);
    expect(t).toMatchObject({ col: 3, row: 4, dir: 'up', x: 3.5 * TILE });
    expect(toastCells(t)).toEqual([
      { col: 5, row: 2 },
      { col: 6, row: 2 },
    ]);
    expect(isSolidKind(TileKind.TOAST)).toBe(true);
    expect(isStickyKind(TileKind.TOAST)).toBe(true);
    expect(() =>
      kitchenToasters({ id: 't', toasters: [{ at: [1, 1], dir: 'sideways' }] })
    ).toThrow();
  });

  it('pop when you touch them: launch you, and the toast lands a moment later', () => {
    const level = parseLevel(def);
    const kitchen = new KitchenStuff(level);
    const slime = sittingAt(3, 5);
    kitchen.update(1 / 60, slime, 0);
    expect(slime.isFalling).toBe(true);
    expect(slime.falling.vy).toBeLessThan(0);
    expect(types(kitchen)).toEqual(['pop']);
    expect(level.tiles[2][5]).toBe(TileKind.EMPTY);
    run(kitchen, slime, level, TOAST_FLY + 0.1);
    expect(level.tiles[2][5]).toBe(TileKind.TOAST);
    expect(level.tiles[2][6]).toBe(TileKind.TOAST);
    // The launch sticks you to the ceiling.
    expect(slime.isFalling).toBe(false);
    expect(slime.ends[0].y).toBeLessThan(2 * TILE);
    expect(simulateToaster(parseLevel(def), kitchenToasters(def)[0])).toBeTruthy();
  });

  it('get the level checker onto the toast', () => {
    const result = solveLevel(parseLevel(def));
    expect(result.toasters).toEqual([true]);
    expect(result.reached.some(p => Math.abs(p.y - (2 * TILE - END_RADIUS)) < 4)).toBe(true);
  });
});

describe('fridges', () => {
  const map = ['#######', '#.....#', '#.I...#', '#.....#', '#S....#', '#######'];
  const def = { id: 't', map, fridges: [{ from: [1, 1], to: [2, 4], door: 'right' }] };

  it('have a doorway on their door side', () => {
    const [f] = kitchenFridges(def);
    expect(f.doorCol).toBe(3);
    expect(f.cells).toHaveLength(4);
    expect(
      kitchenFridges({ fridges: [{ from: [1, 1], to: [2, 4], door: 'left' }] })[0].doorCol
    ).toBe(0);
  });

  it('swing shut for a while (after a warning), then open again', () => {
    const level = parseLevel(def);
    const kitchen = new KitchenStuff(level);
    const away = slimeAt(-999, -999);
    run(kitchen, away, level, FRIDGE_OPEN + 0.1);
    expect(kitchen.fridges[0].state).toBe('warn');
    run(kitchen, away, level, FRIDGE_WARN);
    expect(kitchen.fridges[0].state).toBe('closed');
    expect(level.tiles[1][3]).toBe(TileKind.FRIDGE_DOOR);
    expect(isSolidKind(TileKind.FRIDGE_DOOR)).toBe(true);
    expect(isStickyKind(TileKind.FRIDGE_DOOR)).toBe(false);
    run(kitchen, away, level, FRIDGE_CLOSED);
    expect(kitchen.fridges[0].state).toBe('open');
    expect(level.tiles[1][3]).toBe(TileKind.EMPTY);
    expect(types(kitchen)).toEqual(['fridgeWarn', 'fridgeShut', 'fridgeOpen']);
  });

  it('never shut on you', () => {
    const level = parseLevel(def);
    const kitchen = new KitchenStuff(level);
    const inDoor = sittingAt(3, 5);
    run(kitchen, inDoor, level, FRIDGE_OPEN + FRIDGE_WARN + 2);
    expect(kitchen.fridges[0].state).toBe('warn');
    expect(level.tiles[4][3]).toBe(TileKind.EMPTY);
  });

  it('swing open when you respawn', () => {
    const level = parseLevel(def);
    const kitchen = new KitchenStuff(level);
    run(kitchen, slimeAt(-999, -999), level, FRIDGE_OPEN + FRIDGE_WARN + 0.1);
    kitchen.resetAfterDeath();
    expect(kitchen.fridges[0].state).toBe('open');
    expect(level.tiles[1][3]).toBe(TileKind.EMPTY);
  });
});
