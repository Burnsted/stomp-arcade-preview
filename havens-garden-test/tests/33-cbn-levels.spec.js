// The Color Book climbs smoothly: every picture fits its level, in small steps.
const { test, expect } = require('@playwright/test');
const { bootGame } = require('./helpers');

test('All 32 pictures fit Level 1, 2 or 3, and no picture is a big jump from the one before', async ({ page }) => {
  await bootGame(page);
  const list = await page.evaluate(() => HGCbnEasy.order.map((id) => {
    const p = HGSystems.CBN_PAGES[HGSystems.pageIndexById(id)], own = p.regions.filter((r) => !r.link && !r.prefilled);
    const by = Object.fromEntries(p.regions.map((r) => [r.id, r]));
    return { id, level: p.level, theme: p.theme, spaces: own.length, colors: new Set(own.map((r) => r.n)).size,
      stray: p.regions.filter((r) => r.link && (!by[r.link] || by[r.link].link || by[r.link].n !== r.n)).length,
      bare: own.filter((r) => !HGCbnEasy.pages[id].lab[r.id]).length };
  }));
  expect(list.length).toBe(32);
  const fits = { 1: [4, 4, 6, 12], 2: [6, 6, 13, 22], 3: [7, 8, 23, 32] };
  list.forEach((p, i) => {
    const f = fits[p.level];
    expect(p.colors >= f[0] && p.colors <= f[1] && p.spaces >= f[2] && p.spaces <= f[3], JSON.stringify(p)).toBe(true);
    expect(['flowers', 'bugs', 'garden']).toContain(p.theme);
    expect([p.stray, p.bare], p.id).toEqual([0, 0]);
    if (i) { expect(p.spaces - list[i - 1].spaces, p.id).toBeGreaterThanOrEqual(0); expect(p.spaces - list[i - 1].spaces, p.id).toBeLessThanOrEqual(3); }
  });
});
