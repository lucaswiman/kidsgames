import { END_RADIUS, GAME_WIDTH, MAX_STRETCH, TILE } from '../logic/constants.js';
import { isSolidKind, TileKind, tileAt } from '../logic/level.js';
import {
  AXE_RADIUS,
  axeHead,
  BOULDER_RADIUS,
  drawbridgeAxes,
  GATE_HALF,
  gateBottom,
} from '../logic/castle.js';
import {
  BELLY_HALF,
  FIRE_BOTTOM,
  FIRE_TOP,
  HEAD_RADIUS,
  PLATE_HALF,
  PLATE_THICK,
  TORSO_HALF_H,
  TORSO_HALF_W,
} from '../logic/dragonBoss.js';

// Drawing for the Castle: drawbridges on chains, catapults, portcullis gates,
// swinging axes and maces, flickering torches, the Dragon, and Slime Armor.

const WOOD = 0x8a5a2e;
const WOOD_DARK = 0x5a3818;
const WOOD_LIGHT = 0xb07a44;
const IRON = 0x4a4e58;
const IRON_LIGHT = 0x8a90a0;
const IRON_DARK = 0x2a2c34;
const STONE = 0x8a8a92;
const STONE_DARK = 0x5a5a64;
const DRAGON = 0x3e9a4a;
const DRAGON_DARK = 0x256a32;
const DRAGON_LIGHT = 0x6cc870;
const BELLY = 0xf0d070;
const WING = 0x2e7a3e;

/** The cells of a level a torch hangs in: under a ceiling, with room below (for decoration). */
export function castleTorchSpots(level) {
  const spots = [];
  // (Not where a portcullis or a swinging axe hangs.)
  const busy = new Set(
    [...(level.def.portcullises || []), ...(level.def.axes || [])].flatMap(t => [
      t.at[0] - 1,
      t.at[0],
      t.at[0] + 1,
    ])
  );
  for (let col = 2; col < level.width - 2; col += 6) {
    if (busy.has(col)) {
      continue;
    }
    for (let row = 1; row < level.height - 2; row++) {
      const here = tileAt(level, col, row);
      const above = tileAt(level, col, row - 1);
      const below = tileAt(level, col, row + 1);
      if (here === TileKind.EMPTY && isSolidKind(above) && below === TileKind.EMPTY) {
        spots.push({ x: (col + 0.5) * TILE, y: row * TILE + 30, i: spots.length });
      }
    }
  }
  return spots;
}

// ------------------------------------------------------------------ tiles

/** Castle things drawn every frame behind the slime, with the tiles: drawbridges and gates. */
export function drawCastleTiles(g, castle, clock) {
  for (const b of castle.bridges) {
    drawDrawbridge(g, castle.level, b, clock);
  }
  for (const gate of castle.gates) {
    drawPortcullis(g, gate, clock);
  }
}

/** A heavy wooden drawbridge on its hinge, with chains up to the wall. */
function drawDrawbridge(g, level, b, clock) {
  const shake = b.warn ? Math.sin(clock * 50) * 1.5 : 0;
  const { along: u, across: w } = drawbridgeAxes(b, b.upness);
  const len = b.length * TILE;
  const p0 = { x: b.pivot.x + shake, y: b.pivot.y };
  const corner = (along, across) => ({
    x: p0.x + u.x * along + w.x * across,
    y: p0.y + u.y * along + w.y * across,
  });
  // The chains, from high up on the wall to the far end of the bridge.
  const anchor = { x: b.pivot.x - b.dir * 6, y: b.pivot.y - (b.length + 0.4) * TILE };
  const end = corner(len - 8, 4);
  g.lineStyle(3, b.warn ? 0xffa040 : IRON_LIGHT, 1);
  const links = 10;
  for (let k = 0; k < links; k++) {
    const t0 = k / links;
    const t1 = (k + 0.6) / links;
    const sag = Math.sin(t0 * Math.PI) * 10 * (1 - b.upness);
    g.lineBetween(
      anchor.x + (end.x - anchor.x) * t0,
      anchor.y + (end.y - anchor.y) * t0 + sag,
      anchor.x + (end.x - anchor.x) * t1,
      anchor.y + (end.y - anchor.y) * t1 + sag
    );
  }
  g.fillStyle(IRON_DARK, 1);
  g.fillCircle(anchor.x, anchor.y, 6);
  // The planks.
  const quad = [corner(0, 0), corner(len, 0), corner(len, TILE), corner(0, TILE)];
  g.fillStyle(WOOD, 1);
  g.fillPoints(quad, true);
  g.lineStyle(2, WOOD_DARK, 1);
  for (let k = 1; k < b.length * 2; k++) {
    const p = corner((k * len) / (b.length * 2), 0);
    const q = corner((k * len) / (b.length * 2), TILE);
    g.lineBetween(p.x, p.y, q.x, q.y);
  }
  // Iron bands across it, and a light top edge.
  g.lineStyle(5, IRON, 1);
  for (const t of [0.12, 0.88]) {
    const p = corner(len * t, 0);
    const q = corner(len * t, TILE);
    g.lineBetween(p.x, p.y, q.x, q.y);
  }
  const top0 = corner(0, 0);
  const top1 = corner(len, 0);
  g.lineStyle(3, WOOD_LIGHT, 1);
  g.lineBetween(top0.x, top0.y, top1.x, top1.y);
  g.lineStyle(2, WOOD_DARK, 1);
  g.strokePoints(quad, true);
  // The hinge.
  g.fillStyle(IRON_DARK, 1);
  g.fillCircle(p0.x, p0.y + 6, 7);
  if (b.warn) {
    // Rattling: about to go up!
    g.fillStyle(0xff4020, 0.25 + 0.2 * Math.sin(clock * 20));
    g.fillPoints(quad, true);
  }
  if (b.lever) {
    drawLever(g, level, b);
  }
}

/** A big iron lever on the wall: up while its bridge is up, pulled down when it's down. */
function drawLever(g, level, b) {
  const L = b.lever;
  const side = isSolidKind(tileAt(level, L.col - 1, L.row)) ? -1 : 1;
  const bx = side < 0 ? L.col * TILE + 6 : (L.col + 1) * TILE - 6;
  const by = L.y;
  const angle = b.pulled ? Math.PI * 0.25 : -Math.PI * 0.25;
  const hx = bx - side * Math.cos(angle) * 28;
  const hy = by + Math.sin(angle) * 28;
  g.fillStyle(STONE_DARK, 1);
  g.fillRect(bx - 7, by - 12, 14, 24);
  g.lineStyle(6, IRON, 1);
  g.lineBetween(bx, by, hx, hy);
  g.fillStyle(b.pulled ? 0xc04020 : 0xe85a30, 1);
  g.fillCircle(hx, hy, 8);
}

/** A spiked iron portcullis in its doorway (it rattles and drops a little as a warning). */
function drawPortcullis(g, gate, clock) {
  let bottom = gateBottom(gate, gate.shut);
  if (gate.state === 'warn') {
    bottom += 4 + Math.sin(clock * 40) * 2;
  }
  const x = gate.x;
  // The slot in the ceiling it hangs from.
  g.fillStyle(IRON_DARK, 1);
  g.fillRect(x - GATE_HALF - 4, gate.top - 6, GATE_HALF * 2 + 8, 8);
  if (bottom <= gate.top + 2) {
    return;
  }
  // Bars...
  g.lineStyle(5, gate.state === 'warn' ? 0x7a6050 : IRON, 1);
  for (const dx of [-GATE_HALF + 3, -GATE_HALF / 3, GATE_HALF / 3, GATE_HALF - 3]) {
    g.lineBetween(x + dx, gate.top, x + dx, bottom - 6);
  }
  g.lineStyle(4, IRON_LIGHT, 1);
  for (let y = gate.top + 16; y < bottom - 8; y += 22) {
    g.lineBetween(x - GATE_HALF, y, x + GATE_HALF, y);
  }
  // ...with spikes on the bottom.
  g.fillStyle(IRON_LIGHT, 1);
  for (const dx of [-GATE_HALF + 3, -GATE_HALF / 3, GATE_HALF / 3, GATE_HALF - 3]) {
    g.fillTriangle(x + dx - 4, bottom - 8, x + dx + 4, bottom - 8, x + dx, bottom + 2);
  }
  if (gate.state === 'warn') {
    // Dust trickling down from the slot.
    g.fillStyle(0xd8c8a8, 0.8);
    for (let i = 0; i < 5; i++) {
      const fall = (clock * 140 + i * 31) % 60;
      g.fillCircle(x - 14 + i * 7, gate.top + fall, 2);
    }
  }
}

// --------------------------------------------------------- behind the slime

/** Castle things the slime goes in front of: torches and catapults. */
export function drawCastleBehind(g, castle, clock) {
  for (const t of castle.torches || []) {
    drawTorch(g, t, clock);
  }
  for (const c of castle.catapults) {
    drawCatapult(g, c, clock);
  }
}

/** A flickering torch in an iron bracket, with a warm glow. */
function drawTorch(g, t, clock) {
  const flick = Math.sin(clock * 13 + t.i * 2.1) * 0.5 + Math.sin(clock * 7.3 + t.i) * 0.5;
  g.fillStyle(0xffa040, 0.08 + flick * 0.02);
  g.fillCircle(t.x, t.y - 6, 70 + flick * 6);
  g.fillStyle(IRON_DARK, 1);
  g.fillRect(t.x - 3, t.y, 6, 18);
  g.fillRect(t.x - 8, t.y - 2, 16, 5);
  g.fillStyle(0xff6a1a, 1);
  g.fillEllipse(t.x, t.y - 10 - flick * 2, 14, 22 + flick * 4);
  g.fillStyle(0xffd040, 1);
  g.fillEllipse(t.x, t.y - 7 - flick, 7, 12 + flick * 2);
}

/** A wooden catapult: a frame on wheels and a throwing arm with a bucket. */
function drawCatapult(g, c, clock) {
  const floor = (c.row + 1) * TILE;
  const x = c.x;
  const face = c.side;
  // Wheels and the frame.
  g.fillStyle(WOOD_DARK, 1);
  g.fillCircle(x - 16, floor - 8, 8);
  g.fillCircle(x + 16, floor - 8, 8);
  g.fillStyle(IRON, 1);
  g.fillCircle(x - 16, floor - 8, 3);
  g.fillCircle(x + 16, floor - 8, 3);
  g.fillStyle(WOOD, 1);
  g.fillRect(x - 24, floor - 18, 48, 8);
  g.fillTriangle(x - face * 4, floor - 18, x - face * 18, floor - 18, x - face * 8, floor - 40);
  // The arm: cocked back (bucket low, on the frame) or swung up after a throw.
  const shake = c.state === 'warn' || c.state === 'load' ? Math.sin(clock * 45) * 1.5 : 0;
  const pivot = { x: x - face * 8, y: floor - 36 };
  const angle = -Math.PI * 0.5 * c.arm; // 0 = lying back, -90 degrees = thrown
  const len = 36;
  const ax = Math.cos(angle) * face;
  const ay = Math.sin(angle);
  const bucket = { x: pivot.x + ax * len + shake, y: pivot.y + ay * len + 14 * (1 - c.arm) };
  g.lineStyle(6, WOOD_LIGHT, 1);
  g.lineBetween(pivot.x, pivot.y, bucket.x, bucket.y);
  g.fillStyle(WOOD_DARK, 1);
  g.fillCircle(pivot.x, pivot.y, 5);
  // The bucket (a stone boulder sits in a boulder catapult's while it's loaded).
  g.fillStyle(WOOD, 1);
  g.fillEllipse(bucket.x, bucket.y, 26, 14);
  g.lineStyle(2, WOOD_DARK, 1);
  g.strokeEllipse(bucket.x, bucket.y, 26, 14);
  if (c.boulder && c.state === 'warn') {
    drawBoulderAt(g, bucket.x, bucket.y - 10, BOULDER_RADIUS * 0.9, clock * 2);
  }
  if (!c.boulder && c.state === 'ready') {
    // A little glint so you notice you can use it.
    const glint = Math.max(0, Math.sin(clock * 2.5));
    g.fillStyle(0xffffff, 0.5 * glint);
    g.fillCircle(bucket.x - 6, bucket.y - 3, 3);
  }
}

function drawBoulderAt(g, x, y, r, spin) {
  g.fillStyle(STONE_DARK, 1);
  g.fillCircle(x, y, r);
  g.fillStyle(STONE, 1);
  g.fillCircle(x - r * 0.2, y - r * 0.2, r * 0.75);
  g.lineStyle(2, STONE_DARK, 1);
  g.lineBetween(
    x + Math.cos(spin) * r * 0.6,
    y + Math.sin(spin) * r * 0.6,
    x + Math.cos(spin + 2) * r * 0.3,
    y + Math.sin(spin + 2) * r * 0.3
  );
}

// ---------------------------------------------------------- over the slime

/** Castle things drawn in front of the slime: swinging axes and flying boulders. */
export function drawCastleOver(g, castle, clock) {
  for (const a of castle.axes) {
    drawAxe(g, a, clock);
  }
  for (const b of castle.boulders) {
    drawBoulderAt(g, b.x, b.y, BOULDER_RADIUS, b.spin);
  }
  for (const s of castle.smashes) {
    const k = s.age / 0.5;
    g.fillStyle(STONE, 1 - k);
    for (let i = 0; i < 7; i++) {
      const ang = (i / 7) * Math.PI * 2;
      g.fillCircle(s.x + Math.cos(ang) * 30 * k, s.y + Math.sin(ang) * 22 * k - 10 * k, 5);
    }
    g.fillStyle(0xd8c8a8, 0.5 * (1 - k));
    g.fillCircle(s.x, s.y, 26 * (0.5 + k));
  }
}

/** A pendulum hanging from the ceiling, with an axe blade or a spiky ball on the end. */
function drawAxe(g, a, clock) {
  const head = axeHead(a, a.angle);
  // The pivot.
  g.fillStyle(IRON_DARK, 1);
  g.fillRect(a.x - 9, a.y, 18, 7);
  g.fillCircle(a.x, a.y + 6, 5);
  if (a.kind === 'mace') {
    // A chain...
    g.lineStyle(3, IRON_LIGHT, 1);
    const links = 9;
    for (let k = 0; k < links; k++) {
      const t0 = k / links;
      const t1 = (k + 0.55) / links;
      g.lineBetween(
        a.x + (head.x - a.x) * t0,
        a.y + (head.y - a.y) * t0,
        a.x + (head.x - a.x) * t1,
        a.y + (head.y - a.y) * t1
      );
    }
    // ...and a big spiky ball.
    g.fillStyle(IRON_LIGHT, 1);
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + a.angle;
      const tip = {
        x: head.x + Math.cos(ang) * (AXE_RADIUS + 6),
        y: head.y + Math.sin(ang) * (AXE_RADIUS + 6),
      };
      const l = {
        x: head.x + Math.cos(ang - 0.35) * AXE_RADIUS * 0.8,
        y: head.y + Math.sin(ang - 0.35) * AXE_RADIUS * 0.8,
      };
      const r = {
        x: head.x + Math.cos(ang + 0.35) * AXE_RADIUS * 0.8,
        y: head.y + Math.sin(ang + 0.35) * AXE_RADIUS * 0.8,
      };
      g.fillTriangle(l.x, l.y, tip.x, tip.y, r.x, r.y);
    }
    g.fillStyle(IRON, 1);
    g.fillCircle(head.x, head.y, AXE_RADIUS * 0.85);
    g.fillStyle(IRON_LIGHT, 0.6);
    g.fillCircle(head.x - 5, head.y - 5, 5);
    return;
  }
  // A wooden pole...
  g.lineStyle(6, WOOD, 1);
  g.lineBetween(a.x, a.y, head.x, head.y);
  // ...with a big curved axe blade, edge facing the way it swings.
  const dirX = Math.cos(a.angle);
  const dirY = -Math.sin(a.angle);
  const along = { x: Math.sin(a.angle), y: Math.cos(a.angle) };
  const blade = [];
  for (let k = -4; k <= 4; k++) {
    const t = k / 4;
    const bulge = AXE_RADIUS + 8 - t * t * 10;
    blade.push({
      x: head.x + along.x * t * AXE_RADIUS + dirX * bulge,
      y: head.y + along.y * t * AXE_RADIUS + dirY * bulge,
    });
  }
  for (let k = 4; k >= -4; k--) {
    const t = k / 4;
    const bulge = AXE_RADIUS + 8 - t * t * 10;
    blade.push({
      x: head.x + along.x * t * AXE_RADIUS - dirX * bulge,
      y: head.y + along.y * t * AXE_RADIUS - dirY * bulge,
    });
  }
  g.fillStyle(IRON, 1);
  g.fillPoints(blade, true);
  g.lineStyle(3, 0xd8dce8, 1);
  g.strokePoints(blade, true);
  // A motion blur when it's going fast.
  const speed = Math.abs(Math.cos(((clock + a.offset) / a.period) * Math.PI * 2));
  if (speed > 0.6) {
    g.fillStyle(0xffffff, 0.12 * speed);
    g.fillCircle(head.x, head.y, AXE_RADIUS * 1.6);
  }
}

// --------------------------------------------------------------- the Dragon

/** The Dragon, his fire, the target he's swooping at, and his health bar. */
export function drawDragon(g, boss, clock, bar) {
  if (boss.state === 'roar' && boss.swoop) {
    // Where he's going to swoop: a red target.
    const t = boss.swoop.target;
    const pulse = 0.5 + 0.5 * Math.sin(clock * 16);
    g.lineStyle(4, 0xff2a2a, 0.6 + 0.4 * pulse);
    g.strokeCircle(t.x, t.y, 30 + pulse * 6);
    g.lineBetween(t.x - 40, t.y, t.x - 20, t.y);
    g.lineBetween(t.x + 20, t.y, t.x + 40, t.y);
    g.lineBetween(t.x, t.y - 40, t.x, t.y - 20);
    g.lineBetween(t.x, t.y + 20, t.x, t.y + 40);
  }
  const fire = boss.fire;
  if (fire) {
    drawFire(g, fire, clock);
  }
  drawDragonBody(g, boss, clock);
  if (boss.prize && boss.defeated) {
    // Stars spinning round his head.
    for (let i = 0; i < 4; i++) {
      const ang = clock * 3 + (i / 4) * Math.PI * 2;
      const h = boss.head;
      g.fillStyle(0xffe066, 1);
      g.fillCircle(h.x + Math.cos(ang) * 26, h.y - 26 + Math.sin(ang) * 8, 4);
    }
  }
  bar.clear();
  for (let i = 0; i < 3; i++) {
    bar.fillStyle(i < boss.hp ? 0x5ad05a : 0x1e3a22, 1);
    bar.fillRoundedRect(GAME_WIDTH / 2 - 105 + i * 72, 120, 66, 20, 6);
  }
}

function drawFire(g, f, clock) {
  const h = f.bottom - f.top;
  for (let k = 0; k < 3; k++) {
    const colors = [0xff3a10, 0xff8a1a, 0xffe060];
    const scale = 1 - k * 0.3;
    const wob = Math.sin(clock * 30 + k) * 4;
    g.fillStyle(colors[k], 0.85);
    g.fillPoints(
      [
        { x: f.x - FIRE_TOP * scale, y: f.top },
        { x: f.x + FIRE_TOP * scale, y: f.top },
        { x: f.x + FIRE_BOTTOM * scale + wob, y: f.top + h },
        { x: f.x - FIRE_BOTTOM * scale - wob, y: f.top + h },
      ],
      true
    );
  }
  // Flames licking up where it hits the floor.
  for (let i = 0; i < 5; i++) {
    const fx = f.x - FIRE_BOTTOM + i * (FIRE_BOTTOM / 2);
    const fh = 14 + Math.sin(clock * 20 + i * 1.7) * 6;
    g.fillStyle(0xffb030, 0.9);
    g.fillTriangle(fx - 8, f.bottom, fx + 8, f.bottom, fx, f.bottom - fh);
  }
}

/** The Dragon himself: a big green dragon with wings, a long tail, and a soft yellow belly. */
function drawDragonBody(g, boss, clock) {
  const lying = boss.state === 'defeated';
  const shaking = boss.state === 'shake';
  const x = boss.x + (shaking ? Math.sin(clock * 60) * 5 : 0);
  const y = boss.y + (shaking ? Math.cos(clock * 50) * 3 : 0);
  const face = boss.dir;
  const W = TORSO_HALF_W;
  const H = TORSO_HALF_H;
  const flapSpeed = boss.state === 'perch' ? 2 : boss.state === 'swoop' ? 18 : 9;
  const flap = lying ? -0.6 : Math.sin(clock * flapSpeed);
  // Wings (behind the body).
  for (const side of [-1, 1]) {
    const root = { x: x + side * 20, y: y - H + 6 };
    const tipY = y - H - 50 - flap * 34;
    const tip = { x: x + side * 70, y: tipY };
    g.fillStyle(WING, 1);
    g.fillTriangle(root.x, root.y, tip.x, tip.y, x + side * 92, y - 4 - flap * 10);
    g.fillTriangle(root.x, root.y, x + side * 92, y - 4 - flap * 10, x + side * 30, y - 6);
    g.lineStyle(3, DRAGON_DARK, 1);
    g.lineBetween(root.x, root.y, tip.x, tip.y);
    g.lineBetween(tip.x, tip.y, x + side * 92, y - 4 - flap * 10);
  }
  // The tail, swishing behind, with a spade on the end.
  const swish = Math.sin(clock * 3) * 10;
  const tail = [
    { x: x - face * (W - 10), y: y + 4 },
    { x: x - face * (W + 30), y: y + 10 + swish * 0.4 },
    { x: x - face * (W + 64), y: y - 6 + swish },
  ];
  g.lineStyle(14, DRAGON, 1);
  g.lineBetween(tail[0].x, tail[0].y, tail[1].x, tail[1].y);
  g.lineStyle(9, DRAGON, 1);
  g.lineBetween(tail[1].x, tail[1].y, tail[2].x, tail[2].y);
  g.fillStyle(DRAGON_DARK, 1);
  g.fillTriangle(
    tail[2].x - face * 18,
    tail[2].y,
    tail[2].x,
    tail[2].y - 12,
    tail[2].x,
    tail[2].y + 12
  );
  // The body (this is the solid, sticky part).
  g.fillStyle(DRAGON, 1);
  g.fillRoundedRect(x - W, y - H, W * 2, H * 2, 22);
  g.fillStyle(DRAGON_LIGHT, 1);
  g.fillRoundedRect(x - W + 12, y - H + 4, W * 2 - 24, 8, 4);
  // Spikes along his back (good for climbing on).
  g.fillStyle(DRAGON_DARK, 1);
  for (let k = -3; k <= 3; k++) {
    const sx = x + k * 18;
    g.fillTriangle(sx - 7, y - H + 2, sx + 7, y - H + 2, sx, y - H - 10);
  }
  // Scales.
  g.fillStyle(DRAGON_DARK, 0.5);
  for (let k = -2; k <= 2; k++) {
    g.fillCircle(x + k * 24 + 6, y - 4, 4);
  }
  // His soft yellow belly: the weak spot! (It glows a little so you know.)
  const glow = 0.5 + 0.5 * Math.sin(clock * 5);
  g.fillStyle(BELLY, 1);
  g.fillEllipse(x, y + H - 6, BELLY_HALF * 2 + 16, 22);
  g.lineStyle(2, 0xc8a040, 1);
  for (let k = -1; k <= 1; k++) {
    g.lineBetween(x - BELLY_HALF + 4, y + H - 10 + k * 6, x + BELLY_HALF - 4, y + H - 10 + k * 6);
  }
  if (!boss.plate && !lying) {
    g.fillStyle(0xffff80, 0.25 * glow);
    g.fillEllipse(x, y + H, BELLY_HALF * 2 + 26, 30);
  }
  if (boss.plate) {
    // A shiny steel chest plate over his belly (too slippery to stick to).
    g.fillStyle(IRON_LIGHT, 1);
    g.fillRoundedRect(x - PLATE_HALF, y + H - 4, PLATE_HALF * 2, PLATE_THICK + 4, 5);
    g.fillStyle(0xd8dce8, 1);
    g.fillRect(x - PLATE_HALF + 8, y + H - 1, PLATE_HALF * 2 - 16, 3);
    g.fillStyle(IRON_DARK, 1);
    for (const dx of [-PLATE_HALF + 7, PLATE_HALF - 7]) {
      g.fillCircle(x + dx, y + H + 5, 2.5);
    }
  }
  // Legs, tucked up.
  g.fillStyle(DRAGON_DARK, 1);
  g.fillRoundedRect(x - W + 18, y + H - 8, 18, 16, 6);
  g.fillRoundedRect(x + W - 36, y + H - 8, 18, 16, 6);
  // Neck and head.
  const head = boss.head;
  const hx = head.x;
  const hy = head.y + (lying ? 12 : 0);
  g.lineStyle(20, DRAGON, 1);
  g.lineBetween(x + face * (W - 14), y - 6, hx - face * 10, hy);
  g.fillStyle(DRAGON, 1);
  g.fillCircle(hx, hy, HEAD_RADIUS - 2);
  // Horns.
  g.fillStyle(0xf0e8d0, 1);
  g.fillTriangle(hx - face * 10, hy - 16, hx - face * 2, hy - 18, hx - face * 18, hy - 36);
  g.fillTriangle(hx + face * 2, hy - 18, hx + face * 8, hy - 16, hx - face * 2, hy - 38);
  // Snout and mouth (open while he roars, breathes fire or swoops at you).
  const open =
    boss.state === 'roar' ||
    boss.state === 'swoop' ||
    boss.state === 'breathe' ||
    boss.state === 'intro'
      ? 12
      : boss.state === 'inhale'
        ? 3
        : 0;
  g.fillStyle(DRAGON, 1);
  g.fillRoundedRect(hx + (face > 0 ? 4 : -34), hy - 8, 30, 14, 6);
  g.fillStyle(0x8a1a1a, 1);
  if (open) {
    g.fillTriangle(hx + face * 6, hy + 6, hx + face * 34, hy + 6, hx + face * 30, hy + 6 + open);
    g.fillStyle(0xffffff, 1);
    for (const t of [12, 20, 28]) {
      g.fillTriangle(hx + face * t - 2, hy + 6, hx + face * t + 2, hy + 6, hx + face * t, hy + 11);
    }
  }
  // Nostrils, smoking (glowing while he breathes in).
  g.fillStyle(0x1a3a1a, 1);
  g.fillCircle(hx + face * 30, hy - 4, 2.5);
  if (boss.state === 'inhale') {
    const k = 0.5 + 0.5 * Math.sin(clock * 25);
    g.fillStyle(0xff8a1a, 0.5 + 0.4 * k);
    g.fillCircle(hx + face * 26, hy + 4, 8 + k * 4);
    g.fillStyle(0x6a6a6a, 0.5);
    g.fillCircle(hx + face * 34, hy - 14 - k * 10, 6 + k * 4);
  }
  // Eyes: closed while he naps, red while he roars, dizzy when he's beaten.
  const ex = hx + face * 4;
  const ey = hy - 8;
  if (boss.state === 'perch') {
    g.lineStyle(3, 0x1a2a1a, 1);
    g.lineBetween(ex - 6, ey, ex + 6, ey);
    const z = (clock * 0.8) % 1;
    g.lineStyle(3, 0xffffff, 0.8 * (1 - z));
    const zx = hx + 10 + z * 14;
    const zy = hy - 40 - z * 26;
    g.lineBetween(zx, zy, zx + 8, zy);
    g.lineBetween(zx + 8, zy, zx, zy + 8);
    g.lineBetween(zx, zy + 8, zx + 8, zy + 8);
  } else if (lying || shaking) {
    g.lineStyle(3, 0x1a2a1a, 1);
    g.lineBetween(ex - 5, ey - 5, ex + 5, ey + 5);
    g.lineBetween(ex - 5, ey + 5, ex + 5, ey - 5);
  } else {
    const red = boss.state === 'roar' || boss.state === 'swoop';
    g.fillStyle(red ? 0xff3030 : 0xffe040, 1);
    g.fillEllipse(ex, ey, 14, 10);
    g.fillStyle(0x101010, 1);
    g.fillEllipse(ex + face * 2, ey, 4, 9);
    g.lineStyle(3, DRAGON_DARK, 1);
    g.lineBetween(ex - face * 8, ey - 9, ex + face * 8, ey - 5);
  }
}

// ---------------------------------------------------------------- Slime Armor

/**
 * Slime Armor: a shiny, see-through slimy shell over the slime (drawn on top
 * of it), sparkling now and then. `size` is how big the slime is drawn.
 */
export function drawSlimeArmor(g, slime, size, clock) {
  const [a, b] = slime.ends;
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const t = Math.min(1, len / MAX_STRETCH);
  const r = (END_RADIUS + 9 - t * 2) * size;
  g.lineStyle(4, 0x9adcff, 0.75);
  g.strokeCircle(a.x, a.y, r);
  g.strokeCircle(b.x, b.y, r);
  if (len > r) {
    // Along both sides of the stretchy body.
    const nx = (-(b.y - a.y) / len) * r * (0.75 - t * 0.35);
    const ny = ((b.x - a.x) / len) * r * (0.75 - t * 0.35);
    g.lineStyle(3, 0x9adcff, 0.55);
    g.lineBetween(a.x + nx, a.y + ny, b.x + nx, b.y + ny);
    g.lineBetween(a.x - nx, a.y - ny, b.x - nx, b.y - ny);
  }
  g.fillStyle(0xc8f0ff, 0.12);
  g.fillCircle(a.x, a.y, r);
  g.fillCircle(b.x, b.y, r);
  // A glint sliding around the shell.
  const ang = clock * 2.2;
  for (const e of [a, b]) {
    g.fillStyle(0xffffff, 0.85);
    g.fillCircle(e.x + Math.cos(ang) * r * 0.8, e.y + Math.sin(ang) * r * 0.8, 3);
    g.fillStyle(0xffffff, 0.35);
    g.fillEllipse(e.x - r * 0.4, e.y - r * 0.5, r * 0.7, r * 0.3);
  }
}
