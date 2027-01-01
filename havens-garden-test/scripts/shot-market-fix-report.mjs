/**
 * Market polish report: full market + shopkeeper close-up.
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const GAME = path.resolve(__dirname, '..');
const ART = '/opt/cursor/artifacts';
const OUT = path.join(GAME, 'test-evidence/market-fix');
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(ART, { recursive: true });

const PORT = 8802;
const server = spawn(process.execPath, [path.join(__dirname, 'static-server.mjs'), String(PORT)], {
  cwd: GAME,
  env: { ...process.env, HG_PORT: String(PORT) },
  stdio: ['ignore', 'pipe', 'pipe']
});
await new Promise((r) => setTimeout(r, 900));

const browser = await chromium.launch({ headless: true });
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
await page.goto(`http://127.0.0.1:${PORT}/arcade/havens-garden/index.html?v=market-fix-${Date.now()}`, {
  waitUntil: 'domcontentloaded'
});
await page.waitForFunction(
  () => window.HavensGarden && HavensGarden.VER && window.HGNursery && HGNursery.ready()
    && window.Assets && Assets.ready && window.HGLoop,
  null,
  { timeout: 120000 }
);

await page.evaluate(() => {
  HavensGarden.SAVE.taughtHow = 1;
  HavensGarden.persist();
  HGLoop.ensureExtras(HavensGarden.getExtras());
  HavensGarden.getExtras().honey = 2;
  HavensGarden.getExtras().flowerPoints = 8;
  HavensGarden.getExtras().marketBouquets = [
    { kinds: ['daisy', 'tulip'], id: 'shot1' },
    { kinds: ['sunflower'], id: 'shot2' },
    { kinds: ['daisy'], id: 'shot3' },
    { kinds: ['daisy'], id: 'shot4' }
  ];
  HavensGarden.setBouquet(['daisy', 'tulip', 'bluebell', 'sunflower']);
  HavensGarden.enterMarket();
});
await page.waitForFunction(() => HavensGarden.getState() === 'MARKET');
await page.waitForFunction(() => {
  const kit = Assets.kitMarket && Assets.kitMarket('shopkeeper');
  return !!(kit && kit.width);
}, null, { timeout: 60000 });
await page.waitForTimeout(450);

const info = await page.evaluate(() => {
  const kit = Assets.kitMarket && Assets.kitMarket('shopkeeper');
  const src = kit && (kit.currentSrc || kit.src || '');
  return {
    ver: HavensGarden.VER,
    shopkeeperSrc: src,
    isLadybugKit: !!(src && src.indexOf('shopkeeper-ladybug') >= 0)
  };
});
console.log(JSON.stringify(info));

async function shot(name) {
  const p1 = path.join(OUT, name + '.png');
  const p2 = path.join(ART, name + '.png');
  await page.screenshot({ path: p1, type: 'png' });
  fs.copyFileSync(p1, p2);
  console.log('shot', name);
}

await shot('report-market-fix-full');

const box = await page.locator('canvas').first().boundingBox();
await page.screenshot({
  path: path.join(OUT, 'report-market-fix-shopkeeper.png'),
  type: 'png',
  clip: {
    x: Math.round(box.x + box.width * 0.28),
    y: Math.round(box.y + box.height * 0.06),
    width: Math.round(box.width * 0.55),
    height: Math.round(box.height * 0.42)
  }
});
fs.copyFileSync(
  path.join(OUT, 'report-market-fix-shopkeeper.png'),
  path.join(ART, 'report-market-fix-shopkeeper.png')
);
console.log('shot report-market-fix-shopkeeper');

fs.writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify(info, null, 2));
fs.writeFileSync(path.join(ART, 'report-market-fix-summary.json'), JSON.stringify(info, null, 2));

await browser.close();
server.kill();
process.exit(info.isLadybugKit ? 0 : 2);
