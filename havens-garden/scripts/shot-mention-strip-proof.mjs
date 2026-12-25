#!/usr/bin/env node
/**
 * External-mention strip proof — phone screenshots of Butterfly Catch,
 * Color by Numbers, Worlds, How to play; plus a full-playthrough network host log.
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-evidence/mention-strip');
const STORE = '/cursor/stores/self/mention-strip';
const ART = '/opt/cursor/artifacts';
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(STORE, { recursive: true });
fs.mkdirSync(ART, { recursive: true });

const PORT = 8793;
const server = spawn(process.execPath, [path.join(__dirname, 'static-server.mjs'), String(PORT)], {
  cwd: ROOT,
  env: { ...process.env, HG_PORT: String(PORT) },
  stdio: ['ignore', 'pipe', 'pipe']
});
await new Promise((r) => setTimeout(r, 900));

const BASE = `http://127.0.0.1:${PORT}/arcade/havens-garden`;
const hosts = new Set();
const requests = [];

function noteUrl(url) {
  try {
    const u = new URL(url);
    hosts.add(u.host);
    requests.push({ host: u.host, path: u.pathname, url });
  } catch (e) {}
}

async function boot(page) {
  await page.addInitScript(() => {
    try { Object.defineProperty(navigator, 'serviceWorker', { get: () => undefined }); } catch (e) {}
    try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e2) {}
  });
  page.on('request', (req) => noteUrl(req.url()));
  page.on('response', (res) => noteUrl(res.url()));
  await page.goto(`${BASE}/index.html?nosplash=1&t=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () => window.HavensGarden && HavensGarden.VER && window.HGNursery && HGNursery.ready()
      && window.Assets && Assets.ready && window.GameFlowAgentAPI,
    null,
    { timeout: 120000 }
  );
  await page.evaluate(() => {
    HavensGarden.SAVE.taughtHow = 1;
    if (HavensGarden.persist) HavensGarden.persist();
    if (HavensGarden.goTitleHome) HavensGarden.goTitleHome();
  });
  await page.waitForTimeout(500);
}

async function shot(page, name) {
  const p1 = path.join(OUT, name + '.png');
  const p2 = path.join(STORE, name + '.png');
  const p3 = path.join(ART, 'mention-strip-' + name + '.png');
  await page.screenshot({ path: p1, type: 'png' });
  fs.copyFileSync(p1, p2);
  fs.copyFileSync(p1, p3);
  console.log('shot', name);
  return p1;
}

async function enter(page, mode) {
  const r = await page.evaluate((m) => GameFlowAgentAPI.enterMode(m), mode);
  await page.waitForTimeout(700);
  return r;
}

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2
});
await boot(page);
const ver = await page.evaluate(() => HavensGarden.VER);
console.log('VER', ver);

// --- Four opened screens (phone) ---
await enter(page, 'butterflies');
await page.waitForFunction(() => HavensGarden.getState() === 'BUTTERFLY');
await page.waitForTimeout(400);
await shot(page, 'phone-butterfly-catch');

await enter(page, 'color');
await page.waitForFunction(() => HavensGarden.getState() === 'CBNMAP' || HavensGarden.getState() === 'CBN');
await page.waitForTimeout(500);
await shot(page, 'phone-color-by-numbers');

await enter(page, 'worlds');
await page.waitForFunction(() => {
  const s = HavensGarden.getState();
  return s === 'ACHIEVE' || String(s).includes('ACHIEVE');
});
await page.waitForTimeout(400);
await shot(page, 'phone-worlds');

await enter(page, 'howto');
await page.waitForFunction(() => HavensGarden.getState() === 'HOWTO');
await page.waitForTimeout(400);
await shot(page, 'phone-howto');

// --- Full playthrough (touch modes + brief play) ---
const tour = [
  'home', 'greenhouse', 'butterflies', 'color', 'run', 'market', 'hive',
  'bugbook', 'badges', 'worlds', 'shop', 'howto', 'home'
];
for (const mode of tour) {
  await enter(page, mode);
  const st = await page.evaluate(() => HavensGarden.getState());
  console.log('tour', mode, '→', st);
  // Light taps so assets/warm paths fire
  const vp = page.viewportSize();
  for (let i = 0; i < 4; i++) {
    await page.mouse.click(
      Math.floor(vp.width * (0.25 + Math.random() * 0.5)),
      Math.floor(vp.height * (0.35 + Math.random() * 0.4))
    );
    await page.waitForTimeout(250);
  }
}

const hostList = [...hosts].sort();
const report = {
  ver,
  hosts: hostList,
  requestCount: requests.length,
  uniquePaths: [...new Set(requests.map((r) => r.path))].length,
  externalHosts: hostList.filter((h) => h !== `127.0.0.1:${PORT}` && h !== '127.0.0.1'),
  screenshots: [
    'phone-butterfly-catch.png',
    'phone-color-by-numbers.png',
    'phone-worlds.png',
    'phone-howto.png'
  ]
};
fs.writeFileSync(path.join(OUT, 'network-hosts.json'), JSON.stringify(report, null, 2));
fs.writeFileSync(path.join(STORE, 'network-hosts.json'), JSON.stringify(report, null, 2));
fs.writeFileSync(path.join(ART, 'mention-strip-network-hosts.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));

await browser.close();
server.kill('SIGTERM');
process.exit(0);
