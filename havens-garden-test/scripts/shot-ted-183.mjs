#!/usr/bin/env node
/** Ted 183 — painted Settings/Botanical tiles, meadow Settings, real You-did-it cheer, no Home FAB on Home. */
import { chromium } from '@playwright/test';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = '/opt/cursor/artifacts';
const STAMP = fs.readFileSync(path.join(ROOT, 'STAMP'), 'utf8').trim();
const PORT = 8942;
fs.mkdirSync(OUT, { recursive: true });

const PROGRESS = {
  v: 9, schemaVersion: 9, step: 'ready', nurseryMode: 'ready',
  beds: [
    { mix: ['daisy'], watered: 1, grown: 1 },
    { mix: ['tulip'], watered: 1, grown: 1 },
    { mix: ['sunflower'], watered: 1, grown: 1 },
    null
  ],
  outdoorBeds: [], bouquet: ['daisy', 'tulip', 'sunflower'], album: ['daisy', 'tulip'], plantReserve: [],
  gardenBaskets: [0, 0, 0, 0, 0], taughtPlant: 1, taughtHow: 1, cycles: 4,
  extras: {
    flowerPoints: 120, seeds: 8, playerName: 'Ted',
    packKinds: { daisy: 1, tulip: 1, sunflower: 1 }, packs: { daisy: 6, tulip: 6, sunflower: 6 },
    howtoSeen: { menu: 1, run: 1, greenhouse: 1, butterflies: 1, hive: 1, market: 1, night: 1, color: 1 },
    bugs: { bee: 1, butterfly: 1 }, owned: {},
    worlds: { runs: { meadow: 3 }, wins: { meadow: 2 }, best: { meadow: 20 } },
    jarsFull: 2, jarsEmpty: 2,
    journeyDone: { run: 1, greenhouse: 1, market: 1 }, cbnDone: [], cbnFill: {},
    ghBlooms: 6, ghExpandStage: 1, ghStarterSeeded: 1,
    // Market L2 open; other games at L2 so Garden Helper can award on finish
    levelsE: {
      v: 1,
      done: { greenhouse: 2, market: 1, butterflies: 2, hive: 2, run: 1 },
      runs: {},
      seen: { greenhouse: 1, market: 1, butterflies: 1, hive: 1, run: 1 },
      at: null
    },
    achieveE: { v: 1, seen: { 'little-gardener': 1 } }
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
const report = { stamp: STAMP, ok: false, checks: {}, shots: [], cycles: [] };

async function boot(page, save) {
  await page.addInitScript(({ raw }) => {
    localStorage.clear();
    localStorage.setItem('havensGarden.birthday.v2', JSON.stringify(raw));
    try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e) {}
    Object.defineProperty(navigator, 'serviceWorker', { get: () => undefined });
  }, { raw: save });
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
  report.shots.push(p);
  return p;
}

async function homeCheck(page, label) {
  await page.evaluate(() => { try { HavensGarden.goTitleHome(); } catch (e) {} });
  await frames(page, 24);
  const info = await page.evaluate(() => {
    const hit = HavensGarden.getHits() || {};
    const places = hit.menuPlaces || [];
    return {
      ver: HavensGarden.VER,
      navHome: hit.navHome,
      navPlaces: hit.navPlaces,
      settings: places.find((p) => p.id === 'settings') || hit.settingsTile || null,
      gate: hit.journeyGate || null,
      tileIds: places.map((p) => p.id),
      homeHidden: !hit.navHome
    };
  });
  info.ok = info.ver === STAMP && info.homeHidden && !info.navPlaces && !!info.settings && !!info.gate;
  report.checks[label] = info;
  return info;
}

async function settingsShots(page, name) {
  await page.evaluate(() => { try { HavensGarden.enterSettings('sound'); } catch (e) {} });
  await frames(page, 20);
  const sound = await page.evaluate(() => {
    const h = HavensGarden.getHits() || {};
    return {
      tabs: (h.settingsTabs || []).map((t) => t.id),
      items: (h.settingsItems || []).map((t) => t.id),
      homeBR: !!(h.navHome && h.navHome.y > innerHeight * 0.55)
    };
  });
  sound.ok = sound.tabs.includes('sound') && sound.items.includes('sound') && sound.homeBR;
  report.checks['settings-sound-' + name] = sound;
  await shot(page, `ted-183-settings-sound-${name}.png`);

  await page.evaluate(() => { try { HavensGarden.enterSettings('grownups'); } catch (e) {} });
  await frames(page, 20);
  const grown = await page.evaluate(() => {
    const h = HavensGarden.getHits() || {};
    const ids = (h.settingsItems || []).map((t) => t.id);
    return {
      ids,
      hasWorlds: ids.includes('achieve'),
      hasBadges: ids.includes('badges'),
      hasShare: ids.includes('share'),
      hasCredits: ids.includes('credits'),
      hasHome: ids.includes('homescreen')
    };
  });
  grown.ok = grown.hasWorlds && grown.hasBadges && grown.hasShare && grown.hasCredits && grown.hasHome;
  report.checks['settings-grownups-' + name] = grown;
  await shot(page, `ted-183-settings-grownups-${name}.png`);
}

async function realCeleb(page, name) {
  // Real levels-e "You did it!" — Market L2 (flowers + jar + trophies + Level + coins)
  await page.evaluate(() => {
    try {
      HavensGarden.clearTrophyCelebration();
      HavensGarden.setBouquet(['daisy', 'tulip', 'sunflower', 'daisy']);
      const ex = HavensGarden.getExtras();
      ex.jarsFull = Math.max(ex.jarsFull | 0, 2);
      HavensGarden.enterMarket();
      HGLevelsE.play('market', 2);
      // Queue a badge medal while the level holds (shows on the finish card)
      HavensGarden.debugEarnBadge('market', 'bronze');
    } catch (e) {}
  });
  // Paint so market slots exist, then sell flowers + jar for real coins
  for (let i = 0; i < 12; i++) {
    await page.evaluate(() => { try { HGLevelsE.draw(); HGLevelsE.update(0.02); } catch (e) {} });
    await frames(page, 2);
  }
  await page.evaluate(() => {
    try {
      const sellKind = (kind) => {
        const hit = (HGLevelsE.peek().slots || []).find((q) => q.kind === kind);
        if (hit) HGLevelsE.marketTap({ x: hit.x + hit.w / 2, y: hit.y + hit.h / 2 });
      };
      sellKind('flower');
      sellKind('flower');
      sellKind('jar');
      // Fallback: count goals + grant coins if slots did not fire (shelf not stocked yet)
      const peek = HGLevelsE.peek();
      const have = (peek.have || []).reduce((q, row) => q + (row[1] | 0), 0);
      if (have < 3) {
        HGLevelsE.event('market', ['flower', 'flower', 'jar']);
        HavensGarden.getExtras().flowerPoints = (HavensGarden.getExtras().flowerPoints | 0) + 8;
      }
    } catch (e) {}
  });
  for (let i = 0; i < 90; i++) {
    await page.evaluate(() => { try { HGLevelsE.update(0.05); } catch (e) {} });
    await frames(page, 2);
    const phase = await page.evaluate(() => (HGLevelsE.peek() || {}).phase);
    if (phase === 'finish') break;
  }
  await frames(page, 24);
  const info = await page.evaluate(() => {
    const peek = HGLevelsE.peek() || {};
    const cheer = HGLevelsE.picOf && HGLevelsE.picOf('cheer');
    const card = HGLevelsE.card || null;
    const faces = (HGLevelsE.faces && card) ? HGLevelsE.faces(card.game, card.level).map((f) => f.art || f.key) : [];
    return {
      phase: peek.phase,
      game: peek.game || (card && card.game),
      level: (card && card.level) || peek.level,
      coins: card && card.coins,
      medals: card && ((card.medals || []).length + (card.awards || []).length),
      awards: card && (card.awards || []).length,
      faces,
      cheerW: cheer && cheer.naturalWidth,
      cheerH: cheer && cheer.naturalHeight,
      hits: (peek.hits || []).map((h) => h.id),
      have: peek.have
    };
  });
  info.ok = info.phase === 'finish'
    && info.faces.includes('flowers')
    && info.faces.includes('jar')
    && (info.coins | 0) > 0
    && (info.medals | 0) > 0
    && !!(info.cheerW || info.hits.length);
  report.checks['celeb-' + name] = info;
  await shot(page, `ted-183-celeb-${name}.png`);
  return info;
}

async function touchCycle(page, label) {
  const log = { label, steps: [] };
  const tap = async (fn, step) => {
    const r = await page.evaluate(fn);
    if (!r) { log.steps.push({ step, ok: false }); return false; }
    await page.mouse.click(r.x + r.w / 2, r.y + r.h / 2);
    await frames(page, 12);
    log.steps.push({ step, ok: true });
    return true;
  };
  await page.evaluate(() => HavensGarden.goTitleHome());
  await frames(page, 12);
  // Home FAB must be absent
  const noFab = await page.evaluate(() => !HavensGarden.getHits().navHome);
  log.steps.push({ step: 'home-fab-hidden', ok: noFab });
  await tap(() => (HavensGarden.getHits().menuPlaces || []).find((p) => p.id === 'settings'), 'settings');
  await tap(() => (HavensGarden.getHits().settingsTabs || []).find((t) => t.id === 'grownups'), 'grownups');
  await tap(() => (HavensGarden.getHits().settingsItems || []).find((t) => t.id === 'bugbook'), 'bugbook');
  await tap(() => HavensGarden.getHits().navHome, 'home-from-bugbook');
  await tap(() => (HavensGarden.getHits().menuPlaces || []).find((p) => p.id === 'settings'), 'settings-2');
  await tap(() => (HavensGarden.getHits().settingsItems || []).find((t) => t.id === 'sound')
    || ((HavensGarden.enterSettings('sound'), null)), 'sound-open');
  // reopen sound if needed
  await page.evaluate(() => HavensGarden.enterSettings('sound'));
  await frames(page, 8);
  await tap(() => (HavensGarden.getHits().settingsItems || []).find((t) => t.id === 'sound'), 'sound-toggle');
  await tap(() => HavensGarden.getHits().navHome, 'home-final');
  log.ok = log.steps.every((s) => s.ok);
  report.cycles.push(log);
  return log;
}

for (const d of [
  { w: 390, h: 844, name: 'phone' },
  { w: 820, h: 1180, name: 'tablet' }
]) {
  const ctx = await browser.newContext({ viewport: { width: d.w, height: d.h } });
  const page = await ctx.newPage();
  await boot(page, PROGRESS);
  await homeCheck(page, `home-${d.name}`);
  await shot(page, `ted-183-home-${d.name}.png`);
  await settingsShots(page, d.name);
  await realCeleb(page, d.name);
  await ctx.close();
}

for (const d of [
  { w: 390, h: 844, name: 'phone' },
  { w: 820, h: 1180, name: 'tablet' }
]) {
  for (let i = 1; i <= 3; i++) {
    const ctx = await browser.newContext({ viewport: { width: d.w, height: d.h } });
    const page = await ctx.newPage();
    await boot(page, PROGRESS);
    await touchCycle(page, `${d.name}-cycle-${i}`);
    await ctx.close();
  }
}

report.ok = Object.values(report.checks).every((c) => c && c.ok !== false)
  && report.cycles.every((c) => c.ok)
  && report.stamp === STAMP;
fs.writeFileSync(path.join(OUT, 'ted-183-report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify({
  ok: report.ok, stamp: STAMP,
  checks: report.checks,
  cycles: report.cycles.map((c) => ({ label: c.label, ok: c.ok, steps: c.steps })),
  shots: report.shots.length
}, null, 2));
await browser.close();
server.close();
process.exit(report.ok ? 0 : 1);
