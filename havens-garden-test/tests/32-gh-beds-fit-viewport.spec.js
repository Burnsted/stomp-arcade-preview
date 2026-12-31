/**
 * Greenhouse: every bed/pot hit box stays fully inside the viewport at phone + tablet
 * orientations — no page scroll needed to tend (Ted Batch 3A).
 */
const { test, expect } = require('@playwright/test');
const { bootGame, VER } = require('./helpers');

const SIZES = [
  { name: 'phone-portrait', width: 390, height: 844 },
  { name: 'phone-landscape', width: 844, height: 390 },
  { name: 'phone412-portrait', width: 412, height: 915 },
  { name: 'phone412-landscape', width: 915, height: 412 },
  { name: 'tablet-landscape', width: 1180, height: 820 },
  { name: 'tablet-portrait', width: 820, height: 1180 }
];

for (const view of SIZES) {
  test.describe('gh beds fit @ ' + view.name, () => {
    test.use({ viewport: { width: view.width, height: view.height }, hasTouch: true });

    test.beforeEach(({}, testInfo) => {
      test.skip(testInfo.project.name === 'chromium-desktop', 'touchscreen needs hasTouch project');
    });

    test('all bed hits on-screen and tappable', async ({ page }) => {
      await bootGame(page);
      await page.setViewportSize({ width: view.width, height: view.height });
      // Let the game canvas pick up the new size
      await page.evaluate(() => new Promise((ok) => {
        window.dispatchEvent(new Event('resize'));
        requestAnimationFrame(() => requestAnimationFrame(ok));
      }));

      await page.evaluate(() => {
        HavensGarden.setCoachQuiet(1);
        const ex = HavensGarden.getExtras();
        ex.howtoSeen = { greenhouse: 1 };
        // Unlock all four pot rows (Master Florist / gold greenhouse)
        HavensGarden.debugMarkBadgeEarned('greenhouse', 'gold');
        HavensGarden.syncGhExpandStage();
        HavensGarden.persist();
        HavensGarden.enterGreenhouse('look');
        HavensGarden.forceGreenhouseInside();
        HavensGarden.resetGardenCam(0);
      });
      await page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));

      const report = await page.evaluate(({ W, H }) => {
        const spots = HavensGarden.getHit('spots') || [];
        const list = Array.isArray(spots) ? spots : [];
        // hit.spots uses { x, y, w, h, i, outdoor }
        const beds = list.filter((s) => s && !s.outdoor && s.w > 0 && s.h > 0);
        const lim = HavensGarden.gardenPanLimits(HGNursery.sizeForGh(HavensGarden.SAVE.ghSize | 0));
        const out = {
          ver: HavensGarden.VER,
          canvas: { W: typeof W !== 'undefined' ? null : null, gW: null },
          stage: HavensGarden.getGhExpandStage(),
          n: beds.length,
          locked: !!(lim && lim.locked),
          panSpanX: lim ? (lim.maxX - lim.minX) : null,
          panSpanY: lim ? (lim.maxY - lim.minY) : null,
          beds: beds.map((s) => ({ i: s.i, x: s.x, y: s.y, w: s.w, h: s.h }))
        };
        out.gW = (typeof window !== 'undefined' && window.innerWidth) || W;
        out.off = out.beds.filter((b) => b.x < -2 || b.y < -2 || b.x + b.w > W + 2 || b.y + b.h > H + 2);
        return out;
      }, { W: view.width, H: view.height });

      expect(report.ver).toBe(VER);
      expect(report.stage).toBe(3);
      expect(report.n).toBeGreaterThanOrEqual(8);
      expect(report.locked).toBe(true);
      expect(report.panSpanX).toBe(0);
      expect(report.panSpanY).toBe(0);
      expect(report.off, JSON.stringify({ off: report.off, beds: report.beds })).toEqual([]);

      for (const b of report.beds) {
        const x = Math.round(b.x + b.w / 2);
        const y = Math.round(b.y + b.h / 2);
        expect(x).toBeGreaterThanOrEqual(0);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(x).toBeLessThanOrEqual(view.width);
        expect(y).toBeLessThanOrEqual(view.height);
        await page.touchscreen.tap(x, y);
      }
      const alive = await page.evaluate(() => HavensGarden.getState() === 'GREENHOUSE');
      expect(alive).toBe(true);
    });
  });
}
