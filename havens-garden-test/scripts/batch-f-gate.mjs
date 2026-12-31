#!/usr/bin/env node
/**
 * Batch F quality gate + fresh-save tablet journey + v0.1.91 migration check.
 */
import { chromium } from '@playwright/test';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = '/opt/cursor/artifacts';
fs.mkdirSync(OUT, { recursive: true });

const PORT = 8814;
const BASE = `http://127.0.0.1:${PORT}/`;
const report = { ver: null, errors: [], failed404: [], fonts: [], migrate: null, screens: [], notes: [] };

function note(m) { report.notes.push(m); console.log(m); }

function contentType(p) {
  if (p.endsWith('.html')) return 'text/html';
  if (p.endsWith('.js')) return 'text/javascript';
  if (p.endsWith('.css')) return 'text/css';
  if (p.endsWith('.json') || p.endsWith('.webmanifest')) return 'application/json';
  if (p.endsWith('.woff2')) return 'font/woff2';
  if (p.endsWith('.webp')) return 'image/webp';
  if (p.endsWith('.png')) return 'image/png';
  if (p.endsWith('.svg')) return 'image/svg+xml';
  return 'application/octet-stream';
}

const server = http.createServer((req, res) => {
  let u = decodeURIComponent((req.url || '/').split('?')[0]);
  if (u === '/') u = '/index.html';
  const fp = path.join(ROOT, u.replace(/^\//, ''));
  if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
    res.writeHead(404); res.end('missing'); return;
  }
  res.writeHead(200, { 'Content-Type': contentType(fp), 'Cache-Control': 'no-store' });
  fs.createReadStream(fp).pipe(res);
});

await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
note('server ' + BASE);

async function waitReady(page) {
  await page.waitForFunction(
    () => window.HavensGarden && HavensGarden.VER && window.Assets && Assets.ready,
    null, { timeout: 180000 }
  );
  await page.waitForFunction(() => {
    const b = document.getElementById('boot');
    return !b || b.classList.contains('hidden') || getComputedStyle(b).display === 'none';
  }, null, { timeout: 90000 });
}

async function cdpTouch(client, x, y, type = 'tap', x2 = null, y2 = null) {
  const id = 1;
  if (type === 'tap') {
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x, y, id, radiusX: 8, radiusY: 8, force: 0.7 }]
    });
    await new Promise((r) => setTimeout(r, 50));
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    return;
  }
  if (type === 'swipe') {
    const tx = x2 != null ? x2 : x + 140;
    const ty = y2 != null ? y2 : y;
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x, y, id, radiusX: 8, radiusY: 8, force: 0.7 }]
    });
    for (let i = 1; i <= 10; i++) {
      await client.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: x + (tx - x) * (i / 10), y: y + (ty - y) * (i / 10), id, radiusX: 8, radiusY: 8, force: 0.6 }]
      });
      await new Promise((r) => setTimeout(r, 16));
    }
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }
}

async function dismiss(page, client) {
  for (let i = 0; i < 8; i++) {
    const spots = await page.evaluate(() => {
      const g = window.HavensGarden;
      if (!g) return [];
      const hits = [];
      if (g.hasTrophyCelebration && g.hasTrophyCelebration()) {
        const h = g.getHits && g.getHits();
        if (h && h.trophyYay) hits.push(h.trophyYay);
        else hits.push({ x: g.W / 2, y: g.H * 0.62, w: 40, h: 40 });
      }
      if (window.HGCoach && HGCoach.peek) {
        const p = HGCoach.peek();
        if (p && p.goalGo) hits.push(p.goalGo);
        if (p && p.howto) hits.push(p.howto);
      }
      const h = g.getHits && g.getHits();
      if (h && h.gameCardGo) hits.push(h.gameCardGo);
      if (h && h.cbnHowtoGot) hits.push(h.cbnHowtoGot);
      return hits;
    });
    if (!spots.length) break;
    const s = spots[0];
    await cdpTouch(client, s.x + (s.w || 20) / 2, s.y + (s.h || 20) / 2);
    await page.waitForTimeout(250);
  }
}

async function shot(page, name) {
  const p = path.join(OUT, name);
  await page.screenshot({ path: p, fullPage: false });
  report.screens.push(p);
  note('shot ' + p);
}

const browser = await chromium.launch({ headless: true });
const failed404 = new Set();
const pageErrors = [];

async function openPage(w, h, saveInject) {
  const ctx = await browser.newContext({
    viewport: { width: w, height: h },
    deviceScaleFactor: 1,
    hasTouch: true,
    isMobile: true
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => pageErrors.push(String(e)));
  page.on('console', (msg) => {
    if (msg.type() === 'error') pageErrors.push('console:' + msg.text());
  });
  page.on('response', (res) => {
    if (res.status() === 404) failed404.add(res.url());
  });
  page.on('requestfailed', (req) => {
    const u = req.url();
    if (u.includes('fonts.googleapis') || u.includes('fonts.gstatic')) {
      report.fonts.push(u);
    }
  });
  if (saveInject) {
    await page.addInitScript((raw) => {
      try {
        localStorage.setItem('havensGarden.birthday.v2', JSON.stringify(raw));
        localStorage.removeItem('havensGarden.birthday.v2.tombstone');
      } catch (e) {}
    }, saveInject);
  } else {
    await page.addInitScript(() => {
      try {
        Object.keys(localStorage).filter((k) => k.startsWith('havensGarden')).forEach((k) => localStorage.removeItem(k));
        // Fresh-save play: skip name ask so Home/journey is reachable like a returning 5yo
        localStorage.setItem('havensGarden.birthday.v2', JSON.stringify({
          v: 9, schemaVersion: 9, step: 'ready', nurseryMode: 'ready', ghSize: 0,
          beds: [], outdoorBeds: [], bouquet: [], album: [], plantReserve: [],
          gardenBaskets: [0, 0, 0, 0, 0], taughtPlant: 0, taughtHow: 0, cycles: 0,
          extras: { flowerPoints: 0, playerName: 'Pip', howtoSeen: { menu: 1 },
            bugs: {}, owned: {}, worlds: { runs: {}, wins: {} }, journeyDone: {},
            cbnDone: [], cbnFill: {} }
        }));
      } catch (e) {}
    });
  }
  const t0 = Date.now();
  await page.goto(BASE + 'index.html?batch=f', { waitUntil: 'domcontentloaded', timeout: 120000 });
  await waitReady(page);
  const loadMs = Date.now() - t0;
  const ver = await page.evaluate(() => window.HavensGarden.VER);
  report.ver = ver;
  note('ready ' + ver + ' loadMs=' + loadMs + ' ' + w + 'x' + h);
  const client = await ctx.newCDPSession(page);
  return { ctx, page, client, loadMs, ver };
}

// --- F4 migration from a v0.1.91-shaped save ---
const save91 = {
  v: 9,
  schemaVersion: 9,
  ver: 'v0.1.91-water-tip',
  step: 'ready',
  nurseryMode: 'ready',
  ghSize: 0,
  beds: [null, null, null, null, null, null, null, null],
  outdoorBeds: [],
  bouquet: ['daisy', 'tulip', 'sunflower'],
  album: ['daisy'],
  plantReserve: [],
  gardenBaskets: [0, 0, 0, 0, 0],
  taughtPlant: 1,
  taughtHow: 1,
  cycles: 2,
  flowerPoints: 42,
  points: 42,
  extras: {
    flowerPoints: 42,
    bees: 3,
    honey: 2,
    jarsFull: 1,
    jarsEmpty: 7,
    playerName: 'Ada',
    howtoSeen: { menu: 1 },
    cbnDone: ['page-13-one-daisy'],
    cbnFill: {},
    bugs: { ladybug: 1, grasshopper: 0, butterfly: 1 },
    owned: { greenhouse: 0, shovel: 0, sparkle: 0 },
    worlds: { runs: { meadow: 1 }, wins: { meadow: 1 } },
    journeyDone: { run: 1 },
    ghBlooms: 2,
    netWins: 0,
    hiveWins: 0,
    seeds: 4
  }
};

{
  const { ctx, page, client } = await openPage(820, 1180, save91);
  const mig = await page.evaluate(() => {
    const g = window.HavensGarden;
    const s = g.SAVE || (g.getSave && g.getSave());
    const ex = s && s.extras;
    return {
      ver: g.VER,
      schemaVersion: s && s.schemaVersion,
      flowerPoints: ex && (ex.flowerPoints | 0),
      bouquet: (s && s.bouquet && s.bouquet.length) || 0,
      cbnDone: (ex && ex.cbnDone && ex.cbnDone.length) || 0,
      worldsRuns: ex && ex.worlds && ex.worlds.runs && (ex.worlds.runs.meadow | 0),
      lockedOut: !!(g.state === 'BOOT' || !ex),
      state: g.state || (g.getState && g.getState())
    };
  });
  report.migrate = mig;
  note('migrate ' + JSON.stringify(mig));
  if ((mig.flowerPoints | 0) < 42 || (mig.bouquet | 0) < 3 || mig.lockedOut) {
    throw new Error('migration lost progress: ' + JSON.stringify(mig));
  }
  await shot(page, 'batch-f-migrate-home.png');
  await ctx.close();
}

// --- F2/F3 fresh tablet journey Home → Flowers start ---
{
  const sizes = [
    [390, 844, 'phone-portrait'],
    [844, 390, 'phone-landscape'],
    [820, 1180, 'tablet-portrait'],
    [1180, 820, 'tablet-landscape']
  ];
  for (const [w, h, label] of sizes) {
    const { ctx, page, client, loadMs } = await openPage(w, h, null);
    if (loadMs > 10000) note('WARN load >10s on ' + label + ': ' + loadMs);
    // Skip title → home
    for (let i = 0; i < 6; i++) {
      const st = await page.evaluate(() => {
        const g = window.HavensGarden;
        return { state: g.state || (g.getState && g.getState && g.getState()), W: g.W, H: g.H };
      });
      if (String(st.state).includes('MENU') || st.state === 'MENU') break;
      await cdpTouch(client, Math.round(w / 2), Math.round(h * 0.72));
      await page.waitForTimeout(400);
      await dismiss(page, client);
    }
    await dismiss(page, client);
    await page.waitForTimeout(600);
    await shot(page, 'batch-f-home-' + label + '.png');

    // Tap Flowers (Next) if present
    const flower = await page.evaluate(() => {
      const g = window.HavensGarden;
      const places = (g.getMenuPlaces && g.getMenuPlaces()) || [];
      const next = places.find((p) => p.next) || places.find((p) => p.id === 'run') || places[0];
      return next || null;
    });
    if (flower) {
      await cdpTouch(client, flower.x + flower.w / 2, flower.y + flower.h / 2);
      await page.waitForTimeout(500);
      await dismiss(page, client);
      await page.waitForTimeout(800);
      // Play a bit of flower run
      for (let i = 0; i < 12; i++) {
        await cdpTouch(client, Math.round(w * 0.55), Math.round(h * 0.7), 'swipe', Math.round(w * 0.75), Math.round(h * 0.55));
        await page.waitForTimeout(200);
      }
      await page.waitForTimeout(400);
      if (label === 'tablet-portrait' || label === 'tablet-landscape') {
        await shot(page, 'batch-f-play-' + label + '.png');
      }
    }
    // Probe other modes quickly for 404s (open via API if available)
    await page.evaluate(() => {
      const g = window.HavensGarden;
      if (!g) return;
      try {
        if (g.EX) {
          const ex = g.EX();
          if (window.HGUnlocks) HGUnlocks.openAll(ex);
          if (!ex.journeyDone) ex.journeyDone = {};
          ['run', 'greenhouse', 'butterflies', 'hive', 'color', 'market', 'night'].forEach((id) => { ex.journeyDone[id] = 1; });
          ex.flowerPoints = Math.max(ex.flowerPoints | 0, 300);
        }
      } catch (e) {}
    });
    const modes = ['greenhouse', 'butterflies', 'hive', 'color', 'market', 'night', 'bugbook'];
    for (const m of modes) {
      try {
        await page.evaluate((id) => {
          const g = window.HavensGarden;
          if (g.choosePlace) g.choosePlace(id);
          else if (g['enter' + id[0].toUpperCase() + id.slice(1)]) g['enter' + id[0].toUpperCase() + id.slice(1)]();
          else if (id === 'bugbook' && g.enterBugBook) g.enterBugBook();
          else if (id === 'greenhouse' && g.goPlantHome) g.goPlantHome();
          else if (id === 'color' && g.enterCbn) g.enterCbn();
          else if (id === 'hive' && g.enterHive) g.enterHive();
          else if (id === 'market' && g.enterMarket) g.enterMarket();
          else if (id === 'night' && g.enterFireflies) g.enterFireflies();
          else if (id === 'butterflies' && g.startButterflyChase) g.startButterflyChase();
        }, m);
        await page.waitForTimeout(700);
        await dismiss(page, client);
        await page.waitForTimeout(300);
      } catch (e) {
        note('mode open fail ' + m + ' ' + e.message);
      }
    }
    await ctx.close();
  }
}

report.failed404 = [...failed404].filter((u) => !u.includes('favicon'));
report.errors = pageErrors.slice(0, 40);
fs.writeFileSync(path.join(OUT, 'batch-f-gate-report.json'), JSON.stringify(report, null, 2));
note('404 count ' + report.failed404.length);
note('page errors ' + report.errors.length);
note('external fonts ' + report.fonts.length);
console.log(JSON.stringify({ ver: report.ver, failed404: report.failed404.length, errors: report.errors.length, fonts: report.fonts.length, migrate: report.migrate, screens: report.screens }, null, 2));

await browser.close();
server.close();
if (report.failed404.length || report.errors.length || report.fonts.length) process.exitCode = 2;
