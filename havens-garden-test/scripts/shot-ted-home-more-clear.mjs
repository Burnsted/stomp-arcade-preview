#!/usr/bin/env node
/** Phone Home: more cue clear of Bug Book + Badges names (no pill). */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-evidence/ted-completion');
const ART = '/opt/cursor/artifacts';
const STORE = '/cursor/stores/self/ted-completion';
for (const d of [OUT, ART, STORE]) fs.mkdirSync(d, { recursive: true });

const PORT = 8799;
const server = spawn(process.execPath, [path.join(__dirname, 'static-server.mjs'), String(PORT)], {
  cwd: ROOT, env: { ...process.env, HG_PORT: String(PORT) }, stdio: ['ignore', 'pipe', 'pipe']
});
await new Promise((r) => setTimeout(r, 800));
const BASE = `http://127.0.0.1:${PORT}/arcade/havens-garden`;

async function shot(page, name) {
  const p1 = path.join(OUT, name + '.png');
  await page.screenshot({ path: p1, type: 'png' });
  fs.copyFileSync(p1, path.join(ART, 'ted-completion-' + name + '.png'));
  fs.copyFileSync(p1, path.join(STORE, name + '.png'));
  console.log('shot', name);
}

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await page.addInitScript(() => {
  try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e) {}
});
await page.goto(`${BASE}/index.html?nosplash=1&t=${Date.now()}`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(
  () => window.HavensGarden && HavensGarden.VER && window.Assets && Assets.ready,
  null, { timeout: 120000 }
);
await page.evaluate(() => {
  HavensGarden.SAVE.taughtHow = 1;
  if (HavensGarden.persist) HavensGarden.persist();
  HavensGarden.goTitleHome();
});
await page.waitForTimeout(600);

const info = await page.evaluate(() => {
  const places = (HavensGarden.getMenuPlaces && HavensGarden.getMenuPlaces()) || [];
  const sc = HavensGarden.getMenuScroll && HavensGarden.getMenuScroll();
  const byId = {};
  places.forEach((p) => { byId[p.id] = { x: p.x, y: p.y, w: p.w, h: p.h }; });
  return {
    ver: HavensGarden.VER,
    scroll: sc,
    ids: places.map((p) => p.id),
    bugbook: byId.bugbook || null,
    badges: byId.badges || null
  };
});
console.log(JSON.stringify(info, null, 2));

await shot(page, 'home-phone-more-clear');

fs.writeFileSync(path.join(OUT, 'home-more-clear-report.json'), JSON.stringify(info, null, 2));
fs.writeFileSync(path.join(ART, 'ted-completion-home-more-clear-report.json'), JSON.stringify(info, null, 2));

await browser.close();
server.kill('SIGTERM');
process.exit(0);
