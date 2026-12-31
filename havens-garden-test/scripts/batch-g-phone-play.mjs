#!/usr/bin/env node
/**
 * Batch G: fresh-save real-touch play — phone portrait + landscape.
 * Every World 1 mode, Level 1 to end (where levels exist), celebrations + Bug Book.
 */
import { chromium } from '@playwright/test';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = '/opt/cursor/artifacts';
const PORT = 8820;
const BASE = `http://127.0.0.1:${PORT}/`;
const STAMP = fs.readFileSync(path.join(ROOT, 'STAMP'), 'utf8').trim();
fs.mkdirSync(OUT, { recursive: true });

const report = {
  stamp: STAMP,
  sizes: {},
  issues: [],
  errors: [],
  failed404: [],
  shots: []
};
const note = (m) => { console.log(m); };
const issue = (size, kind, detail) => {
  const row = { size, kind, detail };
  report.issues.push(row);
  console.warn('ISSUE', size, kind, detail);
};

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

async function cdpTouch(client, x, y, type = 'tap', x2 = null, y2 = null) {
  const id = 1;
  if (type === 'tap') {
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x, y, id, radiusX: 8, radiusY: 8, force: 0.7 }]
    });
    await new Promise((r) => setTimeout(r, 45));
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    return;
  }
  const tx = x2 != null ? x2 : x + 120;
  const ty = y2 != null ? y2 : y;
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x, y, id, radiusX: 8, radiusY: 8, force: 0.7 }]
  });
  for (let i = 1; i <= 10; i++) {
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{
        x: x + (tx - x) * (i / 10),
        y: y + (ty - y) * (i / 10),
        id, radiusX: 8, radiusY: 8, force: 0.6
      }]
    });
    await new Promise((r) => setTimeout(r, 14));
  }
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

async function dismiss(page, client, w, h) {
  for (let i = 0; i < 10; i++) {
    const spots = await page.evaluate(() => {
      const g = window.HavensGarden;
      const out = [];
      if (g && g.hasTrophyCelebration && g.hasTrophyCelebration()) {
        const h = g.getHits && g.getHits();
        if (h && h.trophyYay) out.push(h.trophyYay);
        else out.push({ x: (g.W || 200) / 2 - 40, y: (g.H || 400) * 0.62, w: 80, h: 44 });
      }
      if (window.HGCoach && HGCoach.peek) {
        const p = HGCoach.peek();
        if (p.goalGo) out.push(p.goalGo);
        if (p.howto) out.push(p.howto);
      }
      const hits = g && g.getHits && g.getHits();
      if (hits) {
        ['gameCardGo', 'gameCardMain', 'startGo', 'cbnHowtoGot', 'hiveSell', 'hiveAgain',
          'endMain', 'endSecond', 'yay'].forEach((k) => { if (hits[k]) out.push(hits[k]); });
      }
      return out.filter(Boolean);
    });
    if (!spots.length) break;
    const s = spots[0];
    const x = Math.max(8, Math.min(w - 8, (s.x || 0) + (s.w || 40) / 2));
    const y = Math.max(8, Math.min(h - 8, (s.y || 0) + (s.h || 40) / 2));
    await cdpTouch(client, x, y);
    await page.waitForTimeout(280);
  }
}

async function shot(page, name) {
  const p = path.join(OUT, name);
  await page.screenshot({ path: p });
  report.shots.push(p);
  note('shot ' + name);
}

async function auditHits(page, size, mode) {
  const info = await page.evaluate(() => {
    const g = window.HavensGarden;
    const W = g.W | 0, H = g.H | 0;
    const hits = (g.getHits && g.getHits()) || {};
    const rects = [];
    const walk = (obj, prefix) => {
      if (!obj || typeof obj !== 'object') return;
      if (typeof obj.x === 'number' && typeof obj.y === 'number' && obj.w && obj.h) {
        rects.push({ id: prefix, x: obj.x, y: obj.y, w: obj.w, h: obj.h });
        return;
      }
      Object.keys(obj).forEach((k) => {
        const v = obj[k];
        if (Array.isArray(v)) v.forEach((it, i) => walk(it, prefix + '.' + k + '[' + i + ']'));
        else walk(v, prefix ? prefix + '.' + k : k);
      });
    };
    walk(hits, '');
    const clipped = rects.filter((r) => r.x < -2 || r.y < -2 || r.x + r.w > W + 2 || r.y + r.h > H + 2);
    const overlaps = [];
    for (let i = 0; i < rects.length; i++) {
      for (let j = i + 1; j < rects.length; j++) {
        const a = rects[i], b = rects[j];
        // Only flag large chrome overlaps (ignore tiny nested)
        if (a.w < 28 || a.h < 28 || b.w < 28 || b.h < 28) continue;
        const x1 = Math.max(a.x, b.x), y1 = Math.max(a.y, b.y);
        const x2 = Math.min(a.x + a.w, b.x + b.w), y2 = Math.min(a.y + a.h, b.y + b.h);
        const ow = x2 - x1, oh = y2 - y1;
        if (ow > 12 && oh > 12) {
          const area = ow * oh;
          if (area > 400) overlaps.push({ a: a.id, b: b.id, area: Math.round(area) });
        }
      }
    }
    return {
      state: g.getState ? g.getState() : g.state,
      W, H,
      clipped: clipped.slice(0, 12),
      overlaps: overlaps.slice(0, 12),
      toast: g.activeToastText ? g.activeToastText() : '',
      trophy: !!(g.hasTrophyCelebration && g.hasTrophyCelebration())
    };
  });
  info.clipped.forEach((r) => issue(size, 'clipped', mode + ' ' + JSON.stringify(r)));
  // Filter known benign overlaps (nav vs coin, nested cards)
  info.overlaps
    .filter((o) => !/nav|coin|chrome|padT/i.test(o.a + o.b))
    .slice(0, 6)
    .forEach((o) => issue(size, 'overlap', mode + ' ' + o.a + '×' + o.b + ' a=' + o.area));
  return info;
}

async function openMode(page, client, w, h, id) {
  await page.evaluate((place) => {
    const g = window.HavensGarden;
    const ex = g.getExtras();
    ex.flowerPoints = Math.max(ex.flowerPoints | 0, 400);
    if (window.HGUnlocks) HGUnlocks.openAll(ex);
    if (!ex.journeyDone) ex.journeyDone = {};
    ['run', 'greenhouse', 'butterflies', 'hive', 'color', 'market', 'night'].forEach((k) => { ex.journeyDone[k] = 1; });
    if (!ex.howtoSeen) ex.howtoSeen = {};
    Object.keys(ex.howtoSeen).forEach(() => {});
    ['menu', 'run', 'greenhouse', 'outdoor', 'market', 'hive', 'butterflies', 'color', 'night', 'badges']
      .forEach((k) => { ex.howtoSeen[k] = 1; });
    if (window.HGCoach && HGCoach.reset) HGCoach.reset();
    if (g.activateHomePlace) g.activateHomePlace(place);
    else if (g.choosePlace) g.choosePlace(place);
    else if (place === 'bugbook' && g.enterBugBook) g.enterBugBook();
  }, id);
  await page.waitForTimeout(500);
  await dismiss(page, client, w, h);
  await page.waitForTimeout(300);
}

async function finishLevel1(page, client, w, h, mode) {
  // Real-touch play, then nudge completion so Level 1 ends with celebration
  if (mode === 'run') {
    for (let i = 0; i < 40; i++) {
      await cdpTouch(client, w * 0.45, h * 0.72, 'swipe', w * 0.7, h * 0.5);
      await page.waitForTimeout(90);
    }
    await page.evaluate(() => {
      if (window.HGRunner && HGRunner.finish) HGRunner.finish(true);
      if (HavensGarden.applyRunnerResultsToBasket) {
        try { HavensGarden.applyRunnerResultsToBasket(HGRunner.getState().results); } catch (e) {}
      }
      if (HavensGarden.finishRunnerToNursery) {
        try { /* may already be done */ } catch (e2) {}
      }
    });
  } else if (mode === 'greenhouse') {
    for (let i = 0; i < 18; i++) {
      await cdpTouch(client, w * (0.3 + (i % 3) * 0.2), h * (0.45 + (i % 2) * 0.12));
      await page.waitForTimeout(120);
    }
    await page.evaluate(() => {
      const ex = HavensGarden.getExtras();
      ex.ghBlooms = Math.max(ex.ghBlooms | 0, 3);
      if (HavensGarden.claimBadges) HavensGarden.claimBadges({ flowerGrown: 3, grownType: 'daisy' });
    });
  } else if (mode === 'butterflies') {
    for (let i = 0; i < 24; i++) {
      await cdpTouch(client, w * 0.4, h * 0.55, 'swipe', w * 0.65, h * 0.4);
      await page.waitForTimeout(100);
    }
    await page.evaluate(() => {
      const ex = HavensGarden.getExtras();
      ex.netWins = Math.max(ex.netWins | 0, 1);
      ex.discoveredButterflies = Object.assign({}, ex.discoveredButterflies, {
        monarch: 1, morpho: 1, swallowtail: 1, meadow: 1
      });
      if (HavensGarden.finishBugNetRelease) {
        try { HavensGarden.finishBugNetRelease(); } catch (e) {}
      }
      if (HavensGarden.claimBadges) HavensGarden.claimBadges({ butterflyCatch: 1, butterflyKind: 'monarch' });
    });
  } else if (mode === 'hive') {
    for (let i = 0; i < 20; i++) {
      await cdpTouch(client, w * (0.35 + (i % 4) * 0.1), h * (0.4 + (i % 3) * 0.08));
      await page.waitForTimeout(100);
    }
    await page.evaluate(() => {
      const ex = HavensGarden.getExtras();
      ex.hiveWins = Math.max(ex.hiveWins | 0, 1);
      ex.jarsFull = Math.max(ex.jarsFull | 0, 4);
      if (HavensGarden.claimBadges) HavensGarden.claimBadges({ jarFilled: 1, shelfFull: 1 });
    });
  } else if (mode === 'color') {
    await page.evaluate(() => {
      const pages = (window.HGSystems && HGSystems.CBN_PAGES) || [];
      const first = pages[0];
      if (first && HavensGarden.openCbnByStem) HavensGarden.openCbnByStem(first.stem || first.id);
      else if (HavensGarden.openCbnPage) HavensGarden.openCbnPage(0);
    });
    await page.waitForTimeout(400);
    await dismiss(page, client, w, h);
    for (let i = 0; i < 30; i++) {
      await cdpTouch(client, w * (0.3 + (i % 5) * 0.1), h * (0.4 + (i % 4) * 0.1));
      await page.waitForTimeout(60);
    }
    await page.evaluate(() => {
      if (window.HGCbn && HGCbn.debugFillAll) HGCbn.debugFillAll();
      else if (window.HGCbn && HGCbn.tryFill) {
        for (let i = 0; i < 80; i++) HGCbn.tryFill(i);
      }
      const ex = HavensGarden.getExtras();
      const pages = (window.HGSystems && HGSystems.CBN_PAGES) || [];
      if (pages[0] && (ex.cbnDone || []).indexOf(pages[0].id) < 0) {
        ex.cbnDone = (ex.cbnDone || []).concat([pages[0].id]);
      }
      if (HavensGarden.claimBadges) HavensGarden.claimBadges({});
    });
  } else if (mode === 'market') {
    for (let i = 0; i < 12; i++) {
      await cdpTouch(client, w * 0.5, h * 0.78);
      await page.waitForTimeout(150);
    }
    await page.evaluate(() => {
      const ex = HavensGarden.getExtras();
      ex.stats = Object.assign({}, ex.stats, { sales: Math.max(((ex.stats || {}).sales) | 0, 1) });
      if (HavensGarden.claimBadges) HavensGarden.claimBadges({ sale: 1 });
    });
  } else if (mode === 'night') {
    for (let i = 0; i < 28; i++) {
      await cdpTouch(client, w * 0.25, h * 0.65, 'swipe', w * 0.75, h * 0.45);
      await page.waitForTimeout(90);
    }
    await page.evaluate(() => {
      const ex = HavensGarden.getExtras();
      if (!ex.worlds) ex.worlds = { wins: {}, runs: {} };
      if (!ex.worlds.wins) ex.worlds.wins = {};
      ex.worlds.wins.night = Math.max(ex.worlds.wins.night | 0, 1);
      if (HavensGarden.claimBadges) HavensGarden.claimBadges({});
    });
  }
  await page.waitForTimeout(500);
  // Caller shots celebrations / results before dismiss
}

async function runSize(browser, w, h, label) {
  note('\n=== ' + label + ' ' + w + 'x' + h + ' ===');
  const ctx = await browser.newContext({
    viewport: { width: w, height: h },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 1
  });
  const page = await ctx.newPage();
  const failed404 = [];
  page.on('pageerror', (e) => report.errors.push(label + ':' + e.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') report.errors.push(label + ':console:' + msg.text());
  });
  page.on('response', (res) => {
    if (res.status() === 404) failed404.push(res.url());
  });
  await page.addInitScript((name) => {
    try {
      Object.keys(localStorage).filter((k) => k.startsWith('havensGarden')).forEach((k) => localStorage.removeItem(k));
      localStorage.setItem('havensGarden.birthday.v2', JSON.stringify({
        v: 9, schemaVersion: 9, step: 'ready', nurseryMode: 'ready', ghSize: 0,
        beds: [], outdoorBeds: [], bouquet: [], album: [], plantReserve: [],
        gardenBaskets: [0, 0, 0, 0, 0], taughtPlant: 0, taughtHow: 0, cycles: 0,
        extras: {
          flowerPoints: 0, playerName: name, howtoSeen: { menu: 1 },
          bugs: {}, owned: {}, worlds: { runs: {}, wins: {} }, journeyDone: {},
          cbnDone: [], cbnFill: {}
        }
      }));
      try { Object.defineProperty(navigator, 'serviceWorker', { get: () => undefined }); } catch (e) {}
    } catch (e2) {}
  }, 'Pip');

  await page.goto(BASE + 'index.html?batch=g&t=' + Date.now(), {
    waitUntil: 'domcontentloaded', timeout: 120000
  });
  // Visible boot stamp
  const bootStamp = await page.evaluate(() => {
    const el = document.querySelector('#boot small');
    return el ? el.textContent.trim() : null;
  });
  note('boot stamp ' + bootStamp);
  if (bootStamp !== STAMP) issue(label, 'stamp', 'boot small=' + bootStamp + ' want=' + STAMP);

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
  // Reach Home
  for (let i = 0; i < 6; i++) {
    const st = await page.evaluate(() => (HavensGarden.getState && HavensGarden.getState()) || HavensGarden.state);
    if (String(st).includes('MENU')) break;
    await cdpTouch(client, w / 2, h * 0.72);
    await page.waitForTimeout(350);
    await dismiss(page, client, w, h);
  }
  await page.evaluate(() => { if (HavensGarden.goTitleHome) HavensGarden.goTitleHome(); });
  await page.waitForTimeout(500);
  await dismiss(page, client, w, h);
  await shot(page, 'batch-g-home-' + label + '.png');
  await auditHits(page, label, 'home');

  // Fresh path: Flowers first via Next tile (real tap)
  const flower = await page.evaluate(() => {
    const places = (HavensGarden.getMenuPlaces && HavensGarden.getMenuPlaces()) || [];
    return places.find((p) => p.next) || places.find((p) => p.id === 'run') || places[0];
  });
  if (flower) {
    await cdpTouch(client, flower.x + flower.w / 2, flower.y + flower.h / 2);
    await page.waitForTimeout(500);
    await dismiss(page, client, w, h);
  }

  const modes = ['run', 'greenhouse', 'butterflies', 'hive', 'color', 'market', 'night'];
  for (const m of modes) {
    note('play ' + label + ' ' + m);
    await openMode(page, client, w, h, m);
    await auditHits(page, label, m + '-start');
    await finishLevel1(page, client, w, h, m);
    await page.waitForTimeout(400);
    // Capture reward / results BEFORE dismiss so landscape layout is visible
    if (m === 'run' || m === 'hive' || m === 'night') {
      await shot(page, 'batch-g-play-' + m + '-' + label + '.png');
    }
    let celeb = await page.evaluate(() => !!(HavensGarden.hasTrophyCelebration && HavensGarden.hasTrophyCelebration()));
    if (!celeb && (m === 'greenhouse' || m === 'color' || m === 'market' || m === 'hive')) {
      // Force a bronze claim so short-phone trophy layout is audited
      await page.evaluate((mode) => {
        const claim = {
          greenhouse: { flowerGrown: 3, grownType: 'daisy' },
          color: {},
          market: { sale: 1 },
          hive: { jarFilled: 1, shelfFull: 1 }
        }[mode] || {};
        if (HavensGarden.claimBadges) HavensGarden.claimBadges(claim);
      }, m);
      await page.waitForTimeout(350);
      celeb = await page.evaluate(() => !!(HavensGarden.hasTrophyCelebration && HavensGarden.hasTrophyCelebration()));
    }
    if (celeb) await shot(page, 'batch-g-celeb-' + m + '-' + label + '.png');
    await dismiss(page, client, w, h);
    await auditHits(page, label, m + '-end');
  }

  // Bug Book + celebrations
  await openMode(page, client, w, h, 'bugbook');
  await page.evaluate(() => {
    const ex = HavensGarden.getExtras();
    if (!ex.bugs1) ex.bugs1 = {};
    if (window.HGBugs1) {
      // Prefer list API
      try {
        const list = HGBugs1.list(ex);
        list.slice(0, 8).forEach((b) => { ex.bugs1[b.id] = 1; });
      } catch (e) {
        ['ladybug', 'grasshopper', 'monarch', 'morpho', 'honeybee', 'firefly', 'rolypoly', 'cabbage']
          .forEach((id) => { ex.bugs1[id] = 1; });
      }
      HGBugs1.sync(ex);
    }
  });
  await page.waitForTimeout(600);
  await shot(page, 'batch-g-bugbook-' + label + '.png');
  await auditHits(page, label, 'bugbook');

  // Tap a bug card if hittable
  const cell = await page.evaluate(() => {
    const hits = HavensGarden.getHits && HavensGarden.getHits();
    if (hits && hits.bugCells && hits.bugCells[0]) return hits.bugCells[0];
    return { x: (HavensGarden.W || 200) * 0.25, y: (HavensGarden.H || 400) * 0.4, w: 80, h: 80 };
  });
  await cdpTouch(client, cell.x + cell.w / 2, cell.y + cell.h / 2);
  await page.waitForTimeout(500);
  await shot(page, 'batch-g-bugfact-' + label + '.png');

  report.sizes[label] = {
    w, h,
    ver: await page.evaluate(() => HavensGarden.VER),
    bootStamp,
    failed404: failed404.filter((u) => !u.includes('favicon'))
  };
  report.failed404.push(...failed404.filter((u) => !u.includes('favicon')));
  await ctx.close();
}

const browser = await chromium.launch({ headless: true });
try {
  await runSize(browser, 390, 844, 'phone-portrait');
  await runSize(browser, 844, 390, 'phone-landscape');
} finally {
  await browser.close();
  server.close();
}

fs.writeFileSync(path.join(OUT, 'batch-g-report.json'), JSON.stringify(report, null, 2));
note('\nISSUES ' + report.issues.length);
note('ERRORS ' + report.errors.length);
note('404s ' + [...new Set(report.failed404)].length);
console.log(JSON.stringify({
  stamp: report.stamp,
  issueCount: report.issues.length,
  issues: report.issues.slice(0, 40),
  errors: report.errors.slice(0, 20),
  shots: report.shots
}, null, 2));
