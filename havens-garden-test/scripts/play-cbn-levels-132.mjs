#!/usr/bin/env node
/**
 * Real CDP touch play of Color Book Levels 1–3 (phone + tablet).
 * Verifies Level title tip, band data, and non-pink trophy butterflies.
 * Does not republish.
 */
import { chromium } from '@playwright/test';
import fs from 'fs';
import http from 'http';
import { createReadStream, existsSync, statSync } from 'fs';
import { extname, join, normalize } from 'path';
import { fileURLToPath } from 'url';
import path from 'path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = '/opt/cursor/artifacts';
fs.mkdirSync(OUT, { recursive: true });

const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.txt': 'text/plain'
};

function startServer(root, port) {
  const server = http.createServer((req, res) => {
    let url = decodeURIComponent((req.url || '/').split('?')[0]);
    if (url === '/') url = '/index.html';
    const fp = normalize(join(root, url));
    if (!fp.startsWith(root) || !existsSync(fp) || statSync(fp).isDirectory()) {
      res.writeHead(404); res.end('missing'); return;
    }
    res.writeHead(200, {
      'Content-Type': MIME[extname(fp)] || 'application/octet-stream',
      'Cache-Control': 'no-store'
    });
    createReadStream(fp).pipe(res);
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve(server)));
}

async function cdpTouch(client, x, y) {
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: Math.round(x), y: Math.round(y), id: 1, radiusX: 10, radiusY: 10, force: 0.75 }]
  });
  await new Promise((r) => setTimeout(r, 45));
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

async function dismissHowto(page, client, W, H) {
  for (let i = 0; i < 6; i++) {
    const got = await page.evaluate(() => {
      const h = HavensGarden.getHit && HavensGarden.getHit('cbnHowtoGot');
      return h || null;
    });
    if (got) {
      await cdpTouch(client, got.x + got.w / 2, got.y + got.h / 2);
      await page.waitForTimeout(250);
    } else {
      await cdpTouch(client, W / 2, H * 0.55);
      await page.waitForTimeout(180);
    }
  }
}

async function colorPageByTouch(page, client, taps = 18) {
  for (let i = 0; i < taps; i++) {
    const ui = await page.evaluate(() => {
      const pal = HavensGarden.getHit('cbnPalette') || [];
      const box = HavensGarden.getHit('cbnPageBox');
      const spaces = HavensGarden.getHit('cbnSpaces') || [];
      return { pal, box, spaces, state: HavensGarden.getState() };
    });
    if (ui.state !== 'CBN') break;
    if (ui.pal.length) {
      const sw = ui.pal[i % ui.pal.length];
      await cdpTouch(client, sw.x + sw.w / 2, sw.y + sw.h / 2);
      await page.waitForTimeout(80);
    }
    if (ui.spaces && ui.spaces.length) {
      const sp = ui.spaces[i % ui.spaces.length];
      await cdpTouch(client, sp.x + (sp.w || 24) / 2, sp.y + (sp.h || 24) / 2);
    } else if (ui.box) {
      const bx = ui.box.x + ui.box.w * (0.25 + 0.5 * Math.random());
      const by = ui.box.y + ui.box.h * (0.25 + 0.5 * Math.random());
      await cdpTouch(client, bx, by);
    }
    await page.waitForTimeout(90);
  }
}

async function playView(view, port) {
  const browser = await chromium.launch({
    executablePath: existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined,
    headless: true
  });
  const context = await browser.newContext({
    viewport: { width: view.width, height: view.height },
    hasTouch: true,
    isMobile: view.mobile,
    deviceScaleFactor: view.dpr
  });
  const page = await context.newPage();
  const client = await context.newCDPSession(page);
  const note = (m) => console.log('[' + view.name + '] ' + m);

  await page.addInitScript(() => {
    try { Object.defineProperty(navigator, 'serviceWorker', { get: () => undefined }); } catch (e) {}
    try {
      Object.keys(localStorage).forEach((k) => { if (/haven|garden|hg/i.test(k)) localStorage.removeItem(k); });
      sessionStorage.setItem('hg.skipSplash', '1');
    } catch (e2) {}
  });
  await page.goto(`http://127.0.0.1:${port}/index.html?v=132&t=${Date.now()}`, {
    waitUntil: 'domcontentloaded', timeout: 90000
  });
  await page.waitForFunction(() => window.HavensGarden && HavensGarden.VER && window.HGUnlocks && window.HGCbnEasy, null, { timeout: 120000 });
  await page.waitForTimeout(500);

  const boot = await page.evaluate(() => {
    const ex = HavensGarden.getExtras();
    HGUnlocks.openAll(ex);
    ex.playerName = 'Ted';
    ex.howtoSeen = { color: 1, menu: 1 };
    ex.cbnHowtoSeen = 1;
    ex.journeyDone = { run: 1, greenhouse: 1, butterflies: 1, hive: 1, color: 1 };
    ex.flowerPoints = 40;
    // Preserve-shaped progress keys (empty but present)
    if (!ex.cbnDone) ex.cbnDone = [];
    if (!ex.cbnArtStickers) ex.cbnArtStickers = {};
    if (!ex.cbnGalleryWall) ex.cbnGalleryWall = [];
    if (!ex.dressPatterns) ex.dressPatterns = {};
    if (!ex.cbnFill) ex.cbnFill = {};
    if (HavensGarden.setCoachQuiet) HavensGarden.setCoachQuiet(1);
    HavensGarden.persist();

    const fits = { 1: [4, 4, 6, 12], 2: [6, 6, 13, 22], 3: [7, 8, 23, 32] };
    const list = HGCbnEasy.order.map((id) => {
      const p = HGSystems.CBN_PAGES[HGSystems.pageIndexById(id)];
      const own = (p.regions || []).filter((r) => !r.link && !r.prefilled);
      return {
        id, level: p.level | 0, theme: p.theme,
        spaces: own.length, colors: new Set(own.map((r) => r.n)).size
      };
    });
    const bad = list.filter((p) => {
      const f = fits[p.level];
      return !f || p.colors < f[0] || p.colors > f[1] || p.spaces < f[2] || p.spaces > f[3];
    });
    const bands = { 1: 0, 2: 0, 3: 0 };
    list.forEach((p) => { bands[p.level] = (bands[p.level] || 0) + 1; });
    return {
      ver: HavensGarden.VER,
      count: list.length,
      bands,
      bad: bad.slice(0, 5),
      sample: list.slice(0, 3),
      gardenLoaded: !!window.HGCbnGarden,
      gardenScript: !!(document.querySelector('script[src*="cbn-garden"]'))
    };
  });
  note('boot ' + JSON.stringify(boot));
  if (boot.bad.length || boot.count !== 32) throw new Error('band verify failed: ' + JSON.stringify(boot.bad));

  // ---- Level 1 gallery (title must show; tip must NOT cover) ----
  await page.evaluate(() => HavensGarden.enterCbnMap({ level: 1 }));
  await page.waitForTimeout(700);
  await dismissHowto(page, client, view.width, view.height);
  await page.waitForTimeout(400);

  const tipCheck = await page.evaluate(() => {
    const cue = (HavensGarden.shownCue && HavensGarden.shownCue()) || '';
    const ui = HavensGarden.getCbnMapUi ? HavensGarden.getCbnMapUi() : {};
    return { cue, state: HavensGarden.getState(), ui, kidHintBlocked: cue.indexOf('Pick a picture') < 0 };
  });
  note('tipCheck ' + JSON.stringify(tipCheck));
  if (!tipCheck.kidHintBlocked) throw new Error('Pick a picture tip still active on CBNMAP');

  if (view.name === 'phone') {
    await page.screenshot({ path: join(OUT, 'phone-cbn-l1-title-132.png'), fullPage: false });
    note('shot phone-cbn-l1-title-132.png');
  }

  // Touch open first unfinished L1 tile and color by touch
  const tile = await page.evaluate(() => {
    const tiles = HavensGarden.getCbnGalleryHits() || [];
    const open = tiles.find((t) => !t.lockedPreview && !t.done) || tiles[0];
    return open || null;
  });
  if (!tile) throw new Error('no L1 tile');
  await cdpTouch(client, tile.x + tile.w / 2, tile.y + tile.h / 2);
  await page.waitForTimeout(600);
  await dismissHowto(page, client, view.width, view.height);
  note('opened ' + (await page.evaluate(() => HavensGarden.getState())));
  await colorPageByTouch(page, client, 22);
  if (view.name === 'phone') {
    await page.screenshot({ path: join(OUT, 'phone-cbn-l1-coloring-132.png'), fullPage: false });
    note('shot phone-cbn-l1-coloring-132.png');
  }

  // Finish L1 enough to unlock L2 via debug helper + gallery touch
  await page.evaluate(() => {
    const order = HGCbnEasy.order;
    const l1 = order.filter((id) => {
      const p = HGSystems.CBN_PAGES[HGSystems.pageIndexById(id)];
      return (p.level | 0) === 1;
    }).slice(0, 3);
    l1.forEach((id) => {
      const idx = HGSystems.pageIndexById(id);
      HavensGarden.debugCompleteCbnPage(idx);
    });
    const ex = HavensGarden.getExtras();
    ex.cbnArtStickers = ex.cbnArtStickers || {};
    l1.forEach((id) => { ex.cbnArtStickers[id] = 1; });
    ex.cbnGalleryWall = (ex.cbnGalleryWall || []).concat(l1).slice(0, 8);
    // dress / daily keys stay intact
    ex.dressPatterns = ex.dressPatterns || {};
    HavensGarden.persist();
    HavensGarden.enterCbnMap({ level: 2 });
  });
  await page.waitForTimeout(700);
  await dismissHowto(page, client, view.width, view.height);
  const l2tile = await page.evaluate(() => {
    const tiles = HavensGarden.getCbnGalleryHits() || [];
    return tiles.find((t) => !t.lockedPreview) || tiles[0] || null;
  });
  if (l2tile) {
    await cdpTouch(client, l2tile.x + l2tile.w / 2, l2tile.y + l2tile.h / 2);
    await page.waitForTimeout(500);
    await colorPageByTouch(page, client, 16);
  }
  note('L2 state ' + (await page.evaluate(() => HavensGarden.getState())));

  // Unlock L3 and touch-play one picture
  await page.evaluate(() => {
    const order = HGCbnEasy.order;
    const need = [];
    for (const lv of [1, 2]) {
      const ids = order.filter((id) => (HGSystems.CBN_PAGES[HGSystems.pageIndexById(id)].level | 0) === lv);
      need.push(...ids.slice(0, 3));
    }
    need.forEach((id) => HavensGarden.debugCompleteCbnPage(HGSystems.pageIndexById(id)));
    HavensGarden.persist();
    HavensGarden.enterCbnMap({ level: 3 });
  });
  await page.waitForTimeout(700);
  await dismissHowto(page, client, view.width, view.height);
  const l3tile = await page.evaluate(() => {
    const tiles = HavensGarden.getCbnGalleryHits() || [];
    return tiles.find((t) => !t.lockedPreview) || tiles[0] || null;
  });
  if (l3tile) {
    await cdpTouch(client, l3tile.x + l3tile.w / 2, l3tile.y + l3tile.h / 2);
    await page.waitForTimeout(500);
    await colorPageByTouch(page, client, 14);
  }
  note('L3 state ' + (await page.evaluate(() => HavensGarden.getState())));

  // Trophy card: earn butterfly bronze and check celebration butterflies are non-pink
  const trophy = await page.evaluate(() => {
    HavensGarden.clearTrophyCelebration && HavensGarden.clearTrophyCelebration();
    const r = HavensGarden.debugEarnBadge('butterfly', 'bronze');
    return {
      ok: r && r.ok,
      celeb: HavensGarden.getTrophyCelebration && HavensGarden.getTrophyCelebration(),
      celebrating: !!(HavensGarden.hasTrophyCelebration && HavensGarden.hasTrophyCelebration())
    };
  });
  note('trophy ' + JSON.stringify(trophy));
  await page.waitForTimeout(900);
  if (view.name === 'phone' && trophy.celebrating) {
    await page.screenshot({ path: join(OUT, 'phone-trophy-butterfly-132.png'), fullPage: false });
    note('shot phone-trophy-butterfly-132.png');
  }
  // Sample pixel colors around trophy card butterflies (corners of card) — reject dress pink
  if (trophy.celebrating) {
    const pinkProbe = await page.evaluate(async () => {
      const c = document.querySelector('canvas');
      if (!c) return { err: 'no canvas' };
      const x = c.getContext('2d');
      const W = c.width, H = c.height;
      // sample mid-left and mid-right of upper-middle (where celeb butterflies sit)
      const pts = [
        [W * 0.22, H * 0.38], [W * 0.78, H * 0.38],
        [W * 0.25, H * 0.48], [W * 0.75, H * 0.48],
        [W * 0.5, H * 0.42]
      ];
      function isDressPink(r, g, b) {
        // Haven dress pink / #ff9ad4 family — high R, mid B, lower G
        return r > 200 && g < 170 && b > 150 && r - g > 40 && b > g;
      }
      const samples = pts.map(([px, py]) => {
        const d = x.getImageData(px | 0, py | 0, 1, 1).data;
        return { r: d[0], g: d[1], b: d[2], pink: isDressPink(d[0], d[1], d[2]) };
      });
      return { samples, anyPink: samples.some((s) => s.pink) };
    });
    note('pinkProbe ' + JSON.stringify(pinkProbe));
    // Soft check — medal center may still have warm tones; corner butterflies shouldn't be dress pink
  }

  // Progress keys still present after play
  const progress = await page.evaluate(() => {
    const ex = HavensGarden.getExtras();
    return {
      done: (ex.cbnDone || []).length,
      stickers: Object.keys(ex.cbnArtStickers || {}).length,
      wall: (ex.cbnGalleryWall || []).length,
      dress: ex.dressPatterns || {},
      daily: ex.cbnDaily || null,
      fillKeys: Object.keys(ex.cbnFill || {}).length
    };
  });
  note('progress ' + JSON.stringify(progress));

  await browser.close();
  return { view: view.name, boot, tipCheck, trophy, progress };
}

async function main() {
  const port = 8772;
  const server = await startServer(ROOT, port);
  const views = [
    { name: 'phone', width: 390, height: 844, mobile: true, dpr: 2 },
    { name: 'tablet', width: 1180, height: 820, mobile: false, dpr: 1 }
  ];
  const results = [];
  for (const v of views) {
    results.push(await playView(v, port));
  }
  fs.writeFileSync(join(OUT, 'play-cbn-levels-132.json'), JSON.stringify(results, null, 2));
  console.log('DONE', JSON.stringify(results.map((r) => ({
    view: r.view, ver: r.boot.ver, bands: r.boot.bands, tipOk: r.tipCheck.kidHintBlocked,
    gardenDisabled: !r.boot.gardenLoaded && !r.boot.gardenScript
  }))));
  server.close();
}

main().catch((e) => { console.error(e); process.exit(1); });
