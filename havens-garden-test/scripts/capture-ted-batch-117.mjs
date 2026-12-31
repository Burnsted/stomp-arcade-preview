#!/usr/bin/env node
/** Phone-portrait captures: Market start card, outdoor watering, title, jetpack. */
import { chromium } from 'playwright';
import path from 'path';
import fs from 'fs';

const OUT = '/opt/cursor/artifacts';
const BASE = process.env.HG_BASE || 'http://127.0.0.1:8799/arcade/havens-garden';
fs.mkdirSync(OUT, { recursive: true });

const phone = { width: 390, height: 844 };

async function quiet(page) {
  await page.evaluate(() => {
    try {
      sessionStorage.setItem('hg.skipSplash', '1');
      if (window.HGName && HGName.close) HGName.close();
      const el = document.getElementById('nameGate') || document.querySelector('.hg-name');
      if (el) el.style.display = 'none';
      if (window.HGCoach) {
        if (HGCoach.forceQuiet) HGCoach.forceQuiet(1);
        if (HGCoach.dismissHowto) HGCoach.dismissHowto();
      }
      if (HavensGarden.setCoachQuiet) HavensGarden.setCoachQuiet(1);
    } catch (e) {}
  });
}

const browser = await chromium.launch({ headless: true });

async function shot(name, fn) {
  const context = await browser.newContext({
    viewport: phone, deviceScaleFactor: 2, hasTouch: true, isMobile: true
  });
  const page = await context.newPage();
  await page.addInitScript(() => {
    try { sessionStorage.setItem('hg.skipSplash', '1'); sessionStorage.setItem('hg.splashShown', '1'); } catch (e) {}
  });
  await page.goto(BASE + '/index.html?nosplash=1&v=117', { waitUntil: 'networkidle', timeout: 60000 });
  await page.waitForFunction(() => window.HavensGarden, { timeout: 45000 });
  await quiet(page);
  // Leave title if present
  await page.evaluate(() => {
    if (HavensGarden.getState() === 'TITLE') {
      try { HavensGarden.applyShot && HavensGarden.applyShot('meadow'); } catch (e) {}
    }
  });
  await fn(page);
  const p = path.join(OUT, name);
  await page.screenshot({ path: p });
  console.log('ok', name, await page.evaluate(() => HavensGarden.VER));
  await context.close();
  return p;
}

await shot('havens-garden-market-card-phone-117.png', async (page) => {
  await page.evaluate(async () => {
    if (HavensGarden.setCoachQuiet) HavensGarden.setCoachQuiet(0);
    if (window.HGCoach && HGCoach.forceQuiet) HGCoach.forceQuiet(0);
    HavensGarden.enterMarket();
    // Re-open goal card
    await new Promise((r) => setTimeout(r, 200));
  });
  await page.waitForTimeout(900);
});

await shot('havens-garden-outdoor-water-phone-117.png', async (page) => {
  await page.evaluate(() => {
    if (HavensGarden.setCoachQuiet) HavensGarden.setCoachQuiet(1);
    if (window.HGCoach) {
      if (HGCoach.forceQuiet) HGCoach.forceQuiet(1);
      if (HGCoach.dismissGoal) HGCoach.dismissGoal();
      if (HGCoach.dismissHowto) HGCoach.dismissHowto();
    }
    const ex = HavensGarden.getExtras();
    ex.outdoorUnlocked = 1;
    // Unwatered outdoor blooms so water mode is active
    HavensGarden.SAVE.outdoorBeds = [
      { mix: ['daisy', 'tulip'], watered: 0, grown: 2 },
      { mix: ['sunflower'], watered: 0, grown: 2 },
      null, null, null, null
    ];
    HavensGarden.SAVE.step = 'water';
    HavensGarden.enterGreenhouse('water');
    if (HavensGarden.forceGreenhouseOutdoor) HavensGarden.forceGreenhouseOutdoor();
    HavensGarden.SAVE.step = 'water';
    // Ensure outdoor camera
    if (HavensGarden.forceGreenhouseOutdoor) HavensGarden.forceGreenhouseOutdoor();
  });
  await page.waitForTimeout(700);
  // Dismiss any start card
  await page.evaluate(() => {
    try {
      if (HGCoach.dismissGoal) HGCoach.dismissGoal();
      if (HavensGarden.dismissGameCard) HavensGarden.dismissGameCard();
    } catch (e) {}
  });
  await page.waitForTimeout(400);
});

await shot('havens-garden-title-screen-117.png', async (page) => {
  await page.evaluate(async () => {
    try { await Assets.ensureScene('title'); } catch (e) {}
    HavensGarden.applyShot('title');
  });
  await page.waitForTimeout(2200);
});

await shot('havens-garden-jetpack-flight-117.png', async (page) => {
  await page.evaluate(async () => {
    try { await Assets.ensureScene('runner'); } catch (e) {}
    if (HGCoach.dismissGoal) HGCoach.dismissGoal();
    HavensGarden.startRunner(false, { skipIntro: 1, skipCard: 1, seed: 42, worldId: 'market' });
    HGRunner.debugForceFlight();
  });
  for (let i = 0; i < 24; i++) {
    await page.evaluate(() => { try { HGRunner.debugAdvance(1 / 30); } catch (e) {} });
  }
  await page.waitForTimeout(200);
});

await browser.close();
console.log('done');
