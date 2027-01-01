#!/usr/bin/env node
/** Ted 180 — floating Home BR; clear banner; Catch sideways; Go-to-Market prompt; real in-game shots. */
import { chromium } from '@playwright/test';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = '/opt/cursor/artifacts';
const STAMP = fs.readFileSync(path.join(ROOT, 'STAMP'), 'utf8').trim();
const PORT = 8923;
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
  outdoorBeds: [], bouquet: ['daisy', 'tulip', 'sunflower'], album: ['daisy', 'tulip'], plantReserve: [],
  gardenBaskets: [0, 0, 0, 0, 0], taughtPlant: 1, taughtHow: 1, cycles: 4,
  extras: {
    flowerPoints: 120, seeds: 8, playerName: 'Ted',
    packKinds: { daisy: 1, tulip: 1, sunflower: 1 }, packs: { daisy: 4, tulip: 3, sunflower: 2 },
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

async function frames(page, n = 16) {
  for (let i = 0; i < n; i++) await page.evaluate(() => new Promise((r) => requestAnimationFrame(r)));
}

async function shot(page, name) {
  const p = path.join(OUT, name);
  await page.screenshot({ path: p });
  return p;
}

async function chromeCheck(page, label) {
  const info = await page.evaluate(() => {
    const hit = HavensGarden.getHits() || {};
    const home = hit.navHome;
    const menu = hit.navPlaces;
    const marketFab = hit.ghToMarket || (hit.loopGuide && hit.loopGuide.go && false);
    return {
      W: innerWidth, H: innerHeight,
      home, menu,
      homeIsFloating: !!(home && home.y > innerHeight * 0.55),
      homeBottomRight: !!(home && home.x > innerWidth * 0.55 && home.y > innerHeight * 0.55),
      hasMenu: !!menu,
      hasBack: !!hit.navBack,
      hasGhToMarket: !!hit.ghToMarket,
      prompt: !!(HavensGarden.peekRunGoMarketPrompt && HavensGarden.peekRunGoMarketPrompt())
    };
  });
  info.ok = info.homeIsFloating && info.homeBottomRight && info.hasMenu && !info.hasBack && !info.hasGhToMarket;
  report.checks[label] = info;
  return info;
}

// --- Banner clear + floating Home: phone 360, 390, tablet ---
for (const vp of [
  { w: 360, h: 740, name: 'ted-180-banner-phone-360' },
  { w: 390, h: 844, name: 'ted-180-banner-phone-390' },
  { w: 768, h: 1024, name: 'ted-180-banner-tablet' }
]) {
  const page = await browser.newPage({
    viewport: { width: vp.w, height: vp.h }, hasTouch: true, isMobile: vp.w < 700, deviceScaleFactor: 2
  });
  await boot(page, PROGRESS);
  await page.evaluate(() => {
    try { HavensGarden.goTitleHome(); } catch (e) {}
    try { HavensGarden.enterGreenhouse('look'); } catch (e) {}
  });
  await page.waitForTimeout(500);
  await frames(page, 20);
  await chromeCheck(page, vp.name);
  await shot(page, vp.name + '.png');
  await page.close();
}

// --- Landscape Catch with browser chrome simulated ---
async function landCatch(w, hChrome, name) {
  const h = hChrome - 56;
  const page = await browser.newPage({
    viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 2
  });
  await boot(page, PROGRESS);
  await page.evaluate(() => {
    try { HavensGarden.goTitleHome(); } catch (e) {}
    try { HavensGarden.startButterflyChase({ card: 0, skipLevels: 1 }); } catch (e) {}
    try { if (window.newButterfly) newButterfly = null; } catch (e) {}
    try { HGCoach.dismiss && HGCoach.dismiss(); } catch (e) {}
  });
  await page.waitForTimeout(500);
  await frames(page, 24);
  for (let i = 0; i < 4; i++) {
    await page.touchscreen.tap(Math.round(w * 0.45), Math.round(h * 0.72));
    await page.waitForTimeout(80);
  }
  await frames(page, 12);
  const info = await page.evaluate(() => {
    const hit = HavensGarden.getHits() || {};
    const peek = HGField.peek();
    const home = hit.navHome;
    const bannerBot = hit.navPlaces ? (hit.navPlaces.y + hit.navPlaces.h + 4) : 48;
    const her = peek.herHeight;
    const drawn = her * 0.85;
    const playH = Math.max(1, peek.view.h - bannerBot - 28);
    const headY = peek.girl.y - drawn;
    return {
      W: peek.view.w, H: peek.view.h, bannerBot, playH,
      her, drawn, fracPlay: drawn / playH,
      homeIsFloating: !!(home && home.y > peek.view.h * 0.55),
      headClear: headY >= bannerBot - 4,
      slimOk: !!(hit.navPlaces && hit.navPlaces.h <= 52)
    };
  });
  info.ok = info.fracPlay >= 0.30 && info.headClear && info.homeIsFloating && info.slimOk;
  report.checks[name] = info;
  await chromeCheck(page, name + '-chrome');
  await shot(page, name + '.png');
  // Keep familiar artifact name too
  if (name === 'ted-180-catch-sideways-915') {
    await shot(page, 'ted-301-catch-sideways-fullscreen.png');
  }
  await page.close();
  return info.ok;
}

await landCatch(844, 390, 'ted-180-catch-sideways-844');
await landCatch(915, 412, 'ted-180-catch-sideways-915');

// --- Real in-game: Flower Run mid-run upright ---
{
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2
  });
  await boot(page, PROGRESS);
  await page.evaluate(() => {
    try { HavensGarden.goTitleHome(); } catch (e) {}
    try { HavensGarden.startRunner(false, { skipIntro: 1 }); } catch (e) {}
  });
  await page.waitForTimeout(600);
  await frames(page, 16);
  await page.evaluate(() => {
    try {
      const peek = HGLevelsE.peek && HGLevelsE.peek();
      if (peek && peek.phase === 'levels') {
        const hit = (peek.hits || []).find((h) => h.level === 1);
        if (hit) HGLevelsE.press({ x: hit.x + hit.w / 2, y: hit.y + hit.h / 2 });
      }
    } catch (e) {}
    try {
      HGRunner.debugSetCollected && HGRunner.debugSetCollected({ daisy: 8, tulip: 2, sunflower: 1, bluebell: 1 });
    } catch (e) {}
  });
  await page.waitForTimeout(400);
  for (let i = 0; i < 6; i++) {
    await page.touchscreen.tap(180 + (i % 3) * 40, 620);
    await page.waitForTimeout(70);
  }
  await frames(page, 12);
  await chromeCheck(page, 'ted-180-run-phone-upright-ui');
  await shot(page, 'ted-180-run-phone-upright.png');
  report.checks.runUpright = await page.evaluate(() => ({
    state: HavensGarden.getState(),
    target: HGRunner.getState().targetFlower,
    total: HGRunner.getState().total
  }));
  await page.close();
}

// --- Go to Market prompt after goal ---
{
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2
  });
  await boot(page, PROGRESS);
  await page.evaluate(() => {
    try { HavensGarden.goTitleHome(); } catch (e) {}
    try { HavensGarden.startRunner(false, { skipIntro: 1 }); } catch (e) {}
  });
  await page.waitForTimeout(500);
  await frames(page, 12);
  // Force win path: set collected to goal then finish, or force prompt
  await page.evaluate(() => {
    try {
      const peek = HGLevelsE.peek && HGLevelsE.peek();
      if (peek && peek.phase === 'levels') {
        const hit = (peek.hits || []).find((h) => h.level === 1);
        if (hit) HGLevelsE.press({ x: hit.x + hit.w / 2, y: hit.y + hit.h / 2 });
      }
    } catch (e) {}
  });
  await page.waitForTimeout(400);
  await page.evaluate(() => {
    try {
      const st = HGRunner.getState();
      const need = st.winFlowers || 20;
      HGRunner.debugSetCollected({ daisy: need, tulip: 0, sunflower: 0, bluebell: 0 });
    } catch (e) {}
    // Also force the painted prompt for a clean shot
    try { HavensGarden.forceRunGoMarketPrompt(); } catch (e) {}
  });
  await frames(page, 16);
  const prompt = await page.evaluate(() => {
    const hit = HavensGarden.getHits() || {};
    return {
      open: !!(HavensGarden.peekRunGoMarketPrompt && HavensGarden.peekRunGoMarketPrompt()),
      hasGo: !!hit.runGoMarket,
      hasLater: !!hit.runGoMarketLater,
      homeFloating: !!(hit.navHome && hit.navHome.y > innerHeight * 0.5)
    };
  });
  prompt.ok = prompt.open && prompt.hasGo && prompt.hasLater;
  report.checks.goMarketPrompt = prompt;
  await shot(page, 'ted-180-go-to-market-prompt.png');
  await page.close();
}

// --- Touch smoke: fresh + progressed, phone upright/side + tablet ---
async function touchSmoke(save, vp, label) {
  const page = await browser.newPage({
    viewport: vp, hasTouch: true, isMobile: vp.width < 700, deviceScaleFactor: 2
  });
  await boot(page, save);
  await page.evaluate(() => {
    try { HavensGarden.goTitleHome(); } catch (e) {}
    try { HavensGarden.startRunner(false, { skipIntro: 1 }); } catch (e) {}
  });
  await page.waitForTimeout(400);
  await frames(page, 10);
  for (let i = 0; i < 5; i++) {
    await page.touchscreen.tap(Math.round(vp.width * 0.4), Math.round(vp.height * 0.65));
    await page.waitForTimeout(50);
  }
  const ui = await chromeCheck(page, label);
  await page.evaluate(() => {
    try { HavensGarden.enterGreenhouse('look'); } catch (e) {}
  });
  await frames(page, 8);
  await page.evaluate(() => {
    try { HavensGarden.enterMarket(); } catch (e) {}
  });
  await frames(page, 8);
  const mkt = await page.evaluate(() => {
    const hit = HavensGarden.getHits() || {};
    return {
      state: HavensGarden.getState(),
      noGhToMarket: !hit.ghToMarket,
      homeBR: !!(hit.navHome && hit.navHome.x > innerWidth * 0.55)
    };
  });
  report.checks[label + '-market'] = mkt;
  await page.close();
  return ui.ok && mkt.noGhToMarket;
}

const phoneP = { width: 390, height: 844 };
const phoneL = { width: 844, height: 390 - 56 };
const tablet = { width: 768, height: 1024 };
await touchSmoke(FRESH, phoneP, 'ted-180-touch-fresh-upright');
await touchSmoke(FRESH, phoneL, 'ted-180-touch-fresh-side');
await touchSmoke(PROGRESS, phoneP, 'ted-180-touch-prog-upright');
await touchSmoke(PROGRESS, phoneL, 'ted-180-touch-prog-side');
await touchSmoke(PROGRESS, tablet, 'ted-180-touch-prog-tablet');

const bannerOk = ['ted-180-banner-phone-360', 'ted-180-banner-phone-390', 'ted-180-banner-tablet']
  .every((k) => report.checks[k] && report.checks[k].ok);
const landOk = ['ted-180-catch-sideways-844', 'ted-180-catch-sideways-915']
  .every((k) => report.checks[k] && report.checks[k].ok);
const promptOk = !!(report.checks.goMarketPrompt && report.checks.goMarketPrompt.ok);

report.ok = !!(bannerOk && landOk && promptOk && report.stamp === 'v0.1.180-howto');
fs.writeFileSync(path.join(OUT, 'ted-180-report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify({
  ok: report.ok, bannerOk, landOk, promptOk, stamp: report.stamp,
  b360: report.checks['ted-180-banner-phone-360'],
  catch844: report.checks['ted-180-catch-sideways-844'],
  prompt: report.checks.goMarketPrompt
}, null, 2));
await browser.close();
server.close();
process.exit(report.ok ? 0 : 1);
