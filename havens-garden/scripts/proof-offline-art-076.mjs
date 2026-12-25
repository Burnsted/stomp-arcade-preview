#!/usr/bin/env node
/**
 * Ted v0.1.76 — offline artwork proof.
 * Online warm (SW install) → offline reload → visit key screens.
 * Counts failed asset requests; screenshots online vs offline.
 *
 * Usage: node scripts/proof-offline-art-076.mjs [before|after]
 * Default: after
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PHASE = (process.argv[2] === 'before') ? 'before' : 'after';
const OUT = path.join(ROOT, 'test-evidence/ted-offline-076', PHASE);
const ART = '/opt/cursor/artifacts';
for (const d of [OUT, ART]) fs.mkdirSync(d, { recursive: true });

const PORT = PHASE === 'before' ? 8876 : 8877;
const server = spawn(process.execPath, [path.join(__dirname, 'static-server.mjs'), String(PORT)], {
  cwd: ROOT, env: { ...process.env, HG_PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'pipe']
});
await new Promise((r) => setTimeout(r, 900));
const BASE = `http://127.0.0.1:${PORT}/arcade/havens-garden`;
const chromePath = fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined;

const SCREENS = [
  { id: 'home', go: () => HavensGarden.goTitleHome() },
  { id: 'greenhouse', go: () => { HavensGarden.enterGreenhouse('look'); HavensGarden.forceGreenhouseInside(); } },
  { id: 'outdoor', go: () => { HavensGarden.enterGreenhouse('look'); if (HavensGarden.forceGreenhouseOutside) HavensGarden.forceGreenhouseOutside(); } },
  { id: 'runner', go: () => HavensGarden.enterRunner && HavensGarden.enterRunner() },
  { id: 'market', go: () => HavensGarden.enterMarket() },
  { id: 'hive', go: () => HavensGarden.enterHive() },
  { id: 'coloring', go: () => HavensGarden.enterCbnMap ? HavensGarden.enterCbnMap() : HavensGarden.enterMode && HavensGarden.enterMode('cbn') },
  { id: 'bugbook', go: () => HavensGarden.enterBugBook() },
  { id: 'badges', go: () => HavensGarden.enterBadgeBoard() }
];

const report = {
  phase: PHASE,
  ver: null,
  cacheKeys: 0,
  controlled: false,
  onlineFails: [],
  offlineFails: [],
  shots: [],
  ok: false,
  error: null
};

function isAssetUrl(url) {
  return /\/arcade\/havens-garden\/(assets|js)\//.test(url)
    || /\/arcade\/havens-garden\/(index\.html|sw\.js|manifest)/.test(url);
}

function trackFails(page, bucket) {
  page.on('requestfailed', (req) => {
    const u = req.url();
    if (!isAssetUrl(u) && !/\/arcade\/havens-garden\//.test(u)) return;
    const failure = req.failure();
    bucket.push({
      url: u.replace(/^.*\/arcade\/havens-garden\//, ''),
      error: (failure && failure.errorText) || 'failed'
    });
  });
  page.on('response', (res) => {
    if (res.status() < 400) return;
    const u = res.url();
    if (!/\/arcade\/havens-garden\//.test(u)) return;
    bucket.push({
      url: u.replace(/^.*\/arcade\/havens-garden\//, ''),
      error: 'HTTP ' + res.status()
    });
  });
}

async function shot(page, name) {
  const file = path.join(OUT, name + '.png');
  await page.screenshot({ path: file, type: 'png' });
  fs.copyFileSync(file, path.join(ART, `ted-offline076-${PHASE}-${name}.png`));
  report.shots.push(name);
}

async function waitReady(page) {
  await page.waitForFunction(
    () => window.HavensGarden && HavensGarden.VER && window.Assets && Assets.ready
      && window.HGNursery && HGNursery.ready(),
    null, { timeout: 120000 }
  );
}

async function ensureSw(page) {
  await page.evaluate(async () => {
    if (!navigator.serviceWorker) return;
    const reg = await navigator.serviceWorker.getRegistration();
    if (reg && reg.waiting) {
      try { reg.waiting.postMessage({ type: 'SKIP_WAITING' }); } catch (e) {}
    }
    if (!navigator.serviceWorker.controller) {
      await new Promise((resolve) => {
        navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true });
        setTimeout(resolve, 12000);
      });
    }
  });
  // Wait until install precache has filled (shell ~70 + offline-manifest ~470)
  const minKeys = PHASE === 'after' ? 300 : 40;
  const deadline = Date.now() + 90000;
  while (Date.now() < deadline) {
    const n = await page.evaluate(async () => {
      const names = await caches.keys();
      let total = 0;
      for (const name of names) {
        if (name.indexOf('havens-garden') < 0) continue;
        total += (await (await caches.open(name)).keys()).length;
      }
      return total;
    });
    if (n >= minKeys) break;
    await page.waitForTimeout(1000);
  }
  await page.waitForTimeout(500);
}

async function seedPlayable(page) {
  await page.evaluate(() => {
    const EX = HavensGarden.SAVE.extras || (HavensGarden.SAVE.extras = {});
    EX.ghExpandStage = 3;
    EX.ghStarterSeeded = 1;
    EX.honey = 20;
    EX.marketBouquets = [{ id: 'bq1', kinds: ['daisy'] }];
    HavensGarden.SAVE.taughtHow = 1;
    HavensGarden.SAVE.outdoorUnlocked = 1;
    HavensGarden.SAVE.outdoorBeds = Array.from({ length: 12 }, (_, i) => (
      i < 4 ? { mix: ['daisy'], watered: 0, grown: 3, squash: 1, pendingGrow: 0, fromIndoor: 1 } : null
    ));
    HavensGarden.SAVE.beds = Array.from({ length: 16 }, (_, i) => (
      i < 4 ? { mix: ['tulip'], watered: 0, grown: 3, squash: 1, pendingGrow: 0 } : null
    ));
    if (HavensGarden.setBouquet) HavensGarden.setBouquet(['sunflower']);
    if (HavensGarden.syncGhExpandStage) HavensGarden.syncGhExpandStage();
    if (HavensGarden.persist) HavensGarden.persist();
  });
}

async function visitScreens(page, prefix) {
  for (const s of SCREENS) {
    await page.evaluate((id) => {
      const map = {
        home: () => HavensGarden.goTitleHome(),
        greenhouse: () => { HavensGarden.enterGreenhouse('look'); HavensGarden.forceGreenhouseInside(); },
        outdoor: () => {
          HavensGarden.enterGreenhouse('look');
          if (HavensGarden.forceGreenhouseOutdoor) HavensGarden.forceGreenhouseOutdoor();
        },
        runner: () => {
          if (HavensGarden.startRunner) HavensGarden.startRunner(false, { skipIntro: 1 });
          else if (HavensGarden.enterMode) HavensGarden.enterMode('run');
        },
        market: () => HavensGarden.enterMarket(),
        hive: () => HavensGarden.enterHive(),
        coloring: () => {
          if (HavensGarden.enterCbnMap) HavensGarden.enterCbnMap();
          else if (HavensGarden.enterMode) HavensGarden.enterMode('cbn');
        },
        bugbook: () => HavensGarden.enterBugBook(),
        badges: () => HavensGarden.enterBadgeBoard()
      };
      try { map[id] && map[id](); } catch (e) {}
    }, s.id);
    await page.waitForTimeout(900);
    // Warm scene assets while online
    if (prefix === 'online') {
      await page.evaluate(async (id) => {
        try {
          if (id === 'greenhouse' || id === 'outdoor') await Assets.ensureScene('greenhouse');
          if (id === 'runner') await Assets.ensureScene('runner');
          if (id === 'market') await Assets.ensureScene('shop');
          if (id === 'hive') await Assets.ensureScene('hive');
          if (id === 'coloring') await Assets.ensureScene('cbn');
          if (id === 'bugbook' || id === 'home') { /* core */ }
        } catch (e) {}
      }, s.id);
      await page.waitForTimeout(400);
    }
    await shot(page, `${prefix}-${s.id}`);
  }
}

try {
  const browser = await chromium.launch({
    headless: true,
    executablePath: chromePath,
    args: ['--no-sandbox', '--disable-dev-shm-usage']
  });
  const ctx = await browser.newContext({
    viewport: { width: 412, height: 915 },
    deviceScaleFactor: 2,
    serviceWorkers: 'allow'
  });
  const page = await ctx.newPage();
  // Do NOT disable SW — this proof needs it
  await page.addInitScript(() => {
    try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e) {}
  });

  const onlineBucket = [];
  trackFails(page, onlineBucket);

  await page.goto(`${BASE}/index.html?nosplash=1&t=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await waitReady(page);
  report.ver = await page.evaluate(() => HavensGarden.VER);

  // Reload so SW can take control after install
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 120000 });
  await waitReady(page);
  await ensureSw(page);

  // One more reload under controlling SW so install precache is active
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 120000 });
  await waitReady(page);
  await ensureSw(page);

  report.controlled = await page.evaluate(() => !!navigator.serviceWorker.controller);
  report.cacheKeys = await page.evaluate(async () => {
    const names = await caches.keys();
    let n = 0;
    for (const name of names) {
      if (name.indexOf('havens-garden') < 0) continue;
      const c = await caches.open(name);
      n += (await c.keys()).length;
    }
    return n;
  });

  await seedPlayable(page);
  // Online baseline shots — Home only first (Ted repro: one online visit, not every scene).
  // Full online gallery is taken AFTER offline so runtime cache does not hide precache gaps.
  await page.evaluate(() => HavensGarden.goTitleHome());
  await page.waitForTimeout(800);
  await shot(page, 'online-home');

  // Give install precache a moment (do NOT ensureScene greenhouse/runner yet)
  await page.waitForTimeout(1500);
  report.onlineFails = onlineBucket.slice();

  // ——— Offline (Ted: cut network after SW install, reload, then open scenes) ———
  const offlineBucket = [];
  page.removeAllListeners('requestfailed');
  page.removeAllListeners('response');
  trackFails(page, offlineBucket);

  await ctx.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {});
  try { await waitReady(page); } catch (e) {
    report.offlineReadyError = String(e && e.message);
  }
  await seedPlayable(page);
  await visitScreens(page, 'offline');
  report.offlineFails = offlineBucket.slice();

  // Online gallery for side-by-side (network back on)
  await ctx.setOffline(false);
  page.removeAllListeners('requestfailed');
  page.removeAllListeners('response');
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 120000 });
  await waitReady(page);
  await seedPlayable(page);
  await visitScreens(page, 'online');

  // Dedupe fails by url
  const uniq = (arr) => {
    const seen = new Set();
    return arr.filter((x) => {
      const k = x.url.split('?')[0] + '|' + x.error;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  };
  report.onlineFails = uniq(report.onlineFails);
  report.offlineFails = uniq(report.offlineFails);
  report.offlineFailCount = report.offlineFails.length;
  report.onlineFailCount = report.onlineFails.length;

  // Critical paths that must not fail offline
  const critical = [
    'assets/greenhouse-tiers/beds.json',
    'assets/greenhouse-tiers/home-tile.webp',
    'assets/greenhouse-tiers/tiers-1.webp',
    'assets/greenhouse-tiers/tiers-2.webp',
    'assets/greenhouse-tiers/tiers-3.webp',
    'assets/asset-layout.json',
    'assets/haven-kit/greenhouse/beds.json',
    'assets/haven-kit/greenhouse/greenhouse-bg.png',
    'assets/haven-kit/pots/pot-empty.png',
    'assets/runner/sky-day.png',
    'assets/runner/tex-grass.png'
  ];
  report.criticalOfflineFails = report.offlineFails.filter((f) =>
    critical.some((c) => f.url.split('?')[0].endsWith(c) || f.url.split('?')[0] === c)
  );
  report.ok = PHASE === 'before'
    ? true // before is diagnostic
    : report.criticalOfflineFails.length === 0 && !!report.ver;

  await browser.close();
} catch (e) {
  report.error = String(e && e.stack || e);
} finally {
  try { server.kill('SIGTERM'); } catch (e2) {}
}

fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
fs.copyFileSync(path.join(OUT, 'report.json'), path.join(ART, `ted-offline076-${PHASE}-report.json`));
console.log(JSON.stringify({
  phase: report.phase,
  ver: report.ver,
  controlled: report.controlled,
  cacheKeys: report.cacheKeys,
  offlineFailCount: report.offlineFailCount,
  criticalOfflineFails: report.criticalOfflineFails,
  offlineFailsSample: (report.offlineFails || []).slice(0, 40),
  ok: report.ok,
  error: report.error,
  shots: report.shots.length
}, null, 2));
process.exit(report.error ? 1 : 0);
