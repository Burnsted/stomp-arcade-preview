// Batch E3: one simple achievement view, and My badges one at a time.
const { test, expect } = require('@playwright/test');
const { bootGame } = require('./helpers');

const peek = (page) => page.evaluate(() => HGAchieveE.peek());
async function press(page, pick) {
  const h = (await peek(page)).hits.find(pick);
  await page.mouse.click(h.x + h.w / 2, h.y + h.h / 2);
  await page.waitForTimeout(200);
}
const open = (page, done, more = {}) => page.evaluate(([d, m]) => {
  HavensGarden.setCoachQuiet(0);
  const e = HavensGarden.getExtras(); delete e.achieveE;
  e.levelsE = { v: 1, done: d, runs: {}, seen: { greenhouse: 1, market: 1, butterflies: 1, hive: 1 }, at: null };
  Object.assign(e, m); HavensGarden.enterBadgeBoard();
}, [done, more]);
const ALL = (n) => ({ greenhouse: n, market: n, butterflies: n, hive: n });

test('the level now is in the middle and one goal is lit', async ({ page }) => {
  await bootGame(page); await open(page, { greenhouse: 1 });
  await page.waitForTimeout(300);
  let p = await peek(page);
  expect(p.at).toBe(0); expect(p.goal).not.toBe('greenhouse');
  expect(p.hits.filter((h) => h.id === 'play').length).toBe(1);
  expect(p.hits.some((h) => h.id === 'move' && h.dir === -1)).toBe(false);
  await press(page, (h) => h.id === 'move' && h.dir === 1);
  await press(page, (h) => h.id === 'move' && h.dir === 1);
  p = await peek(page); expect(p.at).toBe(2); expect(p.hits.some((h) => h.id === 'move' && h.dir === 1)).toBe(false);
  await press(page, (h) => h.id === 'page' && h.dir === 1);
  expect((await peek(page)).goal).not.toBe(p.goal);
});

for (const [n, at] of [[1, 1], [2, 2], [3, 2]]) test(`level ${n} finished in all four games moves her on`, async ({ page }) => {
  await bootGame(page); await open(page, ALL(n)); await page.waitForTimeout(300);
  const p = await peek(page); expect(p.at).toBe(at);
  expect(p.seen.length).toBe(n === 3 ? 7 : n); // an older save already holds its awards, with no party
});

test('no button lies on another one and all are inside the page', async ({ page }) => {
  await bootGame(page); await open(page, { greenhouse: 1 }); await page.waitForTimeout(300);
  for (const pg of ['levels', 'badges']) {
    const { hits } = await peek(page), v = page.viewportSize();
    hits.forEach((a, i) => { expect(a.x).toBeGreaterThanOrEqual(0); expect(a.x + a.w).toBeLessThanOrEqual(v.width); expect(a.y + a.h).toBeLessThanOrEqual(v.height);
      expect(Math.min(a.w, a.h)).toBeGreaterThanOrEqual(44);
      hits.slice(i + 1).forEach((b) => expect(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h, pg + ' ' + a.id + '/' + b.id).toBe(false)); });
    if (pg === 'levels') await press(page, (h) => h.id === 'badges');
  }
});

test('My badges goes through every set one at a time and changes nothing', async ({ page }) => {
  await bootGame(page); await open(page, {}); await page.waitForTimeout(300);
  const state = () => page.evaluate(() => JSON.stringify([HavensGarden.getExtras().badges, HavensGarden.getExtras().flowerPoints]));
  const was = await state(), seen = new Set();
  await press(page, (h) => h.id === 'badges');
  for (let i = 0; i < 11; i++) { const p = await peek(page); expect(p.page).toBe('badges'); seen.add(p.badge); if (p.badge < 7) await press(page, (h) => h.id === 'tier' && h.n === 2); await press(page, (h) => h.id === 'flip' && h.dir === 1); }
  expect(seen.size).toBe(11); expect((await peek(page)).badge).toBe(0); expect(await state()).toBe(was);
  await press(page, (h) => h.id === 'back'); expect((await peek(page)).page).toBe('levels');
});

test('Play goes straight into the level', async ({ page }) => {
  await bootGame(page); await open(page, { greenhouse: 1 }, { journeyDone: { run: 1, greenhouse: 1, butterflies: 1, hive: 1, color: 1 }, opened: { butterflies: 1, color: 1 } });
  await page.waitForTimeout(300);
  await press(page, (h) => h.id === 'goal' && h.n === 3); await press(page, (h) => h.id === 'play');
  await expect.poll(() => page.evaluate(() => HavensGarden.getState())).toBe('HIVE');
  await expect.poll(() => page.evaluate(() => { const p = HGLevelsE.peek(); return [p.game, p.phase, HGLevelsE.playing('hive')]; })).toEqual(['hive', '', true]);
});

test('an award is given once, on the finish card, with no coins', async ({ page }) => {
  await bootGame(page); await open(page, { greenhouse: 3, market: 3, butterflies: 3, hive: 2 });
  const r = await page.evaluate(() => {
    const e = HavensGarden.getExtras(), c = e.flowerPoints; HGAchieveE.peek(); e.levelsE.done.hive = 3;
    return [HGAchieveE.awards('hive', 3).length, HGAchieveE.awards('hive', 3).length, e.flowerPoints - c];
  });
  expect(r).toEqual([2, 0, 0]);
});
