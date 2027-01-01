#!/usr/bin/env node
import { chromium } from '@playwright/test';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ART = '/opt/cursor/artifacts';
const STAMP = fs.readFileSync(path.join(ROOT, 'STAMP'), 'utf8').trim();
const FRESH = {
  v: 9, schemaVersion: 9, step: 'ready', nurseryMode: 'ready',
  beds: [null, null, null, null], outdoorBeds: [], bouquet: [], album: [], plantReserve: [],
  gardenBaskets: [0, 0, 0, 0, 0], taughtPlant: 0, taughtHow: 0, cycles: 0,
  extras: {
    flowerPoints: 0, seeds: 0, playerName: 'Ada', jarsFull: 0,
    howtoSeen: { menu: 1 },
    bugs: {}, owned: {}, worlds: { runs: {}, wins: {} },
    journeyDone: {}, cbnDone: [], cbnFill: {},
    levelsE: { v: 1, done: {}, runs: {}, seen: { menu: 1 }, at: null },
    stats: { sales: 0, flowersSold: 0 }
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
const frames = async (page, n = 20) => {
  for (let i = 0; i < n; i++) await page.evaluate(() => { try { if (typeof tick === 'function') tick(1 / 30); } catch (e) {} });
};
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
const page = await ctx.newPage();
await page.addInitScript(({ raw }) => {
  localStorage.clear();
  localStorage.setItem('havensGarden.birthday.v2', JSON.stringify(raw));
  try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e) {}
  Object.defineProperty(navigator, 'serviceWorker', { get: () => undefined });
}, { raw: FRESH });
await page.goto(`http://127.0.0.1:${port}/index.html?nosplash=1&t=${Date.now()}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForFunction((v) => window.HavensGarden && HavensGarden.VER === v && window.Assets && Assets.ready, STAMP, { timeout: 180000 });
await frames(page, 24);
await page.evaluate(() => {
  try { if (window.HGCoach && HGCoach.dismiss) HGCoach.dismiss(); } catch (e) {}
  try { HavensGarden.goTitleHome(); } catch (e) {}
});
await frames(page, 36);
await page.screenshot({ path: path.join(ART, 'ted-200-phone-home-p1.png'), fullPage: false });
await page.evaluate(() => { try { HavensGarden.setHomePage(2); } catch (e) {} });
await frames(page, 24);
await page.screenshot({ path: path.join(ART, 'ted-200-phone-home-p2.png'), fullPage: false });
const probe = await page.evaluate(() => ({
  state: HavensGarden.getState(),
  stamp: HavensGarden.VER,
  page: HavensGarden.getHomePage(),
  orange: !!(Assets.get && Assets.get('kitBflyOrangeComposite'))
}));
console.log(JSON.stringify(probe));
await browser.close();
server.close();
