#!/usr/bin/env node
/**
 * Audit-fix play captures for v0.1.134:
 * landscape/portrait home, market, jetpack 3 frames, start card, knees HUD, water pose.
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

async function boot(page, label) {
  await page.addInitScript(() => {
    try { Object.defineProperty(navigator, 'serviceWorker', { get: () => undefined }); } catch (e) {}
    try {
      Object.keys(localStorage).forEach((k) => { if (/haven|garden|hg/i.test(k)) localStorage.removeItem(k); });
      sessionStorage.setItem('hg.skipSplash', '1');
    } catch (e2) {}
  });
  await page.goto(`http://127.0.0.1:${boot.port}/index.html?v=134&t=${Date.now()}`, {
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
  console.log('[' + label + '] VER', ver);
  await page.waitForTimeout(600);
  for (let i = 0; i < 3; i++) {
    await cdpTouch(boot.client, Math.round(boot.W / 2), Math.round(boot.H * 0.55));
    await page.waitForTimeout(120);
  }
}

async function main() {
  const port = 8776;
  boot.port = port;
  const server = await startServer(ROOT, port);
  const browser = await chromium.launch({
    executablePath: existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined,
    headless: true
  });

  // Portrait home
  {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2
    });
    const page = await ctx.newPage();
    boot.client = await ctx.newCDPSession(page);
    boot.W = 390; boot.H = 844;
    await boot(page, 'portrait');
    await page.waitForTimeout(700);
    await page.screenshot({ path: join(OUT, 'phone-home-portrait-134.png'), fullPage: false });
    console.log('wrote phone-home-portrait-134.png');

    // Water pose
    await page.evaluate(() => {
      while (SAVE.beds.length < 8) SAVE.beds.push(null);
      SAVE.beds[0] = { mix: ['daisy'], grown: 2, watered: 0, squash: 1 };
      SAVE.beds[1] = { mix: ['tulip'], grown: 2, watered: 0, squash: 1 };
      SAVE.step = 'look';
      // Clear plantable so water wins
      SAVE.bouquet = [];
      if (HavensGarden.SAVE) HavensGarden.SAVE.bouquet = [];
      HavensGarden.persist();
      HavensGarden.enterGreenhouse('water');
      HavensGarden.forceGreenhouseInside();
    });
    await page.waitForTimeout(900);
    const wp = await page.evaluate(() => ({
      state: HavensGarden.getState(),
      signs: (HavensGarden.getGhRowSigns && HavensGarden.getGhRowSigns()) || []
    }));
    console.log('water', JSON.stringify(wp).slice(0, 200));
    await page.screenshot({ path: join(OUT, 'phone-water-pose-134.png'), fullPage: false });
    console.log('wrote phone-water-pose-134.png');

    // Market
    await page.evaluate(() => {
      HavensGarden.enterMarket();
    });
    await page.waitForTimeout(900);
    await page.screenshot({ path: join(OUT, 'phone-market-134.png'), fullPage: false });
    console.log('wrote phone-market-134.png');
    await ctx.close();
  }

  // Landscape home 844x390
  {
    const ctx = await browser.newContext({
      viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2
    });
    const page = await ctx.newPage();
    boot.client = await ctx.newCDPSession(page);
    boot.W = 844; boot.H = 390;
    await boot(page, 'landscape');
    await page.evaluate(() => {
      const ex = HavensGarden.getExtras();
      ex.journeyDone = { run: 1, greenhouse: 1 };
      HavensGarden.persist();
      HavensGarden.goTitleHome();
    });
    await page.waitForTimeout(800);
    await page.screenshot({ path: join(OUT, 'phone-home-landscape-134.png'), fullPage: false });
    console.log('wrote phone-home-landscape-134.png');
    await ctx.close();
  }

  // Tablet landscape
  {
    const ctx = await browser.newContext({
      viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: false, deviceScaleFactor: 1
    });
    const page = await ctx.newPage();
    boot.client = await ctx.newCDPSession(page);
    boot.W = 1180; boot.H = 820;
    await boot(page, 'tablet');
    await page.waitForTimeout(700);
    await page.screenshot({ path: join(OUT, 'tablet-home-landscape-134.png'), fullPage: false });
    console.log('wrote tablet-home-landscape-134.png');
    await ctx.close();
  }

  // Start card + jetpack + knees HUD
  {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2
    });
    const page = await ctx.newPage();
    boot.client = await ctx.newCDPSession(page);
    boot.W = 390; boot.H = 844;
    await boot(page, 'runner');

    // Start card with finger demo
    await page.evaluate(() => {
      HGUnlocks.openAll(HavensGarden.getExtras());
      HavensGarden.startRunner(false, { worldId: 'meadow' }); // keep start card
    });
    await page.waitForTimeout(1000);
    await page.screenshot({ path: join(OUT, 'phone-start-card-134.png'), fullPage: false });
    console.log('wrote phone-start-card-134.png');

    // Skip card and force jetpack
    await page.evaluate(() => {
      // dismiss card if any
      try {
        const st = HGRunner.getState();
        if (st && st.goalCard) {
          // tap go via internal
          if (HGRunner.onPointerDown) HGRunner.onPointerDown(195, 500);
          if (HGRunner.onPointerUp) HGRunner.onPointerUp(195, 500);
        }
      } catch (e) {}
    });
    await page.waitForTimeout(200);
    await page.evaluate(() => {
      HGUnlocks.openAll(HavensGarden.getExtras());
      HavensGarden.startRunner(false, { skipIntro: 1, skipCard: 1, worldId: 'market' });
    });
    await page.waitForTimeout(700);
    const forced = await page.evaluate(() => HGRunner.debugForceFlight(8));
    console.log('jetpack', forced);
    // Ensure wings assets loaded
    await page.waitForTimeout(400);
    await page.evaluate(() => { try { Assets.ensureScene('runner'); } catch (e) {} });
    await page.waitForTimeout(300);
    for (let f = 1; f <= 3; f++) {
      await page.evaluate(() => HGRunner.debugForceFlight(6));
      await page.waitForTimeout(180);
      await page.screenshot({ path: join(OUT, 'phone-jetpack-frame' + f + '-134.png'), fullPage: false });
      console.log('wrote phone-jetpack-frame' + f + '-134.png');
    }

    // Knees HUD — lose 2 knees then shot
    await page.evaluate(() => {
      HGRunner.debugForceFlight(0); // clear? keep running
      // Force knee losses
      if (HGRunner.debugLoseKnee) { HGRunner.debugLoseKnee(); HGRunner.debugLoseKnee(); }
    });
    await page.waitForTimeout(400);
    const knees = await page.evaluate(() => HGRunner.getState().kneesLeft);
    console.log('kneesLeft', knees);
    await page.screenshot({ path: join(OUT, 'phone-knees-hud-134.png'), fullPage: false });
    console.log('wrote phone-knees-hud-134.png');
    await ctx.close();
  }

  await browser.close();
  server.close();
}

main().catch((e) => { console.error(e); process.exit(1); });
