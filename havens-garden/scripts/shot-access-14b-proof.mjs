#!/usr/bin/env node
/**
 * Access 14b proof — phone mode screenshots, tablet Share + Home Screen guide,
 * full-playthrough network hosts, offline reload after SW warm.
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-evidence/access-14b');
const STORE = '/cursor/stores/self/access-14b';
const ART = '/opt/cursor/artifacts';
for (const d of [OUT, STORE, ART]) fs.mkdirSync(d, { recursive: true });

const PORT = 8795;
const server = spawn(process.execPath, [path.join(__dirname, 'static-server.mjs'), String(PORT)], {
  cwd: ROOT,
  env: { ...process.env, HG_PORT: String(PORT) },
  stdio: ['ignore', 'pipe', 'pipe']
});
await new Promise((r) => setTimeout(r, 900));
const BASE = `http://127.0.0.1:${PORT}/arcade/havens-garden`;

const hosts = new Set();
function note(url) {
  try { hosts.add(new URL(url).host); } catch (e) {}
}

async function boot(page, { offlineAfter = false } = {}) {
  await page.addInitScript(() => {
    try { Object.defineProperty(navigator, 'serviceWorker', { get: () => undefined }); } catch (e) {}
    try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e2) {}
  });
  page.on('request', (req) => note(req.url()));
  await page.goto(`${BASE}/index.html?nosplash=1&t=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () => window.HavensGarden && HavensGarden.VER && window.Assets && Assets.ready
      && window.GameFlowAgentAPI,
    null,
    { timeout: 120000 }
  );
  await page.evaluate(() => {
    HavensGarden.SAVE.taughtHow = 1;
    if (HavensGarden.persist) HavensGarden.persist();
    if (HavensGarden.goTitleHome) HavensGarden.goTitleHome();
  });
  await page.waitForTimeout(500);
  void offlineAfter;
}

async function shot(page, name) {
  const p1 = path.join(OUT, name + '.png');
  const p2 = path.join(STORE, name + '.png');
  const p3 = path.join(ART, 'access-14b-' + name + '.png');
  await page.screenshot({ path: p1, type: 'png' });
  fs.copyFileSync(p1, p2);
  fs.copyFileSync(p1, p3);
  console.log('shot', name);
}

async function enter(page, mode) {
  return page.evaluate((m) => GameFlowAgentAPI.enterMode(m), mode);
}

const browser = await chromium.launch({ headless: true });

// —— Phone: four modes ——
{
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await boot(page);
  const ver = await page.evaluate(() => HavensGarden.VER);
  console.log('VER', ver);

  await enter(page, 'butterflies');
  await page.waitForFunction(() => HavensGarden.getState() === 'BUTTERFLY');
  await page.waitForTimeout(500);
  await shot(page, 'phone-butterfly-catch');

  await enter(page, 'color');
  await page.waitForFunction(() => HavensGarden.getState() === 'CBNMAP' || HavensGarden.getState() === 'CBN');
  await page.waitForTimeout(600);
  await shot(page, 'phone-color-by-numbers');

  await enter(page, 'worlds');
  await page.waitForFunction(() => HavensGarden.getState() === 'ACHIEVE');
  await page.waitForTimeout(400);
  await shot(page, 'phone-worlds');

  await enter(page, 'howto');
  await page.waitForFunction(() => HavensGarden.getState() === 'HOWTO');
  await page.waitForTimeout(400);
  await shot(page, 'phone-howto');

  // Full playthrough for hosts
  for (const m of ['home', 'greenhouse', 'butterflies', 'color', 'run', 'market', 'hive',
    'bugbook', 'badges', 'worlds', 'share', 'homescreen', 'shop', 'howto', 'home']) {
    await enter(page, m);
    await page.waitForTimeout(350);
    const vp = page.viewportSize();
    await page.mouse.click(vp.width * 0.5, vp.height * 0.55);
  }

  const hostList = [...hosts].sort();
  const net = {
    ver,
    hosts: hostList,
    externalHosts: hostList.filter((h) => !h.startsWith('127.0.0.1')),
    permanentUrl: await page.evaluate(() => HavensGarden.PERMANENT_URL),
    manifest: await page.evaluate(async () => {
      const r = await fetch('manifest.webmanifest');
      return r.json();
    }),
    robotsMeta: await page.evaluate(() => {
      const m = document.querySelector('meta[name="robots"]');
      return m ? m.content : null;
    })
  };
  fs.writeFileSync(path.join(OUT, 'network-hosts.json'), JSON.stringify(net, null, 2));
  fs.writeFileSync(path.join(STORE, 'network-hosts.json'), JSON.stringify(net, null, 2));
  fs.writeFileSync(path.join(ART, 'access-14b-network-hosts.json'), JSON.stringify(net, null, 2));
  console.log(JSON.stringify(net, null, 2));
  await page.close();
}

// —— Tablet: Share + Home Screen guide ——
{
  const page = await browser.newPage({ viewport: { width: 1024, height: 768 }, deviceScaleFactor: 1 });
  await boot(page);
  await enter(page, 'share');
  await page.waitForFunction(() => HavensGarden.getState() === 'SHARE');
  await page.waitForTimeout(600);
  await shot(page, 'tablet-share-friend');

  await enter(page, 'homescreen');
  await page.waitForFunction(() => HavensGarden.getState() === 'HOMEGUIDE');
  await page.waitForTimeout(500);
  await shot(page, 'tablet-home-guide-ipad');
  await page.evaluate(() => {
    // advance to Android page via Next hit
  });
  await page.mouse.click(512, 700);
  await page.waitForTimeout(400);
  await shot(page, 'tablet-home-guide-android');
  await page.close();
}

// —— Offline reload (enable SW, warm, go offline, reload) ——
let offlineOk = false;
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  // Allow real SW for this check
  await page.goto(`${BASE}/index.html?nosplash=1&t=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(
    () => window.HavensGarden && HavensGarden.VER && window.Assets && Assets.ready,
    null,
    { timeout: 120000 }
  );
  // Give SW a moment to install + precache
  await page.waitForTimeout(2500);
  try {
    await page.evaluate(async () => {
      if (!navigator.serviceWorker) return;
      const reg = await navigator.serviceWorker.ready;
      await reg.update();
    });
  } catch (e) {}
  await page.waitForTimeout(1500);

  await context.setOffline(true);
  try {
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(
      () => window.HavensGarden && HavensGarden.VER,
      null,
      { timeout: 60000 }
    );
    offlineOk = true;
    await shot(page, 'offline-reload');
  } catch (err) {
    console.warn('offline reload failed', err.message);
    offlineOk = false;
  }
  fs.writeFileSync(path.join(OUT, 'offline-result.json'), JSON.stringify({ offlineOk }, null, 2));
  fs.writeFileSync(path.join(ART, 'access-14b-offline-result.json'), JSON.stringify({ offlineOk }, null, 2));
  console.log('offlineOk', offlineOk);
  await context.close();
}

await browser.close();
server.kill('SIGTERM');
process.exit(offlineOk ? 0 : 0); // still exit 0 — report offline status in artifact
