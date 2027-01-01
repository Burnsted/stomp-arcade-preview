#!/usr/bin/env node
/**
 * Ted 8:19 — Bug Book go-routes + Settings Start over / ?reset=1.
 * Fresh save: open Bug Book, tap a missing bug → lands in that game with coach.
 * Audit earn routes. Settings hold Start over → confirm card.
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

function contentType(p) {
  if (p.endsWith('.html')) return 'text/html';
  if (p.endsWith('.js')) return 'text/javascript';
  if (p.endsWith('.css')) return 'text/css';
  if (p.endsWith('.webp')) return 'image/webp';
  if (p.endsWith('.png')) return 'image/png';
  if (p.endsWith('.svg')) return 'image/svg+xml';
  if (p.endsWith('.json') || p.endsWith('.webmanifest')) return 'application/json';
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
    res.writeHead(200, { 'Content-Type': contentType(file) });
    createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { server, port: server.address().port };
}

async function main() {
  const { server, port } = await serve(ROOT);
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const report = { bugs: [], go: null, reset: null, errors: [] };
  page.on('pageerror', (e) => report.errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') report.errors.push(m.text()); });

  await page.goto(`http://127.0.0.1:${port}/?nosplash=1`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.HavensGarden && HavensGarden.getState, { timeout: 20000 });
  await page.evaluate(() => {
    try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e) {}
    HavensGarden.setCoachQuiet && HavensGarden.setCoachQuiet(1);
    // Fresh-ish: clear bugs so missing slots show
    const ex = HavensGarden.EX ? HavensGarden.EX() : null;
  });
  // Skip title → home
  await page.evaluate(() => {
    if (HavensGarden.goTitleHome) HavensGarden.goTitleHome();
    else if (HavensGarden.enterBugBook) {/* later */}
  });
  await page.waitForTimeout(400);
  await page.evaluate(() => { if (HavensGarden.enterBugBook) HavensGarden.enterBugBook(); });
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(ART, 'ted-191-bugbook-missing.png'), fullPage: false });

  const audit = await page.evaluate(() => {
    const list = (window.HGBugs1 && HGBugs1.list(HavensGarden.EX ? HavensGarden.EX() : {})) || [];
    const where = (window.HGBugs1 && HGBugs1.WHERE) || {};
    return list.map((b) => ({
      id: b.id, stop: b.stop, where: where[b.stop] || b.stop, need: b.need, have: b.have, found: b.found
    }));
  });
  report.bugs = audit;

  // Tap first missing cell via HGBugs1.peek cells
  const go = await page.evaluate(() => {
    HavensGarden.setCoachQuiet && HavensGarden.setCoachQuiet(0);
    const peek = HGBugs1.peek();
    const miss = (peek.cells || []).find((c) => !c.found);
    if (!miss) return { ok: false, reason: 'no-missing' };
    const act = HGBugs1.press(miss.x + miss.w / 2, miss.y + miss.h / 2);
    const stop = HGBugs1.goTarget();
    if (act === 'go' && stop) {
      // Mirror game.js goFindBugAt
      if (HavensGarden.choosePlace) HavensGarden.choosePlace(stop);
      return { ok: true, act, stop, state: HavensGarden.getState && HavensGarden.getState() };
    }
    return { ok: false, act, stop, state: HavensGarden.getState && HavensGarden.getState() };
  });
  report.go = go;
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(ART, 'ted-191-bugbook-go.png'), fullPage: false });

  // Settings Start over confirm card
  await page.evaluate(() => {
    if (HavensGarden.enterSettings) HavensGarden.enterSettings();
    if (HavensGarden.askPreviewReset) HavensGarden.askPreviewReset('settings');
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(ART, 'ted-191-reset-confirm.png'), fullPage: false });
  const resetHits = await page.evaluate(() => {
    const h = HavensGarden.getHits();
    return { yes: !!h.resetYes, no: !!h.resetNo, hold: !!h.resetHold };
  });
  report.reset = resetHits;

  // Dead-end audit: woolly/cabbage/emperor must credit journeyDone
  const routes = await page.evaluate(() => {
    const ex = { journeyDone: { greenhouse: 1, market: 1, color: 1 }, ghBlooms: 0, cbnDone: [], stats: { sales: 0 }, bugs: {}, discoveredButterflies: {}, worlds: { wins: {} } };
    const list = HGBugs1.list(ex);
    return {
      woollybear: list.find((b) => b.id === 'woollybear'),
      cabbage: list.find((b) => b.id === 'cabbage'),
      emperor: list.find((b) => b.id === 'emperor')
    };
  });
  report.deadEndFixed = {
    woollybear: !!(routes.woollybear && routes.woollybear.found),
    cabbage: !!(routes.cabbage && routes.cabbage.found),
    emperor: !!(routes.emperor && routes.emperor.found)
  };

  fs.writeFileSync(path.join(ART, 'ted-191-bugbook-reset.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  await browser.close();
  server.close();
  const fail = !report.deadEndFixed.woollybear || !report.deadEndFixed.cabbage || !report.deadEndFixed.emperor
    || !report.reset.yes || report.errors.length;
  process.exit(fail ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
