#!/usr/bin/env node
/** Real-play proof shots for v0.1.159 (GH flow, boost, Home storybook banner). */
import { chromium } from '@playwright/test';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = '/opt/cursor/artifacts';
const STAMP = fs.readFileSync(path.join(ROOT, 'STAMP'), 'utf8').trim();
fs.mkdirSync(OUT, { recursive: true });

const PORT = 8858;
function ct(p) {
  if (p.endsWith('.html')) return 'text/html';
  if (p.endsWith('.js')) return 'text/javascript';
  if (p.endsWith('.css')) return 'text/css';
  if (p.endsWith('.json') || p.endsWith('.webmanifest')) return 'application/json';
  if (p.endsWith('.woff2')) return 'font/woff2';
  if (p.endsWith('.webp') || p.endsWith('.png')) return 'image/' + p.split('.').pop();
  return 'application/octet-stream';
}
const server = http.createServer((req, res) => {
  let u = decodeURIComponent((req.url || '/').split('?')[0]);
  if (u === '/') u = '/index.html';
  const fp = path.join(ROOT, u.replace(/^\//, ''));
  if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
    res.writeHead(404); res.end('missing'); return;
  }
  res.writeHead(200, { 'Content-Type': ct(fp), 'Cache-Control': 'no-store' });
  fs.createReadStream(fp).pipe(res);
});

const SEED = {
  v: 9,
  schemaVersion: 9,
  step: 'ready',
  nurseryMode: 'ready',
  beds: [],
  outdoorBeds: [],
  bouquet: [],
  album: [],
  plantReserve: [],
  gardenBaskets: [0, 0, 0, 0, 0],
  taughtPlant: 1,
  taughtHow: 1,
  cycles: 1,
  extras: {
    flowerPoints: 50,
    playerName: 'Ted',
    howtoSeen: {
      menu: 1, hive: 1, market: 1, night: 1, greenhouse: 1,
      outdoor: 1, color: 1, run: 1, butterflies: 1
    },
    bugs: {},
    owned: {},
    worlds: { runs: { meadow: 3 }, wins: { meadow: 3 } },
    journeyDone: { run: 1, greenhouse: 1, butterflies: 1, hive: 1, color: 1, market: 1, night: 1 },
    cbnDone: [],
    cbnFill: {}
  }
};

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)); }

async function boot(page) {
  await page.addInitScript((raw) => {
    try {
      Object.keys(localStorage).filter((k) => k.startsWith('havensGarden')).forEach((k) => localStorage.removeItem(k));
      localStorage.setItem('havensGarden.birthday.v2', JSON.stringify(raw));
      try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e) {}
      Object.defineProperty(navigator, 'serviceWorker', { get: () => undefined });
    } catch (e) {}
  }, SEED);
  await page.goto(`http://127.0.0.1:${PORT}/index.html?nosplash=1&t=${Date.now()}`, {
    waitUntil: 'domcontentloaded', timeout: 120000
  });
  await page.waitForFunction(
    (v) => window.HavensGarden && HavensGarden.VER === v && window.Assets && Assets.ready,
    STAMP, { timeout: 180000 }
  );
  await page.waitForFunction(() => {
    const b = document.getElementById('boot');
    return !b || b.classList.contains('hidden') || getComputedStyle(b).display === 'none';
  }, null, { timeout: 90000 });
  // Dismiss name ask if it somehow still shows
  await page.evaluate(() => {
    const el = document.getElementById('nameAsk');
    if (el) el.remove();
    if (window.HavensGarden) {
      if (!HavensGarden.SAVE.extras) HavensGarden.SAVE.extras = {};
      HavensGarden.SAVE.extras.playerName = HavensGarden.SAVE.extras.playerName || 'Ted';
      HavensGarden.SAVE.taughtHow = 1;
      if (HavensGarden.persist) HavensGarden.persist();
      if (HavensGarden.setCoachQuiet) HavensGarden.setCoachQuiet(1);
      if (HavensGarden.clearTrophyCelebration) HavensGarden.clearTrophyCelebration();
      if (HavensGarden.goTitleHome) HavensGarden.goTitleHome();
    }
  });
  await sleep(500);
}

async function main() {
  await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
  const browser = await chromium.launch({ headless: true });
  const phone = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true
  });
  const tablet = await browser.newContext({
    viewport: { width: 1180, height: 820 },
    deviceScaleFactor: 1,
    hasTouch: true,
    isMobile: true
  });

  // --- Greenhouse mid-flow (phone): watering with side arc + bloom counter ---
  {
    const page = await phone.newPage();
    await boot(page);
    await page.evaluate(() => {
      const H = HavensGarden;
      H.enterGreenhouse('water');
      if (H.forceNurseryInside) H.forceNurseryInside();
      // Mid Sunny Blooms band: 2 blooms match two check-marked plants; next plant thirsty
      H.SAVE.extras.ghBlooms = 2;
      H.SAVE.extras.ghExpandStage = 2;
      const kinds = ['daisy', 'tulip', 'bluebell', 'sunflower'];
      const lim = Math.min(8, (H.SAVE.beds && H.SAVE.beds.length) || 8);
      while (H.SAVE.beds.length < lim) H.SAVE.beds.push(null);
      for (let i = 0; i < lim; i++) {
        const g = i < 2 ? 3 : (i === 2 ? 1 : 0);
        H.SAVE.beds[i] = {
          mix: [kinds[i % kinds.length]],
          watered: g >= 3 ? 1 : 0,
          grown: g,
          squash: 1,
          pendingGrow: 0,
          sips: g >= 3 ? 3 : (g > 0 ? 1 : 0),
          bloomNoted: g >= 3 ? 1 : 0
        };
      }
      H.SAVE.step = 'water';
      H.SAVE.nurseryMode = 'water';
      if (H.persist) H.persist();
      if (H.forceNurseryInside) H.forceNurseryInside();
      if (H.setCoachQuiet) H.setCoachQuiet(1);
    });
    for (let i = 0; i < 12; i++) {
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(r)));
      await sleep(40);
    }
    const hud = await page.evaluate(() => HavensGarden.getGhHudHits());
    console.log('gh-hud', JSON.stringify({
      goal: hud.goalStrip, water: hud.waterShelf, door: hud.gardenDoor,
      guide: hud.guideArrow && { x0: hud.guideArrow.x0, y0: hud.guideArrow.y0, x1: hud.guideArrow.x1, y1: hud.guideArrow.y1 }
    }));
    await page.screenshot({ path: path.join(OUT, 'ted-159-gh-flow.png'), fullPage: false });
    await page.close();
  }

  // --- Boost butterfly (phone) ---
  {
    const page = await phone.newPage();
    await boot(page);
    await page.evaluate(() => {
      if (HavensGarden.startRunner) {
        HavensGarden.startRunner(false, { worldId: 'meadow', skipIntro: 1, skipCard: 1 });
      }
    });
    await sleep(600);
    await page.evaluate(() => {
      if (window.HGRunner && HGRunner.debugForceFlight) HGRunner.debugForceFlight(6);
    });
    await sleep(500);
    await page.screenshot({ path: path.join(OUT, 'ted-159-boost.png'), fullPage: false });
    await page.close();
  }

  // --- Home storybook banner (phone) ---
  {
    const page = await phone.newPage();
    await boot(page);
    await page.evaluate(() => {
      HavensGarden.goTitleHome();
      HavensGarden.SAVE.extras.flowerPoints = 50;
      if (HavensGarden.persist) HavensGarden.persist();
    });
    await sleep(700);
    const info = await page.evaluate(() => {
      const hits = HavensGarden.getHits();
      return {
        ver: HavensGarden.VER,
        state: String(HavensGarden.getState()),
        name: document.getElementById('nameAsk') ? 1 : 0,
        menu: hits.navPlaces || null,
        bugs: hits.bugsChip || null
      };
    });
    console.log('home-phone', JSON.stringify(info));
    await page.screenshot({ path: path.join(OUT, 'ted-159-home.png'), fullPage: false });
    fs.copyFileSync(path.join(OUT, 'ted-159-home.png'), path.join(OUT, 'ted-159-home-banner.png'));
    await page.close();
  }

  // --- Home storybook banner (tablet landscape) ---
  {
    const page = await tablet.newPage();
    await boot(page);
    await page.evaluate(() => {
      HavensGarden.goTitleHome();
      HavensGarden.SAVE.extras.flowerPoints = 50;
      if (HavensGarden.persist) HavensGarden.persist();
    });
    await sleep(700);
    await page.screenshot({ path: path.join(OUT, 'ted-159-home-tablet.png'), fullPage: false });
    await page.close();
  }

  await browser.close();
  server.close();
  console.log(JSON.stringify({
    ver: STAMP,
    shots: [
      path.join(OUT, 'ted-159-gh-flow.png'),
      path.join(OUT, 'ted-159-boost.png'),
      path.join(OUT, 'ted-159-home-banner.png'),
      path.join(OUT, 'ted-159-home-tablet.png')
    ]
  }, null, 2));
}

main().catch((e) => { console.error(e); process.exit(1); });
