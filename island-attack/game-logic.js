/**
 * Island Attack rules. No drawing, sound or browser code in here, so it can all be tested in Node.
 *
 * Positions are in game pixels on a WIDTH x HEIGHT screen. The player's (x, y) is the spot between
 * their feet; a salmon's (x, y) is its middle.
 */

export const WIDTH = 320;
export const HEIGHT = 224;
export const STEP = 1 / 60; // Seconds per update. The game always advances in steps this long.

export const PLAYER_SPEED = 85; // Pixels per second.
export const FIRST_SALMON_DELAY = 1; // Seconds of peace at the start of each level.

const PLAYER_HALF_WIDTH = 4;
const PLAYER_HEIGHT = 9; // Shorter than the picture, so grazing the hair doesn't count as a touch.
const HUD_HEIGHT = 16;
const ISLAND_X = 150;
const ISLAND_Y = 124;

/**
 * Things salmon carry that can also touch you, measured from the middle of the salmon. These match
 * the pictures. The propeller's blades spin, so it always reaches as far as they do at their longest.
 */
const GEAR = {
  fryingPan: { left: -17, right: -9, top: -8, bottom: 5 },
  king: { left: -34, right: -18, top: -17, bottom: 10 }, // A big frying pan.
  spoon: { left: -15, right: -10, top: -8, bottom: 5 },
  propeller: { left: 7, right: 11, top: -7, bottom: 8 },
};

/**
 * The boss waits in the water beside the island and stretches its neck to bite. It never comes onto
 * the island. Times are in seconds and speeds in pixels per second.
 */
export const BOSS = {
  homeX: 290,
  swimSpeed: 60,
  followSpeed: 40, // How fast it moves up and down to line up with you.
  waitTime: 2.2,
  aimTime: 0.7, // The warning: smoke pours out, and it has already chosen where to bite.
  biteSpeed: 260,
  holdTime: 0.15,
  pullBackSpeed: 200,
  neckX: -38, // Where the neck starts and where the head rests, from the middle of the body.
  headX: -47,
  headHalfSize: 18,
  neckHalfSize: 8,
};

/** Every AIMED_EVERY-th salmon swims right at the player, so there's no safe place to stand. */
const AIMED_EVERY = 3;

/**
 * speed: multiplies the level's speed. wiggle: how many pixels it swerves up and down.
 * halfWidth/halfHeight: the part of the salmon that can touch you.
 */
export const SALMON_KINDS = {
  fryingPan: { speed: 1, wiggle: 0, halfWidth: 8, halfHeight: 3 },
  propeller: { speed: 0.95, wiggle: 18, halfWidth: 8, halfHeight: 3 },
  spoon: { speed: 1.6, wiggle: 0, halfWidth: 8, halfHeight: 3 },
  king: { speed: 0.75, wiggle: 0, halfWidth: 15, halfHeight: 6 },
};

/**
 * count: salmon in the level. gap: seconds between salmon. speed: pixels per second.
 * kinds: picked from at random, so repeating a kind makes it more common.
 * boss: whether the neck-stretching boss is there too.
 * island: how far the island reaches sideways (rx) and up and down (ry) from its middle.
 */
export const LEVELS = [
  { count: 10, gap: 1.4, speed: 60, kinds: ['fryingPan'], island: { rx: 100, ry: 74 } },
  { count: 15, gap: 1.15, speed: 66, kinds: ['fryingPan'], island: { rx: 96, ry: 72 } },
  {
    count: 18,
    gap: 1.05,
    speed: 70,
    kinds: ['fryingPan', 'propeller'],
    island: { rx: 92, ry: 70 },
  },
  {
    count: 22,
    gap: 0.95,
    speed: 74,
    kinds: ['fryingPan', 'propeller'],
    island: { rx: 72, ry: 76 },
  },
  {
    count: 25,
    gap: 0.88,
    speed: 76,
    kinds: ['fryingPan', 'fryingPan', 'spoon'],
    island: { rx: 96, ry: 62 },
  },
  {
    count: 28,
    gap: 0.8,
    speed: 80,
    kinds: ['fryingPan', 'propeller', 'spoon'],
    island: { rx: 80, ry: 66 },
  },
  {
    count: 30,
    gap: 0.76,
    speed: 82,
    kinds: ['fryingPan', 'fryingPan', 'propeller', 'king'],
    island: { rx: 84, ry: 68 },
  },
  {
    count: 34,
    gap: 0.7,
    speed: 86,
    kinds: ['fryingPan', 'propeller', 'spoon', 'king'],
    island: { rx: 64, ry: 70 },
  },
  {
    count: 38,
    gap: 0.63,
    speed: 90,
    kinds: ['fryingPan', 'propeller', 'spoon', 'king'],
    island: { rx: 78, ry: 60 },
  },
  {
    count: 45,
    gap: 0.6,
    boss: true,
    speed: 96,
    kinds: ['fryingPan', 'propeller', 'propeller', 'spoon', 'king'],
    island: { rx: 62, ry: 58 },
  },
];

/** 0 at the middle of the island, 1 at the edge, more than 1 in the water. */
export function islandDistance(island, x, y) {
  const dx = Math.abs(x - ISLAND_X) / island.rx;
  const dy = Math.abs(y - ISLAND_Y) / island.ry;
  return Math.cbrt(dx ** 3 + dy ** 3); // Cubed (not squared) gives an oval with squarer corners.
}

/** Pull a spot in the water back to the island's edge. */
export function keepOnIsland(island, x, y) {
  const distance = islandDistance(island, x, y);
  if (distance <= 1) {
    return { x, y };
  }
  return { x: ISLAND_X + (x - ISLAND_X) / distance, y: ISLAND_Y + (y - ISLAND_Y) / distance };
}

export function createGame(levelIndex, random = Math.random) {
  const level = LEVELS[levelIndex];
  return {
    levelIndex,
    level,
    random,
    status: 'playing', // 'playing', 'won' or 'lost'
    time: 0,
    nextSalmonIn: FIRST_SALMON_DELAY,
    spawned: 0,
    salmon: [],
    boss: level.boss ? createBoss() : null,
    player: { x: ISLAND_X, y: ISLAND_Y, facing: 'right', walking: false },
  };
}

/** How many salmon you still have to survive, not counting the boss: the ones on screen plus the ones still to come. */
export function salmonLeft(game) {
  return game.level.count - game.spawned + game.salmon.length;
}

function spawnSalmon(game) {
  const { level, player, random } = game;
  const kindName = level.kinds[Math.floor(random() * level.kinds.length)];
  const kind = SALMON_KINDS[kindName];
  game.spawned += 1;

  const aimed = game.spawned % AIMED_EVERY === 0;
  const y = aimed ? player.y - PLAYER_HEIGHT / 2 : ISLAND_Y + (random() * 2 - 1) * level.island.ry;
  const margin = kind.halfHeight + kind.wiggle;
  const baseY = Math.min(HEIGHT - margin, Math.max(HUD_HEIGHT + margin, y));

  const salmon = {
    kind: kindName,
    x: WIDTH + Math.max(kind.halfWidth, -(GEAR[kindName]?.left ?? 0)), // Just out of sight.
    y: baseY,
    baseY,
    speed: level.speed * kind.speed,
    age: 0,
    phase: random() * Math.PI * 2,
  };
  game.salmon.push(salmon);
}

export function moveSalmon(salmon, dt) {
  const { wiggle } = SALMON_KINDS[salmon.kind];
  salmon.age += dt;
  salmon.x -= salmon.speed * dt;
  salmon.y = salmon.baseY + wiggle * Math.sin(salmon.phase + salmon.age * 3);
}

/** box is {left, right, top, bottom}, measured from center. */
function isTouchingBox(player, center, box) {
  return (
    player.x + PLAYER_HALF_WIDTH > center.x + box.left &&
    player.x - PLAYER_HALF_WIDTH < center.x + box.right &&
    player.y > center.y + box.top &&
    player.y - PLAYER_HEIGHT < center.y + box.bottom
  );
}

/** Touching a salmon's body counts, and so does touching what it carries. */
export function isTouching(player, salmon) {
  const { halfWidth, halfHeight } = SALMON_KINDS[salmon.kind];
  const body = { left: -halfWidth, right: halfWidth, top: -halfHeight, bottom: halfHeight };
  const gear = GEAR[salmon.kind];
  return (
    isTouchingBox(player, salmon, body) ||
    (gear !== undefined && isTouchingBox(player, salmon, gear))
  );
}

function createBoss() {
  const x = WIDTH + 70; // Just out of sight.
  const y = ISLAND_Y;
  // action: 'arriving', 'waiting', 'aiming', 'biting', 'holding', 'pullingBack' or 'leaving'.
  return { x, y, action: 'arriving', timer: 0, target: null, head: { x: x + BOSS.headX, y } };
}

/** Move the boss's head toward a spot. Returns true when it gets there. */
function stretchNeck(boss, x, y, speed, dt) {
  const dx = x - boss.head.x;
  const dy = y - boss.head.y;
  const distance = Math.hypot(dx, dy);
  if (distance <= speed * dt) {
    boss.head = { x, y };
    return true;
  }
  const part = (speed * dt) / distance;
  boss.head = { x: boss.head.x + dx * part, y: boss.head.y + dy * part };
  return false;
}

/** othersAreDead: whether every other salmon is dead, which sends the boss home. */
export function updateBoss(boss, player, othersAreDead, dt) {
  const startAction = (action, timer = 0) => Object.assign(boss, { action, timer });
  const restHead = () => {
    boss.head = { x: boss.x + BOSS.headX, y: boss.y };
  };
  if (othersAreDead && boss.action !== 'leaving') {
    startAction('leaving');
  }
  boss.timer -= dt;

  switch (boss.action) {
    case 'arriving':
      boss.x = Math.max(BOSS.homeX, boss.x - BOSS.swimSpeed * dt);
      restHead();
      if (boss.x === BOSS.homeX) {
        startAction('waiting', BOSS.waitTime / 2);
      }
      break;
    case 'waiting': {
      const step = BOSS.followSpeed * dt;
      boss.y += Math.max(-step, Math.min(step, player.y - PLAYER_HEIGHT / 2 - boss.y));
      restHead();
      if (boss.timer <= 0) {
        boss.target = { x: player.x, y: player.y - PLAYER_HEIGHT / 2 };
        startAction('aiming', BOSS.aimTime);
      }
      break;
    }
    case 'aiming':
      if (boss.timer <= 0) {
        startAction('biting');
      }
      break;
    case 'biting':
      if (stretchNeck(boss, boss.target.x, boss.target.y, BOSS.biteSpeed, dt)) {
        startAction('holding', BOSS.holdTime);
      }
      break;
    case 'holding':
      if (boss.timer <= 0) {
        startAction('pullingBack');
      }
      break;
    case 'pullingBack':
      if (stretchNeck(boss, boss.x + BOSS.headX, boss.y, BOSS.pullBackSpeed, dt)) {
        startAction('waiting', BOSS.waitTime);
      }
      break;
    case 'leaving':
      if (stretchNeck(boss, boss.x + BOSS.headX, boss.y, BOSS.pullBackSpeed, dt)) {
        boss.x += BOSS.swimSpeed * dt;
        restHead();
      }
      break;
  }
}

/** Evenly spaced spots along the boss's neck, from its body to its head. */
export function neckSpots(boss) {
  const start = { x: boss.x + BOSS.neckX, y: boss.y };
  const dx = boss.head.x - start.x;
  const dy = boss.head.y - start.y;
  const count = Math.ceil(Math.hypot(dx, dy) / 4);
  return Array.from({ length: count }, (_, i) => ({
    x: start.x + (dx * i) / count,
    y: start.y + (dy * i) / count,
  }));
}

/** The head and the neck both count. The body never gets near enough to touch. */
export function isBossTouching(player, boss) {
  const square = half => ({ left: -half, right: half, top: -half, bottom: half });
  return (
    isTouchingBox(player, boss.head, square(BOSS.headHalfSize)) ||
    neckSpots(boss).some(spot => isTouchingBox(player, spot, square(BOSS.neckHalfSize)))
  );
}

/** move is {x, y}: which way to walk. Its length doesn't matter; you always walk at full speed. */
export function movePlayer(player, island, move, dt) {
  const length = Math.hypot(move.x, move.y);
  player.walking = length > 0;
  if (!player.walking) {
    return;
  }
  const x = player.x + (move.x / length) * PLAYER_SPEED * dt;
  const y = player.y + (move.y / length) * PLAYER_SPEED * dt;
  Object.assign(player, keepOnIsland(island, x, y));

  if (Math.abs(move.x) >= Math.abs(move.y)) {
    player.facing = move.x < 0 ? 'left' : 'right';
  } else {
    player.facing = move.y < 0 ? 'up' : 'down';
  }
}

/**
 * Advance the game by dt seconds. Returns what happened, for sounds and effects:
 * {type: 'salmonDied', x, y, kind}, {type: 'bossAiming'}, {type: 'bossBite'}, {type: 'lost'}
 * or {type: 'won'}.
 */
export function updateGame(game, move, dt) {
  const events = [];
  if (game.status !== 'playing') {
    return events;
  }
  game.time += dt;
  movePlayer(game.player, game.level.island, move, dt);

  game.nextSalmonIn -= dt;
  if (game.nextSalmonIn <= 0 && game.spawned < game.level.count) {
    spawnSalmon(game);
    game.nextSalmonIn += game.level.gap;
  }

  for (const salmon of game.salmon) {
    moveSalmon(salmon, dt);
  }

  // Touching the left side of the screen kills a salmon.
  const reachedLeft = salmon => salmon.x - SALMON_KINDS[salmon.kind].halfWidth <= 0;
  for (const { x, y, kind } of game.salmon.filter(reachedLeft)) {
    events.push({ type: 'salmonDied', x, y, kind });
  }
  game.salmon = game.salmon.filter(salmon => !reachedLeft(salmon));

  const { boss, player } = game;
  if (boss) {
    const actionBefore = boss.action;
    updateBoss(boss, player, salmonLeft(game) === 0, dt);
    if (boss.action !== actionBefore && boss.action === 'aiming') {
      events.push({ type: 'bossAiming' });
    } else if (boss.action !== actionBefore && boss.action === 'biting') {
      events.push({ type: 'bossBite' });
    }
  }
  const bossIsGone = !boss || (boss.action === 'leaving' && boss.x + BOSS.headX > WIDTH + 21);

  const touched =
    game.salmon.some(salmon => isTouching(player, salmon)) ||
    (boss !== null && isBossTouching(player, boss));
  if (touched) {
    game.status = 'lost';
    events.push({ type: 'lost' });
  } else if (salmonLeft(game) === 0 && bossIsGone) {
    game.status = 'won';
    events.push({ type: 'won' });
  }
  return events;
}

// Lets Jest require() this file; browsers load it as an ES module and skip this.
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    WIDTH,
    HEIGHT,
    STEP,
    LEVELS,
    SALMON_KINDS,
    BOSS,
    FIRST_SALMON_DELAY,
    islandDistance,
    keepOnIsland,
    createGame,
    salmonLeft,
    moveSalmon,
    movePlayer,
    isTouching,
    updateBoss,
    isBossTouching,
    updateGame,
  };
}
