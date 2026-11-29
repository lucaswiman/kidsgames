// Remembers which levels are unlocked and the best score on each one.
// Storage can be missing (private browsing), so every access is guarded.

const KEY = 'slimy-stretch-progress-v1';

export function emptyProgress() {
  return { unlocked: 1, best: {}, muted: false };
}

export function loadProgress(storage = globalThis.localStorage) {
  try {
    const raw = storage && storage.getItem(KEY);
    if (!raw) {
      return emptyProgress();
    }
    return { ...emptyProgress(), ...JSON.parse(raw) };
  } catch {
    return emptyProgress();
  }
}

export function saveProgress(progress, storage = globalThis.localStorage) {
  try {
    if (storage) {
      storage.setItem(KEY, JSON.stringify(progress));
    }
  } catch {
    // Nothing we can do; the game still works, it just won't remember.
  }
}

/** Score for finishing a level. Tokens are the main way to score more. */
export function scoreLevel({ tokens, seconds, deaths }) {
  const timeBonus = Math.max(0, 600 - Math.floor(seconds) * 5);
  return Math.max(100, 1000 + tokens * 250 + timeBonus - deaths * 50);
}

/** Record a finished level. Returns true if it was a new best score. */
export function recordFinish(progress, levelIndex, levelId, result) {
  progress.unlocked = Math.max(progress.unlocked, levelIndex + 2);
  const prev = progress.best[levelId];
  if (!prev || result.score > prev.score) {
    progress.best[levelId] = { score: result.score, tokens: result.tokens };
    return true;
  }
  return false;
}

/** The tongue is the reward for beating the robot boss. */
export function hasTongue(progress) {
  return !!progress.tongue || !!progress.best['3-4'];
}

/** Glow and slime shot are the reward for beating the crystal robot. */
export function hasCaveRewards(progress) {
  return !!progress.caveRewards || !!progress.best['6-4'];
}

/** Split is the reward for beating the factory's big machine. */
export function hasSplit(progress) {
  return !!progress.split || !!progress.best['9-4'];
}

/** Super Stretch is the reward for beating King Claw. */
export function hasSuperStretch(progress) {
  return !!progress.superStretch || !!progress.best['12-4'];
}

/** Mega Slime is the reward for beating Boxer Bot. */
export function hasMegaSlime(progress) {
  return !!progress.megaSlime || !!progress.best['15-4'];
}

/** Slime Jet is the reward for beating the Fried Bombird. */
export function hasSlimeJet(progress) {
  return !!progress.slimeJet || !!progress.best['18-4'];
}

/** Slime Armor is the reward for beating the Dragon. */
export function hasSlimeArmor(progress) {
  return !!progress.slimeArmor || !!progress.best['21-4'];
}
