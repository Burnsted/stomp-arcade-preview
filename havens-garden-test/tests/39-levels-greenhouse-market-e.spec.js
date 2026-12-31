// Batch E1: Level 1, 2 and 3 inside the Greenhouse and the Market.
const { test, expect } = require('@playwright/test');
const { bootGame } = require('./helpers');

const open = (page, id) => page.evaluate((g) => {
  HavensGarden.setCoachQuiet(0);
  if (g === 'market') HavensGarden.enterMarket(); else HavensGarden.enterGreenhouse();
}, id);
const peek = (page) => page.evaluate(() => HGLevelsE.peek());
async function press(page, pick) {
  const h = (await peek(page)).hits.find(pick);
  await page.mouse.click(h.x + h.w / 2, h.y + h.h / 2);
  await page.waitForTimeout(150);
}
/** An older save: the counts are there, the levels are not. */
const old = (page, blooms, sales) => page.evaluate(([b, s]) => {
  const e = HavensGarden.getExtras();
  delete e.levelsE; e.ghBlooms = b; e.stats = Object.assign({}, e.stats, { sales: s }); e.flowerPoints = 321;
  HavensGarden.persist();
}, [blooms, sales]);

test('opening a game shows three levels, only the first one open', async ({ page }) => {
  await bootGame(page); await old(page, 0, 0); await open(page, 'market');
  const p = await peek(page);
  expect(p.phase).toBe('levels');
  expect(p.hits.filter((h) => h.level).length).toBe(3);
  await press(page, (h) => h.level === 3);
  expect((await peek(page)).phase).toBe('levels');
  await press(page, (h) => h.level === 1);
  expect(await peek(page)).toMatchObject({ phase: '', game: 'market', level: 1 });
});

for (const [blooms, sales, gh, mk] of [[2, 0, 0, 0], [3, 1, 1, 1], [7, 2, 2, 2], [12, 9, 3, 3]]) {
  test(`an older save with ${blooms} blooms and ${sales} sales keeps what it earned`, async ({ page }) => {
    await bootGame(page); await old(page, blooms, sales); await open(page, 'market');
    expect(await page.evaluate(() => [HGLevelsE.done('greenhouse'), HGLevelsE.done('market'), HavensGarden.getExtras().flowerPoints])).toEqual([gh, mk, 321]);
    await page.reload(); await page.waitForFunction(() => window.HavensGarden && Assets.ready);
    expect(await page.evaluate(() => [HGLevelsE.done('greenhouse'), HGLevelsE.done('market')])).toEqual([gh, mk]);
  });
}

test('a sale by the bouquet counts its flowers, and one finish card opens the next level', async ({ page }) => {
  await bootGame(page); await old(page, 0, 0);
  await page.evaluate(() => { HavensGarden.getExtras().marketBouquets = [{ kinds: ['daisy', 'daisy', 'tulip', 'tulip', 'tulip', 'daisy'] }]; });
  await open(page, 'market'); await press(page, (h) => h.level === 1); await page.waitForTimeout(300);
  const s = (await peek(page)).slots.find((q) => q.kind === 'bouquet');
  expect(s.want).toBe('sell');
  await page.mouse.click(s.x + s.w / 2, s.y + s.h / 2);
  await expect.poll(async () => (await peek(page)).phase, { timeout: 15000 }).toBe('finish');
  expect(await page.evaluate(() => [HGLevelsE.done('market'), HavensGarden.getExtras().marketBouquets.length, !!HavensGarden.getTrophyCelebration()])).toEqual([1, 0, false]);
  await press(page, (h) => h.level === 2);
  expect(await peek(page)).toMatchObject({ phase: '', level: 2 });
});

test('leaving in the middle keeps the count, and playing again never takes a level back', async ({ page }) => {
  await bootGame(page); await old(page, 3, 0); await open(page, 'greenhouse');
  await press(page, (h) => h.level === 2);
  await page.evaluate(() => { HGLevelsE.event('greenhouse', ['any', 'daisy']); HavensGarden.persist(); HavensGarden.goTitleHome(); });
  await page.waitForTimeout(400); await open(page, 'greenhouse'); await press(page, (h) => h.level === 2);
  expect((await peek(page)).have[0]).toEqual(['daisy', 1, 2]);
  await page.evaluate(() => HavensGarden.goTitleHome()); await page.waitForTimeout(400);
  await open(page, 'greenhouse'); await press(page, (h) => h.level === 1);
  expect(await page.evaluate(() => HGLevelsE.done('greenhouse'))).toBe(1);
});
