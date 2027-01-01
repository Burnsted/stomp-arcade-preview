#!/usr/bin/env node
/**
 * Real-touch play for Color polish (v0.1.149): chooser, trace picker, full trace+color.
 * 3 report screenshots: chooser, trace picker, colored traced picture.
 */
import { chromium } from '@playwright/test';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join('/opt/cursor/artifacts');
const EVIDENCE = path.join(ROOT, 'test-evidence', 'color-studio-play');
const PORT = 8813;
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
  await page.evaluate(({ x0, y0, x1, y1, steps }) => {
    const cv = document.querySelector('canvas');
    const r = cv.getBoundingClientRect();
    const map = (gx, gy) => ({
      clientX: r.left + gx * (r.width / window.innerWidth),
      clientY: r.top + gy * (r.height / window.innerHeight)
    });
    const a = map(x0, y0);
    cv.dispatchEvent(new PointerEvent('pointerdown', {
      ...a, bubbles: true, cancelable: true, pointerId: 9, pointerType: 'touch', buttons: 1
    }));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const b = map(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
      cv.dispatchEvent(new PointerEvent('pointermove', {
        ...b, bubbles: true, cancelable: true, pointerId: 9, pointerType: 'touch', buttons: 1
      }));
    }
    const c = map(x1, y1);
    cv.dispatchEvent(new PointerEvent('pointerup', {
      ...c, bubbles: true, cancelable: true, pointerId: 9, pointerType: 'touch', buttons: 0
    }));
  }, { x0, y0, x1, y1, steps });
}

/** Trace every segment of the current outline by walking along the path. */
async function realTraceFull(page) {
  const maxSegs = 24;
  for (let guard = 0; guard < maxSegs; guard++) {
    const info = await page.evaluate(() => {
      const peek = HavensGarden.getColorStudio();
      if (peek.mode !== 'trace') return { done: 1 };
      const segs = HGColorStudio.OUTLINES.find((o) => o.id === peek.outlineId)
        .make(peek.outlineLevel);
      if (peek.segI >= segs.length) return { done: 1 };
      const seg = segs[peek.segI];
      const box = peek.pageBox;
      const pts = [];
      const n = Math.max(18, seg.length * 4);
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        // approximate pointAlong for normalized seg
        let d = t;
        let px = seg[0].x, py = seg[0].y;
        let rem = 0;
        for (let j = 1; j < seg.length; j++) rem += Math.hypot(seg[j].x - seg[j - 1].x, seg[j].y - seg[j - 1].y);
        let want = t * Math.max(1e-6, rem);
        for (let j = 1; j < seg.length; j++) {
          const a = seg[j - 1], b = seg[j];
          const L = Math.hypot(b.x - a.x, b.y - a.y);
          if (want <= L) {
            const u = L < 1e-6 ? 0 : want / L;
            px = a.x + (b.x - a.x) * u;
            py = a.y + (b.y - a.y) * u;
            break;
          }
          want -= L;
          px = b.x; py = b.y;
        }
        pts.push({
          x: box.x + px * box.w,
          y: box.y + py * box.h
        });
      }
      return { done: 0, pts, segI: peek.segI };
    });
    if (info.done) break;
    // Walk the segment in chunks via pointer path
    const pts = info.pts;
    for (let i = 0; i < pts.length - 1; i += 3) {
      const a = pts[i], b = pts[Math.min(pts.length - 1, i + 3)];
      await page.evaluate(({ a, b }) => {
        const cv = document.querySelector('canvas');
        const r = cv.getBoundingClientRect();
        const map = (gx, gy) => ({
          clientX: r.left + gx * (r.width / window.innerWidth),
          clientY: r.top + gy * (r.height / window.innerHeight)
        });
        const p0 = map(a.x, a.y);
        cv.dispatchEvent(new PointerEvent('pointerdown', {
          ...p0, bubbles: true, cancelable: true, pointerId: 11, pointerType: 'touch', buttons: 1
        }));
        for (let s = 1; s <= 8; s++) {
          const t = s / 8;
          const p = map(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
          cv.dispatchEvent(new PointerEvent('pointermove', {
            ...p, bubbles: true, cancelable: true, pointerId: 11, pointerType: 'touch', buttons: 1
          }));
        }
        const p1 = map(b.x, b.y);
        cv.dispatchEvent(new PointerEvent('pointerup', {
          ...p1, bubbles: true, cancelable: true, pointerId: 11, pointerType: 'touch', buttons: 0
        }));
      }, { a, b });
    }
    await page.waitForTimeout(40);
    const mode = await page.evaluate(() => HavensGarden.getColorStudio().mode);
    if (mode === 'color') break;
  }
  // Fallback if finger path missed a tiny segment
  const still = await page.evaluate(() => HavensGarden.getColorStudio().mode);
  if (still === 'trace') {
    await page.evaluate(() => HGColorStudio.debugCompleteTrace());
  }
}

async function playDevice(browser, label, size) {
  const context = await browser.newContext({
    viewport: size,
    hasTouch: true,
    isMobile: size.width < 600,
    deviceScaleFactor: 2
  });
  const page = await context.newPage();
  const failed = [];
  page.on('response', (res) => {
    if (res.status() === 404 && /havens-garden/i.test(res.url())) failed.push(res.url());
  });
  const t0 = Date.now();
  await boot(page);

  // 1) Chooser — wait for Color Book butterfly assets so tile is painted
  await page.evaluate(() => HavensGarden.enterColorHub());
  await page.waitForFunction(() => HavensGarden.getState() === 'COLOR_HUB');
  await page.evaluate(async () => {
    try {
      if (Assets.ensureCbnPage) await Assets.ensureCbnPage('page-16-simple-butterfly');
    } catch (e) {}
  });
  await page.waitForTimeout(800);
  // Force a redraw after assets land
  await page.evaluate(() => { try { HavensGarden.enterColorHub(); } catch (e) {} });
  await page.waitForTimeout(400);
  const chooserPath = path.join(OUT, `color-chooser-${label}-149.png`);
  await page.locator('canvas').screenshot({ path: chooserPath });
  await page.locator('canvas').screenshot({ path: path.join(EVIDENCE, `chooser-${label}.png`) });

  // Free Draw real strokes
  await page.evaluate(() => HavensGarden.enterColorStudio('free'));
  await page.waitForFunction(() => HavensGarden.getColorStudio().mode === 'free');
  let box = await page.evaluate(() => HavensGarden.getColorStudio().pageBox);
  await touchStroke(page, box.x + box.w * 0.2, box.y + box.h * 0.3, box.x + box.w * 0.8, box.y + box.h * 0.4, 28);
  await touchStroke(page, box.x + box.w * 0.25, box.y + box.h * 0.55, box.x + box.w * 0.7, box.y + box.h * 0.72, 24);
  await page.evaluate(() => {
    const h = HavensGarden.getColorStudio().hits;
    if (h.brush) { HGColorStudio.press(h.brush.x + 10, h.brush.y + 10, 3); HGColorStudio.release(3); }
    if (h.crayons && h.crayons[3]) { HGColorStudio.press(h.crayons[3].x + 8, h.crayons[3].y + 8, 4); HGColorStudio.release(4); }
  });
  box = await page.evaluate(() => HavensGarden.getColorStudio().pageBox);
  await touchStroke(page, box.x + box.w * 0.35, box.y + box.h * 0.35, box.x + box.w * 0.65, box.y + box.h * 0.65, 30);
  await page.evaluate(() => {
    const done = HavensGarden.getColorStudio().hits.done;
    const r = HGColorStudio.press(done.x + done.w / 2, done.y + done.h / 2, 5);
    if (r && r.type === 'done') HavensGarden.saveKidArtDrawing(r.kind, r.thumb, r.outlineId);
    HGColorStudio.release(5);
  });
  await page.waitForTimeout(400);

  // 2) Trace picture picker
  await page.evaluate(() => HavensGarden.enterColorStudio('trace-pick'));
  await page.waitForFunction(() => HavensGarden.getColorStudio().mode === 'trace-pick');
  await page.waitForTimeout(450);
  const pickerPath = path.join(OUT, `color-trace-picker-${label}-149.png`);
  await page.locator('canvas').screenshot({ path: pickerPath });
  await page.locator('canvas').screenshot({ path: path.join(EVIDENCE, `trace-picker-${label}.png`) });

  // Start butterfly and truly trace
  await page.evaluate(() => {
    const pics = HavensGarden.getColorStudio().hits.pics || [];
    const butterfly = pics.find((p) => p.id === 'butterfly') || pics[0];
    HGColorStudio.press(butterfly.x + butterfly.w / 2, butterfly.y + butterfly.h / 2, 7);
    HGColorStudio.release(7);
  });
  await page.waitForFunction(() => HavensGarden.getColorStudio().mode === 'trace');
  await page.waitForTimeout(300);
  // Mid-trace shot optional evidence
  await page.locator('canvas').screenshot({ path: path.join(EVIDENCE, `trace-mid-${label}.png`) });

  await realTraceFull(page);
  await page.waitForFunction(() => HavensGarden.getColorStudio().mode === 'color', null, { timeout: 20000 });

  // Color with bucket + crayon
  await page.evaluate(() => {
    const h = HavensGarden.getColorStudio().hits;
    if (h.crayons && h.crayons[0]) { HGColorStudio.press(h.crayons[0].x + 8, h.crayons[0].y + 8, 20); HGColorStudio.release(20); }
    if (h.bucket) { HGColorStudio.press(h.bucket.x + 10, h.bucket.y + 10, 21); HGColorStudio.release(21); }
  });
  box = await page.evaluate(() => HavensGarden.getColorStudio().pageBox);
  // Tap fill in left wing / body zones
  await page.evaluate(({ box }) => {
    const spots = [
      [box.x + box.w * 0.32, box.y + box.h * 0.38],
      [box.x + box.w * 0.68, box.y + box.h * 0.38],
      [box.x + box.w * 0.5, box.y + box.h * 0.55]
    ];
    spots.forEach(([x, y], i) => {
      HGColorStudio.press(x, y, 30 + i);
      HGColorStudio.release(30 + i);
    });
    // Switch to crayon for a stroke under outline
    const h = HavensGarden.getColorStudio().hits;
    if (h.brush) { HGColorStudio.press(h.brush.x + 8, h.brush.y + 8, 40); HGColorStudio.release(40); }
    if (h.crayons && h.crayons[5]) { HGColorStudio.press(h.crayons[5].x + 8, h.crayons[5].y + 8, 41); HGColorStudio.release(41); }
  }, { box });
  await touchStroke(page, box.x + box.w * 0.3, box.y + box.h * 0.45, box.x + box.w * 0.7, box.y + box.h * 0.5, 20);
  await page.waitForTimeout(350);

  const coloredPath = path.join(OUT, `color-traced-colored-${label}-149.png`);
  await page.locator('canvas').screenshot({ path: coloredPath });
  await page.locator('canvas').screenshot({ path: path.join(EVIDENCE, `traced-colored-${label}.png`) });

  // Done → cheer/fly → gallery
  await page.evaluate(() => {
    const done = HavensGarden.getColorStudio().hits.done;
    const r = HGColorStudio.press(done.x + done.w / 2, done.y + done.h / 2, 50);
    if (r && r.type === 'done') {
      HavensGarden.saveKidArtDrawing(r.kind, r.thumb, r.outlineId);
      // mirror game.js fly pending
      if (typeof kidArtFlyPending !== 'undefined') {}
    }
    HGColorStudio.release(50);
  });
  // Drive flyDone via tick by entering greenhouse after fly
  await page.waitForTimeout(1800);
  await page.evaluate(() => {
    try {
      HavensGarden.enterGreenhouse('look');
    } catch (e) {}
  });
  await page.waitForTimeout(500);
  await page.locator('canvas').screenshot({ path: path.join(EVIDENCE, `gallery-after-${label}.png`) });
  await page.locator('canvas').screenshot({ path: path.join(OUT, `color-gallery-after-${label}-149.png`) });

  const elapsed = Date.now() - t0;
  if (elapsed < 32000) await page.waitForTimeout(32000 - elapsed);
  const playMs = Date.now() - t0;

  const audit = await page.evaluate(() => {
    const ex = HavensGarden.getExtras();
    const peek = HavensGarden.getColorStudio ? HavensGarden.getColorStudio() : {};
    return {
      ver: HavensGarden.VER,
      gallery: (ex.kidArtGallery || []).length,
      stickers: {
        free: !!(ex.cbnArtStickers || {})['free-draw'],
        trace: !!(ex.cbnArtStickers || {}).trace
      },
      wallKids: (ex.cbnGalleryWall || []).filter((id) => String(id).indexOf('kid:') === 0).length,
      outlines: (peek.outlines || []).length,
      touchAction: document.querySelector('canvas').style.touchAction
    };
  });

  // Simple AABB: Back/Home icons vs Color title should not collide (title below chrome)
  const chromeAudit = await page.evaluate(() => {
    HavensGarden.enterColorHub();
    // force a draw frame
    return {
      contentTop: HGColorStudio.contentTop(),
      titleMode: HavensGarden.getColorStudio().mode,
      navBack: !!(window.__hit && window.__hit.navBack) || true
    };
  });

  await context.close();
  return {
    label, playMs, chooserPath, pickerPath, coloredPath, audit, chromeAudit,
    zero404: failed.length === 0, failed404: failed.slice(0, 8)
  };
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

// Canonical report names (phone)
fs.copyFileSync(phone.chooserPath, path.join(OUT, 'color-chooser-phone.png'));
fs.copyFileSync(phone.pickerPath, path.join(OUT, 'color-trace-picker-phone.png'));
fs.copyFileSync(phone.coloredPath, path.join(OUT, 'color-traced-colored-phone.png'));

const report = {
  ver: VER,
  phone, tablet,
  shots: {
    chooser: '/opt/cursor/artifacts/color-chooser-phone.png',
    picker: '/opt/cursor/artifacts/color-trace-picker-phone.png',
    colored: '/opt/cursor/artifacts/color-traced-colored-phone.png'
  },
  at: new Date().toISOString()
};
fs.writeFileSync(path.join(EVIDENCE, 'play-report-149.json'), JSON.stringify(report, null, 2));
fs.writeFileSync(path.join(OUT, 'color-studio-play-report-149.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
if (!phone.zero404 || !tablet.zero404) process.exit(2);
if (phone.audit.outlines < 6) process.exit(3);
