// World 1 Bug Book: twelve bugs from seven stops. The last tests need Woz's wiring and skip without it.
const { test, expect } = require('@playwright/test');
const { bootGame } = require('./helpers');

const open = async (page) => { await bootGame(page); if (!(await page.evaluate(() => !!window.HGBugs1))) await page.addScriptTag({ path: require('path').join(__dirname, '..', 'js', 'bugbook-w1.js') }); };

test('twelve different bugs, and each of the seven stops has at least one', async ({ page }) => {
  await open(page);
  const l = await page.evaluate(() => HGBugs1.list({}));
  expect(new Set(l.map((b) => b.id)).size).toBe(12); expect(l.every((b) => !b.found && b.fact && b.name)).toBe(true);
  expect([...new Set(l.map((b) => b.stop))].sort()).toEqual(['butterflies', 'color', 'greenhouse', 'hive', 'market', 'night', 'run']);
});

test('playing every stop finds all twelve, one time each', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const ex = {}, seen = [], go = () => HGBugs1.sync(ex).forEach((b) => seen.push(b.id)); go();
    ex.bugs = { ladybug: 1 }; go(); ex.bugs.grasshopper = 1; go(); ex.discoveredButterflies = {};
    HGField.KINDS.forEach((k) => { ex.discoveredButterflies[k.id] = 1; go(); });                       // only butterflies that really fly in the game
    for (let i = 1; i <= 6; i++) { ex.ghBlooms = i; go(); } ex.hiveWins = 1; go(); ex.cbnDone = ['a']; go(); const one = HGBugs1.has(ex, 'emperor'); ex.cbnDone.push('b'); go();
    ex.stats = { sales: 2 }; go(); const two = HGBugs1.has(ex, 'cabbage'); ex.stats.sales = 3; go(); ex.worlds = { wins: { night: 1 } }; go(); go();
    return { seen, one, two, count: HGBugs1.count(ex) };
  });
  expect(r.count).toBe(12); expect(r.seen.length).toBe(12); expect(new Set(r.seen).size).toBe(12); expect([r.one, r.two]).toEqual([false, false]);
});

test('an older save keeps what she found, quietly, and a find is never taken back', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(() => {
    const ex = { bugs: { ladybug: 4, bee: 2, grasshopper: 1, butterfly: 9 }, discoveredButterflies: { monarch: 1, morpho: 1 }, ghBlooms: 9, cbnDone: ['x', 'y'], journeyDone: { night: 1 } };
    const before = HGBugs1.count(ex), loud = HGBugs1.sync(ex).length, after = HGBugs1.count(ex); ex.cbnDone = []; ex.bugs = {};
    return { before, loud, after, later: HGBugs1.count(ex), junk: HGBugs1.count({ bugs: null, discoveredButterflies: 3, cbnDone: 'no', stats: 1, worlds: 0 }) };
  });
  expect(r).toEqual({ before: 9, loud: 0, after: 9, later: 9, junk: 0 });
});

test('in the game: the counter, the book, the fact card and the gate all follow her finds', async ({ page }) => {
  await bootGame(page); test.skip(!(await page.evaluate(() => !!window.HGBugs1)), 'needs scripts/bugbook-w1-wiring.patch');
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.waitForTimeout(700);
  await page.evaluate(() => { const ex = HavensGarden.getExtras(); ex.bugs.ladybug = 1; HavensGarden.enterBugBook(); });
  await page.waitForFunction(() => HGBugs1.has(HavensGarden.getExtras(), 'ladybug') && HGBugs1.ready() && HGBugs1.peek().cells.length === 12);
  const cell = async (i) => page.evaluate((n) => { const c = HGBugs1.peek().cells[n]; return [c.x + c.w / 2, c.y + c.h / 2]; }, i);
  const tap = async (p) => { const box = await page.locator('canvas').first().boundingBox(); await page.mouse.click(box.x + p[0], box.y + p[1]); await page.waitForTimeout(120); };
  await tap(await cell(0)); expect(await page.evaluate(() => HGBugs1.peek().open)).toBe('ladybug');
  await tap(await page.evaluate(() => { const c = HGBugs1.peek().close; return [c.x + c.w / 2, c.y + c.h / 2]; })); expect(await page.evaluate(() => HGBugs1.peek().open)).toBe(null);
  expect(await page.evaluate(() => !!HavensGarden.getExtras().world1BugGate)).toBe(false);
  await page.evaluate(() => { const ex = HavensGarden.getExtras(); HGBugs1.BUGS.forEach((id) => { ex.bugs1[id] = 1; }); });
  await page.waitForFunction(() => HavensGarden.getExtras().world1BugGate === 1);
  expect(errors).toEqual([]);
});
