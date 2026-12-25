#!/usr/bin/env node
/**
 * M5 checkpoint screenshots (390×844):
 * header · CBN daisy · market · cascade+butterflies · bugbook · run results
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { spawn } from 'child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'test-evidence/m5');
const ART = '/opt/cursor/artifacts';
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(ART, { recursive: true });

const PORT = 8789;
const server = spawn(process.execPath, [path.join(__dirname, 'static-server.mjs'), String(PORT)], {
  cwd: ROOT,
  env: { ...process.env, HG_PORT: String(PORT) },
  stdio: ['ignore', 'pipe', 'pipe']
});
await new Promise((r) => setTimeout(r, 900));

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
const BASE = `http://127.0.0.1:${PORT}/arcade/havens-garden`;
await page.goto(`${BASE}/index.html?v=m5chk`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction(
  () => window.HavensGarden && HavensGarden.VER && window.HGNursery && HGNursery.ready() && window.Assets && Assets.ready && window.HGCbn && HGCbn.ready(),
  null,
  { timeout: 120000 }
);

async function shot(name) {
  const p1 = path.join(OUT, name + '.png');
  const p2 = path.join(ART, name + '.png');
  await page.screenshot({ path: p1, type: 'png' });
  fs.copyFileSync(p1, p2);
  console.log('shot', name);
}

await page.evaluate(() => {
  HavensGarden.SAVE.taughtHow = 1;
  HavensGarden.persist();
  HavensGarden.goTitleHome();
});
await page.waitForTimeout(250);
await shot('checkpoint-m5-header-390');

await page.evaluate(() => HavensGarden.enterCbnMap());
await page.waitForFunction(() => HavensGarden.getState() === 'CBNMAP');
await page.waitForTimeout(280);
await shot('checkpoint-m5-cbn-picker');
// Franz packs: frog + mushroom + "More pictures coming" tile (no placeholders).

await page.evaluate(() => {
  HGLoop.ensureExtras(HavensGarden.getExtras());
  HavensGarden.getExtras().marketBouquets = [
    { kinds: ['daisy', 'tulip'], id: 'shot1' },
    { kinds: ['sunflower'], id: 'shot2' }
  ];
  HavensGarden.getExtras().bugs.butterfly = 4;
  HavensGarden.getExtras().bugs.ladybug = 2;
  HavensGarden.setBouquet(['daisy', 'tulip', 'bluebell', 'sunflower']);
  HavensGarden.enterMarket();
});
await page.waitForFunction(() => HavensGarden.getState() === 'MARKET');
await page.waitForTimeout(220);
await shot('checkpoint-m5-market');
// Sell one bouquet so coins fly into the counter jar
await page.evaluate(() => {
  const m = HavensGarden.getNavHits ? null : null;
  const r = HGLoop.sellBouquet(HavensGarden.getExtras(), (n) => {
    HavensGarden.SAVE.extras.flowerPoints = (HavensGarden.SAVE.extras.flowerPoints | 0) + n;
  });
  // Trigger coin/butterfly FX via a synthetic sell hit if exposed
  if (window.HavensGarden && HavensGarden.getState() === 'MARKET') {
    // poke sell through debug-ish: burst helpers not exported — tap sell slot
  }
  return r;
});
await page.waitForTimeout(80);
await page.evaluate(() => {
  // Force FX at counter for the sell-shot if sell didn't go through UI
  if (typeof HavensGarden.getButterflies === 'function' && HavensGarden.getButterflies() < 4) {
    // no-op; UI sell path preferred
  }
});
// Real tap on first sell slot
await page.evaluate(() => {
  HGLoop.ensureExtras(HavensGarden.getExtras());
  if (!(HavensGarden.getExtras().marketBouquets || []).length) {
    HavensGarden.getExtras().marketBouquets.push({ kinds: ['daisy'], id: 'shot3' });
  }
});
await page.waitForTimeout(60);
{
  const box = await page.locator('canvas').first().boundingBox();
  // Left third of market slots ~ mid-upper
  await page.mouse.click(box.x + box.width * 0.22, box.y + box.height * 0.38);
}
await page.waitForTimeout(380);
await shot('checkpoint-m5-market-sell');

// Cascade wow: grown pots → clip → butterflies from blooms
await page.evaluate(() => {
  HavensGarden.setBouquet([]);
  const n = HGNursery.slotCount(0);
  const beds = Array.from({ length: n }, () => null);
  beds[0] = { mix: ['daisy', 'tulip'], grown: 3, watered: 1 };
  beds[1] = { mix: ['sunflower'], grown: 3, watered: 1 };
  beds[2] = { mix: ['bluebell', 'daisy'], grown: 3, watered: 1 };
  if (n > 3) beds[3] = { mix: ['daisy'], grown: 3, watered: 1 };
  HavensGarden.SAVE.ghSize = 0;
  HavensGarden.SAVE.beds = beds;
  HavensGarden.SAVE.step = 'ready';
  HavensGarden.SAVE.extras = HavensGarden.SAVE.extras || {};
  HavensGarden.SAVE.extras.honey = 3;
  HavensGarden.persist();
  HavensGarden.enterGreenhouse('look');
});
await page.waitForFunction(() => HavensGarden.getState() === 'GREENHOUSE');
await page.waitForTimeout(200);
await page.evaluate(() => {
  HavensGarden.clipBed(0, false);
});
// Let the pot-chain fire + butterflies fan across the whole phone screen
await page.waitForTimeout(1100);
await shot('checkpoint-m5-cascade-butterflies');

await page.evaluate(() => HavensGarden.enterBugBook());
await page.waitForFunction(() => HavensGarden.getState() === 'BUGBOOK');
await page.waitForTimeout(220);
await shot('checkpoint-m5-bugbook');

// Run results butterflies
await page.evaluate(() => {
  HavensGarden.SAVE.extras.seenRunIntro = 1;
  HavensGarden.persist();
  HavensGarden.startRunner(false, { skipIntro: 1, seed: 3 });
});
await page.waitForFunction(() => HavensGarden.getState() === 'RUNNER' && HGRunner.getState().active);
await page.evaluate(() => {
  HGRunner.debugSetCollected({ daisy: 12, tulip: 8, sunflower: 6, bluebell: 4 });
  HGRunner.finish({ won: 1 });
});
await page.waitForFunction(() => HavensGarden.getState() === 'RUN_RESULTS', null, { timeout: 10000 });
// Mid-flight: butterflies along edges behind the card, before 1.5s fade
await page.waitForTimeout(450);
await shot('checkpoint-m5-run-results');

const report = await page.evaluate(() => ({
  ver: HavensGarden.VER,
  libCount: HGCbn.getState().libCount,
  comingSoon: HGCbn.getState().libCount === 0,
  butterflies: HavensGarden.getButterflies(),
  cascade: !!(HavensGarden.getCascadeFx && HavensGarden.getCascadeFx()),
  state: HavensGarden.getState()
}));
fs.writeFileSync(path.join(OUT, 'checkpoint-m5-summary.json'), JSON.stringify(report, null, 2));
fs.writeFileSync(path.join(ART, 'checkpoint-m5-summary.json'), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));

await browser.close();
server.kill();
process.exit(0);
