#!/usr/bin/env node
/** Ted 203 — sideways-phone Home fold: upright phone, landscape phone, tablet. */
import { chromium } from '@playwright/test';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ART = '/opt/cursor/artifacts';
const STAMP = fs.readFileSync(path.join(ROOT, 'STAMP'), 'utf8').trim();
fs.mkdirSync(ART, { recursive: true });

const SAVE = {
  v: 9, schemaVersion: 9, step: 'ready', nurseryMode: 'ready',
  beds: [null, null, null, null], outdoorBeds: [], bouquet: [], album: [], plantReserve: [],
  gardenBaskets: [0, 0, 0, 0, 0], taughtPlant: 1, taughtHow: 1, cycles: 4,
  extras: {
    flowerPoints: 18, seeds: 6, playerName: 'Ted', jarsFull: 1,
    packKinds: ['daisy', 'tulip'], packs: { daisy: 4, tulip: 4 },
    howtoSeen: { menu: 1, greenhouse: 1, run: 1, color: 1 },
    bugs: { butterfly: 1 }, owned: {}, worlds: { runs: { meadow: 1 }, wins: {} },
    journeyDone: { run: 1, greenhouse: 1 }, cbnDone: [], cbnFill: {},
    levelsE: { v: 1, done: { greenhouse: 1 }, runs: {}, seen: { greenhouse: 1 }, at: null }
  }
};

const mime = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2', '.svg': 'image/svg+xml'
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
const report = { stamp: STAMP, ok: false, checks: {}, shots: [], errors: [] };

const frames = async (page, n = 20) => {
  for (let i = 0; i < n; i++) await page.evaluate(() => { try { tick(1 / 30); } catch (e) {} });
};

async function open(w, h) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: w < 500, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => report.errors.push(String(e.message || e)));
  await page.addInitScript((raw) => {
    localStorage.clear();
    localStorage.setItem('havensGarden.birthday.v2', JSON.stringify(raw));
    try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e) {}
    Object.defineProperty(navigator, 'serviceWorker', { get: () => undefined });
  }, SAVE);
  await page.goto(`http://127.0.0.1:${port}/index.html?nosplash=1&t=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForFunction((v) => window.HavensGarden && HavensGarden.VER === v && Assets.ready, STAMP, { timeout: 180000 });
  await frames(page, 30);
  await page.evaluate(() => {
    try { HGCoach && HGCoach.dismiss && HGCoach.dismiss(); } catch (e) {}
    try { HavensGarden.goTitleHome(); } catch (e) {}
  });
  await frames(page, 24);
  return { ctx, page };
}

function overlapPairs(rects) {
  const bad = [];
  for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
    const a = rects[i], b = rects[j];
    const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
    const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    if (ox > 8 && oy > 8) bad.push([a.id, b.id, Math.round(ox), Math.round(oy)]);
  }
  return bad;
}

async function probe(page, label) {
  return page.evaluate((label) => {
    const places = (hit.menuPlaces || []).map((r) => ({ id: r.id, x: r.x, y: r.y, w: r.w, h: r.h, next: r.next | 0 }));
    const W = window.W, H = window.H;
    const landscape = W > H * 1.05;
    const hero = places.find((p) => p.next);
    const more = hit.homeMore;
    const off = places.filter((p) => p.x < -4 || p.y < -4 || p.x + p.w > W + 4 || p.y + p.h > H + 4);
    return {
      label, W, H, landscape, state: HavensGarden.getState(), ver: HavensGarden.VER,
      places: places.length, hero, more, offscreen: off.map((p) => p.id),
      placeIds: places.map((p) => p.id),
      rects: places
    };
  }, label);
}

try {
  report.checks.stamp = STAMP === 'v0.1.203-howto';

  for (const [name, w, h] of [
    ['phone-portrait', 390, 844],
    ['phone-landscape', 844, 390],
    ['tablet', 1180, 820]
  ]) {
    const { ctx, page } = await open(w, h);
    let p = await probe(page, name + '-page1');
    const overlaps = overlapPairs(p.rects);
    report.checks[name + '_page1'] = {
      places: p.places, landscape: p.landscape, hero: !!p.hero,
      offscreen: p.offscreen, overlaps, ok: p.places >= 6 && !p.offscreen.length && overlaps.length === 0
    };
    const dest = path.join(ART, `ted-203-home-${name}.png`);
    await page.locator('#c').screenshot({ path: dest });
    report.shots.push(dest);

    // Page 2
    await page.evaluate(() => {
      try {
        if (hit.homeMore) {
          const m = hit.homeMore;
          const cv = document.getElementById('c');
          const r = cv.getBoundingClientRect();
          const sx = r.width / W, sy = r.height / H;
          cv.dispatchEvent(new PointerEvent('pointerdown', {
            bubbles: true, cancelable: true, pointerId: 9, pointerType: 'touch',
            clientX: r.left + (m.x + m.w / 2) * sx, clientY: r.top + (m.y + m.h / 2) * sy, buttons: 1
          }));
          cv.dispatchEvent(new PointerEvent('pointerup', {
            bubbles: true, cancelable: true, pointerId: 9, pointerType: 'touch',
            clientX: r.left + (m.x + m.w / 2) * sx, clientY: r.top + (m.y + m.h / 2) * sy, buttons: 0
          }));
        }
      } catch (e) {}
    });
    await frames(page, 20);
    p = await probe(page, name + '-page2');
    const overlaps2 = overlapPairs(p.rects);
    report.checks[name + '_page2'] = {
      places: p.places, offscreen: p.offscreen, overlaps: overlaps2,
      ok: p.places >= 4 && !p.offscreen.length && overlaps2.length === 0
    };
    const dest2 = path.join(ART, `ted-203-home-${name}-more.png`);
    await page.locator('#c').screenshot({ path: dest2 });
    report.shots.push(dest2);
    await ctx.close();
  }

  report.ok = report.checks.stamp && Object.keys(report.checks)
    .filter((k) => k.endsWith('_page1') || k.endsWith('_page2'))
    .every((k) => report.checks[k].ok)
    && report.errors.length === 0;
  fs.writeFileSync(path.join(ART, 'ted-203-home-side-report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ ok: report.ok, checks: report.checks, errors: report.errors, shots: report.shots }, null, 2));
} finally {
  await browser.close();
  server.close();
}
process.exit(report.ok ? 0 : 1);
