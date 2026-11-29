import { describe, expect, it } from 'vitest';
import { isSolidKind, isStickyKind, parseLevel as parseMap, TileKind } from './level.js';
import { Slime } from './slime.js';
import { END_RADIUS, TILE } from './constants.js';
import { circleHitsSolid, isTouchingSticky, solidLengthBetween } from './collision.js';
import { solveLevel } from './solver.js';
import {
  AXE_RADIUS,
  axeAngle,
  axeCells,
  axeHead,
  boulderCells,
  boulderFlight,
  BOULDER_EVERY,
  BOULDER_WARN,
  BRIDGE_DOWN,
  BRIDGE_LOWER,
  BRIDGE_RAISE,
  BRIDGE_UP,
  BRIDGE_WARN,
  CATAPULT_LOAD,
  CastleStuff,
  castleAxes,
  castleCatapults,
  castleDrawbridges,
  castlePortcullises,
  drawbridgeTimer,
  GATE_DOWN,
  GATE_RISE,
  GATE_SLAM,
  GATE_UP,
  GATE_WARN,
  inDrawbridge,
  LEVER_WARN,
  portcullisState,
  simulateCatapult,
  underGate,
} from './castle.js';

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

/** Run the slime and the castle together for a while; returns the hurts. */
function run(castle, slime, level, seconds) {
  const hurts = [];
  for (let k = 0; k < Math.round(seconds * 60); k++) {
    slime.update(1 / 60, level);
    const hurt = castle.update(1 / 60, slime, castle.time + 1 / 60);
    if (hurt) {
      hurts.push(hurt);
    }
  }
  return hurts;
}

describe('catapults', () => {
  const def = {
    id: 't',
    map: [
      '####################',
      '#..................#',
      '#..................#',
      '#..................#',
      '#..................#',
      '#..................#',
      '#..................#',
      '#.S................#',
      '####################',
    ],
    catapults: [
      { at: [4, 7], dir: 'up-right' },
      { at: [15, 7], dir: 'up-left', boulder: true },
    ],
  };

  it('reads catapults from the level, with sensible defaults', () => {
    const [fling, rock] = castleCatapults(def);
    expect(fling).toMatchObject({ col: 4, row: 7, dir: 'up-right', boulder: false, side: 1 });
    expect(fling.x).toBe(4.5 * TILE);
    expect(fling.vx).toBeGreaterThan(0);
    expect(fling.vy).toBeLessThan(0);
    expect(rock).toMatchObject({ boulder: true, every: BOULDER_EVERY, side: -1 });
    expect(() => castleCatapults({ ...def, catapults: [{ at: [4, 7], dir: 'sideways' }] })).toThrow(
      /catapult direction/
    );
  });

  it('loads you into its bucket when you touch it, then flings you where the checker says', () => {
    const level = parseLevel(def);
    const castle = new CastleStuff(level);
    const c = castle.catapults[0];
    const slime = sittingAt(4, 8);
    castle.update(1 / 60, slime);
    expect(castle.loaded).toBe(0);
    expect(slime.frozen).toBe(true);
    expect(slime.ends[0]).toMatchObject({ x: c.x, y: c.y });
    expect(castle.takeEvents().map(e => e.type)).toEqual(['load']);
    run(castle, slime, level, CATAPULT_LOAD - 0.05);
    expect(slime.frozen).toBe(true);
    run(castle, slime, level, 0.1);
    expect(slime.frozen).toBe(false);
    expect(slime.isFalling).toBe(true);
    expect(castle.loaded).toBe(null);
    expect(castle.takeEvents().map(e => e.type)).toContain('fling');
    run(castle, slime, level, 3);
    expect(slime.isFalling).toBe(false);
    const landing = simulateCatapult(level, c);
    expect(landing).toBeTruthy();
    expect(Math.hypot(slime.ends[0].x - landing.x, slime.ends[0].y - landing.y)).toBeLessThan(2);
  });

  it("doesn't load you while it's resting", () => {
    const level = parseLevel(def);
    const castle = new CastleStuff(level);
    const slime = sittingAt(4, 8);
    run(castle, slime, level, CATAPULT_LOAD + 0.1);
    // Put the slime straight back on it: it's resting.
    slime.spawn({ x: 4.5 * TILE, y: 8 * TILE - END_RADIUS - 1 });
    slime.falling = null;
    castle.update(1 / 60, slime);
    expect(castle.loaded).toBe(null);
  });

  it('throws a boulder on a timer (cranking back first), and the boulder hurts', () => {
    const level = parseLevel(def);
    const castle = new CastleStuff(level);
    const rock = castle.catapults[1];
    const far = slimeAt(2.5 * TILE, 1.5 * TILE);
    let warned = false;
    let thrown = 0;
    let flying = 0;
    for (let t = 0; t < BOULDER_EVERY + 0.1; t += 1 / 60) {
      castle.update(1 / 60, far, t);
      warned = warned || rock.state === 'warn';
      for (const e of castle.takeEvents()) {
        if (e.type === 'throw') {
          thrown++;
          // (It cranked back for a second first.)
          expect(warned).toBe(true);
          flying = castle.boulders.length;
        }
      }
    }
    expect(thrown).toBe(1);
    expect(flying).toBe(1);
    expect(BOULDER_WARN).toBeGreaterThan(0.5);
    // Its flight ends against something solid, and a slime in the way gets hurt.
    const path = boulderFlight(level, rock);
    expect(path.length).toBeGreaterThan(5);
    const mid = path[Math.floor(path.length / 2)];
    const castle2 = new CastleStuff(level);
    castle2.boulders.push({ x: mid.x + 6, y: mid.y, vx: 0, vy: 0, spin: 0 });
    const hit = slimeAt(mid.x, mid.y);
    expect(castle2.update(1 / 60, hit, 0.1)).toBe('boulder');
    // It smashes into the floor.
    const castle3 = new CastleStuff(level);
    castle3.boulders.push({ x: 10 * TILE, y: 7.5 * TILE, vx: 0, vy: 400, spin: 0 });
    run(castle3, far, level, 0.5);
    expect(castle3.boulders).toHaveLength(0);
    expect(castle3.smashes.length + castle3.takeEvents().length).toBeGreaterThan(0);
    expect(boulderCells(level, rock).length).toBeGreaterThan(2);
  });

  it('never hurts a slime that is being held in a bucket', () => {
    const level = parseLevel(def);
    const castle = new CastleStuff(level);
    const slime = sittingAt(4, 8);
    castle.update(1 / 60, slime);
    castle.boulders.push({ x: slime.ends[0].x, y: slime.ends[0].y, vx: 0, vy: 0, spin: 0 });
    expect(castle.update(1 / 60, slime)).toBe(null);
  });

  it('lets the level checker use flinging catapults like rocket boosters', () => {
    const climb = {
      id: 'c',
      map: [
        'IIIIIIIIIIIIIIIIII',
        'I................I',
        'I.........E......I',
        'I.....#########..I',
        'I................I',
        'I................I',
        'I................I',
        'I................I',
        'I................I',
        'I................I',
        'I.S..............I',
        '##################',
      ],
    };
    expect(solveLevel(parseMap(climb)).exit).toBe(false);
    // (Fling up onto the ledge from the floor.)
    const withCatapult = { ...climb, catapults: [{ at: [3, 10], dir: 'up-right', speed: 1400 }] };
    const level = parseMap(withCatapult);
    const landing = simulateCatapult(level, castleCatapults(withCatapult)[0]);
    expect(landing).toBeTruthy();
    expect(solveLevel(level).exit).toBe(true);
    // Boulder catapults don't fling you anywhere.
    const rocks = {
      ...climb,
      catapults: [{ at: [3, 10], dir: 'up-right', speed: 1400, boulder: true }],
    };
    expect(solveLevel(parseMap(rocks)).exit).toBe(false);
  });
});

describe('drawbridges', () => {
  const def = {
    id: 't',
    map: [
      '..........######',
      '..........######',
      '..........######',
      '................',
      '.S..............',
      '#####.....######',
      '#####WWWWW######',
      '################',
    ],
    drawbridges: [{ at: [9, 5], length: 5, dir: 'left' }],
  };

  it('lies down over the moat (or stands up against its wall) in empty cells', () => {
    const level = parseLevel(def);
    const [b] = castleDrawbridges(def);
    expect(b.lowered.map(c => c.col)).toEqual([9, 8, 7, 6, 5]);
    expect(b.raised.map(c => c.row)).toEqual([4, 3, 2, 1, 0]);
    expect(b.pivot).toEqual({ x: 10 * TILE, y: 5 * TILE });
    // A bridge on a timer starts out down.
    for (const c of b.lowered) {
      expect(level.tiles[c.row][c.col]).toBe(TileKind.DRAWBRIDGE);
    }
    expect(level.tiles[4][9]).toBe(TileKind.EMPTY);
    expect(isSolidKind(TileKind.DRAWBRIDGE) && isStickyKind(TileKind.DRAWBRIDGE)).toBe(true);
    // Its cells must be empty.
    expect(() => parseLevel({ ...def, drawbridges: [{ at: [10, 5], length: 3 }] })).toThrow(
      /drawbridge/
    );
    expect(() =>
      parseLevel({ ...def, drawbridges: [{ ...def.drawbridges[0], lever: [0, 5] }] })
    ).toThrow(/lever/);
  });

  it('goes up and down on its timer, rattling first', () => {
    const [b] = castleDrawbridges(def);
    const at = t => drawbridgeTimer({ ...b, offset: 0 }, t);
    expect(at(0)).toEqual({ up: 0, warn: false });
    expect(at(BRIDGE_DOWN - BRIDGE_WARN / 2).warn).toBe(true);
    expect(at(BRIDGE_DOWN + BRIDGE_RAISE / 2).up).toBeCloseTo(0.5);
    expect(at(BRIDGE_DOWN + BRIDGE_RAISE + 0.1).up).toBe(1);
    expect(at(BRIDGE_DOWN + BRIDGE_RAISE + BRIDGE_UP + BRIDGE_LOWER / 2).up).toBeCloseTo(0.5);
    expect(at(BRIDGE_DOWN + BRIDGE_RAISE + BRIDGE_UP + BRIDGE_LOWER + 0.1).up).toBe(0);
  });

  it('moves its tiles: down, swinging (nothing solid), up', () => {
    const level = parseLevel({ ...def, drawbridges: [{ ...def.drawbridges[0], offset: 0 }] });
    const castle = new CastleStuff(level);
    const slime = slimeAt(1.5 * TILE, 5 * TILE - END_RADIUS - 1);
    run(castle, slime, level, 1);
    expect(level.tiles[5][5]).toBe(TileKind.DRAWBRIDGE);
    castle.time = BRIDGE_DOWN + BRIDGE_RAISE / 2 - 1 / 60;
    run(castle, slime, level, 1 / 60);
    expect(level.tiles[5][5]).toBe(TileKind.EMPTY);
    expect(level.tiles[5][9]).toBe(TileKind.EMPTY);
    expect(level.tiles[2][9]).toBe(TileKind.EMPTY);
    run(castle, slime, level, BRIDGE_RAISE);
    expect(level.tiles[2][9]).toBe(TileKind.DRAWBRIDGE);
    expect(level.tiles[5][5]).toBe(TileKind.EMPTY);
    expect(castle.takeEvents().map(e => e.type)).toEqual(['bridgeUp']);
    // (It rattles first.)
    const level2 = parseLevel({ ...def, drawbridges: [{ ...def.drawbridges[0], offset: 0 }] });
    const castle2 = new CastleStuff(level2);
    run(castle2, slime, level2, BRIDGE_DOWN);
    expect(castle2.takeEvents().map(e => e.type)).toEqual(['bridgeWarn']);
  });

  it('hurts if it swings up into you (on it, or in the gateway), but not coming down', () => {
    const level = parseLevel({ ...def, drawbridges: [{ ...def.drawbridges[0], offset: 0 }] });
    const castle = new CastleStuff(level);
    // Sitting on the bridge when it goes up.
    const onIt = slimeAt(6.5 * TILE, 5 * TILE - END_RADIUS - 1);
    castle.time = BRIDGE_DOWN - 0.05;
    expect(run(castle, onIt, level, 0.4)).toContain('drawbridge');
    // Standing in the gateway (stuck to the wall, in the cells it swings up into).
    const level2 = parseLevel({ ...def, drawbridges: [{ ...def.drawbridges[0], offset: 0 }] });
    const castle2 = new CastleStuff(level2);
    const gate = slimeAt(10 * TILE - END_RADIUS - 1, 3.5 * TILE);
    castle2.time = BRIDGE_DOWN - 0.05;
    expect(run(castle2, gate, level2, BRIDGE_RAISE + 0.1)).toContain('drawbridge');
    // Coming down never hurts.
    const level3 = parseLevel({ ...def, drawbridges: [{ ...def.drawbridges[0], offset: 0 }] });
    const castle3 = new CastleStuff(level3);
    const near = slimeAt(1.5 * TILE, 5 * TILE - END_RADIUS - 1);
    castle3.time = BRIDGE_DOWN + BRIDGE_RAISE + BRIDGE_UP - 0.05;
    expect(run(castle3, near, level3, BRIDGE_LOWER + 0.2)).toEqual([]);
    // (The plank, swung part of the way.)
    const [b] = castleDrawbridges(def);
    expect(inDrawbridge(b, 0, { x: 7 * TILE, y: 5.5 * TILE })).toBe(true);
    expect(inDrawbridge(b, 1, { x: 9.5 * TILE, y: 1.5 * TILE })).toBe(true);
    expect(inDrawbridge(b, 1, { x: 7 * TILE, y: 5.5 * TILE })).toBe(false);
  });

  it('with a lever starts up, and comes down (or goes back up) when you pull the lever', () => {
    const leverDef = { ...def, drawbridges: [{ ...def.drawbridges[0], lever: [10, 4] }] };
    const level = parseLevel(leverDef);
    const [b] = castleDrawbridges(leverDef);
    for (const c of b.raised) {
      expect(level.tiles[c.row][c.col]).toBe(TileKind.DRAWBRIDGE);
    }
    expect(level.tiles[5][5]).toBe(TileKind.EMPTY);
    const castle = new CastleStuff(level);
    const away = slimeAt(1.5 * TILE, 5 * TILE - END_RADIUS - 1);
    run(castle, away, level, 1);
    expect(castle.bridges[0].upness).toBe(1);
    // Pull it: down it comes.
    const puller = slimeAt(10.5 * TILE, 5 * TILE - END_RADIUS - 1);
    run(castle, puller, level, BRIDGE_LOWER + 0.1);
    expect(castle.bridges[0].upness).toBe(0);
    expect(level.tiles[5][5]).toBe(TileKind.DRAWBRIDGE);
    expect(castle.takeEvents().map(e => e.type)).toContain('lever');
    // Still touching it: nothing more happens until you let go.
    run(castle, puller, level, 1);
    expect(castle.bridges[0].upness).toBe(0);
    run(castle, away, level, 0.1);
    run(castle, puller, level, LEVER_WARN / 2);
    expect(castle.bridges[0].warn).toBe(true);
    expect(castle.bridges[0].upness).toBe(0);
    run(castle, puller, level, LEVER_WARN / 2 + BRIDGE_RAISE + 0.1);
    expect(castle.bridges[0].upness).toBe(1);
  });

  it('is down for the level checker on a timer, and with a lever once you can touch it', () => {
    const across = {
      id: 'a',
      map: [
        '................',
        '................',
        '................',
        '................',
        '..............E.',
        '.S..............',
        '####......######',
        '####WWWWWW######',
        '################',
      ],
    };
    const timer = { ...across, drawbridges: [{ at: [9, 6], length: 6, dir: 'left' }] };
    expect(solveLevel(parseMap(across)).exit).toBe(false);
    expect(solveLevel(parseMap(timer)).exit).toBe(true);
    const lever = {
      ...across,
      drawbridges: [{ at: [9, 6], length: 6, dir: 'left', lever: [2, 5] }],
    };
    const result = solveLevel(parseMap(lever));
    expect(result.exit).toBe(true);
    expect(result.drawbridges).toEqual([true]);
    // A lever you can't get to leaves it up.
    const farLever = { ...lever, drawbridges: [{ ...lever.drawbridges[0], lever: [13, 4] }] };
    const stuck = solveLevel(parseMap(farLever));
    expect(stuck.exit).toBe(false);
    expect(stuck.drawbridges).toEqual([false]);
  });
});

describe('portcullis gates', () => {
  const def = {
    id: 't',
    map: [
      '############',
      '############',
      '#....#.....#',
      '#..........#',
      '#.S........#',
      '############',
    ],
    portcullises: [{ at: [5, 3], offset: 0 }],
  };

  it('stays up, rattles, slams down, stays down and cranks back up', () => {
    const [gate] = castlePortcullises(def);
    expect(gate).toMatchObject({ col: 5, row: 3, height: 2, top: 3 * TILE, bottom: 5 * TILE });
    expect(portcullisState(gate, 0)).toEqual({ state: 'open', shut: 0 });
    expect(portcullisState(gate, GATE_UP - GATE_WARN / 2).state).toBe('warn');
    const slam = portcullisState(gate, GATE_UP + GATE_SLAM / 2);
    expect(slam.state).toBe('slam');
    expect(slam.shut).toBeCloseTo(0.5);
    expect(portcullisState(gate, GATE_UP + GATE_SLAM + 0.1)).toEqual({ state: 'down', shut: 1 });
    const rise = portcullisState(gate, GATE_UP + GATE_SLAM + GATE_DOWN + GATE_RISE / 2);
    expect(rise.state).toBe('rise');
    expect(rise.shut).toBeCloseTo(0.5);
    expect(underGate(gate, 1, { x: 5.5 * TILE, y: 4.5 * TILE })).toBe(true);
    expect(underGate(gate, 0.4, { x: 5.5 * TILE, y: 4.5 * TILE })).toBe(false);
  });

  it("is a solid wall you can't stick to while it's down", () => {
    const level = parseLevel(def);
    const castle = new CastleStuff(level);
    const away = slimeAt(1.5 * TILE, 4.5 * TILE);
    expect(level.tiles[4][5]).toBe(TileKind.EMPTY);
    castle.time = GATE_UP + GATE_SLAM;
    run(castle, away, level, 0.2);
    expect(level.tiles[3][5]).toBe(TileKind.PORTCULLIS);
    expect(level.tiles[4][5]).toBe(TileKind.PORTCULLIS);
    expect(isSolidKind(TileKind.PORTCULLIS)).toBe(true);
    expect(isStickyKind(TileKind.PORTCULLIS)).toBe(false);
    run(castle, away, level, GATE_DOWN + GATE_RISE);
    expect(level.tiles[4][5]).toBe(TileKind.EMPTY);
  });

  it('hurts if it slams down on you, and knocks you out from under it', () => {
    const level = parseLevel(def);
    const castle = new CastleStuff(level);
    const under = slimeAt(5.5 * TILE, 5 * TILE - END_RADIUS - 1);
    castle.time = GATE_UP - 0.05;
    let hurt = null;
    for (let k = 0; k < 20 && !hurt; k++) {
      hurt = run(castle, under, level, 1 / 60)[0] || null;
    }
    expect(hurt).toBe('portcullis');
    expect(under.isFalling).toBe(true);
    run(castle, under, level, 1);
    expect(Math.abs(under.center.x - 5.5 * TILE)).toBeGreaterThan(TILE / 2);
    // Never while it's just sitting up there.
    const level2 = parseLevel(def);
    const castle2 = new CastleStuff(level2);
    const passing = slimeAt(5.5 * TILE, 5 * TILE - END_RADIUS - 1);
    expect(run(castle2, passing, level2, GATE_UP - 0.1)).toEqual([]);
  });
});

describe('swinging axes and maces', () => {
  const def = {
    id: 't',
    map: ['##########', '#........#', '#........#', '#........#', '#.S......#', '##########'],
    axes: [
      { at: [5, 1], length: 3.5, offset: 0 },
      { at: [2, 1], kind: 'mace' },
    ],
  };

  it('swing back and forth from the ceiling', () => {
    const [axe, mace] = castleAxes(def);
    expect(axe).toMatchObject({ kind: 'axe', x: 5.5 * TILE, y: TILE, length: 3.5 * TILE });
    expect(mace.kind).toBe('mace');
    expect(axeAngle(axe, 0)).toBeCloseTo(0);
    expect(axeAngle(axe, axe.period / 4)).toBeCloseTo(axe.swing);
    expect(axeAngle(axe, (axe.period * 3) / 4)).toBeCloseTo(-axe.swing);
    expect(axeHead(axe, 0)).toEqual({ x: axe.x, y: axe.y + 3.5 * TILE });
  });

  it('hurt when the blade swings through you', () => {
    const level = parseLevel(def);
    const castle = new CastleStuff(level);
    const under = slimeAt(5.5 * TILE, 5 * TILE - END_RADIUS - 1);
    // Straight down at time 0: right on you.
    expect(castle.update(1 / 60, under, 0)).toBe('axe');
    // Swung all the way out, it's well away.
    const [axe] = castle.axes;
    expect(castle.update(1 / 60, under, axe.period / 4)).toBe(null);
    const cells = axeCells(axe);
    expect(cells.some(c => c.col === 5 && c.row === 4)).toBe(true);
    const head = axeHead(axe, axe.swing);
    expect(Math.hypot(head.x - under.ends[0].x, head.y - under.ends[0].y)).toBeGreaterThan(
      AXE_RADIUS + END_RADIUS
    );
  });
});

describe('moving bodies', () => {
  const def = {
    id: 't',
    map: ['##########', '#........#', '#........#', '#.S......#', '##########'],
  };

  it('are solid (and sticky, if their kind is) to the pixel, without tiles', () => {
    const level = parseLevel(def);
    const p = { x: 5 * TILE, y: 2 * TILE };
    expect(circleHitsSolid(level, p, END_RADIUS)).toBe(false);
    level.bodies = [
      { left: p.x - 30, right: p.x + 30, top: p.y - 10, bottom: p.y + 10, kind: TileKind.DRAGON },
    ];
    expect(circleHitsSolid(level, p, END_RADIUS)).toBe(true);
    expect(circleHitsSolid(level, { x: p.x, y: p.y - 10 - END_RADIUS - 1 }, END_RADIUS)).toBe(
      false
    );
    expect(isTouchingSticky(level, { x: p.x, y: p.y - 10 - END_RADIUS - 1 }, END_RADIUS)).toBe(
      true
    );
    expect(
      solidLengthBetween(level, { x: p.x - 60, y: p.y }, { x: p.x + 60, y: p.y })
    ).toBeGreaterThan(50);
    level.bodies[0].kind = TileKind.ICE;
    expect(isTouchingSticky(level, { x: p.x, y: p.y - 10 - END_RADIUS - 1 }, END_RADIUS)).toBe(
      false
    );
    level.bodies = [];
    expect(circleHitsSolid(level, p, END_RADIUS)).toBe(false);
  });
});
