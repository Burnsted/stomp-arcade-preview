#!/usr/bin/env node
/** Ted 8:07 PM — Home 13 tiles + Settings (no Grown-ups) shots. */
import { chromium } from '@playwright/test';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ART = '/opt/cursor/artifacts';
const STAMP = fs.readFileSync(path.join(ROOT, 'STAMP'), 'utf8').trim();
fs.mkdirSync(ART, { recursive: true });

const PROGRESS = {
  v: 9, schemaVersion: 9, step: 'ready', nurseryMode: 'ready',
  beds: [null, null, null, null], outdoorBeds: [], bouquet: [], album: [], plantReserve: [],
  gardenBaskets: [0, 0, 0, 0, 0], taughtPlant: 1, taughtHow: 1, cycles: 2,
  extras: {
    flowerPoints: 40, seeds: 4, playerName: 'Ted',
    packKinds: { daisy: 1 }, packs: { daisy: 4 },
    howtoSeen: { menu: 1, run: 1 },
    bugs: {}, owned: {}, worlds: { runs: { meadow: 1 }, wins: { meadow: 0 }, best: {} },
    journeyDone: { run: 1 }, cbnDone: [], cbnFill: {},
    levelsE: { v: 1, done: { run: 0 }, runs: {}, seen: { run: 1 }, at: null }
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
await new Promise((r) => server.listen(8996, '127.0.0.1', r));
const browser = await chromium.launch({ headless: true });
const report = { stamp: STAMP, ok: false, views: [] };

async function frames(page, n) {
  for (let i = 0; i < n; i++) await page.evaluate(() => new Promise((r) => requestAnimationFrame(r)));
}

async function open(w, h) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true });
  const page = await ctx.newPage();
  await page.addInitScript(({ raw }) => {
    localStorage.clear();
    localStorage.setItem('havensGarden.birthday.v2', JSON.stringify(raw));
    try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e) {}
    Object.defineProperty(navigator, 'serviceWorker', { get: () => undefined });
  }, { raw: PROGRESS });
  await page.goto(`http://127.0.0.1:8996/index.html?nosplash=1&t=${Date.now()}`, {
    waitUntil: 'domcontentloaded', timeout: 120000
  });
  await page.waitForFunction(
    (v) => window.HavensGarden && HavensGarden.VER === v && window.Assets && Assets.ready,
    STAMP, { timeout: 180000 }
  );
  return { ctx, page };
}

for (const vp of [
  { name: 'phone-upright', w: 390, h: 844 },
  { name: 'phone-side', w: 844, h: 390 },
  { name: 'tablet', w: 820, h: 1180 }
]) {
  const { ctx, page } = await open(vp.w, vp.h);
  await page.evaluate(() => {
    try { HGCoach.dismiss && HGCoach.dismiss(); } catch (e) {}
    HavensGarden.goTitleHome();
  });
  await frames(page, 40);
  const home = await page.evaluate(() => {
    const places = (HavensGarden.getMenuPlaces && HavensGarden.getMenuPlaces()) || [];
    const ids = places.map((p) => p.id);
    const banner = HavensGarden.bannerProbe && HavensGarden.bannerProbe();
    const bot = banner && banner.paint && banner.paint.bottom;
    const overlapBanner = places.some((p) => p.y < (bot || 0) - 1);
    const first = ids[0];
    const last = ids[ids.length - 1];
    const need = ['run', 'worlds', 'badges', 'bugbook', 'share', 'settings'];
    return {
      n: places.length,
      ids,
      first,
      last,
      hasAll: need.every((id) => ids.includes(id)),
      overlapBanner,
      bannerBottom: bot,
      grownupsOnHome: ids.includes('grownups')
    };
  });
  await page.screenshot({ path: path.join(ART, `ted-191-home-tiles-${vp.name}.png`), type: 'png' });

  // Settings
  await page.evaluate(() => HavensGarden.activateHomePlace('settings'));
  await frames(page, 25);
  const settings = await page.evaluate(() => {
    const hits = HavensGarden.hitTestSnapshot ? HavensGarden.hitTestSnapshot() : {};
    // settings items via internal if exposed
    const items = (hits.settingsItems) || [];
    const tabs = (hits.settingsTabs) || [];
    // fallback: scan DOM-less — use evaluate of hit through debug
    const raw = HavensGarden.__settingsProbe ? HavensGarden.__settingsProbe() : null;
    return { items, tabs, raw, state: (HavensGarden.state && HavensGarden.state()) || null };
  });
  // Direct hit probe
  const settings2 = await page.evaluate(() => {
    // Force a paint frame then read hit via coach/host if available
    const h = window.__HG_HIT__ || null;
    try {
      const snap = HavensGarden.hitTestSnapshot();
      return {
        settingsItems: snap.settingsItems || snap.settings && snap.settings.items || null,
        keys: Object.keys(snap || {})
      };
    } catch (e) {
      return { err: String(e), h };
    }
  });
  await page.screenshot({ path: path.join(ART, `ted-191-settings-${vp.name}.png`), type: 'png' });

  // Check no Grown-ups text on canvas via page text isn't available — use item ids from game
  const settingsCheck = await page.evaluate(() => {
    // Re-enter and inspect via choosePlace path: drawSettings fills hit.settings*
    // Expose via temporary: tap nothing; read from a debug export if present
    const g = HavensGarden;
    // Paint already happened — try reading last hit through getMenuPlaces-like
    return {
      // settings tabs should be empty array after paint; probe by re-drawing
      probe: (() => {
        try {
          // Access through hitTestSnapshot custom fields
          const snap = g.hitTestSnapshot();
          return {
            tabs: snap.settingsTabs || [],
            items: (snap.settingsItems || []).map((it) => it.id),
            grownupsTab: !!(snap.settingsTabs || []).some((t) => t.id === 'grownups'),
            hasSound: (snap.settingsItems || []).some((it) => it.id === 'sound'),
            hasWorlds: (snap.settingsItems || []).some((it) => it.id === 'worlds' || it.id === 'achieve'),
            hasCredits: (snap.settingsItems || []).some((it) => it.id === 'credits')
          };
        } catch (e) { return { err: String(e) }; }
      })()
    };
  });

  const ok = home.n === 13 && home.first === 'run' && home.last === 'settings'
    && home.hasAll && !home.overlapBanner && !home.grownupsOnHome
    && settingsCheck.probe && !settingsCheck.probe.grownupsTab
    && settingsCheck.probe.hasSound && !settingsCheck.probe.hasWorlds
    && settingsCheck.probe.hasCredits;

  report.views.push({ vp: vp.name, home, settings, settings2, settingsCheck, ok });
  await ctx.close();
}

report.ok = report.views.every((v) => v.ok);
fs.writeFileSync(path.join(ART, 'ted-191-home-settings-report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify({
  ok: report.ok,
  views: report.views.map((v) => ({
    vp: v.vp, ok: v.ok, n: v.home.n, ids: v.home.ids,
    settings: v.settingsCheck.probe
  }))
}, null, 2));
await browser.close();
server.close();
process.exit(report.ok ? 0 : 1);
