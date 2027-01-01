#!/usr/bin/env node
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
function ct(p) {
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
    let rel = decodeURIComponent(u.pathname); if (rel === '/') rel = '/index.html';
    const file = path.join(root, rel.replace(/^\//, ''));
    if (!file.startsWith(root) || !fs.existsSync(file) || statSync(file).isDirectory()) { res.writeHead(404); res.end('404'); return; }
    res.writeHead(200, { 'Content-Type': ct(file) }); createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { server, port: server.address().port };
}

async function main() {
  const { server, port } = await serve(ROOT);
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const report = { errors: [], worlds: null, enter: null };
  page.on('pageerror', (e) => report.errors.push(String(e)));
  page.on('response', (r) => { if (r.status() === 404) report.errors.push('404 ' + r.url()); });
  await page.goto(`http://127.0.0.1:${port}/?nosplash=1`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.HavensGarden && window.HGWorld2 && window.HGWorld3, { timeout: 25000 });
  await page.evaluate(() => {
    try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e) {}
    HavensGarden.setCoachQuiet && HavensGarden.setCoachQuiet(1);
    HavensGarden.goTitleHome && HavensGarden.goTitleHome();
  });
  await page.waitForTimeout(400);
  await page.evaluate(() => HavensGarden.enterAchievements && HavensGarden.enterAchievements());
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(ART, 'ted-192-worlds-map-locked.png') });
  report.worlds = await page.evaluate(() => {
    const hits = HavensGarden.getHits().achieveWorlds || [];
    return {
      state: HavensGarden.getState(),
      cards: hits.map((h) => ({ id: h.id, on: h.on })),
      HGWorld2: !!window.HGWorld2,
      HGWorld3: !!window.HGWorld3,
      HGStars: !!window.HGStars
    };
  });
  // Unlock W2 via bug gate and enter
  await page.evaluate(() => {
    const ex = HavensGarden.getExtras();
    ex.world1BugGate = 1;
    // Mark enough bugs for count APIs
    if (!ex.bugs1) ex.bugs1 = {};
    ['ladybug','grasshopper','rolypoly','woollybear','monarch','morpho','swallowtail','meadow','honeybee','emperor','cabbage','firefly'].forEach((id) => { ex.bugs1[id] = 1; });
    HavensGarden.persist && HavensGarden.persist('test');
    HavensGarden.enterAchievements();
  });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(ART, 'ted-192-worlds-map-open.png') });
  report.enter = await page.evaluate(async () => {
    const w2 = (HavensGarden.getHits().achieveWorlds || []).find((h) => h.id === 'w2');
    if (!w2 || !w2.on) return { ok: false, reason: 'w2-locked', hits: HavensGarden.getHits().achieveWorlds };
    // Tap via enterWorldPlay export if present, else choosePlace path
    if (HavensGarden.enterWorldPlay) HavensGarden.enterWorldPlay(2);
    else HavensGarden.choosePlace('worlds');
    await new Promise((r) => setTimeout(r, 200));
    // Force wake/ready
    if (HGWorld2) { HGWorld2.wake(); HGWorld2.setView(innerWidth, innerHeight); }
    return {
      ok: true,
      state: HavensGarden.getState(),
      peek: HGWorld2 && HGWorld2.peek ? HGWorld2.peek() : null,
      ready: HGWorld2 && HGWorld2.ready ? HGWorld2.ready() : null
    };
  });
  await page.waitForTimeout(800);
  await page.screenshot({ path: path.join(ART, 'ted-192-glasshouse.png') });
  fs.writeFileSync(path.join(ART, 'ted-192-worlds.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  await browser.close(); server.close();
  process.exit(report.errors.length || !report.worlds?.HGWorld2 ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
