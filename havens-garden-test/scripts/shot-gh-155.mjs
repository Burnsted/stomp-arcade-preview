#!/usr/bin/env node
/** Real-play proof shots for v0.1.155 (GH flow, boost, Home storybook banner). */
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

const PORT = 8855;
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

  // --- Greenhouse flow (phone) ---
  {
    const page = await phone.newPage();
    await boot(page);
    await page.evaluate(() => {
      HavensGarden.enterGreenhouse('water');
      if (HavensGarden.forceNurseryInside) HavensGarden.forceNurseryInside();
      if (HavensGarden.debugSeedTedGreenhouseL3) HavensGarden.debugSeedTedGreenhouseL3();
      if (HavensGarden.forceNurseryInside) HavensGarden.forceNurseryInside();
    });
    for (let i = 0; i < 10; i++) {
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(r)));
      await sleep(40);
    }
    await page.screenshot({ path: path.join(OUT, 'ted-155-gh-flow.png'), fullPage: false });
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
    await page.screenshot({ path: path.join(OUT, 'ted-155-boost.png'), fullPage: false });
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
    const info = await page.evaluate(() => ({
      ver: HavensGarden.VER,
      state: String(HavensGarden.getState()),
      name: document.getElementById('nameAsk') ? 1 : 0
    }));
    console.log('home-phone', JSON.stringify(info));
    await page.screenshot({ path: path.join(OUT, 'ted-155-home.png'), fullPage: false });
    fs.copyFileSync(path.join(OUT, 'ted-155-home.png'), path.join(OUT, 'ted-155-home-banner.png'));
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
    await page.screenshot({ path: path.join(OUT, 'ted-155-home-tablet.png'), fullPage: false });
    await page.close();
  }

  await browser.close();
  server.close();
  console.log(JSON.stringify({
    ver: STAMP,
    shots: [
      path.join(OUT, 'ted-155-gh-flow.png'),
      path.join(OUT, 'ted-155-boost.png'),
      path.join(OUT, 'ted-155-home-banner.png'),
      path.join(OUT, 'ted-155-home-tablet.png')
    ]
  }, null, 2));
}

main().catch((e) => { console.error(e); process.exit(1); });
