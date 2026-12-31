// Batch F1: Level 1, 2 and 3 of Flower Run and Fireflies.
const { test, expect } = require('@playwright/test');
const { bootGame } = require('./helpers');

const peek = (page) => page.evaluate(() => HGLevelsE.peek());
async function press(page, pick) {
  const h = (await peek(page)).hits.find(pick);
  await page.mouse.click(h.x + h.w / 2, h.y + h.h / 2);
  await page.waitForTimeout(200);
}
const start = (page, game, more = {}) => page.evaluate(([g, m]) => {
  HavensGarden.setCoachQuiet(0);
  const e = HavensGarden.getExtras(); delete e.levelsE; Object.assign(e, m);
  if (g === 'run') HavensGarden.startRunner(false, { worldId: 'meadow', journeyLevel: 1 }); else HavensGarden.enterFireflies({ card: 1 });
}, [game, more]);
const phase = (page) => expect.poll(async () => (await peek(page)).phase, { timeout: 20000 });
const pickAll = (page) => page.evaluate(() => { const s = HGRunner.getState(); HGRunner.debugSetCollected({ daisy: s.winFlowers }); HGRunner.triggerGoalCelebrate(); });
/** Lights every lantern of the night, as fast as the garden allows. */
const night = (page) => page.evaluate(() => { const n = HGLevelsE.GAMES.night.night; for (let i = 0; i < 9000 && HGLevelsE.GAMES.night.night === n && !HGLevelsE.peek().wait && !HGLevelsE.active(); i++) { const f = HGFireflies.peek(), q = f.flies.find((k) => k.mode === 'roam'); if (q && !f.done) { HGFireflies.press(q.x, q.y); } HavensGarden.debugStepFireflies(0.05); } });

test('Flower Run is in Butterfly Meadow from the first day, with one level screen', async ({ page }) => {
  await bootGame(page); await start(page, 'run', { opened: {} });
  const p = await peek(page); expect(p.phase).toBe('levels'); expect(p.demo).toBe(1);
  expect(await page.evaluate(() => HGRunner.getState().worldName)).toBe('Butterfly Meadow');
  await press(page, (h) => h.level === 2); expect((await peek(page)).phase).toBe('levels');  // still locked
  await press(page, (h) => h.level === 1); expect(await page.evaluate(() => [HGRunner.getState().winFlowers, HGRunner.getState().kneesLeft, !!HGRunner.getState().goalCard])).toEqual([30, 5, false]);
});

for (const [level, goal] of [[1, 30], [2, 50], [3, 70]]) test(`Flower Run level ${level}: ${goal} flowers, one finish card, coins once`, async ({ page }) => {
  await bootGame(page); await start(page, 'run', { worlds: { current: 'meadow', wins: { meadow: level - 1 }, runs: {}, best: {} } });
  await press(page, (h) => h.level === level);
  expect(await page.evaluate(() => HGRunner.getState().winFlowers)).toBe(goal);
  const coins = await page.evaluate(() => HavensGarden.getExtras().flowerPoints | 0);
  await pickAll(page); await phase(page).toBe('finish');
  const r = await page.evaluate(() => ({ done: HGLevelsE.done('run'), wins: HavensGarden.getExtras().worlds.wins.meadow, coins: HavensGarden.getExtras().flowerPoints | 0, state: HavensGarden.getState(), way: HavensGarden.getExtras().journeyDone.run }));
  expect(r).toEqual({ done: level, wins: level, coins: coins + 10, state: 'RUNNER', way: 1 });
  expect((await peek(page)).hits.map((h) => h.id).sort()).toEqual([level < 3 ? 'next' : 'again', 'levels', 'place'].sort());
});

test('the fifth bandage: one big Start over, same level, no win', async ({ page }) => {
  await bootGame(page); await start(page, 'run'); await press(page, (h) => h.level === 1);
  for (let i = 0; i < 5; i++) await page.evaluate(() => HGRunner.debugLoseKnee());
  await phase(page).toBe('again');
  const p = await peek(page); expect(p.hits.map((h) => h.id)).toEqual(['again']);
  await press(page, (h) => h.id === 'again');
  expect(await page.evaluate(() => [HGRunner.getState().kneesLeft, HGLevelsE.level, HGLevelsE.done('run'), HGRunner.getState().total])).toEqual([5, 1, 0, 0]);
});

test('Fireflies: two nights make a level, friends stay awake, coins as before', async ({ page }) => {
  await bootGame(page); await start(page, 'night', { flowerPoints: 100 });
  await press(page, (h) => h.level === 1); await night(page);
  let r = await page.evaluate(() => [HGLevelsE.GAMES.night.night, HavensGarden.getExtras().worlds.wins.night, HavensGarden.getExtras().flowerPoints, HGLevelsE.done('night'), HGFireflies.peek().awake[0]]);
  expect(r).toEqual([2, 1, 125, 0, 1]);
  await night(page); await phase(page).toBe('finish');
  r = await page.evaluate(() => [HavensGarden.getExtras().worlds.wins.night, HavensGarden.getExtras().flowerPoints, HGLevelsE.done('night')]);
  expect(r).toEqual([2, 150, 1]);
});

test('Fireflies: an earlier level again keeps every friend awake and gives no coins twice', async ({ page }) => {
  await bootGame(page); await start(page, 'night', { flowerPoints: 100, lanternsLit: 3, worlds: { current: 'meadow', wins: { night: 4 }, runs: {}, best: {} } });
  expect(await page.evaluate(() => HGLevelsE.done('night'))).toBe(2);
  await press(page, (h) => h.level === 1);
  expect(await page.evaluate(() => HGFireflies.peek().awake)).toEqual([1, 1, 1, 1, 0, 0]);
  await night(page); await night(page); await phase(page).toBe('finish');
  expect(await page.evaluate(() => { const e = HavensGarden.getExtras(); return [e.worlds.wins.night, e.flowerPoints, e.lanternsLit, HGLevelsE.done('night')]; })).toEqual([4, 100, 3, 2]);
});

test('Fireflies: lit lanterns wait for her', async ({ page }) => {
  await bootGame(page); await start(page, 'night', { lanternsLit: 4, worlds: { current: 'meadow', wins: { night: 1 }, runs: {}, best: {} } });
  await press(page, (h) => h.level === 1);
  expect(await page.evaluate(() => [HGFireflies.lit, HGLevelsE.GAMES.night.night])).toEqual([4, 2]);
});
