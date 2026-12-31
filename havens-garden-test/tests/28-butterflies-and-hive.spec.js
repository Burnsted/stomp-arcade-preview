const { test, expect } = require('@playwright/test');
const { bootGame } = require('./helpers');

/** Tap where the picture really is, the way a finger does. */
const tap = (page, p) => page.touchscreen.tap(p.x, p.y);
const center = (r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });

for (const [name, viewport] of [['tablet', { width: 1180, height: 820 }], ['phone', { width: 390, height: 844 }]]) {
  test.describe('on a ' + name, () => {
    test.use({ viewport, hasTouch: true });

    test('hive: tapping bees with pollen fills all four jars, then she can sell them', async ({ page }) => {
      await bootGame(page);
      await page.evaluate(() => HavensGarden.enterHive());
      const jars = await page.evaluate(() => HavensGarden.getHive().jarBoxes);
      for (const j of jars) {                                // every jar is on the screen
        expect(j.x).toBeGreaterThan(0);
        expect(j.x + j.w).toBeLessThan(viewport.width);
        expect(j.y + j.h).toBeLessThan(viewport.height);
      }
      await expect.poll(async () => {
        const h = await page.evaluate(() => HavensGarden.getHive());
        const bee = h.bees.find((b) => b.pollen && b.mode !== 'home' && b.mode !== 'in');
        if (bee && !h.done) await tap(page, bee);
        return h.done;
      }, { timeout: 60000, intervals: [350] }).toBe(true);
      expect(await page.evaluate(() => HavensGarden.getHive().shelf)).toBe(4);
      expect(await page.evaluate(() => HavensGarden.getHive().honey)).toBe(12);

      // Coming back to a full shelf still leaves her something to do
      await page.evaluate(() => { HavensGarden.goTitleHome(); HavensGarden.enterHive(); });
      await page.waitForTimeout(300);
      await page.evaluate(() => { for (let i = 0; i < 6; i++) HavensGarden.clearTrophyCelebration(); });
      await expect.poll(() => page.evaluate(() => !!HavensGarden.getHit('hiveSell'))).toBe(true);
      await tap(page, center(await page.evaluate(() => HavensGarden.getHit('hiveSell'))));
      await expect.poll(() => page.evaluate(() => HavensGarden.getState())).toBe('MARKET');
    });

    test('hive: a bee dragged and dropped anywhere still gets home', async ({ page }) => {
      await bootGame(page);
      await page.evaluate(() => HavensGarden.enterHive());
      await expect.poll(() => page.evaluate(() => HavensGarden.getHive().bees.some((b) => b.pollen))).toBe(true);
      const bee = await page.evaluate(() => HavensGarden.getHive().bees.find((b) => b.pollen));
      await page.mouse.move(bee.x, bee.y);
      await page.mouse.down();
      await page.mouse.move(bee.x + 60, bee.y + 80, { steps: 6 });
      await page.mouse.up();
      await expect.poll(() => page.evaluate(() => HavensGarden.getHive().drops)).toBe(1);
    });

    test('butterflies: small, always in sight, caught by touch, then let go in her greenhouse', async ({ page }) => {
      await bootGame(page);
      await page.evaluate(() => {
        for (let i = 0; i < 8; i++) HavensGarden.SAVE.beds[i] = { mix: ['tulip'], grown: 1, watered: 0 };
        HavensGarden.startButterflyChase();
        HGField.debugNoSpider();                               // his chase has its own test below
      });
      const first = await page.evaluate(() => HGField.peek());
      expect(first.span).toBeLessThan(first.herHeight * 0.4);
      await expect.poll(async () => {
        const s = await page.evaluate(() => ({ done: HGField.done, k: HGField.peek() }));
        if (s.done) return true;
        const her = { x: s.k.girl.x - s.k.camX, y: s.k.girl.y };
        const seen = s.k.flies.filter((f) => f.x > 10 && f.x < viewport.width - 10);
        seen.sort((a, b) => Math.hypot(a.x - her.x, a.y - her.y) - Math.hypot(b.x - her.x, b.y - her.y));
        await tap(page, seen[0] || { x: viewport.width / 2, y: viewport.height * 0.7 });
        return false;
      }, { timeout: 75000, intervals: [600] }).toBe(true);

      await expect.poll(async () => {
        await page.evaluate(() => HavensGarden.clearTrophyCelebration());
        return page.evaluate(() => !!HavensGarden.getHit('bugWinNursery'));
      }).toBe(true);
      await page.evaluate(() => { for (let i = 0; i < 6; i++) HavensGarden.clearTrophyCelebration(); });
      await tap(page, center(await page.evaluate(() => HavensGarden.getHit('bugWinNursery'))));
      await expect.poll(() => page.evaluate(() => HavensGarden.getState())).toBe('GREENHOUSE');
      const grownBefore = await page.evaluate(() => HavensGarden.SAVE.beds.reduce((n, b) => n + (b ? b.grown | 0 : 0), 0));
      await expect.poll(async () => {
        await tap(page, { x: viewport.width / 2, y: viewport.height * 0.6 });
        return page.evaluate(() => (HavensGarden.getExtras().carrying || []).length);
      }, { timeout: 20000, intervals: [500] }).toBe(0);
      const after = await page.evaluate(() => ({ home: HavensGarden.getExtras().homeFlies.length,
        grown: HavensGarden.SAVE.beds.reduce((n, b) => n + (b ? b.grown | 0 : 0), 0) }));
      expect(after.home).toBe(8);
      expect(after.grown).toBeGreaterThan(grownBefore);
      // They are home: the well-done card comes up and leads straight to the next level
      await expect.poll(async () => {
        await page.evaluate(() => { for (let i = 0; i < 9; i++) HavensGarden.clearTrophyCelebration(); });
        return page.evaluate(() => HavensGarden.homeCard && !!HavensGarden.getHit('homeCardNext'));
      }, { timeout: 15000 }).toBe(true);
      await tap(page, center(await page.evaluate(() => HavensGarden.getHit('homeCardNext'))));
      await expect.poll(() => page.evaluate(() => [HavensGarden.getState(), HGField.level, HavensGarden.homeCard])).toEqual(['BUTTERFLY', 2, false]);
    });
  });
}

test('butterflies: Haven never flickers between poses while she runs', async ({ page }) => {
  await bootGame(page);
  await page.evaluate(() => HavensGarden.startButterflyChase());
  const box = page.viewportSize();
  await page.mouse.move(box.width * 0.2, box.height * 0.7);
  await page.mouse.down();
  const flips = await page.evaluate(() => new Promise((done) => {
    let last = null, n = 0; const t0 = performance.now();
    const tick = () => {
      const f = HGField.peek().girl.face;
      if (last != null && f !== last) n++;
      last = f;
      if (performance.now() - t0 > 3000) done(n); else requestAnimationFrame(tick);
    };
    tick();
  }));
  await page.mouse.up();
  expect(flips).toBeLessThanOrEqual(2);
});

test('butterflies: the spider takes one back, then ends the game when she has none left', async ({ page }) => {
  await bootGame(page);
  await page.evaluate(() => { HavensGarden.startButterflyChase(); HGField.debugCatch(); });
  await page.waitForTimeout(1200);
  const slip = await page.evaluate(() => { const ev = HGField.debugTickle(); return { ev, n: HGField.caught.length, over: HGField.over }; });
  expect(slip).toEqual({ ev: [{ type: 'tickled' }], n: 0, over: false });
  // Left alone he walks up to her, tickles her, and she can try again
  await page.evaluate(() => { HGField.press(180, 600); HGField.release(); });
  await expect.poll(() => page.evaluate(() => HGField.over), { timeout: 25000 }).toBe(true);
  await expect.poll(() => page.evaluate(() => { HavensGarden.clearTrophyCelebration(); return !!HavensGarden.getHit('bugWinHome'); })).toBe(true);
  expect(await page.evaluate(() => HavensGarden.getExtras().netWins | 0)).toBe(0);
});

test('butterflies: the glowing one gives her wings, and he cannot catch her then', async ({ page }) => {
  await bootGame(page);
  await page.evaluate(() => { HavensGarden.startButterflyChase(); HGField.debugGlow(); });
  await expect.poll(async () => {
    const k = await page.evaluate(() => HGField.peek());
    const g = k.flies.find((f) => f.glow);
    if (g) await page.evaluate((p) => { HGField.press(p.x, p.y); HGField.release(); }, g);
    return k.wings > 0;
  }, { timeout: 15000, intervals: [250] }).toBe(true);
});

test('Butterfly Catch and the Hive open with the goal, the coins and what opens next', async ({ page }) => {
  await bootGame(page);
  for (const id of ['butterflies', 'hive']) {
    await page.evaluate(() => HavensGarden.goTitleHome());
    await page.waitForFunction((i) => HavensGarden.getMenuPlaces().some((p) => p.id === i), id);
    const r = await page.evaluate((i) => HavensGarden.getMenuPlaces().find((p) => p.id === i), id);
    await page.mouse.click(r.x + r.w / 2, r.y + r.h / 2);
    await expect.poll(() => page.evaluate(() => HavensGarden.gameCard)).toBe(true);
    await page.waitForTimeout(600);
    const box = page.viewportSize();
    await page.mouse.click(box.width / 2, box.height * 0.5);
    await expect.poll(() => page.evaluate(() => HavensGarden.gameCard)).toBe(false);
  }
});

test('butterflies: every level asks for more', async ({ page }) => {
  await bootGame(page);
  const goals = await page.evaluate(() => [1, 2, 3, 4, 5, 6, 7, 8, 9, 30].map(HGField.goalFor));
  for (let i = 1; i < goals.length - 1; i++) expect(goals[i]).toBeGreaterThan(goals[i - 1]);
  expect(goals[9]).toBe(goals[8]);
});

test('butterflies: she never twitches, however fast the taps come', async ({ page }) => {
  await bootGame(page);
  const quickest = await page.evaluate(() => {
    window.requestAnimationFrame = () => 0; // the test moves the clock itself
    let least = 9;
    for (let g = 0; g < 10; g++) {
      HGField.start({ level: 1 + (g % 5) });
      HGField.debugNoSpider();
      let face = HGField.peek().girl.face, since = 9;
      for (let i = 0; i < 1200 && !HGField.done; i++) {
        if (i % 9 === 0) { HGField.press(((i * 7919 + g * 331) % 1000) / 1000 * innerWidth, innerHeight * (0.4 + (i % 50) / 100)); HGField.release(); }
        HGField.update(1 / 60);
        since += 1 / 60;
        const now = HGField.peek().girl.face;
        if (now !== face) { least = Math.min(least, since); since = 0; face = now; }
      }
    }
    return least;
  });
  expect(quickest).toBeGreaterThan(0.28);
});

test('butterflies: she keeps running to a finger held still, and again after a tickle', async ({ page }) => {
  await page.setViewportSize({ width: 1180, height: 820 });
  await bootGame(page);
  const r = await page.evaluate(() => {
    window.requestAnimationFrame = () => 0; // the test moves the clock itself
    HGField.setView(1180, 820, 70, 810);
    HGField.start({ level: 1 });
    HGField.debugNoSpider();
    const step = (sec) => { for (let i = 0; i < sec * 60; i++) HGField.update(1 / 60); };
    const speed = () => { const g = HGField.peek().girl; return Math.hypot(g.vx, g.vy); };
    // a spot by the edge with no butterfly under it, so she follows the finger and nothing else
    const free = [420, 500, 580, 660, 740].find((y) => HGField.peek().flies.every((b) => Math.hypot(b.x - 1100, b.y - y) > 110)) || 740;
    const from = HGField.peek().girl.x;
    HGField.press(1100, free);
    step(1.6);
    const still = { ran: HGField.peek().girl.x - from, speed: speed() };
    HGField.start({ level: 1 });
    for (let i = 0; i < 2; i++) HGField.debugCatch();
    step(1);
    HGField.press(1100, free);
    step(0.5);
    HGField.debugTickle();
    step(2.2);                      // the laugh is over, the finger never left the glass
    const after = speed();
    HGField.release();
    return { still, after, over: HGField.over };
  });
  expect(r.still.ran).toBeGreaterThan(480);
  expect(r.still.speed).toBeGreaterThan(150);
  expect(r.over).toBe(false);
  expect(r.after).toBeGreaterThan(80);
});

test('butterflies: the finger that closes the goal card can stay down and run', async ({ page }) => {
  await page.setViewportSize({ width: 1180, height: 820 });
  await bootGame(page);
  await page.evaluate(() => { HGUnlocks.openAll(HavensGarden.getExtras()); HavensGarden.goTitleHome(); });
  await page.waitForTimeout(400);
  const tile = await page.evaluate(() => HavensGarden.getMenuPlaces().find((m) => m.id === 'butterflies'));
  await page.mouse.click(tile.x + tile.w / 2, tile.y + tile.h / 2);
  await page.waitForTimeout(900);
  const ran = () => page.evaluate(() => { const q = HGField.peek(); return Math.abs(q.girl.x - q.width / 2); });
  await page.mouse.move(1100, 560);
  await page.mouse.down();
  await expect.poll(ran).toBeGreaterThan(200);
  await page.mouse.up();
});

test('after letting them go she can stay in the greenhouse, and coming back later shows no old card', async ({ page }) => {
  await bootGame(page);
  await page.evaluate(() => { HavensGarden.getExtras().carrying = ['monarch', 'monarch']; HavensGarden.finishBugNetRelease(); });
  const box = page.viewportSize();
  await expect.poll(async () => {
    await page.mouse.click(box.width / 2, box.height * 0.6);
    return page.evaluate(() => HavensGarden.getExtras().carrying.length);
  }, { timeout: 20000, intervals: [500] }).toBe(0);
  await expect.poll(() => page.evaluate(() => { HavensGarden.clearTrophyCelebration(); return HavensGarden.homeCard && !!HavensGarden.getHit('homeCardStay'); }), { timeout: 15000 }).toBe(true);
  const r = await page.evaluate(() => HavensGarden.getHit('homeCardStay'));
  await page.mouse.click(r.x + r.w / 2, r.y + r.h / 2);
  expect(await page.evaluate(() => [HavensGarden.getState(), HavensGarden.homeCard])).toEqual(['GREENHOUSE', false]);
  await page.evaluate(() => { HavensGarden.goTitleHome(); HavensGarden.finishBugNetRelease(); });
  await page.waitForTimeout(3500);
  expect(await page.evaluate(() => HavensGarden.homeCard)).toBe(false);
});

test('closing the game in Butterfly Catch opens it there again, with the goal first', async ({ page }) => {
  await bootGame(page);
  for (const pause of [false, true]) {
    await page.evaluate(() => { HavensGarden.clearTrophyCelebration(); HavensGarden.goTitleHome(); HGUnlocks.openAll(HavensGarden.getExtras()); HavensGarden.choosePlace('butterflies'); });
    await expect.poll(() => page.evaluate(() => HavensGarden.getState())).toBe('BUTTERFLY');
    if (pause) {
      await expect.poll(() => page.evaluate(() => !!HavensGarden.getHit('pause'))).toBe(true);
      const b = center(await page.evaluate(() => HavensGarden.getHit('pause')));
      await page.mouse.click(b.x, b.y);
      await expect.poll(() => page.evaluate(() => HavensGarden.getState())).toBe('PAUSED');
    }
    await page.reload();
    await page.waitForFunction(() => window.HavensGarden && HavensGarden.getState() !== 'BOOT');
    await expect.poll(() => page.evaluate(() => HavensGarden.getState())).toBe('BUTTERFLY');
    expect(await page.evaluate(() => HavensGarden.gameCard)).toBe(true);
  }
});

test('Bee Garden: the arrow leads a bee with pollen to the door, and guiding it there fills a jar', async ({ page }) => {
  await bootGame(page);
  await page.evaluate(() => HavensGarden.enterHive());
  for (let n = 1; n <= 3; n++) {
    await expect.poll(() => page.evaluate(() => !!HavensGarden.getHive().arrow)).toBe(true);
    const h = await page.evaluate(() => HavensGarden.getHive());
    await page.mouse.move(h.arrow.x, h.arrow.y);
    await page.mouse.down();
    await page.mouse.move((h.arrow.x + h.door.x) / 2, (h.arrow.y + h.door.y) / 2, { steps: 5 });
    await page.mouse.move(h.door.x, h.door.y, { steps: 8 });
    // still holding: at the door it goes in on its own
    await expect.poll(() => page.evaluate(() => { const q = HavensGarden.getHive(); return q.jars * 3 + q.drops; })).toBe(n);
    await page.mouse.up();
  }
  expect(await page.evaluate(() => HavensGarden.getHive().jars)).toBe(1);
});

test('Bee Garden: the start card names the next honey trophy', async ({ page }) => {
  await bootGame(page);
  const said = (jars) => page.evaluate(async (n) => {
    const b = HGBadges.ensureOnExtras(HavensGarden.getExtras());
    b.counters.jarsFilled = n;
    HavensGarden.claimBadges({});
    for (let i = 0; i < 9; i++) HavensGarden.clearTrophyCelebration();
    HavensGarden.goTitleHome(); HavensGarden.choosePlace('hive');
    const words = [], P = CanvasRenderingContext2D.prototype, real = P.fillText;
    P.fillText = function (t, ...a) { words.push(String(t)); return real.call(this, t, ...a); };
    await new Promise((r) => setTimeout(r, 400));
    P.fillText = real;
    return [...new Set(words)];
  }, jars);
  let w = await said(0);
  expect(w).toEqual(expect.arrayContaining(['Fill the honey jars', 'Fill 4 jars', 'Fill 12 jars', 'Fill 24 jars', 'Fill 4 honey jars', 'to earn Bronze']));
  w = await said(5);
  expect(w).toEqual(expect.arrayContaining(['Fill 7 more honey jars', 'to earn Silver']));
  w = await said(24);
  expect(w).toEqual(expect.arrayContaining(['You did it all!']));
});

for (const [name, viewport] of [['tablet', { width: 1180, height: 820 }], ['phone held sideways', { width: 844, height: 390 }]]) {
  test('butterflies: easy to see, and Haven never hides behind the counter (' + name + ')', async ({ page }) => {
    await page.setViewportSize(viewport);
    await bootGame(page);
    await page.evaluate(() => HavensGarden.startButterflyChase());
    await page.waitForTimeout(300);
    const top = await page.evaluate(() => {
      HGField.debugNoSpider();
      HGField.press(innerWidth / 2, 150);
      for (let i = 0; i < 300; i++) { HGField.drag(innerWidth / 2, 150); HGField.update(1 / 60); }
      const q = HGField.peek();
      return { head: q.girl.y - q.herHeight * 0.62, span: q.span };
    });
    expect(top.span).toBeGreaterThanOrEqual(44);
    expect(top.head).toBeGreaterThan(130);     // the counter ends about there
  });
}

test('Bee Garden: tapping pollen bees fills four jars, and the Bronze medal lights up on the sign', async ({ page }) => {
  await bootGame(page);
  await page.evaluate(() => HavensGarden.choosePlace('hive'));
  await page.waitForTimeout(700);
  const { width, height } = page.viewportSize();
  await page.mouse.click(width / 2, height * 0.6);
  expect(await page.evaluate(() => HGHive.medals())).toEqual({ have: 0, filled: 0, need: 4 });
  await expect.poll(async () => {
    const at = await page.evaluate(() => { HavensGarden.clearTrophyCelebration(); return HavensGarden.getHive().arrow; });
    if (at) await page.mouse.click(at.x, at.y);
    return page.evaluate(() => HGHive.jars);
  }, { timeout: 60000, intervals: [350] }).toBe(4);
  expect(await page.evaluate(() => HGHive.medals())).toEqual({ have: 1, filled: 4, need: 12 });
});
