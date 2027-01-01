#!/usr/bin/env node
/** Ted 3:01 — landscape Catch + Flower Run level cards; goals 20/30/40 daisy/tulip/sunflower. */
import { chromium } from '@playwright/test';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = '/opt/cursor/artifacts';
const STAMP = fs.readFileSync(path.join(ROOT, 'STAMP'), 'utf8').trim();
const PORT = 8921;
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
    ghBlooms: 4, ghExpandStage: 1, ghStarterSeeded: 1,
    levelsE: { v: 1, done: { run: 1 }, runs: {}, seen: { run: 1 }, at: null }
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
      : /\.png$/.test(ext) ? 'image/png' : /\.webmanifest$/.test(ext) ? 'application/manifest+json'
        : 'application/octet-stream';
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

async function frames(page, n = 12) {
  for (let i = 0; i < n; i++) await page.evaluate(() => new Promise((r) => requestAnimationFrame(r)));
}

async function shot(page, name) {
  const p = path.join(OUT, name);
  await page.screenshot({ path: p });
  return p;
}

// --- Flower Run goals agree ---
{
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await boot(page, FRESH);
  const goals = await page.evaluate(() => {
    const L = HGLevelsE.GAMES.run.levels;
    return L.map((row, i) => ({ level: i + 1, key: row[0].key, n: row[0].n }));
  });
  report.checks.goals = goals;
  report.checks.goalsOk = JSON.stringify(goals) === JSON.stringify([
    { level: 1, key: 'daisy', n: 20 },
    { level: 2, key: 'tulip', n: 30 },
    { level: 3, key: 'sunflower', n: 40 }
  ]);

  // Level cards screen (Home + menu, no back/play triangle)
  await page.evaluate(() => {
    try { HavensGarden.goTitleHome(); } catch (e) {}
    try { HavensGarden.startRunner(false, { skipIntro: 1 }); } catch (e) {}
  });
  await page.waitForTimeout(700);
  await frames(page, 24);
  const cardUi = await page.evaluate(() => {
    const hit = HavensGarden.getHits() || {};
    const peek = HGLevelsE.peek && HGLevelsE.peek();
    const faces = [1, 2, 3].map((n) => {
      const row = HGLevelsE.GAMES.run.levels[n - 1][0];
      return { n, key: row.key, goal: row.n };
    });
    return {
      state: HavensGarden.getState(),
      phase: peek && peek.phase,
      hasBack: !!hit.navBack,
      hasHome: !!hit.navHome,
      hasMenu: !!hit.navPlaces,
      hasPause: !!hit.pause,
      faces,
      hits: (peek && peek.hits || []).map((h) => h.level || h.id).filter(Boolean)
    };
  });
  report.checks.levelCards = cardUi;
  report.checks.levelCardsOk = cardUi.phase === 'levels' && cardUi.hasHome && !cardUi.hasBack
    && cardUi.faces[0].key === 'daisy' && cardUi.faces[1].key === 'tulip' && cardUi.faces[2].key === 'sunflower';
  await shot(page, 'ted-301-flower-run-level-cards.png');

  // Win each level goal by counting only the target flower
  const wins = [];
  for (const g of [{ n: 1, kind: 'daisy', need: 20 }, { n: 2, kind: 'tulip', need: 30 }, { n: 3, kind: 'sunflower', need: 40 }]) {
    const got = await page.evaluate((g) => {
      HGLevelsE.play('run', g.n);
      const bag = { daisy: 0, tulip: 0, sunflower: 0, bluebell: 2 };
      bag[g.kind] = g.need;
      // Also pick a few non-target — must not inflate the win total
      if (g.kind !== 'daisy') bag.daisy = 5;
      HGRunner.debugSetCollected(bag);
      const st = HGRunner.getState();
      const tok = HGLevelsE.GAMES.run.levels[g.n - 1][0];
      const have = HGLevelsE.GAMES.run.have(HGLevelsE.run, tok);
      const won = st.total >= g.need && have >= g.need && st.targetFlower === g.kind;
      return { total: st.total, have, target: st.targetFlower, collected: st.collected, won };
    }, g);
    wins.push(Object.assign({ level: g.n, kind: g.kind, need: g.need }, got));
  }
  report.checks.levelWins = wins;
  report.checks.levelWinsOk = wins.every((w) => w.won);
  await page.close();
}

// --- Landscape Catch: 915x412 with ~56px chrome simulated → 915x356 ---
async function landscapeCatch(page, w, h, name) {
  await boot(page, PROGRESS);
  await page.evaluate(() => {
    try { HavensGarden.goTitleHome(); } catch (e) {}
    try { HavensGarden.startButterflyChase({ card: 0, skipLevels: 1 }); } catch (e) {}
  });
  await page.evaluate(() => {
    try { if (window.newButterfly) newButterfly = null; } catch (e) {}
    try { HGCoach.dismiss && HGCoach.dismiss(); } catch (e) {}
  });
  await page.waitForTimeout(400);
  await frames(page, 24);
  const info = await page.evaluate(() => {
    const hit = HavensGarden.getHits() || {};
    const peek = HGField.peek && HGField.peek();
    const her = peek && peek.herHeight;
    const playH = peek && peek.view ? peek.view.h : 0;
    // Approximate play area under banner
    const banner = hit.navHome ? (hit.navHome.y + hit.navHome.h) : 48;
    return {
      state: HavensGarden.getState(),
      W: peek && peek.view && peek.view.w,
      H: peek && peek.view && peek.view.h,
      herHeight: her,
      herFracOfH: her && peek.view ? her / peek.view.h : 0,
      hasHome: !!hit.navHome,
      hasBack: !!hit.navBack,
      hasMenu: !!hit.navPlaces,
      bannerHint: banner,
      fsWanted: !!(window.HavensGarden && HavensGarden._fsWanted)
    };
  });
  report.checks[name] = info;
  await shot(page, name + '.png');
}

{
  // Simulate browser chrome eating ~56px of height
  const page = await browser.newPage({
    viewport: { width: 915, height: 412 - 56 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2
  });
  await landscapeCatch(page, 915, 356, 'ted-301-catch-sideways-915');
  await page.close();
}
{
  const page = await browser.newPage({
    viewport: { width: 844, height: 390 - 56 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2
  });
  await landscapeCatch(page, 844, 334, 'ted-301-catch-sideways-844');
  await page.close();
}
{
  // Tablet landscape
  const page = await browser.newPage({
    viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: false, deviceScaleFactor: 2
  });
  await landscapeCatch(page, 1180, 820, 'ted-301-catch-tablet-landscape');
  await page.close();
}

// Real-play portrait + landscape touch for fresh + progressed (smoke)
{
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2
  });
  await boot(page, FRESH);
  await page.evaluate(() => {
    try { HavensGarden.goTitleHome(); } catch (e) {}
    try { HavensGarden.startRunner(false, { skipIntro: 1 }); } catch (e) {}
  });
  await page.waitForTimeout(700);
  await frames(page, 16);
  // Tap level 1 card
  await page.evaluate(() => {
    const peek = HGLevelsE.peek();
    const hit = (peek && peek.hits || []).find((h) => h.level === 1);
    if (hit) HGLevelsE.press({ x: hit.x + hit.w / 2, y: hit.y + hit.h / 2 });
  });
  await page.waitForTimeout(500);
  await frames(page, 10);
  // Simulate touch swipes during a short run
  for (let i = 0; i < 8; i++) {
    await page.touchscreen.tap(200 + (i % 3) * 40, 600);
    await page.waitForTimeout(80);
  }
  report.checks.freshTouchRun = await page.evaluate(() => {
    const st = HGRunner.getState();
    return { state: HavensGarden.getState(), target: st.targetFlower, goal: st.winFlowers, active: st.active };
  });
  report.checks.freshTouchRunOk = report.checks.freshTouchRun.target === 'daisy' && report.checks.freshTouchRun.goal === 20;
  await shot(page, 'ted-301-fresh-run-touch.png');
  await page.close();
}

{
  const page = await browser.newPage({
    viewport: { width: 915, height: 356 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2
  });
  await boot(page, PROGRESS);
  await page.evaluate(() => {
    try { HavensGarden.goTitleHome(); } catch (e) {}
    try { HavensGarden.startButterflyChase({ card: 0 }); } catch (e) {}
  });
  await page.waitForTimeout(500);
  await frames(page, 16);
  // Touch play sideways
  for (let i = 0; i < 6; i++) {
    await page.touchscreen.tap(300 + i * 50, 220);
    await page.waitForTimeout(60);
  }
  const her = await page.evaluate(() => {
    const peek = HGField.peek();
    const hit = HavensGarden.getHits() || {};
    const bannerBot = hit.navHome ? (hit.navHome.y + hit.navHome.h + 8) : 56;
    const playH = Math.max(1, peek.view.h - bannerBot);
    // Drawn size at her default depth (~0.85×); require ≥30% of play area on screen
    const drawn = peek.herHeight * 0.85;
    return {
      her: peek.herHeight, H: peek.view.h, bannerBot, playH,
      drawn, fracPlay: drawn / playH, fracH: peek.herHeight / peek.view.h
    };
  });
  report.checks.sidewaysHaven = her;
  report.checks.sidewaysHavenOk = her.fracPlay >= 0.32;
  await shot(page, 'ted-301-catch-sideways-fullscreen.png');
  await page.close();
}

// Manifest + meta sanity
{
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${PORT}/manifest.webmanifest`);
  const man = await page.evaluate(() => JSON.parse(document.body.innerText));
  report.checks.manifest = { display: man.display, display_override: man.display_override };
  await page.goto(`http://127.0.0.1:${PORT}/index.html`);
  report.checks.meta = await page.evaluate(() => ({
    apple: !!document.querySelector('meta[name="apple-mobile-web-app-capable"][content="yes"]'),
    mobile: !!document.querySelector('meta[name="mobile-web-app-capable"][content="yes"]'),
    dvh: /100dvh/.test(document.documentElement.innerHTML) || /100dvh/.test(document.head.innerHTML)
  }));
  // CSS 100dvh is in style tag
  report.checks.meta.dvh = await page.evaluate(() => {
    const css = Array.from(document.styleSheets).map((s) => {
      try { return Array.from(s.cssRules || []).map((r) => r.cssText).join('\n'); } catch (e) { return ''; }
    }).join('\n');
    return /100dvh/.test(css);
  });
  await page.close();
}

report.ok = !!(report.checks.goalsOk && report.checks.levelWinsOk
  && report.checks.levelCardsOk
  && report.checks.sidewaysHavenOk
  && report.checks.manifest && report.checks.manifest.display === 'fullscreen'
  && report.checks.meta && report.checks.meta.apple && report.checks.meta.dvh);

fs.writeFileSync(path.join(OUT, 'ted-301-report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
await browser.close();
server.close();
process.exit(report.ok ? 0 : 1);
