#!/usr/bin/env node
/**
 * Report shots for Ted: journey home path, Firefly Night (one Next), ladybug at cart.
 * Phone 390×844 CDP touch.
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

async function unlockJourney(page) {
  await page.evaluate(() => {
    const g = window.HavensGarden;
    const ex = g.getExtras();
    ex.playerName = ex.playerName || 'Ted';
    ex.journeyDone = Object.assign({}, ex.journeyDone, {
      run: 1, greenhouse: 1, butterflies: 1, hive: 1, color: 1, market: 1
    });
    ex.opened = Object.assign({}, ex.opened, { butterflies: 1, color: 1, night: 1 });
    if (!ex.worlds) ex.worlds = {};
    if (!ex.worlds.wins) ex.worlds.wins = {};
    // Night 0 wins → home shows Night 1 of 6 Next
    ex.worlds.wins.night = 0;
    if (g.snapshotRuntime) g.snapshotRuntime('shot');
    if (g.goTitleHome) g.goTitleHome();
  });
  await page.waitForTimeout(700);
}

async function main() {
  const port = 8766;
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
  await page.addInitScript(() => {
    try {
      for (const k of Object.keys(localStorage)) {
        if (/haven|garden|hg/i.test(k)) localStorage.removeItem(k);
      }
      sessionStorage.setItem('hg.skipSplash', '1');
    } catch (e) {}
  });
  await page.goto(`http://127.0.0.1:${port}/index.html?v=130`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await waitGame(page);

  for (let i = 0; i < 12; i++) {
    const st = await page.evaluate(() => {
      try { if (window.HGName && HGName.isOpen && HGName.isOpen()) HGName.close(); } catch (e) {}
      try { if (window.HGCoach) { HGCoach.reset && HGCoach.reset(); } } catch (e) {}
      try {
        if (window.HavensGarden && HavensGarden.dismissCoach) HavensGarden.dismissCoach();
      } catch (e) {}
      return window.HavensGarden.getState();
    });
    if (st === 'MENU') break;
    await tap(page, 195, 420);
    await page.waitForTimeout(250);
  }

  // All stops before Fireflies done → home Next = Fireflies + Night 1 of 6 bar
  await unlockJourney(page);
  await page.waitForTimeout(500);

  const homePath = path.join(OUT, 'phone-home-path-130.png');
  await page.screenshot({ path: homePath, fullPage: false });
  console.log('wrote', homePath);

  // Enter Firefly Night
  await page.evaluate(() => {
    try {
      const g = window.HavensGarden;
      const ex = g.getExtras();
      ex.howtoSeen = Object.assign({}, ex.howtoSeen, { night: 1, menu: 1 });
      if (g.setCoachQuiet) g.setCoachQuiet(1);
      if (g.enterFireflies) g.enterFireflies({ card: 0 });
      else g.activateHomePlace('night');
    } catch (e) {}
  });
  await page.waitForTimeout(900);
  // Dismiss start card if present
  for (let i = 0; i < 6; i++) {
    const card = await page.evaluate(() => {
      try { return !!(window.HavensGarden.getFireflies && HavensGarden.getFireflies().card); } catch (e) { return false; }
    });
    if (!card) break;
    await tap(page, 195, 520);
    await page.waitForTimeout(300);
  }
  await page.waitForTimeout(600);
  const firePath = path.join(OUT, 'phone-firefly-night-130.png');
  await page.screenshot({ path: firePath, fullPage: false });
  console.log('wrote', firePath);

  // Ladybug at cart
  await page.evaluate(() => {
    try {
      const g = window.HavensGarden;
      if (g.goTitleHome) g.goTitleHome();
    } catch (e) {}
  });
  await page.waitForTimeout(400);
  await page.evaluate(() => {
    try {
      const g = window.HavensGarden;
      const ex = g.getExtras();
      ex.journeyDone = Object.assign({}, ex.journeyDone, {
        run: 1, greenhouse: 1, butterflies: 1, hive: 1, color: 1
      });
      if (g.activateHomePlace) g.activateHomePlace('market');
    } catch (e) {}
  });
  await page.waitForTimeout(1000);
  await page.evaluate(async () => {
    try { if (window.Assets && Assets.ensureScene) await Assets.ensureScene('shop'); } catch (e) {}
  });
  await page.waitForTimeout(800);
  const ladyPath = path.join(OUT, 'phone-ladybug-cart-130.png');
  await page.screenshot({ path: ladyPath, fullPage: false });
  console.log('wrote', ladyPath);

  const ver = await page.evaluate(() => {
    try { return window.HavensGarden.VER; } catch (e) { return '?'; }
  });
  console.log('ver', ver);

  await browser.close();
  server.close();
}

main().catch((e) => { console.error(e); process.exit(1); });
