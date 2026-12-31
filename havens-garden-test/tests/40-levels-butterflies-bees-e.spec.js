// Batch E2: Level 1, 2 and 3 of Butterfly Catch and the Bee Garden.
const { test, expect } = require('@playwright/test');
const { bootGame } = require('./helpers');

const peek = (page) => page.evaluate(() => HGLevelsE.peek());
async function press(page, pick) {
  const h = (await peek(page)).hits.find(pick);
  await page.mouse.click(h.x + h.w / 2, h.y + h.h / 2);
  await page.waitForTimeout(150);
}
/** Straight to a level: the ones before it count as finished. */
const at = (page, game, level) => page.evaluate(([g, n]) => {
  HavensGarden.setCoachQuiet(0);
  const e = HavensGarden.getExtras(); e.levelsE = { v: 1, done: { [g]: n - 1 }, runs: {}, seen: { [g]: 1 }, at: { g, n } };
  if (g === 'hive') HavensGarden.enterHive(); else HavensGarden.startButterflyChase();
}, [game, level]);
const catchAll = (page, stop) => page.evaluate((n) => { HGField.debugNoSpider(); for (let i = 0; i < 40 && HGField.caught.length < n; i++) HGField.debugCatch(); return HGField.caught.map((c) => c.butterflyId); }, stop);

for (const [level, number, colors] of [[1, 8, 1], [2, 10, 3], [3, 12, 4]]) {
  test(`butterflies level ${level}: ${number} to catch, ${colors} colors`, async ({ page }) => {
    await bootGame(page); await at(page, 'butterflies', level);
    const got = await catchAll(page, number);
    expect(got.length).toBe(number); expect(new Set(got).size).toBeGreaterThanOrEqual(colors);
    await expect.poll(async () => (await peek(page)).phase, { timeout: 20000 }).toBe('finish');
    const s = await page.evaluate(() => ({ done: HGLevelsE.done('butterflies'), carrying: HavensGarden.getExtras().carrying.length, wins: HavensGarden.getExtras().netWins }));
    expect(s).toEqual({ done: level, carrying: number, wins: 1 });
    await press(page, (h) => h.id === 'place');
    await expect.poll(() => page.evaluate(() => HavensGarden.getState())).toBe('GREENHOUSE');
    expect((await peek(page)).phase).toBe('');              // she comes to let them go, no level screen in the way
  });
}

test('a color that is still missing keeps the level open', async ({ page }) => {
  await bootGame(page); await at(page, 'butterflies', 2);
  const r = await page.evaluate(() => { HGField.start({ level: 1, goal: 3, need: ['swallowtail'], have: ['monarch', 'monarch', 'monarch'] }); HGField.debugNoSpider(); HGField.update(0.03); return { done: HGField.done, need: HGField.peek().need, about: HGField.peek().flies.some((f) => f.id === 'swallowtail') }; });
  expect(r).toEqual({ done: 0, need: ['swallowtail'], about: true });
});

test('leaving Butterfly Catch keeps what she caught, and pays nothing twice', async ({ page }) => {
  await bootGame(page); await at(page, 'butterflies', 1);
  await catchAll(page, 5); await page.waitForTimeout(600);
  await page.evaluate(() => { HavensGarden.persist(); HavensGarden.goTitleHome(); }); await page.waitForTimeout(300);
  const coins = await page.evaluate(() => HavensGarden.flowerPoints());
  await page.evaluate(() => HavensGarden.startButterflyChase({ card: 1 }));
  await press(page, (h) => h.level === 1); await page.waitForTimeout(300);
  expect((await peek(page)).have[0]).toEqual(['any', 5, 8]);
  expect(await page.evaluate(() => HavensGarden.flowerPoints())).toBe(coins);
});

test('bees: two jars finish level 1, jars already on the shelf stay and do not count', async ({ page }) => {
  await bootGame(page);
  await page.evaluate(() => { HavensGarden.getExtras().jarsFull = 4; }); await at(page, 'hive', 1);
  expect((await peek(page)).have[0]).toEqual(['jar', 0, 2]);
  await expect.poll(async () => {
    const b = await page.evaluate(() => HGHive.peek().bees.find((q) => q.pollen && q.mode !== 'home' && q.mode !== 'in' && q.y > 130));
    if (b && !(await peek(page)).phase) await page.mouse.click(b.x, b.y);
    return (await peek(page)).phase;
  }, { timeout: 60000, intervals: [250] }).toBe('finish');
  expect(await page.evaluate(() => [HGLevelsE.done('hive'), HavensGarden.getExtras().jarsFull])).toEqual([1, 6]);
  await press(page, (h) => h.id === 'place');
  await expect.poll(() => page.evaluate(() => HavensGarden.getState())).toBe('MARKET');
});
