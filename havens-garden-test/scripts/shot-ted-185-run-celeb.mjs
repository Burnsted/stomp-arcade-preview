#!/usr/bin/env node
/**
 * Ted 185 — real-play shots:
 *  1) Flower Run mid-run upright SBS vs v0.1.177 (phone + tablet)
 *  2) Celebration card (Market You did it!) — no cart, Home clear of rows
 */
import { chromium } from '@playwright/test';
import { execSync } from 'child_process';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const CUR = path.resolve(HERE, '..');
const REPO = path.resolve(CUR, '../..');
const OUT = '/opt/cursor/artifacts';
const TMP177 = '/tmp/hg-177-flower-run';
const PORT_CUR = 8960;
const PORT_177 = 8961;
fs.mkdirSync(OUT, { recursive: true });

const STAMP = fs.readFileSync(path.join(CUR, 'STAMP'), 'utf8').trim();

const PROGRESS = {
  v: 9, schemaVersion: 9, step: 'ready', nurseryMode: 'ready',
  beds: [null, null, null, null], outdoorBeds: [], bouquet: [], album: [], plantReserve: [],
  gardenBaskets: [0, 0, 0, 0, 0], taughtPlant: 1, taughtHow: 1, cycles: 2,
  extras: {
    flowerPoints: 40, seeds: 4, playerName: 'Ted',
    packKinds: { daisy: 1 }, packs: { daisy: 4 },
    howtoSeen: { menu: 1, run: 1 },
    bugs: {}, owned: {}, worlds: { runs: { meadow: 1 }, wins: { meadow: 0 }, best: {} },
    journeyDone: { run: 1 }, cbnDone: [], cbnFill: {},
    levelsE: { v: 1, done: { run: 0 }, runs: {}, seen: { run: 1 }, at: null }
  }
};

if (!fs.existsSync(path.join(TMP177, 'index.html'))) {
  fs.rmSync(TMP177, { recursive: true, force: true });
  fs.mkdirSync(TMP177, { recursive: true });
  execSync(`git -C "${REPO}" archive d4cb4f14 arcade/havens-garden | tar -x -C "${TMP177}" --strip-components=2`, { stdio: 'inherit' });
}

function serve(root, port) {
  const server = http.createServer((req, res) => {
    let u = decodeURIComponent((req.url || '/').split('?')[0]);
    if (u === '/') u = '/index.html';
    const fp = path.join(root, u.replace(/^\//, ''));
    if (!fp.startsWith(root) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
      res.writeHead(404); res.end(''); return;
    }
    const ext = path.extname(fp);
    const ct = ext === '.js' ? 'text/javascript' : ext === '.html' ? 'text/html'
      : /\.svg$/.test(ext) ? 'image/svg+xml' : /\.webp$/.test(ext) ? 'image/webp'
        : /\.png$/.test(ext) ? 'image/png' : 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': ct, 'Cache-Control': 'no-store' });
    fs.createReadStream(fp).pipe(res);
  });
  return new Promise((r) => server.listen(port, '127.0.0.1', () => r(server)));
}

async function boot(page, port, stamp, progress) {
  await page.addInitScript(({ raw }) => {
    localStorage.clear();
    localStorage.setItem('havensGarden.birthday.v2', JSON.stringify(raw));
    try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e) {}
    Object.defineProperty(navigator, 'serviceWorker', { get: () => undefined });
  }, { raw: progress || PROGRESS });
  await page.goto(`http://127.0.0.1:${port}/index.html?nosplash=1&t=${Date.now()}`, {
    waitUntil: 'domcontentloaded', timeout: 120000
  });
  await page.waitForFunction(
    (v) => window.HavensGarden && HavensGarden.VER === v && window.Assets && Assets.ready && window.HGRunner,
    stamp, { timeout: 180000 }
  );
}

async function midRun(page, withTarget) {
  return page.evaluate(async ({ withTarget }) => {
    try { HGCoach.dismiss && HGCoach.dismiss(); } catch (e) {}
    HavensGarden.goTitleHome();
    const opts = { skipIntro: 1, skipCard: 1, skipLevels: 1, seed: 4242, worldId: 'meadow' };
    if (withTarget) { opts.goal = 20; opts.targetFlower = 'daisy'; }
    HavensGarden.startRunner(false, opts);
    for (let i = 0; i < 45; i++) HGRunner.debugAdvance(0.05);
    HGRunner.debugClearPowers();
    for (let i = 0; i < 10; i++) await new Promise((r) => requestAnimationFrame(r));
    const probe = HGRunner.layoutProbe ? HGRunner.layoutProbe() : {};
    const hits = HavensGarden.hitTestSnapshot ? HavensGarden.hitTestSnapshot() : {};
    return { ver: HavensGarden.VER, probe, toShop: hits.market && hits.market.toShop };
  }, { withTarget });
}

function sideBySide(leftPath, rightPath, outPath, captions) {
  execSync(`python3 - <<'PY'
from PIL import Image, ImageDraw, ImageFont
L = Image.open(${JSON.stringify(leftPath)}).convert('RGBA')
R = Image.open(${JSON.stringify(rightPath)}).convert('RGBA')
gap, labelH = 16, 40
w = L.width + gap + R.width
h = max(L.height, R.height) + labelH
out = Image.new('RGBA', (w, h), (26, 24, 20, 255))
d = ImageDraw.Draw(out)
try: font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 22)
except Exception: font = ImageFont.load_default()
d.text((12, 10), ${JSON.stringify(captions[0])}, fill=(255, 248, 231, 255), font=font)
d.text((L.width + gap + 12, 10), ${JSON.stringify(captions[1])}, fill=(255, 248, 231, 255), font=font)
out.paste(L, (0, labelH), L)
out.paste(R, (L.width + gap, labelH), R)
out.convert('RGB').save(${JSON.stringify(outPath)})
print(${JSON.stringify(outPath)})
PY`);
  return outPath;
}

const stamp177 = fs.readFileSync(path.join(TMP177, 'STAMP'), 'utf8').trim();
const s177 = await serve(TMP177, PORT_177);
const sCur = await serve(CUR, PORT_CUR);
const browser = await chromium.launch({ headless: true });
const report = { stamp177, stampCur: STAMP, ok: false, pairs: [], celeb: null };

for (const vp of [
  { w: 390, h: 844, name: 'phone' },
  { w: 820, h: 1180, name: 'tablet' }
]) {
  let left, right;
  {
    const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h } });
    const page = await ctx.newPage();
    await boot(page, PORT_177, stamp177);
    const info = await midRun(page, false);
    left = path.join(OUT, `ted-185-run-177-${vp.name}.png`);
    await page.screenshot({ path: left });
    report.pairs.push({ vp: vp.name, side: '177', path: left, info });
    await ctx.close();
  }
  {
    const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h } });
    const page = await ctx.newPage();
    await boot(page, PORT_CUR, STAMP);
    const info = await midRun(page, true);
    right = path.join(OUT, `ted-185-run-cur-${vp.name}.png`);
    await page.screenshot({ path: right });
    const sbs = path.join(OUT, `ted-185-run-sbs-${vp.name}.png`);
    sideBySide(left, right, sbs, ['v0.1.177 (baseline)', STAMP + ' (185)']);
    report.pairs.push({ vp: vp.name, side: 'cur', path: right, sbs, info });
    await ctx.close();
  }
}

// Celebration card — Market L3 finish (Level 3 row + place/Levels buttons)
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  const celebProgress = JSON.parse(JSON.stringify(PROGRESS));
  celebProgress.extras.flowerPoints = 130;
  celebProgress.extras.jarsFull = 2;
  celebProgress.extras.levelsE = { v: 1, done: { market: 2 }, runs: {}, seen: { market: 1 }, at: null };
  await boot(page, PORT_CUR, STAMP, celebProgress);
  await page.evaluate(() => {
    try {
      HavensGarden.clearTrophyCelebration && HavensGarden.clearTrophyCelebration();
      HavensGarden.setBouquet(['daisy', 'tulip', 'sunflower', 'daisy', 'tulip', 'sunflower']);
      const ex = HavensGarden.getExtras();
      ex.jarsFull = Math.max(ex.jarsFull | 0, 2);
      HavensGarden.enterMarket();
      HGLevelsE.play('market', 3);
      HavensGarden.debugEarnBadge && HavensGarden.debugEarnBadge('market', 'bronze');
    } catch (e) {}
  });
  for (let i = 0; i < 12; i++) {
    await page.evaluate(() => { try { HGLevelsE.draw(); HGLevelsE.update(0.02); } catch (e) {} });
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(r)));
  }
  await page.evaluate(() => {
    try {
      const sellKind = (kind) => {
        const hit = (HGLevelsE.peek().slots || []).find((q) => q.kind === kind);
        if (hit) HGLevelsE.marketTap({ x: hit.x + hit.w / 2, y: hit.y + hit.h / 2 });
      };
      for (let i = 0; i < 4; i++) sellKind('flower');
      sellKind('jar'); sellKind('jar');
      const peek = HGLevelsE.peek();
      const have = (peek.have || []).reduce((q, row) => q + (row[1] | 0), 0);
      if (have < 6) {
        HGLevelsE.event('market', ['flower', 'flower', 'flower', 'flower', 'jar', 'jar']);
        HavensGarden.getExtras().flowerPoints = (HavensGarden.getExtras().flowerPoints | 0) + 10;
      }
    } catch (e) {}
  });
  for (let i = 0; i < 90; i++) {
    await page.evaluate(() => { try { HGLevelsE.update(0.05); } catch (e) {} });
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(r)));
    const phase = await page.evaluate(() => (HGLevelsE.peek() || {}).phase);
    if (phase === 'finish') break;
  }
  for (let i = 0; i < 16; i++) await page.evaluate(() => new Promise((r) => requestAnimationFrame(r)));
  const info = await page.evaluate(() => {
    const hits = HavensGarden.hitTestSnapshot ? HavensGarden.hitTestSnapshot() : {};
    const peek = HGLevelsE.peek ? HGLevelsE.peek() : {};
    const home = hits.navHome;
    const levelHits = (peek.hits || []).filter((h) => h.level || h.id === 'levels' || h.id === 'next' || h.id === 'place' || h.id === 'again' || h.id === 'play');
    const overlaps = (a, b) => a && b && !(a.x + a.w < b.x || b.x + b.w < a.x || a.y + a.h < b.y || b.y + b.h < a.y);
    const homeClear = peek.phase === 'finish' || peek.phase === 'help' || peek.phase === 'again'
      ? !home
      : (!home || !levelHits.some((h) => overlaps(home, h)));
    return {
      ver: HavensGarden.VER,
      phase: peek.phase,
      toShop: hits.market && hits.market.toShop,
      navHome: home,
      homeClear,
      levelHitCount: levelHits.length,
      hitIds: (peek.hits || []).map((h) => h.id || ('L' + h.level))
    };
  });
  const pCeleb = path.join(OUT, 'ted-185-celeb-phone.png');
  await page.screenshot({ path: pCeleb });
  report.celeb = { path: pCeleb, info };
  await ctx.close();
}

report.ok = report.pairs.filter((p) => p.side === 'cur').every((p) => {
  const pr = p.info && p.info.probe;
  return pr && pr.playTop === 68
    && Math.abs(pr.havenH - pr.H * 0.32) <= 1
    && (pr.goalHudTop | 0) > (pr.hudClearY | 0)
    && !p.info.toShop;
}) && report.celeb && report.celeb.info && !report.celeb.info.toShop && report.celeb.info.homeClear;

fs.writeFileSync(path.join(OUT, 'ted-185-report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify({
  ok: report.ok, stamp177, stampCur: STAMP,
  pairs: report.pairs.filter((p) => p.sbs).map((p) => ({
    vp: p.vp, sbs: p.sbs,
    playTop: p.info.probe && p.info.probe.playTop,
    goalHudTop: p.info.probe && p.info.probe.goalHudTop,
    hudClearY: p.info.probe && p.info.probe.hudClearY,
    toShop: p.info.toShop
  })),
  celeb: report.celeb
}, null, 2));

await browser.close();
s177.close();
sCur.close();
process.exit(report.ok ? 0 : 1);
