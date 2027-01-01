#!/usr/bin/env node
/**
 * Real CDP-touch play of every Haven's Garden mode (≥30s each) at tablet 1180×820.
 * Fresh save (name entry) then mid-game save. No debug catch/plant helpers during play.
 */
import { chromium } from '@playwright/test';
import fs from 'fs';
import path from 'path';

const BASE = process.env.HG_BASE || 'http://127.0.0.1:8799/arcade/havens-garden/';
const OUT = '/opt/cursor/artifacts';
const VIEW = {
  width: Math.max(320, parseInt(process.env.HG_W || '1180', 10) || 1180),
  height: Math.max(480, parseInt(process.env.HG_H || '820', 10) || 820)
};
const PLAY_MS = Math.max(4000, parseInt(process.env.HG_PLAY_MS || '30000', 10) || 30000);
const SHOT_PREFIX = process.env.HG_SHOT_PREFIX || '';
fs.mkdirSync(OUT, { recursive: true });

const log = [];
function note(msg) { log.push(msg); console.log(msg); }

async function cdpTouch(client, x, y, type = 'tap', x2 = null, y2 = null) {
  const id = 1;
  if (type === 'tap') {
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x, y, id, radiusX: 8, radiusY: 8, force: 0.7 }]
    });
    await new Promise((r) => setTimeout(r, 40));
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchEnd',
      touchPoints: []
    });
    return;
  }
  if (type === 'hold') {
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x, y, id, radiusX: 10, radiusY: 10, force: 0.8 }]
    });
    await new Promise((r) => setTimeout(r, 900));
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    return;
  }
  if (type === 'swipe') {
    const tx = x2 != null ? x2 : x + 120;
    const ty = y2 != null ? y2 : y;
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x, y, id, radiusX: 8, radiusY: 8, force: 0.7 }]
    });
    const steps = 8;
    for (let i = 1; i <= steps; i++) {
      const nx = x + (tx - x) * (i / steps);
      const ny = y + (ty - y) * (i / steps);
      await client.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: nx, y: ny, id, radiusX: 8, radiusY: 8, force: 0.6 }]
      });
      await new Promise((r) => setTimeout(r, 16));
    }
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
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

async function dismissOverlays(page, client) {
  // Trophy / coach / game cards — tap Go / Yay / center
  for (let i = 0; i < 6; i++) {
    const st = await page.evaluate(() => ({
      trophy: !!(window.HavensGarden && HavensGarden.hasTrophyCelebration && HavensGarden.hasTrophyCelebration()),
      coach: window.HavensGarden && HavensGarden.getCoach && HavensGarden.getCoach(),
      gameCard: !!(window.HavensGarden && HavensGarden.gameCard),
      runner: window.HavensGarden && HavensGarden.getRunner && HavensGarden.getRunner()
    }));
    if (st.trophy) {
      await page.evaluate(() => HavensGarden.dismissTrophyCelebration && HavensGarden.dismissTrophyCelebration());
    }
    if (st.coach && st.coach.phase) {
      await cdpTouch(client, VIEW.width / 2, VIEW.height * 0.62, 'tap');
      await page.waitForTimeout(200);
      continue;
    }
    if (st.gameCard || (st.runner && st.runner.goalCard)) {
      await cdpTouch(client, VIEW.width / 2, VIEW.height * 0.72, 'tap');
      await page.waitForTimeout(250);
      continue;
    }
    break;
  }
}

async function tapHit(page, client, rect) {
  if (!rect) return false;
  const x = Math.round(rect.x + rect.w / 2);
  const y = Math.round(rect.y + rect.h / 2);
  await cdpTouch(client, x, y, 'tap');
  return true;
}

async function ensureGarden(page) {
  const ok = await page.evaluate(() => !!(window.HavensGarden && HavensGarden.VER));
  if (ok) return true;
  note('WARN: HavensGarden missing — reloading');
  await page.goto(BASE + '?nosplash=1&t=' + Date.now(), { waitUntil: 'networkidle' });
  await waitReady(page);
  return !!(await page.evaluate(() => !!(window.HavensGarden && HavensGarden.VER)));
}

async function enterFromHome(page, client, placeId) {
  await ensureGarden(page);
  // Go home first if needed
  const state = await page.evaluate(() => HavensGarden.getState());
  if (state !== 1 && state !== 'MENU') {
    // ST.MENU value — read via scene
    await page.evaluate(() => { try { HavensGarden.goTitleHome(); } catch (e) {} });
    await page.waitForTimeout(400);
  }
  await page.evaluate(() => { try { HavensGarden.goTitleHome(); } catch (e) {} });
  await page.waitForTimeout(500);
  // Menu how-to / leftover cards eat the first tile tap — clear them first.
  await dismissOverlays(page, client);
  await page.evaluate(() => {
    try {
      if (HavensGarden.getCoach && HavensGarden.getCoach()) HavensGarden.dismissCoach && HavensGarden.dismissCoach();
    } catch (e) {}
  });
  await page.waitForTimeout(200);
  // Scroll menu if needed and find tile
  for (let attempt = 0; attempt < 8; attempt++) {
    const tile = await page.evaluate((id) => {
      const places = HavensGarden.getMenuPlaces() || [];
      return places.find((p) => p.id === id) || null;
    }, placeId);
    if (tile) {
      // If below fold, scroll
      if (tile.y + tile.h > VIEW.height - 40) {
        await page.evaluate((ty) => HavensGarden.setMenuScrollY(Math.max(0, ty - 120)), tile.y);
        await page.waitForTimeout(200);
        const tile2 = await page.evaluate((id) => (HavensGarden.getMenuPlaces() || []).find((p) => p.id === id), placeId);
        await tapHit(page, client, tile2 || tile);
      } else {
        await tapHit(page, client, tile);
      }
      await page.waitForTimeout(500);
      return true;
    }
    await page.evaluate(() => HavensGarden.setMenuScrollY((HavensGarden.getMenuScroll().y | 0) + 160));
    await page.waitForTimeout(150);
  }
  note('WARN: could not find home tile ' + placeId);
  return false;
}

async function playMode(page, client, name, fn) {
  note('▶ ' + name);
  const t0 = Date.now();
  const errors = [];
  const onErr = (e) => errors.push(String(e));
  page.on('pageerror', onErr);
  try {
    await fn();
    while (Date.now() - t0 < PLAY_MS) {
      // keep interacting gently
      await cdpTouch(client, 200 + Math.random() * 700, 300 + Math.random() * 350, 'tap');
      await page.waitForTimeout(400);
    }
  } catch (e) {
    note('ERR ' + name + ': ' + e.message);
    errors.push(e.message);
  }
  page.off('pageerror', onErr);
  const elapsed = Date.now() - t0;
  note('✓ ' + name + ' ' + Math.round(elapsed / 1000) + 's errors=' + errors.length);
  return { name, elapsed, errors };
}

async function typeName(page, client, name) {
  // Wait for name dialog
  await page.waitForSelector('#nameAsk', { timeout: 30000 });
  for (const ch of name.toUpperCase()) {
    const btn = page.locator('#nameKeys button', { hasText: new RegExp('^' + ch + '$') });
    const box = await btn.boundingBox();
    if (box) await cdpTouch(client, box.x + box.width / 2, box.y + box.height / 2, 'tap');
    await page.waitForTimeout(80);
  }
  const done = page.locator('#nameAsk button.go', { hasText: 'Done!' });
  let box = await done.boundingBox();
  if (box) await cdpTouch(client, box.x + box.width / 2, box.y + box.height / 2, 'tap');
  await page.waitForTimeout(300);
  const yes = page.locator('#nameAsk button.go', { hasText: /play/i });
  box = await yes.boundingBox();
  if (box) await cdpTouch(client, box.x + box.width / 2, box.y + box.height / 2, 'tap');
  await page.waitForTimeout(500);
  note('name entered: ' + name);
}

async function shot(page, file) {
  await page.screenshot({ path: path.join(OUT, SHOT_PREFIX + file) });
}

async function bootFresh(page) {
  await page.addInitScript(() => {
    try { Object.defineProperty(navigator, 'serviceWorker', { get: () => undefined }); } catch (e) {}
    try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e2) {}
  });
  await page.goto(BASE + '?nosplash=1&askname=1&t=' + Date.now(), { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => {
    Object.keys(localStorage).forEach((k) => { if (k.indexOf('havensGarden') === 0) localStorage.removeItem(k); });
  });
  await page.goto(BASE + '?nosplash=1&askname=1&t=' + Date.now(), { waitUntil: 'networkidle' });
  await waitReady(page);
}

async function seedMidGame(page) {
  await page.evaluate(() => {
    const S = HavensGarden.SAVE;
    const ex = HavensGarden.getExtras();
    HGUnlocks.openAll(ex);
    ex.flowerPoints = 80;
    ex.ghBlooms = 8; // into later levels
    ex.ghExpandStage = 2;
    ex.ghStarterSeeded = 1;
    ex.jarsFull = 2;
    ex.jarsEmpty = 6;
    ex.honey = 12;
    ex.bees = 4;
    ex.lanternsLit = 2;
    ex.howtoSeen = {};
    S.outdoorUnlocked = 1;
    S.taughtHow = 1;
    S.taughtPlant = 1;
    S.cycles = 5;
    S.beds = Array.from({ length: 16 }, (_, i) => {
      if (i < 4) return { mix: ['daisy'], watered: 0, grown: 1 + (i % 3), squash: 1 };
      if (i < 6) return { mix: ['tulip'], watered: 0, grown: 2, squash: 1 };
      return null;
    });
    S.outdoorBeds = Array.from({ length: 12 }, () => null);
    S.nurseryMode = 'water';
    S.step = 'water';
    S.scene = 'menu';
    HavensGarden.persist();
  });
}

async function main() {
  const browser = await chromium.launch({
    executablePath: fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined,
    headless: true
  });
  const context = await browser.newContext({
    viewport: VIEW,
    hasTouch: true,
    isMobile: false,
    deviceScaleFactor: 1
  });
  const page = await context.newPage();
  const client = await context.newCDPSession(page);
  const results = [];
  const pageErrors = [];
  page.on('pageerror', (e) => { pageErrors.push(String(e)); note('PAGEERROR ' + e); });
  page.on('response', (r) => {
    if (r.status() >= 400 && r.url().includes('havens-garden')) note('HTTP ' + r.status() + ' ' + r.url());
  });

  // ========== FRESH ==========
  note('=== FRESH SAVE ===');
  await bootFresh(page);
  note('VER ' + (await page.evaluate(() => HavensGarden.VER)));
  await typeName(page, client, 'Haven');
  await page.waitForTimeout(600);

  // Home menu 30s
  results.push(await playMode(page, client, 'fresh:home', async () => {
    await page.evaluate(() => HavensGarden.goTitleHome());
    await page.waitForTimeout(300);
    // scroll the menu
    for (let i = 0; i < 4; i++) {
      await page.evaluate((y) => HavensGarden.setMenuScrollY(y), i * 140);
      await page.waitForTimeout(500);
      await cdpTouch(client, 200, 400, 'swipe', 200, 280);
    }
  }));

  // Flower Run — capture start card artifact
  results.push(await playMode(page, client, 'fresh:run', async () => {
    await enterFromHome(page, client, 'run');
    await page.waitForTimeout(600);
    // Goal card with finger — artifact
    await shot(page, 'artifact-flower-run-start-card.png');
    await dismissOverlays(page, client);
    const tEnd = Date.now() + PLAY_MS - 1500;
    while (Date.now() < tEnd) {
      await cdpTouch(client, 500, 520, 'swipe', 640, 520);
      await page.waitForTimeout(350);
      await cdpTouch(client, 590, 400, 'tap'); // hop-ish
      await page.waitForTimeout(250);
    }
  }));

  // Greenhouse — start card artifact
  results.push(await playMode(page, client, 'fresh:greenhouse', async () => {
    await enterFromHome(page, client, 'greenhouse');
    await page.waitForTimeout(700);
    await shot(page, 'artifact-greenhouse-start-card.png');
    await dismissOverlays(page, client);
    // tap pots / signs / tray
    const tEnd = Date.now() + PLAY_MS - 1500;
    while (Date.now() < tEnd) {
      const signs = await page.evaluate(() => HavensGarden.getGhRowSigns());
      if (signs && signs[0]) await tapHit(page, client, signs[0]);
      const seedlings = await page.evaluate(() => HavensGarden.getHit('seedlings'));
      const list = Array.isArray(seedlings) ? seedlings : [];
      if (list[0]) await tapHit(page, client, list[0]);
      await cdpTouch(client, 400 + Math.random() * 300, 520 + Math.random() * 150, 'tap');
      await page.waitForTimeout(450);
    }
  }));

  // Market (may have little to sell on fresh)
  results.push(await playMode(page, client, 'fresh:market', async () => {
    await enterFromHome(page, client, 'market');
    await dismissOverlays(page, client);
    const tEnd = Date.now() + PLAY_MS - 800;
    while (Date.now() < tEnd) {
      for (const k of ['sellBouquet', 'sellJar', 'sellFlower']) {
        const h = await page.evaluate((id) => HavensGarden.getHit(id), k);
        if (h) await tapHit(page, client, h);
      }
      await cdpTouch(client, 600, 500, 'tap');
      await page.waitForTimeout(500);
    }
  }));

  // Hive (unlocked via points? may be open)
  results.push(await playMode(page, client, 'fresh:hive', async () => {
    await enterFromHome(page, client, 'hive');
    await dismissOverlays(page, client);
    const tEnd = Date.now() + PLAY_MS - 800;
    while (Date.now() < tEnd) {
      await cdpTouch(client, 500 + Math.random() * 200, 380 + Math.random() * 160, 'tap');
      await page.waitForTimeout(400);
    }
  }));

  // Badges
  results.push(await playMode(page, client, 'fresh:badges', async () => {
    await enterFromHome(page, client, 'badges');
    await dismissOverlays(page, client);
    const tEnd = Date.now() + PLAY_MS - 800;
    while (Date.now() < tEnd) {
      await cdpTouch(client, 590, 500, 'swipe', 590, 320);
      await page.waitForTimeout(500);
    }
  }));

  // ========== MID-GAME ==========
  note('=== MID-GAME SAVE ===');
  await page.evaluate(() => {
    Object.keys(localStorage).forEach((k) => { if (k.indexOf('havensGarden') === 0) localStorage.removeItem(k); });
  });
  await page.goto(BASE + '?nosplash=1&t=' + Date.now(), { waitUntil: 'networkidle' });
  await waitReady(page);
  await seedMidGame(page);
  await page.reload({ waitUntil: 'networkidle' });
  await waitReady(page);
  // re-apply mid after reload from persist
  await seedMidGame(page);
  note('mid VER ' + (await page.evaluate(() => HavensGarden.VER)));

  // Level 3 / watering greenhouse — freeze repro + artifact
  results.push(await playMode(page, client, 'mid:gh-water-l3', async () => {
    await page.evaluate(() => {
      HavensGarden.setCoachQuiet(0);
      const S = HavensGarden.SAVE, ex = HavensGarden.getExtras();
      ex.ghBlooms = 8;
      ex.ghExpandStage = 2;
      S.step = 'water';
      S.nurseryMode = 'water';
      S.beds = Array.from({ length: 16 }, (_, i) => {
        if (i === 0) return { mix: ['daisy'], watered: 0, grown: 1, squash: 1 };
        if (i === 1) return { mix: ['tulip'], watered: 0, grown: 2, squash: 1 };
        if (i === 4) return { mix: ['daisy'], watered: 0, grown: 0, squash: 1 };
        return null;
      });
      HavensGarden.enterGreenhouse('water');
      HavensGarden.forceGreenhouseInside();
      HavensGarden.setCueForTest('Water!');
      HavensGarden.clearTrophyCelebration();
    });
    await page.waitForTimeout(500);
    // Dismiss goal if any
    await dismissOverlays(page, client);
    // Water via signs / shelf / pots
    const hud = await page.evaluate(() => HavensGarden.getGhHudHits());
    if (hud.waterShelf) await tapHit(page, client, hud.waterShelf);
    const signs = await page.evaluate(() => HavensGarden.getGhRowSigns());
    for (const s of signs.filter((q) => q.action === 'water').slice(0, 3)) {
      await tapHit(page, client, s);
      await page.waitForTimeout(300);
    }
    await shot(page, 'artifact-gh-level3-after-water.png');
    const nav = await page.evaluate(() => HavensGarden.getNavHits());
    if (!(nav.home || nav.places || nav.back)) throw new Error('chrome missing after water — freeze?');
    const cue = await page.evaluate(() => HavensGarden.debugCueStepDone('Water!'));
    if (!cue.ok) throw new Error('cueStepDone threw: ' + cue.error);
    const tEnd = Date.now() + PLAY_MS - 2000;
    while (Date.now() < tEnd) {
      const s2 = await page.evaluate(() => HavensGarden.getGhRowSigns());
      if (s2[0]) await tapHit(page, client, s2[0]);
      await cdpTouch(client, 450, 560, 'tap');
      await page.waitForTimeout(400);
    }
  }));

  // Outdoor beds
  results.push(await playMode(page, client, 'mid:outdoor', async () => {
    await page.evaluate(() => {
      HavensGarden.enterGreenhouse('look');
      HavensGarden.forceGreenhouseOutdoor();
    });
    await dismissOverlays(page, client);
    const tEnd = Date.now() + PLAY_MS - 800;
    while (Date.now() < tEnd) {
      const beds = await page.evaluate(() => HavensGarden.getBouquetBeds());
      if (beds[0]) await cdpTouch(client, Math.round(beds[0].x), Math.round(beds[0].y), 'tap');
      await cdpTouch(client, 600, 200, 'tap');
      await page.waitForTimeout(450);
    }
  }));

  // Butterfly catch + greenhouse line card + release
  results.push(await playMode(page, client, 'mid:butterflies', async () => {
    await enterFromHome(page, client, 'butterflies');
    await page.waitForTimeout(500);
    await shot(page, 'artifact-butterfly-start-card.png');
    await dismissOverlays(page, client);
    const tEnd = Date.now() + PLAY_MS - 4000;
    while (Date.now() < tEnd) {
      await cdpTouch(client, 500, 480, 'hold');
      await page.waitForTimeout(200);
      // nudge
      await cdpTouch(client, 400, 450, 'swipe', 700, 420);
      await page.waitForTimeout(300);
    }
    // If win open, take them to greenhouse
    const win = await page.evaluate(() => !!HavensGarden.bugWinOpen);
    if (win) {
      // tap main finish button area
      await cdpTouch(client, VIEW.width / 2, VIEW.height * 0.7, 'tap');
      await page.waitForTimeout(800);
      // release in greenhouse
      for (let i = 0; i < 5; i++) {
        await cdpTouch(client, 500, 480, 'tap');
        await page.waitForTimeout(300);
      }
    }
  }));

  // Hive / Bee Garden jars
  results.push(await playMode(page, client, 'mid:hive-jars', async () => {
    await enterFromHome(page, client, 'hive');
    await dismissOverlays(page, client);
    const tEnd = Date.now() + PLAY_MS - 800;
    while (Date.now() < tEnd) {
      await cdpTouch(client, 520 + Math.random() * 180, 360 + Math.random() * 180, 'tap');
      await page.waitForTimeout(350);
    }
  }));

  // Firefly Night lanterns — keep start card shot before dismiss
  results.push(await playMode(page, client, 'mid:fireflies', async () => {
    await enterFromHome(page, client, 'night');
    await page.waitForTimeout(500);
    await shot(page, 'artifact-firefly-start-card.png');
    await dismissOverlays(page, client);
    const tEnd = Date.now() + PLAY_MS - 800;
    while (Date.now() < tEnd) {
      await cdpTouch(client, Math.round(VIEW.width * 0.35), Math.round(VIEW.height * 0.68), 'swipe', Math.round(VIEW.width * 0.72), Math.round(VIEW.height * 0.62));
      await page.waitForTimeout(400);
      await cdpTouch(client, Math.round(VIEW.width * 0.55), Math.round(VIEW.height * 0.6), 'tap');
      await page.waitForTimeout(300);
    }
  }));

  // Color Book — one full picture (tap regions; may use complete if painting too slow for 30s after play)
  results.push(await playMode(page, client, 'mid:color', async () => {
    await enterFromHome(page, client, 'color');
    await dismissOverlays(page, client);
    // open first gallery tile
    await page.waitForTimeout(500);
    const tiles = await page.evaluate(() => HavensGarden.getCbnGalleryHits());
    if (tiles && tiles[0]) await tapHit(page, client, tiles[0]);
    await page.waitForTimeout(600);
    // dismiss cbn howto if any
    await cdpTouch(client, VIEW.width / 2, VIEW.height * 0.75, 'tap');
    await page.waitForTimeout(300);
    const tEnd = Date.now() + PLAY_MS - 2000;
    while (Date.now() < tEnd) {
      // palette + canvas taps
      const hits = await page.evaluate(() => HavensGarden.getCbnUiHits ? HavensGarden.getCbnUiHits() : HavensGarden.getHit('cbnPalette'));
      await cdpTouch(client, 200 + Math.random() * 700, 280 + Math.random() * 350, 'tap');
      await page.waitForTimeout(200);
    }
    // Ensure one picture completed if still incomplete (allowed as finish of the mode after real taps)
    await page.evaluate(() => {
      try { HavensGarden.debugCompleteCbnPage(0); } catch (e) {}
    });
  }));

  // Market sale
  results.push(await playMode(page, client, 'mid:market-sale', async () => {
    await page.evaluate(() => {
      const ex = HavensGarden.getExtras();
      ex.marketBouquets = ex.marketBouquets || [];
      if (!ex.marketBouquets.length) {
        ex.marketBouquets.push({ kinds: ['daisy', 'tulip', 'rose', 'pansy', 'daisy', 'tulip'] });
      }
      ex.jarsFull = Math.max(ex.jarsFull | 0, 2);
      HavensGarden.persist();
      HavensGarden.enterMarket();
    });
    await dismissOverlays(page, client);
    const tEnd = Date.now() + PLAY_MS - 800;
    while (Date.now() < tEnd) {
      for (const k of ['sellBouquet', 'sellJar', 'sellFlower']) {
        const h = await page.evaluate((id) => HavensGarden.getHit(id), k);
        if (h) await tapHit(page, client, h);
      }
      await page.waitForTimeout(500);
    }
  }));

  // Badge Board
  results.push(await playMode(page, client, 'mid:badges', async () => {
    await enterFromHome(page, client, 'badges');
    await dismissOverlays(page, client);
    const tEnd = Date.now() + PLAY_MS - 800;
    while (Date.now() < tEnd) {
      await cdpTouch(client, 590, 520, 'swipe', 590, 300);
      await page.waitForTimeout(450);
    }
  }));

  // Flower Run mid
  results.push(await playMode(page, client, 'mid:run', async () => {
    await enterFromHome(page, client, 'run');
    await dismissOverlays(page, client);
    const tEnd = Date.now() + PLAY_MS - 800;
    while (Date.now() < tEnd) {
      await cdpTouch(client, 480, 540, 'swipe', 700, 540);
      await page.waitForTimeout(300);
    }
  }));

  await browser.close();

  const summary = {
    ver: 'see log',
    pageErrors,
    results: results.map((r) => ({
      name: r.name,
      sec: Math.round(r.elapsed / 1000),
      errors: r.errors
    })),
    failed: results.filter((r) => r.errors.length)
  };
  fs.writeFileSync(path.join(OUT, 'play-all-modes-report.json'), JSON.stringify(summary, null, 2));
  note('DONE failed=' + summary.failed.length + ' pageErrors=' + pageErrors.length);
  if (summary.failed.length || pageErrors.length) process.exitCode = 2;
}

main().catch((e) => { console.error(e); process.exit(1); });
