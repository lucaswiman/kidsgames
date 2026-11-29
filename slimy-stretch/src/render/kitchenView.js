import { END_RADIUS, GAME_WIDTH, TILE } from '../logic/constants.js';
import { isSolidKind, TileKind, tileAt } from '../logic/level.js';
import {
  FLAME_HEIGHT,
  JAR_HEIGHT,
  PIN_RADIUS,
  PULL_RANGE,
  sinkSurface,
  STREAM_HALF,
  TOAST_FLY,
  toastCells,
} from '../logic/kitchen.js';
import {
  BIRD_HEIGHT,
  BIRD_WIDTH,
  BLAST_RADIUS,
  BLAST_TIME,
  EGG_RADIUS,
  FRIED_HALF,
  FRIED_THICK,
  FRIED_TIME,
  PAN_HALF,
} from '../logic/bombirdBoss.js';

// Drawing for the Kitchen: stove burners and their flames, blenders and
// mixers, rolling pins, the faucet and its sink, toasters and their toast,
// fridges and their doors, the Fried Bombird, and Slime Jet. Everything is
// GIANT next to the tiny slime.

const STEEL = 0xc4ccd4;
const STEEL_LIGHT = 0xe6ebf0;
const STEEL_DARK = 0x7a848e;
const ENAMEL = 0xf6f8fa;
const TOAST = 0xd89a4a;
const CRUST = 0x9a5a22;

// A tiny repeatable random number, so things don't jump around between frames.
function hash(a, b) {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

// ------------------------------------------------------------------ tiles

/** Kitchen tiles drawn every frame: fridges (their body and frosty shelves) and toast. */
export function drawKitchenTiles(g, kitchen, clock) {
  for (const b of kitchen.burners) {
    drawOven(g, kitchen.level, b);
  }
  for (const f of kitchen.fridges) {
    drawFridgeBody(g, kitchen.level, f, clock);
  }
  for (const t of kitchen.toasters) {
    if (t.popped) {
      for (const c of toastCells(t)) {
        drawToastTile(g, c.col * TILE, c.row * TILE, hash(c.col, c.row));
      }
    }
  }
}

/** Under each burner, the stove's front: a steel oven door with a window, and knobs. */
function drawOven(g, level, b) {
  let bottom = b.row + 1;
  while (bottom + 1 < level.height - 1 && isSolidKind(tileAt(level, b.col, bottom + 1))) {
    bottom++;
  }
  const left = b.left + 2;
  const w = b.right - b.left - 4;
  const top = (b.row + 1) * TILE + 14;
  const h = (bottom + 1) * TILE - top - 4;
  if (h < TILE / 2) {
    return;
  }
  g.fillStyle(0x3a3a40, 1);
  g.fillRoundedRect(left, top, w, h, 6);
  g.fillStyle(STEEL, 1);
  g.fillRect(left + 4, top + 4, w - 8, 16);
  g.fillStyle(0x2a2a30, 1);
  for (let k = 0; k < 3; k++) {
    g.fillCircle(left + w * (0.25 + k * 0.25), top + 12, 5);
  }
  // The oven window, with a warm glow.
  g.fillStyle(0x1a1410, 1);
  g.fillRoundedRect(left + 10, top + 32, w - 20, Math.min(h - 48, TILE * 1.6), 8);
  g.fillStyle(0xff8a3a, 0.25);
  g.fillRoundedRect(left + 14, top + 36, w - 28, Math.min(h - 56, TILE * 1.5), 6);
  g.fillStyle(STEEL_LIGHT, 1);
  g.fillRoundedRect(left + 12, top + 24, w - 24, 5, 2);
}

/** A giant white fridge: its walls are white enamel, and it glows cold inside. */
function drawFridgeBody(g, level, f) {
  // The cold light inside.
  g.fillStyle(0xdff4ff, 0.55);
  g.fillRect(f.left, f.top, f.right - f.left, f.bottom - f.top);
  g.fillStyle(0xffffff, 0.35);
  g.fillRect(f.left, f.top, f.right - f.left, TILE * 0.8);
  // The light bulb.
  g.fillStyle(0xfffbe0, 1);
  g.fillCircle((f.left + f.right) / 2, f.top + 8, 8);
  g.fillStyle(0xfffbe0, 0.25);
  g.fillCircle((f.left + f.right) / 2, f.top + 8, 22);
  // The walls around it, painted white.
  for (let row = f.r0 - 2; row <= f.r1; row++) {
    for (let col = f.c0 - 1; col <= f.c1 + 1; col++) {
      const inside = col >= f.c0 && col <= f.c1 && row >= f.r0;
      const kind = tileAt(level, col, row);
      if (
        inside ||
        col === f.doorCol ||
        row < 0 ||
        !(isSolidKind(kind) && kind !== TileKind.FRIDGE_DOOR)
      ) {
        continue;
      }
      const x = col * TILE;
      const y = row * TILE;
      g.fillStyle(ENAMEL, 1);
      g.fillRect(x, y, TILE, TILE);
      g.fillStyle(0xd8dee6, 1);
      g.fillRect(x, y + TILE - 6, TILE, 6);
      g.fillStyle(0xffffff, 1);
      g.fillRect(x + 4, y + 4, 10, TILE - 12);
    }
  }
  // Frosty glass shelves (ice walls inside the fridge), with icicles.
  for (let row = f.r0; row <= f.r1; row++) {
    for (let col = f.c0; col <= f.c1; col++) {
      if (tileAt(level, col, row) !== TileKind.ICE) {
        continue;
      }
      const x = col * TILE;
      const y = row * TILE;
      g.fillStyle(0xbfe6ff, 1);
      g.fillRect(x, y, TILE, TILE);
      g.fillStyle(0xeaf8ff, 1);
      g.fillRect(x, y, TILE, 10);
      g.lineStyle(3, 0xffffff, 0.9);
      g.lineBetween(x + 6, y + TILE - 8, x + 24, y + 14);
      g.fillStyle(0xeaf8ff, 0.95);
      for (let i = 0; i < 3; i++) {
        const ix = x + 6 + i * 16 + hash(col, i) * 6;
        g.fillTriangle(ix, y + TILE, ix + 8, y + TILE, ix + 4, y + TILE + 8 + hash(row, i) * 8);
      }
      // A carton of milk or a jar of jam sitting on the shelf.
      if (hash(col, row) > 0.55 && tileAt(level, col, row - 1) === TileKind.EMPTY) {
        const jam = hash(row, col) > 0.5;
        g.fillStyle(jam ? 0xd8304a : 0xffffff, 1);
        g.fillRect(x + 12, y - 22, 20, 22);
        g.fillStyle(jam ? 0xf0e0c0 : 0x4a8ad8, 1);
        g.fillRect(x + 12, y - (jam ? 26 : 14), 20, jam ? 5 : 6);
      }
    }
  }
}

/** A slice of toast, as a tile. */
function drawToastTile(g, x, y, r = 0) {
  g.fillStyle(CRUST, 1);
  g.fillRoundedRect(x, y, TILE, TILE, 10);
  g.fillStyle(TOAST, 1);
  g.fillRoundedRect(x + 5, y + 5, TILE - 10, TILE - 10, 7);
  g.fillStyle(0xb87a3a, 0.7);
  for (let i = 0; i < 4; i++) {
    g.fillCircle(x + 10 + hash(r, i) * 28, y + 10 + hash(i, r) * 28, 2);
  }
  // A pat of butter on top.
  g.fillStyle(0xfff0a0, 1);
  g.fillRect(x + 14, y + 4, 16, 6);
}

// ------------------------------------------------------------------ behind

/** Things behind the slime: burner grates, blenders and mixers, toasters, faucets and sinks. */
export function drawKitchenBehind(g, kitchen, clock) {
  for (const b of kitchen.burners) {
    drawBurner(g, b, clock);
  }
  for (const b of kitchen.blenders) {
    if (b.kind === 'mixer') {
      drawMixer(g, b, clock);
    } else {
      drawBlender(g, b, clock);
    }
  }
  for (const t of kitchen.toasters) {
    drawToaster(g, t, clock);
  }
  for (const f of kitchen.faucets) {
    drawFaucet(g, kitchen, f, clock);
  }
}

/** A gas burner: a black grate with a ring that glows orange as a warning. */
function drawBurner(g, b, clock) {
  const y = b.bottom;
  const cx = (b.left + b.right) / 2;
  const half = (b.right - b.left) / 2 - 6;
  if (b.state === 'warn' || b.state === 'on') {
    const pulse = 0.5 + 0.5 * Math.sin(clock * 14);
    g.fillStyle(0xff7a1a, b.state === 'on' ? 0.5 : 0.25 + 0.35 * pulse);
    g.fillEllipse(cx, y - 4, half * 2 + 24, 26);
  }
  g.fillStyle(0x2a2a2e, 1);
  g.fillEllipse(cx, y - 3, half * 2, 12);
  g.fillStyle(b.state === 'off' ? 0x55555c : 0xff8a2a, 1);
  g.fillEllipse(cx, y - 4, half * 1.2, 6);
  // The grate's iron fingers.
  g.lineStyle(5, 0x1e1e22, 1);
  g.lineBetween(b.left + 4, y - 8, b.right - 4, y - 8);
  for (const dx of [-half, 0, half]) {
    g.lineBetween(cx + dx, y - 12, cx + dx, y);
  }
}

/** A blender: a base with buttons and a tall glass jar. While it whirls, you can see it sucking. */
function drawBlender(g, b, clock) {
  const shake = b.state === 'warn' ? Math.sin(clock * 60) * 2 : 0;
  const x = b.x + shake;
  const floor = b.floor;
  drawSuction(g, b, clock);
  // Base.
  g.fillStyle(0xd8303a, 1);
  g.fillRoundedRect(x - 26, floor - 26, 52, 26, 6);
  g.fillStyle(0xffffff, 1);
  g.fillCircle(x - 10, floor - 13, 4);
  g.fillStyle(b.state === 'whirl' ? 0x3aff6a : 0x666666, 1);
  g.fillCircle(x + 10, floor - 13, 4);
  // Glass jar, wider at the top.
  const top = floor - JAR_HEIGHT;
  g.fillStyle(0xcfeeff, 0.45);
  g.fillPoints(
    [
      { x: x - 18, y: floor - 26 },
      { x: x + 18, y: floor - 26 },
      { x: x + 26, y: top + 8 },
      { x: x - 26, y: top + 8 },
    ],
    true
  );
  g.lineStyle(3, 0xffffff, 0.8);
  g.lineBetween(x - 16, floor - 32, x - 22, top + 14);
  // Lid.
  g.fillStyle(0x2a2a30, 1);
  g.fillRoundedRect(x - 28, top, 56, 10, 4);
  // Spinning blades.
  const a = b.spin;
  g.lineStyle(4, STEEL_DARK, 1);
  g.lineBetween(x - Math.cos(a) * 14, floor - 32, x + Math.cos(a) * 14, floor - 32);
  if (b.state === 'whirl') {
    // A whirlpool inside the jar.
    g.lineStyle(3, 0xffffff, 0.7);
    for (let k = 0; k < 3; k++) {
      const yy = floor - 40 - k * 16;
      const w = 10 + k * 5;
      g.beginPath();
      g.arc(x, yy, w, a * 2 + k, a * 2 + k + Math.PI);
      g.strokePath();
    }
  }
}

/** A stand mixer: a big curvy head over a mixing bowl, with a beater that spins. */
function drawMixer(g, b, clock) {
  const shake = b.state === 'warn' ? Math.sin(clock * 60) * 2 : 0;
  const x = b.x + shake;
  const floor = b.floor;
  drawSuction(g, b, clock);
  const color = 0x4ab8a8;
  // Base and the column at the back.
  g.fillStyle(color, 1);
  g.fillRoundedRect(x - 30, floor - 10, 60, 10, 4);
  g.fillRoundedRect(x + 14, floor - JAR_HEIGHT + 10, 18, JAR_HEIGHT - 12, 8);
  // The head, reaching out over the bowl.
  g.fillRoundedRect(x - 28, floor - JAR_HEIGHT, 62, 26, 13);
  g.fillStyle(0xffffff, 0.4);
  g.fillRoundedRect(x - 22, floor - JAR_HEIGHT + 4, 30, 6, 3);
  // The beater, spinning.
  const wob = Math.sin(b.spin) * 8;
  g.lineStyle(4, STEEL_DARK, 1);
  g.lineBetween(x - 4, floor - JAR_HEIGHT + 26, x - 4, floor - 36);
  g.strokeEllipse(x - 4, floor - 28, 16 + Math.abs(wob), 18);
  // The bowl, with batter in it.
  g.fillStyle(STEEL, 1);
  g.fillPoints(
    [
      { x: x - 30, y: floor - 36 },
      { x: x + 22, y: floor - 36 },
      { x: x + 12, y: floor - 10 },
      { x: x - 20, y: floor - 10 },
    ],
    true
  );
  g.fillStyle(0xfff0c0, 1);
  g.fillEllipse(x - 4, floor - 36, 50, 8);
  g.fillStyle(STEEL_LIGHT, 1);
  g.fillRect(x - 24, floor - 32, 6, 16);
}

/** While a blender or mixer whirls, swirly lines show it sucking things in. */
function drawSuction(g, b, clock) {
  if (b.state !== 'whirl') {
    return;
  }
  g.fillStyle(0xffffff, 0.12);
  g.fillCircle(b.x, b.y, PULL_RANGE);
  for (let k = 0; k < 8; k++) {
    const t = (clock * 0.9 + k / 8) % 1;
    const r = PULL_RANGE * (1 - t);
    const a = k + t * 5;
    g.lineStyle(4, 0xffffff, 0.85 * t);
    g.beginPath();
    g.arc(b.x, b.y, Math.max(4, r), a, a + 0.9);
    g.strokePath();
  }
}

/** A shiny toaster, with toast peeking out of its slots (until it pops). */
function drawToaster(g, t, clock) {
  const floor = (t.row + 1) * TILE;
  const x = t.x;
  const w = TILE * 1.5;
  const h = TILE * 0.95;
  const popped = t.rest > 0;
  const jiggle = popped ? Math.sin(clock * 40) * 1.5 : 0;
  // Toast in the slots (only before the toast has popped out).
  if (t.toastTime < 0) {
    g.fillStyle(TOAST, 1);
    g.fillRoundedRect(x - w * 0.32, floor - h - 8, w * 0.26, 16, 4);
    g.fillRoundedRect(x + w * 0.06, floor - h - 8, w * 0.26, 16, 4);
  }
  g.fillStyle(STEEL, 1);
  g.fillRoundedRect(x - w / 2, floor - h + jiggle, w, h, 16);
  g.fillStyle(STEEL_LIGHT, 1);
  g.fillRoundedRect(x - w / 2 + 6, floor - h + 6 + jiggle, w * 0.3, h - 16, 8);
  g.fillStyle(0x2a2a30, 1);
  g.fillRoundedRect(x - w * 0.34, floor - h + 2 + jiggle, w * 0.28, 7, 3);
  g.fillRoundedRect(x + w * 0.06, floor - h + 2 + jiggle, w * 0.28, 7, 3);
  // The lever on the side (up after a pop) and a dial.
  g.fillStyle(0x2a2a30, 1);
  g.fillRect(x + w / 2 - 2, floor - (popped ? h - 4 : h * 0.45), 12, 8);
  g.fillCircle(x + w * 0.22, floor - h * 0.4 + jiggle, 6);
  g.fillStyle(0x7a848e, 1);
  g.fillRect(x - w / 2 + 8, floor - 6, w - 16, 6);
  // "POP!"
  if (popped) {
    g.lineStyle(3, 0xffe066, t.rest / 1.5);
    for (let k = 0; k < 6; k++) {
      const a = -Math.PI / 2 + (k - 2.5) * 0.4;
      const r0 = 40 + (1.5 - t.rest) * 30;
      g.lineBetween(
        x + Math.cos(a) * r0,
        floor - h + Math.sin(a) * r0,
        x + Math.cos(a) * (r0 + 14),
        floor - h + Math.sin(a) * (r0 + 14)
      );
    }
  }
}

/** A giant faucet hanging from above, its stream, and the water filling its sink. */
function drawFaucet(g, kitchen, f, clock) {
  const top = f.row * TILE;
  // The neck comes down from above and curves over to the spout.
  g.fillStyle(STEEL_DARK, 1);
  g.fillRect(f.x - 30, top - 4, 60, 8);
  g.fillStyle(STEEL, 1);
  g.fillRoundedRect(f.x - 12, top - 2, 24, f.top - top + 2, 6);
  g.fillStyle(STEEL_LIGHT, 1);
  g.fillRect(f.x - 7, top, 5, f.top - top - 4);
  g.fillStyle(STEEL_DARK, 1);
  g.fillRoundedRect(f.x - 15, f.top - 8, 30, 10, 4);
  // Hot and cold handles.
  for (const side of [-1, 1]) {
    g.fillStyle(STEEL, 1);
    g.fillRect(f.x + side * 26 - 4, top, 8, 14);
    g.fillStyle(side < 0 ? 0xe84a4a : 0x4a8ae8, 1);
    g.fillCircle(f.x + side * 26, top + 16, 6);
  }
  if (f.sink) {
    // The sink's water, rising and falling.
    const surface = sinkSurface(f, f.fill);
    const s = f.sink;
    if (surface < s.y) {
      g.fillStyle(0x5aa8e0, 0.7);
      g.fillRect(s.left, surface, s.right - s.left, s.y - surface);
      g.fillStyle(0xd8f2ff, 1);
      g.fillRect(s.left, surface, s.right - s.left, 4);
    }
    // Soap bubbles.
    for (let i = 0; i < 6; i++) {
      const bx = s.left + hash(i, s.row) * (s.right - s.left);
      const by = Math.min(surface, s.y) - 4 + Math.sin(clock * 2 + i) * 3;
      g.lineStyle(2, 0xffffff, 0.8);
      g.strokeCircle(bx, by, 4 + hash(s.row, i) * 6);
    }
  }
  const bottom = kitchen.streamBottom(f);
  if (f.state === 'on') {
    g.fillStyle(0x7ac4f0, 0.8);
    g.fillRect(f.x - STREAM_HALF, f.top, STREAM_HALF * 2, bottom - f.top);
    g.fillStyle(0xd8f2ff, 0.9);
    for (let y = f.top + ((clock * 400) % 30); y < bottom; y += 30) {
      g.fillRect(f.x - 4, y, 4, 14);
    }
    // Splashing where it lands.
    g.fillStyle(0xd8f2ff, 0.9);
    for (let k = 0; k < 4; k++) {
      const a = Math.PI + (k + 0.5) * (Math.PI / 4);
      const r = 10 + ((clock * 60 + k * 7) % 14);
      g.fillCircle(f.x + Math.cos(a) * r * 1.6, bottom + Math.sin(a) * r, 3);
    }
  } else if (f.state === 'drip') {
    // Drip... drip... it's about to pour!
    const t = (clock * 3) % 1;
    g.fillStyle(0x7ac4f0, 1);
    g.fillCircle(f.x, f.top + 4 + t * (bottom - f.top), 5);
    g.fillCircle(f.x, f.top + 4, 4);
  }
}

// -------------------------------------------------------------------- over

/** Things in front of the slime: flames, rolling pins, flying toast and fridge doors. */
export function drawKitchenOver(g, kitchen, clock) {
  for (const b of kitchen.burners) {
    if (b.state === 'on') {
      drawFlames(g, b, clock);
    }
  }
  for (const p of kitchen.pins) {
    drawRollingPin(g, p, kitchen.rolling(p), clock);
  }
  for (const t of kitchen.toasters) {
    if (t.toastTime >= 0 && !t.popped) {
      drawFlyingToast(g, t);
    }
  }
  for (const f of kitchen.fridges) {
    drawFridgeDoor(g, f, clock);
  }
}

/** Roaring blue-and-orange gas flames. */
function drawFlames(g, b, clock) {
  for (let x = b.left + 8; x < b.right - 4; x += 10) {
    const h = FLAME_HEIGHT * (0.7 + 0.3 * Math.sin(clock * 20 + x));
    g.fillStyle(0x3a7aff, 0.85);
    g.fillTriangle(x - 6, b.bottom - 6, x + 6, b.bottom - 6, x, b.bottom - h);
    g.fillStyle(0xffb030, 0.9);
    g.fillTriangle(x - 3, b.bottom - 8, x + 3, b.bottom - 8, x, b.bottom - h * 0.6);
  }
}

/** A wooden rolling pin, rolling along (seen from its end, like a big log). */
function drawRollingPin(g, p, rolling, clock) {
  const wob = rolling ? 0 : Math.sin(clock * 18) * 2 * Math.max(0, p.pause);
  const x = p.x + wob;
  const y = p.y;
  const r = PIN_RADIUS;
  // The far end, a little up and to the side, joined to the near end: a cylinder.
  g.fillStyle(0xb07840, 1);
  g.fillCircle(x + 12, y - 10, r);
  g.fillPoints(
    [
      { x: x - r * 0.7, y: y - r * 0.7 },
      { x: x + 12 - r * 0.7, y: y - 10 - r * 0.7 },
      { x: x + 12 + r * 0.7, y: y - 10 + r * 0.7 },
      { x: x + r * 0.7, y: y + r * 0.7 },
    ],
    true
  );
  g.fillStyle(0xe0b070, 1);
  g.fillCircle(x, y, r);
  g.lineStyle(2, 0xa06a34, 1);
  g.strokeCircle(x, y, r * 0.6);
  // The handle sticking out of the middle, turning as it rolls.
  g.fillStyle(0x8a5226, 1);
  g.fillCircle(x, y, 6);
  const a = p.spin;
  g.lineStyle(3, 0x8a5226, 1);
  g.lineBetween(
    x + Math.cos(a) * 8,
    y + Math.sin(a) * 8,
    x + Math.cos(a) * (r - 3),
    y + Math.sin(a) * (r - 3)
  );
  // A puff of flour where it rolls.
  if (rolling) {
    g.fillStyle(0xffffff, 0.5);
    g.fillCircle(x - Math.sign(p.dir) * (r + 6), y + r - 4, 6);
  }
}

/** Toast flying out of the toaster, on its way to land. */
function drawFlyingToast(g, t) {
  const k = Math.min(1, t.toastTime / TOAST_FLY);
  const [first] = toastCells(t);
  const to = { x: first.col * TILE, y: first.row * TILE };
  const from = { x: t.x - TILE / 2, y: (t.row + 1) * TILE - TILE * 1.4 };
  const x = from.x + (to.x - from.x) * k;
  const y = from.y + (to.y - from.y) * k - Math.sin(k * Math.PI) * TILE * 2.5;
  for (let i = 0; i < t.toast.width; i++) {
    drawToastTile(g, x + i * TILE, y + Math.sin(k * 8 + i) * 4, i);
  }
}

/** A fridge door: shut over the doorway, or swung open (showing the shelves inside it). */
function drawFridgeDoor(g, f, clock) {
  const shake = f.state === 'warn' ? Math.sin(clock * 50) * 3 : 0;
  const x0 = f.doorCol * TILE;
  const top = f.top - TILE;
  const height = f.bottom - top;
  const hinge = f.side > 0 ? x0 + TILE : x0;
  const shut = 1 - f.swing;
  if (shut > 0.02) {
    // Swinging shut: the door covers more and more of the doorway.
    const w = TILE * shut;
    const left = f.side > 0 ? hinge - w : hinge;
    g.fillStyle(ENAMEL, 1);
    g.fillRoundedRect(left + shake, top, w, height, 6);
    g.fillStyle(0xd8dee6, 1);
    g.fillRect(left + shake, top + height * 0.3, w, 4);
    if (shut > 0.6) {
      g.fillStyle(STEEL_DARK, 1);
      const hx = f.side > 0 ? left + 8 : left + w - 14;
      g.fillRoundedRect(hx + shake, top + height * 0.4, 6, TILE * 1.4, 3);
    }
  }
  if (f.swing > 0.02) {
    // Swung open: the inside of the door sticks out, with bottles in it.
    const w = TILE * 0.9 * f.swing;
    const left = f.side > 0 ? hinge : hinge - w;
    g.fillStyle(0xe8eef4, 1);
    g.fillRoundedRect(left + shake, top, w, height, 6);
    g.fillStyle(0xcfd8e2, 1);
    g.fillRect(f.side > 0 ? left + w - 6 : left, top, 6, height);
    for (let y = top + TILE; y < f.bottom - 10; y += TILE * 2) {
      g.fillStyle(0xb8c4d0, 1);
      g.fillRect(left + 2 + shake, y, w - 4, 5);
      if (w > 20) {
        const colors = [0xe84a4a, 0xffd23a, 0x6ac26a];
        g.fillStyle(colors[Math.floor(y / TILE) % 3], 1);
        g.fillRoundedRect(left + w / 2 - 6 + shake, y - 26, 12, 26, 4);
      }
    }
  }
}

// ---------------------------------------------------------- the Fried Bombird

/** The Fried Bombird, its eggs, the blasts, the fried eggs, and its health bar. */
export function drawBombird(g, boss, clock, bar) {
  drawEggStuff(g, boss, clock);
  drawBird(g, boss, clock);
  bar.clear();
  for (let i = 0; i < 3; i++) {
    bar.fillStyle(i < boss.hp ? 0xff9a2a : 0x4a2a14, 1);
    bar.fillRoundedRect(GAME_WIDTH / 2 - 105 + i * 72, 120, 66, 20, 6);
  }
}

function drawEggStuff(g, boss, clock) {
  // Fried eggs sitting on the ground (they blink before they go).
  for (const f of boss.fried) {
    if (f.age > FRIED_TIME - 2 && Math.floor(clock * 8) % 2 === 0) {
      continue;
    }
    g.fillStyle(0xffffff, 1);
    g.fillEllipse(f.x, f.y - FRIED_THICK / 2, FRIED_HALF * 2, FRIED_THICK + 4);
    g.fillEllipse(f.x - 8, f.y - FRIED_THICK / 2 - 2, FRIED_HALF * 1.2, FRIED_THICK + 4);
    g.fillStyle(0xffb020, 1);
    g.fillEllipse(f.x + 2, f.y - FRIED_THICK, 16, 10);
    g.fillStyle(0xffe080, 1);
    g.fillCircle(f.x - 1, f.y - FRIED_THICK - 2, 2.5);
    // Sizzle bubbles.
    g.lineStyle(2, 0xffffff, 0.7);
    const t = (clock * 2 + f.x) % 1;
    g.strokeCircle(f.x - 14 + t * 6, f.y - FRIED_THICK - t * 16, 2 + t * 2);
  }
  // A shadow (and a red X) where the next egg is going to land.
  const aim = boss.aimSpot;
  if (aim) {
    g.fillStyle(0x000000, 0.25);
    g.fillEllipse(aim.x, aim.y - 3, 40, 10);
    g.lineStyle(4, 0xff3030, 0.6 + 0.4 * Math.sin(clock * 20));
    g.lineBetween(aim.x - 10, aim.y - 12, aim.x + 10, aim.y + 2);
    g.lineBetween(aim.x + 10, aim.y - 12, aim.x - 10, aim.y + 2);
  }
  for (const egg of boss.eggs) {
    const ground = boss.eggLanding(egg.x, egg.y);
    const near = Math.max(0.3, 1 - (ground - egg.y) / (TILE * 8));
    g.fillStyle(0x000000, 0.3 * near);
    g.fillEllipse(egg.x, ground - 3, 40 * near, 10 * near);
    drawEgg(g, egg.x, egg.y, egg.fried, clock);
  }
  for (const b of boss.blasts) {
    const k = b.age / BLAST_TIME;
    const r = (b.small ? 24 : BLAST_RADIUS) * (0.5 + k);
    g.fillStyle(0xff8a1a, 0.7 * (1 - k));
    g.fillCircle(b.x, b.y, r);
    g.fillStyle(0xffe066, 0.9 * (1 - k));
    g.fillCircle(b.x, b.y, r * 0.55);
    g.fillStyle(0xffffff, 0.6 * (1 - k));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      g.fillCircle(b.x + Math.cos(a) * r, b.y + Math.sin(a) * r, 4);
    }
  }
}

/** An egg: explosive ones have red stripes and a fizzing fuse; fried ones are just eggs. */
function drawEgg(g, x, y, fried, clock) {
  g.fillStyle(0xfff8ee, 1);
  g.fillEllipse(x, y, EGG_RADIUS * 1.7, EGG_RADIUS * 2.1);
  if (fried) {
    g.fillStyle(0xffd060, 0.8);
    g.fillCircle(x + 3, y + 3, 5);
    return;
  }
  g.fillStyle(0xe83a3a, 1);
  g.fillRect(x - EGG_RADIUS * 0.8, y - 2, EGG_RADIUS * 1.6, 5);
  g.lineStyle(2, 0x4a3a2a, 1);
  g.lineBetween(x, y - EGG_RADIUS, x + 4, y - EGG_RADIUS - 7);
  g.fillStyle(Math.floor(clock * 20) % 2 ? 0xffe066 : 0xff6a1a, 1);
  g.fillCircle(x + 4, y - EGG_RADIUS - 8, 3);
}

/** The bird itself: scruffy, singed and grumpy, with a frying pan on its back. */
function drawBird(g, boss, clock) {
  const x = boss.x;
  const y = boss.y;
  const face = boss.state === 'perch' || boss.state === 'intro' ? -1 : boss.dir;
  const down = boss.state === 'crushed' || boss.state === 'defeated';
  if (down) {
    drawSquashed(g, boss, clock);
    return;
  }
  const tumbling = boss.state === 'tumble';
  const flap = boss.state === 'perch' ? 0.2 : Math.sin(clock * (tumbling ? 30 : 12));
  const tilt = tumbling ? Math.sin(clock * 20) * 0.4 : 0;
  const w = BIRD_WIDTH;
  const h = BIRD_HEIGHT;
  // Wings.
  g.fillStyle(0x9a4a1e, 1);
  for (const side of [-1, 1]) {
    const tipX = x + side * w * 0.55;
    const tipY = y - h * 0.2 - flap * h * 0.5;
    g.fillTriangle(x + side * w * 0.15, y - h * 0.25, x + side * w * 0.2, y + h * 0.15, tipX, tipY);
  }
  // Tail feathers (singed at the tips).
  g.fillStyle(0x7a3a16, 1);
  g.fillTriangle(
    x - face * w * 0.35,
    y,
    x - face * w * 0.62,
    y - h * 0.3,
    x - face * w * 0.6,
    y + h * 0.15
  );
  g.fillStyle(0x2a2a2a, 1);
  g.fillCircle(x - face * w * 0.6, y - h * 0.25, 5);
  // Body.
  g.fillStyle(0xd86a2a, 1);
  g.fillEllipse(x, y + tilt * 10, w * 0.75, h * 0.85);
  g.fillStyle(0xf0a060, 1);
  g.fillEllipse(x + face * 6, y + h * 0.12, w * 0.4, h * 0.45);
  // Singe marks.
  g.fillStyle(0x3a2a20, 0.6);
  g.fillCircle(x - face * 18, y - 8, 6);
  g.fillCircle(x + face * 4, y + 14, 4);
  if (boss.armor) {
    // A shiny chest plate with rivets.
    g.fillStyle(STEEL, 1);
    g.fillRoundedRect(x + face * 4 - 22, y - 6, 44, 30, 8);
    g.fillStyle(STEEL_LIGHT, 1);
    g.fillRect(x + face * 4 - 16, y - 2, 8, 20);
    g.fillStyle(STEEL_DARK, 1);
    for (const [dx, dy] of [
      [-16, 0],
      [16, 0],
      [-16, 18],
      [16, 18],
    ]) {
      g.fillCircle(x + face * 4 + dx, y + dy, 2.5);
    }
  }
  // Legs, tucked up.
  g.lineStyle(4, 0xe0a020, 1);
  g.lineBetween(x - 10, y + h * 0.4, x - 14, y + h * 0.55);
  g.lineBetween(x + 10, y + h * 0.4, x + 14, y + h * 0.55);
  // Head, with a scruffy crest.
  const hx = x + face * w * 0.38;
  const hy = y - h * 0.22;
  g.fillStyle(0xd86a2a, 1);
  g.fillCircle(hx, hy, 20);
  g.fillStyle(0x3a2a20, 1);
  g.fillTriangle(hx - 6, hy - 16, hx, hy - 32, hx + 4, hy - 16);
  g.fillTriangle(hx, hy - 16, hx + face * 10, hy - 30, hx + face * 8, hy - 14);
  // Beak.
  g.fillStyle(0xffc020, 1);
  const open = boss.state === 'windup' || boss.state === 'intro' ? 8 : 2;
  g.fillTriangle(hx + face * 14, hy - 4, hx + face * 36, hy + 2, hx + face * 14, hy + 4);
  g.fillTriangle(hx + face * 14, hy + 4, hx + face * 30, hy + 4 + open, hx + face * 14, hy + 8);
  // Eyes: closed while it naps, angry while it fights, spinning while it tumbles.
  if (boss.state === 'perch') {
    g.lineStyle(3, 0x2a1a10, 1);
    g.lineBetween(hx + face * 2, hy - 4, hx + face * 12, hy - 4);
    const z = (clock * 0.8) % 1;
    g.lineStyle(3, 0x2a1a10, 0.7 * (1 - z));
    const zx = hx + 10 + z * 14;
    const zy = hy - 30 - z * 26;
    g.lineBetween(zx, zy, zx + 8, zy);
    g.lineBetween(zx + 8, zy, zx, zy + 8);
    g.lineBetween(zx, zy + 8, zx + 8, zy + 8);
  } else if (tumbling) {
    g.lineStyle(3, 0x2a1a10, 1);
    g.beginPath();
    g.arc(hx + face * 7, hy - 4, 5, clock * 10, clock * 10 + Math.PI * 1.5);
    g.strokePath();
  } else {
    g.fillStyle(0xffffff, 1);
    g.fillCircle(hx + face * 7, hy - 4, 7);
    g.fillStyle(0x1a1010, 1);
    g.fillCircle(hx + face * 9, hy - 3, 3.5);
    g.lineStyle(4, 0x2a1a10, 1);
    g.lineBetween(hx, hy - 14, hx + face * 14, hy - 9);
  }
  if (boss.helmet) {
    // A motorcycle helmet: a red dome with a white stripe and a visor.
    g.fillStyle(0xe8303a, 1);
    g.beginPath();
    g.arc(hx, hy - 2, 23, Math.PI, 0);
    g.closePath();
    g.fillPath();
    g.fillStyle(0xffffff, 1);
    g.fillRect(hx - 4, hy - 25, 8, 22);
    g.fillStyle(0x2a3a5a, 0.7);
    g.fillRoundedRect(hx + face * 2 - 12, hy - 8, 24, 8, 3);
  }
  drawPan(g, boss, clock);
}

/** The frying pan on its back: cool and black, glowing orange as a warning, or red hot. */
function drawPan(g, boss, clock) {
  const pan = boss.pan;
  const cx = (pan.left + pan.right) / 2;
  const state = boss.panState;
  const back = boss.state === 'perch' || boss.state === 'intro' ? 1 : -boss.dir;
  if (state !== 'cool') {
    const hot = state === 'hot';
    const pulse = 0.5 + 0.5 * Math.sin(clock * (hot ? 18 : 8));
    g.fillStyle(hot ? 0xff2a1a : 0xff9a2a, (hot ? 0.45 : 0.25) + 0.25 * pulse);
    g.fillEllipse(cx, pan.bottom - PAN_HALF * 0.3, PAN_HALF * 2.8, PAN_HALF * 1.6);
  }
  // The handle, sticking out behind.
  g.fillStyle(0x3a2a20, 1);
  g.fillRoundedRect(back > 0 ? pan.right - 4 : pan.left - 56, pan.top + 6, 60, 10, 5);
  // The pan.
  const color = state === 'hot' ? 0xb02a1a : state === 'warm' ? 0x6a3a1a : 0x2a2a30;
  g.fillStyle(color, 1);
  g.fillPoints(
    [
      { x: pan.left - 6, y: pan.top },
      { x: pan.right + 6, y: pan.top },
      { x: pan.right - 6, y: pan.bottom },
      { x: pan.left + 6, y: pan.bottom },
    ],
    true
  );
  g.fillStyle(0x55555e, 1);
  g.fillRect(pan.left - 6, pan.top - 3, pan.right - pan.left + 12, 5);
  if (state === 'warm' || state === 'hot') {
    // Steam (and sizzling sparks when it's hot).
    for (let i = 0; i < 4; i++) {
      const t = (clock * 1.5 + i / 4) % 1;
      g.fillStyle(0xffffff, 0.5 * (1 - t));
      g.fillCircle(
        pan.left + 12 + i * 26 + Math.sin(t * 6 + i) * 6,
        pan.top - 6 - t * 40,
        6 + t * 6
      );
    }
    if (state === 'hot') {
      g.fillStyle(0xffe066, 1);
      for (let i = 0; i < 5; i++) {
        g.fillCircle(
          pan.left + hash(i, Math.floor(clock * 10)) * (pan.right - pan.left),
          pan.top - hash(Math.floor(clock * 10), i) * 14,
          2
        );
      }
    }
  }
}

/** Squashed flat under its own frying pan, with stars going around. */
function drawSquashed(g, boss, clock) {
  const x = boss.x;
  const floor = boss.floorY;
  g.fillStyle(0xd86a2a, 1);
  g.fillEllipse(x, floor - 10, BIRD_WIDTH * 0.95, 22);
  g.fillStyle(0x9a4a1e, 1);
  g.fillTriangle(
    x - BIRD_WIDTH * 0.45,
    floor - 10,
    x - BIRD_WIDTH * 0.7,
    floor - 4,
    x - BIRD_WIDTH * 0.4,
    floor
  );
  g.fillTriangle(
    x + BIRD_WIDTH * 0.45,
    floor - 10,
    x + BIRD_WIDTH * 0.7,
    floor - 4,
    x + BIRD_WIDTH * 0.4,
    floor
  );
  g.fillStyle(0xffc020, 1);
  g.fillTriangle(x + 30, floor - 14, x + 54, floor - 8, x + 30, floor - 4);
  // The upside-down frying pan on top of it.
  g.fillStyle(0x2a2a30, 1);
  g.fillPoints(
    [
      { x: x - PAN_HALF + 4, y: floor - 46 },
      { x: x + PAN_HALF - 4, y: floor - 46 },
      { x: x + PAN_HALF + 8, y: floor - 18 },
      { x: x - PAN_HALF - 8, y: floor - 18 },
    ],
    true
  );
  g.fillStyle(0x55555e, 1);
  g.fillRect(x - PAN_HALF - 8, floor - 20, PAN_HALF * 2 + 16, 5);
  g.fillStyle(0x3a2a20, 1);
  g.fillRoundedRect(x + PAN_HALF, floor - 42, 56, 10, 5);
  if (boss.helmet) {
    g.fillStyle(0xe8303a, 1);
    g.fillEllipse(x + 22, floor - 16, 30, 14);
  }
  // Stars spinning around (X eyes once it's beaten).
  if (boss.defeated) {
    g.lineStyle(3, 0x2a1a10, 1);
    g.lineBetween(x + 16, floor - 16, x + 24, floor - 8);
    g.lineBetween(x + 24, floor - 16, x + 16, floor - 8);
  }
  for (let i = 0; i < 4; i++) {
    const a = clock * 4 + (i * Math.PI) / 2;
    g.fillStyle(0xffe066, 1);
    g.fillCircle(x + Math.cos(a) * 44, floor - 58 + Math.sin(a) * 10, 5);
  }
}

// --------------------------------------------------------------- Slime Jet

/** Slime Jet: a little jetpack on the slime, spraying slime down while it flies. */
export function drawSlimeJet(g, jet, clock) {
  if (!jet.active) {
    return;
  }
  const x = jet.x;
  const y = jet.y;
  // It blinks in its last 3 seconds, so you know it's wearing off.
  const fading = jet.timeLeft < 3 && Math.floor(clock * 8) % 2 === 0;
  const alpha = fading ? 0.45 : 1;
  // The spray of slime coming out the bottom.
  const len = 14 + 46 * jet.spray;
  for (const side of [-1, 1]) {
    const nx = x + side * 17;
    const ny = y + 10;
    g.fillStyle(0x55e05a, 0.55 * alpha);
    g.fillTriangle(nx - 6, ny, nx + 6, ny, nx + Math.sin(clock * 40 + side) * 3, ny + len);
    g.fillStyle(0xc8ffb0, 0.8 * alpha);
    for (let k = 0; k < 3; k++) {
      const t = (clock * 4 + k / 3 + (side > 0 ? 0.5 : 0)) % 1;
      g.fillCircle(nx + Math.sin(k * 3 + clock * 10) * 4, ny + t * len, 3 * (1 - t) + 1);
    }
  }
  // Two little silver tanks behind the slime.
  for (const side of [-1, 1]) {
    g.fillStyle(STEEL, alpha);
    g.fillRoundedRect(x + side * 17 - 6, y - 14, 12, 26, 5);
    g.fillStyle(0xff4a3a, alpha);
    g.fillRect(x + side * 17 - 6, y - 6, 12, 4);
  }
}

/** A giant slime shot, flying (or going splat). */
export function drawGiantShot(g, b) {
  const r = b.r;
  if (b.state === 'splat') {
    g.fillStyle(0x55e05a, 0.8);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      g.fillCircle(b.x + Math.cos(a) * r, b.y + Math.sin(a) * r, r * 0.45);
    }
    return;
  }
  g.fillStyle(0x55e05a, 0.85);
  g.fillCircle(b.x, b.y, r);
  g.lineStyle(3, 0x1f8f35, 0.9);
  g.strokeCircle(b.x, b.y, r);
  g.fillStyle(0xffffff, 0.55);
  g.fillCircle(b.x - r * 0.3, b.y - r * 0.35, r * 0.25);
  // A little trail.
  g.fillStyle(0x55e05a, 0.4);
  g.fillCircle(b.x - b.vx * 0.02, b.y - b.vy * 0.02, r * 0.6);
}
