// Ted's play-test, Dec 25: arrows covered parts of pictures, numbers were too small, pictures jumped from easy to very hard.
const { test, expect } = require('@playwright/test');
const { bootGame } = require('./helpers');

// These play with a finger, on the wide screen too
test.use({ hasTouch: true });

for (const [name, width, height] of [['tablet sideways', 1180, 820], ['tablet upright', 820, 1180], ['phone', 390, 844]]) {
  test('nothing covers a picture and numbers are readable: ' + name, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await bootGame(page);
    const bad = await page.evaluate(async () => {
      const out = [];
      const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      for (const stem of HGCbnEasy.order) {
        HavensGarden.openCbnPage(HGSystems.pageIndexById(stem));
        await frame();
        const u = HavensGarden.getCbnPageUi(), b = u.pageBox, ez = HGCbnEasy.pages[stem];
        const over = (q) => q && q.x < b.x + b.w - 1 && q.x + q.w > b.x + 1 && q.y < b.y + b.h - 1 && q.y + q.h > b.y + 1;
        [u.prev, u.next, u.hint].concat(u.palette).forEach((q) => { if (over(q)) out.push(stem + ' covered'); });
        if (u.palette.length > 16) out.push(stem + ' has ' + u.palette.length + ' colors');
        // Ted, Dec 25: nothing ready-colored, every space numbered or following a numbered one, one number size
        const pg = HGSystems.CBN_PAGES[u.cbnPage];
        if (pg.regions.some((r) => r.prefilled)) out.push(stem + ' has a ready-colored space');
        if (Object.keys(HavensGarden.getExtras().cbnFill[pg.id]).length) out.push(stem + ' starts with color');
        if (pg.regions.some((r) => !ez.lab[r.id] && !ez.lab[r.link] && ez.lab)) out.push(stem + ' has a space with no number: ' + pg.regions.filter((r) => !ez.lab[r.id] && !ez.lab[r.link]).map((r) => r.id));
        if (u.numberPx !== (Math.min(innerWidth, innerHeight) >= 600 ? 20 : 14)) out.push(stem + ' number size ' + u.numberPx);
      }
      return out;
    });
    expect(bad).toEqual([]);
  });
}

test('a picture can be finished by touch, and Next picture opens the next one', async ({ page }) => {
  await page.setViewportSize({ width: 1180, height: 820 });
  await bootGame(page);
  await page.evaluate(() => HavensGarden.openCbnPage(HGSystems.pageIndexById(HGCbnEasy.order[2])));
  await page.waitForFunction(() => { const m = Assets.cbnMask(HGCbnEasy.order[2]); return m && m.naturalWidth; });
  for (let i = 0; i < 20; i++) {
    const t = await page.evaluate(() => {
      const u = HavensGarden.getCbnPageUi(), pg = HGSystems.CBN_PAGES[u.cbnPage], ez = HGCbnEasy.pages[pg.stem];
      const r = pg.regions.find((q) => !q.prefilled && !q.link && !(HavensGarden.getExtras().cbnFill[pg.id] || {})[q.id]);
      if (!r) return null;
      const s = ez.lab[r.id], b = u.pageBox, c = u.palette.find((q) => q.n === r.n);
      return [[c.x + c.w / 2, c.y + c.h / 2], [b.x + ((s[0] - ez.box[0]) / ez.box[2]) * b.w, b.y + ((s[1] - ez.box[1]) / ez.box[3]) * b.h]];
    });
    if (!t) break;
    for (const [x, y] of t) await page.touchscreen.tap(x, y);
  }
  expect(await page.evaluate(() => HavensGarden.getExtras().cbnDone)).toContain('page-15-simple-bee');
  await page.evaluate(() => HavensGarden.clearTrophyCelebration());
  await expect.poll(() => page.evaluate(() => !!HavensGarden.getCbnPageUi().nextPicture)).toBe(true);
  const n = await page.evaluate(() => HavensGarden.getCbnPageUi().nextPicture);
  await page.touchscreen.tap(n.x + n.w / 2, n.y + n.h / 2);
  await expect.poll(() => page.evaluate(() => HavensGarden.getCbnPageUi().pageId)).toBe('page-16-simple-butterfly');
});

test('a finished picture keeps its check, can be saved, printed and colored again', async ({ page }) => {
  await page.setViewportSize({ width: 1180, height: 820 });
  await page.addInitScript(() => { window.print = () => { window.printed = 1; window.dispatchEvent(new Event('beforeprint')); }; });
  await bootGame(page);
  const tap = async (r) => { await page.touchscreen.tap(r.x + r.w / 2, r.y + r.h / 2); await page.waitForTimeout(150); };
  const ui = () => page.evaluate(() => HavensGarden.getCbnPageUi()), map = () => page.evaluate(() => HavensGarden.getCbnMapUi());
  await page.evaluate(() => {
    const ex = HavensGarden.getExtras(), pg = HGSystems.CBN_PAGES[HGSystems.pageIndexById('page-13-one-daisy')], fill = {};
    pg.regions.forEach((r) => { fill[r.id] = r.hex; });
    ex.cbnBook = 2; ex.cbnFill[pg.id] = fill; ex.cbnDone = [pg.id]; ex.cbnHowtoSeen = 1;
    HavensGarden.openCbnPage(HGSystems.pageIndexById(pg.id));
  });
  await page.waitForFunction(() => { const m = Assets.cbnMask('page-13-one-daisy'), k = Assets.cbnInk('page-13-one-daisy'); return m && m.naturalWidth && k && k.width; });
  await expect.poll(async () => !!(await ui()).save).toBe(true);
  await tap((await ui()).save);
  expect((await map()).saved).toEqual(['page-13-one-daisy']);
  await tap((await ui()).save);                       // now says My pictures, and opens it
  await expect.poll(async () => (await map()).shelf).toBe('page-13-one-daisy');
  await page.waitForFunction(() => HGMyPictures.isReady());
  await tap((await map()).shelfHits.find((r) => r.go === 'print'));
  await expect.poll(() => page.evaluate(() => window.printed)).toBe(1);
  await tap((await map()).navBack); expect((await map()).shelf).toBe('all');
  await tap((await map()).navBack); expect((await map()).shelf).toBe(null);
  await page.evaluate(() => HavensGarden.openCbnPage(HGSystems.pageIndexById('page-13-one-daisy')));
  await expect.poll(async () => !!(await ui()).again).toBe(true);
  await tap((await ui()).again);
  await expect.poll(async () => (await ui()).paletteCount).toBe(await page.evaluate(() => new Set(HGSystems.CBN_PAGES[HGSystems.pageIndexById('page-13-one-daisy')].regions.map((r) => r.hex)).size));
  const after = await page.evaluate(() => { const e = HavensGarden.getExtras(); return [Object.keys(e.cbnFill['page-13-one-daisy']).length, e.cbnDone, e.cbnSaved]; });
  expect(after).toEqual([0, ['page-13-one-daisy'], ['page-13-one-daisy']]);
});

test('Print works on the first tap, and the picture fits one sheet of paper either way up', async ({ page }) => {
  await bootGame(page);
  await page.evaluate(() => {
    HTMLCanvasElement.prototype.toBlob = () => {}; // the game is too busy to have made the file yet
    window.print = () => window.dispatchEvent(new Event('beforeprint'));
  });
  const said = await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 1000; c.height = 1600;
    const g = c.getContext('2d');
    g.fillStyle = '#ef6161'; g.fillRect(0, 0, c.width, c.height);
    HGMyPictures.prepare('tall', 'Tall picture', c);
    return HGMyPictures.print();
  });
  expect(said).toBe('print');
  for (const landscape of [false, true]) {
    const pdf = (await page.pdf({ format: 'Letter', landscape })).toString('latin1');
    expect((pdf.match(/\/Type\s*\/Page\b/g) || []).length, landscape ? 'sideways' : 'upright').toBe(1);
  }
});

test('the first pictures use at least 6 crayons, except the bee and the ladybug', async ({ page }) => {
  await bootGame(page);
  const n = await page.evaluate(() => HGCbnEasy.order.slice(0, 8).map((stem) =>
    [stem.replace(/^page-\d+-/, ''), new Set(HGSystems.CBN_PAGES[HGSystems.pageIndexById(stem)].regions.map((r) => r.n)).size]));
  n.forEach(([name, colors]) => (/bee|ladybug/.test(name) ? expect(colors, name).toBe(3) : expect(colors, name).toBeGreaterThanOrEqual(6)));
});

test('a picture finished before its spaces were split stays finished, a half-done one keeps its new spaces empty', async ({ page }) => {
  await bootGame(page);
  const left = await page.evaluate(() => {
    const ex = HavensGarden.getExtras(), open = (stem) => {
      HavensGarden.openCbnPage(HGSystems.pageIndexById(stem));
      return HGSystems.CBN_PAGES[HGSystems.pageIndexById(stem)].regions.filter((r) => !ex.cbnFill[stem][r.id]).map((r) => r.id).sort();
    };
    const old = (stem, ids) => { ex.cbnFill[stem] = {}; ids.forEach((i) => { ex.cbnFill[stem][i] = '#FFFFFF'; }); };
    ex.cbnBook = 2; ex.cbnDone = ['page-20-one-tulip'];
    old('page-20-one-tulip', [1, 2, 3, 4, 5, 6, 7]); old('page-19-small-hive', [5]);
    return [open('page-20-one-tulip'), open('page-19-small-hive')];
  });
  expect(left[0]).toEqual([]);
  expect(left[1]).toContain('9');
});

for (const [name, ua, apple] of [
  ['Android tablet', 'Mozilla/5.0 (Linux; Android 14; SM-X200) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36', false],
  ['iPad', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15', true]]) {
  test('Save a file makes a real picture file: ' + name, async ({ browser, baseURL }) => {
    const context = await browser.newContext({ userAgent: ua, hasTouch: true, viewport: { width: 1180, height: 820 }, baseURL, acceptDownloads: true });
    const page = await context.newPage();
    await page.addInitScript(() => {
      window.shared = []; window.refuse = '';
      Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5 });
      navigator.canShare = () => true;
      navigator.share = async (d) => { if (window.refuse) throw new DOMException('no', window.refuse); window.shared.push([d.files[0].name, d.files[0].type, d.files[0].size]); };
    });
    await bootGame(page);
    const make = () => page.evaluate(() => {
      const c = document.createElement('canvas'); c.width = 800; c.height = 600;
      c.getContext('2d').fillRect(9, 9, 300, 300);
      HGMyPictures.prepare('p', 'One daisy', c);
      return HGMyPictures.saveFile();
    });
    const download = () => page.waitForEvent('download', { timeout: 5000 });
    if (apple) {
      expect(await make()).toBe('saved');
      const got = await page.evaluate(() => window.shared);
      expect(got[0].slice(0, 2)).toEqual(['One-daisy.png', 'image/png']); expect(got[0][2]).toBeGreaterThan(500);
      await page.evaluate(() => { window.refuse = 'AbortError'; });
      expect(await make()).toBe('no');                                   // the sheet was closed
      await page.evaluate(() => { window.refuse = 'NotAllowedError'; });   // sharing blocked: she still gets her file
    }
    const [file, said] = await Promise.all([download(), make()]);
    expect(said).toBe('saved'); expect(file.suggestedFilename()).toBe('One-daisy.png');
    const bytes = require('fs').readFileSync(await file.path());
    expect([bytes.toString('latin1', 1, 4), bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual(['PNG', 800, 600]);
    await context.close();
  });
}
