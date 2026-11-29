import { TILE } from '../logic/constants.js';
import { isSolidKind, tileAt } from '../logic/level.js';
import { BEE_RADIUS, LOG_RADIUS, PECK_TIME } from '../logic/forest.js';

// Drawing for the Forest: giant mushrooms, hollow logs, woodpeckers and the
// holes they peck, squirrels and their acorns and pinecones, beehives and
// their bees, rolling logs, and leaf piles (with soggy ones sparkling a
// little, because they're hiding water).

const BARK = 0x7a4e2a;
const BARK_DARK = 0x4e3018;
const BARK_LIGHT = 0xa87648;
const LEAF_COLORS = [0xe0662a, 0xf0a02a, 0xc8401e, 0xe8c040, 0xa8622a];
const SOGGY_COLORS = [0x8a5a2a, 0x7a4a24, 0x9a6a30, 0x6e4a2a];

// A tiny repeatable random number, so leaves and spots don't jump around.
function hash(a, b) {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

/** Forest tiles that are drawn every frame: mushrooms, hollow logs and woodpecker holes. */
export function drawForestTiles(g, forest, clock) {
  for (const m of forest.mushrooms) {
    drawMushroom(g, forest.level, m);
  }
  for (const h of forest.level.hollowLogs) {
    drawHollowLog(g, h);
  }
  for (const wp of forest.woodpeckers) {
    wp.perches.forEach((p, i) => {
      if (i < wp.index) {
        drawHole(g, p, 1);
      } else if (i === wp.index && wp.state === 'peck') {
        // The hole getting bigger as it pecks.
        drawHole(g, p, 1 - wp.timer / PECK_TIME, clock);
      }
    });
  }
}

/** Things behind the slime: beehives, squirrels and woodpeckers. */
export function drawForestBehind(g, forest, clock) {
  for (const h of forest.hives) {
    drawHive(g, h, clock);
  }
  for (const s of forest.squirrels) {
    drawSquirrel(g, s, clock);
  }
  for (const wp of forest.woodpeckers) {
    drawWoodpecker(g, wp, clock);
  }
}

/** Things in front of the slime: leaf piles, acorns, rolling logs and bees. */
export function drawForestOver(g, forest, clock, slime) {
  for (const pile of forest.piles) {
    drawLeafPile(g, pile, clock, slime);
  }
  for (const a of forest.acorns) {
    drawAcorn(g, a.x, a.y, a.pinecone, a.spin);
  }
  for (const l of forest.logs) {
    drawRollingLog(g, l, forest.rolling(l), clock);
  }
  for (const h of forest.hives) {
    drawBees(g, h, clock);
  }
}

// ------------------------------------------------------------------ mushrooms

/** A giant mushroom: a red cap with white spots, on a fat stalk down to the ground. */
function drawMushroom(g, level, m) {
  const left = m.col * TILE;
  const right = (m.col + m.width) * TILE;
  const mid = (left + right) / 2;
  const top = m.row * TILE + m.squash * 5;
  // The stalk goes down to whatever is under it.
  let bottom = (m.row + 1) * TILE;
  const col = Math.floor(mid / TILE - (m.width % 2 === 0 ? 0.5 : 0));
  for (let row = m.row + 1; row < level.height && !isSolidKind(tileAt(level, col, row)); row++) {
    bottom = (row + 1) * TILE;
  }
  const stalkW = Math.min(TILE * 0.9, m.width * TILE * 0.32);
  g.fillStyle(0xf2e6cc, 1);
  g.fillRoundedRect(
    mid - stalkW / 2,
    (m.row + 1) * TILE - 8,
    stalkW,
    bottom - (m.row + 1) * TILE + 8,
    10
  );
  g.fillStyle(0xd8c8a8, 1);
  g.fillRect(mid + stalkW / 2 - 8, (m.row + 1) * TILE, 8, bottom - (m.row + 1) * TILE - 4);
  // The cap: a squashy dome, a bit wider than its tiles.
  const w = right - left + 12;
  const h = TILE + 10 - m.squash * 8;
  g.fillStyle(0xf0e0c0, 1);
  g.fillEllipse(mid, top + TILE - 6, w - 16, 18);
  g.fillStyle(0xd23a2a, 1);
  g.fillEllipse(mid, top + TILE - 10, w, h * 1.2);
  g.fillStyle(0xd23a2a, 1);
  g.fillRect(left - 6, top + TILE - 12, w, 8);
  // Gills underneath.
  g.lineStyle(2, 0xc8b490, 0.8);
  for (let x = left + 6; x < right - 6; x += 9) {
    g.lineBetween(x, top + TILE - 4, mid + (x - mid) * 0.6, top + TILE + 4);
  }
  g.fillStyle(0xff6a50, 0.6);
  g.fillEllipse(mid - w * 0.2, top + TILE * 0.3, w * 0.35, 10);
  // White spots.
  g.fillStyle(0xffffff, 1);
  for (let i = 0; i < m.width * 2; i++) {
    const sx = left + 8 + hash(m.col, i) * (right - left - 16);
    const sy = top + 8 + hash(i, m.row) * (TILE - 26);
    g.fillCircle(sx, sy, 4 + hash(i, m.col + 1) * 4);
  }
}

// ---------------------------------------------------------------- hollow logs

/** A hollow log lying on its side: bark on top and bottom, dark inside, rings at the ends. */
function drawHollowLog(g, h) {
  const left = h.col * TILE;
  const right = (h.col + h.length) * TILE;
  const top = (h.row - 1) * TILE;
  const bottom = (h.row + 2) * TILE;
  // The dark hollow inside.
  g.fillStyle(0x2a1a0e, 1);
  g.fillRect(left, h.row * TILE - 4, right - left, TILE + 8);
  // Bark on top and underneath.
  g.fillStyle(BARK, 1);
  g.fillRoundedRect(left, top + 4, right - left, TILE - 4, 14);
  g.fillRoundedRect(left, (h.row + 1) * TILE, right - left, TILE - 4, 14);
  g.fillStyle(BARK_LIGHT, 0.7);
  g.fillRect(left + 10, top + 10, right - left - 20, 5);
  g.lineStyle(3, BARK_DARK, 0.8);
  for (let x = left + 20; x < right - 10; x += 34) {
    const k = hash(x, h.row);
    g.lineBetween(x, top + 20 + k * 8, x + 22, top + 22 + k * 8);
    g.lineBetween(x + 10, bottom - 22 - k * 8, x + 30, bottom - 20 - k * 8);
  }
  // A bit of moss on top.
  g.fillStyle(0x5aa83e, 1);
  for (let x = left + 14; x < right - 14; x += 40) {
    g.fillEllipse(x + hash(x, 3) * 20, top + 6, 22, 8);
  }
  // The rings at each open end.
  for (const ex of [left, right]) {
    g.fillStyle(BARK_DARK, 1);
    g.fillEllipse(ex, h.row * TILE + TILE / 2, 26, TILE * 3 - 8);
    g.fillStyle(0xc8965a, 1);
    g.fillEllipse(ex, h.row * TILE + TILE / 2, 18, TILE * 3 - 20);
    g.fillStyle(0x2a1a0e, 1);
    g.fillEllipse(ex, h.row * TILE + TILE / 2, 12, TILE + 6);
  }
}

// ---------------------------------------------------------------- woodpeckers

/** A hole pecked in a tree trunk (`size` from 0 to 1 while it's being pecked). */
function drawHole(g, p, size, clock = 0) {
  const cx = (p.col + 0.5) * TILE;
  const cy = p.y;
  g.fillStyle(0x8a6a48, 1);
  g.fillEllipse(cx, cy, 30 * size, 36 * size);
  g.fillStyle(0x2a1a0e, 1);
  g.fillEllipse(cx, cy + 2, 22 * size, 28 * size);
  if (size < 1) {
    // Wood chips flying off.
    g.fillStyle(0xd8b888, 1);
    for (let i = 0; i < 3; i++) {
      const t = (clock * 3 + i / 3) % 1;
      g.fillRect(cx - p.side * (10 + t * 30), cy - 10 + t * 30 - i * 6, 4, 3);
    }
  }
}

/** A woodpecker: black and white, with a red cap, clinging to the side of a trunk. */
function drawWoodpecker(g, wp, clock) {
  const s = -wp.side; // which way it faces (toward the trunk)
  const flying = wp.state === 'fly';
  const bob = wp.state === 'peck' ? Math.abs(Math.sin(clock * 30)) * 5 : 0;
  const x = wp.x;
  const y = wp.y;
  // Tail propping it against the trunk.
  g.fillStyle(0x1e1e22, 1);
  g.fillTriangle(x - s * 2, y + 6, x + s * 4, y + 6, x + s * 6, y + 22);
  // Body.
  g.fillStyle(0x1e1e22, 1);
  g.fillEllipse(x, y, 16, 24);
  g.fillStyle(0xffffff, 1);
  g.fillEllipse(x - s * 3, y + 2, 7, 14);
  if (flying) {
    // Flapping wings.
    const flap = Math.sin(clock * 30) * 10;
    g.fillStyle(0x1e1e22, 1);
    g.fillTriangle(x, y - 2, x - 14, y - 6 - flap, x - 4, y + 4);
    g.fillTriangle(x, y - 2, x + 14, y - 6 - flap, x + 4, y + 4);
  }
  // Head, beak and red cap.
  const hx = x + s * (3 + bob);
  const hy = y - 13;
  g.fillStyle(0xffffff, 1);
  g.fillCircle(hx, hy, 7);
  g.fillStyle(0xe8302a, 1);
  g.fillCircle(hx - s, hy - 4, 5);
  g.fillStyle(0x3a3a3a, 1);
  g.fillTriangle(hx + s * 5, hy - 2, hx + s * 5, hy + 2, hx + s * 14, hy + 1);
  if (wp.state === 'sleep') {
    // Dozing: eyes shut, and a little "z".
    g.lineStyle(2, 0x000000, 1);
    g.lineBetween(hx + s * 1, hy, hx + s * 4, hy);
    const z = (clock % 2) / 2;
    g.lineStyle(2, 0x2a2a4a, 1 - z);
    const zx = x - s * 14;
    const zy = y - 24 - z * 14;
    g.lineBetween(zx, zy, zx + 7, zy);
    g.lineBetween(zx + 7, zy, zx, zy + 7);
    g.lineBetween(zx, zy + 7, zx + 7, zy + 7);
  } else {
    g.fillStyle(0x000000, 1);
    g.fillCircle(hx + s * 2, hy, 2);
  }
}

// ------------------------------------------------------------------ squirrels

/** A red squirrel with a big bushy tail, holding up an acorn when it's about to drop one. */
function drawSquirrel(g, s, clock) {
  const d = s.dir;
  const x = s.x;
  const y = s.y;
  const wag = Math.sin(s.tail * 4) * 3;
  // Bushy tail curling up behind.
  g.fillStyle(0xb8582a, 1);
  g.fillEllipse(x - d * 12, y - 12 + wag, 16, 30);
  g.fillEllipse(x - d * 16, y - 26 + wag, 14, 14);
  g.fillStyle(0xd8783a, 1);
  g.fillEllipse(x - d * 12, y - 14 + wag, 8, 20);
  // Body and head.
  g.fillStyle(0xc8642e, 1);
  g.fillEllipse(x, y, 18, 22);
  g.fillCircle(x + d * 6, y - 13, 8);
  g.fillTriangle(x + d * 2, y - 19, x + d * 6, y - 28, x + d * 8, y - 18);
  g.fillStyle(0xf6dcb4, 1);
  g.fillEllipse(x + d * 3, y + 2, 9, 14);
  g.fillStyle(0x000000, 1);
  g.fillCircle(x + d * 9, y - 15, 2);
  g.fillCircle(x + d * 14, y - 12, 1.5);
  if (s.state === 'windup') {
    // Holding an acorn up high... look out below!
    const shake = Math.sin(clock * 40) * 1.5;
    drawAcorn(g, x + d * 10 + shake, y - 30, s.pinecone, 0);
    g.fillStyle(0xc8642e, 1);
    g.fillRect(x + d * 6 - 2, y - 26, 4, 14);
  }
}

/** An acorn (or a pinecone) falling. */
function drawAcorn(g, x, y, pinecone, spin) {
  if (pinecone) {
    g.fillStyle(0x6e4220, 1);
    g.fillEllipse(x, y, 18, 26);
    g.fillStyle(0x9a6232, 1);
    for (let i = 0; i < 4; i++) {
      const off = Math.sin(spin + i) * 2;
      g.fillTriangle(
        x - 8 + off,
        y - 9 + i * 5,
        x + 8 + off,
        y - 9 + i * 5,
        x + off,
        y - 4 + i * 5
      );
    }
    return;
  }
  g.fillStyle(0xc89048, 1);
  g.fillEllipse(x, y + 3, 14, 16);
  g.fillStyle(0x7a4e2a, 1);
  g.fillEllipse(x, y - 4, 18, 9);
  g.fillRect(x - 1, y - 11, 3, 5);
  g.fillStyle(0xffffff, 0.4);
  g.fillCircle(x - 3, y + 2, 2);
}

// ---------------------------------------------------------------------- bees

/** A beehive hanging from a branch on a short stalk (it shakes when the bees are angry). */
function drawHive(g, h, clock) {
  const shake = h.shake > 0 ? Math.sin(clock * 50) * 3 : 0;
  const x = h.home.x + shake;
  const y = h.home.y;
  g.lineStyle(3, 0x5a3a1a, 1);
  g.lineBetween(h.home.x, y - 22, x, y - 14);
  const bands = [
    { dy: -12, w: 22, c: 0xd8a030 },
    { dy: -4, w: 34, c: 0xe8b440 },
    { dy: 5, w: 38, c: 0xd8a030 },
    { dy: 14, w: 32, c: 0xe8b440 },
    { dy: 21, w: 20, c: 0xd8a030 },
  ];
  for (const b of bands) {
    g.fillStyle(b.c, 1);
    g.fillEllipse(x, y + b.dy, b.w, 12);
  }
  g.fillStyle(0x3a2410, 1);
  g.fillEllipse(x, y + 8, 10, 8);
}

/** One little bee, with flappy wings. */
function drawBee(g, x, y, clock, i) {
  const flap = Math.sin(clock * 50 + i) > 0;
  g.fillStyle(0xffffff, 0.75);
  g.fillEllipse(x - 2, y - 5, 7, flap ? 8 : 4);
  g.fillEllipse(x + 3, y - 5, 7, flap ? 8 : 4);
  g.fillStyle(0xffd23a, 1);
  g.fillEllipse(x, y, 12, 9);
  g.fillStyle(0x1e1e22, 1);
  g.fillRect(x - 1, y - 4, 2, 8);
  g.fillRect(x + 3, y - 4, 2, 8);
}

/** The bees: a couple buzzing around the hive, or an angry swarm out chasing you. */
function drawBees(g, h, clock) {
  const out = h.state === 'chase' || h.state === 'return';
  const count = out ? 6 : h.state === 'warn' ? 4 : 2;
  const cx = out ? h.x : h.home.x;
  const cy = out ? h.y : h.home.y + 12;
  const spread = out ? BEE_RADIUS : h.state === 'warn' ? 22 : 18;
  for (let i = 0; i < count; i++) {
    const a = clock * (out ? 9 : 4) + (i * Math.PI * 2) / count;
    const r = spread * (0.6 + 0.4 * Math.sin(clock * 5 + i * 1.7));
    drawBee(g, cx + Math.cos(a) * r, cy + Math.sin(a * 1.3) * r * 0.7, clock, i);
  }
  if (h.state === 'chase') {
    // Angry little marks over the swarm.
    g.lineStyle(2, 0xe8302a, 0.9);
    const ax = cx;
    const ay = cy - BEE_RADIUS - 10;
    g.lineBetween(ax - 6, ay - 4, ax - 2, ay);
    g.lineBetween(ax + 6, ay - 4, ax + 2, ay);
  }
}

// --------------------------------------------------------------- rolling logs

/** A log rolling along (seen end-on: rings, and spokes that turn as it rolls). */
function drawRollingLog(g, l, rolling, clock) {
  const rock = rolling ? 0 : Math.sin(clock * 10) * 1.5;
  const x = l.x + rock;
  const y = l.y;
  g.fillStyle(BARK_DARK, 1);
  g.fillCircle(x, y, LOG_RADIUS);
  g.fillStyle(0xc8965a, 1);
  g.fillCircle(x, y, LOG_RADIUS - 5);
  g.lineStyle(2, 0x9a6a3a, 1);
  g.strokeCircle(x, y, LOG_RADIUS - 10);
  g.strokeCircle(x, y, LOG_RADIUS - 15);
  g.lineStyle(2, 0x7a4e2a, 0.8);
  for (let i = 0; i < 3; i++) {
    const a = l.spin + (i * Math.PI) / 3;
    g.lineBetween(
      x - Math.cos(a) * (LOG_RADIUS - 6),
      y - Math.sin(a) * (LOG_RADIUS - 6),
      x + Math.cos(a) * (LOG_RADIUS - 6),
      y + Math.sin(a) * (LOG_RADIUS - 6)
    );
  }
  if (rolling) {
    // Dust kicked up behind it.
    g.fillStyle(0xc8b490, 0.5);
    for (let i = 0; i < 3; i++) {
      const t = (clock * 3 + i / 3) % 1;
      g.fillCircle(x - l.dir * (LOG_RADIUS + t * 20), y + LOG_RADIUS - 4 - t * 8, 4 + t * 4);
    }
  }
}

// ----------------------------------------------------------------- leaf piles

/**
 * A pile of autumn leaves. Soggy piles (hiding water) are a bit darker and
 * twinkle with little blue sparkles: that's the clue! Once you've found the
 * water under one, its leaves are scattered and floating, so you can see it.
 */
function drawLeafPile(g, pile, clock, slime) {
  const left = pile.col * TILE;
  const right = (pile.col + pile.width) * TILE;
  const bottom = (pile.row + 1) * TILE;
  const inside =
    slime && slime.ends.some(e => e.x > left && e.x < right && e.y > bottom - TILE - 10);
  if (pile.water && pile.revealed) {
    // Just a few leaves floating on the puddle now.
    for (let i = 0; i < pile.width * 3; i++) {
      const lx = left + 6 + hash(pile.col, i) * (right - left - 12);
      const ly = bottom - TILE + 14 + Math.sin(clock * 2 + i) * 2;
      g.fillStyle(SOGGY_COLORS[i % SOGGY_COLORS.length], 0.9);
      g.fillEllipse(lx, ly, 12, 6);
    }
    return;
  }
  const colors = pile.water ? SOGGY_COLORS : LEAF_COLORS;
  const alpha = inside ? 0.55 : 0.97;
  const jiggle = pile.rustle;
  // The mound itself...
  // (It covers its whole cells, so you can't see what's under it.)
  g.fillStyle(pile.water ? 0x6e4424 : 0xb0602a, alpha);
  g.fillRect(left - 2, bottom - TILE + 6, right - left + 4, TILE - 6);
  g.fillEllipse((left + right) / 2, bottom - TILE + 10, right - left + 4, 30);
  // ...covered in leaves.
  const count = pile.width * 9;
  for (let i = 0; i < count; i++) {
    const u = hash(pile.col * 7 + i, pile.row);
    const v = hash(i, pile.col + pile.row * 3);
    const lx = left + u * (right - left);
    // Higher in the middle, like a heap.
    const hump = 10 + Math.sin(u * Math.PI) * (TILE - 4);
    const ly = bottom - 6 - v * hump + Math.sin(clock * 20 + i) * 4 * jiggle;
    g.fillStyle(colors[i % colors.length], alpha);
    g.fillEllipse(lx, ly, 14, 8);
  }
  if (pile.water) {
    // Little blue sparkles, twinkling now and then: water underneath!
    for (let i = 0; i < pile.width + 1; i++) {
      const tw = Math.sin(clock * 2.2 + i * 2.4 + pile.col);
      if (tw < 0.55) {
        continue;
      }
      const sx = left + 8 + hash(i, pile.col + 5) * (right - left - 16);
      const sy = bottom - 8 - hash(pile.col + 5, i) * (TILE - 24);
      const r = 2 + (tw - 0.55) * 9;
      g.fillStyle(0xbfe8ff, 0.95);
      g.fillTriangle(sx - r, sy, sx + r, sy, sx, sy - r * 1.6);
      g.fillTriangle(sx - r, sy, sx + r, sy, sx, sy + r * 1.6);
    }
    // And a damp dark edge where it's soaking through.
    g.fillStyle(0x2a5a7a, 0.35);
    g.fillRect(left - 2, bottom - 6, right - left + 4, 6);
  }
}
