#!/usr/bin/env node
/**
 * Phone shots: Colors Level 1 gallery + greenhouse gallery wall.
 */
import { chromium, devices } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import http from 'http';
import { createReadStream, statSync, existsSync } from 'fs';
import { extname, join, normalize } from 'path';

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
    res.writeHead(200, { 'Content-Type': MIME[extname(fp)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    createReadStream(fp).pipe(res);
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve(server)));
}

async function main() {
  const port = 8767;
  const server = await startServer(ROOT, port);
  const browser = await chromium.launch({ headless: true });
  const phone = devices['iPhone 12'];
  const ctx = await browser.newContext({
    ...phone, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true
  });
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    try {
      Object.keys(localStorage).forEach((k) => { if (/haven|garden|hg/i.test(k)) localStorage.removeItem(k); });
      sessionStorage.setItem('hg.skipSplash', '1');
    } catch (e) {}
  });
  await page.goto(`http://127.0.0.1:${port}/index.html?v=131`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction(() => window.HavensGarden && HavensGarden.VER, null, { timeout: 60000 });
  await page.waitForTimeout(600);

  await page.evaluate(() => {
    const g = HavensGarden;
    const ex = g.getExtras();
    HGUnlocks.openAll(ex);
    ex.playerName = 'Ted';
    ex.howtoSeen = { color: 1, menu: 1 };
    ex.cbnHowtoSeen = 1;
    ex.journeyDone = { run: 1, greenhouse: 1, butterflies: 1, hive: 1 };
    // Seed two finished L1 pictures so gallery shows finished + current + next with stars
    const order = (window.HGCbnEasy && HGCbnEasy.order) || [];
    ex.cbnDone = order.slice(0, 2);
    ex.cbnArtStickers = {};
    ex.cbnDone.forEach((id) => { ex.cbnArtStickers[id] = 1; });
    ex.cbnGalleryWall = ex.cbnDone.slice();
    if (g.setCoachQuiet) g.setCoachQuiet(1);
    g.persist();
    g.enterCbnMap({ level: 1 });
  });
  await page.waitForTimeout(1200);
  // Dismiss howto if any
  for (let i = 0; i < 4; i++) {
    await page.touchscreen.tap(195, 520);
    await page.waitForTimeout(200);
  }
  await page.waitForTimeout(500);
  const colorsPath = path.join(OUT, 'phone-cbn-level1-131.png');
  await page.screenshot({ path: colorsPath, fullPage: false });
  console.log('wrote', colorsPath);

  // Level 2 locked toast path — enter with journey pick 2 after 3 finishes
  await page.evaluate(() => {
    const ex = HavensGarden.getExtras();
    const order = HGCbnEasy.order;
    ex.cbnDone = order.slice(0, 3); // unlocks L2
    ex.cbnArtStickers = {};
    ex.cbnDone.forEach((id) => { ex.cbnArtStickers[id] = 1; });
    ex.cbnGalleryWall = ex.cbnDone.slice();
    HavensGarden.persist();
    HavensGarden.enterCbnMap({ level: 2 });
  });
  await page.waitForTimeout(900);
  const l2Path = path.join(OUT, 'phone-cbn-level2-131.png');
  await page.screenshot({ path: l2Path, fullPage: false });
  console.log('wrote', l2Path);

  // Greenhouse gallery wall — fill finished pages so frames show color
  await page.evaluate(() => {
    const ex = HavensGarden.getExtras();
    const order = HGCbnEasy.order;
    ex.cbnDone = order.slice(0, 6);
    ex.cbnGalleryWall = ex.cbnDone.slice();
    ex.cbnArtStickers = {};
    if (!ex.cbnFill) ex.cbnFill = {};
    ex.cbnDone.forEach((id) => {
      ex.cbnArtStickers[id] = 1;
      const page = HGSystems.CBN_PAGES[HGSystems.pageIndexById(id)];
      if (!page) return;
      const f = ex.cbnFill[id] || (ex.cbnFill[id] = {});
      (page.regions || []).forEach((r) => {
        if (r.prefilled) return;
        f[r.id] = r.hex || HGSystems.colorHex(r.n, page);
      });
    });
    HavensGarden.persist();
    HavensGarden.enterGreenhouse('look');
    HavensGarden.forceGreenhouseInside();
  });
  await page.waitForTimeout(1200);
  const wallPath = path.join(OUT, 'phone-cbn-gallery-wall-131.png');
  await page.screenshot({ path: wallPath, fullPage: false });
  console.log('wrote', wallPath);

  // Home Colors with daily badge
  await page.evaluate(() => {
    HavensGarden.goTitleHome();
  });
  await page.waitForTimeout(700);
  const homePath = path.join(OUT, 'phone-cbn-home-daily-131.png');
  await page.screenshot({ path: homePath, fullPage: false });
  console.log('wrote', homePath);

  console.log('ver', await page.evaluate(() => HavensGarden.VER));
  await browser.close();
  server.close();
}

main().catch((e) => { console.error(e); process.exit(1); });
