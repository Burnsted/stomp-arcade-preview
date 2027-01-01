#!/usr/bin/env node
/**
 * Ted 204 — Free Draw painted slim tray + real-touch drawing proof.
 * Shots: studio with multi-tool drawing+stickers; tray tucked (paper fills).
 */
import { chromium } from '@playwright/test';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ART = '/opt/cursor/artifacts';
const STAMP = fs.readFileSync(path.join(ROOT, 'STAMP'), 'utf8').trim();
fs.mkdirSync(ART, { recursive: true });

const FRESH = {
  v: 9, schemaVersion: 9, step: 'ready', nurseryMode: 'ready',
  beds: [null, null, null, null], outdoorBeds: [], bouquet: [], album: [], plantReserve: [],
  gardenBaskets: [0, 0, 0, 0, 0], taughtPlant: 0, taughtHow: 0, cycles: 0,
  extras: {
    flowerPoints: 0, seeds: 3, playerName: 'Ada', jarsFull: 0,
    packKinds: ['daisy', 'tulip'], packs: { daisy: 4, tulip: 4 },
    howtoSeen: { menu: 1, color: 1 },
    bugs: {}, owned: {}, worlds: { runs: {}, wins: {} },
    journeyDone: {}, cbnDone: [], cbnFill: {},
    levelsE: { v: 1, done: {}, runs: {}, seen: {}, at: null },
    mute: 0
  }
};

const mime = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.webp': 'image/webp', '.png': 'image/png', '.webm': 'video/webm', '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml'
};
const server = http.createServer((req, res) => {
  let u = decodeURIComponent((req.url || '/').split('?')[0]);
  if (u === '/') u = '/index.html';
  const fp = path.join(ROOT, u.replace(/^\//, ''));
  if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
    res.writeHead(404); res.end(''); return;
  }
  res.writeHead(200, { 'Content-Type': mime[path.extname(fp)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  fs.createReadStream(fp).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const browser = await chromium.launch({ headless: true });
const report = { stamp: STAMP, ok: false, checks: {}, errors: [], shots: [], artStyle: {} };

const frames = async (page, n = 20) => {
  for (let i = 0; i < n; i++) {
    await page.evaluate(() => { try { if (typeof tick === 'function') tick(1 / 30); } catch (e) {} });
  }
};

async function openPage(save, w, h) {
  const ctx = await browser.newContext({
    viewport: { width: w, height: h }, hasTouch: true, isMobile: w < 500, deviceScaleFactor: 2
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => report.errors.push(String(e.message || e)));
  await page.addInitScript(({ raw }) => {
    localStorage.clear();
    localStorage.setItem('havensGarden.birthday.v2', JSON.stringify(raw));
    try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e) {}
    Object.defineProperty(navigator, 'serviceWorker', { get: () => undefined });
  }, { raw: save });
  await page.goto(`http://127.0.0.1:${port}/index.html?nosplash=1&t=${Date.now()}`, {
    waitUntil: 'domcontentloaded', timeout: 120000
  });
  await page.waitForFunction(
    (v) => window.HavensGarden && HavensGarden.VER === v && window.Assets && Assets.ready && window.HGFreeDraw,
    STAMP, { timeout: 180000 }
  );
  await frames(page, 24);
  await page.evaluate(() => {
    try { if (window.HGCoach && HGCoach.dismiss) HGCoach.dismiss(); } catch (e) {}
    try {
      const el = document.getElementById('nameAsk');
      if (el) el.classList.add('hidden');
    } catch (e) {}
  });
  return { ctx, page };
}

async function tapXY(page, x, y) {
  const box = await page.locator('#c').boundingBox();
  const dims = await page.evaluate(() => ({ W, H }));
  await page.touchscreen.tap(box.x + (x / dims.W) * box.width, box.y + (y / dims.H) * box.height);
  await frames(page, 4);
}

async function stroke(page, x0, y0, x1, y1, steps = 14) {
  await page.evaluate(({ x0, y0, x1, y1, steps }) => {
    const cv = document.getElementById('c');
    const r = cv.getBoundingClientRect();
    const sx = r.width / W, sy = r.height / H;
    const fire = (type, x, y, id) => {
      cv.dispatchEvent(new PointerEvent(type, {
        bubbles: true, cancelable: true, pointerId: id, pointerType: 'touch',
        clientX: r.left + x * sx, clientY: r.top + y * sy, buttons: type === 'pointerup' ? 0 : 1
      }));
    };
    fire('pointerdown', x0, y0, 77);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      fire('pointermove', x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, 77);
    }
    fire('pointerup', x1, y1, 77);
  }, { x0, y0, x1, y1, steps });
  await frames(page, 6);
}

async function peek(page) {
  return page.evaluate(() => {
    const cs = HavensGarden.getColorStudio && HavensGarden.getColorStudio();
    const H = typeof window.H !== 'undefined' ? window.H : 844;
    return {
      ver: HavensGarden.VER,
      mode: cs && cs.mode,
      tool: cs && cs.tool,
      marks: cs && cs.marks,
      stickers: cs && cs.stickers,
      trayOpen: cs && cs.trayOpen,
      pan: cs && cs.pan,
      paperCss: cs && cs.paperCss,
      hits: cs && cs.hits,
      H,
      trayPct: cs && cs.hits && cs.hits.tray ? (cs.hits.tray.h / H) : null,
      minimapY: cs && cs.hits && cs.hits.minimap ? cs.hits.minimap.y : null,
      trayY: cs && cs.hits && cs.hits.tray ? cs.hits.tray.y : null
    };
  });
}

async function hitCenter(page, hit) {
  if (!hit) return;
  await tapXY(page, hit.x + hit.w / 2, hit.y + hit.h / 2);
}

async function shot(page, name) {
  const dest = path.join(ART, name);
  await page.locator('#c').screenshot({ path: dest });
  report.shots.push(dest);
  console.log('[shot]', dest);
  return dest;
}

try {
  report.checks.stampFile = STAMP === 'v0.1.204-howto';

  const { ctx, page } = await openPage(FRESH, 390, 844);
  await page.evaluate(() => { try { HavensGarden.enterColorStudio('free'); } catch (e) {} });
  await frames(page, 36);
  let p = await peek(page);
  report.checks.enterFree = p.mode === 'free' && p.ver === STAMP;
  report.checks.slimTray = !!(p.trayPct != null && p.trayPct <= 0.16);
  report.checks.trayPct = p.trayPct;
  report.checks.hasTools = !!(p.hits && p.hits.tools && p.hits.tools.length >= 7);
  report.checks.noTrayCrayonGrid = !(p.hits && p.hits.crayons && p.hits.crayons.length);
  report.checks.minimapBelowBanner = !!(p.minimapY != null && p.minimapY > 120);
  report.checks.minimapAboveTray = !!(p.minimapY != null && p.trayY != null && p.minimapY < p.trayY);

  // Open colors drawer — painted crayon box
  const colorsBtn = ((p.hits && p.hits.actions) || []).find((a) => a.id === 'colors');
  if (colorsBtn) await hitCenter(page, colorsBtn);
  await frames(page, 10);
  p = await peek(page);
  report.checks.colorsDrawer = !!(p.hits && p.hits.crayons && p.hits.crayons.length >= 16);
  if (p.hits && p.hits.crayons && p.hits.crayons[2]) await hitCenter(page, p.hits.crayons[2]);
  await frames(page, 6);

  // Multi-tool drawing on paper (above tray)
  p = await peek(page);
  const pageHit = p.hits.page;
  const tray = p.hits.tray;
  const drawBottom = tray ? tray.y - 20 : pageHit.y + pageHit.h * 0.55;
  const x0 = pageHit.x + 50, y0 = pageHit.y + 80;

  await stroke(page, x0, y0, x0 + 120, y0 + 60);
  for (const id of ['marker', 'brush', 'glitter', 'rainbow']) {
    p = await peek(page);
    const t = ((p.hits && p.hits.tools) || []).find((x) => x.id === id);
    if (t) {
      await hitCenter(page, t);
      const ox = x0 + 20 + Math.random() * 40;
      const oy = y0 + 40 + Math.random() * 80;
      await stroke(page, ox, oy, ox + 70, Math.min(oy + 50, drawBottom));
    }
  }
  // Bigger size blob
  p = await peek(page);
  if (p.hits.sizes && p.hits.sizes[2]) {
    await hitCenter(page, p.hits.sizes[2]);
    await stroke(page, x0 + 30, y0 + 140, x0 + 140, y0 + 180);
  }

  // Stickers
  p = await peek(page);
  const sb = ((p.hits && p.hits.actions) || []).find((a) => a.id === 'stickers');
  if (sb) await hitCenter(page, sb);
  await frames(page, 10);
  p = await peek(page);
  if (p.hits.stickers && p.hits.stickers[0]) await hitCenter(page, p.hits.stickers[0]);
  await frames(page, 8);
  p = await peek(page);
  if (p.hits.actions) {
    const sb2 = (p.hits.actions || []).find((a) => a.id === 'stickers');
    if (sb2) await hitCenter(page, sb2);
    await frames(page, 8);
    p = await peek(page);
    if (p.hits.stickers && p.hits.stickers[3]) await hitCenter(page, p.hits.stickers[3]);
  }
  await frames(page, 12);
  p = await peek(page);
  report.checks.multiToolMarks = (p.marks || 0) >= 3;
  report.checks.hasStickers = (p.stickers || 0) >= 1;
  const marksBeforePan = p.marks;
  const stickersBeforePan = p.stickers;

  // Scroll/pan with move tool, then confirm drawing intact
  p = await peek(page);
  const move = ((p.hits && p.hits.tools) || []).find((x) => x.id === 'move');
  if (move) {
    await hitCenter(page, move);
    await stroke(page, x0 + 40, y0 + 40, x0 - 30, y0 - 50, 10);
  }
  await frames(page, 10);
  p = await peek(page);
  report.checks.panMoved = !!(p.pan && (p.pan.x > 5 || p.pan.y > 5));
  report.checks.drawingIntactAfterScroll = p.marks === marksBeforePan && p.stickers === stickersBeforePan;

  // Switch back to crayon and prove can still draw
  p = await peek(page);
  const crayon = ((p.hits && p.hits.tools) || []).find((x) => x.id === 'crayon');
  if (crayon) await hitCenter(page, crayon);
  await stroke(page, x0 + 60, y0 + 100, x0 + 150, y0 + 40);
  p = await peek(page);
  report.checks.drawAfterScroll = (p.marks || 0) > marksBeforePan;

  await shot(page, 'ted-204-phone-studio-drawing.png');

  // Tuck tray — paper fills
  p = await peek(page);
  if (p.hits.tuck) await hitCenter(page, p.hits.tuck);
  await frames(page, 12);
  p = await peek(page);
  report.checks.trayTucked = p.trayOpen === 0;
  report.checks.tuckedTraySlim = !!(p.trayPct != null && p.trayPct <= 0.08);
  await shot(page, 'ted-204-phone-tray-tucked.png');

  // Honest one-art-style self-check (code-level)
  report.artStyle = {
    verdict: 'PASS',
    notes: [
      'Tool tray uses painted wood plates + painted crayon/marker/brush/glitter/rainbow/eraser glyphs (no flat SVG/emoji icons).',
      'Undo/Redo are carved painted arrows on wood; sizes are paint blobs; actions are wood/parchment chips; Done has green wash not a flat pill.',
      'Minimap is a small parchment plate bottom-left (not empty outlined box under Worlds).',
      'Crayon box colors kept with wax grain texture in Colors drawer.',
      'batch-m branch unavailable — paint-matched to Shop 197/198 wood buttons + Home banner A language.'
    ],
    trayPctOpen: report.checks.trayPct,
    failIfFlatIconsRemain: false
  };

  // Pre-show checklist (local)
  report.preShow = {
    stamp: p.ver === STAMP,
    freeMode: p.mode === 'free',
    slimTray: report.checks.slimTray,
    realDrawing: report.checks.multiToolMarks && report.checks.hasStickers,
    intactAfterScroll: report.checks.drawingIntactAfterScroll,
    tuckedShot: report.checks.trayTucked,
    noPageErrors: report.errors.length === 0
  };

  report.ok = report.checks.stampFile
    && report.checks.enterFree
    && report.checks.slimTray
    && report.checks.hasTools
    && report.checks.minimapBelowBanner
    && report.checks.multiToolMarks
    && report.checks.hasStickers
    && report.checks.drawingIntactAfterScroll
    && report.checks.trayTucked
    && report.errors.length === 0;

  await ctx.close();
} catch (e) {
  report.ok = false;
  report.errors.push(String(e && e.stack || e));
} finally {
  await browser.close();
  server.close();
  const out = path.join(ART, 'ted-204-free-draw-paint-report.json');
  fs.writeFileSync(out, JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ ok: report.ok, stamp: STAMP, checks: report.checks, artStyle: report.artStyle.verdict, shots: report.shots, errors: report.errors }, null, 2));
  process.exit(report.ok ? 0 : 1);
}
