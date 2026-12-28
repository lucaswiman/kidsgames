/** A robot player for the tests. It isn't part of the game. */
const {
  STEP,
  SALMON_KINDS,
  islandDistance,
  moveSalmon,
  movePlayer,
  isTouching,
  updateBoss,
  updateLid,
  isBossTouching,
  updateGame,
  createGame,
} = require('./game-logic');

const THINK_STEPS = 8; // The robot player picks a direction this many steps apart.
const STILL = { x: 0, y: 0 };
const DIRECTIONS = [-1, 0, 1].flatMap(x => [-1, 0, 1].map(y => (x || y ? { x, y } : STILL)));

/** Repeatable random numbers (mulberry32), so a failing test fails the same way every time. */
function seededRandom(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Play until the level ends. chooseMove(game) is asked for a direction every THINK_STEPS. */
function play(game, chooseMove) {
  let move = STILL;
  for (let step = 0; game.status === 'playing'; step++) {
    if (step > 60 * 120) {
      throw new Error('Level did not end within two minutes');
    }
    if (step % THINK_STEPS === 0) {
      move = chooseMove(game);
    }
    updateGame(game, move, STEP);
  }
  return game.status;
}

/** Steps until a salmon hits the player if they walk for walkSteps and then stop. */
function stepsUntilHit(game, move, walkSteps) {
  const lookAhead = 75;
  const player = { ...game.player };
  // Skip salmon that can't meet the player in time. This keeps the tests quick.
  const reach = 90;
  const canMeet = s =>
    s.x > player.x - reach &&
    s.x - s.speed * lookAhead * STEP < player.x + reach &&
    Math.abs(s.baseY - player.y) < reach + SALMON_KINDS[s.kind].wiggle;
  const salmon = game.salmon.filter(canMeet).map(s => ({ ...s }));
  const lids = game.lids.map(lid => ({ ...lid }));
  const boss = game.boss && { ...game.boss };
  for (let step = 0; step < lookAhead; step++) {
    movePlayer(player, game.level.island, step < walkSteps ? move : STILL, STEP);
    for (const s of salmon) {
      moveSalmon(s, STEP);
      if (isTouching(player, s)) {
        return step;
      }
    }
    for (const lid of lids) {
      salmon.push(...updateLid(lid, player, game.level.speed, STEP));
    }
    if (boss) {
      updateBoss(boss, player, false, STEP);
      if (isBossTouching(player, boss)) {
        return step;
      }
    }
  }
  return lookAhead;
}

/** A robot player that looks a moment ahead and dodges, staying near the middle when it can. */
function dodge(game) {
  let best = { score: -Infinity, move: STILL };
  for (const move of DIRECTIONS) {
    for (const walkSteps of move === STILL ? [0] : [1, 3, 6].map(n => n * THINK_STEPS)) {
      const after = { ...game.player };
      movePlayer(after, game.level.island, move, walkSteps * STEP);
      const score =
        stepsUntilHit(game, move, walkSteps) - islandDistance(game.level.island, after.x, after.y);
      if (score > best.score) {
        best = { score, move };
      }
    }
  }
  return best.move;
}

/** Tests that levels are possible but not free. Split between files, which Jest runs side by side. */
function testLevels(levelNumbers) {
  describe.each(levelNumbers)('level %i', levelNumber => {
    test('can be beaten by dodging', () => {
      const results = [1, 2, 3].map(seed =>
        play(createGame(levelNumber - 1, seededRandom(seed)), dodge)
      );
      expect(results).toEqual(Array(3).fill('won'));
    });

    test('cannot be beaten by standing still, wherever you stand', () => {
      const { player, level } = createGame(levelNumber - 1);
      for (const move of DIRECTIONS) {
        const game = createGame(levelNumber - 1, seededRandom(1));
        Object.assign(game.player, { x: player.x, y: player.y });
        movePlayer(game.player, level.island, move, 5);
        expect(play(game, () => STILL)).toBe('lost');
      }
    });
  });
}

module.exports = { STILL, DIRECTIONS, seededRandom, play, dodge, testLevels };
