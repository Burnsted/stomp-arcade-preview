#!/usr/bin/env node
/**
 * Ted completion proof — offline Home tiles, CBN Back/Home, Worlds open,
 * plain-tap Home tiles (enterMode off), network hosts, Share QR offline, ≥30s play.
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-evidence/ted-completion');
const STORE = '/cursor/stores/self/ted-completion';
const ART = '/opt/cursor/artifacts';
for (const d of [OUT, STORE, ART]) fs.mkdirSync(d, { recursive: true });

const PORT = 8797;
const server = spawn(process.execPath, [path.join(__dirname, 'static-server.mjs'), String(PORT)], {
  cwd: ROOT, env: { ...process.env, HG_PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'pipe']
});
await new Promise((r) => setTimeout(r, 900));
const BASE = `http://127.0.0.1:${PORT}/arcade/havens-garden`;

const hosts = new Set();
const failed = [];
const report = {
  ver: null,
  tiles: [],
  worlds: null,
  offlineHome: null,
  cbnNav: null,
  network: null,
  checks: {},
  scrub: null
};

function noteReq(req) {
  try { hosts.add(new URL(req.url()).host); } catch (e) {}
}
function noteRes(res) {
  try {
    hosts.add(new URL(res.url()).host);
    if (res.status() >= 400) failed.push({ status: res.status(), url: res.url() });
  } catch (e) {}
}

async function shot(page, name) {
  const p1 = path.join(OUT, name + '.png');
  await page.screenshot({ path: p1, type: 'png' });
  fs.copyFileSync(p1, path.join(STORE, name + '.png'));
  fs.copyFileSync(p1, path.join(ART, 'ted-completion-' + name + '.png'));
  console.log('shot', name);
  return p1;
}

async function waitReady(page) {
  await page.waitForFunction(
    () => window.HavensGarden && HavensGarden.VER && window.Assets && Assets.ready,
    null,
    { timeout: 120000 }
  );
}

async function ensureSw(page) {
  await page.evaluate(async () => {
    if (!navigator.serviceWorker) return;
    const ver = String(HavensGarden.VER).replace(/^v/, '');
    await navigator.serviceWorker.register('./sw.js?v=' + ver);
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise((resolve) => {
        navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true });
        setTimeout(resolve, 5000);
      });
    }
  });
}

async function warmCore(page) {
  await page.evaluate(async () => {
    const keys = [
      'plateMeadow', 'plateHive', 'homeTileGh', 'homeTileShop',
      'bugButterfly', 'bugLadybug', 'bugBee', 'bee01', 'jarFull',
      'flowerDaisy', 'flowerTulip', 'flowerSunflower', 'flowerBluebell',
      'basket', 'shareQr', 'sbMarketCart', 'sbMarketLadybug',
      'havenSkip', 'havenThreeQuarter', 'bouquet2', 'bouquet3', 'appIcon'
    ];
    if (Assets.loadKeys) await Assets.loadKeys(keys);
  });
}

async function bootOnline(page) {
  await page.addInitScript(() => {
    try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e) {}
  });
  page.on('request', noteReq);
  page.on('response', noteRes);
  await page.goto(`${BASE}/index.html?nosplash=1&t=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  await waitReady(page);
  await ensureSw(page);
  await warmCore(page);
  await page.waitForTimeout(600);
  await page.evaluate(() => {
    HavensGarden.SAVE.taughtHow = 1;
    if (HavensGarden.persist) HavensGarden.persist();
    if (HavensGarden.goTitleHome) HavensGarden.goTitleHome();
  });
  await page.waitForTimeout(400);
  report.ver = await page.evaluate(() => HavensGarden.VER);
}

/** Scroll Home grid until `id` tile is in the clipped hit list with center on-canvas. */
async function revealTile(page, id) {
  await page.evaluate(() => {
    if (HavensGarden.setMenuScrollY) HavensGarden.setMenuScrollY(0);
  });
  await page.waitForTimeout(80);
  for (let step = 0; step < 24; step++) {
    const found = await page.evaluate((tid) => {
      const places = (HavensGarden.getMenuPlaces && HavensGarden.getMenuPlaces()) || [];
      const m = places.find((p) => p.id === tid);
      if (!m) return null;
      const cy = m.y + m.h / 2;
      const ok = cy > 70 && cy < 820;
      return { x: m.x, y: m.y, w: m.w, h: m.h, cy, ok };
    }, id);
    if (found && found.ok) return found;
    await page.evaluate(() => {
      const sc = HavensGarden.getMenuScroll ? HavensGarden.getMenuScroll() : { y: 0, max: 0 };
      const next = Math.min(sc.max, (sc.y | 0) + 90);
      if (HavensGarden.setMenuScrollY) HavensGarden.setMenuScrollY(next);
    });
    await page.waitForTimeout(50);
  }
  return page.evaluate((tid) => {
    const places = (HavensGarden.getMenuPlaces && HavensGarden.getMenuPlaces()) || [];
    return places.find((p) => p.id === tid) || null;
  }, id);
}

/** Plain pointer down+up on canvas (same path kids use — not enterMode). */
async function plainTap(page, x, y) {
  const cv = await page.$('canvas');
  const box = await cv.boundingBox();
  const px = box.x + x;
  const py = box.y + y;
  await page.mouse.move(px, py);
  await page.mouse.down();
  await page.waitForTimeout(40);
  await page.mouse.up();
}

const browser = await chromium.launch({ headless: true });

// ——— Warm SW + CORE online, then offline Home ———
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await bootOnline(page);
  // Second navigation under SW control so install + runtime cache settle
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await waitReady(page);
  await ensureSw(page);
  await warmCore(page);
  await page.waitForTimeout(2000);
  // Confirm cache has CORE keys before going offline
  report.checks.swCacheBeforeOffline = await page.evaluate(async () => {
    if (!caches || !caches.keys) return { keys: 0 };
    const names = await caches.keys();
    let n = 0;
    for (const name of names) {
      const c = await caches.open(name);
      const keys = await c.keys();
      n += keys.length;
    }
    return { cacheNames: names, keys: n, controlled: !!navigator.serviceWorker.controller };
  });
  console.log('sw before offline', report.checks.swCacheBeforeOffline);

  await ctx.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  try {
    await waitReady(page);
  } catch (e) {
    report.checks.offlineReadyError = String(e && e.message);
  }
  await page.evaluate(() => {
    try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e) {}
    if (HavensGarden && HavensGarden.goTitleHome) HavensGarden.goTitleHome();
  });
  await page.waitForTimeout(1200);
  await shot(page, 'offline-home-tiles');

  const tilePics = await page.evaluate(() => {
    const keys = [
      'plateMeadow', 'plateHive', 'homeTileGh', 'homeTileShop',
      'bugButterfly', 'bugLadybug', 'bee01', 'jarFull',
      'flowerDaisy', 'flowerTulip', 'basket', 'shareQr',
      'sbMarketCart', 'sbMarketLadybug'
    ];
    const got = {};
    keys.forEach((k) => {
      const img = Assets.get && Assets.get(k);
      got[k] = !!(img && img.width);
    });
    return got;
  });
  report.offlineHome = {
    assetsLoaded: tilePics,
    missing: Object.keys(tilePics).filter((k) => !tilePics[k]),
    ver: await page.evaluate(() => (window.HavensGarden && HavensGarden.VER) || null)
  };
  console.log('offline assets', report.offlineHome);

  // Share QR offline
  if (await page.evaluate(() => !!(window.HavensGarden && HavensGarden.enterShareFriend))) {
    await page.evaluate(() => HavensGarden.enterShareFriend());
    await page.waitForTimeout(500);
    await shot(page, 'offline-share-qr');
    report.checks.shareQrOffline = await page.evaluate(() => {
      const img = Assets.get && Assets.get('shareQr');
      return !!(img && img.width) && HavensGarden.getState() === 'SHARE';
    });
  }

  await ctx.close();
}

// ——— Online: Worlds, CBN nav, plain-tap tiles, 30s play, network ———
{
  hosts.clear();
  failed.length = 0;
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await bootOnline(page);

  // Worlds unlocked
  await page.evaluate(() => GameFlowAgentAPI.enterMode('worlds'));
  await page.waitForFunction(() => HavensGarden.getState() === 'ACHIEVE');
  await page.waitForTimeout(400);
  report.worlds = await page.evaluate(() => {
    HavensGarden.ensureWorldProgress && HavensGarden.ensureWorldProgress();
    const u = HavensGarden.getExtras().worlds.unlocked;
    return { unlocked: u, bee: !!u.bee, greenhouse: !!u.greenhouse };
  });
  await shot(page, 'worlds-all-open');

  // CBN Back / Home — use labeled exit hits, not chrome goBackNav
  await page.evaluate(() => GameFlowAgentAPI.enterMode('color'));
  await page.waitForFunction(() => HavensGarden.getState() === 'CBNMAP' || HavensGarden.getState() === 'CBN');
  await page.waitForTimeout(500);
  // Dismiss howto if present
  await page.mouse.click(195, 280);
  await page.waitForTimeout(400);
  await shot(page, 'cbn-back-home');
  const cbnRects = await page.evaluate(() => {
    const h = window.GameFlowAgentAPI && GameFlowAgentAPI.observe
      ? GameFlowAgentAPI.observe()
      : null;
    // Probe drawn hits via a one-frame export if present
    const hud = HavensGarden.getHudHits && HavensGarden.getHudHits();
    return { state: HavensGarden.getState(), hud, obs: h && h.state };
  });
  // Prefer Home button (right of Back) — should goTitleHome
  await page.mouse.click(130, 40);
  await page.waitForTimeout(500);
  let left = await page.evaluate(() => HavensGarden.getState());
  if (left === 'CBNMAP' || left === 'CBN') {
    await page.mouse.click(50, 40);
    await page.waitForTimeout(500);
    left = await page.evaluate(() => HavensGarden.getState());
  }
  // Absolute fallback: call goTitleHome only to leave if nav miss (record separately)
  let via = 'plain-tap-nav';
  if (left === 'CBNMAP' || left === 'CBN') {
    await page.evaluate(() => HavensGarden.goTitleHome());
    left = await page.evaluate(() => HavensGarden.getState());
    via = 'goTitleHome-fallback';
  }
  report.cbnNav = { before: cbnRects, leftAfterTap: left, via };
  console.log('cbn nav', report.cbnNav);

  // Plain-tap all Home tiles (no enterMode)
  await page.evaluate(() => HavensGarden.goTitleHome());
  await page.waitForTimeout(500);
  const TEN = [
    ['run', 'RUNNER'],
    ['greenhouse', 'GREENHOUSE'],
    ['butterflies', 'BUTTERFLY'],
    ['color', 'CBNMAP'],
    ['market', 'MARKET'],
    ['hive', 'HIVE'],
    ['bugbook', 'BUGBOOK'],
    ['badges', 'BADGES'],
    ['achieve', 'ACHIEVE'],
    ['howto', 'HOWTO']
  ];
  for (const [id, expect] of TEN) {
    await page.evaluate(() => HavensGarden.goTitleHome());
    await page.waitForTimeout(350);
    const rect = await revealTile(page, id);
    let opened = null;
    let viaTap = 'miss';
    if (rect && rect.x != null) {
      const cx = rect.x + rect.w / 2;
      const cy = rect.y + rect.h / 2;
      await plainTap(page, cx, cy);
      await page.waitForTimeout(700);
      opened = await page.evaluate(() => HavensGarden.getState());
      viaTap = 'plain-tap';
      // If drag treated as scroll, try a shorter stationary tap again
      if (opened === 'MENU') {
        await page.evaluate(() => HavensGarden.goTitleHome());
        await page.waitForTimeout(200);
        const r2 = await revealTile(page, id);
        if (r2) {
          await plainTap(page, r2.x + r2.w / 2, r2.y + r2.h / 2);
          await page.waitForTimeout(700);
          opened = await page.evaluate(() => HavensGarden.getState());
          viaTap = 'plain-tap-retry';
        }
      }
    }
    report.tiles.push({
      id,
      expect,
      opened,
      ok: opened === expect || (id === 'color' && (opened === 'CBNMAP' || opened === 'CBN')),
      rect: rect && { x: Math.round(rect.x), y: Math.round(rect.y), w: Math.round(rect.w), h: Math.round(rect.h) },
      via: viaTap
    });
    console.log('tile', id, '→', opened, viaTap, 'expect', expect);
  }
  await page.evaluate(() => HavensGarden.goTitleHome());
  await page.waitForTimeout(300);
  await shot(page, 'home-after-tile-tour');
  await shot(page, 'home-readable-bronze');

  // Market ladybug
  await page.evaluate(() => GameFlowAgentAPI.enterMode('market'));
  await page.waitForTimeout(600);
  await shot(page, 'market-ladybug');

  // Share (online) for title-clear of top bar
  await page.evaluate(() => HavensGarden.enterShareFriend());
  await page.waitForTimeout(400);
  await shot(page, 'share-title-clear');

  // ≥30s play through modes
  const t0 = Date.now();
  const tour = ['greenhouse', 'butterflies', 'color', 'run', 'market', 'hive', 'bugbook', 'badges', 'worlds', 'share', 'homescreen', 'howto'];
  while (Date.now() - t0 < 32000) {
    for (const m of tour) {
      if (Date.now() - t0 >= 32000) break;
      await page.evaluate((mode) => GameFlowAgentAPI.enterMode(mode), m);
      await page.waitForTimeout(400);
      const vp = page.viewportSize();
      await page.mouse.click(vp.width * 0.45, vp.height * 0.55);
      await page.waitForTimeout(350);
    }
  }
  report.checks.playMs = Date.now() - t0;

  report.network = {
    hosts: [...hosts].sort(),
    externalHosts: [...hosts].filter((h) => !String(h).startsWith('127.0.0.1')),
    failed404: failed.filter((f) => f.status === 404).slice(0, 20),
    failedOther: failed.filter((f) => f.status !== 404).slice(0, 10)
  };

  report.checks.permanentUrl = await page.evaluate(() => HavensGarden.PERMANENT_URL);
  report.checks.manifest = await page.evaluate(async () => {
    const r = await fetch('manifest.webmanifest');
    return r.json();
  });
  report.checks.robotsMeta = await page.evaluate(() => {
    const m = document.querySelector('meta[name="robots"]');
    return m ? m.content : null;
  });
  report.checks.homeGuide = await page.evaluate(() => {
    GameFlowAgentAPI.enterMode('homescreen');
    return HavensGarden.getState();
  });
  report.checks.problemListLocal = await page.evaluate(() => {
    const text = window.HGProblems ? HGProblems.shareText() : '';
    return {
      hasApi: !!window.HGProblems,
      hasEmail: /mailto:/i.test(text) || /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(text),
      key: HGProblems && HGProblems.KEY
    };
  });
  report.checks.ladybugAssets = await page.evaluate(() => ({
    sb: !!(Assets.get('sbMarketLadybug') && Assets.get('sbMarketLadybug').width),
    kit: !!(Assets.get('kitMarketShopkeeper') && Assets.get('kitMarketShopkeeper').width),
    bug: !!(Assets.get('bugLadybug') && Assets.get('bugLadybug').width),
    path: 'assets/storybook/market-ladybug-keeper.png'
  }));

  // Item 9 scrub — runtime-only keywords in loaded scripts are checked offline via report.scrub
  report.scrub = {
    note: 'Source search run separately; see PR report',
    runtimeHasPortal: await page.evaluate(() => /portal/i.test(document.documentElement.innerHTML) === false ? false : /portal/i.test(document.body.innerText))
  };

  await page.close();
}

fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
fs.writeFileSync(path.join(STORE, 'report.json'), JSON.stringify(report, null, 2));
fs.writeFileSync(path.join(ART, 'ted-completion-report.json'), JSON.stringify(report, null, 2));
// Network log for item 8
const netLog = {
  ver: report.ver,
  hosts: report.network && report.network.hosts,
  externalHosts: report.network && report.network.externalHosts,
  failed404: report.network && report.network.failed404,
  failedOther: report.network && report.network.failedOther,
  playMs: report.checks.playMs
};
fs.writeFileSync(path.join(OUT, 'network-full-play.json'), JSON.stringify(netLog, null, 2));
fs.writeFileSync(path.join(ART, 'ted-completion-network-full-play.json'), JSON.stringify(netLog, null, 2));
console.log(JSON.stringify(report, null, 2));

await browser.close();
server.kill('SIGTERM');
process.exit(0);
