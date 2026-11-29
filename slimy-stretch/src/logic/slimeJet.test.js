import { describe, expect, it } from 'vitest';
import { parseLevel, TileKind } from './level.js';
import { Slime } from './slime.js';
import { END_RADIUS, MAX_STRETCH, TILE } from './constants.js';
import { JET_COOLDOWN, JET_RISE, JET_SIDE, JET_SINK, JET_TIME, SlimeJet } from './slimeJet.js';
import { GIANT_RADIUS, MAX_BLOBS, SlimeShots } from './slimeShot.js';
import { FactoryStuff } from './factory.js';
import { SkyStuff } from './sky.js';
import { ComputerStuff } from './computer.js';

const ROOM = {
  id: 't',
  type: 'boss',
  map: [
    'IIIIIIIIIIIIIIII',
    '#..............#',
    '#..............#',
    '#..............#',
    '#..............#',
    '#..............#',
    '#..............#',
    '#S.............#',
    '################',
  ],
};

/** A slime resting on the floor in column `col`. */
function onFloor(col) {
  const slime = new Slime({ x: (col + 0.5) * TILE, y: 8 * TILE - END_RADIUS - 1 });
  slime.falling = null;
  return slime;
}

/** Fly for a while (the slime moves with the jet, like in the game). */
function fly(jet, slime, level, seconds) {
  let ended = false;
  for (let k = 0; k < Math.round(seconds * 60); k++) {
    jet.tick(1 / 60);
    ended = jet.update(1 / 60, level, slime) || ended;
    slime.update(1 / 60, level);
  }
  return ended;
}

describe('Slime Jet', () => {
  it('starts when ready, and the slime becomes a little ball at the jet', () => {
    const level = parseLevel(ROOM);
    const jet = new SlimeJet();
    const slime = onFloor(5);
    expect(jet.ready).toBe(true);
    expect(jet.start(level, slime)).toBe(true);
    expect(jet.active).toBe(true);
    expect(jet.timeLeft).toBe(JET_TIME);
    expect(slime.ends[0]).toMatchObject({ x: jet.x, y: jet.y });
    expect(slime.ends[1]).toMatchObject({ x: jet.x, y: jet.y });
    expect(jet.takeEvents()).toEqual(['start']);
    // Not again while it's on.
    expect(jet.start(level, slime)).toBe(false);
  });

  it("can't start while something holds you", () => {
    const level = parseLevel(ROOM);
    const slime = onFloor(5);
    slime.holdAt(200, 200);
    expect(new SlimeJet().start(level, slime)).toBe(false);
    const glued = onFloor(5);
    glued.glued = true;
    expect(new SlimeJet().start(level, glued)).toBe(false);
  });

  it('flies up while you hold ⬆, and sinks gently when you let go', () => {
    const level = parseLevel(ROOM);
    const jet = new SlimeJet();
    const slime = onFloor(5);
    jet.start(level, slime);
    const y0 = jet.y;
    jet.input.up = true;
    fly(jet, slime, level, 0.6);
    expect(jet.y).toBeLessThan(y0 - 2 * TILE);
    expect(jet.vy).toBeGreaterThanOrEqual(-JET_RISE);
    expect(slime.center.y).toBeCloseTo(jet.y);
    jet.input.up = false;
    fly(jet, slime, level, 1);
    const y1 = jet.y;
    fly(jet, slime, level, 0.5);
    expect(jet.y).toBeGreaterThan(y1);
    expect(jet.vy).toBeLessThanOrEqual(JET_SINK);
    // It bumps into the ceiling rather than going through it.
    jet.input.up = true;
    fly(jet, slime, level, 2);
    expect(jet.y).toBeGreaterThanOrEqual(TILE + END_RADIUS - 1);
  });

  it('steers left and right, and stops at walls', () => {
    const level = parseLevel(ROOM);
    const jet = new SlimeJet();
    const slime = onFloor(5);
    jet.start(level, slime);
    jet.input.up = true;
    fly(jet, slime, level, 0.3);
    jet.input.right = true;
    const x0 = jet.x;
    fly(jet, slime, level, 0.5);
    expect(jet.x).toBeGreaterThan(x0 + TILE);
    expect(Math.abs(jet.vx)).toBeLessThanOrEqual(JET_SIDE);
    fly(jet, slime, level, 3);
    expect(jet.x).toBeLessThanOrEqual(15 * TILE - END_RADIUS + 1);
    jet.input.right = false;
    jet.input.left = true;
    fly(jet, slime, level, 0.5);
    expect(jet.x).toBeLessThan(15 * TILE - END_RADIUS - TILE);
  });

  it('wears off after 10 seconds: gravity comes back, then it rests 20 seconds', () => {
    const level = parseLevel(ROOM);
    const jet = new SlimeJet();
    const slime = onFloor(5);
    jet.start(level, slime);
    jet.input.up = true;
    fly(jet, slime, level, 1);
    jet.input.up = false;
    jet.vy = 0;
    jet.y = 3 * TILE;
    expect(fly(jet, slime, level, JET_TIME - 1 + 0.05)).toBe(true);
    expect(jet.active).toBe(false);
    expect(jet.cooldown).toBeGreaterThan(JET_COOLDOWN - 0.1);
    // In mid-air, the slime falls...
    fly(jet, slime, level, 2);
    expect(slime.isFalling).toBe(false);
    expect(slime.center.y).toBeGreaterThan(7 * TILE);
    // ...and the rest time runs down.
    expect(jet.ready).toBe(false);
    expect(jet.start(level, slime)).toBe(false);
    fly(jet, slime, level, JET_COOLDOWN);
    expect(jet.ready).toBe(true);
  });

  it('leaves you stuck where you are if you end it touching something sticky', () => {
    const level = parseLevel(ROOM);
    const jet = new SlimeJet();
    const slime = onFloor(5);
    jet.start(level, slime);
    jet.end(level, slime);
    expect(slime.isFalling).toBe(false);
    expect(jet.cooldown).toBe(JET_COOLDOWN);
  });

  it('goes along with things that carry you, and flies off when something launches you', () => {
    const level = parseLevel(ROOM);
    const jet = new SlimeJet();
    const slime = onFloor(5);
    jet.start(level, slime);
    slime.holdAt(300, 200);
    fly(jet, slime, level, 0.1);
    expect(jet.x).toBe(300);
    slime.launch(300, 200, 0, -500);
    jet.update(1 / 60, level, slime);
    expect(jet.vy).toBeLessThan(0);
    expect(slime.isFalling).toBe(false);
  });
});

describe('giant slime shots', () => {
  it('are unlimited, never shrink the slime, and leave nothing behind', () => {
    const level = parseLevel(ROOM);
    const shots = new SlimeShots();
    for (let i = 0; i < MAX_BLOBS + 3; i++) {
      shots.fireGiant({ x: 200, y: 300 }, { x: 600, y: 300 });
    }
    expect(shots.blobs).toHaveLength(MAX_BLOBS + 3);
    expect(shots.count).toBe(0);
    expect(shots.reach()).toBe(MAX_STRETCH);
    expect(shots.size()).toBe(1);
    expect(shots.canFire()).toBe(true);
    expect(shots.blobs[0].r).toBe(GIANT_RADIUS);
    const slime = onFloor(1);
    for (let k = 0; k < 120; k++) {
      shots.update(1 / 60, level, slime);
    }
    // They splatted on the wall and vanished.
    expect(shots.blobs).toEqual([]);
    expect(shots.takeEvents()).toContain('giantSplat');
  });

  it('still count for normal blobs: a normal shot can be fired as usual', () => {
    const shots = new SlimeShots();
    shots.fireGiant({ x: 0, y: 0 }, { x: 1, y: 0 });
    expect(shots.fire({ x: 0, y: 0 }, { x: 1, y: 0 })).toBe(true);
    expect(shots.count).toBe(1);
  });

  it('call the hit callback while flying (to flip crabs, delete viruses...)', () => {
    const level = parseLevel(ROOM);
    const shots = new SlimeShots();
    shots.fireGiant({ x: 200, y: 300 }, { x: 600, y: 300 });
    const hits = [];
    shots.update(1 / 60, level, onFloor(1), b => hits.push(b.giant));
    expect(hits).toEqual([true]);
  });

  it('power a slime machine for good', () => {
    const def = {
      id: 't',
      type: 'boss',
      map: ['#########', '#.......#', '#.....N.#', '#S....nn#', '#########'],
      slimeMachines: [{ at: [6, 2], shot: 'left', platform: { from: [6, 3], to: [3, 1] } }],
    };
    const level = parseLevel(def);
    const factory = new FactoryStuff(level);
    const shots = new SlimeShots();
    const slime = onFloor(1);
    shots.fireGiant({ x: 2 * TILE, y: 2.5 * TILE }, { x: 6 * TILE, y: 2.5 * TILE });
    for (let k = 0; k < 60; k++) {
      factory.update(1 / 60, slime, shots.blobs);
      shots.update(1 / 60, level, slime);
    }
    expect(factory.slimeMachines[0].powered).toBe(true);
    expect(factory.slimeMachines[0].blob).toBe(null);
    expect(shots.blobs).toEqual([]);
  });

  it('wake sleeping clouds and delete viruses', () => {
    const level = parseLevel({
      id: 't',
      type: 'boss',
      map: ['#########', '#.......#', '#.....@@#', '#S......#', '#########'],
    });
    const sky = new SkyStuff(level);
    const shots = new SlimeShots();
    const slime = onFloor(1);
    shots.fireGiant({ x: 2 * TILE, y: 2.5 * TILE }, { x: 7 * TILE, y: 2.5 * TILE });
    for (let k = 0; k < 60; k++) {
      sky.update(1 / 60, slime, shots.blobs);
      shots.update(1 / 60, level, slime);
    }
    expect(sky.clouds[0].state).not.toBe('asleep');
    expect(level.tiles[2][6]).toBe(TileKind.EMPTY);

    const computer = new ComputerStuff(
      parseLevel({ id: 'v', type: 'boss', map: ['#####', '#S.e#', '#####'] })
    );
    computer.shootAt({ x: 3.5 * TILE - 30, y: 1.5 * TILE, r: GIANT_RADIUS });
    expect(computer.viruses[0].state).toBe('deleted');
  });
});
