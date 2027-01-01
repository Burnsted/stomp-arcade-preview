#!/usr/bin/env node
/**
 * Ted 3:54 — one Home menu (Settings tile), house-only floating Home,
 * splash=STAMP, cheer arms-up, phone+tablet touch cycles.
 */
import { chromium } from '@playwright/test';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = '/opt/cursor/artifacts';
const STAMP = fs.readFileSync(path.join(ROOT, 'STAMP'), 'utf8').trim();
const PORT = 8934;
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
const report = { stamp: STAMP, ok: false, checks: {}, shots: [], cycles: [] };

async function boot(page, save, { splash = false } = {}) {
  await page.addInitScript(({ raw, skipSplash }) => {
    localStorage.clear();
    localStorage.setItem('havensGarden.birthday.v2', JSON.stringify(raw));
    try {
      if (skipSplash) sessionStorage.setItem('hg.skipSplash', '1');
      else sessionStorage.removeItem('hg.skipSplash');
    } catch (e) {}
    Object.defineProperty(navigator, 'serviceWorker', { get: () => undefined });
  }, { raw: save, skipSplash: !splash });
  const q = splash ? `t=${Date.now()}` : `nosplash=1&t=${Date.now()}`;
  await page.goto(`http://127.0.0.1:${PORT}/index.html?${q}`, {
    waitUntil: 'domcontentloaded', timeout: 120000
  });
  if (splash) {
    await page.waitForSelector('small', { timeout: 30000 });
    const small = await page.evaluate(() => (document.querySelector('small') || {}).textContent || '');
    report.checks.splashSmall = { text: small, match: small.trim() === STAMP };
    await page.waitForFunction(
      (v) => window.HavensGarden && HavensGarden.VER === v,
      STAMP, { timeout: 180000 }
    );
  } else {
    await page.waitForFunction(
      (v) => window.HavensGarden && HavensGarden.VER === v && window.Assets && Assets.ready,
      STAMP, { timeout: 180000 }
    );
  }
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

async function homeChrome(page, label) {
  await page.evaluate(() => {
    try { HavensGarden.goTitleHome && HavensGarden.goTitleHome(); } catch (e) {}
  });
  await frames(page, 20);
  const info = await page.evaluate(() => {
    const hit = HavensGarden.getHits() || {};
    const home = hit.navHome;
    const places = hit.menuPlaces || [];
    const settings = places.find((p) => p.id === 'settings') || hit.settingsTile || null;
    return {
      W: innerWidth, H: innerHeight,
      state: HavensGarden.getState && HavensGarden.getState(),
      ver: HavensGarden.VER,
      home,
      navPlaces: hit.navPlaces || null,
      tileIds: places.map((p) => p.id),
      settings,
      homeBR: !!(home && home.x > innerWidth * 0.55 && home.y > innerHeight * 0.55),
      tileCount: places.length + (hit.journeyGate ? 1 : 0)
    };
  });
  info.ok = info.homeBR && !info.navPlaces && !!info.settings && info.ver === STAMP;
  report.checks[label] = info;
  return info;
}

async function openSettings(page, label) {
  const hit = await page.evaluate(() => {
    const h = HavensGarden.getHits() || {};
    return (h.menuPlaces || []).find((p) => p.id === 'settings') || h.settingsTile;
  });
  if (!hit) {
    report.checks[label] = { ok: false, error: 'no settings tile' };
    return null;
  }
  await page.mouse.click(hit.x + hit.w / 2, hit.y + hit.h / 2);
  await frames(page, 20);
  const info = await page.evaluate(() => {
    const h = HavensGarden.getHits() || {};
    return {
      state: String(HavensGarden.state || ''),
      tabs: (h.settingsTabs || []).map((t) => t.id),
      items: (h.settingsItems || []).map((t) => t.id),
      homeBR: !!(h.navHome && h.navHome.x > innerWidth * 0.55 && h.navHome.y > innerHeight * 0.55),
      navPlaces: h.navPlaces || null
    };
  });
  // state may be on peek — force enter if needed
  if (!info.tabs.length) {
    await page.evaluate(() => { try { HavensGarden.enterSettings && HavensGarden.enterSettings(); } catch (e) {} });
    await frames(page, 16);
    const again = await page.evaluate(() => {
      const h = HavensGarden.getHits() || {};
      return {
        tabs: (h.settingsTabs || []).map((t) => t.id),
        items: (h.settingsItems || []).map((t) => t.id),
        homeBR: !!(h.navHome && h.navHome.x > innerWidth * 0.55 && h.navHome.y > innerHeight * 0.55),
        navPlaces: h.navPlaces || null
      };
    });
    Object.assign(info, again);
  }
  info.ok = info.tabs.includes('sound') && info.tabs.includes('grownups') && info.homeBR && !info.navPlaces;
  report.checks[label] = info;
  return info;
}

async function celebShot(page, name) {
  await page.evaluate(() => {
    try {
      HavensGarden.goTitleHome && HavensGarden.goTitleHome();
      // Clear earned so debugEarnBadge can fire a fresh card
      const ex = HavensGarden.getExtras && HavensGarden.getExtras();
      if (ex && ex.badges && ex.badges.earned) {
        delete ex.badges.earned.runner;
        if (ex.badges.counters) ex.badges.counters.fullBaskets = 0;
      }
      HavensGarden.debugEarnBadge && HavensGarden.debugEarnBadge('runner', 'bronze');
    } catch (e) {}
  });
  await frames(page, 30);
  // Also force a win cheer pose plate if trophy card didn't open (asset proof)
  const celeb = await page.evaluate(() => {
    const t = HavensGarden.getTrophyCelebration && HavensGarden.getTrophyCelebration();
    const jump = Assets.get && Assets.get('havenJump');
    const skip = Assets.get && Assets.get('havenSkip');
    return {
      celebrating: !!t,
      jumpSrc: jump && (jump.currentSrc || jump.src),
      skipSrc: skip && (skip.currentSrc || skip.src),
      jumpOk: !!(jump && jump.width),
      skipOk: !!(skip && skip.width),
      usesCheer: !!(skip && /cheer\.webp/.test(String(skip.currentSrc || skip.src || ''))),
      ok: false
    };
  });
  celeb.ok = !!(celeb.celebrating && celeb.usesCheer && celeb.skipOk);
  report.checks['celeb-' + name] = celeb;
  await shot(page, name);
  // Extra: mid-run laugh/cheer plate with approved arms-up art
  if (!celeb.celebrating) {
    await page.evaluate(() => {
      try {
        HavensGarden.startRunner(false, { skipIntro: 1, skipLevels: 1, worldId: 'meadow' });
      } catch (e) {}
    });
    await frames(page, 20);
    await page.evaluate(() => {
      try {
        const st = HGRunner.getState && HGRunner.getState();
        if (st && HGRunner.debugSetPose) HGRunner.debugSetPose('laugh');
        else if (window.HGRunner && HGRunner.forceWin) HGRunner.forceWin();
      } catch (e) {}
    });
    await frames(page, 20);
    await shot(page, name.replace('.png', '-cheer-pose.png'));
  }
  return celeb;
}

async function touchCycle(page, label) {
  const log = { label, steps: [] };
  const tapHit = async (findFn, step) => {
    const r = await page.evaluate(findFn);
    if (!r) { log.steps.push({ step, ok: false }); return false; }
    await page.mouse.click(r.x + r.w / 2, r.y + r.h / 2);
    await frames(page, 12);
    log.steps.push({ step, ok: true });
    return true;
  };
  await page.evaluate(() => { try { HavensGarden.goTitleHome && HavensGarden.goTitleHome(); } catch (e) {} });
  await frames(page, 12);
  await tapHit(() => (HavensGarden.getHits().menuPlaces || []).find((p) => p.id === 'settings'), 'settings');
  await tapHit(() => (HavensGarden.getHits().settingsTabs || []).find((t) => t.id === 'grownups'), 'grownups-tab');
  await tapHit(() => (HavensGarden.getHits().settingsItems || []).find((t) => t.id === 'bugbook'), 'bugbook');
  await tapHit(() => HavensGarden.getHits().navHome, 'home-from-bugbook');
  await tapHit(() => (HavensGarden.getHits().menuPlaces || []).find((p) => p.id === 'settings'), 'settings-2');
  await tapHit(() => (HavensGarden.getHits().settingsTabs || []).find((t) => t.id === 'sound'), 'sound-tab');
  await tapHit(() => (HavensGarden.getHits().settingsItems || []).find((t) => t.id === 'sound'), 'sound-toggle');
  await tapHit(() => HavensGarden.getHits().navHome, 'home-final');
  // mid-run floating home
  await page.evaluate(() => {
    try { HavensGarden.startRunner && HavensGarden.startRunner(false, { skipIntro: 1, skipLevels: 1, worldId: 'meadow' }); } catch (e) {}
  });
  await frames(page, 30);
  const runHome = await page.evaluate(() => {
    const h = HavensGarden.getHits().navHome;
    return {
      homeBR: !!(h && h.x > innerWidth * 0.55 && h.y > innerHeight * 0.55),
      navPlaces: HavensGarden.getHits().navPlaces || null
    };
  });
  log.runHome = runHome;
  await tapHit(() => HavensGarden.getHits().navHome, 'home-from-run');
  log.ok = log.steps.every((s) => s.ok) && runHome.homeBR && !runHome.navPlaces;
  report.cycles.push(log);
  return log;
}

// Splash stamp
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await boot(page, FRESH, { splash: true });
  await shot(page, 'ted-354-splash-stamp.png');
  await ctx.close();
}

const devices = [
  { w: 390, h: 844, name: 'phone' },
  { w: 820, h: 1180, name: 'tablet' },
  { w: 844, h: 390, name: 'phone-land' }
];

for (const d of devices) {
  const ctx = await browser.newContext({ viewport: { width: d.w, height: d.h } });
  const page = await ctx.newPage();
  await boot(page, PROGRESS);
  await homeChrome(page, `home-${d.name}`);
  await shot(page, `ted-354-home-${d.name}.png`);
  await openSettings(page, `settings-${d.name}`);
  await shot(page, `ted-354-settings-${d.name}.png`);
  // grown-ups tab
  await page.evaluate(() => { try { HavensGarden.enterSettings && HavensGarden.enterSettings('grownups'); } catch (e) {} });
  await frames(page, 12);
  await shot(page, `ted-354-settings-grownups-${d.name}.png`);
  await celebShot(page, `ted-354-celeb-${d.name}.png`);
  await ctx.close();
}

// 3+ touch cycles phone + tablet
for (const d of [
  { w: 390, h: 844, name: 'phone-cycle' },
  { w: 820, h: 1180, name: 'tablet-cycle' }
]) {
  for (let i = 1; i <= 3; i++) {
    const ctx = await browser.newContext({ viewport: { width: d.w, height: d.h } });
    const page = await ctx.newPage();
    await boot(page, i === 1 ? FRESH : PROGRESS);
    await touchCycle(page, `${d.name}-${i}`);
    await shot(page, `ted-354-cycle-${d.name}-${i}.png`);
    await ctx.close();
  }
}

report.ok = Object.values(report.checks).every((c) => c && c.ok !== false)
  && report.cycles.every((c) => c.ok)
  && report.stamp === STAMP
  && (!report.checks.splashSmall || report.checks.splashSmall.match);

fs.writeFileSync(path.join(OUT, 'ted-354-report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ ok: report.ok, stamp: STAMP, checks: Object.keys(report.checks).length, cycles: report.cycles.length, shots: report.shots.length }, null, 2));
await browser.close();
server.close();
process.exit(report.ok ? 0 : 1);
