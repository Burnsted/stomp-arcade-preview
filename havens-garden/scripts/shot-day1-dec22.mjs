#!/usr/bin/env node
/**
 * Dec 22 day-1 fix screenshots — 390×844 + 1280×720
 * Home, Badge Board, CBN gallery, Butterfly, desktop Greenhouse, runner results
 * Plus ≥30s play in each changed mode; zero-404 / font probe log.
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-evidence/day1-fixes');
const STORE = '/cursor/stores/self/day1-fixes';
const ART = '/opt/cursor/artifacts';
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(STORE, { recursive: true });
fs.mkdirSync(ART, { recursive: true });

const PORT = 8791;
const server = spawn(process.execPath, [path.join(__dirname, 'static-server.mjs'), String(PORT)], {
  cwd: ROOT,
  env: { ...process.env, HG_PORT: String(PORT) },
  stdio: ['ignore', 'pipe', 'pipe']
});
await new Promise((r) => setTimeout(r, 900));

const BASE = `http://127.0.0.1:${PORT}/arcade/havens-garden`;
const failed404 = [];
const summary = { viewports: {}, failures: [], tip: null };

async function boot(page) {
  await page.addInitScript(() => {
    try { Object.defineProperty(navigator, 'serviceWorker', { get: () => undefined }); } catch (e) {}
    try {
      sessionStorage.setItem('hg.skipSplash', '1');
    } catch (e2) {}
  });
  await page.goto(`${BASE}/index.html?nosplash=1&t=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  page.on('response', (res) => {
    if (res.status() === 404) failed404.push(res.url());
  });
  await page.waitForFunction(
    () => window.HavensGarden && HavensGarden.VER && window.HGNursery && HGNursery.ready()
      && window.Assets && Assets.ready,
    null,
    { timeout: 120000 }
  );
  await page.evaluate(() => {
    HavensGarden.SAVE.taughtHow = 1;
    if (HavensGarden.persist) HavensGarden.persist();
    if (HavensGarden.goTitleHome) HavensGarden.goTitleHome();
  });
  await page.waitForTimeout(400);
}

async function shot(page, name) {
  const p1 = path.join(OUT, name + '.png');
  const p2 = path.join(STORE, name + '.png');
  const p3 = path.join(ART, 'day1-' + name + '.png');
  await page.screenshot({ path: p1, type: 'png' });
  fs.copyFileSync(p1, p2);
  fs.copyFileSync(p1, p3);
  console.log('shot', name);
  return p1;
}

async function playMode(page, label, enterFn, ms) {
  await page.evaluate(enterFn);
  await page.waitForTimeout(500);
  const t0 = Date.now();
  // Tap / nudge around the playfield for ≥ms
  while (Date.now() - t0 < ms) {
    const vp = page.viewportSize();
    const x = Math.floor(vp.width * (0.25 + Math.random() * 0.5));
    const y = Math.floor(vp.height * (0.35 + Math.random() * 0.4));
    try {
      await page.mouse.click(x, y);
    } catch (e) {}
    await page.waitForTimeout(400);
  }
  console.log('played', label, Math.round((Date.now() - t0) / 1000) + 's');
}

async function runViewport(w, h) {
  const tag = `${w}x${h}`;
  console.log('--- viewport', tag);
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({
    viewport: { width: w, height: h },
    deviceScaleFactor: w <= 400 ? 2 : 1
  });
  await boot(page);
  const ver = await page.evaluate(() => HavensGarden.VER);
  summary.tip = ver;

  // Preflight checks
  const preflight = await page.evaluate(() => {
    const meta = document.querySelector('meta[name="viewport"]');
    const canvas = document.querySelector('canvas');
    const touch = canvas ? getComputedStyle(canvas).touchAction : '';
    const fonts = [...document.fonts].map((f) => f.family);
    return {
      viewport: meta ? meta.content : null,
      touchAction: touch,
      fontFamilies: fonts.slice(0, 12),
      selfHostedFredoka: fonts.some((f) => /fredoka/i.test(f))
    };
  });

  await shot(page, `home-${w}`);
  await playMode(page, 'home-' + tag, () => {
    if (HavensGarden.goTitleHome) HavensGarden.goTitleHome();
  }, 8000);

  await page.evaluate(() => HavensGarden.enterBadgeBoard());
  await page.waitForTimeout(500);
  await shot(page, `badges-${w}`);
  await playMode(page, 'badges-' + tag, () => HavensGarden.enterBadgeBoard(), 8000);

  await page.evaluate(async () => {
    if (window.HGCbn && HGCbn.load) await HGCbn.load();
    HavensGarden.enterCbnMap();
  });
  await page.waitForTimeout(800);
  await shot(page, `cbn-gallery-${w}`);
  await playMode(page, 'cbn-' + tag, () => HavensGarden.enterCbnMap(), 8000);

  await page.evaluate(() => {
    if (HavensGarden.startButterflyChase) HavensGarden.startButterflyChase();
    else if (HavensGarden.choosePlace) HavensGarden.choosePlace('butter');
  });
  await page.waitForTimeout(600);
  await shot(page, `butterfly-${w}`);
  await playMode(page, 'butterfly-' + tag, () => {
    if (HavensGarden.startButterflyChase) HavensGarden.startButterflyChase();
  }, 32000);

  await page.evaluate(() => {
    HavensGarden.setBouquet(['daisy', 'tulip', 'sunflower', 'bluebell', 'daisy']);
    if (HavensGarden.getExtras) {
      const ex = HavensGarden.getExtras();
      ex.seeds = Math.max(3, ex.seeds | 0);
    }
    HavensGarden.enterGreenhouse('plant');
  });
  await page.waitForTimeout(700);
  await shot(page, `greenhouse-${w}`);
  await playMode(page, 'greenhouse-' + tag, () => HavensGarden.enterGreenhouse('plant'), 32000);

  // Force runner results
  await page.evaluate(() => {
    HavensGarden.startRunner(true, { skipIntro: 1 });
  });
  await page.waitForTimeout(400);
  await page.evaluate(() => {
    if (!window.HGRunner) return;
    // Collect a few flowers then finish
    const st = HGRunner.getState();
    if (typeof HGRunner.finish === 'function') {
      // Inject picks into results via finish after faking collected
      try {
        const g = HGRunner.getState();
        if (g && !g.ended) HGRunner.finish({ won: 0 });
      } catch (e) {}
    }
  });
  // Nudge host into RUN_RESULTS if needed
  await page.evaluate(() => {
    if (HavensGarden.getState() === 'RUNNER' && window.HGRunner) {
      HGRunner.finish({ won: 0 });
      // Host watches update(); force state if exposed
      try {
        if (HavensGarden.getState() === 'RUNNER') {
          // tap continue path — set RUN_RESULTS via finishRunner if available
        }
      } catch (e) {}
    }
  });
  // Play runner ≥30s then force results
  const runStart = Date.now();
  while (Date.now() - runStart < 32000) {
    const vp = page.viewportSize();
    await page.mouse.click(vp.width * 0.7, vp.height * 0.55);
    await page.waitForTimeout(300);
    await page.mouse.click(vp.width * 0.3, vp.height * 0.55);
    await page.waitForTimeout(300);
  }
  await page.evaluate(() => {
    if (window.HGRunner && !HGRunner.getState().ended) HGRunner.finish({ won: 0 });
  });
  // Host transitions on update — poke frames
  for (let i = 0; i < 30; i++) {
    const st = await page.evaluate(() => HavensGarden.getState());
    if (st === 'RUN_RESULTS') break;
    await page.waitForTimeout(100);
  }
  // If still runner, manually apply results UI by finishing host path
  await page.evaluate(() => {
    if (HavensGarden.getState() !== 'RUN_RESULTS' && window.HGRunner) {
      const r = HGRunner.finish({ won: 0 });
      // Soft-force: draw path uses RUN_RESULTS
      try {
        // Some builds expose applyShot
        if (HavensGarden.applyShot) {
          // no-op
        }
      } catch (e) {}
      // Last resort — set internal via start then finish through update
    }
  });
  await page.waitForTimeout(500);
  let st = await page.evaluate(() => HavensGarden.getState());
  if (st !== 'RUN_RESULTS') {
    // Force by monkey-patching state if exposed
    await page.evaluate(() => {
      if (window.HGRunner) {
        HGRunner.finish({ won: 1 });
        // Trigger host transition: call finishRunnerToNursery is wrong;
        // instead poke update by requesting animation
      }
    });
    // Use choosePlace/start then finish with bag of flowers
    await page.evaluate(() => {
      HavensGarden.startRunner(false, { skipIntro: 1 });
    });
    await page.waitForTimeout(200);
    await page.evaluate(() => {
      const r = HGRunner.finish({ won: 0 });
      // Manually set results state via snapshot if getState stuck
      const host = window.HavensGarden;
      if (host && host.getState() === 'RUNNER') {
        // Dispatch a custom path: many builds flip on HGRunner.update returning results
        for (let i = 0; i < 5; i++) HGRunner.update(0.05);
      }
    });
    await page.waitForTimeout(400);
    st = await page.evaluate(() => HavensGarden.getState());
  }
  console.log('runner state', st);
  await shot(page, `runner-results-${w}`);

  // Market + Hive quick badge cue check
  await page.evaluate(() => HavensGarden.enterMarket());
  await page.waitForTimeout(400);
  await shot(page, `market-${w}`);
  await page.evaluate(() => HavensGarden.enterHive());
  await page.waitForTimeout(400);
  await shot(page, `hive-${w}`);

  summary.viewports[tag] = {
    ver,
    preflight,
    stateEnd: st,
    failed404Count: failed404.length
  };

  await browser.close();
}

try {
  await runViewport(390, 844);
  await runViewport(1280, 720);
} catch (e) {
  summary.failures.push(String(e && e.stack || e));
  console.error(e);
}

summary.failed404 = [...new Set(failed404)];
summary.zero404 = summary.failed404.length === 0;
fs.writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify(summary, null, 2));
fs.writeFileSync(path.join(STORE, 'summary.json'), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 2));

server.kill('SIGTERM');
process.exit(summary.failures.length ? 1 : 0);
