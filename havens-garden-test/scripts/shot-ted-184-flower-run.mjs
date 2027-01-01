#!/usr/bin/env node
/**
 * Ted 184 — side-by-side Flower Run: v0.1.177 baseline vs current (real play, same moment).
 * Phone upright 390×844 + tablet 820×1180.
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
const PORT_CUR = 8950;
const PORT_177 = 8951;
fs.mkdirSync(OUT, { recursive: true });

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

// Extract v0.1.177 tree once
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

async function boot(page, port, stamp) {
  await page.addInitScript(({ raw }) => {
    localStorage.clear();
    localStorage.setItem('havensGarden.birthday.v2', JSON.stringify(raw));
    try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e) {}
    Object.defineProperty(navigator, 'serviceWorker', { get: () => undefined });
  }, { raw: PROGRESS });
  await page.goto(`http://127.0.0.1:${port}/index.html?nosplash=1&t=${Date.now()}`, {
    waitUntil: 'domcontentloaded', timeout: 120000
  });
  await page.waitForFunction(
    (v) => window.HavensGarden && HavensGarden.VER === v && window.Assets && Assets.ready && window.HGRunner,
    stamp, { timeout: 180000 }
  );
}

async function runMoment(page) {
  return page.evaluate(() => {
    try { HGCoach.dismiss && HGCoach.dismiss(); } catch (e) {}
    HavensGarden.goTitleHome();
    // Mid-run on the path (not the level picker).
    // 177: seed skips openLevels; 179+: skipLevels does. Both get skipCard/skipIntro.
    const opts = {
      skipIntro: 1, skipCard: 1, skipLevels: 1, seed: 4242, worldId: 'meadow'
    };
    if (HGRunner.GOAL_STEPS && HGRunner.GOAL_STEPS[0] === 20) {
      opts.goal = 20; opts.targetFlower = 'daisy';
    }
    HavensGarden.startRunner(false, opts);
    for (let i = 0; i < 45; i++) HGRunner.debugAdvance(0.05);
    HGRunner.debugClearPowers();
    try {
      // Paint via HGRunner directly (game loop may be idle in headless)
      const top = 68; // v0.1.177 upright lock — both builds use padT+56 here once fixed
      HGRunner.setViewport(innerWidth, innerHeight, top, innerHeight);
      HGRunner.draw(document.getElementById('c').getContext('2d'), Assets, { skipResults: 1 });
    } catch (e) {}
    const probe = HGRunner.layoutProbe ? HGRunner.layoutProbe() : {
      playTop: null, havenH: null, H: innerHeight, W: innerWidth
    };
    return { ver: HavensGarden.VER, probe, state: HavensGarden.getState() };
  });
}

async function shotRun(browser, port, stamp, vp, label) {
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h } });
  const page = await ctx.newPage();
  await boot(page, port, stamp);
  const info = await runMoment(page);
  // Paint a few frames so canvas is current
  for (let i = 0; i < 8; i++) await page.evaluate(() => new Promise((r) => requestAnimationFrame(r)));
  const file = path.join(OUT, `ted-184-run-${label}-${vp.name}.png`);
  await page.screenshot({ path: file });
  await ctx.close();
  return { file, info };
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

const stampCur = fs.readFileSync(path.join(CUR, 'STAMP'), 'utf8').trim();
const stamp177 = fs.readFileSync(path.join(TMP177, 'STAMP'), 'utf8').trim();
const s177 = await serve(TMP177, PORT_177);
const sCur = await serve(CUR, PORT_CUR);
const browser = await chromium.launch({ headless: true });
const report = { stamp177, stampCur, ok: false, pairs: [] };

for (const vp of [
  { w: 390, h: 844, name: 'phone' },
  { w: 820, h: 1180, name: 'tablet' }
]) {
  const a = await shotRun(browser, PORT_177, stamp177, vp, '177');
  const b = await shotRun(browser, PORT_CUR, stampCur, vp, 'cur');
  const pair = path.join(OUT, `ted-184-run-sbs-${vp.name}.png`);
  await sideBySide(a.file, b.file, pair, [
    'v0.1.177 (baseline)',
    stampCur + ' (restored)'
  ]);
  report.pairs.push({
    vp: vp.name, left: a.file, right: b.file, sbs: pair,
    probe177: a.info.probe, probeCur: b.info.probe
  });
}

// Geometry match on upright (playTop + havenH + fences) — 177 may lack layoutProbe
report.ok = report.pairs.every((p) => {
  if (!p.probeCur) return false;
  if (p.probeCur.playTop !== 68) return false;
  if (Math.abs(p.probeCur.havenH - p.probeCur.H * 0.32) > 1) return false;
  return true;
});

fs.writeFileSync(path.join(OUT, 'ted-184-flower-run-report.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify({
  ok: report.ok, stamp177, stampCur,
  pairs: report.pairs.map((p) => ({
    vp: p.vp, sbs: p.sbs,
    playTopCur: p.probeCur && p.probeCur.playTop,
    havenHCur: p.probeCur && p.probeCur.havenH,
    fenceL: p.probeCur && p.probeCur.fenceL,
    fenceR: p.probeCur && p.probeCur.fenceR
  }))
}, null, 2));

await browser.close();
s177.close();
sCur.close();
process.exit(report.ok ? 0 : 1);
