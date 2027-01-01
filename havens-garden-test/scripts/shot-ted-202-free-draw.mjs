#!/usr/bin/env node
/**
 * Ted 202 — Free Draw art studio: tools, stickers, pan, undo, gallery, reload.
 * Phone + tablet, fresh + progressed. Proof shots for TEST publish.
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

const PROGRESSED = {
  ...FRESH,
  taughtPlant: 1, taughtHow: 1, cycles: 8,
  extras: {
    ...FRESH.extras,
    playerName: 'Ted', flowerPoints: 42, seeds: 10,
    howtoSeen: { menu: 1, color: 1, greenhouse: 1, run: 1, shop: 1 },
    journeyDone: { run: 1, greenhouse: 1, color: 1 },
    cbnArtStickers: {}, kidArtGallery: [], freeDrawGallery: [], freeDrawDraft: null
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
const report = { stamp: STAMP, ok: false, checks: {}, cycles: [], errors: [], shots: [] };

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
  if (!box) throw new Error('no canvas');
  const sx = box.x + (x / (await page.evaluate(() => W))) * box.width;
  const sy = box.y + (y / (await page.evaluate(() => H))) * box.height;
  await page.touchscreen.tap(sx, sy);
  await frames(page, 4);
}

async function stroke(page, x0, y0, x1, y1, steps = 12) {
  const dims = await page.evaluate(() => ({ W, H }));
  const box = await page.locator('#c').boundingBox();
  const to = (x, y) => ({
    x: box.x + (x / dims.W) * box.width,
    y: box.y + (y / dims.H) * box.height
  });
  const a = to(x0, y0), b = to(x1, y1);
  await page.touchscreen.tap(a.x, a.y); // ensure focus
  // Playwright touchscreen has no drag — use pointer events on canvas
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
    fire('pointerdown', x0, y0, 41);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      fire('pointermove', x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, 41);
    }
    fire('pointerup', x1, y1, 41);
  }, { x0, y0, x1, y1, steps });
  await frames(page, 6);
}

async function peekFree(page) {
  return page.evaluate(() => {
    const cs = HavensGarden.getColorStudio && HavensGarden.getColorStudio();
    const ex = HavensGarden.getExtras();
    return {
      state: HavensGarden.getState(),
      ver: HavensGarden.VER,
      mode: cs && cs.mode,
      tool: cs && cs.tool,
      marks: cs && cs.marks,
      stickers: cs && cs.stickers,
      undo: cs && cs.undo,
      trayOpen: cs && cs.trayOpen,
      paperCss: cs && cs.paperCss,
      pan: cs && cs.pan,
      hits: cs && cs.hits,
      draft: !!(ex && ex.freeDrawDraft && ex.freeDrawDraft.data),
      gallery: (ex && ex.freeDrawGallery && ex.freeDrawGallery.length) || 0,
      artSticker: !!(ex && ex.cbnArtStickers && ex.cbnArtStickers['free-draw']),
      muted: !!(window.AudioFX && AudioFX.isMuted && AudioFX.isMuted())
    };
  });
}

async function enterFree(page) {
  await page.evaluate(() => {
    try { HavensGarden.enterColorStudio('free'); } catch (e) {}
  });
  await frames(page, 30);
  return peekFree(page);
}

async function hitCenter(page, hit) {
  if (!hit) return;
  await tapXY(page, hit.x + hit.w / 2, hit.y + hit.h / 2);
}

async function runCycle(page, label, device) {
  const out = { label, device, steps: [] };
  let p = await enterFree(page);
  out.steps.push({ enter: { mode: p.mode, paper: p.paperCss, tray: p.trayOpen } });
  if (p.mode !== 'free') {
    out.ok = false;
    out.error = 'not in free mode';
    report.cycles.push(out);
    return out;
  }

  // Draw with crayon
  const vp = p.hits && p.hits.page;
  const cx0 = vp ? vp.x + vp.w * 0.35 : 120;
  const cy0 = vp ? vp.y + vp.h * 0.35 : 220;
  await stroke(page, cx0, cy0, cx0 + 80, cy0 + 40);
  p = await peekFree(page);
  out.steps.push({ crayonStroke: { marks: p.marks, undo: p.undo } });

  // Switch tools via hits
  const tools = (p.hits && p.hits.tools) || [];
  for (const id of ['marker', 'brush', 'glitter', 'rainbow']) {
    const t = tools.find((x) => x.id === id);
    if (t) {
      await hitCenter(page, t);
      await stroke(page, cx0 + 20, cy0 + 60, cx0 + 90, cy0 + 90);
    }
  }
  p = await peekFree(page);
  out.steps.push({ multiTools: { tool: p.tool, marks: p.marks } });

  // Size dots
  const sizes = (p.hits && p.hits.sizes) || [];
  if (sizes[2]) await hitCenter(page, sizes[2]);
  await stroke(page, cx0, cy0 + 110, cx0 + 70, cy0 + 130);

  // Stickers drawer
  const stickersBtn = ((p.hits && p.hits.actions) || []).find((a) => a.id === 'stickers');
  if (stickersBtn) await hitCenter(page, stickersBtn);
  await frames(page, 10);
  p = await peekFree(page);
  const stickerHit = (p.hits && p.hits.stickers && p.hits.stickers[0]);
  if (stickerHit) await hitCenter(page, stickerHit);
  await frames(page, 12);
  p = await peekFree(page);
  out.steps.push({ sticker: { count: p.stickers } });

  // Drag sticker a bit
  if (p.stickers > 0 && vp) {
    await stroke(page, vp.x + vp.w * 0.5, vp.y + vp.h * 0.45, vp.x + vp.w * 0.55, vp.y + vp.h * 0.5, 6);
  }

  // Undo
  p = await peekFree(page);
  if (p.hits && p.hits.undo) await hitCenter(page, p.hits.undo);
  await frames(page, 6);
  p = await peekFree(page);
  out.steps.push({ afterUndo: { undo: p.undo, redo: p.hits && p.hits.redo } });
  if (p.hits && p.hits.redo) await hitCenter(page, p.hits.redo);

  // Move / pan tool
  const move = tools.find((x) => x.id === 'move') || ((await peekFree(page)).hits.tools || []).find((x) => x.id === 'move');
  if (move) {
    await hitCenter(page, move);
    await stroke(page, cx0, cy0, cx0 - 40, cy0 - 30, 8);
  }
  p = await peekFree(page);
  out.steps.push({ pan: p.pan });

  // Leave and come back — draft must remain
  await page.evaluate(() => { try { HavensGarden.goTitleHome(); } catch (e) {} });
  await frames(page, 20);
  p = await enterFree(page);
  out.steps.push({ reloadDraft: { draft: p.draft, marks: p.marks, paper: p.paperCss } });

  // My Drawings / Done save
  p = await peekFree(page);
  const done = ((p.hits && p.hits.actions) || []).find((a) => a.id === 'done');
  if (done) await hitCenter(page, done);
  await frames(page, 40);
  // May have flown to greenhouse — re-enter free and open gallery
  await page.evaluate(() => { try { HavensGarden.enterColorStudio('free'); } catch (e) {} });
  await frames(page, 24);
  p = await peekFree(page);
  const gal = ((p.hits && p.hits.actions) || []).find((a) => a.id === 'gallery');
  if (gal) await hitCenter(page, gal);
  await frames(page, 16);
  p = await peekFree(page);
  out.steps.push({ gallery: { n: p.gallery, artSticker: p.artSticker, open: p.hits && !!p.hits.gallery } });

  out.ok = p.mode === 'free' && (p.gallery >= 1 || p.draft);
  report.cycles.push(out);
  return out;
}

async function shot(page, name) {
  const dest = path.join(ART, name);
  await page.locator('#c').screenshot({ path: dest });
  report.shots.push(dest);
  console.log('[shot]', dest);
  return dest;
}

try {
  report.checks.stampFile = STAMP === 'v0.1.202-howto';

  // Phone fresh — studio tray shot
  {
    const { ctx, page } = await openPage(FRESH, 390, 844);
    await enterFree(page);
    await frames(page, 20);
    let p = await peekFree(page);
    report.checks.phoneFreshEnter = p.mode === 'free';
    report.checks.phoneHasTray = !!(p.hits && p.hits.tools && p.hits.tools.length >= 6);
    report.checks.phoneHasCrayons = !!(p.hits && p.hits.crayons && p.hits.crayons.length >= 16);
    await shot(page, 'ted-202-phone-studio-tray.png');

    // Draw multi-tool + sticker for second shot
    const vp = p.hits.page;
    await stroke(page, vp.x + 40, vp.y + 60, vp.x + 160, vp.y + 140);
    const marker = (p.hits.tools || []).find((t) => t.id === 'marker');
    if (marker) { await hitCenter(page, marker); await stroke(page, vp.x + 80, vp.y + 80, vp.x + 180, vp.y + 40); }
    const brush = (p.hits.tools || []).find((t) => t.id === 'brush');
    if (brush) { await hitCenter(page, brush); await stroke(page, vp.x + 50, vp.y + 160, vp.x + 140, vp.y + 200); }
    const glitter = (p.hits.tools || []).find((t) => t.id === 'glitter');
    if (glitter) { await hitCenter(page, glitter); await stroke(page, vp.x + 100, vp.y + 100, vp.x + 200, vp.y + 160); }
    const stickersBtn = (p.hits.actions || []).find((a) => a.id === 'stickers');
    if (stickersBtn) await hitCenter(page, stickersBtn);
    await frames(page, 10);
    p = await peekFree(page);
    if (p.hits.stickers && p.hits.stickers[0]) await hitCenter(page, p.hits.stickers[0]);
    if (p.hits.stickers && p.hits.stickers[1]) await hitCenter(page, p.hits.stickers[1]);
    // reopen stickers for second sticker — first close then open
    await frames(page, 12);
    p = await peekFree(page);
    if (!(p.stickers >= 1)) {
      const sb = ((p.hits.actions) || []).find((a) => a.id === 'stickers');
      if (sb) await hitCenter(page, sb);
      p = await peekFree(page);
      if (p.hits.stickers && p.hits.stickers[2]) await hitCenter(page, p.hits.stickers[2]);
    }
    await frames(page, 16);
    await shot(page, 'ted-202-phone-drawing-tools-stickers.png');

    await runCycle(page, 'phone-fresh', 'phone');

    // My Drawings shot
    p = await peekFree(page);
    if (!(p.hits && p.hits.gallery)) {
      const gal = ((p.hits && p.hits.actions) || []).find((a) => a.id === 'gallery');
      if (gal) await hitCenter(page, gal);
      await frames(page, 12);
    }
    await shot(page, 'ted-202-phone-my-drawings.png');
    await ctx.close();
  }

  // Phone progressed
  {
    const { ctx, page } = await openPage(PROGRESSED, 390, 844);
    const cyc = await runCycle(page, 'phone-progressed', 'phone');
    report.checks.phoneProgressed = !!cyc.ok;
    await ctx.close();
  }

  // Tablet fresh + shot
  {
    const { ctx, page } = await openPage(FRESH, 1180, 820);
    await enterFree(page);
    await frames(page, 20);
    let p = await peekFree(page);
    const vp = p.hits.page;
    await stroke(page, vp.x + 80, vp.y + 80, vp.x + 280, vp.y + 180);
    const rainbow = (p.hits.tools || []).find((t) => t.id === 'rainbow');
    if (rainbow) { await hitCenter(page, rainbow); await stroke(page, vp.x + 120, vp.y + 120, vp.x + 320, vp.y + 80); }
    const sb = (p.hits.actions || []).find((a) => a.id === 'stickers');
    if (sb) await hitCenter(page, sb);
    await frames(page, 8);
    p = await peekFree(page);
    if (p.hits.stickers && p.hits.stickers[0]) await hitCenter(page, p.hits.stickers[0]);
    await frames(page, 12);
    await shot(page, 'ted-202-tablet-studio.png');
    const cyc = await runCycle(page, 'tablet-fresh', 'tablet');
    report.checks.tabletFresh = !!cyc.ok;
    // rotate to portrait-ish by resizing
    await page.setViewportSize({ width: 820, height: 1180 });
    await frames(page, 30);
    p = await peekFree(page);
    report.checks.tabletRotateSurvives = p.mode === 'free' && !!(p.paperCss && p.paperCss.w);
    await page.setViewportSize({ width: 1180, height: 820 });
    await frames(page, 20);
    await ctx.close();
  }

  // Tablet progressed
  {
    const { ctx, page } = await openPage(PROGRESSED, 1180, 820);
    const cyc = await runCycle(page, 'tablet-progressed', 'tablet');
    report.checks.tabletProgressed = !!cyc.ok;
    await ctx.close();
  }

  report.checks.noPageErrors = report.errors.length === 0;
  report.ok = report.checks.stampFile
    && report.checks.phoneHasTray
    && report.checks.phoneHasCrayons
    && report.cycles.every((c) => c.ok)
    && report.shots.length >= 4;

  fs.writeFileSync(path.join(ART, 'ted-202-free-draw-report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ ok: report.ok, checks: report.checks, cycles: report.cycles.map((c) => ({ label: c.label, ok: c.ok, steps: c.steps.length })), errors: report.errors, shots: report.shots }, null, 2));
} finally {
  await browser.close();
  server.close();
}
process.exit(report.ok ? 0 : 1);
