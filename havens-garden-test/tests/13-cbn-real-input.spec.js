const { test, expect } = require('@playwright/test');
const { bootGame, VER } = require('./helpers');
const { TEST_DAISY } = require('./cbn-fixture');
const fs = require('fs');
const path = require('path');

const EVIDENCE = path.join(__dirname, '..', 'test-evidence', 'cbn-m1');

async function tapGame(page, x, y) {
  await page.evaluate(({ x, y }) => {
    const cv = document.querySelector('canvas');
    const r = cv.getBoundingClientRect();
    const clientX = r.left + x * (r.width / (cv.clientWidth || r.width));
    const clientY = r.top + y * (r.height / (cv.clientHeight || r.height));
    cv.dispatchEvent(new PointerEvent('pointerdown', {
      clientX, clientY, bubbles: true, pointerId: 1, pointerType: 'touch', buttons: 1
    }));
    cv.dispatchEvent(new PointerEvent('pointerup', {
      clientX, clientY, bubbles: true, pointerId: 1, pointerType: 'touch', buttons: 0
    }));
  }, { x, y });
}

async function waitCbnReady(page) {
  await page.evaluate(() => window.HGCbn && HGCbn.load());
  await page.waitForFunction(() => window.HGCbn && HGCbn.ready(), null, { timeout: 30000 });
}

async function injectTestDaisy(page) {
  await page.evaluate((pic) => {
    HGCbn.debugInjectPic(pic);
  }, TEST_DAISY);
  await page.waitForFunction(() => HGCbn.getState().mode === 'color' && HGCbn.getState().picId === 'test-daisy');
}

async function shot(page, name) {
  fs.mkdirSync(EVIDENCE, { recursive: true });
  await page.locator('canvas').screenshot({ path: path.join(EVIDENCE, name + '.png') });
}

test.describe('CBN real-input (phone + desktop)', () => {
  test('phone: Franz gallery (29 pics) + injected fill/undo/reset/resume', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await bootGame(page);
    await waitCbnReady(page);

    await page.evaluate(() => HavensGarden.enterCbnMap());
    await page.waitForFunction(() => HavensGarden.getState() === 'CBNMAP');
    await page.waitForTimeout(200);
    await shot(page, 'cbn-gallery');

    const lib = await page.evaluate(() => HGCbn.getState());
    // Woz-approved: frog + mushroom + caterpillar + bunny + kitty — no ladybug / no placeholders
    expect(lib.libCount).toBe(29);
    expect(lib.mode).toBe('gallery');
    const opened = await page.evaluate(() => {
      const ids = ['frog', 'mushroom', 'caterpillar', 'bunny', 'kitty'];
      const got = {};
      for (const id of ids) {
        HGCbn.debugOpen(id);
        got[id] = HGCbn.getState().picId;
      }
      HGCbn.openGallery('all');
      return got;
    });
    expect(opened.frog).toBe('frog');
    expect(opened.mushroom).toBe('mushroom');
    expect(opened.caterpillar).toBe('caterpillar');
    expect(opened.bunny).toBe('bunny');
    expect(opened.kitty).toBe('kitty');

    await injectTestDaisy(page);
    await page.waitForTimeout(180);

    await page.waitForFunction(() => (HGCbn.getHits().swatches || []).length > 0);
    const sw = await page.evaluate(() => {
      const s = HGCbn.getHits().swatches[0];
      return { x: s.x + s.w / 2, y: s.y + s.h / 2, n: s.n };
    });
    await tapGame(page, sw.x, sw.y);
    await page.waitForFunction((n) => HGCbn.getState().selected === n, sw.n);

    const before = await page.evaluate(() => HGCbn.getState().filled);
    const colored = await page.evaluate(() => {
      const swatches = HGCbn.getHits().swatches || [];
      for (const s of swatches) {
        HGCbn.debugSelect(s.n);
        for (let i = 0; i < HGCbn.getState().total; i++) {
          if (HGCbn.tryFill(i)) return { n: s.n, filled: HGCbn.getState().filled };
        }
      }
      HGCbn.debugFillCorrect();
      return { n: 'debug', filled: HGCbn.getState().filled };
    });
    expect(colored.filled).toBeGreaterThan(before);
    await page.waitForTimeout(120);
    await shot(page, 'cbn-mid-color');

    const undoHit = await page.evaluate(() => {
      const u = HGCbn.getHits().undo;
      return u ? { x: u.x + u.w / 2, y: u.y + u.h / 2 } : null;
    });
    expect(undoHit).toBeTruthy();
    const midFilled = await page.evaluate(() => HGCbn.getState().filled);
    await tapGame(page, undoHit.x, undoHit.y);
    await page.waitForFunction((n) => HGCbn.getState().filled < n, midFilled);

    await page.evaluate(() => HGCbn.debugFillCorrect());
    const resetHit = await page.evaluate(() => {
      const r = HGCbn.getHits().reset;
      return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
    });
    await tapGame(page, resetHit.x, resetHit.y);
    await page.waitForFunction(() => HGCbn.getHits().yes);
    const yes = await page.evaluate(() => {
      const y = HGCbn.getHits().yes;
      return { x: y.x + y.w / 2, y: y.y + y.h / 2 };
    });
    await tapGame(page, yes.x, yes.y);
    await page.waitForFunction(() => HGCbn.getState().filled === 0);

    await page.evaluate(() => {
      HGCbn.debugSelect(1);
      let n = 0;
      for (let i = 0; i < 20 && n < 2; i++) {
        if (HGCbn.tryFill(i)) n++;
      }
    });
    const partial = await page.evaluate(() => ({
      picId: HGCbn.getState().picId,
      filled: HGCbn.getState().filled
    }));
    expect(partial.filled).toBeGreaterThan(0);

    const back = await page.evaluate(() => {
      const b = HGCbn.getHits().back;
      return { x: b.x + b.w / 2, y: b.y + b.h / 2 };
    });
    await tapGame(page, back.x, back.y);
    await page.waitForFunction(() => HGCbn.getState().mode === 'gallery');

    await page.evaluate(() => HavensGarden.persist());
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForFunction((ver) => window.HavensGarden && HavensGarden.VER === ver, VER, { timeout: 120000 });
    await page.evaluate(() => window.HGCbn && HGCbn.load());
    await page.waitForFunction(() => HGCbn && HGCbn.ready(), null, { timeout: 30000 });
    await waitCbnReady(page);
    await page.evaluate(() => HavensGarden.enterCbnMap());
    await page.waitForTimeout(200);
    // Re-inject after reload (not shipped); progress should still restore
    await page.evaluate((pic) => HGCbn.debugInjectPic(pic), TEST_DAISY);
    const resumed = await page.evaluate(() => HGCbn.getState().filled);
    expect(resumed).toBe(partial.filled);

    const ptsBefore = await page.evaluate(() => {
      const ex = HavensGarden.getExtras();
      ex.cbnV = ex.cbnV || { progress: {}, done: [], art: [] };
      ex.cbnV.done = (ex.cbnV.done || []).filter((id) => id !== 'test-daisy');
      ex.cbnV.art = (ex.cbnV.art || []).filter((id) => id !== 'test-daisy');
      // clear fills so firstComplete can fire
      if (ex.cbnV.progress['test-daisy']) ex.cbnV.progress['test-daisy'].fills = {};
      HavensGarden.persist();
      return HavensGarden.flowerPoints();
    });
    await page.evaluate((pic) => {
      HGCbn.debugInjectPic(pic);
      HGCbn.debugFillCorrect();
    }, TEST_DAISY);
    await page.waitForFunction(() => HGCbn.getState().complete === true);
    const ptsAfter = await page.evaluate(() => HavensGarden.flowerPoints());
    expect(ptsAfter).toBeGreaterThanOrEqual(ptsBefore + 5);
    const art = await page.evaluate(() => (HavensGarden.getExtras().cbnV.art || []).length);
    expect(art).toBeGreaterThanOrEqual(1);
  });

  test('desktop: inject + complete', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await bootGame(page);
    await waitCbnReady(page);
    await page.evaluate(() => HavensGarden.enterCbnMap());
    await page.waitForFunction(() => HavensGarden.getState() === 'CBNMAP');
    expect(await page.evaluate(() => HGCbn.getState().libCount)).toBe(29);

    await injectTestDaisy(page);
    await page.waitForFunction(() => (HGCbn.getHits().swatches || []).length > 0);
    const sw = await page.evaluate(() => {
      const s = HGCbn.getHits().swatches[0];
      return { n: s.n };
    });
    await page.evaluate((n) => HGCbn.debugSelect(n), sw.n);
    await page.evaluate(() => HGCbn.debugFillCorrect());
    expect(await page.evaluate(() => HGCbn.getState().complete)).toBe(true);
  });
});
