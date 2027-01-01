#!/usr/bin/env node
/** Capture knees HUD row + clean spider face for v0.1.135. */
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
  const port = 8777;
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
  await page.goto(`http://127.0.0.1:${port}/index.html?v=135&t=${Date.now()}`, {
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
  await page.waitForTimeout(500);
  for (let i = 0; i < 3; i++) {
    await cdpTouch(client, 195, 460);
    await page.waitForTimeout(100);
  }

  // Flower Run (meadow) — skip card
  await page.evaluate(() => {
    HGUnlocks.openAll(HavensGarden.getExtras());
    HavensGarden.startRunner(false, { skipIntro: 1, skipCard: 1, worldId: 'meadow', journeyLevel: 1 });
  });
  await page.waitForTimeout(900);
  const label = await page.evaluate(() => {
    const st = HGRunner.getState();
    return { worldId: st.worldId, name: st.worldName || null, knees: st.kneesLeft, level: st.level };
  });
  console.log('run state', label);
  if (label.name !== 'Butterfly Meadow') {
    console.error('FAIL: expected Butterfly Meadow label, got', label);
    process.exit(2);
  }

  // Force lose one knee so pop + empty slot show; keep 4 filled
  await page.evaluate(() => {
    if (HGRunner.debugLoseKnee) HGRunner.debugLoseKnee();
  });
  await page.waitForTimeout(160); // mid-pop
  await page.screenshot({ path: join(OUT, 'phone-knees-row-135.png'), fullPage: false });
  console.log('wrote phone-knees-row-135.png');

  // Spider close-up with clean face + mode label visible
  await page.evaluate(() => {
    if (HGRunner.debugForceChase) HGRunner.debugForceChase(0.2);
  });
  await page.waitForTimeout(350);
  await page.screenshot({ path: join(OUT, 'phone-spider-clean-135.png'), fullPage: false });
  console.log('wrote phone-spider-clean-135.png');

  await browser.close();
  server.close();
}

main().catch((e) => { console.error(e); process.exit(1); });
