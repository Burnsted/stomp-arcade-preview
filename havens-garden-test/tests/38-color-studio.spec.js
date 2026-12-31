const { test, expect } = require('@playwright/test');
const { bootGame } = require('./helpers');
const fs = require('fs');
const path = require('path');

const EVIDENCE = path.join(__dirname, '..', 'test-evidence', 'color-studio');

async function shot(page, name) {
  fs.mkdirSync(EVIDENCE, { recursive: true });
  await page.locator('canvas').screenshot({ path: path.join(EVIDENCE, name + '.png') });
}

/** Pointer stroke in game coords (ptr maps client → W/H). */
async function pointerStroke(page, x0, y0, x1, y1, steps) {
  steps = steps || 14;
  await page.evaluate(({ x0, y0, x1, y1, steps }) => {
    const cv = document.querySelector('canvas');
    const r = cv.getBoundingClientRect();
    const toClient = (gx, gy) => ({
      clientX: r.left + gx * (r.width / Math.max(1, r.width)) * (r.width / r.width),
      clientY: r.top + gy * (r.height / Math.max(1, r.height))
    });
    // Game W/H match CSS size for phone viewport in this suite
    const a = { clientX: r.left + x0 * (r.width / window.innerWidth), clientY: r.top + y0 * (r.height / window.innerHeight) };
    void toClient;
    cv.dispatchEvent(new PointerEvent('pointerdown', {
      clientX: a.clientX, clientY: a.clientY, bubbles: true, cancelable: true,
      pointerId: 1, pointerType: 'touch', buttons: 1
    }));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const gx = x0 + (x1 - x0) * t;
      const gy = y0 + (y1 - y0) * t;
      const b = {
        clientX: r.left + gx * (r.width / window.innerWidth),
        clientY: r.top + gy * (r.height / window.innerHeight)
      };
      cv.dispatchEvent(new PointerEvent('pointermove', {
        clientX: b.clientX, clientY: b.clientY, bubbles: true, cancelable: true,
        pointerId: 1, pointerType: 'touch', buttons: 1
      }));
    }
    const c = {
      clientX: r.left + x1 * (r.width / window.innerWidth),
      clientY: r.top + y1 * (r.height / window.innerHeight)
    };
    cv.dispatchEvent(new PointerEvent('pointerup', {
      clientX: c.clientX, clientY: c.clientY, bubbles: true, cancelable: true,
      pointerId: 1, pointerType: 'touch', buttons: 0
    }));
  }, { x0, y0, x1, y1, steps });
}

test.describe('Color studio — Free Draw + Trace', () => {
  test('hub chooser + free draw stroke/undo/save + gallery + sticker', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await bootGame(page);

    await page.evaluate(() => HavensGarden.enterColorHub());
    await page.waitForFunction(() => HavensGarden.getState() === 'COLOR_HUB');
    await page.waitForTimeout(100);

    const hub = await page.evaluate(() => HavensGarden.getColorStudio());
    expect(hub.mode).toBe('hub');
    expect((hub.hits.tiles || []).length).toBe(3);
    await shot(page, 'chooser');

    await page.evaluate(() => HavensGarden.enterColorStudio('free'));
    await page.waitForFunction(() => HavensGarden.getState() === 'COLOR_STUDIO'
      && HavensGarden.getColorStudio().mode === 'free');

    const pageBox = await page.evaluate(() => HavensGarden.getColorStudio().pageBox);
    expect(pageBox.w).toBeGreaterThan(100);
    const x0 = pageBox.x + pageBox.w * 0.25;
    const y0 = pageBox.y + pageBox.h * 0.35;
    const x1 = pageBox.x + pageBox.w * 0.75;
    const y1 = pageBox.y + pageBox.h * 0.55;

    // Real pointer draw
    await pointerStroke(page, x0, y0, x1, y1, 16);
    await page.waitForTimeout(60);

    // Undo via studio API (and hit rect exists)
    const undoHit = await page.evaluate(() => {
      const u = HavensGarden.getColorStudio().hits.undo;
      const before = HGColorStudio.peek();
      void before;
      HGColorStudio.undo();
      return !!u;
    });
    expect(undoHit).toBe(true);

    // Draw again via press/move then Done
    await page.evaluate(({ x0, y0, x1, y1 }) => {
      HGColorStudio.press(x0, y0, 1);
      for (let i = 1; i <= 12; i++) {
        const t = i / 12;
        HGColorStudio.move(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, 1);
      }
      HGColorStudio.release(1);
    }, { x0, y0, x1, y1 });
    await page.waitForTimeout(60);
    await shot(page, 'free-draw');

    const before = await page.evaluate(() => (HavensGarden.getExtras().kidArtGallery || []).length);
    await page.evaluate(() => {
      const done = HavensGarden.getColorStudio().hits.done;
      const r = HGColorStudio.press(done.x + done.w / 2, done.y + done.h / 2, 2);
      if (r && r.type === 'done') HavensGarden.saveKidArtDrawing(r.kind, r.thumb, r.outlineId);
      HGColorStudio.release(2);
    });
    await page.waitForFunction((n) => (HavensGarden.getExtras().kidArtGallery || []).length > n, before);

    const after = await page.evaluate(() => {
      const ex = HavensGarden.getExtras();
      return {
        gallery: (ex.kidArtGallery || []).length,
        wall: (ex.cbnGalleryWall || []).filter((id) => String(id).indexOf('kid:') === 0).length,
        sticker: !!(ex.cbnArtStickers && ex.cbnArtStickers['free-draw']),
        thumb: !!(ex.kidArtGallery && ex.kidArtGallery[0] && ex.kidArtGallery[0].thumb)
      };
    });
    expect(after.gallery).toBeGreaterThan(before);
    expect(after.wall).toBeGreaterThan(0);
    expect(after.sticker).toBe(true);
    expect(after.thumb).toBe(true);

    // touch-action none while drawing; tool hits include brush/bucket/trash
    const tools = await page.evaluate(() => {
      HavensGarden.enterColorStudio('free');
      const h = HavensGarden.getColorStudio().hits;
      return {
        ta: document.querySelector('canvas').style.touchAction,
        brush: !!h.brush, bucket: !!h.bucket, clear: !!h.clear, done: !!h.done
      };
    });
    expect(tools.ta).toBe('none');
    expect(tools.brush && tools.bucket && tools.clear && tools.done).toBe(true);
  });

  test('trace completes then color + save sticker', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await bootGame(page);

    await page.evaluate(() => {
      HavensGarden.enterColorStudio('trace');
      HGColorStudio.startTrace('butterfly', 1);
    });
    await page.waitForFunction(() => HavensGarden.getState() === 'COLOR_STUDIO'
      && HavensGarden.getColorStudio().mode === 'trace');
    await page.waitForFunction(() => HavensGarden.getColorStudio().svgReady === 1, null, { timeout: 20000 });

    const ok = await page.evaluate(() => HGColorStudio.debugCompleteTrace());
    expect(ok).toBe(true);
    await page.waitForFunction(() => HavensGarden.getColorStudio().mode === 'color');

    const pageBox = await page.evaluate(() => HavensGarden.getColorStudio().pageBox);
    await page.evaluate(({ pageBox }) => {
      const x0 = pageBox.x + pageBox.w * 0.3;
      const y0 = pageBox.y + pageBox.h * 0.35;
      const x1 = pageBox.x + pageBox.w * 0.7;
      const y1 = pageBox.y + pageBox.h * 0.55;
      HGColorStudio.press(x0, y0, 1);
      for (let i = 1; i <= 10; i++) {
        const t = i / 10;
        HGColorStudio.move(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, 1);
      }
      HGColorStudio.release(1);
    }, { pageBox });
    await page.waitForTimeout(80);
    await shot(page, 'trace-color');

    await page.evaluate(() => {
      const done = HavensGarden.getColorStudio().hits.done;
      const r = HGColorStudio.press(done.x + done.w / 2, done.y + done.h / 2, 2);
      if (r && r.type === 'done') HavensGarden.saveKidArtDrawing(r.kind, r.thumb, r.outlineId);
      HGColorStudio.release(2);
    });
    await page.waitForFunction(() => (HavensGarden.getExtras().kidArtGallery || [])
      .some((it) => it.kind === 'trace'));
    const sticker = await page.evaluate(() => !!(HavensGarden.getExtras().cbnArtStickers || {}).trace);
    expect(sticker).toBe(true);
  });

  test('Colors home opens hub; CBN ladder still reachable', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await bootGame(page);
    // Path must be clear through Bees before Colors opens from Home
    await page.evaluate(() => {
      const ex = HavensGarden.getExtras();
      ex.journeyDone = Object.assign({}, ex.journeyDone, {
        run: 1, greenhouse: 1, butterflies: 1, hive: 1
      });
      HavensGarden.persist();
      HavensGarden.activateHomePlace('color');
    });
    await page.waitForFunction(() => HavensGarden.getState() === 'COLOR_HUB', null, { timeout: 15000 });
    // Need a drawn frame for hub hits
    await page.waitForTimeout(120);
    const tiles = await page.evaluate(() => (HavensGarden.getColorStudio().hits.tiles || []).map((t) => t.id));
    expect(tiles).toEqual(expect.arrayContaining(['cbn', 'free', 'trace']));

    await page.evaluate(() => HavensGarden.enterCbnMap({ level: 1 }));
    await page.waitForFunction(() => HavensGarden.getState() === 'CBNMAP');
  });
});
