import { TILE } from './constants.js';
import {
  isCatchingKind,
  isDeadlyKind,
  isPlatformKind,
  isSolidKind,
  isStickyKind,
  tileAt,
  tileAtPoint,
} from './level.js';

export function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Move `point` toward `anchor` until it is no farther than `maxDist` away. */
export function clampToRange(anchor, point, maxDist) {
  const d = dist(anchor, point);
  if (d <= maxDist) {
    return { x: point.x, y: point.y };
  }
  const t = maxDist / d;
  return { x: anchor.x + (point.x - anchor.x) * t, y: anchor.y + (point.y - anchor.y) * t };
}

/**
 * Does the level have moving solid bodies right now? A level can carry a list
 * `bodies` of rectangles { left, top, right, bottom, kind } that are solid
 * (and maybe sticky) like tiles of that kind, but anywhere, to the pixel: the
 * castle dragon's body is one (see dragonBoss.js). Most levels have none.
 */
function hasBodies(level) {
  return level.bodies !== undefined && level.bodies !== null && level.bodies.length > 0;
}

/** True if a circle overlaps any of the level's bodies for which `test(kind)` is true. */
function bodyTouches(level, p, r, test) {
  for (const b of level.bodies) {
    if (!test(b.kind)) {
      continue;
    }
    const cx = Math.max(b.left, Math.min(p.x, b.right));
    const cy = Math.max(b.top, Math.min(p.y, b.bottom));
    if ((p.x - cx) ** 2 + (p.y - cy) ** 2 < r * r) {
      return true;
    }
  }
  return false;
}

/** Is point (x, y) inside one of the level's solid bodies? */
function insideSolidBody(level, x, y) {
  return level.bodies.some(
    b => isSolidKind(b.kind) && x > b.left && x < b.right && y > b.top && y < b.bottom
  );
}

/** True if a circle overlaps any tile (or body) for which `test(kind)` is true. */
export function circleTouches(level, p, r, test) {
  const minCol = Math.floor((p.x - r) / TILE);
  const maxCol = Math.floor((p.x + r) / TILE);
  const minRow = Math.floor((p.y - r) / TILE);
  const maxRow = Math.floor((p.y + r) / TILE);
  for (let row = minRow; row <= maxRow; row++) {
    for (let col = minCol; col <= maxCol; col++) {
      if (!test(tileAt(level, col, row))) {
        continue;
      }
      // Closest point on this tile's square to the circle center.
      const cx = Math.max(col * TILE, Math.min(p.x, (col + 1) * TILE));
      const cy = Math.max(row * TILE, Math.min(p.y, (row + 1) * TILE));
      if ((p.x - cx) ** 2 + (p.y - cy) ** 2 < r * r) {
        return true;
      }
    }
  }
  return hasBodies(level) && bodyTouches(level, p, r, test);
}

export function circleHitsSolid(level, p, r) {
  return circleTouches(level, p, r, isSolidKind);
}

export function circleHitsDeadly(level, p, r) {
  return circleTouches(level, p, r, isDeadlyKind);
}

/**
 * Slide a circle of radius `r` from `from` toward `to` and return the last
 * spot where it still fits without overlapping a solid tile.
 */
export function castCircle(level, from, to, r, step = 2) {
  const d = dist(from, to);
  const steps = Math.max(1, Math.ceil(d / step));
  let last = { x: from.x, y: from.y };
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const p = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t };
    if (circleHitsSolid(level, p, r)) {
      return last;
    }
    last = p;
  }
  return last;
}

/**
 * If a circle at `p` is sitting on (or just above) the top of a one-way
 * platform, return the y of that platform's top; otherwise null. Platforms
 * only count from above: from below you pass right through.
 */
export function platformTopBelow(level, p, r, margin = 4) {
  const row = Math.floor((p.y + r + margin) / TILE);
  const top = row * TILE;
  if (p.y > top || p.y + r + margin < top) {
    return null;
  }
  const minCol = Math.floor((p.x - r * 0.7) / TILE);
  const maxCol = Math.floor((p.x + r * 0.7) / TILE);
  for (let col = minCol; col <= maxCol; col++) {
    if (isPlatformKind(tileAt(level, col, row))) {
      return top;
    }
  }
  return null;
}

/** True if the circle at `p` is resting against a sticky surface. */
export function isTouchingSticky(level, p, r, margin = 4) {
  return (
    circleTouches(level, p, r + margin, isStickyKind) ||
    platformTopBelow(level, p, r, margin) !== null
  );
}

/**
 * True if something (a wall, ice, a platform top, a spider web) is holding up
 * a circle at `p`.
 */
export function isSupported(level, p, r, margin = 6) {
  return (
    circleHitsSolid(level, p, r + margin) ||
    platformTopBelow(level, p, r, margin) !== null ||
    circleTouches(level, p, r + margin, isStickyKind)
  );
}

/** True if a circle at `p` is caught in a spider web (see isCatchingKind). */
export function circleCaught(level, p, r) {
  // Most levels have no webs, so don't bother looking.
  return (
    level.webs !== undefined && level.webs.length > 0 && circleTouches(level, p, r, isCatchingKind)
  );
}

/** Spots on top of nearby one-way platforms that an end let go at `p` could snap to. */
function platformSpots(level, p, r, searchDist) {
  const spots = [];
  const minCol = Math.floor((p.x - searchDist) / TILE);
  const maxCol = Math.floor((p.x + searchDist) / TILE);
  const minRow = Math.floor((p.y - searchDist) / TILE);
  const maxRow = Math.floor((p.y + searchDist + r) / TILE);
  for (let row = minRow; row <= maxRow; row++) {
    for (let col = minCol; col <= maxCol; col++) {
      if (!isPlatformKind(tileAt(level, col, row))) {
        continue;
      }
      const top = row * TILE;
      // Only from above (or from inside the top half after stretching up through it).
      if (p.y > top + TILE / 2) {
        continue;
      }
      const spot = {
        x: Math.max(col * TILE + 4, Math.min((col + 1) * TILE - 4, p.x)),
        y: top - r - 1,
      };
      if (dist(p, spot) <= searchDist && !circleHitsSolid(level, spot, r)) {
        spots.push(spot);
      }
    }
  }
  return spots;
}

/**
 * Where a falling circle moving from y0 down to y1 lands on a one-way
 * platform, or null if it doesn't cross one.
 */
export function platformLanding(level, x, y0, y1, r) {
  const fromRow = Math.floor((y0 + r) / TILE) + 1;
  const toRow = Math.floor((y1 + r) / TILE);
  for (let row = fromRow; row <= toRow; row++) {
    const top = row * TILE;
    if (y0 + r <= top && y1 + r > top) {
      const minCol = Math.floor((x - r * 0.7) / TILE);
      const maxCol = Math.floor((x + r * 0.7) / TILE);
      for (let col = minCol; col <= maxCol; col++) {
        if (isPlatformKind(tileAt(level, col, row))) {
          return top - r - 0.5;
        }
      }
    }
  }
  return null;
}

const SEARCH_DIRS = [];
for (let i = 0; i < 16; i++) {
  const a = (i / 16) * Math.PI * 2;
  SEARCH_DIRS.push({ x: Math.cos(a), y: Math.sin(a) });
}

/**
 * Find where a released end should stick. If it is already against a sticky
 * wall it stays put. Otherwise look a short distance around for one, so kids
 * don't have to be pixel-perfect. Returns null if nothing sticky is nearby.
 * `allowed(p)` can reject spots (for example, too far from the other end).
 */
export function findStickSpot(level, p, r, searchDist, allowed = () => true) {
  if (isTouchingSticky(level, p, r) && allowed(p)) {
    return { x: p.x, y: p.y };
  }
  let best = null;
  let bestDist = Infinity;
  for (const dir of SEARCH_DIRS) {
    const target = { x: p.x + dir.x * searchDist, y: p.y + dir.y * searchDist };
    const spot = castCircle(level, p, target, r);
    const d = dist(p, spot);
    if (d < bestDist && isTouchingSticky(level, spot, r) && allowed(spot)) {
      best = spot;
      bestDist = d;
    }
  }
  for (const spot of platformSpots(level, p, r, searchDist)) {
    const d = dist(p, spot);
    if (d < bestDist && allowed(spot)) {
      best = spot;
      bestDist = d;
    }
  }
  return best;
}

/** True if any point along the segment (thickened by `r`) touches a deadly tile. */
export function segmentTouchesDeadly(level, a, b, r, step = 6) {
  const d = dist(a, b);
  const steps = Math.max(1, Math.ceil(d / step));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const p = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    if (circleHitsDeadly(level, p, r)) {
      return true;
    }
  }
  return false;
}

/** Shortest distance from point `p` to segment `ab`. */
export function pointSegmentDist(p, a, b) {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const len2 = abx * abx + aby * aby;
  let t = len2 === 0 ? 0 : ((p.x - a.x) * abx + (p.y - a.y) * aby) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (a.x + abx * t), p.y - (a.y + aby * t));
}

function segmentsIntersect(a, b, c, d) {
  const cross = (o, p, q) => (p.x - o.x) * (q.y - o.y) - (p.y - o.y) * (q.x - o.x);
  const d1 = cross(c, d, a);
  const d2 = cross(c, d, b);
  const d3 = cross(a, b, c);
  const d4 = cross(a, b, d);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

/** Shortest distance between segments `ab` and `cd`. */
export function segmentSegmentDist(a, b, c, d) {
  if (segmentsIntersect(a, b, c, d)) {
    return 0;
  }
  return Math.min(
    pointSegmentDist(a, c, d),
    pointSegmentDist(b, c, d),
    pointSegmentDist(c, a, b),
    pointSegmentDist(d, a, b)
  );
}

/** How many pixels of the straight line from `a` to `b` pass through solid tiles (or bodies). */
export function solidLengthBetween(level, a, b, step = 3) {
  const d = dist(a, b);
  const steps = Math.max(1, Math.ceil(d / step));
  const bodies = hasBodies(level);
  let inside = 0;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = a.x + (b.x - a.x) * t;
    const y = a.y + (b.y - a.y) * t;
    if (isSolidKind(tileAtPoint(level, x, y)) || (bodies && insideSolidBody(level, x, y))) {
      inside++;
    }
  }
  return (inside * d) / steps;
}
