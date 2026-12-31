#!/usr/bin/env node
/** Capture standing Oh no! pose + clear label separation for v0.1.136. */
import { chromium } from '@playwright/test';
import fs from 'fs';
import http from 'http';
import { createReadStream, existsSync, statSync } from 'fs';
import { extname, join, normalize } from 'path';
import path from 'path';
import { fileURLToPath } from 'url';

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
      'Cache-Control': 'no-store',
      'Content-Type': MIME[extname(fp)] || 'application/octet-stream'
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
  await new Promise((r) => setTimeout(r, 40));
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

async function main() {
  const port = 8778;
  const server = await startServer(ROOT, port);
  const browser = await chromium.launch({
    executablePath: existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined,
    headless: true
  });
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2
  });
  const page = await ctx.newPage();
  const client = await ctx.newCDPSession(page);

  await page.addInitScript(() => {
    try { Object.defineProperty(navigator, 'serviceWorker', { get: () => undefined }); } catch (e) {}
    try {
      Object.keys(localStorage).forEach((k) => { if (/haven|garden|hg/i.test(k)) localStorage.removeItem(k); });
      sessionStorage.setItem('hg.skipSplash', '1');
    } catch (e2) {}
  });
  await page.goto(`http://127.0.0.1:${port}/index.html?v=136&t=${Date.now()}`, {
    waitUntil: 'domcontentloaded', timeout: 90000
  });
  await page.waitForFunction(() => window.HavensGarden && HavensGarden.VER && window.HGUnlocks, null, { timeout: 120000 });
  const ver = await page.evaluate(() => {
    const ex = HavensGarden.getExtras();
    HGUnlocks.openAll(ex);
    ex.playerName = 'Ted';
    ex.howtoSeen = { menu: 1, color: 1, greenhouse: 1, run: 1, market: 1 };
    ex.cbnHowtoSeen = 1;
    ex.journeyDone = {};
    ex.flowerPoints = 68;
    if (HavensGarden.setCoachQuiet) HavensGarden.setCoachQuiet(1);
    HavensGarden.persist();
    HavensGarden.goTitleHome();
    return HavensGarden.VER;
  });
  console.log('VER', ver);
  await page.waitForTimeout(400);
  for (let i = 0; i < 3; i++) {
    await cdpTouch(client, 195, 460);
    await page.waitForTimeout(80);
  }

  await page.evaluate(() => {
    HGUnlocks.openAll(HavensGarden.getExtras());
    HavensGarden.startRunner(false, { skipIntro: 1, skipCard: 1, worldId: 'meadow', journeyLevel: 1 });
  });
  await page.waitForTimeout(700);

  // Force scrape / Oh no! and freeze the beat for the shot
  const held = await page.evaluate(() => {
    if (HGRunner.debugLoseKnee) HGRunner.debugLoseKnee();
    if (HGRunner.debugHoldScrape) HGRunner.debugHoldScrape(3);
    const s = HGRunner.getState();
    return { scrape: s.scrapeKneeT, ohNo: s.ohNoT, world: s.worldName, knees: s.kneesLeft };
  });
  console.log('held', held);
  await page.waitForTimeout(80);
  // Re-hold right before shot so the RAF loop cannot burn it down
  await page.evaluate(() => { if (HGRunner.debugHoldScrape) HGRunner.debugHoldScrape(2.5); });
  await page.screenshot({ path: join(OUT, 'phone-ohno-standing-136.png'), fullPage: false });
  console.log('wrote phone-ohno-standing-136.png');
  const st = await page.evaluate(() => {
    const s = HGRunner.getState();
    return { scrape: s.scrapeKneeT, ohNo: s.ohNoT, world: s.worldName };
  });
  console.log('state', st);

  await browser.close();
  server.close();
}

main().catch((e) => { console.error(e); process.exit(1); });
