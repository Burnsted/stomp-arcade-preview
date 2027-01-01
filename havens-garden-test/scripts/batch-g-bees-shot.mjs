#!/usr/bin/env node
/** Batch G / Ted redline: real-touch Bees play + Haven scale shots (phone portrait). */
import { chromium } from '@playwright/test';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = '/opt/cursor/artifacts';
const PORT = 8822;
const STAMP = fs.readFileSync(path.join(ROOT, 'STAMP'), 'utf8').trim();
fs.mkdirSync(OUT, { recursive: true });

function contentType(p) {
  if (p.endsWith('.html')) return 'text/html';
  if (p.endsWith('.js')) return 'text/javascript';
  if (p.endsWith('.css')) return 'text/css';
  if (p.endsWith('.json') || p.endsWith('.webmanifest')) return 'application/json';
  if (p.endsWith('.woff2')) return 'font/woff2';
  if (p.endsWith('.webp')) return 'image/webp';
  if (p.endsWith('.png')) return 'image/png';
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

async function cdpTouch(client, x, y) {
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x, y, id: 1, radiusX: 8, radiusY: 8, force: 0.7 }]
  });
  await new Promise((r) => setTimeout(r, 40));
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

async function dismiss(page, client, w, h) {
  for (let i = 0; i < 8; i++) {
    const spots = await page.evaluate(() => {
      const g = window.HavensGarden;
      const out = [];
      if (g && g.hasTrophyCelebration && g.hasTrophyCelebration()) {
        const hits = g.getHits && g.getHits();
        if (hits && hits.trophyYay) out.push(hits.trophyYay);
      }
      if (window.HGCoach && HGCoach.peek) {
        const p = HGCoach.peek();
        if (p.goalGo) out.push(p.goalGo);
        if (p.howto) out.push(p.howto);
      }
      const hits = g && g.getHits && g.getHits();
      if (hits) {
        ['gameCardGo', 'gameCardMain', 'startGo', 'hiveSell', 'hiveAgain']
          .forEach((k) => { if (hits[k]) out.push(hits[k]); });
      }
      return out.filter(Boolean);
    });
    if (!spots.length) break;
    const s = spots[0];
    await cdpTouch(client,
      Math.max(8, Math.min(w - 8, s.x + (s.w || 40) / 2)),
      Math.max(8, Math.min(h - 8, s.y + (s.h || 40) / 2)));
    await page.waitForTimeout(280);
  }
}

const w = 390, h = 844;
const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({
  viewport: { width: w, height: h },
  hasTouch: true,
  isMobile: true,
  deviceScaleFactor: 1
});
const page = await ctx.newPage();
await page.addInitScript((name) => {
  try {
    Object.keys(localStorage).filter((k) => k.startsWith('havensGarden')).forEach((k) => localStorage.removeItem(k));
    localStorage.setItem('havensGarden.birthday.v2', JSON.stringify({
      v: 9, schemaVersion: 9, step: 'ready', nurseryMode: 'ready', ghSize: 0,
      beds: [], outdoorBeds: [], bouquet: [], album: [], plantReserve: [],
      gardenBaskets: [0, 0, 0, 0, 0], taughtPlant: 0, taughtHow: 0, cycles: 0,
      extras: {
        flowerPoints: 400, playerName: name, howtoSeen: { menu: 1, hive: 1 },
        bugs: {}, owned: {}, worlds: { runs: {}, wins: {} }, journeyDone: { run: 1, greenhouse: 1, butterflies: 1, hive: 1 },
        cbnDone: [], cbnFill: {}
      }
    }));
    try { Object.defineProperty(navigator, 'serviceWorker', { get: () => undefined }); } catch (e) {}
  } catch (e2) {}
}, 'Pip');

await page.goto(`http://127.0.0.1:${PORT}/index.html?batch=g-bees&t=${Date.now()}`, {
  waitUntil: 'domcontentloaded', timeout: 120000
});
await page.waitForFunction(
  (ver) => window.HavensGarden && HavensGarden.VER === ver && window.Assets && Assets.ready,
  STAMP,
  { timeout: 180000 }
);
await page.waitForFunction(() => {
  const b = document.getElementById('boot');
  return !b || b.classList.contains('hidden') || getComputedStyle(b).display === 'none';
}, null, { timeout: 90000 });

const client = await ctx.newCDPSession(page);
for (let i = 0; i < 6; i++) {
  const st = await page.evaluate(() => (HavensGarden.getState && HavensGarden.getState()) || HavensGarden.state);
  if (String(st).includes('MENU')) break;
  await cdpTouch(client, w / 2, h * 0.72);
  await page.waitForTimeout(350);
}
await dismiss(page, client, w, h);

await page.evaluate(() => {
  const ex = HavensGarden.getExtras();
  ex.flowerPoints = Math.max(ex.flowerPoints | 0, 400);
  if (window.HGUnlocks) HGUnlocks.openAll(ex);
  ex.howtoSeen = Object.assign({}, ex.howtoSeen, {
    menu: 1, hive: 1, run: 1, greenhouse: 1, butterflies: 1, color: 1, market: 1, night: 1
  });
  if (window.HGCoach && HGCoach.reset) HGCoach.reset();
  // Open bees without start card
  if (HavensGarden.enterHive) HavensGarden.enterHive({ card: 0 });
  else if (HavensGarden.activateHomePlace) HavensGarden.activateHomePlace('hive');
  else if (HavensGarden.choosePlace) HavensGarden.choosePlace('hive');
  // Clear any queued unlock / trophy so the scene is visible
  if (HavensGarden.dismissTrophyCelebration) {
    for (let i = 0; i < 6; i++) HavensGarden.dismissTrophyCelebration();
  }
});
await page.waitForTimeout(500);
await dismiss(page, client, w, h);
// Tap Go! if start card still up
for (let i = 0; i < 4; i++) {
  const go = await page.evaluate(() => {
    const hits = HavensGarden.getHits && HavensGarden.getHits();
    return (hits && (hits.gameCardGo || hits.startGo || hits.gameCardMain)) || null;
  });
  if (!go) break;
  await cdpTouch(client, go.x + go.w / 2, go.y + go.h / 2);
  await page.waitForTimeout(350);
}
await page.waitForTimeout(400);

// Wait until a pollen bee + dashed arrow are up (no finger hint)
for (let i = 0; i < 40; i++) {
  const ready = await page.evaluate(() => {
    const peek = window.HGHive && HGHive.peek && HGHive.peek();
    if (!peek) return null;
    const bee = (peek.bees || []).find((b) => b.pollen && b.mode !== 'home' && b.mode !== 'in');
    return { bee, arrow: peek.arrow, help: HGHive.helpSpot && HGHive.helpSpot() };
  });
  if (ready && ready.bee && ready.arrow && !ready.help) break;
  await page.waitForTimeout(120);
}

const shotPath = path.join(OUT, 'batch-g-bees-play-phone-portrait.png');
await page.screenshot({ path: shotPath });

// Real taps on bees after the scale shot
for (let i = 0; i < 12; i++) {
  const bee = await page.evaluate(() => {
    const peek = window.HGHive && HGHive.peek && HGHive.peek();
    if (!peek || !peek.bees) return null;
    const ready = peek.bees.find((b) => b.pollen && b.mode !== 'home' && b.mode !== 'in')
      || peek.bees.find((b) => b.mode !== 'home' && b.mode !== 'in');
    return ready ? { x: ready.x, y: ready.y } : null;
  });
  if (bee) await cdpTouch(client, bee.x, bee.y);
  await page.waitForTimeout(200);
}

const info = await page.evaluate(() => {
  const peek = HGHive.peek();
  return {
    ver: HavensGarden.VER,
    state: HavensGarden.getState ? HavensGarden.getState() : HavensGarden.state,
    helpSpot: HGHive.helpSpot && HGHive.helpSpot(),
    arrow: peek && peek.arrow,
    bees: (peek && peek.bees) || [],
    jars: peek && peek.jars,
    havenH: (HavensGarden.sceneHavenH && HavensGarden.sceneHavenH()) || null
  };
});

const marketPath = path.join(OUT, 'batch-g-market-haven-phone-portrait.png');
await page.evaluate(() => {
  if (HavensGarden.dismissTrophyCelebration) {
    for (let i = 0; i < 8; i++) HavensGarden.dismissTrophyCelebration();
  }
  if (HavensGarden.enterMarket) HavensGarden.enterMarket();
});
await page.waitForTimeout(500);
await dismiss(page, client, w, h);
await page.waitForTimeout(200);
await dismiss(page, client, w, h);
await page.screenshot({ path: marketPath });

console.log(JSON.stringify({ stamp: STAMP, info, shots: [shotPath, marketPath] }, null, 2));
await browser.close();
server.close();
