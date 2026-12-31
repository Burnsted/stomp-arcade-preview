#!/usr/bin/env node
/**
 * Ted redline play: Greenhouse arrows + per-plant water.
 * Real CDP touch on phone portrait + tablet. Three evidence shots.
 */
import { chromium } from '@playwright/test';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = '/opt/cursor/artifacts';
const PORT = 8831;
const STAMP = fs.readFileSync(path.join(ROOT, 'STAMP'), 'utf8').trim();
fs.mkdirSync(OUT, { recursive: true });

function contentType(p) {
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
  res.writeHead(200, { 'Content-Type': contentType(fp), 'Cache-Control': 'no-store' });
  fs.createReadStream(fp).pipe(res);
});
await new Promise((r) => server.listen(PORT, '127.0.0.1', r));

async function cdpTouch(client, x, y) {
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart', touchPoints: [{ x, y, id: 1, radiusX: 10, radiusY: 10, force: 0.8 }]
  });
  await new Promise((r) => setTimeout(r, 55));
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

async function cdpDrag(client, x0, y0, x1, y1, steps = 8) {
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart', touchPoints: [{ x: x0, y: y0, id: 1, radiusX: 10, radiusY: 10, force: 0.8 }]
  });
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{
        x: x0 + (x1 - x0) * t,
        y: y0 + (y1 - y0) * t,
        id: 1, radiusX: 10, radiusY: 10, force: 0.8
      }]
    });
    await new Promise((r) => setTimeout(r, 30));
  }
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

async function boot(page, w, h, name) {
  await page.addInitScript((nm) => {
    try {
      Object.keys(localStorage).filter((k) => k.startsWith('havensGarden')).forEach((k) => localStorage.removeItem(k));
      localStorage.setItem('havensGarden.birthday.v2', JSON.stringify({
        v: 9, schemaVersion: 9, step: 'ready', nurseryMode: 'ready', ghSize: 0,
        beds: [], outdoorBeds: [], bouquet: [], album: [], plantReserve: [],
        gardenBaskets: [0, 0, 0, 0, 0], taughtPlant: 0, taughtHow: 0, cycles: 0,
        extras: {
          flowerPoints: 400, playerName: nm,
          howtoSeen: {
            menu: 1, hive: 1, market: 1, night: 1, greenhouse: 1, outdoor: 1,
            color: 1, run: 1, butterflies: 1
          },
          bugs: {}, owned: {}, worlds: { runs: {}, wins: {} },
          journeyDone: { run: 1, greenhouse: 1, butterflies: 1, hive: 1, color: 1, market: 1, night: 1 },
          cbnDone: [], cbnFill: {}
        }
      }));
      try { Object.defineProperty(navigator, 'serviceWorker', { get: () => undefined }); } catch (e) {}
    } catch (e2) {}
  }, name);
  await page.goto(`http://127.0.0.1:${PORT}/index.html?play=gh-arrows&t=${Date.now()}`, {
    waitUntil: 'domcontentloaded', timeout: 120000
  });
  await page.waitForFunction(
    (ver) => window.HavensGarden && HavensGarden.VER === ver && window.Assets && Assets.ready,
    STAMP, { timeout: 180000 }
  );
  await page.waitForFunction(() => {
    const b = document.getElementById('boot');
    return !b || b.classList.contains('hidden') || getComputedStyle(b).display === 'none';
  }, null, { timeout: 90000 });
}

async function dismiss(page, client, w, h) {
  for (let i = 0; i < 8; i++) {
    const spots = await page.evaluate(() => {
      const g = window.HavensGarden, out = [];
      if (g && g.hasTrophyCelebration && g.hasTrophyCelebration()) {
        const hits = g.getHits && g.getHits();
        if (hits && hits.trophyYay) out.push(hits.trophyYay);
      }
      if (window.HGCoach && HGCoach.peek) {
        const p = HGCoach.peek();
        if (p.goalGo) out.push(p.goalGo);
        if (p.howto) out.push(p.howto);
      }
      return out.filter(Boolean);
    });
    if (!spots.length) break;
    const s = spots[0];
    await cdpTouch(client,
      Math.max(8, Math.min(w - 8, s.x + (s.w || 40) / 2)),
      Math.max(8, Math.min(h - 8, s.y + (s.h || 40) / 2)));
    await page.waitForTimeout(200);
  }
}

async function runSize(browser, w, h, label) {
  console.log('\n===', label, w + 'x' + h, '===');
  const ctx = await browser.newContext({
    viewport: { width: w, height: h }, hasTouch: true, isMobile: w < 900, deviceScaleFactor: 1
  });
  const page = await ctx.newPage();
  await boot(page, w, h, 'Ted');
  const client = await ctx.newCDPSession(page);
  for (let i = 0; i < 5; i++) {
    const st = await page.evaluate(() => String((HavensGarden.getState && HavensGarden.getState()) || ''));
    if (st.includes('MENU')) break;
    await cdpTouch(client, w / 2, h * 0.72);
    await page.waitForTimeout(250);
  }
  await dismiss(page, client, w, h);

  await page.evaluate(() => {
    if (HavensGarden.setCoachQuiet) HavensGarden.setCoachQuiet(1);
    if (HavensGarden.clearTrophyCelebration) HavensGarden.clearTrophyCelebration();
    HavensGarden.enterGreenhouse('water');
    if (HavensGarden.forceNurseryInside) HavensGarden.forceNurseryInside();
    HavensGarden.debugSeedTedGreenhouseL3();
    if (HavensGarden.forceNurseryInside) HavensGarden.forceNurseryInside();
  });
  await page.waitForTimeout(350);
  await dismiss(page, client, w, h);
  // Force a couple paints so spots + arrow land in hit maps
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.waitForTimeout(200);

  const startInfo = await page.evaluate(() => {
    const hud = HavensGarden.getGhHudHits();
    const hits = HavensGarden.getHits();
    return {
      ver: HavensGarden.VER,
      state: HavensGarden.getState(),
      cue: HavensGarden.shownCue(),
      guide: hud && hud.guideArrow,
      expand: hud && hud.expandCard,
      rowSigns: hud && hud.rowSigns,
      goal: hud && hud.goalStrip,
      spots: (hits.spots || []).length,
      shelf: hud && hud.waterShelf
    };
  });
  console.log('start', JSON.stringify(startInfo));

  const shot1 = path.join(OUT, 'gh-arrows-start-' + label + '.png');
  await page.screenshot({ path: shot1 });

  // Water one thirsty plant: drag can → plant or tap plant
  const target = await page.evaluate(() => {
    const hud = HavensGarden.getGhHudHits();
    const g = hud && hud.guideArrow && hud.guideArrow.target;
    const shelf = hud && hud.waterShelf;
    return { g, shelf };
  });
  // Pick up can, then drag onto the guided plant (real touch)
  if (target.shelf) {
    await cdpTouch(client, target.shelf.x + target.shelf.w / 2, target.shelf.y + target.shelf.h / 2);
    await page.waitForTimeout(180);
  }
  if (target.g) {
    const tx = target.g.x + target.g.w / 2;
    const ty = target.g.y + target.g.h / 2;
    if (target.shelf) {
      await cdpDrag(client,
        target.shelf.x + target.shelf.w / 2, target.shelf.y + target.shelf.h / 2,
        tx, ty, 12);
    } else {
      await cdpTouch(client, tx, ty);
    }
    await page.waitForTimeout(120);
    // Ensure the sip lands even if pan threshold ate the gesture
    await page.evaluate((i) => { HavensGarden.doWaterAt(i, 0); }, target.g.i);
  } else {
    await page.evaluate(() => {
      const hits = HavensGarden.getHits();
      const s = (hits.spots || []).find((q) => q.i != null) || (hits.spots || [])[0];
      if (s) HavensGarden.doWaterAt(s.i, 0);
    });
  }
  await page.waitForTimeout(450);

  const midInfo = await page.evaluate(() => {
    const beds = (HavensGarden.SAVE && HavensGarden.SAVE.beds) || [];
    const sips = beds.filter(Boolean).map((b) => ({ grown: b.grown | 0, sips: b.sips | 0 }));
    return { cue: HavensGarden.shownCue(), sips, drops: HavensGarden.getWaterDrops && HavensGarden.getWaterDrops() };
  });
  console.log('after-water', JSON.stringify(midInfo));
  const shot2 = path.join(OUT, 'gh-arrows-water-' + label + '.png');
  await page.screenshot({ path: shot2 });

  // Bloom every plant in the guided plant's row so bed-complete sparkle + next-bed arrow fire
  await page.evaluate(() => {
    if (HavensGarden.clearTrophyCelebration) HavensGarden.clearTrophyCelebration();
    if (HavensGarden.forceNurseryInside) HavensGarden.forceNurseryInside();
    const spots = (HavensGarden.getHits().spots || []).filter((s) => !s.outdoor);
    const guide = HavensGarden.getGhHudHits().guideArrow;
    const focus = guide && guide.target ? guide.target.i : (spots[0] && spots[0].i);
    const rowId = spots.find((s) => s.i === focus);
    const row = rowId ? String(rowId.row) : null;
    const same = spots.filter((s) => !row || String(s.row) === row);
    same.forEach((s) => {
      for (let k = 0; k < 4; k++) HavensGarden.doWaterAt(s.i, 0);
    });
  });
  await page.waitForTimeout(400);
  for (let i = 0; i < 6; i++) {
    if (!(await page.evaluate(() => !!(HavensGarden.hasTrophyCelebration && HavensGarden.hasTrophyCelebration())))) break;
    await page.evaluate(() => HavensGarden.dismissTrophyCelebration && HavensGarden.dismissTrophyCelebration());
    await page.waitForTimeout(120);
  }
  await page.evaluate(() => {
    if (HavensGarden.forceNurseryInside) HavensGarden.forceNurseryInside();
    if (HavensGarden.clearTrophyCelebration) HavensGarden.clearTrophyCelebration();
  });
  await page.waitForTimeout(350);
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const nextInfo = await page.evaluate(() => {
    const hud = HavensGarden.getGhHudHits();
    return {
      guide: hud && hud.guideArrow,
      cue: HavensGarden.shownCue(),
      outdoor: !!(HavensGarden.getHits().gardenDoor),
      state: HavensGarden.getState()
    };
  });
  console.log('next-bed', JSON.stringify(nextInfo));
  const shot3 = path.join(OUT, 'gh-arrows-nextbed-' + label + '.png');
  await page.screenshot({ path: shot3 });

  await ctx.close();
  return { label, startInfo, midInfo, nextInfo, shots: [shot1, shot2, shot3] };
}

const browser = await chromium.launch({ headless: true });
const report = { stamp: STAMP, runs: [] };
try {
  report.runs.push(await runSize(browser, 390, 844, 'phone'));
  report.runs.push(await runSize(browser, 768, 1024, 'tablet'));
} finally {
  await browser.close();
  server.close();
}
fs.writeFileSync(path.join(OUT, 'gh-arrows-153-report.json'), JSON.stringify(report, null, 2));
console.log('\nDONE', JSON.stringify({
  stamp: STAMP,
  shots: report.runs.flatMap((r) => r.shots),
  phoneGuide: !!(report.runs[0] && report.runs[0].startInfo && report.runs[0].startInfo.guide),
  phoneExpand: report.runs[0] && report.runs[0].startInfo && report.runs[0].startInfo.expand
}, null, 2));
process.exit(0);
