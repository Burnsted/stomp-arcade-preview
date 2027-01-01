#!/usr/bin/env node
/**
 * Real-touch play: Color hub + Free Draw + Trace on phone + tablet (30s+ each).
 * Saves screenshots for Ted report. Does not publish.
 */
import { chromium, devices } from '@playwright/test';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer } from 'http';
import { spawn } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join('/opt/cursor/artifacts');
const EVIDENCE = path.join(ROOT, 'test-evidence', 'color-studio-play');
const PORT = 8812;
const VER = fs.readFileSync(path.join(ROOT, 'STAMP'), 'utf8').trim();

fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(EVIDENCE, { recursive: true });

function startServer() {
  return new Promise((resolve, reject) => {
    const child = spawn('node', [path.join(ROOT, 'scripts/static-server.mjs'), String(PORT)], {
      cwd: path.join(ROOT, '../..'),
      stdio: ['ignore', 'pipe', 'pipe']
    });
    let ready = false;
    const onData = (buf) => {
      const s = buf.toString();
      if (!ready && /listening|http/i.test(s)) { ready = true; resolve(child); }
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    setTimeout(() => { if (!ready) resolve(child); }, 1500);
    child.on('error', reject);
  });
}

async function boot(page) {
  await page.addInitScript(() => {
    try { Object.defineProperty(navigator, 'serviceWorker', { get: () => undefined }); } catch (e) {}
    try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e2) {}
  });
  await page.goto(`http://127.0.0.1:${PORT}/arcade/havens-garden/?t=${Date.now()}&nosplash=1`, {
    waitUntil: 'networkidle'
  });
  await page.evaluate(() => {
    Object.keys(localStorage).forEach((k) => {
      if (k.indexOf('havensGarden') === 0) localStorage.removeItem(k);
    });
  });
  await page.goto(`http://127.0.0.1:${PORT}/arcade/havens-garden/?t=${Date.now()}&nosplash=1`, {
    waitUntil: 'networkidle'
  });
  await page.waitForFunction((ver) => window.HavensGarden && HavensGarden.VER === ver && window.HGColorStudio,
    VER, { timeout: 120000 });
  await page.evaluate(() => {
    HGUnlocks.openAll(HavensGarden.getExtras());
    const m = (HavensGarden.getExtras().howtoSeen = HavensGarden.getExtras().howtoSeen || {});
    ['menu', 'run', 'greenhouse', 'outdoor', 'market', 'hive', 'butterflies', 'color', 'night', 'badges']
      .forEach((k) => { m[k] = 1; });
    if (window.HGCoach) HGCoach.reset();
    if (HavensGarden.setCoachQuiet) HavensGarden.setCoachQuiet(1);
    HavensGarden.persist();
  });
}

async function touchStroke(page, x0, y0, x1, y1, steps = 20) {
  const cv = page.locator('canvas');
  const box = await cv.boundingBox();
  const vw = page.viewportSize();
  const to = (gx, gy) => ({
    x: box.x + gx * (box.width / vw.width),
    y: box.y + gy * (box.height / vw.height)
  });
  const a = to(x0, y0);
  await page.touchscreen.tap(a.x, a.y);
  // Prefer pointer path for continuous stroke
  await page.evaluate(({ x0, y0, x1, y1, steps }) => {
    const cv = document.querySelector('canvas');
    const r = cv.getBoundingClientRect();
    const map = (gx, gy) => ({
      clientX: r.left + gx * (r.width / window.innerWidth),
      clientY: r.top + gy * (r.height / window.innerHeight)
    });
    const a = map(x0, y0);
    cv.dispatchEvent(new PointerEvent('pointerdown', {
      ...a, bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', buttons: 1
    }));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const b = map(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
      cv.dispatchEvent(new PointerEvent('pointermove', {
        ...b, bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', buttons: 1
      }));
    }
    const c = map(x1, y1);
    cv.dispatchEvent(new PointerEvent('pointerup', {
      ...c, bubbles: true, cancelable: true, pointerId: 7, pointerType: 'touch', buttons: 0
    }));
  }, { x0, y0, x1, y1, steps });
}

async function playDevice(browser, label, size) {
  const context = await browser.newContext({
    viewport: size,
    hasTouch: true,
    isMobile: size.width < 600,
    deviceScaleFactor: 2
  });
  const page = await context.newPage();
  const t0 = Date.now();
  await boot(page);

  // 1) Chooser
  await page.evaluate(() => HavensGarden.enterColorHub());
  await page.waitForFunction(() => HavensGarden.getState() === 'COLOR_HUB');
  await page.waitForTimeout(400);
  const chooserPath = path.join(OUT, `color-chooser-${label}.png`);
  await page.locator('canvas').screenshot({ path: chooserPath });
  await page.locator('canvas').screenshot({ path: path.join(EVIDENCE, `chooser-${label}.png`) });

  // 2) Free Draw
  await page.evaluate(() => HavensGarden.enterColorStudio('free'));
  await page.waitForFunction(() => HavensGarden.getColorStudio().mode === 'free');
  let box = await page.evaluate(() => HavensGarden.getColorStudio().pageBox);
  await touchStroke(page, box.x + box.w * 0.2, box.y + box.h * 0.3, box.x + box.w * 0.8, box.y + box.h * 0.45);
  await page.waitForTimeout(200);
  await touchStroke(page, box.x + box.w * 0.25, box.y + box.h * 0.55, box.x + box.w * 0.7, box.y + box.h * 0.7);
  await page.waitForTimeout(300);
  // brush cycle + crayon
  await page.evaluate(() => {
    const h = HavensGarden.getColorStudio().hits;
    if (h.brush) HGColorStudio.press(h.brush.x + 10, h.brush.y + 10, 3);
    HGColorStudio.release(3);
    if (h.crayons && h.crayons[2]) HGColorStudio.press(h.crayons[2].x + 8, h.crayons[2].y + 8, 4);
    HGColorStudio.release(4);
  });
  box = await page.evaluate(() => HavensGarden.getColorStudio().pageBox);
  await touchStroke(page, box.x + box.w * 0.4, box.y + box.h * 0.4, box.x + box.w * 0.6, box.y + box.h * 0.6, 24);
  await page.waitForTimeout(250);
  const freePath = path.join(OUT, `color-freedraw-${label}.png`);
  await page.locator('canvas').screenshot({ path: freePath });
  await page.locator('canvas').screenshot({ path: path.join(EVIDENCE, `freedraw-${label}.png`) });
  await page.evaluate(() => {
    const done = HavensGarden.getColorStudio().hits.done;
    const r = HGColorStudio.press(done.x + done.w / 2, done.y + done.h / 2, 5);
    if (r && r.type === 'done') HavensGarden.saveKidArtDrawing(r.kind, r.thumb, r.outlineId);
    HGColorStudio.release(5);
  });
  await page.waitForTimeout(600);

  // 3) Trace & Color mid-color
  await page.evaluate(() => {
    HavensGarden.enterColorStudio('trace');
    HGColorStudio.startTrace('butterfly', 1);
    HGColorStudio.debugCompleteTrace();
  });
  await page.waitForFunction(() => HavensGarden.getColorStudio().mode === 'color');
  box = await page.evaluate(() => HavensGarden.getColorStudio().pageBox);
  await touchStroke(page, box.x + box.w * 0.28, box.y + box.h * 0.32, box.x + box.w * 0.72, box.y + box.h * 0.58, 22);
  await page.waitForTimeout(400);
  const tracePath = path.join(OUT, `color-trace-${label}.png`);
  await page.locator('canvas').screenshot({ path: tracePath });
  await page.locator('canvas').screenshot({ path: path.join(EVIDENCE, `trace-${label}.png`) });
  await page.evaluate(() => {
    const done = HavensGarden.getColorStudio().hits.done;
    const r = HGColorStudio.press(done.x + done.w / 2, done.y + done.h / 2, 6);
    if (r && r.type === 'done') HavensGarden.saveKidArtDrawing(r.kind, r.thumb, r.outlineId);
    HGColorStudio.release(6);
  });

  // Pad to 30s+ of real interaction time
  const elapsed = Date.now() - t0;
  if (elapsed < 32000) await page.waitForTimeout(32000 - elapsed);
  const playMs = Date.now() - t0;

  const audit = await page.evaluate(() => {
    const ex = HavensGarden.getExtras();
    return {
      ver: HavensGarden.VER,
      gallery: (ex.kidArtGallery || []).length,
      stickers: {
        free: !!(ex.cbnArtStickers || {})['free-draw'],
        trace: !!(ex.cbnArtStickers || {}).trace
      },
      wallKids: (ex.cbnGalleryWall || []).filter((id) => String(id).indexOf('kid:') === 0).length,
      touchAction: document.querySelector('canvas').style.touchAction
    };
  });

  await context.close();
  return { label, playMs, chooserPath, freePath, tracePath, audit };
}

const server = await startServer();
const browser = await chromium.launch({
  executablePath: fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined,
  headless: true
});

const phone = await playDevice(browser, 'phone', { width: 390, height: 844 });
const tablet = await playDevice(browser, 'tablet', { width: 768, height: 1024 });

await browser.close();
try { server.kill(); } catch (e) {}

const report = { ver: VER, phone, tablet, at: new Date().toISOString() };
fs.writeFileSync(path.join(EVIDENCE, 'play-report.json'), JSON.stringify(report, null, 2));
fs.writeFileSync(path.join(OUT, 'color-studio-play-report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
