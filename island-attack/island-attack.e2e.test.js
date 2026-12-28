const { test, expect } = require('@playwright/test');

const GAME = '/island-attack/index.html';

const player = page => page.evaluate(() => ({ ...window.islandAttack.game.player }));
/** From the title screen, through the level select screen, into the level. */
async function startPlaying(page) {
  await page.goto(GAME);
  await page.keyboard.press('Space');
  expect(await screen(page)).toBe('levels');
  await page.keyboard.press('Space');
  expect(await screen(page)).toBe('playing');
}

const status = page => page.evaluate(() => window.islandAttack.game.status);
const screen = page => page.evaluate(() => window.islandAttack.screen);

test('arrow keys move you', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await startPlaying(page);
  const start = await player(page);

  await page.keyboard.down('ArrowLeft');
  await expect.poll(async () => (await player(page)).x).toBeLessThan(start.x - 10);
  await page.keyboard.up('ArrowLeft');
  expect((await player(page)).y).toBe(start.y);
  expect(errors).toEqual([]);
});

test('touching a salmon loses, and takes you to the level select screen', async ({ page }) => {
  await startPlaying(page);
  // Standing still always loses. Bring a salmon close to make it quick.
  await page.evaluate(() => {
    const { game } = window.islandAttack;
    const { x, y } = game.player;
    const spot = { x: x + 30, y: y - 4, baseY: y - 4 };
    game.salmon.push({ kind: 'fryingPan', ...spot, speed: 60, age: 0, phase: 0 });
  });
  await expect.poll(() => status(page)).toBe('lost');
  await page.waitForTimeout(1200);
  await page.keyboard.press('Space');
  expect(await screen(page)).toBe('levels');
});

test('every kind of salmon can be drawn', async ({ page }) => {
  await startPlaying(page);
  const errors = await page.evaluate(async () => {
    const { SALMON_KINDS } = await import('./game-logic.js');
    const { drawSalmon } = await import('./art.js');
    const ctx = document.createElement('canvas').getContext('2d');
    return Object.keys(SALMON_KINDS).flatMap(kind => {
      try {
        drawSalmon(ctx, { kind, x: 50, y: 50, age: 0 }, false);
        return [];
      } catch (error) {
        return [`${kind}: ${error.message}`];
      }
    });
  });
  expect(errors).toEqual([]);
});

test('arrow keys pick a level, but not a locked one', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('island-attack-unlocked-level', '6'));
  await page.goto(GAME);
  await page.keyboard.press('Space');
  const levelIndex = () => page.evaluate(() => window.islandAttack.levelIndex);
  expect(await levelIndex()).toBe(6);
  await page.keyboard.press('ArrowRight');
  expect(await levelIndex()).toBe(6);
  await page.keyboard.press('ArrowUp');
  expect(await levelIndex()).toBe(1);
  await page.keyboard.press('ArrowLeft');
  expect(await levelIndex()).toBe(0);
});

test.describe('on an iPad', () => {
  test.use({ viewport: { width: 1180, height: 820 }, hasTouch: true });

  /** Tap a spot given in game pixels. */
  async function tapAt(page, x, y) {
    const box = await page.locator('canvas').boundingBox();
    await page.touchscreen.tap(box.x + (x / 320) * box.width, box.y + (y / 224) * box.height);
  }

  test('sliding a finger moves you, and lifting it stops you', async ({ page }) => {
    await page.goto(GAME);
    await tapAt(page, 160, 160);
    expect(await screen(page)).toBe('levels');
    await tapAt(page, 82, 66); // Level 1.
    expect(await screen(page)).toBe('playing');
    const start = await player(page);

    const touch = await page.context().newCDPSession(page);
    const send = (type, touchPoints) =>
      touch.send('Input.dispatchTouchEvent', { type, touchPoints });
    await send('touchStart', [{ x: 200, y: 600 }]);
    await send('touchMove', [{ x: 200, y: 540 }]);
    await expect.poll(async () => (await player(page)).y).toBeLessThan(start.y - 10);
    await send('touchEnd', []);
    await expect.poll(async () => (await player(page)).walking).toBe(false);
  });

  test('tapping a level plays it, unless it is locked', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('island-attack-unlocked-level', '2'));
    await page.goto(GAME);
    await tapAt(page, 160, 160);
    await tapAt(page, 199, 66); // Level 4 is locked.
    expect(await screen(page)).toBe('levels');
    await tapAt(page, 121, 66);
    expect(await screen(page)).toBe('playing');
    expect(await page.evaluate(() => window.islandAttack.levelIndex)).toBe(1);
  });
});
