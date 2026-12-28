/** All the pixel art. Each letter in a picture is one pixel, colored by the palette below it. */
import { WIDTH, HEIGHT, LEVELS, BOSS, islandDistance, neckSpots } from './game-logic.js';

const PLAYER_COLORS = {
  k: '#1c1c2e', // outline
  h: '#7a4420', // hair
  s: '#f4bf92', // skin
  r: '#e23b3b', // shirt
  R: '#a82232', // shirt shadow
  b: '#2f55c7', // shorts
  w: '#ffffff',
};

const HEAD = {
  down: ['...kkkkkk...', '..khhhhhhk..', '.khhhhhhhhk.', '.khsssssshk.', '.kskssssksk.'],
  up: ['...kkkkkk...', '..khhhhhhk..', '.khhhhhhhhk.', '.khhhhhhhhk.', '.khhhhhhhhk.'],
  right: ['...kkkkkk...', '..khhhhhhk..', '.khhhhhhhhk.', '.khhhssssk..', '.khhssskskk.'],
};
const BODY = {
  down: ['..kssssssk..', '..krrrrrrk..', '.ksrrrrrrsk.', '.ksrrrrrrsk.', '..kRRRRRRk..'],
  up: ['..khhhhhhk..', '..krrrrrrk..', '.ksrrrrrrsk.', '.ksrrrrrrsk.', '..kRRRRRRk..'],
  right: ['..khssssk...', '..krrrrrk...', '..krrssrk...', '..krrssrk...', '..kRRRRRk...'],
};
const LEGS = {
  down: [
    ['..kbbbbbbk..', '..kbbkkbbk..', '..ksk..ksk..', '..kkk..kkk..'],
    ['..kbbbbbbk..', '..kbbkkbbk..', '..kkk..ksk..', '.......kkk..'],
    ['..kbbbbbbk..', '..kbbkkbbk..', '..ksk..kkk..', '..kkk.......'],
  ],
  right: [
    ['..kbbbbbk...', '..kbbbbbk...', '...ksksk....', '...kkkkk....'],
    ['..kbbbbbk...', '.kbbkkbbbk..', '.ksk...ksk..', '.kkk...kkk..'],
    ['..kbbbbbk...', '...kbbbk....', '...kssk.....', '...kkkk.....'],
  ],
};
LEGS.up = LEGS.down;

const SALMON_SHAPE = [
  '........ddd.........',
  '....DDddddddd.....dd',
  '..DDMMmmmmmmddd..ddd',
  '.DMkMDmmmmmmmmdddmd.',
  'DMMMMDmmmmmmmmmmmd..',
  'DLLLLDllllllllldddd.',
  '.DLLLLllllllldd..ddd',
  '...DDDllldddd.....dd',
  '......dd..d.........',
];
/** The propeller salmon has no tail, just a shaft for its propeller to spin on. */
const NO_TAIL_SHAPE = [
  '........ddd.........',
  '....DDddddddd.......',
  '..DDMMmmmmmmddd.....',
  '.DMkMDmmmmmmmmdd....',
  'DMMMMDmmmmmmmmmdkk..',
  'DLLLLDllllllllldkk..',
  '.DLLLLllllllldd.....',
  '...DDDllldddd.......',
  '......dd..d.........',
];
/** Green, with a crimson head (D, M and L). */
const SALMON_COLORS = {
  d: '#0b4a1e',
  m: '#1f9a3f',
  l: '#9be88a',
  D: '#7d0a22',
  M: '#dc143c',
  L: '#f0506e',
  k: '#1c1c2e',
};
/** Held just like the spoon below. */
const FRYING_PAN_SHAPE = [
  '..kkkk.......',
  '.kppppk......',
  'kpiiiipk.....',
  'kpiwiipk.....',
  'kpwiiipk.....',
  'kpiiiipk.....',
  '.kppppk......',
  '..kkkk.......',
  '..khhk.......',
  '..gggg.......',
  '..gGGGgggggg.',
  '..ggggGGGGGgg',
  '..khhkgggg...',
  '..kkkk.......',
];
const FRYING_PAN_COLORS = {
  k: '#1c1c2e',
  p: '#7d818f',
  i: '#3a3d49',
  w: '#c9cedb',
  h: '#a05a2c',
  g: '#0b4a1e',
  G: '#1f9a3f',
};
/** The spoon salmon's spoon, held out in front by a green fin (g) that reaches under its chin. */
const SPOON_SHAPE = [
  '.kkk.......',
  'kwwsk......',
  'kwssk......',
  'kwssk......',
  'kwssk......',
  '.ksk.......',
  '.kwk.......',
  '.kwk.......',
  '.kwk.......',
  'gggg.......',
  'gGGGgggggg.',
  'ggggGGGGGgg',
  '.kwkggggg..',
  '.kkk.......',
];
const SPOON_COLORS = { k: '#1c1c2e', w: '#ffffff', s: '#b9c3d6', g: '#0b4a1e', G: '#1f9a3f' };
const BOSS_HEAD_SHAPES = {
  closed: [
    '.......',
    '..DDDD.',
    '.DMMMMD',
    'DMkMMMD',
    'DMMMMMD',
    'DDDDDMD',
    'DLLLLLD',
    '.DDDDD.',
    '.......',
  ],
  open: [
    '..DDDD.',
    '.DMMMMD',
    'DMkMMMD',
    'DMMMMMD',
    'DwkwkMD',
    '.kkkkMD',
    'DwkwkMD',
    'DLLLLLD',
    '.DDDDD.',
  ],
};
const BONES_SHAPE = [
  '.........w.w........',
  '..www..w.w.w.w....w.',
  '.wkwww.w.w.w.w...ww.',
  '.wwwwwwwwwwwwwwwww..',
  '..www..w.w.w.w...ww.',
  '.......w.w.w.w....w.',
  '.........w.w........',
];

function newCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function makeSprite(rows, colors, { flip = false, scale = 1 } = {}) {
  const width = rows[0].length;
  const canvas = newCanvas(width * scale, rows.length * scale);
  const ctx = canvas.getContext('2d');
  rows.forEach((row, y) => {
    [...row].forEach((letter, x) => {
      if (colors[letter]) {
        ctx.fillStyle = colors[letter];
        ctx.fillRect((flip ? width - 1 - x : x) * scale, y * scale, scale, scale);
      }
    });
  });
  return canvas;
}

function playerFrames(view, flip) {
  return LEGS[view].map(legs =>
    makeSprite([...HEAD[view], ...BODY[view], ...legs], PLAYER_COLORS, { flip })
  );
}

const PLAYER = {
  down: playerFrames('down'),
  up: playerFrames('up'),
  right: playerFrames('right'),
  left: playerFrames('right', true),
};
const SALMON = {
  fryingPan: makeSprite(SALMON_SHAPE, SALMON_COLORS),
  spoon: makeSprite(SALMON_SHAPE, SALMON_COLORS),
  propeller: makeSprite(NO_TAIL_SHAPE, SALMON_COLORS),
  king: makeSprite(SALMON_SHAPE, SALMON_COLORS, { scale: 2 }),
};
const FRYING_PAN = makeSprite(FRYING_PAN_SHAPE, FRYING_PAN_COLORS);
const BIG_FRYING_PAN = makeSprite(FRYING_PAN_SHAPE, FRYING_PAN_COLORS, { scale: 2 });
const SPOON = makeSprite(SPOON_SHAPE, SPOON_COLORS);
const BOSS_BODY = makeSprite(
  SALMON_SHAPE.map(row => row.slice(5).toLowerCase()), // Its head is drawn separately.
  SALMON_COLORS,
  { scale: 6 }
);
const BOSS_HEADS = {
  closed: makeSprite(BOSS_HEAD_SHAPES.closed, { ...SALMON_COLORS, w: '#ffffff' }, { scale: 6 }),
  open: makeSprite(BOSS_HEAD_SHAPES.open, { ...SALMON_COLORS, w: '#ffffff' }, { scale: 6 }),
};
const BONES = makeSprite(BONES_SHAPE, { w: '#f4f4ec', k: '#1c1c2e' });

/** (x, y) is the spot between the player's feet. */
export function drawPlayer(ctx, { x, y, facing, walking }, time) {
  const frame = walking ? 1 + (Math.floor(time * 8) % 2) : 0;
  const image = PLAYER[facing][frame];
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.fillRect(Math.round(x) - 5, Math.round(y) - 1, 10, 3);
  ctx.drawImage(image, Math.round(x) - image.width / 2, Math.round(y) - image.height + 1);
}

/** (x, y) is the middle. Seen from the side, spinning blades look like they grow and shrink. */
function drawPropeller(ctx, x, y, age) {
  const bladeLength = [7, 5, 2, 5][Math.floor(age * 16) % 4];
  ctx.fillStyle = '#1c1c2e';
  ctx.fillRect(x - 2, y - bladeLength - 1, 4, bladeLength * 2 + 2);
  ctx.fillStyle = '#50535e';
  ctx.fillRect(x - 1, y - bladeLength, 2, bladeLength * 2);
  ctx.fillStyle = '#8d919e';
  ctx.fillRect(x - 1, y - 1, 3, 2);
}

/** Salmon glide in the water and flop along on land. */
export function drawSalmon(ctx, { kind, x, y, age }, onLand) {
  const image = SALMON[kind];
  const left = Math.round(x - image.width / 2);
  let top = Math.round(y - image.height / 2);
  if (onLand) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.fillRect(left + 3, top + image.height - 1, image.width - 6, 2);
    top -= Math.round(Math.abs(Math.sin(age * 9)) * 3);
  } else {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)'; // A wake trailing behind the tail.
    const wake = Math.floor(age * 8) % 3;
    ctx.fillRect(left + image.width + 2 + wake, top + 3, 5, 1);
    ctx.fillRect(left + image.width + 1 + wake, top + image.height - 3, 7, 1);
  }
  ctx.drawImage(image, left, top);
  if (kind === 'fryingPan') {
    ctx.drawImage(FRYING_PAN, left - 7, top - 4);
  } else if (kind === 'king') {
    ctx.drawImage(BIG_FRYING_PAN, left - 14, top - 8);
  } else if (kind === 'spoon') {
    ctx.drawImage(SPOON, left - 5, top - 4);
  } else if (kind === 'propeller') {
    drawPropeller(ctx, left + 19, top + 5, age);
  }
}

export function drawBossBody(ctx, { x, y }) {
  const left = Math.round(x - BOSS_BODY.width / 2);
  ctx.drawImage(BOSS_BODY, left, Math.round(y - BOSS_BODY.height / 2));
}

/** A round blob with chunky edges. */
function drawPuff(ctx, x, y, radius) {
  for (let row = -radius; row < radius; row += 2) {
    const half = Math.round(Math.sqrt(radius ** 2 - row ** 2) / 2) * 2;
    ctx.fillRect(Math.round(x) - half, Math.round(y) + row, half * 2, 2);
  }
}

/**
 * Orangish yellow smoke pouring out around the boss's head: the warning that it's about to bite.
 * age is seconds since the smoke started. It stops pouring at the bite, and then drifts away.
 */
function drawSmoke(ctx, x, y, age) {
  const puffLife = 0.6;
  const puffCount = 26;
  const firstBurst = 10; // These all start at once, so the warning is easy to see right away.
  for (let i = 0; i < puffCount; i++) {
    const start = (Math.max(0, i - firstBurst) / (puffCount - firstBurst)) * BOSS.aimTime;
    const part = (age - start) / puffLife; // 0 when the puff appears, 1 when it's gone.
    if (part < 0 || part >= 1) {
      continue;
    }
    const angle = i * 2.4; // Spreads the puffs evenly around the head.
    const distance = 18 + part * (14 + speckle(i, 5) * 14);
    ctx.globalAlpha = Math.min(0.9, (1 - part) * 1.6);
    ctx.fillStyle = ['#ffd23f', '#ffb52e', '#f7931e'][i % 3];
    drawPuff(
      ctx,
      x + Math.cos(angle) * distance,
      y + Math.sin(angle) * distance - part * 18,
      8 + Math.round(part * 4) * 2
    );
  }
  ctx.globalAlpha = 1;
}

/** Its neck and head. Drawn apart from the body so they can go over the top of everything else. */
export function drawBossHead(ctx, boss, time) {
  const { action, head } = boss;
  if (action === 'aiming' || action === 'biting') {
    // The timer counts down to 0 at the bite and then keeps going below it.
    drawSmoke(ctx, boss.x + BOSS.headX, boss.y, BOSS.aimTime - boss.timer);
  }
  const spots = neckSpots(boss);
  for (const [color, size] of [
    [SALMON_COLORS.d, 24],
    [SALMON_COLORS.m, 14],
  ]) {
    ctx.fillStyle = color;
    for (const { x, y } of spots) {
      ctx.fillRect(Math.round(x) - size / 2, Math.round(y) - size / 2, size, size);
    }
  }

  const image = action === 'biting' ? BOSS_HEADS.open : BOSS_HEADS.closed;
  const shake = action === 'aiming' ? Math.round(Math.sin(time * 50)) : 0;
  const left = Math.round(head.x - image.width / 2) + shake;
  const top = Math.round(head.y - image.height / 2);
  ctx.drawImage(image, left, top);
}

/** A dead salmon: bones floating up. age is seconds since it died. */
export function drawBones(ctx, { y, age }) {
  ctx.globalAlpha = Math.max(0, 1 - age);
  ctx.drawImage(BONES, 2, Math.round(y - 4 - age * 14));
  ctx.globalAlpha = 1;
}

/** A number from 0 to 1 that looks random but is always the same for the same pixel. */
function speckle(x, y) {
  const n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return n - Math.floor(n);
}

function islandColor(island, x, y) {
  const wobble = (Math.sin(x * 0.17) + Math.sin(y * 0.23 + x * 0.05)) * 0.012;
  const distance = islandDistance(island, x, y) + wobble;
  const dots = speckle(x, y);
  if (distance < 0.66) {
    return dots < 0.05 ? '#3f9440' : dots > 0.985 ? '#ffe14d' : '#58b04e';
  }
  if (distance < 0.7) {
    return '#3f9440';
  }
  if (distance < 1.05) {
    return dots < 0.04 ? '#d9b36a' : '#f2d590';
  }
  if (distance < 1.08) {
    return '#c99a55';
  }
  if (distance < 1.13) {
    return '#e8fbff';
  }
  return distance < 1.24 ? '#3fa9e0' : null;
}

const islandImages = LEVELS.map(({ island }) => {
  const canvas = newCanvas(WIDTH, HEIGHT);
  const ctx = canvas.getContext('2d');
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const color = islandColor(island, x, y);
      if (color) {
        ctx.fillStyle = color;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
  return canvas;
});

export function drawSeaAndIsland(ctx, levelIndex, time) {
  ctx.fillStyle = '#2383c4';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = '#4aa8dd';
  for (let i = 0; i < 70; i++) {
    const drift = Math.floor(time * 6 + speckle(i, 1) * WIDTH);
    const x = WIDTH - (drift % (WIDTH + 12));
    ctx.fillRect(x, Math.floor(speckle(i, 2) * HEIGHT), 4 + Math.floor(speckle(i, 3) * 6), 1);
  }
  ctx.drawImage(islandImages[levelIndex], 0, 0);
}
