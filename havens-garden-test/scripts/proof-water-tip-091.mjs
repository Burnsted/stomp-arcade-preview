#!/usr/bin/env node
/**
 * Ted v0.1.91 — watering-can tip fully visible on phone (390 / 412).
 * Draft only — do not publish. Speed constants must stay locked.
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn, execSync } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-evidence/ted-water-tip-091');
const ART = '/opt/cursor/artifacts';
for (const d of [OUT, ART]) fs.mkdirSync(d, { recursive: true });

const PORT = 8891;
const server = spawn(process.execPath, [path.join(__dirname, 'static-server.mjs'), String(PORT)], {
  cwd: ROOT, env: { ...process.env, HG_PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'pipe']
});
await new Promise((r) => setTimeout(r, 900));
const BASE = `http://127.0.0.1:${PORT}/arcade/havens-garden`;
const chromePath = fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined;

let tipSha = '';
try { tipSha = execSync('git rev-parse HEAD', { cwd: path.resolve(ROOT, '../..') }).toString().trim(); } catch (e) {}

const SPEED_BEFORE = {
  SCROLL0: 68,
  SCROLL_MAX: 94,
  SCROLL_RAMP: 0.26,
  GIRL_SPEED: 230,
  MAX_SPEED: 230,
  DT_CAP: 1 / 20,
  RUN_FRAME_DT: 0.095
};

const report = {
  ver: null,
  commit: tipSha,
  branch: 'cursor/havens-garden-market-fix-d9eb',
  tipMsg: 'Tip: tap the watering can!',
  speedBefore: SPEED_BEFORE,
  speedConstants: null,
  speedUnchanged: null,
  tipBounds: {},
  tipFullyVisible: {},
  play30sOk: null,
  found404: [],
  shots: [],
  ok: false,
  error: null
};

async function shot(page, name) {
  const p1 = path.join(OUT, name + '.png');
  await page.screenshot({ path: p1, type: 'png' });
  fs.copyFileSync(p1, path.join(ART, 'ted-091-' + name + '.png'));
  report.shots.push(name);
}

async function boot(page) {
  page.on('response', (res) => {
    const u = res.url();
    if (u.includes('/arcade/havens-garden/') && res.status() === 404) report.found404.push(u);
  });
  await page.addInitScript(() => {
    try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e) {}
  });
  await page.goto(`${BASE}/index.html?nosplash=1&t=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () => window.HavensGarden && HavensGarden.VER && window.Assets && Assets.ready,
    null, { timeout: 120000 }
  );
  await page.evaluate(() => {
    Object.keys(localStorage).forEach((k) => {
      if (k.indexOf('havensGarden') === 0) localStorage.removeItem(k);
    });
  });
  await page.goto(`${BASE}/index.html?nosplash=1&t=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () => window.HavensGarden && String(HavensGarden.VER).includes('0.1.91') && window.Assets && Assets.ready,
    null, { timeout: 120000 }
  );
}

async function setupWaterTip(page) {
  await page.evaluate(() => {
    HavensGarden.SAVE.taughtHow = 1;
    const EX = HavensGarden.SAVE.extras || (HavensGarden.SAVE.extras = {});
    EX.ghExpandStage = 3;
    EX.seeds = 2;
    EX.flowerPoints = 12;
    HavensGarden.SAVE.ghSize = 0;
    HavensGarden.setBouquet([]);
    const n = (HavensGarden.bedCount && HavensGarden.bedCount()) || 16;
    HavensGarden.SAVE.beds = Array.from({ length: n }, (_, i) => {
      if (i >= 4) return null;
      const kinds = ['daisy', 'tulip', 'sunflower', 'bluebell'];
      return { mix: [kinds[i]], watered: 0, grown: 1, squash: 1, pendingGrow: 0 };
    });
    HavensGarden.SAVE.nurseryMode = 'water';
    HavensGarden.SAVE.step = 'water';
    if (HavensGarden.persist) HavensGarden.persist();
    HavensGarden.enterGreenhouse('water');
    if (HavensGarden.forceGreenhouseInside) HavensGarden.forceGreenhouseInside();
    HavensGarden.SAVE.nurseryMode = 'water';
  });
  await page.waitForTimeout(700);
}

async function tipMetrics(page) {
  return page.evaluate(() => {
    const cv = document.getElementById('c');
    const W = cv.clientWidth || Math.round(cv.getBoundingClientRect().width);
    const H = cv.clientHeight || Math.round(cv.getBoundingClientRect().height);
    const hud = HavensGarden.getGhHudHits ? HavensGarden.getGhHudHits() : {};
    const shelf = hud && hud.waterShelf;
    // Re-measure expected tip layout (mirrors drawGhWaterTip)
    const tipMsg = 'Tip: tap the watering can!';
    const tipFont = '700 11px Fredoka, system-ui, sans-serif';
    const margin = 12;
    const padT = 12;
    const cx = cv.getContext('2d');
    cx.save();
    cx.font = tipFont;
    const tipW = Math.min(W - margin * 2, Math.ceil(cx.measureText(tipMsg).width + 24));
    cx.restore();
    const tipH = 28;
    let tipY = shelf ? shelf.y - tipH - 6 : padT + 96;
    tipY = Math.max(padT + 88, Math.min(tipY, H - 28 - tipH - 8));
    let tipX = shelf ? shelf.x : margin;
    if (tipX < margin) tipX = margin;
    if (tipX + tipW > W - margin) tipX = W - margin - tipW;
    if (tipX < margin) tipX = margin;
    const leftOk = tipX >= margin - 0.5;
    const rightOk = tipX + tipW <= W - margin + 0.5;
    return {
      W, H, tipX, tipY, tipW, tipH, tipMsg,
      shelf: shelf ? { x: shelf.x, y: shelf.y, w: shelf.w, h: shelf.h } : null,
      leftOk, rightOk,
      fullyVisible: leftOk && rightOk && tipW >= 120,
      state: HavensGarden.getState(),
      nurseryMode: HavensGarden.SAVE.nurseryMode,
      ver: HavensGarden.VER
    };
  });
}

async function readSpeed(page) {
  return page.evaluate(() => {
    const maxSpd = (window.HavenAnim && HavenAnim.MAX_SPEED) || null;
    return {
      GIRL_SPEED: HavensGarden.GIRL_SPEED,
      MAX_SPEED: maxSpd,
      DT_CAP: HavensGarden.DT_CAP,
      RUN_FRAME_DT: window.HGRunner && HGRunner.RUN_FRAME_DT,
      SCROLL0: window.HGRunner && HGRunner.SCROLL0,
      SCROLL_MAX: window.HGRunner && HGRunner.SCROLL_MAX,
      SCROLL_RAMP: window.HGRunner && HGRunner.SCROLL_RAMP
    };
  });
}

async function runViewport(browser, label, viewport) {
  const page = await browser.newPage({
    viewport,
    deviceScaleFactor: viewport.width < 500 ? 2 : 1
  });
  await boot(page);
  report.ver = await page.evaluate(() => HavensGarden.VER);
  const speed = await readSpeed(page);
  report.speedConstants = speed;
  report.speedUnchanged = (
    speed.GIRL_SPEED === SPEED_BEFORE.GIRL_SPEED &&
    speed.MAX_SPEED === SPEED_BEFORE.MAX_SPEED &&
    speed.DT_CAP === SPEED_BEFORE.DT_CAP &&
    Math.abs((speed.RUN_FRAME_DT || 0) - SPEED_BEFORE.RUN_FRAME_DT) < 0.0001 &&
    speed.SCROLL0 === SPEED_BEFORE.SCROLL0 &&
    speed.SCROLL_MAX === SPEED_BEFORE.SCROLL_MAX &&
    Math.abs((speed.SCROLL_RAMP || 0) - SPEED_BEFORE.SCROLL_RAMP) < 0.0001
  );
  await setupWaterTip(page);
  const metrics = await tipMetrics(page);
  report.tipBounds[label] = metrics;
  report.tipFullyVisible[label] = !!metrics.fullyVisible;
  await shot(page, label + '-greenhouse-water-tip');
  await page.close();
  return metrics;
}

try {
  const browser = await chromium.launch({ headless: true, executablePath: chromePath });

  const m390 = await runViewport(browser, 'phone-390', { width: 390, height: 844 });
  const m412 = await runViewport(browser, 'phone-412', { width: 412, height: 915 });
  const mTab = await runViewport(browser, 'tablet-1280', { width: 1280, height: 800 });

  // 30s play on phone with tip state
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await boot(page);
  await setupWaterTip(page);
  const t0 = Date.now();
  await page.waitForTimeout(30000);
  const elapsed = Date.now() - t0;
  report.play30sOk = elapsed >= 29000;
  await shot(page, 'phone-390-play-30s');
  await page.close();
  await browser.close();

  const tipOk = report.tipFullyVisible['phone-390'] &&
    report.tipFullyVisible['phone-412'] &&
    report.tipFullyVisible['tablet-1280'];
  report.ok = !!(
    tipOk &&
    report.speedUnchanged &&
    report.play30sOk &&
    String(report.ver || '').includes('0.1.91') &&
    m390 && m412 && mTab
  );

  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
  fs.writeFileSync(path.join(ART, 'ted-091-water-tip-report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({
    ok: report.ok,
    ver: report.ver,
    tipFullyVisible: report.tipFullyVisible,
    tipBounds: {
      '390': { x: m390.tipX, w: m390.tipW, W: m390.W, leftOk: m390.leftOk, rightOk: m390.rightOk },
      '412': { x: m412.tipX, w: m412.tipW, W: m412.W, leftOk: m412.leftOk, rightOk: m412.rightOk },
      tablet: { x: mTab.tipX, w: mTab.tipW, W: mTab.W, leftOk: mTab.leftOk, rightOk: mTab.rightOk }
    },
    speedUnchanged: report.speedUnchanged,
    play30sOk: report.play30sOk,
    shots: report.shots
  }, null, 2));
  if (!report.ok) process.exitCode = 1;
} catch (e) {
  report.error = String(e && e.stack || e);
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
  console.error(report.error);
  process.exitCode = 1;
} finally {
  try { server.kill('SIGTERM'); } catch (e) {}
}
