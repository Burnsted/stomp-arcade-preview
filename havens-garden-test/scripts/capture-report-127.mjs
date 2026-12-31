#!/usr/bin/env node
/** Phone shots: Firefly Night + Color Book My pictures (v0.1.127). */
import { chromium } from '@playwright/test';
import fs from 'fs';
import path from 'path';

const BASE = process.env.HG_BASE || 'http://127.0.0.1:8799/arcade/havens-garden/';
const OUT = '/opt/cursor/artifacts';
const VIEW = { width: 390, height: 844 };
fs.mkdirSync(OUT, { recursive: true });

async function cdpTouch(client, x, y) {
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x, y, id: 1, radiusX: 8, radiusY: 8, force: 0.7 }]
  });
  await new Promise((r) => setTimeout(r, 40));
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

async function waitReady(page) {
  await page.waitForFunction(
    () => window.HavensGarden && HavensGarden.VER && window.HGNursery && HGNursery.ready() && window.Assets && Assets.ready,
    null,
    { timeout: 180000 }
  );
}

async function main() {
  const browser = await chromium.launch({
    executablePath: fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined,
    headless: true
  });
  const context = await browser.newContext({ viewport: VIEW, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await context.newPage();
  const client = await context.newCDPSession(page);
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(String(e)));

  await page.addInitScript(() => {
    try { Object.defineProperty(navigator, 'serviceWorker', { get: () => undefined }); } catch (e) {}
    try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e2) {}
  });
  await page.goto(BASE + '?nosplash=1&t=' + Date.now(), { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => {
    Object.keys(localStorage).forEach((k) => { if (k.indexOf('havensGarden') === 0) localStorage.removeItem(k); });
  });
  await page.goto(BASE + '?nosplash=1&t=' + Date.now(), { waitUntil: 'networkidle' });
  await waitReady(page);
  const ver = await page.evaluate(() => HavensGarden.VER);
  console.log('VER', ver);

  await page.evaluate(() => {
    const ex = HavensGarden.getExtras();
    HGUnlocks.openAll(ex);
    ex.flowerPoints = 50;
    ex.howtoSeen = { color: 1, night: 1 };
    // Finish + keep one Color Book page so My pictures has a shelf
    try {
      HavensGarden.debugCompleteCbnPage(0);
      const pages = (window.HGSystems && HGSystems.CBN_PAGES) || [];
      const page0 = pages[0];
      if (page0) {
        ex.cbnSaved = ex.cbnSaved || [];
        if (ex.cbnSaved.indexOf(page0.id) < 0) ex.cbnSaved.unshift(page0.id);
      }
    } catch (e) { console.log('seed cbn', e && e.message); }
    HavensGarden.persist();
  });

  // Firefly Night (start card, then playing with jar art)
  await page.evaluate(() => HavensGarden.enterFireflies({ card: 1 }));
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(OUT, 'play-127-report-firefly-night-phone.png') });
  await cdpTouch(client, 195, 620);
  await page.waitForTimeout(500);
  for (let i = 0; i < 6; i++) {
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: 100 + i * 25, y: 560, id: 1, radiusX: 8, radiusY: 8, force: 0.7 }]
    });
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: 220 + i * 12, y: 500, id: 1, radiusX: 8, radiusY: 8, force: 0.6 }]
    });
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(160);
  }
  await page.screenshot({ path: path.join(OUT, 'play-127-firefly-playing-phone.png') });
  console.log('shot firefly');

  // Color Book → My pictures (cbnMine button on the map)
  await page.evaluate(() => {
    HavensGarden.enterCbnMap();
    HavensGarden.setCoachQuiet && HavensGarden.setCoachQuiet(1);
  });
  await page.waitForTimeout(700);
  let mine = await page.evaluate(() => HavensGarden.getHit && HavensGarden.getHit('cbnMine'));
  if (!mine) {
    // Wait a frame for draw to register hits
    await page.waitForTimeout(400);
    mine = await page.evaluate(() => HavensGarden.getHit && HavensGarden.getHit('cbnMine'));
  }
  console.log('cbnMine', mine);
  if (mine) {
    await cdpTouch(client, Math.round(mine.x + mine.w / 2), Math.round(mine.y + mine.h / 2));
  } else {
    // Fallback: known button rect on phone (x:16, y:padT+99)
    await cdpTouch(client, 80, 140);
  }
  await page.waitForTimeout(900);
  // Open first saved picture if shelf grid hit exists
  const shelf = await page.evaluate(() => {
    const list = HavensGarden.getHit && HavensGarden.getHit('cbnShelf');
    return Array.isArray(list) ? list[0] : list;
  });
  if (shelf && shelf.x != null && !shelf.go) {
    await cdpTouch(client, Math.round(shelf.x + (shelf.w || 40) / 2), Math.round(shelf.y + (shelf.h || 40) / 2));
    await page.waitForTimeout(700);
  }
  await page.screenshot({ path: path.join(OUT, 'play-127-report-colorbook-mypictures-phone.png') });
  console.log('shot my pictures');

  await browser.close();
  fs.writeFileSync(path.join(OUT, 'play-127-report-meta.json'), JSON.stringify({ ver, pageErrors }, null, 2));
  console.log('DONE pageErrors=' + pageErrors.length);
  if (pageErrors.length) process.exitCode = 2;
}

main().catch((e) => { console.error(e); process.exit(1); });
