#!/usr/bin/env node
/**
 * Ted v0.1.80 — finished Color Book page stays until "Next picture".
 * Phone + tablet: right after last fill, ~2s later (still same), after Next tap.
 * Reload on a finished page must not auto-advance.
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-evidence/ted-cbn-next-080');
const ART = '/opt/cursor/artifacts';
for (const d of [OUT, ART]) fs.mkdirSync(d, { recursive: true });

const PORT = 8881;
const server = spawn(process.execPath, [path.join(__dirname, 'static-server.mjs'), String(PORT)], {
  cwd: ROOT, env: { ...process.env, HG_PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'pipe']
});
await new Promise((r) => setTimeout(r, 900));
const BASE = `http://127.0.0.1:${PORT}/arcade/havens-garden`;
const chromePath = fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined;

const report = { ver: null, cases: {}, ok: false, error: null, shots: [] };

async function shot(page, name) {
  const p1 = path.join(OUT, name + '.png');
  await page.screenshot({ path: p1, type: 'png' });
  fs.copyFileSync(p1, path.join(ART, 'ted-cbn080-' + name + '.png'));
  report.shots.push(name);
}

async function boot(page) {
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
    () => window.HavensGarden && HavensGarden.VER && window.Assets && Assets.ready,
    null, { timeout: 120000 }
  );
  report.ver = await page.evaluate(() => HavensGarden.VER);
  await page.evaluate(() => {
    HavensGarden.SAVE.taughtHow = 1;
    if (HavensGarden.persist) HavensGarden.persist();
    HavensGarden.goTitleHome();
  });
  await page.waitForTimeout(300);
}

function daisyIdx(page) {
  return page.evaluate(() => {
    const pages = HGSystems.CBN_PAGES || [];
    const i = pages.findIndex((p) => (p.stem || p.id) === 'page-13-one-daisy');
    return i >= 0 ? i : 0;
  });
}

async function openFinishedDaisy(page) {
  const idx = await daisyIdx(page);
  await page.evaluate((i) => {
    HavensGarden.openCbnPage(i);
    HavensGarden.debugCompleteCbnPage(i);
  }, idx);
  await page.waitForTimeout(500);
  return idx;
}

function snap(page) {
  return page.evaluate(() => {
    const ex = HavensGarden.SAVE.extras || {};
    const page = (HGSystems.CBN_PAGES || [])[ex.cbnPage | 0];
    const ui = HavensGarden.getCbnPageUi ? HavensGarden.getCbnPageUi() : {};
    return {
      state: HavensGarden.getState(),
      ver: HavensGarden.VER,
      cbnPage: ex.cbnPage | 0,
      pageId: page && page.id,
      stem: page && (page.stem || page.id),
      done: page ? (ex.cbnDone || []).indexOf(page.id) >= 0 : false,
      hasNextPicture: !!(ui && ui.nextPicture),
      paletteCount: ui && ui.paletteCount,
      nextHit: ui && ui.nextPicture
    };
  });
}

async function runDevice(browser, label, viewport) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 2 });
  await boot(page);
  const idx = await openFinishedDaisy(page);

  const afterFill = await snap(page);
  await shot(page, `${label}-01-right-after-fill`);
  await page.waitForTimeout(2000);
  const afterWait = await snap(page);
  await shot(page, `${label}-02-two-seconds-later`);

  // Tap Next picture
  const nextHit = await page.evaluate(() => {
    const ui = HavensGarden.getCbnPageUi && HavensGarden.getCbnPageUi();
    const r = ui && ui.nextPicture;
    if (!r) return null;
    return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
  });
  if (!nextHit) throw new Error(label + ': missing Next picture hit');
  await page.mouse.click(nextHit.x, nextHit.y);
  await page.waitForTimeout(700);
  const afterNext = await snap(page);
  await shot(page, `${label}-03-after-next-picture`);

  // Reload on finished page — must not skip ahead
  await page.evaluate((i) => {
    HavensGarden.openCbnPage(i);
    HavensGarden.debugCompleteCbnPage(i);
    if (HavensGarden.persist) HavensGarden.persist();
  }, idx);
  await page.waitForTimeout(400);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () => window.HavensGarden && HavensGarden.VER && window.Assets && Assets.ready,
    null, { timeout: 120000 }
  );
  await page.waitForTimeout(500);
  // Re-enter the finished daisy (resume may land on title; open explicitly)
  await page.evaluate((i) => {
    HavensGarden.SAVE.taughtHow = 1;
    HavensGarden.openCbnPage(i);
  }, idx);
  await page.waitForTimeout(500);
  const afterReloadOpen = await snap(page);
  await page.waitForTimeout(2000);
  const afterReloadWait = await snap(page);
  await shot(page, `${label}-04-reload-finished-stays`);

  report.cases[label] = {
    afterFill, afterWait, afterNext, afterReloadOpen, afterReloadWait,
    stayedAfterWait: afterWait.pageId === afterFill.pageId && afterWait.hasNextPicture,
    advancedOnNext: afterNext.cbnPage === (afterFill.cbnPage | 0) + 1,
    reloadStayed: afterReloadWait.pageId === afterReloadOpen.pageId
      && afterReloadWait.hasNextPicture
      && afterReloadWait.cbnPage === idx
  };
  await page.close();
}

const browser = await chromium.launch({
  headless: true,
  executablePath: chromePath
});

try {
  await runDevice(browser, 'phone', { width: 390, height: 844 });
  await runDevice(browser, 'tablet', { width: 768, height: 1024 });

  const phone = report.cases.phone;
  const tablet = report.cases.tablet;
  report.ok = !!(
    report.ver && String(report.ver).includes('0.1.80')
    && phone && phone.stayedAfterWait && phone.advancedOnNext && phone.reloadStayed
    && tablet && tablet.stayedAfterWait && tablet.advancedOnNext && tablet.reloadStayed
  );
  if (!report.ok) {
    report.error = 'One or more Next-picture checks failed';
  }
} catch (e) {
  report.error = String(e && e.stack || e);
  report.ok = false;
} finally {
  await browser.close();
  server.kill('SIGTERM');
}

fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
fs.writeFileSync(path.join(ART, 'ted-cbn080-report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
process.exit(report.ok ? 0 : 1);
