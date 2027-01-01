#!/usr/bin/env node
/**
 * Audit-fix play captures for v0.1.133:
 * landscape home, portrait home, watering pose, jetpack 3 frames.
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
  await page.goto(`http://127.0.0.1:${boot.port}/index.html?v=133&t=${Date.now()}`, {
    waitUntil: 'domcontentloaded', timeout: 90000
  });
  await page.waitForFunction(() => window.HavensGarden && HavensGarden.VER && window.HGUnlocks, null, { timeout: 120000 });
  const ver = await page.evaluate(() => {
    const ex = HavensGarden.getExtras();
    HGUnlocks.openAll(ex);
    ex.playerName = 'Ted';
    ex.howtoSeen = { menu: 1, color: 1, greenhouse: 1, run: 1 };
    ex.cbnHowtoSeen = 1;
    ex.journeyDone = {};
    ex.flowerPoints = 40;
    if (HavensGarden.setCoachQuiet) HavensGarden.setCoachQuiet(1);
    HavensGarden.persist();
    HavensGarden.goTitleHome();
    return HavensGarden.VER;
  });
  console.log('[' + label + '] VER', ver);
  await page.waitForTimeout(700);
  // dismiss tip
  for (let i = 0; i < 3; i++) {
    await cdpTouch(boot.client, Math.round(boot.W / 2), Math.round(boot.H * 0.55));
    await page.waitForTimeout(150);
  }
}

async function main() {
  const port = 8775;
  boot.port = port;
  const server = await startServer(ROOT, port);
  const browser = await chromium.launch({
    executablePath: existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined,
    headless: true
  });

  // ---- Portrait home ----
  {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2
    });
    const page = await ctx.newPage();
    boot.client = await ctx.newCDPSession(page);
    boot.W = 390; boot.H = 844;
    await boot(page, 'portrait');
    await page.evaluate(() => {
      // Leave Flowers unfinished so it's Next; still show several labels
      const ex = HavensGarden.getExtras();
      ex.journeyDone = {};
      HavensGarden.persist();
      HavensGarden.goTitleHome();
    });
    await page.waitForTimeout(800);
    await page.screenshot({ path: join(OUT, 'phone-home-portrait-133.png'), fullPage: false });
    console.log('wrote phone-home-portrait-133.png');

    // Seed beds that need water + enter greenhouse water job
    await page.evaluate(() => {
      const ex = HavensGarden.getExtras();
      while (SAVE.beds.length < 8) SAVE.beds.push(null);
      SAVE.beds[0] = { mix: ['daisy'], grown: 2, watered: 0, squash: 1 };
      SAVE.beds[1] = { mix: ['tulip'], grown: 2, watered: 0, squash: 1 };
      SAVE.step = 'look';
      HavensGarden.persist();
      HavensGarden.enterGreenhouse('look');
      HavensGarden.forceGreenhouseInside();
    });
    await page.waitForTimeout(1000);
    const waterPose = await page.evaluate(() => {
      // Trigger water-job pose path
      return {
        mode: (typeof nurseryMode !== 'undefined') ? null : null,
        state: HavensGarden.getState(),
        hasWaterSign: !!(HavensGarden.getGhRowSigns && HavensGarden.getGhRowSigns().some((s) => s.action === 'water'))
      };
    });
    console.log('water check', waterPose);
    await page.waitForTimeout(600);
    await page.screenshot({ path: join(OUT, 'phone-water-pose-133.png'), fullPage: false });
    console.log('wrote phone-water-pose-133.png');
    await ctx.close();
  }

  // ---- Landscape phone home 844x390 ----
  {
    const ctx = await browser.newContext({
      viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2
    });
    const page = await ctx.newPage();
    boot.client = await ctx.newCDPSession(page);
    boot.W = 844; boot.H = 390;
    await boot(page, 'landscape-phone');
    await page.evaluate(() => {
      const ex = HavensGarden.getExtras();
      ex.journeyDone = { run: 1, greenhouse: 1 };
      HavensGarden.persist();
      HavensGarden.goTitleHome();
    });
    await page.waitForTimeout(900);
    const hits = await page.evaluate(() => {
      const places = HavensGarden.getMenuPlaces ? HavensGarden.getMenuPlaces() : [];
      return {
        n: places.length,
        labels: places.map((p) => p.id),
        gate: HavensGarden.getHit ? !!HavensGarden.getHit('journeyGate') : null,
        levelBar: (HavensGarden.getHit && HavensGarden.getHit('journeyLevels')) || []
      };
    });
    console.log('landscape hits', JSON.stringify(hits));
    await page.screenshot({ path: join(OUT, 'phone-home-landscape-133.png'), fullPage: false });
    console.log('wrote phone-home-landscape-133.png');
    await ctx.close();
  }

  // ---- Tablet landscape ----
  {
    const ctx = await browser.newContext({
      viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: false, deviceScaleFactor: 1
    });
    const page = await ctx.newPage();
    boot.client = await ctx.newCDPSession(page);
    boot.W = 1180; boot.H = 820;
    await boot(page, 'tablet-landscape');
    await page.waitForTimeout(700);
    await page.screenshot({ path: join(OUT, 'tablet-home-landscape-133.png'), fullPage: false });
    console.log('wrote tablet-home-landscape-133.png');
    await ctx.close();
  }

  // ---- Jetpack 3 consecutive frames ----
  {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2
    });
    const page = await ctx.newPage();
    boot.client = await ctx.newCDPSession(page);
    boot.W = 390; boot.H = 844;
    await boot(page, 'jetpack');
    await page.evaluate(() => {
      HGUnlocks.openAll(HavensGarden.getExtras());
      HavensGarden.startRunner(false, { skipIntro: 1, skipCard: 1, worldId: 'market' });
    });
    await page.waitForTimeout(900);
    const forced = await page.evaluate(() => HGRunner.debugForceFlight(6));
    console.log('jetpack force', forced);
    await page.waitForTimeout(250);
    for (let f = 1; f <= 3; f++) {
      await page.evaluate(() => { if (HGRunner.debugForceFlight) HGRunner.debugForceFlight(5); });
      await page.waitForTimeout(200);
      await page.screenshot({ path: join(OUT, 'phone-jetpack-frame' + f + '-133.png'), fullPage: false });
      console.log('wrote phone-jetpack-frame' + f + '-133.png');
    }
    await ctx.close();
  }

  await browser.close();
  server.close();
}

main().catch((e) => { console.error(e); process.exit(1); });
