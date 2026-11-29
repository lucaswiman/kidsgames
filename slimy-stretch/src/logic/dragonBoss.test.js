import { describe, expect, it } from 'vitest';
import { parseLevel, TileKind } from './level.js';
import { Slime } from './slime.js';
import { END_RADIUS, TILE } from './constants.js';
import { isTouchingSticky } from './collision.js';
import {
  DragonBoss,
  FIRE_BREATH,
  FIRE_INHALE,
  pushOutOf,
  ROAR_TIME,
  SWOOP_TIME,
  TORSO_HALF_H,
  TORSO_HALF_W,
} from './dragonBoss.js';

const ROOM = {
  id: 't',
  type: 'boss',
  boss: 'dragon',
  arena: { from: [1, 1], to: [22, 9] },
  map: [
    'IIIIIIIIIIIIIIIIIIIIIIII',
    'I......................I',
    'I......................I',
    'I......................I',
    'I..........R...........I',
    'I......................I',
    'I......................I',
    'I......................I',
    'I......................I',
    'I.S....................I',
    '########################',
  ],
};

function slimeAt(x, y) {
  const slime = new Slime({ x, y });
  slime.falling = null;
  return slime;
}

/** A slime sitting on the arena floor at x. */
function onFloor(x) {
  return slimeAt(x, 10 * TILE - END_RADIUS - 1);
}

/** Run the slime and the dragon together; returns the hurts. */
function run(dragon, slime, level, seconds) {
  const hurts = [];
  for (let k = 0; k < Math.round(seconds * 60); k++) {
    slime.update(1 / 60, level);
    const hurt = dragon.update(1 / 60, slime);
    if (hurt) {
      hurts.push(hurt);
    }
  }
  return hurts;
}

/** A dragon that's awake and flying, at x, with nothing about to happen. */
function flying(x = 12 * TILE) {
  const level = parseLevel(ROOM);
  const dragon = new DragonBoss(level);
  dragon.state = 'fly';
  dragon.x = x;
  dragon.fireRest = 99;
  dragon.swoopRest = 99;
  dragon.placeBody();
  return { level, dragon };
}

/** A slime stuck to the dragon's back, with one end being dragged to `to`. */
function dragging(dragon, level, to) {
  const slime = slimeAt(dragon.x - TORSO_HALF_W - END_RADIUS - 1, dragon.y + TORSO_HALF_H - 4);
  slime.ends[1].x = to.x;
  slime.ends[1].y = to.y;
  slime.ends[1].state = 'held';
  slime.heldIndex = 1;
  return slime;
}

describe('the Dragon', () => {
  it('has a solid, sticky body (for the collision code) and naps until you come in', () => {
    const level = parseLevel(ROOM);
    const dragon = new DragonBoss(level);
    expect(level.bodies).toBe(dragon.bodies);
    expect(level.bodies).toHaveLength(1);
    expect(level.bodies[0]).toMatchObject({ kind: TileKind.DRAGON, left: dragon.x - TORSO_HALF_W });
    const onTop = { x: dragon.x, y: dragon.y - TORSO_HALF_H - END_RADIUS - 1 };
    expect(isTouchingSticky(level, onTop, END_RADIUS)).toBe(true);
    const outside = slimeAt(-100, 100);
    run(dragon, outside, level, 1);
    expect(dragon.state).toBe('perch');
    const inside = onFloor(3 * TILE);
    run(dragon, inside, level, 0.1);
    expect(dragon.state).toBe('intro');
    expect(dragon.takeEvents()).toEqual(['wake']);
    run(dragon, inside, level, 2);
    expect(dragon.state).toBe('fly');
  });

  it('flies back and forth, keeping clear of the walls', () => {
    const { level, dragon } = flying();
    const slime = slimeAt(-100, 100);
    let min = Infinity;
    let max = -Infinity;
    for (let k = 0; k < 60 * 30; k++) {
      dragon.update(1 / 60, slime);
      min = Math.min(min, dragon.x);
      max = Math.max(max, dragon.x);
    }
    expect(min).toBeCloseTo(dragon.minX, 0);
    expect(max).toBeCloseTo(dragon.maxX, 0);
    expect(dragon.minX - TORSO_HALF_W).toBeGreaterThan(dragon.arena.left + TILE);
    expect(level.bodies[0].left).toBeCloseTo(dragon.x - TORSO_HALF_W);
  });

  it('catches a slime flung up into him (it sticks), and carries it as he flies', () => {
    const { level, dragon } = flying(12 * TILE);
    dragon.state = 'perch'; // (hold still)
    const slime = new Slime({ x: 0, y: 0 });
    slime.launch(12 * TILE + 40, 9 * TILE, 0, -1000, 5);
    run(dragon, slime, level, 1);
    expect(slime.isFalling).toBe(false);
    expect(dragon.ridden(slime)).toBe(true);
    dragon.state = 'fly';
    const before = { x: slime.ends[0].x, y: slime.ends[0].y };
    const was = dragon.x;
    run(dragon, slime, level, 0.5);
    expect(dragon.ridden(slime)).toBe(true);
    expect(slime.ends[0].x - before.x).toBeCloseTo(dragon.x - was, 0);
  });

  it('breathes fire down on you (after a deep breath), but not while you ride him', () => {
    const { level, dragon } = flying(12 * TILE);
    dragon.dir = 1;
    dragon.fireRest = 0;
    const under = onFloor(dragon.mouth.x + 4);
    run(dragon, under, level, 1 / 60);
    expect(dragon.state).toBe('inhale');
    expect(dragon.takeEvents()).toEqual(['inhale']);
    // (He hovers while he breathes in, so you can get away.)
    expect(run(dragon, under, level, FIRE_INHALE - 0.1)).toEqual([]);
    const hurts = run(dragon, under, level, FIRE_BREATH + 0.2);
    expect(hurts).toContain('fire');
    expect(dragon.state).toBe('fly');
    // Riding on his back: no fire.
    const ride = flying(12 * TILE);
    ride.dragon.fireRest = 0;
    const rider = slimeAt(ride.dragon.x, ride.dragon.y - TORSO_HALF_H - END_RADIUS - 1);
    run(ride.dragon, rider, ride.level, 1);
    expect(ride.dragon.state).toBe('fly');
  });

  it('gets whacked on the belly, shakes you off and starts his next phase', () => {
    const { level, dragon } = flying();
    const slime = dragging(dragon, level, {
      x: dragon.x + 10,
      y: dragon.y + TORSO_HALF_H + END_RADIUS + 1,
    });
    dragon.update(1 / 60, slime);
    expect(dragon.hp).toBe(2);
    expect(dragon.state).toBe('shake');
    expect(dragon.takeEvents()).toContain('hit');
    expect(slime.isFalling).toBe(true);
    // Too wriggly to stick to while he shakes.
    expect(level.bodies[0].kind).toBe(TileKind.ICE);
    run(dragon, slime, level, 3);
    expect(dragon.state).toBe('fly');
    expect(dragon.phase).toBe(2);
    expect(level.bodies[0].kind).toBe(TileKind.DRAGON);
    // Just touching it with an end that's stuck there doesn't count.
    const again = flying();
    const stuck = slimeAt(again.dragon.x, again.dragon.y + TORSO_HALF_H + END_RADIUS + 1);
    again.dragon.update(1 / 60, stuck);
    expect(again.dragon.hp).toBe(3);
  });

  it('roars, then swoops down to eat you (from phase 2)', () => {
    const { level, dragon } = flying(6 * TILE);
    dragon.hp = 2;
    dragon.swoopRest = 0;
    const slime = onFloor(14 * TILE);
    run(dragon, slime, level, 1 / 60);
    expect(dragon.state).toBe('roar');
    expect(dragon.swoop.target.x).toBeCloseTo(slime.center.x);
    expect(dragon.takeEvents()).toEqual(['roar']);
    // (He waits while he roars, so you can get away.)
    expect(run(dragon, slime, level, ROAR_TIME - 0.05)).toEqual([]);
    run(dragon, slime, level, 0.1);
    // (Too fast to grab onto while he swoops.)
    expect(dragon.state).toBe('swoop');
    expect(level.bodies[0].kind).toBe(TileKind.ICE);
    const hurts = run(dragon, slime, level, SWOOP_TIME + 0.1);
    expect(hurts).toEqual(['eat']);
    expect(dragon.state).toBe('fly');
    expect(dragon.y).toBe(dragon.flyY);
    // Moving out of the way in time: he misses.
    const miss = flying(6 * TILE);
    miss.dragon.hp = 2;
    miss.dragon.swoopRest = 0;
    const dodger = onFloor(14 * TILE);
    run(miss.dragon, dodger, miss.level, 1 / 60);
    dodger.spawn({ x: 2 * TILE, y: 9.5 * TILE });
    expect(run(miss.dragon, dodger, miss.level, ROAR_TIME + SWOOP_TIME)).toEqual([]);
  });

  it('wears a chest plate in phase 3: eat it with your tongue, then whack his belly', () => {
    const { level, dragon } = flying();
    dragon.hp = 2;
    const belly = () => ({ x: dragon.x + 10, y: dragon.y + TORSO_HALF_H + END_RADIUS + 1 });
    dragon.update(1 / 60, dragging(dragon, level, belly()));
    expect(dragon.hp).toBe(1);
    expect(dragon.plate).toBe(true);
    run(dragon, slimeAt(-100, 100), level, 3);
    expect(level.bodies.map(b => b.kind)).toEqual([TileKind.DRAGON, TileKind.ICE]);
    // The plate isn't sticky, and you can't whack the belly through it.
    const plate = dragon.plateBody;
    const under = { x: dragon.x, y: plate.bottom + END_RADIUS + 1 };
    expect(isTouchingSticky(level, under, END_RADIUS)).toBe(false);
    dragon.update(1 / 60, dragging(dragon, level, under));
    expect(dragon.hp).toBe(1);
    // GULP!
    expect(dragon.eatPlate({ x: dragon.x + 200, y: plate.bottom + 5 }, 8)).toBe(false);
    expect(dragon.eatPlate({ x: dragon.x, y: plate.bottom + 10 }, 8)).toBe(true);
    expect(dragon.plate).toBe(false);
    expect(dragon.takeEvents()).toContain('plateEaten');
    // WHACK! He's beaten: down he crashes, and drops the last crown jewel.
    dragon.update(1 / 60, dragging(dragon, level, belly()));
    expect(dragon.hp).toBe(0);
    expect(dragon.defeated).toBe(true);
    expect(dragon.state).toBe('fall');
    expect(level.bodies).toHaveLength(0);
    expect(dragon.prize.y).toBe(dragon.floorY - TILE / 2);
    expect(dragon.inArena(dragon.prize)).toBe(true);
    run(dragon, slimeAt(-100, 100), level, 2);
    expect(dragon.state).toBe('defeated');
    expect(dragon.takeEvents()).toContain('crash');
  });

  it('keeps his damage when you lose a life (and puts his plate back on)', () => {
    const { dragon } = flying(7 * TILE);
    dragon.hp = 1;
    dragon.plate = false;
    dragon.state = 'breathe';
    dragon.resetAfterSlimeDeath();
    expect(dragon.hp).toBe(1);
    expect(dragon.plate).toBe(true);
    expect(dragon.state).toBe('fly');
    expect(dragon.x).toBe(dragon.homeX);
    expect(dragon.fireRest).toBeGreaterThan(1);
  });

  it('pushes anything inside him back out to his surface', () => {
    const box = { left: 0, right: 100, top: 0, bottom: 50 };
    expect(pushOutOf(box, { x: 50, y: -20 }, 14)).toBe(null);
    expect(pushOutOf(box, { x: 50, y: -10 }, 14)).toEqual({ x: 50, y: -14.5 });
    expect(pushOutOf(box, { x: 95, y: 25 }, 14)).toEqual({ x: 114.5, y: 25 });
    const { level, dragon } = flying();
    dragon.state = 'perch';
    const inside = slimeAt(dragon.x - 5, dragon.y + TORSO_HALF_H - 6);
    dragon.update(1 / 60, inside);
    expect(dragon.bodyDist(inside.ends[0])).toBeGreaterThanOrEqual(END_RADIUS - 1);
    expect(level.bodies).toHaveLength(1);
  });
});
