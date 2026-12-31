/**
 * Franz stroke/line SVG ink must paint on the coloring canvas.
 * Region borders use Franz inkW; extras (antennae, legs, smiles…) ship in pic.ink.
 */
const { test, expect } = require('@playwright/test');
const { bootGame } = require('./helpers');

/** Extra non-outline ink expected for pics that had floating antennae / stems. */
const EXPECT_EXTRA = {
  '01-ladybug': { minInk: 12, minThick: 8 },   // ant shafts, legs, midribs, clubs
  '04-butterfly': { minInk: 8, minThick: 2 },  // ant shafts + segs
  '18-flower-bouquet': { minInk: 5, minThick: 0 }
};

test.describe('CBN Franz ink strokes', () => {
  test('all 29 pics paint Franz lineart (inkW + extras); exclusions stay out', async ({ page }) => {
    await bootGame(page);
    await page.evaluate(() => HavensGarden.enterCbnMap());
    await page.waitForFunction(() => HGCbn.getState().mode === 'gallery' && HGCbn.getState().libCount >= 29);

    const report = await page.evaluate(() => HGCbn.debugInkCoverage());
    expect(Array.isArray(report)).toBe(true);
    expect(report.length).toBe(29);
    expect(report.map((r) => r.id)).toContain('26-bird-nest');
    expect(report.map((r) => r.id)).not.toContain('34-treehouse');
    expect(report.map((r) => r.id)).not.toContain('36-worm');
    expect(report.map((r) => r.id)).not.toContain('snail');
    expect(report.map((r) => r.id)).not.toContain('27-collection-jars');

    for (const row of report) {
      expect(row.missingInk, row.id + ' missing ink').toBe(false);
      expect(row.inkW, row.id + ' Franz region stroke weight').toBeGreaterThanOrEqual(10);
      expect(row.darkPixels, row.id + ' dark lineart pixels').toBeGreaterThan(80);
      const exp = EXPECT_EXTRA[row.id];
      if (exp) {
        expect(row.ink, row.id + ' extra ink').toBeGreaterThanOrEqual(exp.minInk);
        expect(row.thick, row.id + ' thick extras').toBeGreaterThanOrEqual(exp.minThick);
      }
    }
  });

  test('ladybug antenna stalks paint on the live coloring canvas', async ({ page }) => {
    await bootGame(page);
    await page.evaluate(() => {
      HavensGarden.SAVE.taughtHow = 1;
      HavensGarden.persist();
      HavensGarden.enterCbnMap();
    });
    await page.waitForFunction(() => HGCbn.getState().libCount >= 29);
    await page.evaluate(() => HGCbn.debugOpen('01-ladybug'));
    await page.waitForFunction(() => HGCbn.getState().mode === 'color' && HGCbn.getState().picId === '01-ladybug');
    await page.evaluate(() => {
      let n = 0;
      while (n < 8 && HGCbn.debugFillOne()) n++;
      HGCbn.debugSetZoom(1.35);
    });
    await page.waitForTimeout(250);

    const sample = await page.evaluate(() => {
      const cov = HGCbn.debugInkCoverage('01-ladybug');
      const canvas = document.querySelector('canvas');
      if (!canvas) return { err: 'no canvas', cov };
      const cx = canvas.getContext('2d', { willReadFrequently: true });
      const w = canvas.width;
      const h = canvas.height;
      const img = cx.getImageData(0, 0, w, h).data;
      // Head/antenna band — stalks sit above the body between the clubs
      let dark = 0;
      const y0 = Math.floor(h * 0.12);
      const y1 = Math.floor(h * 0.32);
      const x0 = Math.floor(w * 0.30);
      const x1 = Math.floor(w * 0.70);
      for (let y = y0; y < y1; y += 2) {
        for (let x = x0; x < x1; x += 2) {
          const i = (y * w + x) * 4;
          if (img[i] + img[i + 1] + img[i + 2] < 120) dark++;
        }
      }
      return { cov, dark, picId: HGCbn.getState().picId };
    });
    expect(sample.err).toBeFalsy();
    expect(sample.picId).toBe('01-ladybug');
    expect(sample.cov.ink).toBeGreaterThanOrEqual(12);
    expect(sample.cov.thick).toBeGreaterThanOrEqual(8);
    expect(sample.cov.darkPixels).toBeGreaterThan(80);
    expect(sample.dark, 'ladybug antenna/head ink on canvas').toBeGreaterThan(30);
  });

  test('butterfly antenna shafts present as extra ink strokes', async ({ page }) => {
    await bootGame(page);
    await page.evaluate(() => HavensGarden.enterCbnMap());
    await page.waitForFunction(() => HGCbn.getState().libCount >= 29);
    const cov = await page.evaluate(() => HGCbn.debugInkCoverage('04-butterfly'));
    expect(cov.missingInk).toBe(false);
    expect(cov.inkW).toBeGreaterThanOrEqual(10);
    expect(cov.ink).toBeGreaterThanOrEqual(8);
    expect(cov.darkPixels).toBeGreaterThan(80);
  });
});
