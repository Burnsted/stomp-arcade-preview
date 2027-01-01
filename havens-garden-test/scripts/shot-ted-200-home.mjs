#!/usr/bin/env node
/**
 * Ted 200 — Home layout B2-2: Play next hero, gold-ring games, More/Back pages.
 * Phone 390×844 + tablet, fresh + progressed saves.
 */
import { chromium } from '@playwright/test';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ART = '/opt/cursor/artifacts';
const STAMP = fs.readFileSync(path.join(ROOT, 'STAMP'), 'utf8').trim();
fs.mkdirSync(ART, { recursive: true });

const FRESH = {
  v: 9, schemaVersion: 9, step: 'ready', nurseryMode: 'ready',
  beds: [null, null, null, null], outdoorBeds: [], bouquet: [], album: [], plantReserve: [],
  gardenBaskets: [0, 0, 0, 0, 0], taughtPlant: 0, taughtHow: 0, cycles: 0,
  extras: {
    flowerPoints: 0, seeds: 0, playerName: 'Ada', jarsFull: 0,
    howtoSeen: { menu: 1 },
    bugs: {}, owned: {}, worlds: { runs: {}, wins: {} },
    journeyDone: {}, cbnDone: [], cbnFill: {},
    levelsE: { v: 1, done: {}, runs: {}, seen: { menu: 1 }, at: null },
    stats: { sales: 0, flowersSold: 0 }
  }
};

const PROGRESS = {
  v: 9, schemaVersion: 9, step: 'ready', nurseryMode: 'ready',
  beds: [null, null, null, null], outdoorBeds: [], bouquet: [], album: [], plantReserve: [],
  gardenBaskets: [0, 0, 0, 0, 0], taughtPlant: 1, taughtHow: 1, cycles: 4,
  extras: {
    flowerPoints: 80, seeds: 4, playerName: 'Ted', jarsFull: 3,
    packKinds: ['daisy'], packs: { daisy: 3 },
    howtoSeen: { menu: 1, run: 1, greenhouse: 1, market: 1, shop: 1 },
    bugs: { ladybug: 1 }, owned: {},
    opened: { butterflies: 1, color: 1, night: 1 },
    worlds: { runs: { meadow: 2 }, wins: { meadow: 1 }, best: {} },
    journeyDone: { run: 1, greenhouse: 1, butterflies: 1, hive: 1 },
    cbnDone: [], cbnFill: {},
    levelsE: { v: 1, done: { run: 1, greenhouse: 1 }, runs: {}, seen: { run: 1, greenhouse: 1, market: 1 }, at: null },
    ghStarterSeeded: 1, marketBouquets: [], stats: { sales: 0, flowersSold: 0 }
  }
};

const mime = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.webp': 'image/webp', '.png': 'image/png', '.webm': 'video/webm', '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml'
};

const server = http.createServer((req, res) => {
  let u = decodeURIComponent((req.url || '/').split('?')[0]);
  if (u === '/') u = '/index.html';
  const fp = path.join(ROOT, u.replace(/^\//, ''));
  if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
    res.writeHead(404); res.end(''); return;
  }
  res.writeHead(200, { 'Content-Type': mime[path.extname(fp)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(fp).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const browser = await chromium.launch({ headless: true });
const report = { stamp: STAMP, ok: false, checks: {}, views: [], taps: [], errors: [], shots: [] };

const frames = async (page, n = 20) => {
  for (let i = 0; i < n; i++) {
    await page.evaluate(() => { try { if (typeof tick === 'function') tick(1 / 30); } catch (e) {} });
  }
};

async function openPage(save, w, h) {
  const ctx = await browser.newContext({
    viewport: { width: w, height: h },
    hasTouch: true,
    isMobile: w < 500,
    deviceScaleFactor: 2
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => report.errors.push(String(e.message || e)));
  await page.addInitScript(({ raw }) => {
    localStorage.clear();
    localStorage.setItem('havensGarden.birthday.v2', JSON.stringify(raw));
    try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e) {}
    Object.defineProperty(navigator, 'serviceWorker', { get: () => undefined });
  }, { raw: save });
  await page.goto(`http://127.0.0.1:${port}/index.html?nosplash=1&t=${Date.now()}`, {
    waitUntil: 'domcontentloaded', timeout: 120000
  });
  await page.waitForFunction(
    (v) => window.HavensGarden && HavensGarden.VER === v && window.Assets && Assets.ready,
    STAMP, { timeout: 180000 }
  );
  await frames(page, 24);
  await page.evaluate(() => {
    try { if (window.HGCoach && HGCoach.dismiss) HGCoach.dismiss(); } catch (e) {}
    try { HavensGarden.goTitleHome(); } catch (e) {}
  });
  await frames(page, 30);
  return { ctx, page };
}

async function tapRect(page, rect) {
  if (!rect || !(rect.w > 0)) return false;
  await page.touchscreen.tap(rect.x + rect.w / 2, rect.y + rect.h / 2);
  await frames(page, 16);
  return true;
}

async function goHome(page) {
  for (let i = 0; i < 8; i++) {
    const st = await page.evaluate(() => HavensGarden.getState());
    if (st === 'MENU') break;
    const nav = await page.evaluate(() => HavensGarden.getNavHits && HavensGarden.getNavHits());
    if (nav && nav.home) await tapRect(page, nav.home);
    else {
      await page.evaluate(() => { try { HavensGarden.goTitleHome(); } catch (e) {} });
      await frames(page, 12);
    }
  }
  await page.evaluate(() => { try { HavensGarden.goTitleHome(); } catch (e) {} });
  await frames(page, 16);
}

async function homeSnap(page) {
  return page.evaluate(() => {
    const places = (HavensGarden.getMenuPlaces && HavensGarden.getMenuPlaces()) || [];
    const chrome = HavensGarden.getHomeChrome ? HavensGarden.getHomeChrome() : {};
    const banner = HavensGarden.bannerProbe && HavensGarden.bannerProbe();
    return {
      state: HavensGarden.getState(),
      ver: HavensGarden.VER,
      page: HavensGarden.getHomePage ? HavensGarden.getHomePage() : 1,
      ids: places.map((p) => p.id),
      places,
      chrome,
      bannerBottom: banner && banner.paint && banner.paint.bottom,
      worlds: chrome.worlds,
      share: chrome.share
    };
  });
}

function overlap(a, b) {
  if (!a || !b) return false;
  return !(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y);
}

async function shot(page, name) {
  const fp = path.join(ART, name);
  await page.screenshot({ path: fp, type: 'png' });
  report.shots.push(fp);
  return fp;
}

async function runView(label, save, w, h, shotP1, shotP2) {
  const { ctx, page } = await openPage(save, w, h);
  const view = { label, w, h, checks: {} };
  let snap = await homeSnap(page);
  view.p1 = { page: snap.page, ids: snap.ids, worlds: snap.worlds, share: snap.share };
  view.checks.stamp = snap.ver === STAMP;
  view.checks.page1 = snap.page === 1;
  view.checks.heroPlay = !!(snap.chrome && snap.chrome.play);
  view.checks.hasMore = !!(snap.chrome && snap.chrome.more);
  view.checks.worldsTap = !!(snap.worlds && snap.worlds.w >= 44 && snap.worlds.h >= 44);
  view.checks.shareTap = !!(snap.share && snap.share.w >= 44 && snap.share.h >= 44);
  view.checks.worldsShareNoOverlap = !overlap(snap.worlds, snap.share);
  view.checks.page1HasGreenhouse = snap.ids.includes('greenhouse') || snap.ids.includes('run');
  view.checks.page1NoSettings = !snap.ids.includes('settings');
  view.checks.page1NoColor = !snap.ids.includes('color') || snap.ids[0] === 'color';
  if (shotP1) await shot(page, shotP1);
  else await shot(page, `ted-200-${label}-home-p1.png`);

  await tapRect(page, snap.chrome.more);
  snap = await homeSnap(page);
  view.checks.moreOpensP2 = snap.page === 2;
  view.p2 = { page: snap.page, ids: snap.ids };
  view.checks.page2Ids = ['color', 'badges', 'bugbook', 'settings'].every((id) => snap.ids.includes(id));
  view.checks.hasBack = !!(snap.chrome && snap.chrome.back);
  if (shotP2) await shot(page, shotP2);
  else await shot(page, `ted-200-${label}-home-p2.png`);

  await tapRect(page, snap.chrome.back);
  snap = await homeSnap(page);
  view.checks.backToP1 = snap.page === 1;

  const unlocked = [];
  const tryIds = ['run', 'greenhouse', 'butterflies', 'hive', 'market', 'night', 'gate', 'color', 'badges', 'bugbook', 'settings'];
  for (const id of tryIds) {
    await goHome(page);
    snap = await homeSnap(page);
    if (id === 'color' || id === 'badges' || id === 'bugbook' || id === 'settings') {
      if (snap.page !== 2) await tapRect(page, snap.chrome.more);
      snap = await homeSnap(page);
    } else if (snap.page !== 1) {
      await tapRect(page, snap.chrome.back);
      snap = await homeSnap(page);
    }
    const place = (snap.places || []).find((p) => p.id === id);
    if (!place) {
      report.taps.push({ label, id, result: 'missing' });
      continue;
    }
    if (place.locked) {
      report.taps.push({ label, id, result: 'locked-skip' });
      continue;
    }
    await tapRect(page, place);
    const after = await page.evaluate(() => HavensGarden.getState());
    const leftHome = after !== 'MENU';
    report.taps.push({ label, id, result: leftHome ? 'entered:' + after : 'stayed-menu' });
    if (!leftHome) report.errors.push(label + ' unlocked ' + id + ' stayed on MENU');
    if (leftHome) unlocked.push(id);
    await goHome(page);
  }
  view.checks.enteredUnlocked = unlocked.length > 0;
  view.entered = unlocked;
  report.views.push(view);
  await ctx.close();
  return view;
}

try {
  await runView('phone-fresh', FRESH, 390, 844, 'ted-200-phone-home-p1.png', 'ted-200-phone-home-p2.png');
  await runView('phone-progress', PROGRESS, 390, 844);
  await runView('tablet-fresh', FRESH, 820, 1180, 'ted-200-tablet-home-p1.png', 'ted-200-tablet-home-p2.png');
  await runView('tablet-progress', PROGRESS, 820, 1180);

  const phone = report.views.find((v) => v.label === 'phone-fresh');
  report.checks.stamp = STAMP === 'v0.1.200-howto';
  report.checks.phoneP1 = !!(phone && phone.checks.page1 && phone.checks.hasMore && phone.checks.heroPlay);
  report.checks.phoneP2 = !!(phone && phone.checks.moreOpensP2 && phone.checks.page2Ids && phone.checks.backToP1);
  report.checks.bannerTaps = report.views.every((v) => v.checks.worldsTap && v.checks.shareTap && v.checks.worldsShareNoOverlap);
  report.checks.noPageErrors = report.errors.length === 0;
  report.checks.requiredShots = [
    'ted-200-phone-home-p1.png',
    'ted-200-phone-home-p2.png',
    'ted-200-tablet-home-p1.png'
  ].every((n) => fs.existsSync(path.join(ART, n)));
  report.ok = Object.values(report.checks).every(Boolean);
} catch (e) {
  report.errors.push(String(e && e.stack || e));
  report.ok = false;
}

fs.writeFileSync(path.join(ART, 'ted-200-home-report.json'), JSON.stringify(report, null, 2));
await browser.close();
server.close();
console.log(JSON.stringify({ ok: report.ok, checks: report.checks, errors: report.errors, shots: report.shots, taps: report.taps }, null, 2));
process.exit(report.ok ? 0 : 1);
