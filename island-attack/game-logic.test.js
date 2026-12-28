const {
  WIDTH,
  STEP,
  LEVELS,
  SALMON_KINDS,
  BOSS,
  LID,
  BAG,
  islandDistance,
  createGame,
  salmonLeft,
  moveSalmon,
  movePlayer,
  isTouching,
  updateBoss,
  updateLid,
  cloudRadius,
  isBossTouching,
  updateGame,
} = require('./game-logic');
const { STILL, DIRECTIONS, seededRandom, play } = require('./test-robot');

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

describe('lids', () => {
  /** Level 11, with no salmon coming from the right side. */
  function lidGame() {
    const game = createGame(10);
    game.nextSalmonIn = Infinity;
    return game;
  }

  test('are on every level after 10, on the island and not too close to where you start', () => {
    LEVELS.forEach((level, i) => {
      const { lids, player } = createGame(i);
      expect(lids.length > 0).toBe(i >= 10);
      for (const lid of lids) {
        expect(islandDistance(level.island, lid.x, lid.y)).toBeLessThan(0.9);
        const distance = Math.hypot(player.x - lid.x, player.y - lid.y);
        expect(distance).toBeGreaterThan(LID.openDistance + 5);
      }
    });
  });

  test('stay closed while you are far away', () => {
    const game = lidGame();
    for (let i = 0; i < 600; i++) {
      expect(updateGame(game, STILL, STEP)).toEqual([]);
    }
    expect(game.lids[0].action).toBe('closed');
  });

  test('open when you get close, smoke, and then release a bunch of salmon', () => {
    const game = lidGame();
    const [lid] = game.lids;
    Object.assign(game.player, { x: lid.x + LID.openDistance - 1, y: lid.y });
    expect(updateGame(game, STILL, STEP)).toEqual([{ type: 'lidOpened' }]);
    expect(game.salmon).toHaveLength(0);

    const events = [];
    for (let time = 0; time < LID.smokeTime + 0.05; time += STEP) {
      events.push(...updateGame(game, STILL, STEP));
    }
    expect(events).toEqual([{ type: 'lidReleased' }]);
    expect(game.salmon).toHaveLength(LID.salmonCount);
    expect(salmonLeft(game)).toBe(game.level.count + LID.salmonCount);

    // They spread apart, and die at the left side like any other salmon.
    for (let time = 0; time < 0.8; time += STEP) {
      updateGame(game, STILL, STEP);
    }
    const heights = game.salmon.map(salmon => Math.round(salmon.y - lid.y));
    expect(heights[0]).toBeLessThan(-30);
    expect(heights[LID.salmonCount - 1]).toBeGreaterThan(30);
    expect(game.status).toBe('playing');
  });
});

describe("the level 20 boss's bags", () => {
  function bagGame() {
    const game = createGame(19, seededRandom(1));
    game.nextSalmonIn = Infinity;
    Object.assign(game.boss, { x: BOSS.homeX, action: 'waiting', timer: 0.1 });
    return game;
  }

  function run(game, seconds) {
    const events = [];
    for (let time = 0; time < seconds; time += STEP) {
      events.push(...updateGame(game, STILL, STEP).map(event => event.type));
    }
    return events;
  }

  test('are only thrown on level 20', () => {
    expect(LEVELS.flatMap((level, i) => (level.throwsBags ? [i + 1] : []))).toEqual([20]);
  });

  test('burst into smoke that hurts if you stay where they land', () => {
    const game = bagGame();
    expect(run(game, 0.1 + BAG.flightTime - 0.05)).toEqual(['bagThrown']);
    expect(game.status).toBe('playing');
    expect(run(game, 0.5)).toEqual(['lost']);
  });

  test('disappear after a bit, along with their smoke', () => {
    const { boss, player } = bagGame();
    boss.bags = [{ fromX: 240, fromY: 120, x: 100, y: 120, age: BAG.flightTime + 1 }];
    expect(cloudRadius(boss.bags[0])).toBe(BAG.cloudRadius);
    expect(isBossTouching({ x: 100, y: 124 }, boss)).toBe(true);
    for (let time = 0; time < BAG.smokeTime - 1 + 0.05; time += STEP) {
      updateBoss(boss, player, true, STEP);
    }
    expect(boss.bags).toEqual([]);
    expect(isBossTouching({ x: 100, y: 124 }, boss)).toBe(false);
  });

  test('are thrown one at a time, and this boss never bites', () => {
    const { boss, player } = bagGame();
    let throws = 0;
    for (let time = 0; time < 14; time += STEP) {
      const { action } = boss;
      updateBoss(boss, player, false, STEP);
      expect(['waiting', 'throwing']).toContain(boss.action);
      if (boss.action === 'throwing' && action === 'waiting') {
        throws += 1;
        expect(boss.bags.filter(bag => bag.age === 0)).toHaveLength(1);
      }
    }
    expect(throws).toBeGreaterThan(5);
  });
});

describe('the boss', () => {
  /** Level 10 with no other salmon coming until something changes game.spawned. */
  function bossGame() {
    const game = createGame(9, seededRandom(1));
    game.nextSalmonIn = Infinity;
    return game;
  }

  test('is only on levels 10 and 20', () => {
    const bosses = LEVELS.flatMap((level, i) => (level.boss ? [[i + 1, level.boss]] : []));
    expect(bosses).toEqual([
      [10, 'SALTY TONGUE'],
      [20, 'SALIVATOR'],
    ]);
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

  test("Salty Tongue's tongue counts, but can't reach the island while it rests", () => {
    const { boss, level } = bossGame();
    Object.assign(boss, { x: BOSS.homeX, head: { x: 150, y: 120 } });
    const atTongue = { x: 150 - 30, y: 120 + 14 };
    expect(isBossTouching(atTongue, boss)).toBe(true);
    expect(isBossTouching(atTongue, { ...boss, throwsBags: true })).toBe(false);

    const tip = BOSS.homeX + BOSS.headX + BOSS.tongue.left;
    expect(islandDistance(level.island, tip - 4, 124)).toBeGreaterThan(1);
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
});
