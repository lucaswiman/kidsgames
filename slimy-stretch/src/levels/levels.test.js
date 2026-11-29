import { describe, expect, it } from 'vitest';
import { LEVELS, WORLDS } from './levels.js';
import { parseLevel } from '../logic/level.js';

// (Every level's own checks are in levelChecks.js, run by levels.part*.test.js.)

describe('levels', () => {
  it('every world has 3 to 5 levels', () => {
    for (const world of WORLDS) {
      const count = LEVELS.filter(l => l.world === world.id).length;
      expect(count).toBeGreaterThanOrEqual(3);
      expect(count).toBeLessThanOrEqual(5);
    }
  });

  it('has every level checked by exactly one levels.part*.test.js file', () => {
    // Part file k checks the worlds whose index is k - 1, counting mod 8.
    const files = Object.keys(import.meta.glob('./levels.part*.test.js')).sort();
    expect(files).toEqual([1, 2, 3, 4, 5, 6, 7, 8].map(k => `./levels.part${k}.test.js`));
    for (const def of LEVELS) {
      expect(WORLDS.findIndex(w => w.id === def.world)).toBeGreaterThanOrEqual(0);
    }
  });

  it('level ids are unique', () => {
    expect(new Set(LEVELS.map(l => l.id)).size).toBe(LEVELS.length);
  });

  it('bosses are only in worlds that are multiples of 3, at the end of the world', () => {
    WORLDS.forEach((world, w) => {
      const levels = LEVELS.filter(l => l.world === world.id);
      const bosses = levels.filter(l => l.type === 'boss');
      if ((w + 1) % 3 === 0) {
        expect(bosses.length).toBe(1);
        expect(levels[levels.length - 1].type).toBe('boss');
        expect(parseLevel(bosses[0]).robot).toBeTruthy();
      } else {
        expect(bosses.length).toBe(0);
      }
    });
  });

  it('has just one lone wind-up toy in the kitchen, and nothing else from the forest or toy box', () => {
    const kitchen = LEVELS.filter(l => l.world === 'kitchen');
    const notHere = [
      'woodpeckers',
      'mushrooms',
      'hollowLogs',
      'rollingLogs',
      'leafPiles',
      'squirrels',
      'hives',
      'jacks',
      'towers',
      'balls',
      'trains',
    ];
    for (const def of kitchen) {
      for (const field of notHere) {
        expect(def[field]).toBeUndefined();
      }
      expect(def.chaser?.kind).not.toBe('bear');
      expect(def.map.join('')).not.toMatch(/[7`]/);
    }
    const windups = kitchen.map(def => parseLevel(def).windups.length);
    expect(windups.reduce((a, b) => a + b, 0)).toBe(1);
  });

  it('has only castle things in the castle (and crumbling stones, spikes, boxes and dumbwaiters)', () => {
    const castle = LEVELS.filter(l => l.world === 'castle');
    const allowed = new Set([
      ...['id', 'world', 'name', 'type', 'hint', 'map', 'boss', 'arena', 'boxItems'],
      ...['drawbridges', 'catapults', 'portcullises', 'axes', 'dumbwaiters'],
    ]);
    for (const def of castle) {
      for (const field of Object.keys(def)) {
        expect(allowed.has(field)).toBe(true);
      }
      // Walls, marble, moats, spikes, crumbling stones, boxes and platforms;
      // nothing else old in the map.
      expect(def.map.join('')).toMatch(/^[#IW^SECTPRXM.-]*$/);
    }
    // Every regular castle level has at least 2 tokens to find.
    for (const def of castle.filter(l => l.type !== 'boss')) {
      expect(parseLevel(def).tokens.length).toBeGreaterThanOrEqual(2);
    }
  });
});
