const { test, expect } = require('@playwright/test');

const GAME = '/island-attack/index.html';

const player = page => page.evaluate(() => ({ ...window.islandAttack.game.player }));
const status = page => page.evaluate(() => window.islandAttack.game.status);
const screen = page => page.evaluate(() => window.islandAttack.screen);

test('arrow keys move you', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(GAME);
  await page.keyboard.press('Space');
  await expect.poll(() => screen(page)).toBe('playing');
  const start = await player(page);

  await page.keyboard.down('ArrowLeft');
  await expect.poll(async () => (await player(page)).x).toBeLessThan(start.x - 10);
  await page.keyboard.up('ArrowLeft');
  expect((await player(page)).y).toBe(start.y);
  expect(errors).toEqual([]);
});

test('touching a salmon loses, and you can try again', async ({ page }) => {
  await page.goto(GAME);
  await page.keyboard.press('Space');
  // Standing still always loses. Bring a salmon close to make it quick.
  await page.evaluate(() => {
    const { game } = window.islandAttack;
    const { x, y } = game.player;
    const spot = { x: x + 30, y: y - 4, baseY: y - 4 };
    game.salmon.push({ kind: 'pink', ...spot, speed: 60, age: 0, phase: 0 });
  });
  await expect.poll(() => status(page)).toBe('lost');
  await page.waitForTimeout(1200);
  await page.keyboard.press('Space');
  await expect.poll(() => status(page)).toBe('playing');
});

test.describe('on an iPad', () => {
  test.use({ viewport: { width: 1180, height: 820 }, hasTouch: true });

  test('sliding a finger moves you, and lifting it stops you', async ({ page }) => {
    await page.goto(GAME);
    await page.touchscreen.tap(590, 600);
    await expect.poll(() => screen(page)).toBe('playing');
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

  test('the arrows on the title screen pick a level you have reached', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('island-attack-unlocked-level', '2'));
    await page.goto(GAME);
    const levelIndex = () => page.evaluate(() => window.islandAttack.levelIndex);
    expect(await levelIndex()).toBe(2);
    const box = await page.locator('canvas').boundingBox();
    const tapAt = (x, y) =>
      page.touchscreen.tap(box.x + (x / 320) * box.width, box.y + (y / 224) * box.height);
    await tapAt(94, 135);
    expect(await levelIndex()).toBe(1);
    await tapAt(226, 135);
    expect(await levelIndex()).toBe(2);
    expect(await screen(page)).toBe('title');
  });
});
