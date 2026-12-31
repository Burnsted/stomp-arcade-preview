/**
 * Every region in every Franz pic is either numbered or marked with a reveal-dot.
 * Kids must always know what color a region gets.
 */
const { test, expect } = require('@playwright/test');
const { bootGame } = require('./helpers');

const FRANZ_IDS = [
  '01-ladybug', '04-butterfly', '05-bee-hive',
  '13-hedgehog', '14-puppy', '15-duckling', '16-sunflower',
  '17-tulip-pot', '18-flower-bouquet', '19-birdhouse', '20-fairy-cottage',
  '21-strawberry-patch', '22-dragonfly-pond', '23-sprout-pot', '24-apple-tree',
  '25-rain-boots', '26-bird-nest', '28-garden-gnome',
  '29-seed-wheelbarrow', '30-pumpkin-patch', '31-three-pots',
  'bunny', 'caterpillar', 'frog', 'greenhouse',
  'kitty', 'mushroom', 'rainbow-garden', 'watering-can'
];

const EXCLUDED = [
  '27-collection-jars', 'snail', 'turtle', 'cart', 'ant', 'owl',
  '34-treehouse', '36-worm', 'treehouse', 'worm'
];

test.describe('CBN label coverage (all 29 Franz pics)', () => {
  test('every region is labeled (num) or marked (dot) — never missing', async ({ page }) => {
    await bootGame(page);
    await page.evaluate(() => HavensGarden.enterCbnMap());
    await page.waitForFunction(() => HGCbn.getState().mode === 'gallery' && HGCbn.getState().libCount >= 29);

    const report = await page.evaluate(() => {
      if (typeof HGCbn.debugLabelCoverage !== 'function') return { err: 'no debugLabelCoverage' };
      return HGCbn.debugLabelCoverage();
    });
    expect(report.err).toBeFalsy();
    expect(Array.isArray(report)).toBe(true);
    expect(report.length).toBe(29);

    const ids = report.map((r) => r.id).sort();
    expect(ids).toEqual(FRANZ_IDS.slice().sort());
    expect(ids).toContain('26-bird-nest');
    for (const bad of EXCLUDED) {
      expect(ids.some((id) => id === bad || id.includes('-' + bad) || id.startsWith(bad + '-')), bad + ' must stay out').toBe(false);
    }

    for (const pic of report) {
      expect(pic.missing, pic.id + ' missing labels').toBe(0);
      expect(pic.total, pic.id + ' has regions').toBeGreaterThan(0);
      expect(pic.labeled + pic.dotted, pic.id + ' coverage').toBe(pic.total);
      expect(pic.labeled, pic.id + ' should show some numbers').toBeGreaterThan(0);
      expect(pic.overlaps || 0, pic.id + ' overlapping labels').toBe(0);
    }
  });

  test('kitty: every region marked; fonts can shrink to ~9px / dots', async ({ page }) => {
    await bootGame(page);
    await page.evaluate(() => HavensGarden.enterCbnMap());
    await page.waitForFunction(() => HGCbn.getState().libCount >= 29);
    const cov = await page.evaluate(() => HGCbn.debugLabelCoverage('kitty'));
    expect(cov.missing).toBe(0);
    expect(cov.labeled + cov.dotted).toBe(cov.total);
    expect(cov.total).toBeGreaterThan(20);
    expect((cov.rows || []).every((r) => r.mark === 'num' || r.mark === 'dot')).toBe(true);
    const nums = (cov.rows || []).filter((r) => r.mark === 'num');
    expect(nums.length).toBeGreaterThan(0);
    expect(nums.every((r) => r.fs >= 9 && r.fs <= 28)).toBe(true);
  });

  test('rain-boots + bird-nest + garden-gnome: every region marked', async ({ page }) => {
    await bootGame(page);
    await page.evaluate(() => HavensGarden.enterCbnMap());
    await page.waitForFunction(() => HGCbn.getState().libCount >= 29);
    for (const id of ['05-bee-hive', '25-rain-boots', '26-bird-nest', '28-garden-gnome']) {
      const cov = await page.evaluate((picId) => HGCbn.debugLabelCoverage(picId), id);
      expect(cov.missing, id + ' missing').toBe(0);
      expect(cov.labeled + cov.dotted, id).toBe(cov.total);
      expect(cov.total, id).toBeGreaterThan(8);
      expect((cov.rows || []).every((r) => r.mark === 'num' || r.mark === 'dot'), id).toBe(true);
      expect(cov.overlaps || 0, id + ' overlaps').toBe(0);
    }
  });
});
