import { describe, expect, it } from 'vitest';
import { LEVELS, WORLDS } from './levels.js';
import { parseLevel, TileKind, tileAt } from '../logic/level.js';
import { swingingVines, ZIP_HANG } from '../logic/jungle.js';
import { furnitureSize } from '../logic/haunted.js';
import { cablePath, CURSOR_HANG, popupCells, popupWindows } from '../logic/computer.js';
import { canGetBackFrom, solveLevel } from '../logic/solver.js';
import { END_RADIUS, ITEM_RADIUS, MAX_STRETCH, TILE } from '../logic/constants.js';
import { chaserPosition } from '../logic/hazards.js';
import { simulateDrop } from '../logic/warehouse.js';
import { ASTEROID_WARN, padCenter, simulateBooster } from '../logic/space.js';
import { CANE_LENGTH, CANE_THICK, caneShape, rainBottom, ropeDrop } from '../logic/candy.js';
import { isSolidKind } from '../logic/level.js';
import { armSwingSpot, armToss, simulateSpring, simulateToss } from '../logic/robots.js';
import { simulateJack, toppleNow } from '../logic/toys.js';
import { castCircle, circleHitsDeadly, circleHitsSolid, clampToRange } from '../logic/collision.js';
import { woodpeckerPerches } from '../logic/forest.js';
import {
  kitchenBlenders,
  kitchenBurners,
  kitchenFaucets,
  kitchenFridges,
  kitchenToasters,
  simulateToaster,
  toastCells,
} from '../logic/kitchen.js';
import { BombirdBoss, PAN_DEPTH, PAN_HALF, PAN_RISE } from '../logic/bombirdBoss.js';
import {
  boulderCells,
  mummyLiftSpot,
  mummyToss,
  pyramidBoulders,
  pyramidDarts,
  pyramidMummies,
  pyramidSandfalls,
  sandCells,
  secretDoors,
  simulateMummyToss,
} from '../logic/pyramid.js';
import {
  dinoFerns,
  dinoGeysers,
  dinoStompers,
  simulateFern,
  simulateGeyser,
  stomperCells,
} from '../logic/dino.js';
import {
  AXE_RADIUS,
  axeCells,
  axeHead,
  boulderCells as castleBoulderCells,
  boulderFlight,
  CATAPULT_ENTER,
  castleAxes,
  castleCatapults,
  castleDrawbridges,
  castlePortcullises,
  simulateCatapult,
} from '../logic/castle.js';
import { DragonBoss, RIDE_MARGIN, TORSO_HALF_H, TORSO_HALF_W } from '../logic/dragonBoss.js';
import {
  balloonPath,
  BASKET_SIT,
  KITE_STRING,
  RAINBOW_RIDE,
  rainbowArc,
  sleepingClouds,
} from '../logic/sky.js';

// A kid needs about this many seconds per drag when racing a chaser.
const SECONDS_PER_DRAG = 2.2;

/**
 * The checks every level has to pass (it can be finished, every item can be
 * reached, its things are in sensible places, and it needs its things). The
 * level checker is slow, so these are split between a few test files (see
 * levels.part*.test.js) that vitest runs side by side: `pick(def, index)` says
 * which levels a file checks. (Every level is checked by exactly one file:
 * see levels.test.js.)
 */
export function checkLevels(pick) {
  LEVELS.forEach((def, index) => {
    if (!pick(def, index)) {
      return;
    }
    describe(`${def.id} ${def.name}`, () => {
      const level = parseLevel(def);
      // One solve of the level, shared by the tests that need it (it's slow).
      let solvedOnce = null;
      const solved = () => solvedOnce || (solvedOnce = solveLevel(level));

      it('has what its type needs', () => {
        // A boss level with an exit also has power cores to collect (beating
        // the boss gives you the last one).
        if (def.type === 'collect' || (def.type === 'boss' && level.exit)) {
          expect(level.cores.length).toBeGreaterThan(0);
        } else {
          expect(level.cores.length).toBe(0);
        }
        if (def.type === 'escape') {
          expect(def.chaser).toBeTruthy();
        }
      });

      it('has its vines, ziplines and logs in sensible places', () => {
        for (const vine of swingingVines(def)) {
          // A vine hangs from a branch (or a wall), and a chandelier from the ceiling.
          const [col, row] = vine.at;
          expect(tileAt(level, col, row - 1)).not.toBe(TileKind.EMPTY);
          expect(tileAt(level, col, row)).toBe(TileKind.EMPTY);
        }
        for (const zip of def.ziplines || []) {
          // A zipline drops you somewhere safe.
          const [col, row] = zip.to;
          const end = { x: (col + 0.5) * 48, y: (row + 0.5) * 48 + ZIP_HANG };
          expect(simulateDrop(level, end)).toBeTruthy();
        }
        for (const log of def.logs || []) {
          // Logs float on the river.
          for (let col = log.from; col <= log.to; col++) {
            expect(tileAt(level, col, log.row)).toBe(TileKind.WATER);
          }
        }
      });

      it('has its sky rides going somewhere safe', () => {
        for (const balloon of def.balloons || []) {
          // A balloon drops you off somewhere safe.
          const path = balloonPath(balloon);
          const end = path[path.length - 1];
          expect(simulateDrop(level, { x: end.x, y: end.y - BASKET_SIT })).toBeTruthy();
        }
        for (const rainbow of def.rainbows || []) {
          // So does the end of a rainbow.
          const arc = rainbowArc(rainbow);
          const end = arc[arc.length - 1];
          expect(simulateDrop(level, { x: end.x, y: end.y - RAINBOW_RIDE })).toBeTruthy();
        }
        for (const island of def.islands || []) {
          // A floating island's path is open sky.
          const width = island.width || 3;
          const [c0, c1] = [island.from[0], island.to[0]].sort((a, b) => a - b);
          const [r0, r1] = [island.from[1], island.to[1]].sort((a, b) => a - b);
          for (let row = r0; row <= r1; row++) {
            for (let col = c0; col < c1 + width; col++) {
              expect(tileAt(level, col, row)).toBe(TileKind.EMPTY);
            }
          }
        }
        for (const kite of level.kites) {
          // A kite needs wind, and the end of its string hangs in open sky.
          expect(def.wind).toBeTruthy();
          const string = { x: kite.x, y: kite.y + KITE_STRING };
          expect(tileAt(level, Math.floor(string.x / 48), Math.floor(string.y / 48))).toBe(
            TileKind.EMPTY
          );
        }
      });

      it('has its space things in sensible places', () => {
        // Something that drops you lands safely, the normal way up (or upside
        // down, in a level with gravity switches).
        const gravities = level.switches.length ? [1, -1] : [1];
        const landsSafely = (from, simulate = simulateDrop) =>
          gravities.some(gravity => simulate({ ...level, gravity }, from));
        for (const t of def.teleporters || []) {
          // Each teleporter pad drops you somewhere safe by the other one.
          expect(landsSafely(padCenter(t.a))).toBe(true);
          expect(landsSafely(padCenter(t.b))).toBe(true);
          expect(tileAt(level, ...t.a)).toBe(TileKind.EMPTY);
          expect(tileAt(level, ...t.b)).toBe(TileKind.EMPTY);
        }
        // Each rocket booster blasts you somewhere you stick, safely.
        expect((def.boosters || []).length).toBe(level.boosters.length);
        for (const b of level.boosters) {
          expect(landsSafely(b, simulateBooster)).toBe(true);
        }
        for (const ufo of def.ufos || []) {
          // A UFO's drop spot is a setback, never a fall to your doom.
          const [col, row] = ufo.drop;
          expect(simulateDrop(level, { x: (col + 0.5) * 48, y: (row + 0.5) * 48 })).toBeTruthy();
          for (let c = ufo.from; c <= ufo.to; c++) {
            expect(tileAt(level, c, ufo.row)).toBe(TileKind.EMPTY);
          }
        }
        for (const lane of def.asteroids || []) {
          // Asteroids come in from an open edge of the level, with time to warn you first.
          const edge = lane.dir < 0 ? level.width - 1 : 0;
          expect(tileAt(level, edge, lane.row)).toBe(TileKind.EMPTY);
          expect(lane.every || 5).toBeGreaterThan(ASTEROID_WARN + 2);
        }
        for (const lift of def.elevators || []) {
          // A space elevator's shaft is open.
          const [r0, r1] = [lift.from, lift.to].sort((a, b) => a - b);
          for (let row = r0; row <= r1; row++) {
            for (let col = lift.col; col < lift.col + (lift.width || 2); col++) {
              expect(tileAt(level, col, row)).toBe(TileKind.EMPTY);
            }
          }
        }
        for (const zone of level.zeroG) {
          expect(zone.right).toBeLessThanOrEqual(level.pixelWidth);
          expect(zone.bottom).toBeLessThanOrEqual(level.pixelHeight);
        }
      });

      it('has its candy things in sensible places', () => {
        for (const rope of level.ropes) {
          // A licorice rope hangs from something and drops you off somewhere safe.
          expect(isSolidKind(tileAt(level, rope.col, rope.top / 48 - 1))).toBe(true);
          expect(simulateDrop(level, ropeDrop(rope))).toBeTruthy();
        }
        for (const cane of level.candyCanes) {
          // A candy cane hangs from the ceiling.
          expect(isSolidKind(tileAt(level, cane.col, cane.row - 1))).toBe(true);
        }
        for (const rect of def.iceWalls || []) {
          // King Claw's icy walls are walls in the map.
          for (let row = rect.from[1]; row <= rect.to[1]; row++) {
            for (let col = rect.from[0]; col <= rect.to[0]; col++) {
              expect(tileAt(level, col, row)).toBe(TileKind.WALL);
            }
          }
        }
      });

      it('has its haunted things in sensible places', () => {
        for (const f of def.furniture || []) {
          // Haunted furniture slides through open space, and nothing to collect is in its way.
          const { w, h } = furnitureSize(f);
          const [c0, c1] = [f.at[0], f.to[0]].sort((a, b) => a - b);
          const [r0, r1] = [f.at[1], f.to[1]].sort((a, b) => a - b);
          for (let row = r0; row < r1 + h; row++) {
            for (let col = c0; col < c1 + w; col++) {
              expect(tileAt(level, col, row)).toBe(TileKind.EMPTY);
              const inside = p => Math.floor(p.x / TILE) === col && Math.floor(p.y / TILE) === row;
              expect([...level.tokens, ...level.cores].some(inside)).toBe(false);
            }
          }
        }
        for (const lift of def.dumbwaiters || []) {
          // A dumbwaiter's shaft is open.
          const [r0, r1] = [lift.from, lift.to].sort((a, b) => a - b);
          for (let row = r0; row <= r1; row++) {
            for (let col = lift.col; col < lift.col + (lift.width || 1); col++) {
              expect(tileAt(level, col, row)).toBe(TileKind.EMPTY);
            }
          }
        }
        for (const pair of def.bookcases || []) {
          // Each bookcase stands on the floor and spins you out safely by the other one.
          for (const [col, row] of [pair.a, pair.b]) {
            expect(tileAt(level, col, row)).toBe(TileKind.EMPTY);
            expect(tileAt(level, col, row - 1)).toBe(TileKind.EMPTY);
            expect(isSolidKind(tileAt(level, col, row + 1))).toBe(true);
            expect(simulateDrop(level, padCenter([col, row]))).toBeTruthy();
          }
        }
      });

      it('has its computer things in sensible places', () => {
        const empty = (col, row) => tileAt(level, col, row) === TileKind.EMPTY;
        for (const popup of popupWindows(def)) {
          // A pop-up window opens in empty space.
          for (const c of popupCells(popup)) {
            expect(empty(c.col, c.row)).toBe(true);
          }
        }
        for (const cable of def.cables || []) {
          // Each cable plug is in an empty cell, and drops you somewhere safe.
          const path = cablePath(cable);
          for (const [col, row] of [cable.a, cable.b]) {
            expect(empty(col, row)).toBe(true);
          }
          expect(simulateDrop(level, path[0])).toBeTruthy();
          expect(simulateDrop(level, path[path.length - 1])).toBeTruthy();
        }
        for (const cursor of def.cursors || []) {
          // The mouse cursor drops you somewhere safe.
          const drop = padCenter(cursor.drop);
          expect(simulateDrop(level, { x: drop.x, y: drop.y + CURSOR_HANG })).toBeTruthy();
        }
        for (const pads of def.copyPads || []) {
          // Copy-paste pads lie on the floor, and the copy of you lands safely.
          for (const [col, row] of [pads.copy, pads.paste]) {
            expect(empty(col, row)).toBe(true);
            expect(isSolidKind(tileAt(level, col, row + 1))).toBe(true);
          }
          expect(simulateDrop(level, padCenter(pads.paste))).toBeTruthy();
        }
        for (const cell of [...level.viruses, ...level.circuitCells]) {
          // Viruses crawl, and wires run, along a floor, wall or ceiling.
          const next = [
            [0, 1],
            [0, -1],
            [1, 0],
            [-1, 0],
          ].some(([dc, dr]) => isSolidKind(tileAt(level, cell.col + dc, cell.row + dr)));
          expect(next).toBe(true);
        }
      });

      it('has its robot factory things in sensible places', () => {
        const empty = (col, row) => tileAt(level, col, row) === TileKind.EMPTY;
        const solidUnder = (col, row) => isSolidKind(tileAt(level, col, row + 1));
        // Each robot arm tosses you somewhere you can stick: it's only a setback.
        expect((def.arms || []).length).toBeLessThanOrEqual(level.robotArms.length);
        level.robotArms.forEach((arm, i) => {
          const toss = armToss(level, i);
          expect(simulateToss(level, armSwingSpot(level, arm, toss), toss)).toBeTruthy();
        });
        // Each spring pad launches you somewhere you stick, safely.
        expect((def.springs || []).length).toBe(level.springs.length);
        for (const s of level.springs) {
          expect(simulateSpring(level, s)).toBeTruthy();
        }
        for (const tube of def.tubes || []) {
          // Each end of a pneumatic tube is in an empty cell, and shoots you out somewhere safe.
          const path = cablePath(tube);
          expect(empty(...tube.a)).toBe(true);
          expect(empty(...tube.b)).toBe(true);
          expect(simulateDrop(level, path[0])).toBeTruthy();
          expect(simulateDrop(level, path[path.length - 1])).toBeTruthy();
        }
        for (const lift of def.lifts || []) {
          // A lift's shaft is open.
          const [r0, r1] = [lift.from, lift.to].sort((a, b) => a - b);
          for (let row = r0; row <= r1; row++) {
            for (let col = lift.col; col < lift.col + (lift.width || 2); col++) {
              expect(empty(col, row)).toBe(true);
            }
          }
        }
        for (const h of def.helpers || []) {
          // A robot helper walks along a floor, through open space.
          const [row, c0, c1] = [h.at[1], ...[h.at[0], h.to].sort((a, b) => a - b)];
          for (let col = c0; col <= c1; col++) {
            expect(empty(col, row)).toBe(true);
            expect(solidUnder(col, row)).toBe(true);
          }
        }
        for (const t of level.torches) {
          // Welding torches hang from the ceiling, with room under them for the sparks.
          expect(empty(t.col, t.row + 1)).toBe(true);
        }
        for (const p of level.patrols) {
          // Patrol robots walk on a floor.
          expect(solidUnder(p.col, p.row)).toBe(true);
        }
        if (level.alarmDoors.length) {
          // Alarm doors only slam shut when a patrol robot spots you.
          expect(level.patrols.length).toBeGreaterThan(0);
        }
        if (def.boss === 'boxer') {
          // Boxer Bot needs an arena to walk around in, and starts inside it.
          const { from, to } = def.arena;
          const col = Math.floor(level.robot.x / TILE);
          const row = Math.floor(level.robot.y / TILE);
          expect(col).toBeGreaterThanOrEqual(Math.min(from[0], to[0]));
          expect(col).toBeLessThanOrEqual(Math.max(from[0], to[0]));
          expect(row).toBeGreaterThanOrEqual(Math.min(from[1], to[1]));
          expect(row).toBeLessThanOrEqual(Math.max(from[1], to[1]));
        }
      });

      it('has its toy box things in sensible places', () => {
        const empty = (col, row) => tileAt(level, col, row) === TileKind.EMPTY;
        const solidUnder = (col, row) => isSolidKind(tileAt(level, col, row + 1));
        // Each jack-in-the-box launches you somewhere you stick, safely.
        expect((def.jacks || []).length).toBe(level.jacks.length);
        for (const j of level.jacks) {
          expect(simulateJack(level, j)).toBeTruthy();
        }
        for (const thing of [...level.windups, ...level.tops]) {
          // Wind-up toys and spinning tops go along a floor.
          expect(solidUnder(thing.col, thing.row)).toBe(true);
        }
        for (const ball of def.balls || []) {
          // A bouncy ball starts in open space.
          expect(empty(...ball.at)).toBe(true);
        }
        for (const t of def.trains || []) {
          // A toy train chugs along a floor, through open space.
          const [row, c0, c1] = [t.at[1], ...[t.at[0], t.to].sort((a, b) => a - b)];
          for (let col = c0; col < c1 + (t.length || 3); col++) {
            expect(empty(col, row)).toBe(true);
            expect(solidUnder(col, row)).toBe(true);
          }
        }
        // Towers of toy blocks stand on a floor, in cells that are empty in
        // the map, and when they topple over (in any order, here the order
        // they're listed in) every block lands somewhere, without burying
        // anything (the slime's start, the door, tokens, checkpoints or toys).
        const knocked = { ...level, tiles: level.tiles.map(r => r.slice()) };
        const cellOf = p => `${Math.floor(p.x / TILE)},${Math.floor(p.y / TILE)}`;
        const things = new Set(
          [
            level.start,
            level.exit,
            ...level.tokens,
            ...level.cores,
            ...level.checkpoints,
            ...level.jacks,
            ...level.windups,
            ...level.tops,
            ...level.springs,
          ]
            .filter(Boolean)
            .map(cellOf)
        );
        for (const tower of level.towers) {
          expect(solidUnder(tower.col, tower.row)).toBe(true);
          for (const c of tower.cells) {
            expect(def.map[c.row][c.col]).toBe('.');
          }
          const landings = toppleNow(knocked, tower);
          expect(landings.every(Boolean)).toBe(true);
          for (const c of [...tower.cells, ...landings]) {
            expect(things.has(`${c.col},${c.row}`)).toBe(false);
          }
        }
      });

      it('has its forest things in sensible places', () => {
        const empty = (col, row) => tileAt(level, col, row) === TileKind.EMPTY;
        const solidUnder = (col, row) => isSolidKind(tileAt(level, col, row + 1));
        for (const wp of def.woodpeckers || []) {
          // Woodpeckers peck holes in smooth tree trunks, from a side that's open.
          for (const [col, row] of wp.holes) {
            expect(def.map[row][col]).toBe('I');
          }
          for (const p of woodpeckerPerches(level, wp)) {
            expect(empty(p.col + p.side, p.row)).toBe(true);
          }
        }
        for (const sq of def.squirrels || []) {
          // Squirrels sit up on branches (one-way platforms), in open air.
          const [col, row] = sq.at;
          const [c0, c1] = [col, sq.to ?? col].sort((a, b) => a - b);
          for (let c = c0; c <= c1; c++) {
            expect(empty(c, row)).toBe(true);
            expect(tileAt(level, c, row + 1)).toBe(TileKind.PLATFORM);
          }
        }
        for (const h of def.hives || []) {
          // A beehive hangs from a branch or a ledge.
          const [col, row] = h.at;
          expect(empty(col, row)).toBe(true);
          const above = tileAt(level, col, row - 1);
          expect(isSolidKind(above) || above === TileKind.PLATFORM).toBe(true);
        }
        for (const l of def.rollingLogs || []) {
          // A rolling log rolls along a floor, through open space.
          const [row, c0, c1] = [l.at[1], ...[l.at[0], l.to].sort((a, b) => a - b)];
          for (let col = c0; col <= c1; col++) {
            expect(empty(col, row)).toBe(true);
            expect(solidUnder(col, row)).toBe(true);
          }
        }
        for (const pile of level.leafPiles) {
          // A leaf pile lies on the ground.
          for (const c of pile.cells) {
            expect(solidUnder(c.col, c.row)).toBe(true);
          }
        }
        for (const m of level.mushrooms) {
          // A giant mushroom's stalk stands on something.
          const mid = m.col + Math.floor(m.width / 2);
          let row = m.row + 1;
          while (row < level.height && !isSolidKind(tileAt(level, mid, row))) {
            row++;
          }
          expect(row).toBeLessThan(level.height);
        }
      });

      it('has its kitchen things in sensible places', () => {
        const empty = (col, row) => def.map[row]?.[col] === '.';
        const solidUnder = (col, row) => isSolidKind(tileAt(level, col, row + 1));
        for (const b of kitchenBurners(def)) {
          // Burners sit on a stove top.
          for (let k = 0; k < b.width; k++) {
            expect(empty(b.col + k, b.row)).toBe(true);
            expect(solidUnder(b.col + k, b.row)).toBe(true);
          }
        }
        for (const b of kitchenBlenders(def)) {
          // Blenders and mixers stand on a counter, with room for their jar.
          expect(empty(b.col, b.row)).toBe(true);
          expect(empty(b.col, b.row - 1)).toBe(true);
          expect(solidUnder(b.col, b.row)).toBe(true);
        }
        for (const p of def.rollingPins || []) {
          // A rolling pin rolls along a counter, through open space.
          const [row, c0, c1] = [p.at[1], ...[p.at[0], p.to].sort((a, b) => a - b)];
          for (let col = c0; col <= c1; col++) {
            expect(empty(col, row)).toBe(true);
            expect(solidUnder(col, row)).toBe(true);
          }
        }
        for (const f of kitchenFaucets(level)) {
          // A faucet hangs from something, and pours into a sink with walls
          // on both sides (high enough for the water to fill it up).
          expect(empty(f.col, f.row)).toBe(true);
          expect(isSolidKind(tileAt(level, f.col, f.row - 1))).toBe(true);
          expect(f.sink).toBeTruthy();
          for (let k = 0; k <= Math.ceil(f.fill); k++) {
            expect(isSolidKind(tileAt(level, f.sink.from - 1, f.sink.row - k))).toBe(true);
            expect(isSolidKind(tileAt(level, f.sink.to + 1, f.sink.row - k))).toBe(true);
          }
        }
        const cellOf = p => `${Math.floor(p.x / TILE)},${Math.floor(p.y / TILE)}`;
        const things = new Set(
          [level.start, level.exit, ...level.tokens, ...level.cores, ...level.checkpoints]
            .filter(Boolean)
            .map(cellOf)
        );
        for (const t of kitchenToasters(def)) {
          // A toaster sits on a counter and pops you somewhere you stick, and
          // its toast lands in empty space without burying anything.
          expect(empty(t.col, t.row)).toBe(true);
          expect(solidUnder(t.col, t.row)).toBe(true);
          expect(simulateToaster(level, t)).toBeTruthy();
          for (const c of toastCells(t)) {
            expect(empty(c.col, c.row)).toBe(true);
            expect(things.has(`${c.col},${c.row}`)).toBe(false);
          }
        }
        for (const f of kitchenFridges(def)) {
          // A fridge's doorway is open (until its door swings shut), and stands on the floor.
          for (const c of f.cells) {
            expect(empty(c.col, c.row) || def.map[c.row][c.col] === 'S').toBe(true);
          }
          expect(solidUnder(f.doorCol, f.r1)).toBe(true);
        }
      });

      it('has its pyramid things in sensible places', () => {
        const empty = (col, row) => def.map[row]?.[col] === '.';
        const solid = (col, row) => isSolidKind(tileAt(level, col, row));
        for (const m of pyramidMummies(def)) {
          // A mummy shuffles along a floor, with room to stand, and every
          // throw (back the way you came, from anywhere along its walk) lands
          // you somewhere you stick, safely: it's only a setback.
          const [c0, c1] = [m.col, m.to].sort((a, b) => a - b);
          for (let col = c0; col <= c1; col++) {
            expect(empty(col, m.row)).toBe(true);
            expect('.TC'.includes(def.map[m.row - 1][col])).toBe(true);
            expect(solid(col, m.row + 1)).toBe(true);
          }
          for (let x = m.from; x <= m.until; x += TILE / 2) {
            for (const side of [-1, 1]) {
              const toss = mummyToss(m, side);
              expect(simulateMummyToss(level, mummyLiftSpot(level, m, x), toss)).toBeTruthy();
            }
          }
        }
        for (const s of def.scarabs || []) {
          // Scarabs scuttle along a floor.
          const [c0, c1] = [s.at[0], s.to ?? s.at[0]].sort((a, b) => a - b);
          for (let col = c0; col <= c1; col++) {
            expect(solid(col, s.at[1] + 1)).toBe(true);
            expect(solid(col, s.at[1])).toBe(false);
          }
        }
        for (const b of pyramidBoulders(def)) {
          // A boulder rolls through open space, starting on a floor, and
          // smashes against something solid at the end of its path.
          for (const c of boulderCells(b)) {
            expect(empty(c.col, c.row)).toBe(true);
          }
          const [first, last] = [b.points[0], b.points[b.points.length - 1]];
          expect(solid(first.col, first.row + 1)).toBe(true);
          expect(tileAt(level, last.col, last.row + 1)).not.toBe(TileKind.EMPTY);
        }
        for (const d of pyramidDarts(level)) {
          // A dart trap is a hole in a wall, shooting out over open cells.
          expect(def.map[d.row][d.col]).toBe('#');
          expect(d.cells.length).toBeGreaterThan(0);
          for (const c of d.cells) {
            expect(empty(c.col, c.row) || 'TC'.includes(def.map[c.row][c.col])).toBe(true);
          }
        }
        for (const s of pyramidSandfalls(level)) {
          // A sandfall pours from the ceiling down onto a floor.
          expect(empty(s.col, s.row)).toBe(true);
          expect(solid(s.col, s.row - 1)).toBe(true);
          expect(s.bottom).toBeLessThan(level.pixelHeight);
        }
        for (const d of secretDoors(def)) {
          // A button lies on a floor, and a lever sticks out of a wall.
          if (d.kind === 'button') {
            expect(solid(d.col, d.row + 1)).toBe(true);
          } else {
            expect(solid(d.col - 1, d.row) || solid(d.col + 1, d.row)).toBe(true);
          }
        }
        for (const b of def.stoneBlocks || []) {
          // A sliding stone block's path is open.
          const width = b.width || 2;
          const [c0, c1] = [b.from[0], b.to[0]].sort((a, b2) => a - b2);
          const [r0, r1] = [b.from[1], b.to[1]].sort((a, b2) => a - b2);
          for (let row = r0; row <= r1; row++) {
            for (let col = c0; col < c1 + width; col++) {
              expect(empty(col, row)).toBe(true);
            }
          }
        }
      });

      it('needs its pyramid things', { timeout: 90000 }, async () => {
        // Each pyramid thing in a level has to matter. Without its secret
        // doors' buttons and levers (the doors are just walls then), the door
        // can't be reached. Quicksand, mummies, boulders, dart traps and
        // sandfalls only get in the way, so instead: if each one could never
        // be passed (its cells were lava), the door (or a token) couldn't be
        // reached either. So you have to deal with every one.
        const finished = r => r.exit && r.cores.every(Boolean) && r.tokens.every(Boolean);
        if ((def.secretDoors || []).length) {
          expect(finished(solveLevel(parseLevel({ ...def, secretDoors: [] })))).toBe(false);
        }
        if (def.world !== 'pyramid') {
          return;
        }
        const blocked = cells => {
          const l = parseLevel(def);
          for (const c of cells) {
            l.tiles[c.row][c.col] = TileKind.LAVA;
          }
          return finished(solveLevel(l));
        };
        const quicksand = [];
        def.map.forEach((line, row) =>
          [...line].forEach((ch, col) => ch === 'q' && quicksand.push({ col, row }))
        );
        const obstacles = [
          ...(quicksand.length ? [quicksand] : []),
          ...pyramidMummies(def).map(m => {
            const [c0, c1] = [m.col, m.to].sort((a, b) => a - b);
            const cells = [];
            for (let col = c0; col <= c1; col++) {
              cells.push({ col, row: m.row }, { col, row: m.row - 1 });
            }
            return cells;
          }),
          ...pyramidBoulders(def).map(boulderCells),
          ...pyramidDarts(level).map(d => d.cells),
          ...pyramidSandfalls(level).map(sandCells),
        ];
        for (const cells of obstacles) {
          await new Promise(resolve => setTimeout(resolve, 0));
          expect(blocked(cells)).toBe(false);
        }
      });

      it('has its dinosaur valley things in sensible places', () => {
        const empty = (col, row) => def.map[row]?.[col] === '.';
        const solid = (col, row) => isSolidKind(tileAt(level, col, row));
        for (const pit of level.tarPits) {
          // A tar pit sits in the ground.
          for (let k = 0; k < pit.width; k++) {
            expect(solid(pit.col + k, pit.row + pit.depth)).toBe(true);
          }
        }
        for (const g of dinoGeysers(def)) {
          // A geyser is a hole in the ground, and every blast lands you
          // somewhere you stick, safely: it never hurts.
          expect(empty(g.col, g.row)).toBe(true);
          expect(solid(g.col, g.row + 1)).toBe(true);
          expect(simulateGeyser(level, g)).toBeTruthy();
        }
        for (const f of dinoFerns(def)) {
          // A fern's stalk grows up from the ground (with room for it under the
          // leaf), and every fling lands you somewhere you stick, safely.
          const mid = Math.floor(f.x / TILE);
          expect(empty(mid, f.row + 1)).toBe(true);
          let row = f.row + 1;
          while (row < level.height && !solid(mid, row)) {
            row++;
          }
          expect(row).toBeLessThan(level.height);
          expect(simulateFern(level, f)).toBeTruthy();
        }
        for (const s of dinoStompers(def)) {
          // A stomping dinosaur walks along a floor, with room to stand.
          for (const c of stomperCells(s)) {
            for (let up = 0; up < 3; up++) {
              expect('.TCP'.includes(def.map[c.row - up][c.col])).toBe(true);
            }
            expect(solid(c.col, c.row + 1)).toBe(true);
          }
        }
        for (const n of def.longNecks || []) {
          // A long-neck dinosaur's back goes through open air, and its legs
          // reach down to the floor (or wade into water) 1 to 3 rows below.
          const width = n.width || 3;
          const [c0, c1] = [n.at[0], n.to].sort((a, b) => a - b);
          for (let col = c0; col < c1 + width; col++) {
            expect(empty(col, n.at[1])).toBe(true);
            let legs = 0;
            while (legs < 4 && empty(col, n.at[1] + 1 + legs)) {
              legs++;
            }
            const under = tileAt(level, col, n.at[1] + 1 + legs);
            expect(legs).toBeGreaterThanOrEqual(1);
            expect(legs).toBeLessThanOrEqual(3);
            expect(isSolidKind(under) || under === TileKind.WATER).toBe(true);
          }
        }
      });

      it('needs its dinosaur valley things', { timeout: 90000 }, async () => {
        // Each dinosaur valley thing in a level has to matter. Without its
        // geysers, giant ferns or long-neck dinosaurs, the door (or a token or
        // a chunk of amber) can't be reached. Tar pits, stomping dinosaurs and
        // quicksand only get in the way, so instead: if each one could never
        // be passed (its cells were lava), you couldn't finish either. So you
        // have to deal with every one.
        if (def.world !== 'dino') {
          return;
        }
        const finished = r => r.exit && r.cores.every(Boolean) && r.tokens.every(Boolean);
        for (const field of ['geysers', 'ferns', 'longNecks']) {
          if ((def[field] || []).length) {
            await new Promise(resolve => setTimeout(resolve, 0));
            expect(finished(solveLevel(parseLevel({ ...def, [field]: [] })))).toBe(false);
          }
        }
        const blocked = cells => {
          const l = parseLevel(def);
          for (const c of cells) {
            l.tiles[c.row][c.col] = TileKind.LAVA;
          }
          return finished(solveLevel(l));
        };
        const quicksand = [];
        def.map.forEach((line, row) =>
          [...line].forEach((ch, col) => ch === 'q' && quicksand.push({ col, row }))
        );
        const obstacles = [
          ...level.tarPits.map(p => p.cells),
          ...dinoStompers(def).map(stomperCells),
          ...(quicksand.length ? [quicksand] : []),
        ];
        for (const cells of obstacles) {
          await new Promise(resolve => setTimeout(resolve, 0));
          expect(blocked(cells)).toBe(false);
        }
      });

      it('has its castle things in sensible places', () => {
        const empty = (col, row) => def.map[row]?.[col] === '.';
        const solid = (col, row) => isSolidKind(tileAt(level, col, row));
        for (const c of castleCatapults(def)) {
          // A catapult stands on the floor. One that flings you lands you
          // somewhere you stick, safely; a boulder's flight ends somewhere.
          expect(empty(c.col, c.row)).toBe(true);
          expect(solid(c.col, c.row + 1)).toBe(true);
          if (c.boulder) {
            expect(boulderFlight(level, c).length).toBeGreaterThan(10);
          } else {
            expect(simulateCatapult(level, c)).toBeTruthy();
          }
        }
        for (const b of castleDrawbridges(def)) {
          // A drawbridge is hinged by a wall, and stands up against it (in
          // front of the gateway through it), and its lever sticks out of a wall.
          const top = b.raised[b.raised.length - 1];
          expect(solid(b.col - b.dir, b.row)).toBe(true);
          expect(solid(b.col - b.dir, top.row)).toBe(true);
          if (b.lever) {
            expect(solid(b.lever.col - 1, b.lever.row) || solid(b.lever.col + 1, b.lever.row)).toBe(
              true
            );
          }
        }
        for (const g of castlePortcullises(def)) {
          // A portcullis hangs from the ceiling, in empty cells, down to the floor.
          for (const c of g.cells) {
            expect(empty(c.col, c.row)).toBe(true);
          }
          expect(solid(g.col, g.row - 1)).toBe(true);
          expect(solid(g.col, g.row + g.height)).toBe(true);
        }
        for (const a of castleAxes(def)) {
          // An axe (or mace) hangs from the ceiling, and swings clear of the floor.
          expect(empty(a.col, a.row)).toBe(true);
          expect(solid(a.col, a.row - 1)).toBe(true);
          for (let k = 0; k <= 20; k++) {
            const head = axeHead(a, -a.swing + (2 * a.swing * k) / 20);
            expect(circleHitsSolid(level, head, AXE_RADIUS * 0.5)).toBe(false);
          }
        }
      });

      it('needs its castle things', { timeout: 90000 }, async () => {
        // Each castle thing in a level has to matter. Without its drawbridges
        // or the catapults that fling you, the door (or a token) can't be
        // reached. Portcullis gates, swinging axes, boulder catapults and
        // drawbridges on a timer only get in the way, so instead: if each one
        // could never be passed (its cells, or a drawbridge's gateway, were
        // lava), you couldn't finish either. So you have to deal with every one.
        if (def.world !== 'castle' || def.type === 'boss') {
          return;
        }
        const finished = r => r.exit && r.cores.every(Boolean) && r.tokens.every(Boolean);
        const without = changes => finished(solveLevel(parseLevel({ ...def, ...changes })));
        if ((def.drawbridges || []).length) {
          await new Promise(resolve => setTimeout(resolve, 0));
          expect(without({ drawbridges: [] })).toBe(false);
        }
        if (castleCatapults(def).some(c => !c.boulder)) {
          await new Promise(resolve => setTimeout(resolve, 0));
          expect(without({ catapults: def.catapults.filter(c => c.boulder) })).toBe(false);
        }
        const blocked = cells => {
          const l = parseLevel(def);
          for (const c of cells) {
            l.tiles[c.row][c.col] = TileKind.LAVA;
          }
          return finished(solveLevel(l));
        };
        const obstacles = [
          ...castlePortcullises(def).map(g => g.cells),
          ...castleAxes(def).map(axeCells),
          ...castleCatapults(def)
            .filter(c => c.boulder)
            .map(c => castleBoulderCells(level, c)),
          ...castleDrawbridges(def)
            .filter(b => !b.lever)
            .map(b => b.raised),
        ];
        for (const cells of obstacles) {
          await new Promise(resolve => setTimeout(resolve, 0));
          expect(blocked(cells)).toBe(false);
        }
      });

      if (def.boss === 'dragon') {
        it('lets you fling yourself onto the Dragon with a catapult', { timeout: 90000 }, () => {
          // (His body is solid, so he gets a level of his own.)
          const arena = parseLevel(def);
          const dragon = new DragonBoss(arena);
          expect(dragon.inArena(arena.robot)).toBe(true);
          const catapults = castleCatapults(def).filter(c => !c.boulder && dragon.inArena(c));
          expect(catapults.length).toBeGreaterThan(0);
          // Somewhere along his flight, a catapult in his arena lands you on him
          // (even when he wears his slippery chest plate).
          dragon.state = 'fly';
          for (const plate of [false, true]) {
            dragon.plate = plate;
            for (const c of catapults) {
              let lands = false;
              for (let x = dragon.minX; x <= dragon.maxX && !lands; x += TILE / 2) {
                dragon.x = x;
                dragon.placeBody();
                const landing = simulateCatapult(arena, c);
                lands = !!landing && dragon.bodyDist(landing) < END_RADIUS + RIDE_MARGIN;
              }
              expect(lands).toBe(true);
            }
          }
          // He's out of reach without a catapult: from nowhere you can get to
          // can you stretch to touch him, anywhere along his flight.
          const result = solved();
          for (let x = dragon.minX; x <= dragon.maxX; x += TILE / 2) {
            const body = {
              left: x - TORSO_HALF_W,
              right: x + TORSO_HALF_W,
              top: dragon.flyY - TORSO_HALF_H,
              bottom: dragon.flyY + TORSO_HALF_H,
            };
            for (const a of result.reached) {
              const q = {
                x: Math.max(body.left, Math.min(a.x, body.right)),
                y: Math.max(body.top, Math.min(a.y, body.bottom)),
              };
              if (Math.hypot(q.x - a.x, q.y - a.y) > MAX_STRETCH + END_RADIUS + 4) {
                continue;
              }
              const tip = castCircle(level, a, clampToRange(a, q, MAX_STRETCH), END_RADIUS, 4);
              expect(Math.hypot(tip.x - q.x, tip.y - q.y)).toBeGreaterThan(END_RADIUS + 4);
            }
          }
          // Shaken off from anywhere along his flight, you land on the arena
          // floor, and from there you can get back to a catapult, to the
          // crown jewel he drops (wherever he falls) and out of the door.
          for (let x = dragon.minX; x <= dragon.maxX; x += TILE) {
            const drop = simulateDrop(level, { x, y: dragon.flyY + TORSO_HALF_H + END_RADIUS + 4 });
            expect(drop).toBeTruthy();
            expect(dragon.inArena(drop)).toBe(true);
          }
          const drop = simulateDrop(level, { x: dragon.homeX, y: dragon.flyY + TILE });
          const after = solveLevel({ ...level, solverStart: drop, solverState: result.state });
          expect(after.exit).toBe(true);
          for (const c of catapults) {
            expect(after.touchersOf(c, CATAPULT_ENTER - END_RADIUS).length).toBeGreaterThan(0);
          }
          for (const x of [dragon.arena.left + TILE, dragon.arena.right - TILE]) {
            const prize = { x, y: dragon.floorY - TILE / 2 };
            expect(after.touchersOf(prize, ITEM_RADIUS).length).toBeGreaterThan(0);
          }
        });
      }

      if (def.boss === 'bombird') {
        it("lets you get into the Fried Bombird's frying pan", { timeout: 90000 }, () => {
          const bird = new BombirdBoss(level);
          // It starts in its arena, and drops you back safely on its floor after a hit.
          expect(bird.inArena(level.robot)).toBe(true);
          const drop = simulateDrop(level, bird.drop);
          expect(drop).toBeTruthy();
          expect(bird.inArena(drop)).toBe(true);
          // Somewhere along its flight, its pan can be reached (from the arena
          // and again from where it drops you), and you can still get to the
          // golden egg it lays and out of the door.
          const pans = [];
          for (let x = bird.minX; x <= bird.maxX; x += TILE / 2) {
            pans.push({ x, y: bird.flyY - PAN_RISE - PAN_DEPTH / 2 });
          }
          const reach = PAN_HALF / 2;
          const result = { ...solved() };
          result.canTouch = (p, r) => result.touchersOf(p, r).length > 0;
          expect(pans.some(p => result.canTouch(p, reach))).toBe(true);
          const after = solveLevel({ ...level, solverStart: drop, solverState: result.state });
          after.canTouch = (p, r) => after.touchersOf(p, r).length > 0;
          expect(pans.some(p => after.canTouch(p, reach))).toBe(true);
          expect(after.exit).toBe(true);
          const prize = { x: bird.minX, y: bird.floorY - TILE / 2 };
          expect(after.canTouch(prize, ITEM_RADIUS)).toBe(true);
          expect(after.canTouch({ ...prize, x: bird.maxX }, ITEM_RADIUS)).toBe(true);
        });
      }

      it('needs its kitchen things', { timeout: 90000 }, async () => {
        // Each kitchen thing in a level has to matter. Without its toaster (or
        // without its toast), the door can't be reached. Burners, blenders,
        // rolling pins, faucets and fridges only get in the way, so instead:
        // if each one could never be passed (its cells were lava), the door
        // couldn't be reached either. So you have to deal with every one.
        const finished = r => r.exit && r.cores.every(Boolean);
        const blocked = cells => {
          const l = parseLevel(def);
          for (const c of cells) {
            l.tiles[c.row][c.col] = TileKind.LAVA;
          }
          return finished(solveLevel(l));
        };
        const row = (col, r, width) =>
          Array.from({ length: width }, (_, k) => ({ col: col + k, row: r }));
        const toasters = def.toasters || [];
        if (toasters.length) {
          expect(finished(solveLevel(parseLevel({ ...def, toasters: [] })))).toBe(false);
          const noToast = toasters.map(t => ({ ...t, toast: undefined }));
          expect(finished(solveLevel(parseLevel({ ...def, toasters: noToast })))).toBe(false);
        }
        if (def.type === 'boss') {
          return;
        }
        const obstacles = [
          ...kitchenBurners(def).map(b => row(b.col, b.row, b.width)),
          ...kitchenBlenders(def).map(b => [{ col: b.col, row: b.row }]),
          ...(def.rollingPins || []).map(p => {
            const [c0, c1] = [p.at[0], p.to].sort((a, b) => a - b);
            return row(c0, p.at[1], c1 - c0 + 1);
          }),
          ...kitchenFaucets(level).map(f => {
            const cells = [];
            for (let r = f.row; r * TILE < f.floor; r++) {
              cells.push({ col: f.col, row: r });
            }
            return cells;
          }),
          ...kitchenFridges(def).map(f => {
            const cells = [];
            for (let r = f.r0; r <= f.r1; r++) {
              cells.push(...row(f.c0, r, f.c1 - f.c0 + 1));
            }
            return cells;
          }),
        ];
        for (const cells of obstacles) {
          await new Promise(resolve => setTimeout(resolve, 0));
          expect(blocked(cells)).toBe(false);
        }
      });

      it('needs its forest things', { timeout: 90000 }, () => {
        // Each forest thing the level checker can use has to matter: without
        // it, the door (or a honey jar) can't be reached. And the checker
        // never goes near the water hidden under a soggy leaf pile.
        const fields = ['woodpeckers', 'mushrooms', 'hollowLogs', 'leafPiles'].filter(
          f => (def[f] || []).length
        );
        for (const field of fields) {
          const without = solveLevel(parseLevel({ ...def, [field]: [] }));
          expect(without.exit && without.cores.every(Boolean)).toBe(false);
        }
        if (level.leafPiles.some(p => p.water)) {
          for (const p of solveLevel(level).reached) {
            expect(circleHitsDeadly(level, p, END_RADIUS * 0.6)).toBe(false);
          }
        }
      });

      it('can be finished with every tower of toy blocks knocked over', { timeout: 90000 }, () => {
        if (!level.towers.length) {
          return;
        }
        const toppled = new Set(level.towers.map((_t, i) => i));
        expect(solveLevel({ ...level, solverState: { toppled } }).exit).toBe(true);
      });

      it('never rains sour candy on ice cream (you have to stand on it)', () => {
        level.tiles.forEach((row, r) =>
          row.forEach((kind, col) => {
            if (kind !== TileKind.SOUR_CLOUD) {
              return;
            }
            const bottom = rainBottom(level, r, col) / TILE;
            for (let below = r + 1; below < bottom; below++) {
              expect(tileAt(level, col, below)).not.toBe(TileKind.ICE_CREAM);
            }
          })
        );
      });

      it('leaves room to crawl under every candy cane', () => {
        for (const cane of level.candyCanes) {
          const { pivot } = caneShape(cane, 0);
          let row = cane.row + 1;
          while (row < level.height && !isSolidKind(tileAt(level, cane.col, row))) {
            row++;
          }
          // A slime on the floor under the cane has to fit below its hook.
          const gap = row * TILE - (pivot.y + CANE_LENGTH);
          expect(gap).toBeGreaterThan(2 * END_RADIUS + CANE_THICK);
        }
      });

      it('can be finished, and every item can be reached', { timeout: 90000 }, async () => {
        // The checker is slow and never waits on anything; give vitest a turn
        // first so its messages don't time out over a long run of levels.
        await new Promise(resolve => setTimeout(resolve, 0));
        const result = solved();
        expect(result.exit).toBe(true);
        expect(result.tokens.every(Boolean)).toBe(true);
        expect(result.cores.every(Boolean)).toBe(true);
        // You have to collect every core (or pearl, crystal...), so none of them
        // can leave you stuck somewhere with no way back to the exit.
        for (const core of level.cores.filter(c => c.inBox === undefined)) {
          await new Promise(resolve => setTimeout(resolve, 0));
          expect(canGetBackFrom(level, result, core, ITEM_RADIUS)).toBe(true);
        }
        expect(result.checkpoints.every(Boolean)).toBe(true);
        expect(result.keys.every(Boolean)).toBe(true);
        expect(result.chests.every(Boolean)).toBe(true);
        expect(result.slimeMachines.every(Boolean)).toBe(true);
        // Every sleeping cloud can be woken up with a slime shot.
        expect(result.sleepingClouds).toHaveLength(sleepingClouds(level).length);
        expect(result.sleepingClouds.every(Boolean)).toBe(true);
        // Spare blobs a seagull barfs up must turn up somewhere you can get to.
        expect(result.blobSpots.every(Boolean)).toBe(true);
        // Every alien plant can be withered with a thrown moon rock.
        expect(result.plants).toHaveLength(level.plants.length);
        expect(result.plants.every(Boolean)).toBe(true);
        for (const gull of def.gulls || []) {
          if (gull.nice) {
            // Nice seagulls drop you somewhere safe.
            const [col, row] = gull.drop;
            expect(simulateDrop(level, { x: (col + 0.5) * 48, y: (row + 0.5) * 48 })).toBeTruthy();
          } else {
            // A level with mean seagulls needs spots for your barfed-up blobs.
            expect((def.blobSpots || []).length).toBeGreaterThanOrEqual(2);
          }
        }

        if (def.chaser) {
          // The chaser must leave enough time to reach the exit.
          let t = 0;
          while (t < 600) {
            const pos = chaserPosition(def.chaser, level, t);
            let caught;
            if (def.chaser.kind === 'rise') {
              caught = pos.y < level.exit.y + 24;
            } else if (def.chaser.kind === 'collapse') {
              // The bottom of the falling ceiling coming down to the door.
              caught = pos.y > level.exit.y - 24;
            } else if (def.chaser.kind === 'wall' || def.chaser.kind === 'bear') {
              // The firewall's front edge (or the teddy bear's snout) reaching the door.
              caught = pos.dir > 0 ? pos.x > level.exit.x - 24 : pos.x < level.exit.x + 24;
            } else {
              caught = pos.x + pos.radius > level.exit.x - 24;
            }
            if (caught) {
              break;
            }
            t += 0.1;
          }
          expect(t).toBeGreaterThan(result.exitMoves * SECONDS_PER_DRAG);
        }
      });
    });
  });
}
