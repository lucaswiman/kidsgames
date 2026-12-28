const {
  WIDTH,
  STEP,
  LEVELS,
  SALMON_KINDS,
  BOSS,
  islandDistance,
  createGame,
  salmonLeft,
  moveSalmon,
  movePlayer,
  isTouching,
  updateBoss,
  isBossTouching,
  updateGame,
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
  const boss = game.boss && { ...game.boss };
  for (let step = 0; step < lookAhead; step++) {
    movePlayer(player, game.level.island, step < walkSteps ? move : STILL, STEP);
    for (const s of salmon) {
      moveSalmon(s, STEP);
      if (isTouching(player, s)) {
        return step;
      }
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

function salmonAt(x, y, kind = 'fryingPan') {
  return { kind, x, y, baseY: y, speed: 60, age: 0, phase: 0 };
}

describe('the island', () => {
  test.each(LEVELS.map((_, i) => i + 1))('level %i: you cannot walk off it', levelNumber => {
    const { player, level } = createGame(levelNumber - 1);
    for (const move of DIRECTIONS) {
      for (let i = 0; i < 300; i++) {
        movePlayer(player, level.island, move, STEP);
        expect(islandDistance(level.island, player.x, player.y)).toBeLessThanOrEqual(1.000001);
      }
    }
  });

  test('walking diagonally is not faster than walking straight', () => {
    const { level } = createGame(0);
    const distance = move => {
      const { player } = createGame(0);
      const { x, y } = player;
      movePlayer(player, level.island, move, 0.1);
      return Math.hypot(player.x - x, player.y - y);
    };
    expect(distance({ x: 1, y: 1 })).toBeCloseTo(distance({ x: 1, y: 0 }));
  });
});

describe('salmon', () => {
  test('come from the right side and swim left', () => {
    const game = createGame(0, seededRandom(1));
    while (game.salmon.length === 0) {
      updateGame(game, STILL, STEP);
    }
    const [salmon] = game.salmon;
    const startX = salmon.x;
    expect(startX).toBeGreaterThan(WIDTH);
    updateGame(game, STILL, STEP);
    expect(salmon.x).toBeLessThan(startX);
  });

  test('swim across the island instead of stopping at it', () => {
    const game = createGame(0, seededRandom(1));
    const { island } = game.level;
    const salmon = salmonAt(300, game.player.y + 40);
    game.salmon.push(salmon);
    let wasOnIsland = false;
    while (game.salmon.includes(salmon)) {
      updateGame(game, STILL, STEP);
      wasOnIsland = wasOnIsland || islandDistance(island, salmon.x, salmon.y) < 1;
    }
    expect(wasOnIsland).toBe(true);
    expect(game.status).toBe('playing');
  });

  test('die when they touch the left side of the screen', () => {
    const game = createGame(0);
    game.salmon.push(salmonAt(SALMON_KINDS.fryingPan.halfWidth + 0.5, 200));
    expect(updateGame(game, STILL, STEP)).toEqual([
      expect.objectContaining({ type: 'salmonDied', kind: 'fryingPan' }),
    ]);
    expect(game.salmon).toHaveLength(0);
  });
});

describe('winning and losing', () => {
  test('touching one salmon loses, and then everything stops', () => {
    const game = createGame(0);
    game.salmon.push(salmonAt(game.player.x, game.player.y));
    expect(updateGame(game, STILL, STEP)).toEqual([{ type: 'lost' }]);
    expect(game.status).toBe('lost');
    const { time } = game;
    expect(updateGame(game, STILL, STEP)).toEqual([]);
    expect(game.time).toBe(time);
  });

  test('touching just the frying pan or spoon counts, but only for salmon that have one', () => {
    const { player } = createGame(0);
    const inFront = kind => salmonAt(player.x + 15, player.y - 4, kind);
    expect(isTouching(player, inFront('fryingPan'))).toBe(true);
    expect(isTouching(player, inFront('spoon'))).toBe(true);
    expect(isTouching(player, inFront('propeller'))).toBe(false);
    expect(isTouching(player, salmonAt(player.x + 22, player.y - 4))).toBe(false);
  });

  test('touching just the big frying pan counts', () => {
    const { player } = createGame(0);
    expect(isTouching(player, salmonAt(player.x + 30, player.y - 4, 'king'))).toBe(true);
    expect(isTouching(player, salmonAt(player.x + 39, player.y - 4, 'king'))).toBe(false);
  });

  test('touching just the propeller counts, but only for salmon that have one', () => {
    const { player } = createGame(0);
    const above = kind => salmonAt(player.x - 9, player.y + 5, kind);
    expect(isTouching(player, above('propeller'))).toBe(true);
    expect(isTouching(player, above('spoon'))).toBe(false);
    expect(isTouching(player, salmonAt(player.x - 16, player.y - 4, 'propeller'))).toBe(false);
  });

  test('you win when the last salmon dies', () => {
    const game = createGame(0);
    game.spawned = game.level.count;
    game.salmon.push(salmonAt(SALMON_KINDS.fryingPan.halfWidth + 0.5, 200));
    expect(salmonLeft(game)).toBe(1);
    expect(updateGame(game, STILL, STEP).map(e => e.type)).toEqual(['salmonDied', 'won']);
    expect(game.status).toBe('won');
  });
});

describe('the boss', () => {
  /** Level 10 with no other salmon coming until something changes game.spawned. */
  function bossGame() {
    const game = createGame(LEVELS.length - 1, seededRandom(1));
    game.nextSalmonIn = Infinity;
    return game;
  }

  test('is only on the last level', () => {
    expect(LEVELS.map(level => Boolean(level.boss))).toEqual([...Array(9).fill(false), true]);
  });

  test('stretches its neck to bite you, but its body stays off the island', () => {
    const game = bossGame();
    const { boss, level } = game;
    const events = [];
    while (game.status === 'playing') {
      events.push(...updateGame(game, STILL, STEP).map(event => event.type));
      expect(boss.x).toBeGreaterThanOrEqual(BOSS.homeX);
      expect(islandDistance(level.island, boss.x + BOSS.headX, boss.y)).toBeGreaterThan(1.2);
    }
    expect(events).toEqual(['bossAiming', 'bossBite', 'lost']);
    expect(islandDistance(level.island, boss.head.x, boss.head.y)).toBeLessThan(1);
  });

  test('its neck counts as touching it', () => {
    const game = bossGame();
    Object.assign(game.boss, { x: BOSS.homeX, y: 120, head: { x: 90, y: 120 } });
    expect(isBossTouching({ x: 180, y: 124 }, game.boss)).toBe(true);
    expect(isBossTouching({ x: 180, y: 150 }, game.boss)).toBe(false);
  });

  test('goes back to the right side once every other salmon is dead, and then you win', () => {
    const game = bossGame();
    Object.assign(game.boss, { x: BOSS.homeX, action: 'waiting', timer: 1 });
    game.spawned = game.level.count;
    updateGame(game, STILL, STEP);
    expect(game.boss.action).toBe('leaving');
    expect(game.status).toBe('playing');
    expect(play(game, () => STILL)).toBe('won');
    expect(game.boss.x).toBeGreaterThan(WIDTH);
  });
});

describe('levels', () => {
  test('each one has more and faster salmon, closer together', () => {
    for (let i = 1; i < LEVELS.length; i++) {
      expect(LEVELS[i].count).toBeGreaterThan(LEVELS[i - 1].count);
      expect(LEVELS[i].speed).toBeGreaterThan(LEVELS[i - 1].speed);
      expect(LEVELS[i].gap).toBeLessThan(LEVELS[i - 1].gap);
    }
  });

  describe.each(LEVELS.map((_, i) => i + 1))('level %i', levelNumber => {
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
});
