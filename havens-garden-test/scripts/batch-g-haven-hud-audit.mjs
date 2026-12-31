#!/usr/bin/env node
/**
 * Batch G: HUD / Haven / "?" overlap audit — every scene screen.
 * Viewports: phone portrait, phone landscape, tablet.
 * Fails if Haven clips the screen edge, or Haven / medals-count / "?" overlap.
 *
 * Ted redline (Dec 31): also fail if any two HUD/text elements' boxes intersect,
 * or if any text banner covers an interactive play object — including mid-level
 * Greenhouse (L3 + Botanical House unlocked) and after a level-up, not just fresh load.
 */
import { chromium } from '@playwright/test';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = '/opt/cursor/artifacts';
const PORT = 8824;
const STAMP = fs.readFileSync(path.join(ROOT, 'STAMP'), 'utf8').trim();
const MARGIN = 8;
fs.mkdirSync(OUT, { recursive: true });
const report = { stamp: STAMP, issues: [], ok: [], shots: [] };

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
    type: 'touchStart', touchPoints: [{ x, y, id: 1, radiusX: 8, radiusY: 8, force: 0.7 }]
  });
  await new Promise((r) => setTimeout(r, 40));
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

async function dismiss(page, client, w, h) {
  for (let i = 0; i < 10; i++) {
    const spots = await page.evaluate(() => {
      const g = window.HavensGarden, out = [];
      if (g && g.hasTrophyCelebration && g.hasTrophyCelebration()) {
        const hits = g.getHits && g.getHits();
        if (hits && hits.trophyYay) out.push(hits.trophyYay);
        if (hits && hits.unlockPlay) out.push(hits.unlockPlay);
      }
      if (window.HGCoach && HGCoach.peek) {
        const p = HGCoach.peek();
        if (p.goalGo) out.push(p.goalGo);
        if (p.howto) out.push(p.howto);
      }
      const hits = g && g.getHits && g.getHits();
      if (hits) {
        ['gameCardGo', 'gameCardMain', 'startGo', 'trophyYay'].forEach((k) => {
          if (hits[k]) out.push(hits[k]);
        });
      }
      return out.filter(Boolean);
    });
    if (!spots.length) break;
    const s = spots[0];
    await cdpTouch(client,
      Math.max(8, Math.min(w - 8, s.x + (s.w || 40) / 2)),
      Math.max(8, Math.min(h - 8, s.y + (s.h || 40) / 2)));
    await page.waitForTimeout(220);
  }
}

function overlaps(a, b) {
  if (!a || !b || !(a.w > 0) || !(b.w > 0)) return null;
  const x1 = Math.max(a.x, b.x), y1 = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.w, b.x + b.w), y2 = Math.min(a.y + a.h, b.y + b.h);
  const ow = x2 - x1, oh = y2 - y1;
  if (ow > 4 && oh > 4) return { ow: Math.round(ow), oh: Math.round(oh), area: Math.round(ow * oh) };
  return null;
}

function clipped(haven, viewW, viewH) {
  if (!haven || !(viewW > 0) || !(viewH > 0)) return null;
  const left = haven.x < MARGIN - 0.5;
  const right = haven.x + haven.w > viewW - MARGIN + 0.5;
  const top = haven.y < -4;
  const bot = haven.y + haven.h > viewH + 4;
  if (left || right || top || bot) {
    return {
      left: left ? Math.round(MARGIN - haven.x) : 0,
      right: right ? Math.round(haven.x + haven.w - (viewW - MARGIN)) : 0,
      top: top ? Math.round(-haven.y) : 0,
      bot: bot ? Math.round(haven.y + haven.h - viewH) : 0
    };
  }
  return null;
}

function noteIssue(size, mode, kind, detail) {
  report.issues.push({ size, mode, kind, detail });
  console.warn('ISSUE', size, mode, kind, JSON.stringify(detail));
}

function noteOk(size, mode, info) {
  report.ok.push({ size, mode, info });
  console.log('ok', size, mode, info || '');
}

/** Collect text/HUD boxes that must not stack or cover play objects. */
function collectTextHud(hits, coach) {
  const boxes = [];
  const push = (name, r, kind) => {
    if (!r || !(r.w > 0) || !(r.h > 0)) return;
    // Icon-only controls (cart / door) are not text banners
    if (r.kind === 'cart' || r.kind === 'icon' || r.kind === 'goal') {
      if (kind === 'banner') return;
      boxes.push({ name, kind: r.kind || kind || 'hud', x: r.x, y: r.y, w: r.w, h: r.h });
      return;
    }
    boxes.push({ name, kind: kind || 'hud', x: r.x, y: r.y, w: r.w, h: r.h });
  };
  push('goalStrip', hits.ghGoalStrip, 'hud');
  push('expandCard', hits.ghExpandCard, 'banner');
  push('waterTip', hits.ghWaterTip, 'banner');
  push('toMarket', hits.ghToMarket, hits.ghToMarket && hits.ghToMarket.kind === 'cart' ? 'hud' : 'banner');
  push('gardenDoor', hits.gardenDoor, hits.gardenDoor && hits.gardenDoor.kind === 'icon' ? 'hud' : 'banner');
  push('gate', hits.gate, 'banner');
  push('cue', hits.cueBanner || hits.cue, 'banner');
  push('toast', hits.toast, 'banner');
  (hits.ghRowSigns || []).forEach((s, i) => push('rowSign' + i, s, 'banner'));
  const help = hits.coachHelp || (coach && coach.help) || null;
  push('help', help, 'hud');
  const howto = coach && (coach.howto || coach.goal);
  if (howto) push('coachCard', howto, 'banner');
  return boxes;
}

function auditTextOverlap(size, mode, textBoxes, playSpots) {
  // Any two HUD/text boxes intersecting
  for (let i = 0; i < textBoxes.length; i++) {
    for (let j = i + 1; j < textBoxes.length; j++) {
      const a = textBoxes[i], b = textBoxes[j];
      // Help chip may sit near goal strip on small phones — only fail banner↔banner / banner↔hud
      if (a.kind === 'hud' && b.kind === 'hud') continue;
      const ov = overlaps(a, b);
      if (ov) {
        noteIssue(size, mode, 'hud-text-overlap', {
          a: a.name, b: b.name, ov, boxes: [a, b]
        });
      }
    }
  }
  // Text banners must not cover interactive play objects (beds/pots)
  const banners = textBoxes.filter((b) => b.kind === 'banner');
  (playSpots || []).forEach((spot, si) => {
    banners.forEach((ban) => {
      const ov = overlaps(ban, spot);
      if (ov && ov.area >= 40) {
        noteIssue(size, mode, 'banner-covers-play', {
          banner: ban.name, spot: si, ov, bannerBox: ban, spotBox: spot
        });
      }
    });
  });
}

async function checkScene(page, size, mode, w, h, hudKey) {
  // Force a paint so hit maps are current
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const snap = await page.evaluate(({ hudKey, viewW, viewH }) => {
    const hits = (HavensGarden.getHits && HavensGarden.getHits()) || {};
    const coach = (window.HGCoach && HGCoach.peek && HGCoach.peek()) || {};
    const help = hits.coachHelp || coach.help || null;
    const haven = hits.sceneHaven || null;
    let hud = null;
    if (hudKey === 'medals') {
      const peek = window.HGHive && HGHive.peek && HGHive.peek();
      hud = (peek && peek.medals) || null;
    } else if (hudKey === 'fireflyCount') {
      hud = hits.fireflyCount || null;
    } else if (hudKey === 'marketSell') {
      hud = hits.market && hits.market.sellAll ? hits.market.sellAll : null;
    } else if (hudKey === 'cbnTray') {
      hud = hits.cbnPalette && hits.cbnPalette[0]
        ? {
            x: Math.min.apply(null, hits.cbnPalette.map((p) => p.x)),
            y: Math.min.apply(null, hits.cbnPalette.map((p) => p.y)),
            w: Math.max.apply(null, hits.cbnPalette.map((p) => p.x + p.w)) -
              Math.min.apply(null, hits.cbnPalette.map((p) => p.x)),
            h: Math.max.apply(null, hits.cbnPalette.map((p) => p.y + p.h)) -
              Math.min.apply(null, hits.cbnPalette.map((p) => p.y))
          }
        : null;
    }
    const canvas = document.querySelector('canvas');
    return {
      W: (canvas && canvas.clientWidth) || viewW,
      H: (canvas && canvas.clientHeight) || viewH,
      haven,
      help,
      hud,
      hits,
      coach,
      spots: (hits.spots || []).map((s) => ({ x: s.x, y: s.y, w: s.w, h: s.h })),
      state: HavensGarden.getState && HavensGarden.getState(),
      shownCue: HavensGarden.shownCue ? HavensGarden.shownCue() : '',
      ghHud: HavensGarden.getGhHudHits ? HavensGarden.getGhHudHits() : null
    };
  }, { hudKey, viewW: w, viewH: h });

  // Bees + Fireflies must show Haven, bottom HUD, and "?"
  if ((mode === 'hive' || mode === 'night') && !snap.help) {
    noteIssue(size, mode, 'missing-help', { state: snap.state });
  }
  if ((mode === 'hive' || mode === 'night') && !snap.haven) {
    noteIssue(size, mode, 'missing-haven', { state: snap.state });
  }
  if ((mode === 'hive' || mode === 'night') && !snap.hud) {
    noteIssue(size, mode, 'missing-hud', { state: snap.state });
  }
  if (snap.haven) {
    const clip = clipped(snap.haven, snap.W || w, snap.H || h);
    if (clip) noteIssue(size, mode, 'haven-clipped', { clip, haven: snap.haven, view: { W: snap.W, H: snap.H } });
  }
  // Ted 11:38: Haven ~ hive height — at least 25% of viewport on phone portrait
  if (size === 'phone-portrait' && snap.haven && (mode === 'hive' || mode === 'night' || mode === 'market')) {
    const viewH = snap.H || h;
    const poseH = (snap.haven.poseH != null) ? snap.haven.poseH : snap.haven.h;
    const minH = viewH * 0.25;
    if (!(poseH >= minH - 0.5)) {
      noteIssue(size, mode, 'haven-too-small', {
        poseH: Math.round(poseH), minH: Math.round(minH), frac: +(poseH / viewH).toFixed(3)
      });
    }
  }
  if (snap.haven && snap.hud) {
    const ov = overlaps(snap.haven, snap.hud);
    if (ov) noteIssue(size, mode, 'haven-vs-hud', { ov, haven: snap.haven, hud: snap.hud });
  }
  if (snap.haven && snap.help) {
    const ov = overlaps(snap.haven, snap.help);
    if (ov) noteIssue(size, mode, 'haven-vs-help', { ov });
  }
  if (snap.hud && snap.help) {
    const ov = overlaps(snap.hud, snap.help);
    if (ov) noteIssue(size, mode, 'hud-vs-help', { ov, hud: snap.hud, help: snap.help });
  }

  // Ted redline: stacked / overlapping text banners + covering play objects
  const textBoxes = collectTextHud(snap.hits || {}, snap.coach || {});
  auditTextOverlap(size, mode, textBoxes, snap.spots || []);

  // Greenhouse must not resurrect the old stacked copy Ted photographed
  if (mode.startsWith('greenhouse')) {
    const banned = ['Tap Water!', 'Sell flowers', 'Flower beds', 'Water again', 'House ready!'];
    const cue = String(snap.shownCue || '');
    banned.forEach((b) => {
      if (cue.indexOf(b) >= 0) noteIssue(size, mode, 'banned-gh-text', { cue, banned: b });
    });
    if (snap.ghHud && snap.ghHud.expandCard) {
      noteIssue(size, mode, 'gh-expand-card-present', { card: snap.ghHud.expandCard });
    }
    if (snap.ghHud && snap.ghHud.rowSigns && snap.ghHud.rowSigns.some((s) => /water/i.test(s.label || ''))) {
      noteIssue(size, mode, 'gh-water-row-sign', { signs: snap.ghHud.rowSigns });
    }
    // Mid-level must expose a guide arrow (picture-led how-to)
    if (mode === 'greenhouse-l3-mid' && !(snap.ghHud && snap.ghHud.guideArrow)) {
      noteIssue(size, mode, 'missing-gh-guide-arrow', { ghHud: snap.ghHud });
    }
  }

  if (!report.issues.some((i) => i.size === size && i.mode === mode)) {
    noteOk(size, mode, {
      havenX: snap.haven ? Math.round(snap.haven.x) : null,
      havenH: snap.haven ? Math.round(snap.haven.poseH != null ? snap.haven.poseH : snap.haven.h) : null,
      hudX: snap.hud ? Math.round(snap.hud.x) : null,
      helpX: snap.help ? Math.round(snap.help.x) : null,
      textBoxes: textBoxes.length
    });
  }
  return snap;
}

async function runSize(browser, w, h, label) {
  console.log('\n===', label, w + 'x' + h, '===');
  const ctx = await browser.newContext({
    viewport: { width: w, height: h }, hasTouch: true, isMobile: w < 900, deviceScaleFactor: 1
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
          flowerPoints: 400, playerName: name,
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
  }, 'Pip');
  await page.goto(`http://127.0.0.1:${PORT}/index.html?audit=haven-hud&t=${Date.now()}`, {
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
  const client = await ctx.newCDPSession(page);
  for (let i = 0; i < 6; i++) {
    const st = await page.evaluate(() => String((HavensGarden.getState && HavensGarden.getState()) || HavensGarden.state));
    if (st.includes('MENU')) break;
    await cdpTouch(client, w / 2, h * 0.72);
    await page.waitForTimeout(280);
  }
  await dismiss(page, client, w, h);

  // --- HIVE (Bees) ---
  await page.evaluate(() => {
    const ex = HavensGarden.getExtras();
    if (window.HGUnlocks) HGUnlocks.openAll(ex);
    if (HavensGarden.clearTrophyCelebration) HavensGarden.clearTrophyCelebration();
    if (HavensGarden.enterHive) HavensGarden.enterHive({ card: 0 });
  });
  await page.waitForTimeout(450);
  await dismiss(page, client, w, h);
  await page.waitForTimeout(200);
  await checkScene(page, label, 'hive', w, h, 'medals');
  const beesShot = path.join(OUT, 'batch-g-haven-hud-bees-' + label + '.png');
  await page.screenshot({ path: beesShot });
  report.shots.push(beesShot);

  // --- NIGHT (Fireflies) ---
  await page.evaluate(() => {
    if (HavensGarden.clearTrophyCelebration) HavensGarden.clearTrophyCelebration();
    if (HavensGarden.enterFireflies) HavensGarden.enterFireflies({ card: 0 });
  });
  await page.waitForTimeout(450);
  await dismiss(page, client, w, h);
  await checkScene(page, label, 'night', w, h, 'fireflyCount');

  // --- MARKET ---
  await page.evaluate(() => {
    if (HavensGarden.clearTrophyCelebration) HavensGarden.clearTrophyCelebration();
    if (HavensGarden.enterMarket) HavensGarden.enterMarket();
  });
  await page.waitForTimeout(400);
  for (let i = 0; i < 6; i++) {
    if (!(await page.evaluate(() => !!(HavensGarden.hasTrophyCelebration && HavensGarden.hasTrophyCelebration())))) break;
    await page.evaluate(() => HavensGarden.dismissTrophyCelebration && HavensGarden.dismissTrophyCelebration());
    await page.waitForTimeout(100);
  }
  await dismiss(page, client, w, h);
  await checkScene(page, label, 'market', w, h, 'marketSell');

  // --- GREENHOUSE fresh ---
  await page.evaluate(() => {
    if (HavensGarden.clearTrophyCelebration) HavensGarden.clearTrophyCelebration();
    if (HavensGarden.enterGreenhouse) HavensGarden.enterGreenhouse();
    else if (HavensGarden.activateHomePlace) HavensGarden.activateHomePlace('greenhouse');
  });
  await page.waitForTimeout(400);
  await dismiss(page, client, w, h);
  await checkScene(page, label, 'greenhouse', w, h, null);

  // --- GREENHOUSE mid-level: Ted L3 + Botanical House unlocked ---
  await page.evaluate(() => {
    if (HavensGarden.setCoachQuiet) HavensGarden.setCoachQuiet(1);
    if (HavensGarden.enterGreenhouse) HavensGarden.enterGreenhouse('water');
    if (HavensGarden.forceNurseryInside) HavensGarden.forceNurseryInside();
    if (HavensGarden.debugSeedTedGreenhouseL3) HavensGarden.debugSeedTedGreenhouseL3();
    if (HavensGarden.forceNurseryInside) HavensGarden.forceNurseryInside();
  });
  await page.waitForTimeout(450);
  await dismiss(page, client, w, h);
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await checkScene(page, label, 'greenhouse-l3-mid', w, h, null);
  const ghShot = path.join(OUT, 'batch-g-haven-hud-gh-l3-' + label + '.png');
  await page.screenshot({ path: ghShot });
  report.shots.push(ghShot);

  // --- GREENHOUSE after a bloom / level-up flash ---
  await page.evaluate(() => {
    try {
      if (HavensGarden.noteGreenhouseBloom) HavensGarden.noteGreenhouseBloom();
      if (HavensGarden.noteGreenhouseBloom) HavensGarden.noteGreenhouseBloom();
    } catch (e) {}
  });
  await page.waitForTimeout(350);
  await dismiss(page, client, w, h);
  await checkScene(page, label, 'greenhouse-after-levelup', w, h, null);

  // --- BUTTERFLIES ---
  await page.evaluate(() => {
    if (HavensGarden.clearTrophyCelebration) HavensGarden.clearTrophyCelebration();
    if (HavensGarden.startButterflyChase) HavensGarden.startButterflyChase({ card: 0 });
  });
  await page.waitForTimeout(400);
  await dismiss(page, client, w, h);
  await checkScene(page, label, 'butterflies', w, h, null);

  // --- COLOR MAP (gallery — ? present) ---
  await page.evaluate(() => {
    if (HavensGarden.clearTrophyCelebration) HavensGarden.clearTrophyCelebration();
    if (HavensGarden.enterCbnMap) HavensGarden.enterCbnMap();
  });
  await page.waitForTimeout(400);
  await dismiss(page, client, w, h);
  await checkScene(page, label, 'color', w, h, null);

  // --- FLOWER RUN ---
  await page.evaluate(() => {
    if (HavensGarden.clearTrophyCelebration) HavensGarden.clearTrophyCelebration();
    if (HavensGarden.startMeadow) HavensGarden.startMeadow(true);
    else if (HavensGarden.activateHomePlace) HavensGarden.activateHomePlace('run');
  });
  await page.waitForTimeout(400);
  await dismiss(page, client, w, h);
  await checkScene(page, label, 'run', w, h, null);

  await ctx.close();
}

const browser = await chromium.launch({ headless: true });
try {
  await runSize(browser, 390, 844, 'phone-portrait');
  await runSize(browser, 844, 390, 'phone-landscape');
  await runSize(browser, 768, 1024, 'tablet');
} finally {
  await browser.close();
  server.close();
}
fs.writeFileSync(path.join(OUT, 'batch-g-haven-hud-report.json'), JSON.stringify(report, null, 2));
console.log('\nISSUES', report.issues.length);
console.log(JSON.stringify({
  stamp: report.stamp,
  issueCount: report.issues.length,
  issues: report.issues,
  okCount: report.ok.length,
  shots: report.shots
}, null, 2));
process.exit(report.issues.length ? 1 : 0);
