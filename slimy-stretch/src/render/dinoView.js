import { END_RADIUS, TILE } from '../logic/constants.js';
import { isSolidKind, TileKind, tileAt } from '../logic/level.js';
import {
  FERN_SINK,
  GEYSER_HALF,
  GEYSER_REACH,
  STOMPER_HALF,
  STOMPER_HEIGHT,
  touchingTar,
} from '../logic/dino.js';

// Drawing for Dinosaur Valley: bubbling tar pits, geysers, giant ferns that
// bend and spring back, friendly long-neck dinosaurs and big stomping ones.

const TAR = 0x15110f;
const TAR_SHINE = 0x4a4048;
const LEAF = 0x3f9a3a;
const LEAF_LIGHT = 0x7ccc52;
const STALK = 0x5a7a2a;
const NECK = 0x6aa88a;
const NECK_DARK = 0x4a8068;
const NECK_BELLY = 0xbfe0b0;
const STOMPER = 0xc0602e;
const STOMPER_DARK = 0x8a3e1a;
const STOMPER_BELLY = 0xf0c080;
const WATER = 0xbfeaff;
const WATER_DARK = 0x6ab8e8;

// A tiny repeatable random number, so things don't jump around between frames.
function hash(a, b) {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

/** The first row at or below `row` in column `col` that's solid (or water, or lava). */
function groundBelow(level, col, row) {
  let r = row;
  while (r < level.height) {
    const k = tileAt(level, col, r);
    if (isSolidKind(k) || k === TileKind.WATER || k === TileKind.LAVA) {
      return r;
    }
    r++;
  }
  return level.height;
}

// ------------------------------------------------------------------ tiles

/** Dinosaur Valley things drawn every frame behind the slime, with the tiles. */
export function drawDinoTiles(g, dino, sky, clock) {
  for (const pit of dino.level.tarPits) {
    drawTarPit(g, pit, clock);
  }
  for (const f of dino.ferns) {
    drawFern(g, dino.level, f, clock);
  }
  for (const island of sky.islands) {
    if (island.longNeck) {
      drawLongNeck(g, dino.level, island, clock);
    }
  }
}

/** A pit of sticky black tar, shiny on top, with bubbles slowly popping. */
function drawTarPit(g, pit, clock) {
  const left = pit.col * TILE;
  const top = pit.row * TILE;
  const w = pit.width * TILE;
  const h = pit.depth * TILE;
  g.fillStyle(TAR, 1);
  g.fillRect(left, top + 4, w, h - 4);
  g.fillRoundedRect(left, top, w, 12, 5);
  // A gooey shine along the top.
  g.fillStyle(TAR_SHINE, 0.8);
  g.fillRoundedRect(left + 6, top + 3, w - 12, 4, 2);
  g.fillStyle(0x6a4a7a, 0.35);
  g.fillEllipse(left + w * 0.3, top + 14, w * 0.3, 6);
  // Bubbles that swell up and pop.
  for (let i = 0; i < pit.width * 2; i++) {
    const period = 2.2 + hash(i, pit.col) * 1.6;
    const t = (clock + hash(pit.col, i) * period) % period;
    const grow = t / period;
    const bx = left + 10 + hash(i, pit.row) * (w - 20);
    if (grow < 0.85) {
      const r = 2 + grow * 6;
      g.fillStyle(0x2a2226, 1);
      g.fillCircle(bx, top + 4 - r * 0.4, r);
      g.lineStyle(1.5, 0x6a5a66, 0.9);
      g.strokeCircle(bx, top + 4 - r * 0.4, r);
      g.fillStyle(0xffffff, 0.5);
      g.fillCircle(bx - r * 0.35, top + 4 - r * 0.8, r * 0.25);
    } else {
      // Pop! A little ring of splashes.
      g.lineStyle(1.5, 0x6a5a66, 1 - (grow - 0.85) / 0.15);
      g.strokeEllipse(bx, top + 4, 22 * (grow - 0.6), 6);
    }
  }
}

/**
 * A giant fern: a curving stalk from the ground up to a big leaf made of lots
 * of leaflets. It bends down under you, and waves about after it flings you.
 */
function drawFern(g, level, f, clock) {
  const left = f.col * TILE;
  const right = (f.col + f.width) * TILE;
  const top = f.row * TILE;
  const ground = groundBelow(level, Math.floor(f.x / TILE), f.row + 1) * TILE;
  // The leaf droops more toward its ends, and sways a little in the breeze.
  const sway = Math.sin(clock * 1.5 + f.col) * 1.5;
  const sag = t => f.bend * FERN_SINK * (0.4 + 0.6 * Math.abs(t - 0.5) * 2) + sway * (t - 0.5);
  // The stalk, with two more big fronds drooping out to the sides.
  const stalkTop = { x: f.x + 4, y: top + 10 + sag(0.5) };
  for (const side of [-1, 1]) {
    const from = { x: f.x + side * 2, y: (ground + stalkTop.y) / 2 };
    for (let k = 1; k <= 6; k++) {
      const t = k / 6;
      const px = from.x + side * t * TILE * 1.1;
      const py = from.y - Math.sin(t * Math.PI) * 18 + t * 20;
      g.fillStyle(k % 2 ? LEAF : LEAF_LIGHT, 0.9);
      g.fillEllipse(px, py - 7, 9, 18 * (1 - t * 0.5));
      g.lineStyle(3, STALK, 1);
      g.lineBetween(from.x + side * (t - 1 / 6) * TILE * 1.1, py - 2, px, py);
    }
  }
  g.lineStyle(11, STALK, 1);
  g.lineBetween(f.x, ground, stalkTop.x, stalkTop.y);
  g.lineStyle(4, 0x8aa84a, 1);
  g.lineBetween(f.x - 2, ground, stalkTop.x - 2, stalkTop.y + 2);
  // The big leaf: a midrib across it, with long leaflets along both sides.
  const steps = f.width * 5;
  let prev = null;
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    const p = { x: left - 10 + (right - left + 20) * t, y: top + 6 + sag(t) };
    if (prev) {
      g.lineStyle(5, STALK, 1);
      g.lineBetween(prev.x, prev.y, p.x, p.y);
    }
    const size = 20 * (1 - Math.abs(t - 0.5) * 0.8);
    g.fillStyle(k % 2 ? LEAF : LEAF_LIGHT, 1);
    g.fillEllipse(p.x, p.y - size * 0.6, 11, size * 1.5);
    g.fillStyle(k % 2 ? LEAF_LIGHT : LEAF, 1);
    g.fillEllipse(p.x + 3, p.y + size * 0.5, 10, size * 1.2);
    prev = p;
  }
  // Little arrows show you can come up through it.
  g.fillStyle(0xffffff, 0.35);
  g.fillTriangle(f.x, top + 16, f.x - 6, top + 24 + sag(0.5), f.x + 6, top + 24 + sag(0.5));
}

/**
 * A friendly long-neck dinosaur. Its back is the floating island you ride
 * on; its long neck stretches up in front, and its legs reach down to the
 * ground (or wade into the water).
 */
function drawLongNeck(g, level, island, clock) {
  const w = island.width * TILE;
  const x0 = island.x;
  const top = island.y;
  const target = island.dir > 0 ? island.to : island.from;
  if (target.x !== island.x) {
    island.facing = target.x > island.x ? 1 : -1;
  }
  const face = island.facing || (island.to.x >= island.from.x ? 1 : -1);
  const cx = x0 + w / 2;
  const row = Math.round(top / TILE);
  const ground = groundBelow(level, Math.floor(cx / TILE), row + 1) * TILE;
  const bodyH = TILE * 1.35;
  // Legs, walking along (they swing as it goes).
  const step = island.x / 14;
  const legs = [-0.32, -0.16, 0.18, 0.34];
  legs.forEach((at, i) => {
    const lx = cx + at * w;
    const swing = Math.sin(step + i * Math.PI * 0.5) * 6;
    g.lineStyle(19, i % 2 ? NECK_DARK : NECK, 1);
    g.lineBetween(lx, top + bodyH * 0.6, lx + swing, ground - 4);
    g.fillStyle(NECK_DARK, 1);
    g.fillEllipse(lx + swing, ground - 4, 20, 9);
  });
  // A long tapering tail behind.
  const back = cx - face * w * 0.45;
  g.fillStyle(NECK, 1);
  g.fillTriangle(back, top + 10, back, top + bodyH * 0.7, back - face * TILE * 1.6, top + bodyH);
  // The big round body, with a lighter tummy and spots.
  g.fillStyle(NECK, 1);
  g.fillEllipse(cx, top + bodyH * 0.5, w * 1.05, bodyH);
  g.fillStyle(NECK_BELLY, 1);
  g.fillEllipse(cx, top + bodyH * 0.72, w * 0.8, bodyH * 0.45);
  g.fillStyle(NECK_DARK, 0.7);
  for (let i = 0; i < 4; i++) {
    g.fillCircle(cx + (i - 1.5) * w * 0.2, top + 10 + (i % 2) * 6, 5);
  }
  // A flat patch on its back to ride on.
  g.fillStyle(0x8ac8a8, 1);
  g.fillRoundedRect(x0 + 4, top - 2, w - 8, 8, 4);
  // The long neck curving up in front, and a little smiling head.
  const base = { x: cx + face * w * 0.42, y: top + 12 };
  const bob = Math.sin(clock * 2 + island.x / 40) * 3;
  const head = { x: base.x + face * TILE * 1.1, y: top - TILE * 2.3 + bob };
  const mid = { x: base.x + face * TILE * 0.9, y: top - TILE * 0.6 };
  g.lineStyle(24, NECK, 1);
  g.lineBetween(base.x, base.y, mid.x, mid.y);
  g.lineBetween(mid.x, mid.y, head.x - face * 6, head.y + 10);
  g.fillStyle(NECK, 1);
  g.fillCircle(mid.x, mid.y, 12);
  g.fillEllipse(head.x + face * 8, head.y, 40, 24);
  g.fillStyle(0xffffff, 1);
  g.fillCircle(head.x + face * 10, head.y - 5, 5);
  g.fillStyle(0x1a1a1a, 1);
  g.fillCircle(head.x + face * 11, head.y - 5, 2.5);
  g.lineStyle(2, 0x2a4a3a, 1);
  g.beginPath();
  g.arc(head.x + face * 16, head.y + 2, 6, 0.2, Math.PI - 0.2);
  g.strokePath();
  g.fillStyle(0xff9aa0, 0.6);
  g.fillCircle(head.x + face * 4, head.y + 4, 4);
}

// ----------------------------------------------------------------- behind

/** Geysers and stomping dinosaurs (drawn behind the slime). */
export function drawDinoBehind(g, dino, clock) {
  for (const geyser of dino.geysers) {
    drawGeyser(g, geyser, clock);
  }
  for (const s of dino.stompers) {
    drawStomper(g, s, clock);
  }
}

/**
 * A geyser: a little rocky cone around a hole in the ground. It bubbles and
 * steams as a warning, then blasts a column of hot water up into the air.
 */
function drawGeyser(g, geyser, clock) {
  const { x, ground } = geyser;
  if (geyser.blast > 0) {
    const h = GEYSER_REACH * geyser.blast + TILE;
    const wob = Math.sin(clock * 30) * 2;
    g.fillStyle(WATER_DARK, 0.85);
    g.fillRect(x - GEYSER_HALF + wob, ground - h, GEYSER_HALF * 2, h);
    g.fillStyle(WATER, 0.9);
    g.fillRect(x - GEYSER_HALF * 0.5 - wob, ground - h, GEYSER_HALF, h);
    // Spray at the top, and drops flying off.
    for (let i = 0; i < 7; i++) {
      const a = (i / 6) * Math.PI;
      g.fillStyle(i % 2 ? WATER : 0xffffff, 0.85);
      g.fillCircle(x - Math.cos(a) * 22, ground - h + 4 - Math.sin(a) * 10, 9);
    }
    for (let i = 0; i < 8; i++) {
      const t = (clock * 1.7 + i / 8) % 1;
      const side = i % 2 ? 1 : -1;
      g.fillStyle(WATER, 1 - t);
      g.fillCircle(x + side * (10 + t * 40), ground - h + t * t * 120 - t * 30, 4);
    }
  } else if (geyser.state === 'warn') {
    // Bubbling and steaming: something's coming!
    for (let i = 0; i < 4; i++) {
      const t = (clock * 1.2 + i / 4) % 1;
      g.fillStyle(0xffffff, 0.5 * (1 - t));
      g.fillCircle(x + Math.sin(i * 2.3 + clock) * 10, ground - 10 - t * 60, 8 + t * 10);
    }
    g.fillStyle(WATER, 1);
    for (let i = 0; i < 3; i++) {
      g.fillCircle(x - 8 + i * 8, ground - 6 - Math.abs(Math.sin(clock * 12 + i)) * 6, 4);
    }
  } else {
    // A wisp of steam now and then.
    const t = (clock * 0.5) % 1;
    g.fillStyle(0xffffff, 0.2 * (1 - t));
    g.fillCircle(x, ground - 12 - t * 40, 6 + t * 8);
  }
  // The rocky cone around the hole.
  g.fillStyle(0x8a6a4a, 1);
  g.fillTriangle(x - 26, ground, x - 10, ground - 12, x - 4, ground);
  g.fillTriangle(x + 26, ground, x + 10, ground - 12, x + 4, ground);
  g.fillStyle(0xd8c8a0, 1);
  g.fillRect(x - 10, ground - 12, 4, 3);
  g.fillRect(x + 6, ground - 12, 4, 3);
  g.fillStyle(0x3a2a20, 1);
  g.fillEllipse(x, ground - 2, 18, 6);
}

/**
 * A big stomping dinosaur, with a huge head full of teeth, tiny arms, a
 * swishing tail and big stomping feet. While it's stopped at the end of its
 * walk, it looks around and roars a little.
 */
function drawStomper(g, s, clock) {
  const face = s.dir;
  const floor = s.floor;
  const walking = s.pause <= 0;
  const x = s.x;
  const hipY = floor - TILE * 1.05;
  // Legs: one up, one down, swapping with each footstep.
  for (const side of [-1, 1]) {
    const up = walking && side > 0 === (s.foot === 1) ? 10 : 0;
    const lx = x + side * 16 - face * 4;
    g.fillStyle(side > 0 ? STOMPER : STOMPER_DARK, 1);
    g.fillEllipse(lx, hipY + 10, 34, 40);
    g.fillRect(lx - 9, hipY + 12, 18, floor - hipY - 22 - up);
    g.fillEllipse(lx + face * 6, floor - 7 - up, 34, 14);
    g.fillStyle(0xf8f0e0, 1);
    for (let k = 0; k < 3; k++) {
      g.fillTriangle(
        lx + face * (16 + k * 1) - 3,
        floor - 9 - up + k * 4,
        lx + face * (24 + k * 1),
        floor - 5 - up + k * 4,
        lx + face * (16 + k * 1) - 3,
        floor - 3 - up + k * 4
      );
    }
  }
  // A thick tail swishing behind.
  const swish = Math.sin(clock * 3 + x / 30) * 8;
  g.fillStyle(STOMPER, 1);
  g.fillTriangle(
    x - face * 20,
    hipY - 22,
    x - face * 20,
    hipY + 14,
    x - face * (STOMPER_HALF + 46),
    hipY - 6 + swish
  );
  // The body, leaning forward.
  g.fillEllipse(x, hipY - 12, STOMPER_HALF * 2.1, 62);
  g.fillStyle(STOMPER_BELLY, 1);
  g.fillEllipse(x + face * 8, hipY - 2, STOMPER_HALF * 1.3, 32);
  g.fillStyle(STOMPER_DARK, 0.6);
  for (let i = 0; i < 4; i++) {
    g.fillTriangle(
      x - face * (24 - i * 14) - 5,
      hipY - 40 + i * 2,
      x - face * (24 - i * 14) + 5,
      hipY - 40 + i * 2,
      x - face * (24 - i * 14),
      hipY - 52 + i * 2
    );
  }
  // Tiny arms.
  g.lineStyle(6, STOMPER_DARK, 1);
  g.lineBetween(x + face * 28, hipY - 18, x + face * 40, hipY - 8);
  // The big head, with a jaw that opens to roar while it's stopped.
  const top = floor - STOMPER_HEIGHT;
  const hx = x + face * 40;
  const roar = walking ? 0 : Math.max(0, Math.sin(clock * 4)) * 10;
  g.fillStyle(STOMPER, 1);
  g.fillRoundedRect(hx - 30, top, 60, 34, 14);
  g.fillStyle(STOMPER_DARK, 1);
  g.fillRoundedRect(hx - 26, top + 26 + roar, 54, 14, 6);
  g.fillStyle(0xffffff, 1);
  for (let k = 0; k < 5; k++) {
    const tx = hx - face * 18 + face * k * 10;
    g.fillTriangle(tx - 3, top + 32, tx + 3, top + 32, tx, top + 38);
    g.fillTriangle(tx - 3, top + 28 + roar, tx + 3, top + 28 + roar, tx, top + 22 + roar);
  }
  g.fillStyle(0xffffff, 1);
  g.fillCircle(hx - face * 4, top + 11, 6);
  g.fillStyle(0x1a1a1a, 1);
  g.fillCircle(hx - face * 2, top + 11, 3);
  g.fillStyle(STOMPER_DARK, 1);
  g.fillRect(hx - face * 10 - 6, top + 3, 12, 3);
  g.fillCircle(hx + face * 24, top + 8, 2);
}

// ------------------------------------------------------------------- over

/** Gooey tar on the slime while it's stuck in a tar pit. */
export function drawDinoOver(g, dino, clock, slime) {
  if (dino.tar <= 0 || !slime || slime.frozen) {
    return;
  }
  for (const e of slime.ends) {
    if (!touchingTar(dino.level, e)) {
      continue;
    }
    const k = dino.tarHold;
    g.fillStyle(TAR, 0.85);
    g.fillEllipse(e.x, e.y + END_RADIUS * 0.6, END_RADIUS * 2.4, END_RADIUS * (0.6 + k));
    // Gloopy strands of tar holding on.
    for (let i = 0; i < 3; i++) {
      const sx = e.x - 10 + i * 10;
      const len = 6 + k * 10 + Math.sin(clock * 3 + i) * 2;
      g.fillRoundedRect(sx - 2, e.y - len + END_RADIUS * 0.4, 4, len, 2);
    }
  }
}
