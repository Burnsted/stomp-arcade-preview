const { test } = require('@playwright/test');
const { bootGame, reloadAndCheck, expect } = require('./helpers');

const look = (page) => page.evaluate(() => HavensGarden.getFireflies());
const open = (page, card) => page.evaluate((c) => { HavensGarden.clearTrophyCelebration(); HavensGarden.enterFireflies({ card: c }); }, !!card);

/** Slides the jar to one firefly after another, stepping the game by hand so it is quick. */
const play = (page, untilLit) => page.evaluate((goal) => {
  let sec = 0;
  for (; sec < 240 && HGFireflies.lit < goal; sec += 1 / 30) {
    const g = HGFireflies.peek(), f = g.flies.filter((q) => q.mode === 'roam')
      .sort((a, b) => Math.hypot(a.x - g.jar.x, a.y - g.jar.y) - Math.hypot(b.x - g.jar.x, b.y - g.jar.y))[0];
    if (f) { HGFireflies.press(f.x, f.y); }
    HavensGarden.debugStepFireflies(1 / 30);
  }
  HGFireflies.release();
  return { sec, lit: HGFireflies.lit };
}, untilLit);

test('Firefly Night is a calm game of its own: a goal card, then a jar to slide, and nobody chasing', async ({ page }) => {
  await bootGame(page);
  await page.evaluate(() => HavensGarden.choosePlace('night'));
  expect(await page.evaluate(() => HavensGarden.getState())).toBe('FIREFLY');
  expect((await look(page)).card).toBe(true);
  const box = page.viewportSize();
  await page.waitForTimeout(500);
  await page.mouse.click(box.width / 2, box.height * 0.6);
  await expect.poll(async () => (await look(page)).card).toBe(false);
  // Slide the jar with a finger: it follows, and stays on the screen
  const g = await look(page);
  await page.mouse.move(g.jar.x, g.jar.y);
  await page.mouse.down();
  await page.mouse.move(box.width * 0.4, g.top + g.jar.h, { steps: 6 });
  await expect.poll(async () => Math.abs((await look(page)).jar.x - box.width * 0.4)).toBeLessThan(6);
  await page.mouse.move(box.width + 50, box.height + 50, { steps: 4 });
  await page.waitForTimeout(500);
  await page.mouse.up();
  const j = (await look(page)).jar;
  expect(j.x + j.w / 2).toBeLessThanOrEqual(box.width + 10);
  expect(j.y + j.h / 2).toBeLessThanOrEqual(box.height);
});

test('a tap brings the jar to a firefly and catches it', async ({ page }) => {
  await bootGame(page);
  await open(page);
  await expect.poll(async () => {
    const g = await look(page), f = g.flies.find((q) => q.mode === 'roam');
    if (f) await page.mouse.click(f.x, f.y);
    await page.waitForTimeout(350);
    return page.evaluate(() => HavensGarden.getExtras().fireflies | 0);
  }, { timeout: 20000 }).toBeGreaterThan(0);
});

test('every jarful lights a lantern, all six win the coins once, and the next level asks for more', async ({ page }) => {
  await bootGame(page);
  await page.evaluate(() => { window.requestAnimationFrame = () => 0; });
  await open(page);
  const before = await page.evaluate(() => HavensGarden.getExtras().flowerPoints | 0);
  expect((await play(page, 1)).lit).toBe(1);
  expect(await page.evaluate(() => HavensGarden.getExtras().flowerPoints)).toBe(before + 2);
  expect((await play(page, 6)).lit).toBe(6);
  const r = await page.evaluate(() => {
    for (let i = 0; i < 120; i++) HavensGarden.debugStepFireflies(1 / 30);
    const ex = HavensGarden.getExtras();
    return { win: HavensGarden.getFireflies().win, coins: ex.flowerPoints, wins: ex.worlds.wins.night, kept: ex.lanternsLit, flies: ex.fireflies, vase: HavensGarden.getBouquet().length };
  });
  expect(r).toEqual({ win: true, coins: before + 25, wins: 1, kept: 0, flies: 24, vase: 0 });
  const need = await page.evaluate(() => [1, 3, 5, 9].map((lv) => { HGFireflies.start(lv, 0); return HGFireflies.perLamp; }));
  expect(need).toEqual([4, 5, 5, 6]);
});

test('she can not lose, and doing nothing wins nothing', async ({ page }) => {
  await bootGame(page);
  await page.evaluate(() => { window.requestAnimationFrame = () => 0; });
  await open(page);
  const r = await page.evaluate(() => {
    for (let i = 0; i < 30 * 180; i++) HavensGarden.debugStepFireflies(1 / 30);
    const g = HavensGarden.getFireflies();
    return { lit: g.lit, win: g.win, state: HavensGarden.getState(), onScreen: g.flies.every((f) => f.x > 0 && f.x < innerWidth && f.y > 0 && f.y < innerHeight) };
  });
  expect(r).toEqual({ lit: 0, win: false, state: 'FIREFLY', onScreen: true });
});

test('the last level can still be won in about a minute', async ({ page }) => {
  await bootGame(page);
  await page.evaluate(() => { window.requestAnimationFrame = () => 0; HavensGarden.ensureWorldProgress(); HavensGarden.getExtras().worlds.wins = { night: 9 }; });
  await open(page);
  const r = await play(page, 6);
  expect(r.lit).toBe(6);
  expect(r.sec).toBeLessThan(75);
});

test('lit lanterns are still lit when she comes back', async ({ page }) => {
  await bootGame(page);
  await open(page);
  await play(page, 2);
  await page.evaluate(() => HavensGarden.goTitleHome());
  await reloadAndCheck(page, async () => {
    await open(page);
    expect((await look(page)).lit).toBe(2);
  });
});

test('the painted fireflies, jar and lanterns are all there', async ({ page }) => {
  const missing = [];
  page.on('response', (r) => { if (r.status() >= 400) missing.push(r.url()); });
  await bootGame(page);
  await open(page);
  await page.waitForTimeout(800);
  const sizes = await page.evaluate(() => Promise.all(['firefly/jar-back', 'firefly/jar-front', 'firefly/lantern-off', 'firefly/lantern-on', 'runner/firefly-1', 'runner/firefly-2']
    .map((n) => new Promise((ok) => { const im = new Image(); im.onload = () => ok(im.width); im.onerror = () => ok(0); im.src = './assets/' + n + '.webp'; }))));
  expect(sizes).toEqual([660, 660, 240, 240, 400, 400]);
  const list = await page.evaluate(() => fetch('./assets/offline-manifest.json').then((r) => r.json()).then((m) => m.files.filter((f) => /assets\/firefly\//.test(f)).length));
  expect(list).toBe(7);
  expect(missing).toEqual([]);
});

test('each night she wins wakes one friend who stays awake, and the sixth night ends in the Firefly Party', async ({ page }) => {
  await bootGame(page);
  await page.evaluate(() => { window.requestAnimationFrame = () => 0; });
  const seen = [];
  for (let night = 0; night < 7; night++) {
    await open(page);
    const before = await page.evaluate(() => HGFireflies.peek());
    await play(page, 6);
    const r = await page.evaluate(() => {
      for (let i = 0; i < 75; i++) HavensGarden.debugStepFireflies(1 / 30);
      const g = HGFireflies.peek();
      let sec = 2.5;
      for (; sec < 20 && !HavensGarden.getFireflies().win; sec += 1 / 30) HavensGarden.debugStepFireflies(1 / 30);
      return { party: g.party, awake: g.awake.filter((a) => a > 0.9).length, sec };
    });
    seen.push([before.nights, before.tonight, r.awake, r.party]);
    expect(r.sec).toBeLessThan(r.party ? 10 : 4);
  }
  expect(seen).toEqual([[0, 'bunny', 1, false], [1, 'hen', 2, false], [2, 'sheep', 3, false], [3, 'cottage', 4, false], [4, 'cow', 5, false], [5, 'barn', 6, true], [6, '', 6, true]]);
});
