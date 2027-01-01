#!/usr/bin/env node
/**
 * Ted 194 chrome + world title signs — Home Worlds/Share pills, Haven scale,
 * W2/W3 map titles, level-picker game+world titles.
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer } from 'http';
import { createReadStream, statSync } from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const ART = '/opt/cursor/artifacts';
fs.mkdirSync(ART, { recursive: true });
const STAMP = fs.readFileSync(path.join(ROOT, 'STAMP'), 'utf8').trim();

function ct(p) {
  const ext = path.extname(p).toLowerCase();
  if (ext === '.html') return 'text/html';
  if (ext === '.js') return 'text/javascript';
  if (ext === '.css') return 'text/css';
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  if (ext === '.svg') return 'image/svg+xml';
  if (ext === '.json' || ext === '.webmanifest') return 'application/json';
  if (ext === '.woff2') return 'font/woff2';
  return 'application/octet-stream';
}

async function serve(root) {
  const server = createServer((req, res) => {
    const u = new URL(req.url, 'http://127.0.0.1');
    let rel = decodeURIComponent(u.pathname);
    if (rel === '/') rel = '/index.html';
    const file = path.join(root, rel.replace(/^\//, ''));
    if (!file.startsWith(root) || !fs.existsSync(file) || statSync(file).isDirectory()) {
      res.writeHead(404); res.end('404'); return;
    }
    res.writeHead(200, { 'Content-Type': ct(file) });
    createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { server, port: server.address().port };
}

async function frames(page, n) {
  await page.evaluate(async (n) => {
    for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r));
  }, n);
}

const report = { stamp: STAMP, ok: false, checks: {}, errors: [] };

(async () => {
  const { server, port } = await serve(ROOT);
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  page.on('pageerror', (e) => report.errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') report.errors.push(m.text()); });

  await page.goto(`http://127.0.0.1:${port}/index.html`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction((v) => window.HavensGarden && HavensGarden.VER === v && window.Assets && Assets.ready, STAMP, { timeout: 180000 });
  await frames(page, 20);

  // Skip title into Home
  await page.evaluate(() => {
    if (typeof HavensGarden.goTitleHome === 'function') HavensGarden.goTitleHome();
    else if (typeof HavensGarden.enterMenu === 'function') HavensGarden.enterMenu();
  });
  await frames(page, 12);

  const home = await page.evaluate(() => {
    const hit = HavensGarden.getHits ? HavensGarden.getHits() : {};
    const tiles = HavensGarden.getMenuPlaces ? HavensGarden.getMenuPlaces() : [];
    return {
      ver: HavensGarden.VER,
      worlds: !!(hit && hit.worldsChip),
      share: !!(hit && hit.shareChip),
      tileIds: tiles.map((t) => t.id || t.stopId || t.kind).filter(Boolean),
      tileCount: tiles.length,
      hasWorldsTile: tiles.some((t) => /world/i.test(String(t.id || t.label || ''))),
      hasShareTile: tiles.some((t) => /share/i.test(String(t.id || t.label || ''))),
      bannerBottom: HavensGarden.bannerBottom ? HavensGarden.bannerBottom() : null
    };
  });
  report.checks.home = home;
  await page.screenshot({ path: path.join(ART, 'ted-194-home-chrome.png'), fullPage: false });

  // Haven scale
  await page.evaluate(() => {
    HavensGarden.startRunner(false, { skipIntro: 1, skipCard: 1, worldId: 'meadow' });
  });
  await frames(page, 16);
  const haven = await page.evaluate(() => {
    const r = window.HGRunner;
    return r ? { ratio: r.HAVEN_H_RATIO } : null;
  });
  report.checks.haven = haven;
  await page.screenshot({ path: path.join(ART, 'ted-194-haven-scale.png'), fullPage: false });

  // Unlock W2 and open map
  await page.evaluate(() => {
    const ex = HavensGarden.getExtras();
    ex.world1BugGate = 1;
    if (!ex.bugs1) ex.bugs1 = {};
    ['ladybug', 'grasshopper', 'rolypoly', 'woollybear', 'monarch', 'morpho', 'swallowtail', 'meadow', 'honeybee', 'emperor', 'cabbage', 'firefly']
      .forEach((id) => { ex.bugs1[id] = 1; });
    ex.world2 = ex.world2 || { runs: {}, levels: {}, bugs: [], gate: 0 };
    HavensGarden.persist && HavensGarden.persist('ted194-titles');
    HavensGarden.enterWorldPlay(2);
  });
  await page.waitForFunction(() => window.HGWorld2 && HGWorld2.ready && HGWorld2.ready(), null, { timeout: 60000 }).catch(() => null);
  await frames(page, 20);
  await page.evaluate(() => {
    HGWorld2.setView(innerWidth, innerHeight);
    HGWorld2.draw(document.querySelector('canvas').getContext('2d'));
  });
  await page.screenshot({ path: path.join(ART, 'ted-194-w2-title-map.png'), fullPage: false });

  // Open Vine Run card
  const vine = await page.evaluate(() => {
    const h = HGWorld2;
    h.setView(innerWidth, innerHeight);
    h.draw(document.querySelector('canvas').getContext('2d'));
    const p = h.peek();
    const stop = (p.stops || []).find((s) => s.id === 'vines') || (p.stops || [])[0];
    if (stop) {
      const x = stop.x + (stop.w || 0) / 2;
      const y = stop.y + (stop.h || 0) / 2;
      h.press(x, y);
      if (h.release) h.release(x, y);
    }
    h.draw(document.querySelector('canvas').getContext('2d'));
    return { mode: h.peek().mode, stopId: stop && stop.id };
  });
  report.checks.vineCard = vine;
  await frames(page, 10);
  await page.screenshot({ path: path.join(ART, 'ted-194-w2-vine-card.png'), fullPage: false });

  // W3 map title
  await page.evaluate(() => {
    const ex = HavensGarden.getExtras();
    ex.world2 = { runs: { vines: 1, canopy: 1, orchids: 1 }, levels: { vines: 1, canopy: 1, orchids: 1 }, bugs: [], gate: 1 };
    ex.world3Open = 1;
    HavensGarden.persist && HavensGarden.persist('ted194-w3');
    HavensGarden.enterWorldPlay(3);
  });
  await page.waitForFunction(() => window.HGWorld3 && HGWorld3.ready && HGWorld3.ready(), null, { timeout: 60000 }).catch(() => null);
  await frames(page, 20);
  await page.evaluate(() => {
    HGWorld3.setView(innerWidth, innerHeight);
    HGWorld3.draw(document.querySelector('canvas').getContext('2d'));
  });
  await page.screenshot({ path: path.join(ART, 'ted-194-w3-title-map.png'), fullPage: false });

  // Worlds board wood sign
  await page.evaluate(() => HavensGarden.enterWorldsMap());
  await frames(page, 12);
  await page.screenshot({ path: path.join(ART, 'ted-194-worlds-board.png'), fullPage: false });

  report.checks.havenOk = !!(haven && Math.abs(haven.ratio - 0.272) < 0.001);
  report.checks.homeChromeOk = !!(home.worlds && home.share && !home.hasWorldsTile && !home.hasShareTile);
  report.ok = report.checks.havenOk && report.checks.homeChromeOk && report.errors.length === 0 && home.ver === STAMP;

  fs.writeFileSync(path.join(ART, 'ted-194-chrome-titles.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));

  await browser.close();
  server.close();
  process.exit(report.ok ? 0 : 1);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
