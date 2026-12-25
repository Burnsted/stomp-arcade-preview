#!/usr/bin/env node
/**
 * Ted v0.1.81 — real-tap Color Book proof (no debugCompleteCbnPage).
 * Open daisy, wait for mask, color every region by swatch + region tap.
 * Screenshots: after last tap, ~2s later, after Next picture, after reload.
 * Phone + tablet. Asserts fill canvas used the mask (not fallback dots).
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-evidence/ted-cbn-next-081');
const ART = '/opt/cursor/artifacts';
for (const d of [OUT, ART]) fs.mkdirSync(d, { recursive: true });

const PORT = 8882;
const server = spawn(process.execPath, [path.join(__dirname, 'static-server.mjs'), String(PORT)], {
  cwd: ROOT, env: { ...process.env, HG_PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'pipe']
});
await new Promise((r) => setTimeout(r, 900));
const BASE = `http://127.0.0.1:${PORT}/arcade/havens-garden`;
const chromePath = fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined;

const report = { ver: null, cases: {}, ok: false, error: null, shots: [] };
const ART_CROP = 0.82;

async function shot(page, name) {
  const p1 = path.join(OUT, name + '.png');
  await page.screenshot({ path: p1, type: 'png' });
  fs.copyFileSync(p1, path.join(ART, 'ted-cbn081-' + name + '.png'));
  report.shots.push(name);
}

async function tapCanvas(page, x, y) {
  // Game coords are logical W×H (ptr uses W/r.width). CSS size == W×H; buffer is W*dpr.
  await page.evaluate(({ x, y }) => {
    const cv = document.getElementById('c') || document.querySelector('canvas');
    const r = cv.getBoundingClientRect();
    const sx = r.width / (cv.clientWidth || r.width);
    const sy = r.height / (cv.clientHeight || r.height);
    const clientX = r.left + x * sx;
    const clientY = r.top + y * sy;
    const opts = { clientX, clientY, bubbles: true, pointerId: 1, pointerType: 'touch', cancelable: true };
    cv.dispatchEvent(new PointerEvent('pointerdown', { ...opts, buttons: 1 }));
    cv.dispatchEvent(new PointerEvent('pointerup', { ...opts, buttons: 0 }));
  }, { x, y });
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

async function openDaisyWaitMask(page) {
  const idx = await daisyIdx(page);
  await page.evaluate(async (i) => {
    const page = HGSystems.CBN_PAGES[i];
    const stem = page.stem || page.id;
    HavensGarden.openCbnPage(i);
    await Assets.ensureCbnPage(stem);
  }, idx);
  await page.waitForFunction((i) => {
    const page = HGSystems.CBN_PAGES[i];
    const stem = page.stem || page.id;
    const mask = Assets.cbnMask && Assets.cbnMask(stem);
    return !!(mask && (mask.naturalWidth || mask.width));
  }, idx, { timeout: 60000 });
  await page.waitForTimeout(400);
  // Force a draw tick so page box / palette hits exist
  await page.waitForFunction(() => {
    const ui = HavensGarden.getCbnPageUi && HavensGarden.getCbnPageUi();
    return ui && ui.pageBox && (ui.paletteCount > 0 || ui.nextPicture);
  }, null, { timeout: 10000 });
  return idx;
}

async function colorDaisyByTaps(page) {
  const plan = await page.evaluate((crop) => {
    const ex = HavensGarden.SAVE.extras;
    const page = HGSystems.CBN_PAGES[ex.cbnPage | 0];
    const fill = ex.cbnFill[page.id] || (ex.cbnFill[page.id] = {});
    const ui = HavensGarden.getCbnPageUi();
    const box = ui.pageBox;
    const artCrop = (box && box.artCrop != null) ? box.artCrop : crop;
    const regs = (page.regions || []).filter((r) => !r.prefilled);
    return {
      pageId: page.id,
      artCrop,
      steps: regs.map((r) => ({
        id: r.id,
        n: r.n | 0,
        // Visible-band tap (matches cbnTap mapping with artCrop)
        x: box.x + r.x * box.w,
        y: box.y + (r.y / artCrop) * box.h,
        done: !!fill[r.id]
      }))
    };
  }, ART_CROP);

  for (const step of plan.steps) {
    if (step.done) continue;
    const paletteTap = await page.evaluate((n) => {
      const ui = HavensGarden.getCbnPageUi();
      const s = (ui.palette || []).find((p) => (p.n | 0) === (n | 0));
      if (!s) return null;
      return { x: s.x + s.w / 2, y: s.y + s.h / 2, n };
    }, step.n);
    if (!paletteTap) throw new Error('missing swatch for color ' + step.n + ' (page may already be done)');
    await tapCanvas(page, paletteTap.x, paletteTap.y);
    await page.waitForTimeout(50);
    await tapCanvas(page, step.x, step.y);
    await page.waitForTimeout(70);
    const filled = await page.evaluate(({ id, pageId }) => {
      const fill = (HavensGarden.SAVE.extras.cbnFill || {})[pageId] || {};
      return !!fill[id];
    }, { id: step.id, pageId: plan.pageId });
    if (!filled) {
      // Retry once with a slight nudge (mask edge)
      await tapCanvas(page, step.x, step.y + 4);
      await page.waitForTimeout(70);
    }
  }

  const status = await page.evaluate(() => {
    const ex = HavensGarden.SAVE.extras;
    const page = HGSystems.CBN_PAGES[ex.cbnPage | 0];
    const fill = (ex.cbnFill || {})[page.id] || {};
    const regs = (page.regions || []).filter((r) => !r.prefilled);
    const missing = regs.filter((r) => !fill[r.id]).map((r) => r.id);
    const ui = HavensGarden.getCbnPageUi();
    return { missing, hasNext: !!(ui && ui.nextPicture), fillN: Object.keys(fill).length };
  });
  if (status.missing.length) {
    throw new Error('unfilled regions after taps: ' + status.missing.join(',') + ' fillN=' + status.fillN);
  }
  await page.waitForFunction(() => {
    const ui = HavensGarden.getCbnPageUi();
    return !!(ui && ui.nextPicture);
  }, null, { timeout: 10000 });
  await page.waitForTimeout(200);
}

function snap(page) {
  return page.evaluate(() => {
    const ex = HavensGarden.SAVE.extras || {};
    const page = (HGSystems.CBN_PAGES || [])[ex.cbnPage | 0];
    const ui = HavensGarden.getCbnPageUi ? HavensGarden.getCbnPageUi() : {};
    const fill = page ? (ex.cbnFill[page.id] || {}) : {};
    const stem = page && (page.stem || page.id);
    const mask = stem && Assets.cbnMask && Assets.cbnMask(stem);
    // Detect fallback vs mask fill: sample fill canvas via ensure path
    // Mask paint fills large contiguous areas; fallback only small ellipses.
    let paintMode = 'unknown';
    let coloredPx = 0;
    try {
      const c = document.getElementById('c');
      const ctx = c.getContext('2d', { willReadFrequently: true });
      const w = c.width, h = c.height;
      const x0 = Math.floor(w * 0.25), y0 = Math.floor(h * 0.22);
      const x1 = Math.floor(w * 0.75), y1 = Math.floor(h * 0.62);
      const data = ctx.getImageData(x0, y0, x1 - x0, y1 - y0).data;
      for (let i = 0; i < data.length; i += 4 * 8) {
        const r = data[i], g = data[i + 1], b = data[i + 2];
        const nearWhite = r > 245 && g > 245 && b > 245;
        const nearBlack = r < 40 && g < 40 && b < 40;
        if (!nearWhite && !nearBlack) coloredPx++;
      }
      paintMode = coloredPx > 400 ? 'mask-fill' : 'fallback-or-empty';
    } catch (e) {
      paintMode = 'sample-error';
    }
    return {
      state: HavensGarden.getState(),
      ver: HavensGarden.VER,
      cbnPage: ex.cbnPage | 0,
      pageId: page && page.id,
      stem,
      fillCount: Object.keys(fill).length,
      done: page ? (ex.cbnDone || []).indexOf(page.id) >= 0 : false,
      hasNextPicture: !!(ui && ui.nextPicture),
      paletteCount: ui && ui.paletteCount,
      maskW: mask ? (mask.naturalWidth || mask.width || 0) : 0,
      coloredPx,
      paintMode
    };
  });
}

async function runDevice(browser, label, viewport) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: 2 });
  await boot(page);
  const idx = await openDaisyWaitMask(page);
  await colorDaisyByTaps(page);

  const afterFill = await snap(page);
  await shot(page, `${label}-01-right-after-fill`);
  await page.waitForTimeout(2000);
  const afterWait = await snap(page);
  await shot(page, `${label}-02-two-seconds-later`);

  const nextHit = await page.evaluate(() => {
    const ui = HavensGarden.getCbnPageUi && HavensGarden.getCbnPageUi();
    const r = ui && ui.nextPicture;
    if (!r) return null;
    return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
  });
  if (!nextHit) throw new Error(label + ': missing Next picture hit');
  await tapCanvas(page, nextHit.x, nextHit.y);
  await page.waitForTimeout(700);
  const afterNext = await snap(page);
  await shot(page, `${label}-03-after-next-picture`);

  // Reload case: go back to finished daisy (already in save), reload, reopen
  await page.evaluate((i) => {
    HavensGarden.openCbnPage(i);
    if (HavensGarden.persist) HavensGarden.persist();
  }, idx);
  await page.waitForTimeout(400);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () => window.HavensGarden && HavensGarden.VER && window.Assets && Assets.ready,
    null, { timeout: 120000 }
  );
  await page.waitForTimeout(400);
  await page.evaluate(async (i) => {
    HavensGarden.SAVE.taughtHow = 1;
    const page = HGSystems.CBN_PAGES[i];
    const stem = page.stem || page.id;
    HavensGarden.openCbnPage(i);
    await Assets.ensureCbnPage(stem);
  }, idx);
  await page.waitForFunction((i) => {
    const page = HGSystems.CBN_PAGES[i];
    const stem = page.stem || page.id;
    const mask = Assets.cbnMask && Assets.cbnMask(stem);
    return !!(mask && (mask.naturalWidth || mask.width));
  }, idx, { timeout: 60000 });
  // Give a couple frames for fill canvas rebuild after mask
  await page.waitForTimeout(800);
  const afterReloadOpen = await snap(page);
  await page.waitForTimeout(2000);
  const afterReloadWait = await snap(page);
  await shot(page, `${label}-04-reload-finished-stays`);

  report.cases[label] = {
    afterFill, afterWait, afterNext, afterReloadOpen, afterReloadWait,
    fullyColored: afterFill.paintMode === 'mask-fill' && afterFill.coloredPx > 400,
    stayedAfterWait: afterWait.pageId === afterFill.pageId && afterWait.hasNextPicture,
    advancedOnNext: afterNext.cbnPage === (afterFill.cbnPage | 0) + 1,
    reloadStayed: afterReloadWait.pageId === afterReloadOpen.pageId
      && afterReloadWait.hasNextPicture
      && afterReloadWait.cbnPage === idx
      && afterReloadWait.paintMode === 'mask-fill'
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
    report.ver && String(report.ver).includes('0.1.81')
    && phone && phone.fullyColored && phone.stayedAfterWait && phone.advancedOnNext && phone.reloadStayed
    && tablet && tablet.fullyColored && tablet.stayedAfterWait && tablet.advancedOnNext && tablet.reloadStayed
  );
  if (!report.ok) report.error = 'One or more real-tap Next-picture / fill checks failed';
} catch (e) {
  report.error = String(e && e.stack || e);
  report.ok = false;
} finally {
  await browser.close();
  server.kill('SIGTERM');
}

fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
fs.writeFileSync(path.join(ART, 'ted-cbn081-report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
process.exit(report.ok ? 0 : 1);
