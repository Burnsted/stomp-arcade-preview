#!/usr/bin/env node
/**
 * Real-play captures against the LIVE test Pages link (v0.1.134-howto).
 */
import { chromium } from '@playwright/test';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const OUT = '/opt/cursor/artifacts';
const LIVE = 'https://burnsted.github.io/stomp-arcade-preview/havens-garden-test/';
fs.mkdirSync(OUT, { recursive: true });

const boot = { W: 390, H: 844, client: null };

async function cdpTouch(client, x, y) {
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: Math.round(x), y: Math.round(y), id: 1, radiusX: 10, radiusY: 10, force: 0.75 }]
  });
  await new Promise((r) => setTimeout(r, 40));
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

async function bootLive(page, label) {
  await page.addInitScript(() => {
    try { Object.defineProperty(navigator, 'serviceWorker', { get: () => undefined }); } catch (e) {}
    try {
      Object.keys(localStorage).forEach((k) => { if (/haven|garden|hg/i.test(k)) localStorage.removeItem(k); });
      sessionStorage.setItem('hg.skipSplash', '1');
    } catch (e2) {}
  });
  await page.goto(`${LIVE}?live=134&t=${Date.now()}`, {
    waitUntil: 'domcontentloaded', timeout: 120000
  });
  await page.waitForFunction(() => window.HavensGarden && HavensGarden.VER && window.HGUnlocks, null, { timeout: 180000 });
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
  console.log('[' + label + '] LIVE VER', ver);
  if (!String(ver).includes('134')) throw new Error('Live link not on 134: ' + ver);
  await page.waitForTimeout(800);
  for (let i = 0; i < 3; i++) {
    await cdpTouch(boot.client, Math.round(boot.W / 2), Math.round(boot.H * 0.55));
    await page.waitForTimeout(120);
  }
}

async function main() {
  const browser = await chromium.launch({
    executablePath: fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined,
    headless: true
  });

  // Portrait home + market
  {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2
    });
    const page = await ctx.newPage();
    boot.client = await ctx.newCDPSession(page);
    boot.W = 390; boot.H = 844;
    await bootLive(page, 'portrait');
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(OUT, 'live-home-portrait-134.png'), fullPage: false });
    console.log('wrote live-home-portrait-134.png');

    await page.evaluate(() => { HavensGarden.enterMarket(); });
    await page.waitForTimeout(1000);
    await page.screenshot({ path: path.join(OUT, 'live-market-134.png'), fullPage: false });
    console.log('wrote live-market-134.png');
    await ctx.close();
  }

  // Landscape home
  {
    const ctx = await browser.newContext({
      viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2
    });
    const page = await ctx.newPage();
    boot.client = await ctx.newCDPSession(page);
    boot.W = 844; boot.H = 390;
    await bootLive(page, 'landscape');
    await page.evaluate(() => {
      const ex = HavensGarden.getExtras();
      ex.journeyDone = { run: 1, greenhouse: 1 };
      HavensGarden.persist();
      HavensGarden.goTitleHome();
    });
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(OUT, 'live-home-landscape-134.png'), fullPage: false });
    console.log('wrote live-home-landscape-134.png');
    await ctx.close();
  }

  // Start card + jetpack 3 frames + knees HUD
  {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2
    });
    const page = await ctx.newPage();
    boot.client = await ctx.newCDPSession(page);
    boot.W = 390; boot.H = 844;
    await bootLive(page, 'runner');

    await page.evaluate(() => {
      HGUnlocks.openAll(HavensGarden.getExtras());
      HavensGarden.startRunner(false, { worldId: 'meadow' });
    });
    await page.waitForTimeout(1100);
    await page.screenshot({ path: path.join(OUT, 'live-start-card-134.png'), fullPage: false });
    console.log('wrote live-start-card-134.png');

    await page.evaluate(() => {
      HGUnlocks.openAll(HavensGarden.getExtras());
      HavensGarden.startRunner(false, { skipIntro: 1, skipCard: 1, worldId: 'market' });
    });
    await page.waitForTimeout(800);
    const forced = await page.evaluate(() => HGRunner.debugForceFlight(8));
    console.log('jetpack', forced);
    await page.waitForTimeout(500);
    await page.evaluate(() => { try { Assets.ensureScene('runner'); } catch (e) {} });
    await page.waitForTimeout(400);
    for (let f = 1; f <= 3; f++) {
      await page.evaluate(() => HGRunner.debugForceFlight(6));
      await page.waitForTimeout(200);
      await page.screenshot({ path: path.join(OUT, 'live-jetpack-frame' + f + '-134.png'), fullPage: false });
      console.log('wrote live-jetpack-frame' + f + '-134.png');
    }

    await page.evaluate(() => {
      if (HGRunner.debugLoseKnee) { HGRunner.debugLoseKnee(); HGRunner.debugLoseKnee(); }
    });
    await page.waitForTimeout(500);
    const knees = await page.evaluate(() => HGRunner.getState().kneesLeft);
    console.log('kneesLeft', knees);
    await page.screenshot({ path: path.join(OUT, 'live-knees-hud-134.png'), fullPage: false });
    console.log('wrote live-knees-hud-134.png');
    await ctx.close();
  }

  await browser.close();
}

main().catch((e) => { console.error(e); process.exit(1); });
