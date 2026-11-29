import { GAME_HEIGHT, GAME_WIDTH, TILE } from '../logic/constants.js';
import { TileKind, tileAt } from '../logic/level.js';
import {
  BOULDER_RADIUS,
  BOULDER_SMASH,
  DART_LENGTH,
  MUMMY_HALF,
  MUMMY_HEIGHT,
  SAND_HALF,
  torchSpots,
} from '../logic/pyramid.js';
import { drawHieroglyph, drawSandstone } from './theme.js';

// Drawing for the Pyramid: mummies, scarab beetles, rolling boulders, dart
// traps and their darts, sandfalls, secret doors with their buttons and
// levers, sliding stone blocks, flickering torches, torch fire, and the
// ceiling caving in when the pyramid collapses.

const SAND = 0xe2bd72;
const SAND_DARK = 0xb08840;
const SAND_LIGHT = 0xf6dca0;
const BANDAGE = 0xe8e0c8;
const BANDAGE_DARK = 0xb8ae92;
const STONE = 0x9a8a72;
const STONE_DARK = 0x6a5a46;
const GOLD = 0xf0c040;

// A tiny repeatable random number, so things don't jump around between frames.
function hash(a, b) {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

// ------------------------------------------------------------------ tiles

/** Pyramid tiles drawn every frame: secret doors and sliding stone blocks. */
export function drawPyramidTiles(g, pyramid, sky) {
  for (const d of pyramid.doors) {
    if (d.state !== 'open') {
      drawSecretDoor(g, pyramid.level, d);
    }
  }
  for (const island of sky.islands) {
    if (island.stone) {
      drawStoneBlock(g, island);
    }
  }
}

/**
 * A secret door looks just like the wall (with a thin seam around it, if you
 * look closely, and a little carved eye). Opening, it slides up into the
 * ceiling.
 */
function drawSecretDoor(g, level, d) {
  const left = d.c0 * TILE;
  const top = d.r0 * TILE;
  const w = (d.c1 - d.c0 + 1) * TILE;
  const h = (d.r1 - d.r0 + 1) * TILE;
  const lift = d.slide * h;
  if (d.slide <= 0) {
    for (const c of d.cells) {
      drawSandstone(g, level, c.col, c.row, c.col * TILE, c.row * TILE);
    }
  } else {
    // Sliding up: the bottom edge rises, with dust falling off it.
    const shake = d.state === 'opening' ? (Math.random() - 0.5) * 3 : 0;
    g.fillStyle(SAND, 1);
    g.fillRect(left + shake, top, w, h - lift);
    g.lineStyle(2, SAND_DARK, 0.9);
    for (let y = top + TILE - (((lift % TILE) + TILE) % TILE); y < top + h - lift; y += TILE) {
      if (y > top) {
        g.lineBetween(left + shake, y, left + w + shake, y);
      }
    }
    g.fillStyle(SAND_DARK, 1);
    g.fillRect(left + shake, top + h - lift - 6, w, 6);
    g.fillStyle(SAND_LIGHT, 0.8);
    for (let i = 0; i < 6; i++) {
      const fx = left + hash(i, d.c0) * w;
      const fy = top + h - lift + ((d.slide * 400 + i * 37) % 60);
      g.fillCircle(fx, fy, 2);
    }
  }
  g.lineStyle(1.5, 0x8a6430, 0.55);
  g.strokeRect(left + 2, top + 2, w - 4, h - lift - 4);
  if (h - lift > TILE * 0.8) {
    drawHieroglyph(g, 0, left + w / 2 - 12, top + 10, 24, 0x7a5426, 0.7, 2);
  }
}

/** A sliding stone block: a big carved block of sandstone with a gold band. */
function drawStoneBlock(g, island) {
  const w = island.width * TILE;
  const { x, y } = island;
  g.fillStyle(STONE_DARK, 1);
  g.fillRect(x, y, w, TILE);
  g.fillStyle(SAND, 1);
  g.fillRect(x + 2, y + 2, w - 4, TILE - 6);
  g.fillStyle(SAND_LIGHT, 1);
  g.fillRect(x + 2, y + 2, w - 4, 5);
  g.fillStyle(GOLD, 1);
  g.fillRect(x + 2, y + TILE - 16, w - 4, 5);
  for (let k = 0; k < island.width; k++) {
    drawHieroglyph(g, k + 2, x + k * TILE + 12, y + 8, 22, 0x8a6430, 0.9, 2);
  }
}

// --------------------------------------------------------- behind the slime

/** Things behind the slime: torches, dart holes, buttons and levers, scarabs. */
export function drawPyramidBehind(g, pyramid, clock) {
  if (pyramid.decor) {
    pyramid.torches = pyramid.torches || torchSpots(pyramid.level);
    pyramid.torches.forEach((t, i) => drawTorch(g, t, clock, i));
  }
  for (const d of pyramid.darts) {
    drawDartHole(g, d, clock);
  }
  for (const d of pyramid.doors) {
    if (d.kind === 'lever') {
      drawLever(g, pyramid.level, d);
    } else {
      drawButton(g, d, clock);
    }
  }
  for (const s of pyramid.sandfalls) {
    drawSandCrack(g, s, clock);
  }
  for (const s of pyramid.scarabs) {
    drawScarab(g, s, clock);
  }
}

/** A flickering torch in a bracket on the wall, with a warm glow around it. */
function drawTorch(g, t, clock, i) {
  const flick = Math.sin(clock * 13 + i * 2.1) * 0.5 + Math.sin(clock * 7.3 + i) * 0.5;
  g.fillStyle(0xffa040, 0.08 + flick * 0.02);
  g.fillCircle(t.x, t.y - 6, 70 + flick * 6);
  g.fillStyle(0xffc060, 0.1);
  g.fillCircle(t.x, t.y - 6, 36);
  g.fillStyle(0x5a3a1a, 1);
  g.fillRect(t.x - 3, t.y, 6, 20);
  g.fillStyle(0x3a2a1a, 1);
  g.fillRect(t.x - 7, t.y - 2, 14, 6);
  g.fillStyle(0xff6a1a, 1);
  g.fillEllipse(t.x, t.y - 10 - flick * 2, 14, 22 + flick * 4);
  g.fillStyle(0xffd040, 1);
  g.fillEllipse(t.x, t.y - 7 - flick, 7, 12 + flick * 2);
}

/** A hole in the wall: dark, glowing red when it's about to shoot. */
function drawDartHole(g, d, clock) {
  const { x, y } = d.hole;
  // A carved face around the hole (a little stone snake head).
  g.fillStyle(SAND_DARK, 1);
  g.fillCircle(x - d.dx * 6, y - d.dy * 6, 12);
  g.fillStyle(0x1a1008, 1);
  g.fillCircle(x - d.dx * 4, y - d.dy * 4, 6);
  if (d.state === 'warn') {
    const pulse = 0.5 + Math.sin(clock * 30) * 0.5;
    g.fillStyle(0xff2a10, 0.5 + pulse * 0.5);
    g.fillCircle(x - d.dx * 4, y - d.dy * 4, 5);
    g.fillStyle(0xff4020, 0.18);
    g.fillCircle(x, y, 22 + pulse * 6);
  }
}

/** A gold scarab button on the floor (pressed down flat once it's used). */
function drawButton(g, d, clock) {
  const pressed = d.state !== 'shut';
  const y = (d.row + 1) * TILE;
  const h = pressed ? 4 : 10;
  g.fillStyle(STONE_DARK, 1);
  g.fillRect(d.x - 18, y - 4, 36, 4);
  g.fillStyle(pressed ? 0xb08a30 : GOLD, 1);
  g.fillRoundedRect(d.x - 14, y - 4 - h, 28, h, 4);
  if (!pressed) {
    // A little glint so you notice it.
    const glint = Math.max(0, Math.sin(clock * 2.5));
    g.fillStyle(0xffffff, 0.6 * glint);
    g.fillCircle(d.x - 6, y - 10, 2.5);
    g.fillStyle(0x6a4a10, 1);
    g.fillEllipse(d.x, y - 9, 12, 6);
  }
}

/** A lever on the wall: up while the door is shut, pulled down once it opens. */
function drawLever(g, level, d) {
  const side = tileAt(level, d.col - 1, d.row) !== TileKind.EMPTY ? -1 : 1;
  const bx = side < 0 ? d.col * TILE + 6 : (d.col + 1) * TILE - 6;
  const by = d.y;
  const pulled = d.state !== 'shut';
  const angle = pulled ? Math.PI * 0.25 : -Math.PI * 0.25;
  const hx = bx - side * Math.cos(angle) * 26;
  const hy = by + Math.sin(angle) * 26;
  g.lineStyle(6, 0x6a4420, 1);
  g.lineBetween(bx, by, hx, hy);
  g.fillStyle(pulled ? 0xb08a30 : GOLD, 1);
  g.fillCircle(hx, hy, 7);
  g.fillStyle(STONE_DARK, 1);
  g.fillRect(bx - 6, by - 10, 12, 20);
}

/** Where a sandfall comes out: a crack in the ceiling, and a pile of sand on the floor. */
function drawSandCrack(g, s, clock) {
  g.fillStyle(0x3a2410, 1);
  g.fillRect(s.x - SAND_HALF, s.top - 3, SAND_HALF * 2, 6);
  g.fillStyle(SAND, 1);
  g.fillEllipse(s.x, s.bottom, SAND_HALF * 3.4, 18);
  if (s.state === 'warn') {
    // A trickle of grains: it's about to pour!
    g.fillStyle(SAND_LIGHT, 1);
    for (let i = 0; i < 8; i++) {
      const fy = s.top + ((clock * 260 + i * 53) % (s.bottom - s.top));
      g.fillCircle(s.x + Math.sin(i * 3.1) * 5, fy, 2);
    }
    g.fillRect(s.x - 2, s.top, 4, 18);
  }
}

/** A scarab beetle: shiny blue-green with a gold edge, scuttling on six little legs. */
function drawScarab(g, s, clock) {
  const size = 1 - s.hide;
  if (s.hide > 0) {
    // The crack it's hiding in.
    g.lineStyle(3, 0x2a1808, 1);
    g.lineBetween(s.x - 12, s.y + 6, s.x - 3, s.y + 2);
    g.lineBetween(s.x - 3, s.y + 2, s.x + 4, s.y + 6);
    g.lineBetween(s.x + 4, s.y + 6, s.x + 12, s.y + 3);
  }
  if (size <= 0.05) {
    // Hidden... but its eyes peek out.
    g.fillStyle(0xffe060, 0.8 + Math.sin(clock * 4) * 0.2);
    g.fillCircle(s.x - 3, s.y + 3, 1.5);
    g.fillCircle(s.x + 3, s.y + 3, 1.5);
    return;
  }
  const face = s.dir || 1;
  const y = s.y + (1 - size) * 6;
  g.lineStyle(2, 0x1a1a1a, 1);
  for (let k = -1; k <= 1; k++) {
    const wiggle = Math.sin(s.legs + k * 2) * 3 * size;
    g.lineBetween(s.x + k * 5 * size, y, s.x + k * 6 * size + wiggle, y + 6);
  }
  g.fillStyle(0x1e5a5a, 1);
  g.fillEllipse(s.x, y - 2, 20 * size, 13 * size);
  g.fillStyle(0x2aa08a, 1);
  g.fillEllipse(s.x - face * 2, y - 4, 12 * size, 6 * size);
  g.lineStyle(1.5, GOLD, 0.9);
  g.strokeEllipse(s.x, y - 2, 20 * size, 13 * size);
  g.lineBetween(s.x, y - 8 * size, s.x, y + 4 * size);
  g.fillStyle(0x1a1a1a, 1);
  g.fillCircle(s.x + face * 10 * size, y - 1, 4 * size);
}

// ----------------------------------------------------- in front of the slime

/** Things in front of the slime: torch fire, sandfalls, boulders, darts and mummies. */
export function drawPyramidOver(g, pyramid, clock) {
  if (pyramid.decor) {
    drawTorchFire(g, pyramid, clock);
  }
  for (const s of pyramid.sandfalls) {
    if (s.state === 'on') {
      drawSandfall(g, s, clock);
    }
  }
  for (const b of pyramid.boulders) {
    drawBoulder(g, b, clock);
  }
  for (const d of pyramid.darts) {
    for (const f of d.flying) {
      drawDart(g, d, f);
    }
  }
  for (const m of pyramid.mummies) {
    drawMummy(g, m, clock);
  }
}

/** In the pyramid, lava is torch fire: flames dance up out of it. */
function drawTorchFire(g, pyramid, clock) {
  const level = pyramid.level;
  if (!pyramid.fires) {
    pyramid.fires = [];
    for (let row = 0; row < level.height; row++) {
      for (let col = 0; col < level.width; col++) {
        if (
          tileAt(level, col, row) === TileKind.LAVA &&
          tileAt(level, col, row - 1) !== TileKind.LAVA
        ) {
          pyramid.fires.push({ x: col * TILE, y: row * TILE + 8, col });
        }
      }
    }
  }
  for (const f of pyramid.fires) {
    for (let k = 0; k < 3; k++) {
      const fx = f.x + 8 + k * 16;
      const h = 22 + Math.sin(clock * 9 + f.col * 1.7 + k * 2.3) * 8;
      g.fillStyle(0xff5a10, 0.9);
      g.fillTriangle(fx - 9, f.y + 6, fx + 9, f.y + 6, fx, f.y - h);
      g.fillStyle(0xffd040, 0.95);
      g.fillTriangle(fx - 5, f.y + 6, fx + 5, f.y + 6, fx, f.y - h * 0.55);
    }
  }
}

/** Sand pouring down from the ceiling, with a puff where it lands. */
function drawSandfall(g, s, clock) {
  const h = s.bottom - s.top;
  g.fillStyle(SAND, 0.95);
  g.fillRect(s.x - SAND_HALF, s.top, SAND_HALF * 2, h);
  g.fillStyle(SAND_DARK, 0.7);
  for (let k = 0; k < 3; k++) {
    const lx = s.x - SAND_HALF + 6 + k * 10;
    const off = (clock * 300 + k * 40) % 40;
    for (let y = s.top - 40 + off; y < s.bottom; y += 40) {
      g.fillRect(lx, Math.max(s.top, y), 3, 16);
    }
  }
  g.fillStyle(SAND_LIGHT, 0.8);
  for (let i = 0; i < 6; i++) {
    const a = clock * 5 + i;
    g.fillCircle(s.x + Math.sin(a * 1.7) * 26, s.bottom - 6 - Math.abs(Math.sin(a)) * 14, 4);
  }
}

/** A big round boulder, rumbling in its alcove, rolling, or smashing to bits. */
function drawBoulder(g, b, clock) {
  if (b.state === 'smash') {
    const k = 1 - b.timer / BOULDER_SMASH;
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI * (0.1 + 0.8 * hash(i, 3));
      const r = 10 + k * 50;
      g.fillStyle(i % 2 ? STONE : STONE_DARK, 1 - k);
      g.fillCircle(b.x + Math.cos(a) * r, b.y + Math.sin(a) * r + k * k * 40, 7 - k * 3);
    }
    return;
  }
  const shake = b.state === 'warn' ? Math.sin(clock * 50) * 3 : 0;
  const x = b.x + shake;
  const r = BOULDER_RADIUS;
  g.fillStyle(0x000000, 0.25);
  g.fillEllipse(b.x, b.y + r - 2, r * 1.8, 8);
  g.fillStyle(STONE, 1);
  g.fillCircle(x, b.y, r);
  g.fillStyle(0xb8a88e, 1);
  g.fillCircle(x - r * 0.3, b.y - r * 0.3, r * 0.45);
  g.lineStyle(3, STONE_DARK, 1);
  for (let k = 0; k < 3; k++) {
    const a = b.spin + (k * Math.PI * 2) / 3;
    g.lineBetween(
      x + Math.cos(a) * r * 0.25,
      b.y + Math.sin(a) * r * 0.25,
      x + Math.cos(a) * r * 0.85,
      b.y + Math.sin(a) * r * 0.85
    );
  }
  g.strokeCircle(x, b.y, r);
  if (b.state === 'warn') {
    // Dust trickling down: it's coming!
    g.fillStyle(SAND_LIGHT, 0.8);
    for (let i = 0; i < 4; i++) {
      g.fillCircle(
        b.x - r + hash(i, clock | 0) * r * 2,
        b.y - r - 6 + ((clock * 80 + i * 9) % 20),
        2
      );
    }
  }
}

/** A dart flying out of its hole, with a little feather at the back. */
function drawDart(g, d, f) {
  const tail = { x: f.x - d.dx * DART_LENGTH, y: f.y - d.dy * DART_LENGTH };
  g.lineStyle(3, 0x5a3a1a, 1);
  g.lineBetween(tail.x, tail.y, f.x, f.y);
  g.fillStyle(0xc8c8d0, 1);
  g.fillCircle(f.x, f.y, 3);
  g.fillStyle(0xd83a2a, 1);
  const px = -d.dy * 5;
  const py = d.dx * 5;
  g.fillTriangle(
    tail.x,
    tail.y,
    tail.x + d.dx * 8 + px,
    tail.y + d.dy * 8 + py,
    tail.x + d.dx * 8 - px,
    tail.y + d.dy * 8 - py
  );
}

/**
 * A mummy, all wrapped up in bandages with glowing eyes, shuffling along
 * with its arms out in front. Lifting you, its arms go up; dizzy, little
 * stars go round its head.
 */
function drawMummy(g, m, clock) {
  const face = m.dir || 1;
  const bob = m.state === 'walk' ? Math.abs(Math.sin(m.step * 5)) * 3 : 0;
  const sway = m.state === 'dizzy' ? Math.sin(clock * 6) * 4 : 0;
  const x = m.x + sway;
  const foot = m.floor;
  const top = foot - MUMMY_HEIGHT - bob;
  const w = MUMMY_HALF * 2;
  // Legs, shuffling.
  const shuffle = m.state === 'walk' ? Math.sin(m.step * 5) * 4 : 0;
  g.fillStyle(BANDAGE_DARK, 1);
  g.fillRect(x - 11 + shuffle, foot - 22, 9, 22);
  g.fillRect(x + 2 - shuffle, foot - 22, 9, 22);
  // Body and head.
  g.fillStyle(BANDAGE, 1);
  g.fillRoundedRect(x - w / 2, top + 20, w, MUMMY_HEIGHT - 38, 8);
  g.fillCircle(x, top + 13, 13);
  g.lineStyle(2, BANDAGE_DARK, 1);
  for (let y = top + 6; y < foot - 20; y += 7) {
    const tilt = ((y * 7) % 5) - 2;
    g.lineBetween(x - w / 2 + 1, y + tilt, x + w / 2 - 1, y - tilt);
  }
  // A loose bandage end flapping behind it.
  const flap = Math.sin(clock * 6 + m.home) * 4;
  g.lineStyle(4, BANDAGE, 1);
  g.lineBetween(x - face * w * 0.4, top + 30, x - face * (w * 0.4 + 14), top + 40 + flap);
  // Glowing eyes.
  g.fillStyle(0x2a1a0a, 1);
  g.fillRect(x - 10, top + 9, 20, 7);
  g.fillStyle(m.state === 'dizzy' ? 0xffffff : 0x9aff5a, 1);
  g.fillCircle(x - 4 + face * 2, top + 12, 2.5);
  g.fillCircle(x + 4 + face * 2, top + 12, 2.5);
  // Arms: out in front, or up over its head while it holds you.
  g.lineStyle(8, BANDAGE, 1);
  if (m.state === 'lift') {
    g.lineBetween(x - 8, top + 26, x - 10, top - 12);
    g.lineBetween(x + 8, top + 26, x + 10, top - 12);
  } else {
    const reach = m.state === 'walk' ? 22 : 12;
    const droop = m.state === 'walk' ? 0 : 14;
    g.lineBetween(x + face * 4, top + 28, x + face * reach, top + 28 + droop);
    g.lineBetween(x + face * 4, top + 36, x + face * reach, top + 36 + droop);
  }
  if (m.state === 'dizzy') {
    for (let k = 0; k < 3; k++) {
      const a = clock * 5 + (k * Math.PI * 2) / 3;
      drawStar(g, x + Math.cos(a) * 18, top - 6 + Math.sin(a) * 5, 5);
    }
  }
}

function drawStar(g, x, y, r) {
  g.fillStyle(0xffe040, 1);
  g.fillTriangle(x - r, y + r * 0.4, x + r, y + r * 0.4, x, y - r);
  g.fillTriangle(x - r, y - r * 0.3, x + r, y - r * 0.3, x, y + r);
}

// ----------------------------------------------------------- the collapse

/**
 * The pyramid caving in from the top: a mass of tumbling sandstone blocks
 * and rubble down to `pos.y`, with stones and dust falling just below it.
 */
export function drawCollapse(g, pos, level, cam, clock) {
  const left = Math.min(0, cam.scrollX) - TILE;
  const right = Math.max(level.pixelWidth, cam.scrollX + GAME_WIDTH) + TILE;
  const top = Math.min(0, cam.scrollY) - TILE * 2;
  if (pos.y < top) {
    return;
  }
  const bottom = Math.min(pos.y, cam.scrollY + GAME_HEIGHT + TILE * 2);
  g.fillStyle(0x3a2814, 1);
  g.fillRect(left, top, right - left, bottom - top);
  // Jumbled blocks along the bottom edge, tumbling.
  for (let x = left, i = 0; x < right; x += TILE * 0.8, i++) {
    const jag = hash(i, 1) * 26;
    const by = pos.y - jag;
    const a = clock * (hash(i, 2) - 0.5) * 2 + hash(i, 3) * 3;
    const s = 18 + hash(i, 4) * 12;
    const corners = [0, 1, 2, 3].map(k => ({
      x: x + Math.cos(a + (k * Math.PI) / 2) * s,
      y: by + Math.sin(a + (k * Math.PI) / 2) * s,
    }));
    g.fillStyle(i % 3 ? SAND : SAND_DARK, 1);
    g.fillPoints(corners, true);
    g.lineStyle(2, 0x6a4a20, 1);
    g.strokePoints(corners, true);
  }
  // Stones and dust falling out of it.
  for (let i = 0; i < 14; i++) {
    const fx = left + hash(i, 7) * (right - left);
    const fall = (clock * 260 + hash(i, 8) * 200) % 200;
    g.fillStyle(STONE, 1 - fall / 200);
    g.fillCircle(fx, pos.y + fall, 4 + hash(i, 9) * 4);
  }
  g.fillStyle(SAND_LIGHT, 0.25);
  g.fillRect(left, pos.y, right - left, 26);
}
