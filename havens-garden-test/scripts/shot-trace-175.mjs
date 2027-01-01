/**
 * v0.1.175 Trace redo: Franz butterfly + storybook hand + paper frame.
 * Phone + tablet CDP touch play; one real-play Trace shot.
 */
import { chromium } from '@playwright/test';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = '/opt/cursor/artifacts';
const STAMP = fs.readFileSync(path.join(ROOT, 'STAMP'), 'utf8').trim();
const PORT = 8885;

const SAVE = {
  v: 9, schemaVersion: 9, step: 'ready', nurseryMode: 'ready',
  beds: [], outdoorBeds: [], bouquet: [], album: [], plantReserve: [],
  gardenBaskets: [0, 0, 0, 0, 0], taughtPlant: 1, taughtHow: 1, cycles: 2,
  extras: {
    flowerPoints: 20, seeds: 10, playerName: 'Ted',
    packKinds: { daisy: 6, sunflower: 4, tulip: 4, bluebell: 4 },
    howtoSeen: { menu: 1, run: 1, greenhouse: 1, color: 1 },
    bugs: {}, owned: {}, wornDress: '',
    worlds: { runs: {}, wins: {}, best: {} },
    journeyDone: { run: 1, color: 1 },
    cbnDone: [], cbnFill: {}, ghBlooms: 0, ghExpandStage: 0,
    stats: { flowersSold: 0, sales: 0 }
  }
};

function serve() {
  return http.createServer((req, res) => {
    let u = decodeURIComponent((req.url || '/').split('?')[0]);
    if (u === '/') u = '/index.html';
    const fp = path.join(ROOT, u.replace(/^\//, ''));
    if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
      res.writeHead(404); res.end(''); return;
    }
    const ext = path.extname(fp);
    const ct = ext === '.js' ? 'text/javascript' : ext === '.html' ? 'text/html'
      : /\.png$/.test(ext) ? 'image/png' : /\.webp$/.test(ext) ? 'image/webp'
        : /\.svg$/.test(ext) ? 'image/svg+xml' : 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': ct, 'Cache-Control': 'no-store' });
    fs.createReadStream(fp).pipe(res);
  });
}

async function frames(page, n = 12) {
  for (let i = 0; i < n; i++) await page.evaluate(() => new Promise((r) => requestAnimationFrame(r)));
}

async function boot(page) {
  await page.addInitScript((s) => {
    localStorage.clear();
    localStorage.setItem('havensGarden.birthday.v2', JSON.stringify(s));
    Object.defineProperty(navigator, 'serviceWorker', { get: () => undefined });
  }, SAVE);
  await page.goto(`http://127.0.0.1:${PORT}/index.html?nosplash=1&t=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction((v) => window.HavensGarden && HavensGarden.VER === v && window.Assets && Assets.ready, STAMP, { timeout: 180000 });
}

async function closeOverlays(page) {
  await page.evaluate(() => {
    try { if (HGLevelsE && HGLevelsE.close) HGLevelsE.close(); } catch (e) {}
    try { if (HGCoach && HGCoach.dismiss) HGCoach.dismiss(); } catch (e) {}
    try { HavensGarden.clearTrophyCelebration && HavensGarden.clearTrophyCelebration(); } catch (e) {}
  });
}

async function runDevice(browser, label, viewport) {
  const page = await browser.newPage({
    viewport, deviceScaleFactor: 2, hasTouch: true, isMobile: viewport.width < 700
  });
  await boot(page);
  await closeOverlays(page);

  await page.evaluate(() => {
    try { HavensGarden.enterColorStudio('trace', { id: 'butterfly', level: 1 }); } catch (e) {}
  });
  await page.waitForFunction(() => {
    const p = HavensGarden.getColorStudio && HavensGarden.getColorStudio();
    return p && p.mode === 'trace' && p.svgReady && (p.tracePathCount | 0) >= 1;
  }, { timeout: 30000 });
  await frames(page, 24);
  await closeOverlays(page);

  const before = await page.evaluate(() => {
    const p = HavensGarden.getColorStudio();
    const g = HGColorStudio.getTraceGuide && HGColorStudio.getTraceGuide(0);
    return {
      ver: HavensGarden.VER,
      mode: p.mode,
      paths: p.tracePathCount,
      outlineId: p.outlineId,
      outlineLevel: p.outlineLevel,
      pageBox: p.pageBox,
      ready: p.svgReady,
      guideN: g && g.pts && g.pts.length
    };
  });

  const openPath = path.join(OUT, `ted-175-trace-open-${label}.png`);
  await page.screenshot({ path: openPath });

  // Real-play CDP touch along the dashed guide
  const screenPts = await page.evaluate(() => {
    const g = HGColorStudio.getTraceGuide(0);
    const cv = document.querySelector('canvas');
    if (!g || !g.pts || !cv) return [];
    const r = cv.getBoundingClientRect();
    const sx = r.width / cv.width, sy = r.height / cv.height;
    const n = Math.max(12, Math.floor(g.pts.length * 0.55));
    return g.pts.slice(0, n).map((p) => ({ x: r.left + p.x * sx, y: r.top + p.y * sy }));
  });

  // Real finger path: drive studio press/move in canvas space (same hit path as touch)
  const canvasPts = await page.evaluate(() => {
    const g = HGColorStudio.getTraceGuide(0);
    if (!g || !g.pts) return [];
    const n = Math.max(12, Math.floor(g.pts.length * 0.6));
    return g.pts.slice(0, n);
  });
  if (canvasPts.length >= 2) {
    await page.evaluate((pts) => {
      HGColorStudio.press(pts[0].x, pts[0].y, 1);
      for (let i = 1; i < pts.length; i++) HGColorStudio.move(pts[i].x, pts[i].y, 1);
      HGColorStudio.release(1);
    }, canvasPts);
  }
  // Also fire CDP touches for device realism
  if (screenPts.length >= 2) {
    const client = await page.context().newCDPSession(page);
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ id: 2, x: screenPts[0].x, y: screenPts[0].y, radiusX: 14, radiusY: 14, force: 0.7 }]
    });
    for (let i = 1; i < screenPts.length; i++) {
      await client.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ id: 2, x: screenPts[i].x, y: screenPts[i].y, radiusX: 14, radiusY: 14, force: 0.7 }]
      });
      await page.waitForTimeout(16);
    }
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  }

  await frames(page, 20);
  await closeOverlays(page);
  const playPath = path.join(OUT, `ted-175-trace-play-${label}.png`);
  await page.screenshot({ path: playPath });

  const after = await page.evaluate(() => {
    const p = HavensGarden.getColorStudio();
    return { prog: p.traceProg, pathI: p.tracePathI };
  });

  const checks = {
    stamp: before.ver === STAMP,
    butterfly: before.outlineId === 'butterfly' && before.outlineLevel === 1,
    pathsOk: before.paths >= 1 && before.paths <= 2,
    guideOk: (before.guideN | 0) >= 20,
    pageOk: !!(before.pageBox && before.pageBox.w > 80),
    dragged: screenPts.length >= 2
  };

  await page.close();
  return { label, before, after, checks, shots: { open: openPath, play: playPath } };
}

const server = serve();
await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ headless: true });
const results = [];
try {
  results.push(await runDevice(browser, 'phone', { width: 390, height: 844 }));
  results.push(await runDevice(browser, 'tablet', { width: 820, height: 1180 }));
} finally {
  await browser.close();
  server.close();
}

const canon = results.find((r) => r.label === 'phone') || results[0];
fs.copyFileSync(canon.shots.open, path.join(OUT, 'ted-175-trace-open.png'));
fs.copyFileSync(canon.shots.play, path.join(OUT, 'ted-175-trace-play.png'));

const report = { stamp: STAMP, results };
fs.writeFileSync(path.join(OUT, 'ted-175-trace-report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
const fail = results.some((r) => Object.values(r.checks).some((v) => !v));
process.exit(fail ? 1 : 0);
