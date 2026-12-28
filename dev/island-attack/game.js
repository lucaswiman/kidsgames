/** Screens, drawing and the main loop. The rules are in game-logic.js. */
import {
  WIDTH,
  HEIGHT,
  STEP,
  LEVELS,
  createGame,
  islandDistance,
  salmonLeft,
  updateGame,
} from './game-logic.js';
import { drawBones, drawPlayer, drawSalmon, drawSeaAndIsland } from './art.js';
import { createControls, STICK_RADIUS } from './controls.js';
import { drawText } from './font.js';
import { isMuted, playSound, toggleMute, unlockSound } from './sound.js';

const SAVE_KEY = 'island-attack-unlocked-level';
const END_SCREEN_DELAY = 0.7; // Seconds before a press counts, so nobody skips it by accident.
const BANNER_TIME = 1.8;
const LEVEL_PICKER_Y = 128;
const TOUCH_DEVICE = window.matchMedia('(pointer: coarse)').matches;

const canvas = document.getElementById('game');
canvas.width = WIDTH;
canvas.height = HEIGHT;
const ctx = canvas.getContext('2d');

function loadUnlocked() {
  try {
    const saved = Number(localStorage.getItem(SAVE_KEY));
    return Number.isInteger(saved) && saved > 0 && saved < LEVELS.length ? saved : 0;
  } catch {
    return 0; // Private browsing can block saving. Start from level 1.
  }
}

function unlock(levelIndex) {
  state.unlocked = Math.max(state.unlocked, levelIndex);
  try {
    localStorage.setItem(SAVE_KEY, String(state.unlocked));
  } catch {
    // Can't save, but the level stays unlocked until the page closes.
  }
}

const unlockedAtStart = loadUnlocked();
const state = {
  screen: 'title', // 'title', 'playing' or 'finished' (beat the last level)
  unlocked: unlockedAtStart, // Index of the highest level you can start from.
  levelIndex: unlockedAtStart,
  game: createGame(unlockedAtStart),
  bones: [],
  time: 0,
  endedAt: 0,
};
window.islandAttack = state; // For the browser tests, and for poking around in the console.

function startLevel(levelIndex) {
  state.screen = 'playing';
  state.levelIndex = levelIndex;
  state.game = createGame(levelIndex);
  state.bones = [];
  playSound('start');
}

function goToTitle() {
  state.screen = 'title';
  state.game = createGame(state.levelIndex);
  state.bones = [];
}

function pickLevel(change) {
  const picked = state.levelIndex + change;
  if (picked >= 0 && picked <= state.unlocked) {
    state.levelIndex = picked;
    state.game = createGame(picked);
  }
}

/** Which way a press on the title screen changes the level: -1, 1, or 0 to start playing. */
function levelChange({ code, point }) {
  if (code) {
    return { ArrowLeft: -1, ArrowRight: 1 }[code] || 0;
  }
  if (Math.abs(point.y - LEVEL_PICKER_Y - 7) > 20) {
    return 0;
  }
  const fromMiddle = point.x - WIDTH / 2;
  return Math.abs(fromMiddle) > 40 && Math.abs(fromMiddle) < 100 ? Math.sign(fromMiddle) : 0;
}

function onPress(press) {
  unlockSound();
  const { code, point } = press;
  if (code === 'KeyM' || (point && point.x > WIDTH - 24 && point.y < 20)) {
    toggleMute();
    return;
  }
  const isGo = Boolean(point) || code === 'Space' || code === 'Enter';

  if (state.screen === 'title') {
    const change = levelChange(press);
    if (change) {
      pickLevel(change);
    } else if (isGo) {
      startLevel(state.levelIndex);
    }
    return;
  }
  if (!isGo || state.time - state.endedAt < END_SCREEN_DELAY) {
    return;
  }
  if (state.screen === 'finished') {
    goToTitle();
  } else if (state.game.status === 'lost') {
    startLevel(state.levelIndex);
  } else if (state.game.status === 'won') {
    startLevel(state.levelIndex + 1);
  }
}

const controls = createControls({
  onPress,
  toGame(event) {
    const box = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - box.left) / box.width) * WIDTH,
      y: ((event.clientY - box.top) / box.height) * HEIGHT,
    };
  },
});

function handleEvent(event) {
  playSound(event.type);
  if (event.type === 'salmonDied') {
    state.bones.push({ y: event.y, age: 0 });
    return;
  }
  state.endedAt = state.time;
  if (event.type === 'won') {
    if (state.levelIndex === LEVELS.length - 1) {
      state.screen = 'finished';
    } else {
      unlock(state.levelIndex + 1);
    }
  }
}

function update() {
  state.time += STEP;
  for (const bones of state.bones) {
    bones.age += STEP;
  }
  state.bones = state.bones.filter(({ age }) => age < 1);
  if (state.screen === 'playing') {
    updateGame(state.game, controls.getMove(), STEP).forEach(handleEvent);
  }
}

function drawActors() {
  const { game } = state;
  const { island } = game.level;
  const actors = game.salmon.map(salmon => ({
    y: salmon.y,
    draw: () => drawSalmon(ctx, salmon, islandDistance(island, salmon.x, salmon.y) < 1.05),
  }));
  actors.push({ y: game.player.y, draw: () => drawPlayer(ctx, game.player, game.time) });
  // Things lower on the screen are closer to us, so draw them last.
  actors.sort((a, b) => a.y - b.y).forEach(actor => actor.draw());
}

function drawStick() {
  const stick = controls.getStick();
  if (!stick || !TOUCH_DEVICE) {
    return;
  }
  const { origin, tip } = stick;
  ctx.fillStyle = 'rgba(16, 24, 58, 0.35)';
  ctx.fillRect(Math.round(origin.x) - STICK_RADIUS, Math.round(origin.y) - 4, STICK_RADIUS * 2, 8);
  ctx.fillRect(Math.round(origin.x) - 4, Math.round(origin.y) - STICK_RADIUS, 8, STICK_RADIUS * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.fillRect(Math.round(tip.x) - 5, Math.round(tip.y) - 5, 10, 10);
}

function drawHud() {
  ctx.fillStyle = '#10183a';
  ctx.fillRect(0, 0, WIDTH, 14);
  drawText(ctx, `LEVEL ${state.levelIndex + 1}`, 32, 4);
  drawText(ctx, `SALMON LEFT ${salmonLeft(state.game)}`, WIDTH / 2, 4, '#ffb3c0');
}

function drawSpeaker() {
  const x = WIDTH - 17;
  ctx.fillStyle = isMuted() ? '#7a7f99' : '#ffffff';
  ctx.fillRect(x, 5, 3, 4);
  ctx.fillRect(x + 3, 4, 1, 6);
  ctx.fillRect(x + 4, 3, 1, 8);
  if (!isMuted()) {
    ctx.fillRect(x + 7, 5, 1, 4);
    ctx.fillRect(x + 9, 3, 1, 8);
  }
}

function drawMessage(title, color, hint) {
  ctx.fillStyle = 'rgba(16, 24, 58, 0.75)';
  ctx.fillRect(0, 82, WIDTH, 62);
  drawText(ctx, title, WIDTH / 2, 92, color, 3);
  if (state.time - state.endedAt > END_SCREEN_DELAY) {
    drawText(ctx, hint, WIDTH / 2, 126);
  }
}

/** A chunky triangle pointing left (-1) or right (1). */
function drawArrow(x, y, direction) {
  ctx.fillStyle = '#ffe14d';
  for (let i = 0; i < 7; i++) {
    ctx.fillRect(x - direction * i, y + 7 - i, 1, i * 2 + 1);
  }
}

function drawTitle() {
  const { levelIndex, unlocked } = state;
  drawText(ctx, 'ISLAND ATTACK', WIDTH / 2, 34, '#ffe14d', 3);
  drawText(ctx, 'A GAME BY BERTY', WIDTH / 2, 64);
  drawText(ctx, `LEVEL ${levelIndex + 1}`, WIDTH / 2, LEVEL_PICKER_Y, '#ffffff', 2);
  if (levelIndex > 0) {
    drawArrow(WIDTH / 2 - 66, LEVEL_PICKER_Y, -1);
  }
  if (levelIndex < unlocked) {
    drawArrow(WIDTH / 2 + 66, LEVEL_PICKER_Y, 1);
  }
  if (state.time % 1 < 0.7) {
    drawText(ctx, TOUCH_DEVICE ? 'TAP TO PLAY' : 'PRESS SPACE TO PLAY', WIDTH / 2, 156);
  }
  const help = TOUCH_DEVICE ? 'SLIDE YOUR FINGER TO MOVE' : 'ARROW KEYS TO MOVE';
  drawText(ctx, help, WIDTH / 2, 192, '#bfe9ff');
  drawText(ctx, "DON'T TOUCH THE SALMON!", WIDTH / 2, 206, '#ffb3c0');
}

function draw() {
  const { game, screen, time } = state;
  drawSeaAndIsland(ctx, state.levelIndex, time);
  if (screen === 'title') {
    drawPlayer(ctx, { ...game.player, y: 112, facing: 'down', walking: false }, time);
    drawTitle();
    drawSpeaker();
    return;
  }

  drawActors();
  state.bones.forEach(bones => drawBones(ctx, bones));
  drawStick();
  drawHud();
  drawSpeaker();

  const go = TOUCH_DEVICE ? 'TAP' : 'PRESS SPACE';
  if (screen === 'finished') {
    drawMessage('YOU WIN!', '#ffe14d', 'YOU BEAT EVERY LEVEL!');
  } else if (game.status === 'lost') {
    drawMessage('YOU LOSE!', '#ff6b6b', `${go} TO TRY AGAIN`);
  } else if (game.status === 'won') {
    drawMessage('YOU DID IT!', '#7dff8a', `${go} FOR LEVEL ${state.levelIndex + 2}`);
  } else if (game.time < BANNER_TIME) {
    drawText(ctx, `LEVEL ${state.levelIndex + 1}`, WIDTH / 2, 48, '#ffe14d', 3);
  }
}

let lastFrame = performance.now();
let unspent = 0;

function frame(now) {
  // Capped so that coming back from another tab doesn't fast-forward the game.
  unspent += Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;
  while (unspent >= STEP) {
    unspent -= STEP;
    update();
  }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
