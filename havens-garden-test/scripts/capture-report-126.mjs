#!/usr/bin/env node
/**
 * Phone 390×844 report shots: Firefly Night start card, outdoor watering, Bug Book N/12.
 */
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
  await page.waitForFunction(() => {
    const b = document.getElementById('boot');
    return !b || b.classList.contains('hidden') || getComputedStyle(b).display === 'none';
  }, null, { timeout: 90000 });
}

async function boot(page) {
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
}

async function main() {
  const browser = await chromium.launch({
    executablePath: fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined,
    headless: true
  });
  const context = await browser.newContext({
    viewport: VIEW,
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 2
  });
  const page = await context.newPage();
  const client = await context.newCDPSession(page);
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(String(e)));

  await boot(page);
  const ver = await page.evaluate(() => HavensGarden.VER);
  console.log('VER', ver);

  // Seed: unlocks + outdoor water + Bug Book World 1 progress
  await page.evaluate(() => {
    const S = HavensGarden.SAVE;
    const ex = HavensGarden.getExtras();
    HGUnlocks.openAll(ex);
    ex.flowerPoints = 90;
    ex.ghBlooms = 6;
    ex.ghExpandStage = 2;
    ex.howtoSeen = {};
    // world1BugsFound reads discoveredButterflies + bugs.{ladybug,bee,grasshopper}
    ex.discoveredButterflies = {
      monarch: 1, morpho: 1, swallowtail: 1, meadow: 1, copper: 1, cloud: 1
    };
    ex.bugs = { ladybug: 1, bee: 1, grasshopper: 0 };
    ex.badges = ex.badges || { earned: {}, counters: {} };
    ex.badges.counters = ex.badges.counters || {};
    S.outdoorUnlocked = 1;
    S.taughtHow = 1;
    S.taughtPlant = 1;
    S.cycles = 4;
    S.beds = Array.from({ length: 16 }, (_, i) => (i < 4 ? { mix: ['daisy'], watered: 1, grown: 2, squash: 1 } : null));
    S.outdoorBeds = Array.from({ length: 12 }, (_, i) => {
      if (i < 3) return { mix: ['tulip'], watered: 0, grown: 1, squash: 1 };
      if (i < 5) return { mix: ['daisy'], watered: 0, grown: 2, squash: 1 };
      return null;
    });
    S.nurseryMode = 'water';
    S.step = 'water';
    S.gardenOutdoor = 1;
    HavensGarden.persist();
  });
  await page.reload({ waitUntil: 'networkidle' });
  await waitReady(page);
  await page.evaluate(() => {
    const S = HavensGarden.SAVE;
    const ex = HavensGarden.getExtras();
    HGUnlocks.openAll(ex);
    ex.discoveredButterflies = {
      monarch: 1, morpho: 1, swallowtail: 1, meadow: 1, copper: 1, cloud: 1
    };
    ex.bugs = { ladybug: 1, bee: 1, grasshopper: 0 };
    S.outdoorBeds = Array.from({ length: 12 }, (_, i) => {
      if (i < 3) return { mix: ['tulip'], watered: 0, grown: 1, squash: 1 };
      if (i < 5) return { mix: ['daisy'], watered: 0, grown: 2, squash: 1 };
      return null;
    });
    S.nurseryMode = 'water';
    S.step = 'water';
    S.gardenOutdoor = 1;
    HavensGarden.persist();
  });

  // 1) Firefly Night start card
  await page.evaluate(() => {
    try { HavensGarden.setCoachQuiet(0); } catch (e) {}
    HavensGarden.enterFireflies({ card: 1 });
  });
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(OUT, 'play-126-report-firefly-night-phone.png') });
  console.log('shot firefly start card');
  // dismiss + play a few slides so jar art is visible too
  await cdpTouch(client, 195, 620);
  await page.waitForTimeout(400);
  for (let i = 0; i < 8; i++) {
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: 120 + i * 20, y: 560, id: 1, radiusX: 8, radiusY: 8, force: 0.7 }]
    });
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: 220 + i * 10, y: 520, id: 1, radiusX: 8, radiusY: 8, force: 0.6 }]
    });
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(180);
  }
  await page.screenshot({ path: path.join(OUT, 'play-126-firefly-playing-phone.png') });

  // 2) Greenhouse watering with spout (indoor beds — same proof as v0.1.124)
  await page.evaluate(() => {
    const S = HavensGarden.SAVE;
    const ex = HavensGarden.getExtras();
    ex.ghBlooms = 0;
    ex.ghExpandStage = 1;
    S.beds = Array.from({ length: 16 }, (_, i) => {
      if (i === 0) return { mix: ['daisy'], watered: 0, grown: 1, squash: 1 };
      if (i === 1) return { mix: ['tulip'], watered: 0, grown: 2, squash: 1 };
      if (i === 4) return { mix: ['pansy'], watered: 0, grown: 0, squash: 1 };
      return null;
    });
    S.outdoorBeds = Array.from({ length: 12 }, () => null);
    S.nurseryMode = 'water';
    S.step = 'water';
    S.gardenOutdoor = 0;
    HavensGarden.persist();
    HavensGarden.enterGreenhouse('water');
    HavensGarden.forceGreenhouseInside();
    HavensGarden.setCueForTest && HavensGarden.setCueForTest('Water!');
    HavensGarden.clearTrophyCelebration && HavensGarden.clearTrophyCelebration();
  });
  await page.waitForTimeout(2600); // enter anim
  await page.evaluate(() => {
    try {
      HavensGarden.forceGreenhouseInside();
      HavensGarden.setCueForTest && HavensGarden.setCueForTest('Water!');
    } catch (e) {}
  });
  await page.waitForTimeout(500);
  // dismiss coach/card
  await cdpTouch(client, 195, 650);
  await page.waitForTimeout(300);
  await cdpTouch(client, 195, 650);
  await page.waitForTimeout(400);
  const hud = await page.evaluate(() => HavensGarden.getGhHudHits ? HavensGarden.getGhHudHits() : {});
  if (hud && hud.waterShelf) {
    await cdpTouch(client, Math.round(hud.waterShelf.x + hud.waterShelf.w / 2), Math.round(hud.waterShelf.y + hud.waterShelf.h / 2));
    await page.waitForTimeout(200);
  }
  const signs = await page.evaluate(() => HavensGarden.getGhRowSigns ? HavensGarden.getGhRowSigns() : []);
  for (const s of (signs || []).filter((q) => q.action === 'water').slice(0, 3)) {
    await cdpTouch(client, Math.round(s.x + (s.w || 40) / 2), Math.round(s.y + (s.h || 30) / 2));
    await page.waitForTimeout(400);
  }
  // Also tap thirsty pots if signs missed
  const spots = await page.evaluate(() => (HavensGarden.getHit && HavensGarden.getHit('spots')) || []);
  for (const s of (Array.isArray(spots) ? spots : []).slice(0, 2)) {
    await cdpTouch(client, Math.round(s.x), Math.round(s.y - 20));
    await page.waitForTimeout(350);
  }
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(OUT, 'play-126-report-outdoor-water-phone.png') });
  console.log('shot watering');

  // 3) Bug Book counter (World 1 bugs: N / 12)
  await page.evaluate(() => HavensGarden.enterBugBook());
  await page.waitForTimeout(900);
  const bb = await page.evaluate(() => HavensGarden.getState());
  console.log('bugbook state', bb);
  await page.screenshot({ path: path.join(OUT, 'play-126-report-bugbook-counter-phone.png') });
  console.log('shot bugbook');

  await browser.close();
  fs.writeFileSync(path.join(OUT, 'play-126-report-meta.json'), JSON.stringify({ ver, pageErrors }, null, 2));
  console.log('DONE pageErrors=' + pageErrors.length);
  if (pageErrors.length) process.exitCode = 2;
}

main().catch((e) => { console.error(e); process.exit(1); });
