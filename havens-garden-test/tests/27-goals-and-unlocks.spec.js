// Ted's play-test, Dec 25: show the goal first, everything is earned, new places open with coins.
const { test, expect } = require('@playwright/test');
const { bootGame, reloadAndCheck } = require('./helpers');

// These play with a finger, on the wide screen too
test.use({ hasTouch: true });

const tap = (page, r) => page.touchscreen.tap(r.x + r.w / 2, r.y + r.h / 2);
const tile = (page, id) => page.evaluate((i) => HavensGarden.getMenuPlaces().find((p) => p.id === i), id);

test.beforeEach(async ({ page }) => { await page.setViewportSize({ width: 1180, height: 820 }); });

test('a new garden: goal card first, then coins open Butterfly Catch, and it stays open', async ({ page }) => {
  await bootGame(page, { openAll: false });
  await tap(page, await tile(page, 'butterflies'));
  await tap(page, await tile(page, 'color'));
  expect(await page.evaluate(() => HavensGarden.getState())).toBe('MENU');

  await tap(page, await tile(page, 'run'));
  await page.waitForFunction(() => HavensGarden.getState() === 'RUNNER' && HGRunner.getState().goalCard);
  await page.waitForTimeout(700);
  expect(await page.evaluate(() => HGRunner.getState().duskT)).toBe(0); // nothing moves until she is ready
  await expect.poll(async () => { // the card ignores a tap in its first moments
    if (await page.evaluate(() => HGRunner.getState().goalCard)) await page.touchscreen.tap(590, 600);
    return page.evaluate(() => HGRunner.getState().duskT);
  }).toBeGreaterThan(0);

  await page.evaluate(() => {
    HGRunner.debugNoChase();
    HavensGarden.getExtras().flowerPoints = 6;
    HGRunner.debugSetCollected({ daisy: 29, tulip: 0, sunflower: 0, bluebell: 0 });
    HGRunner.debugSetEntities([{ kind: 'flower', type: 'daisy', lane: HGRunner.getState().lane, z: 0.3, high: 0, taken: 0 }]);
  });
  await page.waitForFunction(() => { const c = HavensGarden.getTrophyCelebration(); return c && c.unlock === 'butterflies'; });
  const play = await page.evaluate(() => HavensGarden.getUnlockPlayHit());
  await tap(page, play);
  await expect.poll(() => page.evaluate(() => HavensGarden.getState())).toBe('BUTTERFLY');
  expect(await page.evaluate(() => HavensGarden.getBouquet().length)).toBeGreaterThan(20); // the run was banked

  await reloadAndCheck(page, async () => {
    const o = await page.evaluate(() => ({ b: HGUnlocks.isOpen(HavensGarden.getExtras(), 'butterflies'), c: HGUnlocks.isOpen(HavensGarden.getExtras(), 'color') }));
    expect(o).toEqual({ b: true, c: false });
  });
});

test('a garden from before the ladder keeps every place it had', async ({ page }) => {
  await bootGame(page, { openAll: false });
  const o = await page.evaluate(() => {
    const ex = HavensGarden.getExtras();
    delete ex.opened;
    ex.cbnDone = ['page-15-simple-bee'];
    ex.flowerPoints = 4;
    return HGUnlocks.LADDER.map((s) => [s.id, HGUnlocks.isOpen(ex, s.id)]);
  });
  o.forEach(([id, open]) => expect(open, id).toBe(id !== 'night'));
});

test('a garden saved while Firefly Night was still a run goes back to a flower run', async ({ page }) => {
  await bootGame(page);
  const r = await page.evaluate(() => {
    HavensGarden.ensureWorldProgress();
    Object.assign(HavensGarden.getExtras().worlds, { current: 'night', flowers: 'meadow' });
    HavensGarden.startRunner(false);
    return [HavensGarden.getState(), HGRunner.getState().worldId];
  });
  expect(r).toEqual(['RUNNER', 'meadow']);
});

test('flowers she has not planted yet are still hers after starting a new run', async ({ page }) => {
  await bootGame(page);
  await page.evaluate(() => { HavensGarden.applyRunnerResultsToBasket({ byColor: { daisy: 7 } }); HavensGarden.goTitleHome(); });
  await page.waitForTimeout(200);
  await tap(page, await tile(page, 'run'));
  await page.waitForFunction(() => HavensGarden.getState() === 'RUNNER');
  expect(await page.evaluate(() => HavensGarden.getBouquet().length)).toBe(7);
});

test('Fireflies has its own Home tile, and Flower Run goes back to flowers after it', async ({ page }) => {
  await bootGame(page);
  await tap(page, await tile(page, 'night'));
  await expect.poll(() => page.evaluate(() => HavensGarden.getState())).toBe('FIREFLY');
  await page.evaluate(() => HavensGarden.goTitleHome());
  await page.waitForTimeout(200);
  await tap(page, await tile(page, 'run'));
  await expect.poll(() => page.evaluate(() => HavensGarden.getState() === 'RUNNER' && HGRunner.getState().worldId)).toBe('market');
});

test('Fireflies stays shut until she has the coins', async ({ page }) => {
  await bootGame(page, { openAll: false });
  await tap(page, await tile(page, 'night'));
  expect(await page.evaluate(() => HavensGarden.getState())).toBe('MENU');
});

for (const [name, width, height] of [['sideways', 1180, 820], ['upright', 820, 1180]]) {
  test('tablet ' + name + ': every place on Home is on the screen at once', async ({ page }) => {
    await page.setViewportSize({ width, height });
    await bootGame(page);
    const r = await page.evaluate(() => ({ n: HavensGarden.getMenuPlaces().length, max: HavensGarden.getMenuScroll().max }));
    expect(r).toEqual({ n: 13, max: 0 });
  });
}
