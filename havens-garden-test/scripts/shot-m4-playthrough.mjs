#!/usr/bin/env node
/**
 * M4 interactive ~30s play-through per screen (390×844) + proof shots.
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import http from 'http';
import { createReadStream, existsSync, statSync } from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const ART = '/opt/cursor/artifacts';
const PORT = 8765;
const W = 390, H = 844;

fs.mkdirSync(ART, { recursive: true });

function contentType(p) {
  if (p.endsWith('.html')) return 'text/html';
  if (p.endsWith('.js')) return 'text/javascript';
  if (p.endsWith('.css')) return 'text/css';
  if (p.endsWith('.json')) return 'application/json';
  if (p.endsWith('.png')) return 'image/png';
  if (p.endsWith('.webp')) return 'image/webp';
  if (p.endsWith('.jpg') || p.endsWith('.jpeg')) return 'image/jpeg';
  if (p.endsWith('.svg')) return 'image/svg+xml';
  if (p.endsWith('.wasm')) return 'application/wasm';
  return 'application/octet-stream';
}

const server = http.createServer((req, res) => {
  let url = decodeURIComponent((req.url || '/').split('?')[0]);
  if (url === '/') url = '/index.html';
  const file = path.join(ROOT, url.replace(/^\//, ''));
  if (!file.startsWith(ROOT) || !existsSync(file) || statSync(file).isDirectory()) {
    res.writeHead(404); res.end('missing'); return;
  }
  res.writeHead(200, { 'Content-Type': contentType(file), 'Cache-Control': 'no-store' });
  createReadStream(file).pipe(res);
});

await new Promise((r) => server.listen(PORT, r));

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: W, height: H },
  deviceScaleFactor: 2
});
const page = await context.newPage();
const notes = {};

async function boot() {
  await page.goto(`http://127.0.0.1:${PORT}/index.html?seed=m4`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.HavensGarden && HavensGarden.VER && window.Assets && Assets.ready, null, { timeout: 120000 });
  await page.evaluate(() => {
    try {
      if (window.AudioFX && AudioFX.mute) AudioFX.mute(true);
    } catch (e) {}
  });
  const ver = await page.evaluate(() => HavensGarden.VER);
  notes.boot = { ver };
  return ver;
}

async function shot(name) {
  const dest = path.join(ART, name);
  await page.screenshot({ path: dest, type: 'png' });
  console.log('shot', dest);
  return dest;
}

async function tap(x, y) {
  await page.mouse.click(x, y);
}

async function swipe(x0, y0, x1, y1, steps = 12) {
  await page.mouse.move(x0, y0);
  await page.mouse.down();
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    await page.mouse.move(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
    await page.waitForTimeout(16);
  }
  await page.mouse.up();
}

async function playRunner(worldKey, shotName, seconds = 30) {
  await page.evaluate((w) => {
    HavensGarden.startRunner(false, { worldId: w, skipIntro: 1 });
  }, worldKey);
  await page.waitForTimeout(500);
  const t0 = Date.now();
  let actions = 0;
  while (Date.now() - t0 < seconds * 1000) {
    const lane = actions % 3;
    const x = lane === 0 ? 90 : lane === 1 ? 195 : 300;
    await swipe(195, 620, x, 620, 8);
    if (actions % 4 === 2) await tap(195, 520); // jump-ish
    if (actions % 5 === 0) await swipe(195, 580, 195, 480, 6); // catch up
    actions++;
    await page.waitForTimeout(700);
    if (actions === 8) await shot(shotName);
  }
  const end = await page.evaluate(() => {
    const run = HavensGarden.getRunner ? HavensGarden.getRunner() : null;
    return {
      state: HavensGarden.getState(),
      picked: run && (run.picked || run.flowers || run.score) || 0,
      ver: HavensGarden.VER
    };
  });
  notes['runner-' + worldKey] = { actions, end, midShot: shotName };
}

async function playGreenhouse(seconds = 30) {
  await page.evaluate(() => HavensGarden.enterGreenhouse());
  await page.waitForTimeout(500);
  const t0 = Date.now();
  let taps = 0;
  while (Date.now() - t0 < seconds * 1000) {
    // tap pot grid-ish positions
    const cols = [90, 195, 300];
    const rows = [360, 480, 600];
    const c = cols[taps % 3], r = rows[(taps / 3 | 0) % 3];
    await tap(c, r);
    taps++;
    await page.waitForTimeout(900);
    if (taps === 6) await shot('m4-play-greenhouse.png');
  }
  notes.greenhouse = { taps };
}

async function playMarket(seconds = 30) {
  await page.evaluate(() => {
    try {
      // Seed bouquet so Sell buttons are usable
      HavensGarden.setBouquet(['daisy', 'daisy', 'sunflower', 'tulip', 'daisy', 'sunflower']);
    } catch (e) {}
    HavensGarden.enterMarket();
  });
  await page.waitForTimeout(500);
  const t0 = Date.now();
  let taps = 0;
  while (Date.now() - t0 < seconds * 1000) {
    // sell buttons / bottom CTA
    await tap(280, 520);
    await page.waitForTimeout(400);
    await tap(195, 760);
    taps++;
    await page.waitForTimeout(700);
    if (taps === 3) await shot('m4-play-market.png');
  }
  const ladybug = await page.evaluate(() => {
    const a = window.Assets;
    return {
      cart: !!(a && a.get && a.get('sbMarketCart')),
      ladybug: !!(a && a.get && a.get('sbMarketLadybug'))
    };
  });
  notes.market = { taps, ladybug };
}

async function playBugBook(seconds = 30) {
  await page.evaluate(() => HavensGarden.enterBugBook());
  await page.waitForTimeout(500);
  const t0 = Date.now();
  let taps = 0;
  while (Date.now() - t0 < seconds * 1000) {
    await tap(130, 360);
    await page.waitForTimeout(500);
    await tap(260, 360);
    await page.waitForTimeout(500);
    await tap(130, 560);
    await page.waitForTimeout(500);
    await tap(260, 560);
    taps++;
    if (taps === 1) await shot('m4-play-bugbook.png');
  }
  notes.bugbook = { taps };
}

async function playHive(seconds = 30) {
  await page.evaluate(() => HavensGarden.enterHive());
  await page.waitForTimeout(500);
  const t0 = Date.now();
  let taps = 0;
  while (Date.now() - t0 < seconds * 1000) {
    await tap(200, 420);
    await page.waitForTimeout(400);
    await swipe(160, 480, 240, 520, 10);
    await page.waitForTimeout(500);
    await tap(120, 560);
    taps++;
    if (taps === 2) await shot('m4-play-hive.png');
  }
  notes.hive = { taps };
}

async function playButterfly(seconds = 30) {
  await page.evaluate(() => {
    HavensGarden.startButterflyChase();
  });
  await page.waitForTimeout(500);
  const t0 = Date.now();
  let taps = 0;
  while (Date.now() - t0 < seconds * 1000) {
    await tap(120 + (taps % 3) * 80, 400 + (taps % 2) * 80);
    await swipe(100, 500, 280, 480, 10);
    taps++;
    await page.waitForTimeout(800);
    if (taps === 2) await shot('m4-play-butterfly.png');
  }
  notes.butterfly = { taps };
}

async function playCbn(seconds = 30) {
  await page.evaluate(() => HavensGarden.enterCbnMap());
  await page.waitForTimeout(600);
  const meta = await page.evaluate(() => {
    const pages = (HGSystems && HGSystems.CBN_PAGES) || [];
    const clean = pages.filter((p) => p.difficulty !== 'hard');
    const medium = pages.filter((p) => p.difficulty === 'medium');
    const clip = pages.filter((p) => /clipart|^W\d/i.test(p.id || '') || /clipart|^W\d/i.test(p.stem || ''));
    return {
      total: pages.length,
      clean: clean.length,
      medium: medium.length,
      mediumIds: medium.map((p) => p.id),
      clipart: clip.length,
      state: HavensGarden.getState()
    };
  });
  notes.cbnMeta = meta;
  await shot('m4-cbn-picker.png');

  // Color snail + red barn
  for (const stem of ['page-21-snail-medium', 'page-32-red-barn-medium']) {
    await page.evaluate((s) => HavensGarden.openCbnByStem(s), stem);
    await page.waitForTimeout(800);
    await page.evaluate(async (s) => {
      try { await Assets.ensureCbnPage(s); } catch (e) {}
    }, stem);
    await page.waitForTimeout(500);
    // tap palette swatches then page regions
    const t0 = Date.now();
    let fills = 0;
    while (Date.now() - t0 < (seconds / 2) * 1000) {
      // palette row near bottom of page UI
      for (const sx of [60, 120, 180, 240, 300]) {
        await tap(sx, 760);
        await page.waitForTimeout(120);
      }
      // scatter taps on page art
      for (let i = 0; i < 8; i++) {
        const x = 80 + (i % 4) * 60;
        const y = 220 + ((i / 4) | 0) * 120;
        await tap(x, y);
        fills++;
        await page.waitForTimeout(180);
      }
    }
    const shotName = stem.includes('snail') ? 'm4-cbn-snail-colored.png' : 'm4-cbn-barn-colored.png';
    await shot(shotName);
    const progress = await page.evaluate(() => {
      const ex = HavensGarden.getExtras ? HavensGarden.getExtras() : {};
      return {
        state: HavensGarden.getState(),
        done: (ex.cbnDone || []).slice(-3),
        fillKeys: Object.keys(ex.cbnFill || {}).slice(-3)
      };
    });
    notes[stem] = { fills, progress };
  }
  await page.evaluate(() => HavensGarden.enterCbnMap());
  await page.waitForTimeout(400);
}

async function playAchievements(seconds = 30) {
  await page.evaluate(() => HavensGarden.enterAchievements());
  await page.waitForTimeout(500);
  const t0 = Date.now();
  let taps = 0;
  while (Date.now() - t0 < seconds * 1000) {
    await tap(120, 300 + (taps % 4) * 70);
    await page.waitForTimeout(600);
    await swipe(200, 500, 200, 320, 10);
    taps++;
    if (taps === 2) await shot('m4-play-achievements.png');
  }
  notes.achievements = { taps };
}

const ver = await boot();
console.log('boot', ver);

// Home
await page.evaluate(() => { if (HavensGarden.goTitleHome) HavensGarden.goTitleHome(); });
await page.waitForTimeout(400);
await shot('m4-play-home.png');

await playRunner('market', 'm4-play-runner-market.png', 30);
await playRunner('meadow', 'm4-play-runner-meadow.png', 30);
await playGreenhouse(30);
await playMarket(30);
await playBugBook(30);
await playHive(30);
await playButterfly(30);
await playCbn(30);
await playAchievements(30);

const summary = {
  ver,
  notes,
  artifacts: fs.readdirSync(ART).filter((f) => f.startsWith('m4-')).sort()
};
fs.writeFileSync(path.join(ART, 'm4-playthrough-summary.json'), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 2));

await browser.close();
server.close();

if (!/^v0\.1\.38-consolidated-cbn-fit-m4$/.test(ver)) {
  console.error('VER mismatch', ver);
  process.exit(1);
}
if (!notes.cbnMeta || notes.cbnMeta.clean !== 34 || notes.cbnMeta.medium !== 14 || notes.cbnMeta.clipart !== 0) {
  console.error('CBN meta fail', notes.cbnMeta);
  process.exit(1);
}
console.log('M4 play-through PASS');
