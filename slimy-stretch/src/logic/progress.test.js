import { describe, expect, it } from 'vitest';
import { emptyProgress, loadProgress, recordFinish, saveProgress, scoreLevel } from './progress.js';

function fakeStorage() {
  const data = {};
  return {
    getItem: k => (k in data ? data[k] : null),
    setItem: (k, v) => {
      data[k] = v;
    },
  };
}

describe('progress', () => {
  it('tokens raise the score', () => {
    const base = scoreLevel({ tokens: 0, seconds: 30, deaths: 0 });
    expect(scoreLevel({ tokens: 2, seconds: 30, deaths: 0 })).toBe(base + 500);
  });

  it('unlocks the next level and keeps the best score', () => {
    const p = emptyProgress();
    expect(recordFinish(p, 0, '1-1', { score: 1000, tokens: 1 })).toBe(true);
    expect(p.unlocked).toBe(2);
    expect(recordFinish(p, 0, '1-1', { score: 500, tokens: 0 })).toBe(false);
    expect(p.best['1-1'].score).toBe(1000);
  });

  it('saves and loads', () => {
    const storage = fakeStorage();
    const p = emptyProgress();
    p.unlocked = 5;
    saveProgress(p, storage);
    expect(loadProgress(storage).unlocked).toBe(5);
  });

  it('still works when storage is broken', () => {
    const broken = {
      getItem: () => {
        throw new Error('nope');
      },
      setItem: () => {
        throw new Error('nope');
      },
    };
    expect(loadProgress(broken)).toEqual(emptyProgress());
    expect(() => saveProgress(emptyProgress(), broken)).not.toThrow();
  });
});

describe('tongue', () => {
  it('is unlocked by beating the robot', async () => {
    const { hasTongue } = await import('./progress.js');
    const p = emptyProgress();
    expect(hasTongue(p)).toBe(false);
    p.best['3-4'] = { score: 1000, tokens: 0 };
    expect(hasTongue(p)).toBe(true);
  });
});

describe('super stretch', () => {
  it('is unlocked by beating King Claw', async () => {
    const { hasSuperStretch } = await import('./progress.js');
    const p = emptyProgress();
    expect(hasSuperStretch(p)).toBe(false);
    p.best['12-4'] = { score: 1000, tokens: 0 };
    expect(hasSuperStretch(p)).toBe(true);
    expect(hasSuperStretch({ ...emptyProgress(), superStretch: true })).toBe(true);
  });
});

describe('mega slime', () => {
  it('is unlocked by beating Boxer Bot', async () => {
    const { hasMegaSlime } = await import('./progress.js');
    const p = emptyProgress();
    expect(hasMegaSlime(p)).toBe(false);
    p.best['15-4'] = { score: 1000, tokens: 0 };
    expect(hasMegaSlime(p)).toBe(true);
    expect(hasMegaSlime({ ...emptyProgress(), megaSlime: true })).toBe(true);
  });
});

describe('slime jet', () => {
  it('is unlocked by beating the Fried Bombird', async () => {
    const { hasSlimeJet } = await import('./progress.js');
    const p = emptyProgress();
    expect(hasSlimeJet(p)).toBe(false);
    p.best['18-4'] = { score: 1000, tokens: 0 };
    expect(hasSlimeJet(p)).toBe(true);
    expect(hasSlimeJet({ ...emptyProgress(), slimeJet: true })).toBe(true);
  });
});

describe('slime armor', () => {
  it('is unlocked by beating the Dragon', async () => {
    const { hasSlimeArmor } = await import('./progress.js');
    const p = emptyProgress();
    expect(hasSlimeArmor(p)).toBe(false);
    p.best['21-4'] = { score: 1000, tokens: 0 };
    expect(hasSlimeArmor(p)).toBe(true);
    expect(hasSlimeArmor({ ...emptyProgress(), slimeArmor: true })).toBe(true);
  });
});
