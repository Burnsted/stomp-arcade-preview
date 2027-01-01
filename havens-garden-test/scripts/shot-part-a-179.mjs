#!/usr/bin/env node
/** Part A 179: fresh Flower Run first + banner/top-bar shots (phone + tablet). */
import { chromium } from '@playwright/test';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = '/opt/cursor/artifacts';
const STAMP = fs.readFileSync(path.join(ROOT, 'STAMP'), 'utf8').trim();
const PORT = 8919;
fs.mkdirSync(OUT, { recursive: true });

const FRESH = {
  v: 9, schemaVersion: 9, step: 'ready', nurseryMode: 'ready',
  beds: [], outdoorBeds: [], bouquet: [], album: [], plantReserve: [],
  gardenBaskets: [0, 0, 0, 0, 0], taughtPlant: 1, taughtHow: 1, cycles: 0,
  extras: {
    flowerPoints: 0, seeds: 0, playerName: 'Ted', packKinds: {}, packs: {},
    howtoSeen: { menu: 1 }, bugs: {}, owned: {},
    worlds: { runs: {}, wins: {}, best: {} },
    journeyDone: {}, cbnDone: [], cbnFill: {}, ghBlooms: 0, ghExpandStage: 0
  }
};

const PROGRESS = {
  v: 9, schemaVersion: 9, step: 'ready', nurseryMode: 'ready',
  beds: [
    { mix: ['daisy'], watered: 0, grown: 0 },
    { mix: ['tulip'], watered: 1, grown: 1 },
    null, null
  ],
  outdoorBeds: [], bouquet: ['daisy', 'tulip'], album: ['daisy'], plantReserve: [],
  gardenBaskets: [0, 0, 0, 0, 0], taughtPlant: 1, taughtHow: 1, cycles: 4,
  extras: {
    flowerPoints: 120, seeds: 8, playerName: 'Ted',
    packKinds: { daisy: 1, tulip: 1 }, packs: { daisy: 4, tulip: 3 },
    howtoSeen: { menu: 1, run: 1, greenhouse: 1, butterflies: 1, hive: 1, market: 1, night: 1, color: 1 },
    bugs: { bee: 1, butterfly: 1 }, owned: {},
    worlds: { runs: { meadow: 3 }, wins: { meadow: 2 }, best: { meadow: 20 } },
    journeyDone: { run: 1, greenhouse: 1 }, cbnDone: [], cbnFill: {},
    ghBlooms: 4, ghExpandStage: 1, ghStarterSeeded: 1
  }
};

const server = http.createServer((req, res) => {
  let u = decodeURIComponent((req.url || '/').split('?')[0]);
  if (u === '/') u = '/index.html';
  const fp = path.join(ROOT, u.replace(/^\//, ''));
  if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
    res.writeHead(404); res.end(''); return;
  }
  const ext = path.extname(fp);
  const ct = ext === '.js' ? 'text/javascript' : ext === '.html' ? 'text/html'
    : /\.svg$/.test(ext) ? 'image/svg+xml' : /\.webp$/.test(ext) ? 'image/webp'
      : /\.png$/.test(ext) ? 'image/png' : 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': ct, 'Cache-Control': 'no-store' });
  fs.createReadStream(fp).pipe(res);
});
await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
const browser = await chromium.launch({ headless: true });
const report = { stamp: STAMP, ok: false, checks: {} };

async function boot(page, save) {
  await page.addInitScript((raw) => {
    localStorage.clear();
    localStorage.setItem('havensGarden.birthday.v2', JSON.stringify(raw));
    try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e) {}
    Object.defineProperty(navigator, 'serviceWorker', { get: () => undefined });
  }, save);
  await page.goto(`http://127.0.0.1:${PORT}/index.html?nosplash=1&t=${Date.now()}`, {
    waitUntil: 'domcontentloaded', timeout: 120000
  });
  await page.waitForFunction(
    (v) => window.HavensGarden && HavensGarden.VER === v && window.Assets && Assets.ready,
    STAMP, { timeout: 180000 }
  );
  await page.evaluate(() => { try { HGCoach.dismiss && HGCoach.dismiss(); } catch (e) {} });
}

async function shot(page, name) {
  const p = path.join(OUT, name);
  await page.screenshot({ path: p });
  return p;
}

// --- Fresh phone: first screen should be Flower Run (or Home→Run), GH locked ---
{
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2
  });
  await boot(page, FRESH);
  // Fresh path: go home then Flower Run (Ted: start with picking flowers)
  await page.evaluate(() => {
    try {
      if (HavensGarden.getState() === 'TITLE') {
        const hits = HavensGarden.getHits && HavensGarden.getHits();
        if (hits && hits.titlePlay) {
          /* tap handled below */
        }
      }
      HavensGarden.goTitleHome();
      HavensGarden.startRunner(false, { skipIntro: 1 });
    } catch (e) {}
  });
  await page.waitForTimeout(700);
  for (let i = 0; i < 20; i++) await page.evaluate(() => new Promise((r) => requestAnimationFrame(r)));
  const st = await page.evaluate(() => HavensGarden.getState());
  report.checks.freshState = st;
  await shot(page, 'ted-179-fresh-first.png');

  // Home lock: GH locked, Run open
  await page.evaluate(() => { try { HavensGarden.goTitleHome(); } catch (e) {} });
  await page.waitForTimeout(500);
  for (let i = 0; i < 10; i++) await page.evaluate(() => new Promise((r) => requestAnimationFrame(r)));
  const locks = await page.evaluate(() => {
    const places = HavensGarden.getMenuPlaces() || [];
    const hit = HavensGarden.getHits() || {};
    return {
      state: HavensGarden.getState(),
      places: places.map((p) => ({ id: p.id, locked: !!p.locked, next: !!p.next })),
      hasBack: !!hit.navBack,
      hasHome: !!hit.navHome,
      hasPause: !!hit.pause,
      hasMenu: !!hit.navPlaces
    };
  });
  report.checks.freshHome = locks;
  await shot(page, 'ted-179-fresh-home-locked-gh.png');

  // Try open GH — should bounce to home
  await page.evaluate(() => {
    try { HavensGarden.enterGreenhouse('look'); } catch (e) {}
    try { HavensGarden.choosePlace('greenhouse'); } catch (e) {}
  });
  await page.waitForTimeout(400);
  report.checks.ghBlocked = await page.evaluate(() => HavensGarden.getState());
  await page.close();
}

// --- Progressed phone: top bar in a game (banner A, Home+menu, no back) ---
{
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2
  });
  await boot(page, PROGRESS);
  await page.evaluate(() => {
    try { HavensGarden.goTitleHome(); } catch (e) {}
    try { HavensGarden.startRunner(false, { skipIntro: 1 }); } catch (e) {}
  });
  await page.waitForTimeout(700);
  for (let i = 0; i < 20; i++) await page.evaluate(() => new Promise((r) => requestAnimationFrame(r)));
  const bar = await page.evaluate(() => {
    const hit = HavensGarden.getHits() || {};
    return {
      state: HavensGarden.getState(),
      hasBack: !!hit.navBack,
      hasHome: !!hit.navHome,
      hasPause: !!hit.pause,
      hasMenu: !!hit.navPlaces
    };
  });
  report.checks.gameBarPhone = bar;
  await shot(page, 'ted-179-topbar-in-game.png');

  // Greenhouse after unlock: no idle butterflies, seed arrow
  await page.evaluate(() => {
    try { HavensGarden.goTitleHome(); } catch (e) {}
    try { HavensGarden.enterGreenhouse('look'); } catch (e) {}
  });
  await page.waitForTimeout(800);
  await page.evaluate(() => {
    try { HGCoach.closeGoal && HGCoach.closeGoal(); HGCoach.closeHowto && HGCoach.closeHowto(); } catch (e) {}
  });
  await page.waitForTimeout(400);
  for (let i = 0; i < 15; i++) await page.evaluate(() => new Promise((r) => requestAnimationFrame(r)));
  report.checks.gh = await page.evaluate(() => {
    const hit = HavensGarden.getHits() || {};
    return {
      state: HavensGarden.getState(),
      idleButterflies: HavensGarden.getIdleButterflies ? HavensGarden.getIdleButterflies() : -1,
      guide: hit.ghGuideArrow && hit.ghGuideArrow.target ? hit.ghGuideArrow.target.kind : null,
      hasBack: !!hit.navBack,
      hasHome: !!hit.navHome,
      hasPause: !!hit.pause
    };
  });
  await shot(page, 'ted-179-gh-arrows.png');
  await page.close();
}

// Tablet fresh + progressed top bar
{
  const page = await browser.newPage({
    viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: false, deviceScaleFactor: 2
  });
  await boot(page, FRESH);
  await page.evaluate(() => {
    try { HavensGarden.goTitleHome(); } catch (e) {}
    try { HavensGarden.choosePlace('run'); } catch (e) {}
  });
  await page.waitForTimeout(500);
  await shot(page, 'ted-179-fresh-first-tablet.png');
  await page.close();
}
{
  const page = await browser.newPage({
    viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: false, deviceScaleFactor: 2
  });
  await boot(page, PROGRESS);
  await page.evaluate(() => {
    try { HavensGarden.choosePlace('run'); } catch (e) {}
    try { HavensGarden.startRunner && HavensGarden.startRunner(false, { skipIntro: 1 }); } catch (e) {}
  });
  await page.waitForTimeout(600);
  report.checks.gameBarTablet = await page.evaluate(() => {
    const hit = HavensGarden.getHits() || {};
    return { state: HavensGarden.getState(), hasBack: !!hit.navBack, hasHome: !!hit.navHome, hasPause: !!hit.pause, hasMenu: !!hit.navPlaces };
  });
  await shot(page, 'ted-179-topbar-in-game-tablet.png');
  await page.close();
}

report.ok = !report.checks.freshHome?.hasBack
  && report.checks.gameBarPhone && !report.checks.gameBarPhone.hasBack
  && report.checks.gameBarPhone.hasHome
  && report.checks.ghBlocked !== 'GREENHOUSE';
fs.writeFileSync(path.join(OUT, 'ted-179-part-a-report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
await browser.close();
server.close();
process.exit(report.ok ? 0 : 1);
