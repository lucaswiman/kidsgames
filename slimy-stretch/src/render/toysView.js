import { GAME_HEIGHT, TILE } from '../logic/constants.js';
import {
  BALL_RADIUS,
  BEAR_PARTS,
  fallingBlock,
  JACK_POP,
  TOP_HEIGHT,
  TOP_RADIUS,
  WINDUP_REST,
} from '../logic/toys.js';
import { drawToyLetter, TOY_COLORS } from './theme.js';

// Drawing for the Toy Box, where the slime is TINY: wind-up mice and tin
// soldiers, towers of toy blocks (standing, toppling and toppled), toy trains
// and their tracks, bouncy balls, spinning tops, jack-in-the-boxes, and the
// GIANT teddy bear with the kid's hand walking it along.

const BROWN = 0xa8703c;
const BROWN_DARK = 0x6e4422;
const BROWN_LIGHT = 0xd8a878;
const SKIN = 0xf2c29a;
const BLOCK_LETTERS = ['A', 'B', 'C', 'K', 'T', 'X', 'Z', 'E', 'H', 'O'];

/** A toy block, `size` wide with its middle at (cx, cy), turned `angle` radians. */
export function drawToyBlock(g, cx, cy, size, color, letter, angle = 0) {
  const half = size / 2;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const corner = (dx, dy) => ({ x: cx + dx * cos - dy * sin, y: cy + dx * sin + dy * cos });
  g.fillStyle(color, 1);
  g.fillPoints(
    [corner(-half, -half), corner(half, -half), corner(half, half), corner(-half, half)],
    true
  );
  g.lineStyle(3, 0xffffff, 0.55);
  const inner = half - 6;
  g.strokePoints(
    [corner(-inner, -inner), corner(inner, -inner), corner(inner, inner), corner(-inner, inner)],
    true
  );
  g.lineStyle(2, 0x000000, 0.35);
  g.strokePoints(
    [corner(-half, -half), corner(half, -half), corner(half, half), corner(-half, half)],
    true
  );
  if (letter && Math.abs(Math.sin(angle * 2)) < 0.01) {
    drawToyLetter(g, letter, cx, cy, size * 0.48, 0xffffff, 5, 0.95);
  }
}

/** The color and letter of block k of tower number `i` (so they never change). */
function blockLook(i, k) {
  return {
    color: TOY_COLORS[(i * 2 + k) % TOY_COLORS.length],
    letter: BLOCK_LETTERS[(i * 3 + k) % BLOCK_LETTERS.length],
  };
}

/** Toy box tiles that change: towers of toy blocks, standing up or knocked over. */
export function drawToysTiles(g, toys, clock) {
  toys.towers.forEach((t, i) => {
    if (t.state === 'standing') {
      // A wobbly tower, leaning a little the way it's going to fall.
      for (let k = 0; k < t.height; k++) {
        const lean = t.dir * k * k * 0.6 + Math.sin(clock * 2 + i) * k * 0.4;
        const { color, letter } = blockLook(i, k);
        drawToyBlock(g, (t.col + 0.5) * TILE + lean, (t.row - k + 0.5) * TILE, TILE, color, letter);
      }
      return;
    }
    // The bottom block stays where it was...
    const base = blockLook(i, 0);
    drawToyBlock(g, (t.col + 0.5) * TILE, (t.row + 0.5) * TILE, TILE, base.color, base.letter);
    if (t.state === 'down') {
      // ...and the others lie where they landed.
      t.landings.forEach((c, k) => {
        if (c) {
          const { color, letter } = blockLook(i, k + 1);
          drawToyBlock(g, (c.col + 0.5) * TILE, (c.row + 0.5) * TILE, TILE, color, letter);
        }
      });
    }
  });
}

/** Toy box things the slime goes in front of: train tracks and jack-in-the-boxes. */
export function drawToysBehind(g, toys, clock) {
  for (const train of toys.trains) {
    drawTrack(g, train);
  }
  for (const j of toys.jacks) {
    drawJackBox(g, j, clock);
  }
}

/** Toy box things in front of the slime. */
export function drawToysOver(g, toys, clock) {
  for (const j of toys.jacks) {
    if (j.pop > 0) {
      drawJackClown(g, j, clock);
    }
  }
  toys.towers.forEach((t, i) => {
    if (t.state === 'falling') {
      for (let k = 1; k < t.height; k++) {
        const b = fallingBlock(t, k, t.timer, t.landings[k - 1]);
        const { color, letter } = blockLook(i, k);
        drawToyBlock(g, b.x, b.y, TILE, color, letter, b.angle);
      }
    }
  });
  for (const train of toys.trains) {
    drawTrain(g, train, toys.trainHeading(train), clock);
  }
  for (const w of toys.windups) {
    if (w.kind === 'soldier') {
      drawSoldier(g, w, toys, clock);
    } else {
      drawMouse(g, w, toys, clock);
    }
  }
  for (const top of toys.tops) {
    drawTop(g, top, toys, clock);
  }
  for (const b of toys.balls) {
    drawBall(g, b);
  }
}

// ------------------------------------------------------------ jack-in-the-box

function drawJackBox(g, j, clock) {
  const x = j.x;
  const bottom = (j.row + 1) * TILE;
  const size = 40;
  const left = x - size / 2;
  const top = bottom - size;
  g.fillStyle(0xe8443a, 1);
  g.fillRect(left, top, size, size);
  // Diamonds on the sides, like a harlequin.
  g.fillStyle(0xf4c430, 1);
  g.fillTriangle(x, top + 6, x + 10, top + size / 2, x, top + size - 6);
  g.fillTriangle(x, top + 6, x - 10, top + size / 2, x, top + size - 6);
  g.lineStyle(2, 0x7a1a14, 1);
  g.strokeRect(left, top, size, size);
  // The crank on the side turns while it waits.
  const a = clock * 3;
  g.lineStyle(3, 0x8a96a8, 1);
  g.lineBetween(left + size, top + size / 2, left + size + 6, top + size / 2);
  g.lineBetween(
    left + size + 6,
    top + size / 2,
    left + size + 6 + Math.cos(a) * 8,
    top + size / 2 + Math.sin(a) * 8
  );
  g.fillStyle(0xf4c430, 1);
  g.fillCircle(left + size + 6 + Math.cos(a) * 8, top + size / 2 + Math.sin(a) * 8, 3);
  // The lid: shut, or flung open while the clown is out.
  g.fillStyle(0x3a7be8, 1);
  if (j.pop > 0) {
    g.fillRect(left - 14, top - 30, 6, 32);
  } else {
    g.fillRect(left - 2, top - 6, size + 4, 7);
  }
  // Which way it'll launch you: a little arrow on the box.
  g.fillStyle(0xffffff, 0.85);
  const ax = x + Math.cos(j.angle) * 6;
  const ay = top + size / 2 + Math.sin(j.angle) * 6;
  g.fillCircle(ax, ay, 3);
}

function drawJackClown(g, j, clock) {
  const x = j.x;
  const top = (j.row + 1) * TILE - 40;
  // It boings up fast, then wobbles on its spring.
  const t = JACK_POP - j.pop;
  const up = Math.min(1, t / 0.12);
  const wobble = Math.sin(clock * 18) * 6 * Math.max(0, 1 - t);
  const height = 64 * up;
  const headX = x + wobble + Math.cos(j.angle) * height * 0.3;
  const headY = top - height;
  // The spring.
  g.lineStyle(3, 0xb0bac6, 1);
  const turns = 6;
  let px = x;
  let py = top;
  for (let i = 1; i <= turns * 2; i++) {
    const k = i / (turns * 2);
    const nx = x + (headX - x) * k + (i % 2 ? 9 : -9);
    const ny = top + (headY + 14 - top) * k;
    g.lineBetween(px, py, nx, ny);
    px = nx;
    py = ny;
  }
  // The clown: white face, red nose, a jester hat with bells.
  g.fillStyle(0x9a5ae0, 1);
  g.fillTriangle(headX - 18, headY - 6, headX - 2, headY - 10, headX - 26, headY - 30);
  g.fillStyle(0x4cbb5a, 1);
  g.fillTriangle(headX + 18, headY - 6, headX + 2, headY - 10, headX + 26, headY - 30);
  g.fillStyle(0xf4c430, 1);
  g.fillCircle(headX - 26, headY - 30, 4);
  g.fillCircle(headX + 26, headY - 30, 4);
  g.fillStyle(0xffffff, 1);
  g.fillCircle(headX, headY, 16);
  g.fillStyle(0xe8443a, 1);
  g.fillCircle(headX, headY + 2, 4);
  g.fillStyle(0x1a1a2a, 1);
  g.fillCircle(headX - 6, headY - 5, 2.5);
  g.fillCircle(headX + 6, headY - 5, 2.5);
  g.lineStyle(2, 0xe8443a, 1);
  g.beginPath();
  g.arc(headX, headY + 4, 8, 0.3, Math.PI - 0.3);
  g.strokePath();
  // A frilly collar.
  g.fillStyle(0xf4c430, 1);
  for (let i = -2; i <= 2; i++) {
    g.fillCircle(headX + i * 7, headY + 17, 5);
  }
}

// ---------------------------------------------------------------- toy trains

/** Wooden train tracks along the floor under a toy train's path. */
function drawTrack(g, train) {
  const left = Math.min(train.from.x, train.to.x) - 8;
  const right = Math.max(train.from.x, train.to.x) + train.width * TILE + 8;
  const y = train.from.y + TILE;
  g.fillStyle(0x9a6a3a, 1);
  for (let x = left; x < right; x += 16) {
    g.fillRect(x, y - 6, 10, 6);
  }
  g.fillStyle(0xd8b078, 1);
  g.fillRect(left, y - 9, right - left, 4);
  // A bumper at each end.
  g.fillStyle(0xe8443a, 1);
  g.fillRect(left - 8, y - 22, 8, 22);
  g.fillRect(right, y - 22, 8, 22);
}

/** A toy train: an engine at the front (the way it's going) and wagons behind. */
function drawTrain(g, train, heading, clock) {
  const facing = heading || train.facing || 1;
  train.facing = facing;
  const left = train.x;
  const top = train.y;
  const length = train.width * TILE;
  const wheelY = top + TILE - 9;
  // Wagons first, then the engine on top at the front.
  const carColors = [0x3a7be8, 0xf4c430, 0x4cbb5a, 0x9a5ae0];
  const engineLeft = facing > 0 ? left + length - TILE : left;
  for (let i = 0; i < train.width; i++) {
    const x = left + i * TILE;
    if (x === engineLeft) {
      continue;
    }
    const color = carColors[i % carColors.length];
    g.fillStyle(color, 1);
    g.fillRoundedRect(x + 3, top + 10, TILE - 6, TILE - 22, 5);
    g.fillStyle(0xffffff, 0.35);
    g.fillRect(x + 6, top + 13, TILE - 12, 4);
    // A load of toy blocks in each wagon.
    g.fillStyle(TOY_COLORS[(i + 3) % TOY_COLORS.length], 1);
    g.fillRect(x + 9, top + 2, 13, 12);
    g.fillStyle(TOY_COLORS[(i + 1) % TOY_COLORS.length], 1);
    g.fillRect(x + 24, top + 4, 13, 10);
    // Couplings between the cars.
    g.fillStyle(0x3a3a4a, 1);
    g.fillRect(x - 3, top + 26, 6, 4);
  }
  // The engine: red, with a cab, a chimney and a cowcatcher at the front.
  const ex = engineLeft;
  const front = facing > 0 ? ex + TILE : ex;
  g.fillStyle(0xe8443a, 1);
  g.fillRoundedRect(ex + 2, top + 12, TILE - 4, TILE - 24, 6);
  const cabX = facing > 0 ? ex + 2 : ex + TILE - 22;
  g.fillStyle(0x3a7be8, 1);
  g.fillRect(cabX, top - 4, 20, 20);
  g.fillStyle(0xbfe6ff, 1);
  g.fillRect(cabX + 5, top + 1, 10, 8);
  g.fillStyle(0x2a2a3a, 1);
  g.fillRect(cabX - 2, top - 8, 24, 5);
  const chimneyX = facing > 0 ? ex + TILE - 16 : ex + 8;
  g.fillStyle(0x2a2a3a, 1);
  g.fillRect(chimneyX, top - 2, 9, 14);
  g.fillRect(chimneyX - 2, top - 5, 13, 4);
  g.fillStyle(0xf4c430, 1);
  g.fillTriangle(front, wheelY + 4, front, top + 22, front + facing * 10, wheelY + 4);
  g.fillCircle(front - facing * 3, top + 20, 4);
  // Puffs of smoke while it chugs along.
  if (heading) {
    for (let i = 0; i < 3; i++) {
      const k = (clock * 1.5 + i / 3) % 1;
      g.fillStyle(0xffffff, 0.6 * (1 - k));
      g.fillCircle(chimneyX + 4 - facing * k * 30, top - 8 - k * 30, 5 + k * 8);
    }
  }
  // Wheels that turn as it goes.
  const spin = (train.x / 9) * (heading || 0);
  for (let i = 0; i < train.width; i++) {
    for (const dx of [12, TILE - 12]) {
      const wx = left + i * TILE + dx;
      g.fillStyle(0x2a2a3a, 1);
      g.fillCircle(wx, wheelY, 8);
      g.fillStyle(0xf4c430, 1);
      g.fillCircle(wx, wheelY, 3);
      g.lineStyle(2, 0xf4c430, 1);
      g.lineBetween(wx, wheelY, wx + Math.cos(spin) * 7, wheelY + Math.sin(spin) * 7);
    }
  }
}

// -------------------------------------------------------------- wind-up toys

/** A wind-up toy's key, turning on its back (fast while it's being wound up). */
function drawKey(g, x, y, w, toys) {
  const winding = w.state === 'winding';
  const turn = winding ? toys.time * 8 : w.walked / 12;
  const width = Math.abs(Math.cos(turn)) * 12 + 2;
  g.lineStyle(3, 0xc8a24a, 1);
  g.lineBetween(x, y, x - w.dir * 8, y);
  g.fillStyle(0xf4c430, 1);
  g.fillEllipse(x - w.dir * 12, y - 6, width, 10);
  g.fillEllipse(x - w.dir * 12, y + 6, width, 10);
  if (winding) {
    // The wind-up toy hasn't got long before it's off again.
    g.fillStyle(0xffffff, 0.8);
    g.fillCircle(x - w.dir * 12, y - 18 - (toys.time % WINDUP_REST) * 6, 2);
  }
}

/** A clockwork mouse: grey, with pink ears, a curly tail and a key in its back. */
function drawMouse(g, w, toys) {
  const x = w.x;
  const floor = (w.row + 1) * TILE;
  const dir = w.dir;
  const bob = w.state === 'marching' ? Math.abs(Math.sin(w.walked / 6)) * 3 : 0;
  const cy = floor - 22 - bob;
  // The tail.
  g.lineStyle(4, 0xd88aa0, 1);
  g.beginPath();
  g.moveTo(x - dir * 28, cy + 6);
  g.lineTo(x - dir * 42, cy - 3);
  g.lineTo(x - dir * 48, cy + 11);
  g.strokePath();
  // Body and head.
  g.fillStyle(0x9aa4b0, 1);
  g.fillEllipse(x, cy, 62, 36);
  g.fillTriangle(x + dir * 20, cy - 14, x + dir * 20, cy + 14, x + dir * 42, cy + 6);
  g.fillStyle(0xffffff, 0.25);
  g.fillEllipse(x - dir * 4, cy - 8, 36, 10);
  g.fillStyle(0xd88aa0, 1);
  g.fillCircle(x + dir * 42, cy + 6, 4);
  g.fillCircle(x + dir * 11, cy - 20, 10);
  g.fillStyle(0x9aa4b0, 1);
  g.fillCircle(x + dir * 11, cy - 20, 6);
  g.fillStyle(0x1a1a2a, 1);
  g.fillCircle(x + dir * 27, cy - 4, 3.5);
  g.lineStyle(1, 0x3a3a4a, 1);
  g.lineBetween(x + dir * 38, cy + 5, x + dir * 50, cy + 1);
  g.lineBetween(x + dir * 38, cy + 7, x + dir * 50, cy + 10);
  // Little wheels underneath.
  g.fillStyle(0x3a3a4a, 1);
  g.fillCircle(x - 14, floor - 5, 5);
  g.fillCircle(x + 14, floor - 5, 5);
  drawKey(g, x - dir * 8, cy - 18, w, toys);
}

/** A tin soldier: tall black hat, red jacket, blue trousers, marching with a key in his back. */
function drawSoldier(g, w, toys) {
  const x = w.x;
  const floor = (w.row + 1) * TILE;
  const dir = w.dir;
  const swing = w.state === 'marching' ? Math.sin(w.walked / 7) * 8 : 0;
  // Legs, swinging as he marches.
  g.lineStyle(8, 0x2a4aa8, 1);
  g.lineBetween(x - 4, floor - 26, x - 4 + swing, floor - 3);
  g.lineBetween(x + 4, floor - 26, x + 4 - swing, floor - 3);
  g.fillStyle(0x1a1a2a, 1);
  g.fillRect(x - 9 + swing, floor - 5, 11, 5);
  g.fillRect(x - 2 - swing, floor - 5, 11, 5);
  // Red jacket with a white belt and gold buttons.
  g.fillStyle(0xd8302a, 1);
  g.fillRoundedRect(x - 13, floor - 56, 26, 33, 5);
  g.fillStyle(0xffffff, 1);
  g.fillRect(x - 13, floor - 33, 26, 4);
  g.fillStyle(0xf4c430, 1);
  g.fillCircle(x + dir * 3, floor - 48, 2);
  g.fillCircle(x + dir * 3, floor - 40, 2);
  g.fillRect(x - 15, floor - 56, 8, 4);
  g.fillRect(x + 7, floor - 56, 8, 4);
  // Arm swinging the other way.
  g.lineStyle(7, 0xd8302a, 1);
  g.lineBetween(x + dir * 12, floor - 53, x + dir * 14 - swing, floor - 33);
  // Head and the tall black hat.
  g.fillStyle(SKIN, 1);
  g.fillCircle(x, floor - 64, 9);
  g.fillStyle(0xe8443a, 0.6);
  g.fillCircle(x + dir * 5, floor - 61, 2.5);
  g.fillStyle(0x1a1a2a, 1);
  g.fillCircle(x + dir * 4, floor - 66, 2);
  g.fillRoundedRect(x - 10, floor - 92, 20, 22, 6);
  g.fillStyle(0xf4c430, 1);
  g.fillRect(x - 10, floor - 73, 20, 3);
  drawKey(g, x - dir * 13, floor - 44, w, toys);
}

// ------------------------------------------------------------- spinning tops

function drawTop(g, top, toys) {
  const c = toys.topCenter(top);
  const tilt = Math.sin(top.spin * 0.25) * 0.12;
  const r = TOP_RADIUS;
  const floor = (top.row + 1) * TILE;
  const tipX = c.x + Math.sin(tilt) * -TOP_HEIGHT;
  // The body: a fat disc, with stripes whizzing around it.
  const body = { x: c.x + Math.sin(tilt) * 6, y: c.y - 2 };
  g.fillStyle(0x000000, 0.15);
  g.fillEllipse(c.x, floor - 2, r * 1.6, 6);
  g.fillStyle(0xf4c430, 1);
  g.fillTriangle(body.x - r, body.y, body.x + r, body.y, tipX, floor - 1);
  g.fillStyle(0xe8443a, 1);
  g.fillEllipse(body.x, body.y, r * 2.2, 18);
  const colors = [0x3a7be8, 0xffffff, 0x4cbb5a];
  for (let i = 0; i < 3; i++) {
    const a = top.spin + (i * Math.PI * 2) / 3;
    const sx = body.x + Math.cos(a) * r * 0.9;
    if (Math.sin(a) > -0.2) {
      g.fillStyle(colors[i], 1);
      g.fillEllipse(sx, body.y + Math.sin(a) * 4, 8, 12);
    }
  }
  // The handle on top.
  g.fillStyle(0x6e4422, 1);
  g.fillRect(body.x - 3 + Math.sin(tilt) * 10, body.y - 20, 6, 14);
  // Whoosh lines.
  g.lineStyle(2, 0xffffff, 0.7);
  g.lineBetween(body.x - top.dir * (r + 6), body.y - 6, body.x - top.dir * (r + 16), body.y - 6);
  g.lineBetween(body.x - top.dir * (r + 4), body.y + 4, body.x - top.dir * (r + 12), body.y + 4);
}

// -------------------------------------------------------------- bouncy balls

function drawBall(g, b) {
  // Squashed flat when it hits the floor, stretched while it's flying fast.
  const squash = Math.min(0.25, Math.abs(b.vy) / 4000);
  const rx = BALL_RADIUS * (1 + squash * 0.5);
  const ry = BALL_RADIUS * (1 - squash * 0.3);
  g.fillStyle(0x000000, 0.12);
  g.fillEllipse(b.x, b.y + BALL_RADIUS + 3, rx * 1.4, 6);
  g.fillStyle(0xe8443a, 1);
  g.fillEllipse(b.x, b.y, rx * 2, ry * 2);
  // A wide stripe that rolls around as it goes.
  const roll = b.x / BALL_RADIUS;
  g.fillStyle(0xf4c430, 1);
  g.fillEllipse(
    b.x + Math.cos(roll) * rx * 0.3,
    b.y,
    rx * 2 * Math.abs(Math.sin(roll)) + 4,
    ry * 2
  );
  g.fillStyle(0x3a7be8, 1);
  g.fillCircle(b.x + Math.cos(roll + 1.5) * rx * 0.55, b.y - ry * 0.1, 5);
  g.fillStyle(0xffffff, 0.7);
  g.fillCircle(b.x - rx * 0.4, b.y - ry * 0.45, 5);
}

// ------------------------------------------------------------- the teddy bear

/**
 * The GIANT teddy bear chasing you, with the kid's arm coming down from
 * above, holding it by the head and walking it along.
 */
export function drawBear(g, pos, level, cam, clock) {
  const s = pos.size;
  const part = p => ({
    x: pos.x + p.cx * s,
    y: pos.top + p.cy * s,
    w: p.rx * s * 2,
    h: p.ry * s * 2,
  });
  const parts = BEAR_PARTS.map(p => ({ ...part(p), part: p.part }));
  const get = name => parts.filter(p => p.part === name);
  // Its feet take turns lifting with each step.
  const step = pos.step * Math.PI;
  const feet = get('foot');
  feet.forEach((f, i) => {
    f.y -= Math.max(0, Math.sin(step + i * Math.PI)) * s * 0.03;
  });
  for (const f of feet) {
    g.fillStyle(BROWN, 1);
    g.fillEllipse(f.x, f.y, f.w, f.h);
    g.fillStyle(BROWN_LIGHT, 1);
    g.fillEllipse(f.x + f.w * 0.25, f.y, f.w * 0.4, f.h * 0.7);
  }
  for (const e of get('ear')) {
    g.fillStyle(BROWN, 1);
    g.fillEllipse(e.x, e.y, e.w, e.h);
    g.fillStyle(BROWN_LIGHT, 1);
    g.fillEllipse(e.x, e.y, e.w * 0.55, e.h * 0.55);
  }
  const [body] = get('body');
  g.fillStyle(BROWN, 1);
  g.fillEllipse(body.x, body.y, body.w, body.h);
  g.fillStyle(BROWN_LIGHT, 1);
  g.fillEllipse(body.x + body.w * 0.12, body.y + body.h * 0.05, body.w * 0.6, body.h * 0.62);
  // Stitches down its tummy.
  g.lineStyle(3, BROWN_DARK, 0.8);
  for (let i = -3; i <= 3; i++) {
    const y = body.y + i * body.h * 0.08;
    g.lineBetween(body.x + body.w * 0.1, y - 4, body.x + body.w * 0.16, y + 4);
  }
  const [head] = get('head');
  g.fillStyle(BROWN, 1);
  g.fillEllipse(head.x, head.y, head.w, head.h);
  const [snout] = get('snout');
  g.fillStyle(BROWN_LIGHT, 1);
  g.fillEllipse(snout.x, snout.y, snout.w, snout.h);
  g.fillStyle(0x2a1a10, 1);
  g.fillEllipse(snout.x + snout.w * 0.2, snout.y - snout.h * 0.18, snout.w * 0.36, snout.h * 0.32);
  // A big stitched grin.
  g.lineStyle(4, 0x2a1a10, 1);
  g.beginPath();
  g.arc(snout.x, snout.y, snout.w * 0.32, 0.3, Math.PI - 0.6);
  g.strokePath();
  // Shiny button eyes.
  for (const dx of [-0.05, 0.2]) {
    const ex = head.x + head.w * dx;
    const ey = head.y - head.h * 0.12;
    g.fillStyle(0x1a1a2a, 1);
    g.fillCircle(ex, ey, s * 0.022);
    g.fillStyle(0xffffff, 0.8);
    g.fillCircle(ex - s * 0.006, ey - s * 0.008, s * 0.007);
  }
  // A red bow under its chin.
  const bow = { x: head.x + head.w * 0.18, y: head.y + head.h * 0.52 };
  g.fillStyle(0xe8443a, 1);
  g.fillTriangle(
    bow.x,
    bow.y,
    bow.x - s * 0.06,
    bow.y - s * 0.035,
    bow.x - s * 0.06,
    bow.y + s * 0.035
  );
  g.fillTriangle(
    bow.x,
    bow.y,
    bow.x + s * 0.06,
    bow.y - s * 0.035,
    bow.x + s * 0.06,
    bow.y + s * 0.035
  );
  g.fillCircle(bow.x, bow.y, s * 0.018);
  // Its paw, reaching out at you.
  const [paw] = get('paw');
  const reach = Math.sin(step * 2) * s * 0.01;
  g.fillStyle(BROWN, 1);
  g.fillEllipse(paw.x + reach, paw.y, paw.w, paw.h);
  g.fillStyle(BROWN_LIGHT, 1);
  g.fillEllipse(paw.x + reach + paw.w * 0.15, paw.y, paw.w * 0.5, paw.h * 0.55);
  drawKidArm(g, pos, head, cam);
}

/** The kid's arm, reaching down from way up above to hold the bear's head. */
function drawKidArm(g, pos, head, cam) {
  const s = pos.size;
  const grip = { x: head.x - head.w * 0.08, y: head.y - head.h * 0.4 };
  const sky = Math.min(cam.scrollY, 0) - GAME_HEIGHT;
  const wide = s * 0.15;
  // The sleeve of a stripy pyjama top, coming all the way down from the sky.
  const cuff = grip.y - s * 0.16;
  g.fillStyle(0x6ab0ff, 1);
  g.fillRect(grip.x - wide / 2 - 6, sky, wide + 12, cuff - sky);
  g.fillStyle(0xffffff, 0.6);
  for (let y = cuff - 34; y > sky; y -= 64) {
    g.fillRect(grip.x - wide / 2 - 6, y, wide + 12, 24);
  }
  g.fillStyle(0x3a7be8, 1);
  g.fillRoundedRect(grip.x - wide / 2 - 8, cuff - 16, wide + 16, 20, 6);
  // The wrist, and the back of the hand on top of the bear's head.
  g.fillStyle(SKIN, 1);
  g.fillRect(grip.x - wide * 0.4, cuff, wide * 0.8, grip.y - cuff);
  g.fillEllipse(grip.x + wide * 0.1, grip.y, wide * 1.5, s * 0.1);
  g.lineStyle(3, 0xd89a78, 1);
  for (let i = 0; i < 3; i++) {
    const kx = grip.x + wide * (0.1 + i * 0.18);
    g.lineBetween(kx, grip.y - s * 0.03, kx + 6, grip.y - s * 0.012);
  }
  // Fingers curled over the front of its head...
  for (let i = 0; i < 4; i++) {
    const fx = grip.x + wide * 0.62 + i * s * 0.008;
    const fy = grip.y - s * 0.012 + i * s * 0.026;
    g.fillStyle(SKIN, 1);
    g.fillEllipse(fx, fy, s * 0.075, s * 0.03);
    g.lineStyle(2, 0xc89070, 1);
    g.strokeEllipse(fx, fy, s * 0.075, s * 0.03);
    g.fillStyle(0xffe0e8, 1);
    g.fillEllipse(fx + s * 0.028, fy, s * 0.016, s * 0.016);
  }
  // ...and the thumb around the back.
  g.fillStyle(SKIN, 1);
  g.fillEllipse(grip.x - wide * 0.62, grip.y + s * 0.02, s * 0.045, s * 0.08);
  g.lineStyle(2, 0xc89070, 1);
  g.strokeEllipse(grip.x - wide * 0.62, grip.y + s * 0.02, s * 0.045, s * 0.08);
}
