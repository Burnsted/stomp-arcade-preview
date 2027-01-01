#!/usr/bin/env node
/**
 * Phone shots for Ted P/Q/R: journey home path + ladybug at market cart.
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

async function waitGame(page) {
  await page.waitForFunction(() => window.HavensGarden && window.HavensGarden.getState, null, { timeout: 60000 });
  await page.waitForTimeout(800);
}

async function tap(page, x, y) {
  await page.touchscreen.tap(x, y);
  await page.waitForTimeout(350);
}

async function main() {
  const port = 8765;
  const server = await startServer(ROOT, port);
  const browser = await chromium.launch({ headless: true });
  const phone = devices['iPhone 12'];
  const ctx = await browser.newContext({
    ...phone,
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true
  });
  const page = await ctx.newPage();
  // Fresh save + skip name splash
  await page.addInitScript(() => {
    try {
      for (const k of Object.keys(localStorage)) {
        if (/haven|garden|hg/i.test(k)) localStorage.removeItem(k);
      }
      sessionStorage.setItem('hg.skipSplash', '1');
    } catch (e) {}
  });
  await page.goto(`http://127.0.0.1:${port}/index.html?v=128`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await waitGame(page);

  // Dismiss any remaining overlays → MENU
  for (let i = 0; i < 10; i++) {
    const st = await page.evaluate(() => {
      try {
        if (window.HGName && HGName.isOpen && HGName.isOpen()) HGName.close();
      } catch (e) {}
      return window.HavensGarden.getState();
    });
    if (st === 'MENU') break;
    await tap(page, 195, 420);
    await page.waitForTimeout(300);
  }
  await page.evaluate(() => {
    try {
      const g = window.HavensGarden;
      const ex = g.getExtras();
      ex.playerName = ex.playerName || 'Ted';
      if (!ex.journeyDone) ex.journeyDone = {};
      ex.journeyDone.run = 1;
      ex.journeyDone.greenhouse = 1;
      if (!ex.opened) ex.opened = {};
      ex.opened.butterflies = 1;
      if (g.snapshotRuntime) g.snapshotRuntime('shot');
      if (g.goTitleHome) g.goTitleHome();
    } catch (e) {}
  });
  await page.waitForTimeout(900);

  const homePath = path.join(OUT, 'phone-journey-home-128.png');
  await page.screenshot({ path: homePath, fullPage: false });
  console.log('wrote', homePath);

  // Open market via Places hamburger or activateHomePlace
  await page.evaluate(() => {
    try {
      if (window.HavensGarden.activateHomePlace) {
        // bypass journey lock for market shot
        const ex = window.HavensGarden.getExtras ? window.HavensGarden.getExtras() : null;
        if (ex) {
          ex.journeyDone = ex.journeyDone || {};
          ['run', 'greenhouse', 'butterflies', 'hive', 'color'].forEach((k) => { ex.journeyDone[k] = 1; });
          ex.opened = Object.assign({}, ex.opened, { butterflies: 1, color: 1, night: 1 });
        }
        window.HavensGarden.activateHomePlace('market');
      }
    } catch (e) {}
  });
  await page.waitForTimeout(1200);
  // ensure market scene assets
  await page.evaluate(async () => {
    try { if (window.Assets && Assets.ensureScene) await Assets.ensureScene('shop'); } catch (e) {}
  });
  await page.waitForTimeout(800);

  const ladyPath = path.join(OUT, 'phone-ladybug-cart-128.png');
  await page.screenshot({ path: ladyPath, fullPage: false });
  console.log('wrote', ladyPath);

  const ver = await page.evaluate(() => {
    try { return window.HavensGarden.VER || document.body.innerText.slice(0, 40); } catch (e) { return '?'; }
  });
  console.log('ver', ver);

  await browser.close();
  server.close();
}

main().catch((e) => { console.error(e); process.exit(1); });
