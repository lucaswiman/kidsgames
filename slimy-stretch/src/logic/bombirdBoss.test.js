import { describe, expect, it } from 'vitest';
import { parseLevel } from './level.js';
import { Slime } from './slime.js';
import { END_RADIUS, TILE } from './constants.js';
import { LEVELS } from '../levels/levels.js';
import {
  BIRD_HEIGHT,
  BLAST_RADIUS,
  BombirdBoss,
  EGG_EVERY,
  EGG_WARN,
  FRIED_TIME,
  PAN_COOL,
  PAN_HOT,
  PAN_WARM,
} from './bombirdBoss.js';

const ARENA = {
  id: 't',
  type: 'boss',
  boss: 'bombird',
  arena: { from: [1, 1], to: [16, 8], drop: [3, 8] },
  map: [
    'IIIIIIIIIIIIIIIIII',
    '#................#',
    '#........R.......#',
    '#................#',
    '#................#',
    '#................#',
    '#....----........#',
    '#................#',
    '#S...............#',
    '##################',
  ],
};

function setup(def = ARENA) {
  const level = parseLevel(def);
  return { level, boss: new BombirdBoss(level) };
}

/** A slime resting on the arena floor in column `col`. */
function slimeOnFloor(col) {
  const slime = new Slime({ x: (col + 0.5) * TILE, y: 9 * TILE - END_RADIUS - 1 });
  slime.falling = null;
  return slime;
}

/** A slime that's nowhere near anything (it still counts as in the arena for waking up). */
function awayFrom() {
  const slime = new Slime({ x: -999, y: -999 });
  slime.falling = null;
  return slime;
}

/** Run the slime and the boss together; returns the hurts. */
function run(boss, slime, level, seconds) {
  const hurts = [];
  for (let k = 0; k < Math.round(seconds * 60); k++) {
    slime.update(1 / 60, level);
    const h = boss.update(1 / 60, slime);
    if (h) {
      hurts.push(h);
    }
  }
  return hurts;
}

/** Wake it up and get it flying (with the slime at `slime`). */
function wake(boss, slime, level) {
  run(boss, slime, level, 1.6);
  expect(boss.state === 'fly' || boss.state === 'windup').toBe(true);
  boss.takeEvents();
}

/** Put a slime's end right into the frying pan. */
function intoPan(boss) {
  const pan = boss.pan;
  const slime = new Slime({ x: boss.x, y: (pan.top + pan.bottom) / 2 });
  slime.falling = null;
  return slime;
}

/** Hit it once (getting into the pan) and let it crash, get squashed and fly back up. */
function hitOnce(boss, level) {
  const slime = intoPan(boss);
  boss.update(1 / 60, slime);
  expect(boss.state).toBe('tumble');
  run(boss, slime, level, 1);
  return slime;
}

describe('the Fried Bombird', () => {
  it('naps until you come into its arena, then flies along the top of it', () => {
    const { level, boss } = setup();
    expect(boss.state).toBe('perch');
    run(boss, awayFrom(), level, 1);
    expect(boss.state).toBe('perch');
    wake(boss, slimeOnFloor(2), level);
    const x = boss.x;
    run(boss, awayFrom(), level, 0.5);
    expect(boss.x).not.toBe(x);
    expect(boss.y).toBe(boss.flyY);
    // It turns around at the sides of the arena.
    run(boss, awayFrom(), level, 20);
    expect(boss.x).toBeGreaterThanOrEqual(boss.minX);
    expect(boss.x).toBeLessThanOrEqual(boss.maxX);
  });

  it('squawks (with a shadow showing where) before dropping an explosive egg', () => {
    const { level, boss } = setup();
    const slime = slimeOnFloor(9);
    wake(boss, slime, level);
    boss.x = slime.center.x;
    boss.eggRest = 0;
    boss.update(1 / 60, slime);
    expect(boss.state).toBe('windup');
    expect(boss.takeEvents()).toContain('squawk');
    expect(boss.aimSpot).toEqual({ x: boss.x, y: 9 * TILE });
    run(boss, slime, level, EGG_WARN);
    expect(boss.eggs).toHaveLength(1);
    expect(boss.eggRest).toBe(EGG_EVERY[1]);
  });

  it('blows up an egg where it lands; the blast hurts close by', () => {
    const { level, boss } = setup();
    const slime = slimeOnFloor(9);
    wake(boss, slime, level);
    boss.state = 'fly';
    boss.eggRest = 99;
    boss.eggs.push({ x: slime.center.x + BLAST_RADIUS * 0.6, y: 3 * TILE, vy: 0 });
    expect(run(boss, slime, level, 1.5)).toContain('egg');
    expect(boss.takeEvents()).toContain('boom');
    // Far enough away, it's fine.
    const safe = slimeOnFloor(2);
    boss.eggs.push({ x: 12 * TILE, y: 3 * TILE, vy: 0 });
    expect(run(boss, safe, level, 1.5)).toEqual([]);
  });

  it('crashes and gets squashed under its own frying pan when you get into the pan', () => {
    const { level, boss } = setup();
    wake(boss, slimeOnFloor(2), level);
    const slime = intoPan(boss);
    boss.update(1 / 60, slime);
    expect(boss.state).toBe('tumble');
    // You ride down in the pan...
    expect(slime.frozen).toBe(true);
    run(boss, slime, level, 1);
    expect(boss.hp).toBe(2);
    expect(boss.takeEvents()).toEqual(expect.arrayContaining(['hit', 'crush']));
    // ...and get dropped back on the arena floor.
    expect(slime.frozen).toBe(false);
    run(boss, slime, level, 1);
    expect(Math.abs(slime.center.x - boss.drop.x)).toBeLessThan(2);
    expect(slime.center.y).toBeGreaterThan(8 * TILE);
    // Then it wriggles out and flies back up for phase 2, in its helmet.
    run(boss, awayFrom(), level, 3);
    expect(boss.state).toBe('fly');
    expect(boss.y).toBe(boss.flyY);
    expect(boss.phase).toBe(2);
    expect(boss.helmet).toBe(true);
    expect(boss.armor).toBe(false);
  });

  it('heats up its pan in phase 2 (with a warning first), and the hot pan hurts', () => {
    const { level, boss } = setup();
    wake(boss, slimeOnFloor(2), level);
    expect(boss.panState).toBe('cool');
    hitOnce(boss, level);
    run(boss, awayFrom(), level, 3);
    expect(boss.panState).toBe('cool');
    run(boss, awayFrom(), level, PAN_COOL + 0.1);
    expect(boss.panState).toBe('warm');
    run(boss, awayFrom(), level, PAN_WARM);
    expect(boss.panState).toBe('hot');
    expect(boss.takeEvents()).toEqual(expect.arrayContaining(['panWarm', 'panHot']));
    expect(boss.update(1 / 60, intoPan(boss))).toBe('pan');
    expect(boss.state).toBe('fly');
    expect(boss.hp).toBe(2);
    // It cools down again for longer than it was hot.
    run(boss, awayFrom(), level, PAN_HOT);
    expect(boss.panState).toBe('cool');
    expect(PAN_COOL).toBeGreaterThan(PAN_HOT);
  });

  it('drops fried eggs in phase 3 that sit and hurt for 15 seconds', () => {
    const { level, boss } = setup();
    wake(boss, slimeOnFloor(2), level);
    hitOnce(boss, level);
    run(boss, awayFrom(), level, 3);
    hitOnce(boss, level);
    run(boss, awayFrom(), level, 3);
    expect(boss.phase).toBe(3);
    expect(boss.armor).toBe(true);
    boss.panTime = 0;
    boss.x = 12.5 * TILE; // (not over the shelf)
    boss.dropEgg();
    boss.dropEgg();
    expect(boss.eggs.map(e => !!e.fried)).toEqual([false, true]);
    run(boss, awayFrom(), level, 1.5);
    expect(boss.fried).toHaveLength(1);
    const f = boss.fried[0];
    expect(f.y).toBe(9 * TILE);
    const onIt = new Slime({ x: f.x, y: f.y - END_RADIUS - 1 });
    onIt.falling = null;
    boss.eggRest = 99;
    expect(boss.update(1 / 60, onIt)).toBe('fried');
    run(boss, awayFrom(), level, FRIED_TIME);
    expect(boss.fried).toHaveLength(0);
  });

  it('is beaten by the third hit, and lays the last golden egg', () => {
    const { level, boss } = setup();
    wake(boss, slimeOnFloor(2), level);
    for (let i = 0; i < 2; i++) {
      hitOnce(boss, level);
      run(boss, awayFrom(), level, 3);
      boss.panTime = 0;
    }
    hitOnce(boss, level);
    expect(boss.defeated).toBe(true);
    expect(boss.state).toBe('defeated');
    expect(boss.takeEvents()).toContain('defeated');
    expect(boss.prize).toEqual({ x: boss.x, y: boss.floorY - TILE / 2 });
    expect(boss.y).toBe(boss.floorY - BIRD_HEIGHT / 2);
  });

  it('keeps its damage when you lose a life, but clears away the eggs', () => {
    const { level, boss } = setup();
    wake(boss, slimeOnFloor(2), level);
    hitOnce(boss, level);
    run(boss, awayFrom(), level, 3);
    boss.eggs.push({ x: 100, y: 100, vy: 0 });
    boss.fried.push({ x: 100, y: 9 * TILE, age: 0 });
    boss.x = boss.minX;
    boss.resetAfterSlimeDeath();
    expect(boss.hp).toBe(2);
    expect(boss.eggs).toEqual([]);
    expect(boss.fried).toEqual([]);
    expect(boss.x).toBe(boss.homeX);
    expect(boss.eggRest).toBeGreaterThan(2);
  });

  it('lets a giant slime shot pop a falling egg', () => {
    const { boss } = setup();
    boss.eggs.push({ x: 200, y: 200, vy: 100 });
    expect(boss.shootEggs({ x: 210, y: 205, r: 18 })).toBe(true);
    expect(boss.eggs).toEqual([]);
    expect(boss.shootEggs({ x: 210, y: 205, r: 18 })).toBe(false);
  });
});

describe('Sunny Side Up (18-4)', () => {
  const def = LEVELS.find(l => l.id === '18-4');

  it('has golden eggs to collect before the arena, and an exit door', () => {
    const level = parseLevel(def);
    expect(level.cores.length).toBeGreaterThan(0);
    expect(level.exit).toBeTruthy();
    const boss = new BombirdBoss(level);
    // The eggs are all outside the arena: the last one comes from the boss.
    expect(level.cores.every(c => !boss.inArena(c))).toBe(true);
    expect(boss.inArena(level.robot)).toBe(true);
    expect(boss.inArena(level.exit)).toBe(true);
  });
});
