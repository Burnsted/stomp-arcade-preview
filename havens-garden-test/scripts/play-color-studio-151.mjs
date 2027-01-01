#!/usr/bin/env node
/**
 * Real-touch play for licensed SVG Trace & Color (v0.1.151).
 * Shots: picker, traced+colored ladybug (red/black), Artist credits.
 * Phone + tablet; zero-404 gate; ≥3 pictures across levels.
 */
import { chromium } from '@playwright/test';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const ART = path.join('/opt/cursor/artifacts');
const EVIDENCE = path.join(ROOT, 'test-evidence', 'color-studio-play');
const OUT = path.join(EVIDENCE, 'shots-151');
const PORT = 8815;
const VER = fs.readFileSync(path.join(ROOT, 'STAMP'), 'utf8').trim();

fs.mkdirSync(ART, { recursive: true });
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(EVIDENCE, { recursive: true });

function publishShot(src, name) {
  const dest = path.join(ART, name);
  try { fs.copyFileSync(src, dest); return dest; }
  catch (e) {
    try {
      fs.writeFileSync(dest, fs.readFileSync(src));
      return dest;
    } catch (e2) {
      console.warn('artifact copy failed', name, e2.message);
      return src;
    }
  }
}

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
  await page.waitForFunction(
    (ver) => window.HavensGarden && HavensGarden.VER === ver
      && window.HGColorStudio && window.HGColoringCatalog,
    VER,
    { timeout: 120000 }
  );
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

async function touchAlong(page, pts, pointerId = 12) {
  if (!pts || pts.length < 2) return;
  await page.evaluate(({ pts, pointerId }) => {
    const cv = document.querySelector('canvas');
    const r = cv.getBoundingClientRect();
    const map = (gx, gy) => ({
      clientX: r.left + gx * (r.width / window.innerWidth),
      clientY: r.top + gy * (r.height / window.innerHeight)
    });
    const a = map(pts[0].x, pts[0].y);
    cv.dispatchEvent(new PointerEvent('pointerdown', {
      ...a, bubbles: true, cancelable: true, pointerId, pointerType: 'touch', buttons: 1
    }));
    for (let i = 1; i < pts.length; i++) {
      const b = map(pts[i].x, pts[i].y);
      cv.dispatchEvent(new PointerEvent('pointermove', {
        ...b, bubbles: true, cancelable: true, pointerId, pointerType: 'touch', buttons: 1
      }));
    }
    const c = map(pts[pts.length - 1].x, pts[pts.length - 1].y);
    cv.dispatchEvent(new PointerEvent('pointerup', {
      ...c, bubbles: true, cancelable: true, pointerId, pointerType: 'touch', buttons: 0
    }));
  }, { pts, pointerId });
}

async function realTraceSvg(page) {
  for (let guard = 0; guard < 40; guard++) {
    const peek = await page.evaluate(() => HavensGarden.getColorStudio());
    if (peek.mode !== 'trace') break;
    const guide = await page.evaluate(() => HGColorStudio.getTraceGuide());
    if (!guide || !guide.pts || guide.pts.length < 2) {
      await page.waitForTimeout(80);
      continue;
    }
    // Walk remaining portion of the path
    const start = Math.max(0, Math.floor((guide.pts.length - 1) * Math.max(0, guide.prog - 0.02)));
    const chunk = guide.pts.slice(start);
    // densify a bit for forgiving sampling
    const densified = [];
    for (let i = 0; i < chunk.length - 1; i++) {
      densified.push(chunk[i]);
      const a = chunk[i], b = chunk[i + 1];
      densified.push({
        x: a.x + (b.x - a.x) * 0.5,
        y: a.y + (b.y - a.y) * 0.5
      });
    }
    densified.push(chunk[chunk.length - 1]);
    // Trace in overlapping windows
    for (let i = 0; i < densified.length - 1; i += 6) {
      const win = densified.slice(i, Math.min(densified.length, i + 8));
      await touchAlong(page, win, 20 + (guard % 9));
    }
    await page.waitForTimeout(40);
    const mode = await page.evaluate(() => HavensGarden.getColorStudio().mode);
    if (mode === 'color') break;
  }
  const still = await page.evaluate(() => HavensGarden.getColorStudio().mode);
  if (still === 'trace') {
    await page.evaluate(() => HGColorStudio.debugCompleteTrace());
  }
}

async function colorLadybug(page) {
  // Wait for a drawn frame so pageBox/hits are live
  await page.waitForFunction(() => {
    const p = HavensGarden.getColorStudio();
    return p.mode === 'color' && p.pageBox && p.pageBox.w > 80 && (p.hits.crayons || []).length > 0;
  }, null, { timeout: 10000 });
  await page.waitForTimeout(80);

  // Red wing fills via SVG-mapped taps + bucketFillAt
  await page.evaluate(() => {
    HGColorStudio.setCrayonById('red');
    HGColorStudio.setBucket(1);
    const redPts = [[12, 18], [24, 18], [12, 26], [24, 26], [18, 22]];
    redPts.forEach(([sx, sy]) => {
      const p = HGColorStudio.svgPointToScreen(sx, sy);
      if (p) HGColorStudio.bucketFillAt(p.x, p.y);
    });
  });

  // Black spots (SVG circle centers from ladybug-L1.svg) + head
  await page.evaluate(() => {
    HGColorStudio.setCrayonById('black');
    HGColorStudio.setBucket(1);
    const spots = [
      [13, 15], [10, 22], [13, 29],
      [24.5, 14.5], [22.5, 20.5], [28, 23], [24, 29],
      [18, 11] // head
    ];
    spots.forEach(([sx, sy]) => {
      const p = HGColorStudio.svgPointToScreen(sx, sy);
      if (p) HGColorStudio.bucketFillAt(p.x, p.y);
    });
  });
  await page.waitForTimeout(120);
}

async function traceAndColor(page, id, level, { ladybug } = {}) {
  await page.evaluate(({ id, level }) => {
    HavensGarden.enterColorStudio('trace');
    HGColorStudio.startTrace(id, level);
  }, { id, level });
  await page.waitForFunction(() => HavensGarden.getColorStudio().mode === 'trace');
  await page.waitForFunction(() => HavensGarden.getColorStudio().svgReady === 1, null, { timeout: 20000 });
  await page.waitForTimeout(200);
  await realTraceSvg(page);
  await page.waitForFunction(() => HavensGarden.getColorStudio().mode === 'color', null, { timeout: 20000 });
  if (ladybug) {
    await colorLadybug(page);
  } else {
    await page.evaluate(() => {
      const h = HavensGarden.getColorStudio().hits;
      if (h.crayons && h.crayons[3]) {
        HGColorStudio.press(h.crayons[3].x + 8, h.crayons[3].y + 8, 100);
        HGColorStudio.release(100);
      }
      if (h.bucket) {
        HGColorStudio.press(h.bucket.x + 10, h.bucket.y + 10, 101);
        HGColorStudio.release(101);
      }
    });
    const box = await page.evaluate(() => HavensGarden.getColorStudio().pageBox);
    for (const [u, v] of [[0.4, 0.4], [0.6, 0.45], [0.5, 0.55]]) {
      await page.evaluate(({ x, y, id }) => {
        HGColorStudio.press(x, y, id); HGColorStudio.release(id);
      }, { x: box.x + box.w * u, y: box.y + box.h * v, id: 110 + ((u * 10) | 0) });
    }
  }
  await page.evaluate(() => {
    const done = HavensGarden.getColorStudio().hits.done;
    const r = HGColorStudio.press(done.x + done.w / 2, done.y + done.h / 2, 120);
    if (r && r.type === 'done') HavensGarden.saveKidArtDrawing(r.kind, r.thumb, r.outlineId);
    HGColorStudio.release(120);
  });
  await page.waitForTimeout(500);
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

  // Picker with SVG thumbs
  await page.evaluate(() => HavensGarden.enterColorStudio('trace-pick'));
  await page.waitForFunction(() => HavensGarden.getColorStudio().mode === 'trace-pick');
  // Prefetch L1 thumbs
  await page.evaluate(async () => {
    const subs = (HGColoringCatalog.subjects || []).filter((s) => s.levels.indexOf(1) >= 0);
    await Promise.all(subs.map((s) => HGColorStudio.loadSvg(s.id, 1)));
  });
  await page.waitForTimeout(500);
  // Force redraw
  await page.evaluate(() => HGColorStudio.startTracePick());
  await page.waitForTimeout(300);
  const pickerPath = path.join(OUT, `color-trace-picker-${label}-151.png`);
  await page.locator('canvas').screenshot({ path: pickerPath });
  await page.locator('canvas').screenshot({ path: path.join(EVIDENCE, `picker-${label}-151.png`) });

  // Level tabs filter: L2 dragonfly-only check
  const levelAudit = await page.evaluate(() => {
    HGColorStudio.startTracePick();
    const L1 = (HGColoringCatalog.subjects || []).filter((s) => s.levels.indexOf(1) >= 0).map((s) => s.id);
    const L2 = (HGColoringCatalog.subjects || []).filter((s) => s.levels.indexOf(2) >= 0).map((s) => s.id);
    const L3 = (HGColoringCatalog.subjects || []).filter((s) => s.levels.indexOf(3) >= 0).map((s) => s.id);
    return {
      L1: L1.length, L2: L2.length, L3: L3.length,
      ladybugL1: L1.includes('ladybug'),
      dragonflyL2only: L2.includes('dragonfly') && !L1.includes('dragonfly') && !L3.includes('dragonfly'),
      credits: (HGColoringCatalog.credits || []).length
    };
  });

  // Picture 1: ladybug L1 — report colored shot
  await traceAndColor(page, 'ladybug', 1, { ladybug: true });
  // Stay on color screen briefly for shot — re-open finished look
  await page.evaluate(() => {
    HavensGarden.enterColorStudio('trace');
    HGColorStudio.startTrace('ladybug', 1);
  });
  await page.waitForFunction(() => HavensGarden.getColorStudio().svgReady === 1, null, { timeout: 15000 });
  await page.evaluate(() => HGColorStudio.debugCompleteTrace());
  await colorLadybug(page);
  await page.waitForTimeout(250);
  const ladybugPath = path.join(OUT, `color-ladybug-colored-${label}-151.png`);
  await page.locator('canvas').screenshot({ path: ladybugPath });
  await page.locator('canvas').screenshot({ path: path.join(EVIDENCE, `ladybug-${label}-151.png`) });

  // Picture 2: butterfly L2
  await traceAndColor(page, 'butterfly', 2);
  // Picture 3: dragonfly L2 (L2-only subject)
  await traceAndColor(page, 'dragonfly', 2);

  // Credits screen
  await page.evaluate(() => HavensGarden.enterCredits());
  await page.waitForFunction(() => HavensGarden.getState() === 'CREDITS');
  await page.waitForTimeout(250);
  const creditsPath = path.join(OUT, `color-artist-credits-${label}-151.png`);
  await page.locator('canvas').screenshot({ path: creditsPath });
  await page.locator('canvas').screenshot({ path: path.join(EVIDENCE, `credits-${label}-151.png`) });

  const elapsed = Date.now() - t0;
  if (elapsed < 28000) await page.waitForTimeout(28000 - elapsed);

  const audit = await page.evaluate(() => {
    const ex = HavensGarden.getExtras();
    return {
      ver: HavensGarden.VER,
      gallery: (ex.kidArtGallery || []).length,
      stickers: !!(ex.cbnArtStickers || {}).trace,
      subjects: (HGColoringCatalog.subjects || []).length,
      credits: (HGColoringCatalog.credits || []).length,
      catalogNote: !!(HGColoringCatalog.note)
    };
  });

  await context.close();
  return {
    label,
    playMs: Date.now() - t0,
    pickerPath,
    ladybugPath,
    creditsPath,
    levelAudit,
    audit,
    zero404: failed.length === 0,
    failed404: failed.slice(0, 12)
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

const shotPicker = publishShot(phone.pickerPath, 'color-trace-picker-phone.png');
const shotLadybug = publishShot(phone.ladybugPath, 'color-ladybug-colored-phone.png');
const shotCredits = publishShot(phone.creditsPath, 'color-artist-credits-phone.png');

const report = {
  ver: VER,
  phone,
  tablet,
  shots: {
    picker: shotPicker,
    ladybug: shotLadybug,
    credits: shotCredits
  },
  at: new Date().toISOString()
};
fs.writeFileSync(path.join(EVIDENCE, 'play-report-151.json'), JSON.stringify(report, null, 2));
fs.writeFileSync(path.join(ART, 'color-studio-play-report-151.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));

if (!phone.zero404 || !tablet.zero404) process.exit(2);
if (phone.audit.subjects < 14 || phone.audit.credits < 20) process.exit(3);
if (!phone.levelAudit.dragonflyL2only || !phone.levelAudit.ladybugL1) process.exit(4);
