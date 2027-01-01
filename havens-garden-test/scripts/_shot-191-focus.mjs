import { chromium } from '@playwright/test';
import fs from 'fs';
import http from 'http';
import path from 'path';
const ROOT = '/agent/repos/stomp-preview/arcade/havens-garden';
const ART = '/opt/cursor/artifacts';
const PROGRESS = JSON.parse(fs.readFileSync('/tmp/ted-191-progress.json','utf8')||'null') || {
  v: 9, schemaVersion: 9, step: 'ready', nurseryMode: 'ready',
  beds: [null, null, null, null], outdoorBeds: [], bouquet: [], album: [], plantReserve: [],
  gardenBaskets: [0,0,0,0,0], taughtPlant: 1, taughtHow: 1, cycles: 2,
  extras: { flowerPoints: 40, seeds: 0, playerName: 'Ted', packKinds: ['daisy'], packs: { daisy: 2 },
    howtoSeen: { menu: 1, run: 1, greenhouse: 1 }, bugs: {}, owned: {},
    worlds: { runs: { meadow: 1 }, wins: { meadow: 0 }, best: {} }, journeyDone: { run: 1 },
    cbnDone: [], cbnFill: {}, levelsE: { v: 1, done: { run: 0 }, runs: {}, seen: { run: 1, greenhouse: 1 }, at: null },
    ghStarterSeeded: 1 }
};
const server = http.createServer((req, res) => {
  let u = decodeURIComponent((req.url || '/').split('?')[0]);
  if (u === '/') u = '/index.html';
  const fp = path.join(ROOT, u.replace(/^\//, ''));
  if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { res.writeHead(404); res.end(''); return; }
  const ext = path.extname(fp);
  const ct = ext === '.js' ? 'text/javascript' : ext === '.html' ? 'text/html' : /\.webp$/.test(ext) ? 'image/webp' : 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': ct, 'Cache-Control': 'no-store' });
  fs.createReadStream(fp).pipe(res);
});
await new Promise(r => server.listen(8993, '127.0.0.1', r));
const browser = await chromium.launch({ headless: true });
async function frames(page, n) { for (let i=0;i<n;i++) await page.evaluate(() => new Promise(r => requestAnimationFrame(r))); }
async function open(w,h) {
  const ctx = await browser.newContext({ viewport: { width:w, height:h }, hasTouch: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.addInitScript(s => { localStorage.setItem('havensGarden.birthday.v2', JSON.stringify(s)); }, PROGRESS);
  await page.goto('http://127.0.0.1:8993/?play=1', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.HavensGarden && HavensGarden.getState, null, { timeout: 60000 });
  await frames(page, 30);
  return { ctx, page };
}
// Side drying
{
  const { ctx, page } = await open(844, 390);
  await page.evaluate(async () => {
    await Assets.ensureScene('drying');
    HavensGarden.setBouquet(['daisy','daisy','daisy']);
    HavensGarden.enterDrying({ results: { targetFlower: 'daisy' } });
  });
  await frames(page, 20);
  await page.evaluate(() => { for (let i=0;i<40;i++){ HGDrying.update(0.12); if (HGDrying.peek().phase==='shake') break; HGDrying.onPointerDown(innerWidth*0.42, innerHeight*0.45);} });
  await frames(page, 10);
  await page.evaluate(() => HGDrying.onPointerDown(innerWidth*0.45, innerHeight*0.4));
  await frames(page, 10);
  await page.screenshot({ path: ART + '/ted-191-drying-phone-side.png', fullPage: true });
  const info = await page.evaluate(() => HGDrying.peek());
  console.log('SIDE', JSON.stringify({ rackH: info.rack.h, havenH: info.haven.h, sideOk: info.sideOk, rack: info.rack, basket: info.basket, haven: info.haven }));
  await ctx.close();
}
// GH plant mid
{
  const { ctx, page } = await open(390, 844);
  await page.evaluate(async () => {
    await Assets.ensureScene('drying');
    HavensGarden.setBouquet(['daisy','daisy','daisy']);
    HavensGarden.enterDrying({ results: { targetFlower: 'daisy' } });
  });
  await frames(page, 15);
  await page.evaluate(() => {
    for (let i=0;i<80;i++){ HGDrying.update(0.2); const p=HGDrying.peek(); if(p.phase==='shake') HGDrying.onPointerDown(innerWidth*0.45,innerHeight*0.32); if(p.phase==='done') break; }
    const p=HGDrying.peek();
    if (p.continueHit) HGDrying.onPointerDown(p.continueHit.x+p.continueHit.w/2, p.continueHit.y+p.continueHit.h/2);
    else HavensGarden.finishDryingToGreenhouse();
    try { HavensGarden.forceGreenhouseInside && HavensGarden.forceGreenhouseInside(); } catch(e){}
  });
  await frames(page, 40);
  // plant
  await page.evaluate(() => {
    const spots = HavensGarden.plantSpots();
    const empty = spots.find(s => { const b=HavensGarden.SAVE.beds[s.i]; return !b || !(b.mix||[]).length; }) || spots[0];
    HavensGarden.doPlantAt(empty.i, 0);
  });
  await frames(page, 2);
  const mid = await page.evaluate(() => {
    const fly = HavensGarden.freezePlantFlyMid();
    const spots = HavensGarden.plantSpots();
    const haven = fly.haven;
    let oppClear = true;
    const targetLeft = fly.x1 < innerWidth*0.5;
    spots.forEach(s => {
      if ((s.x < innerWidth*0.5) === targetLeft) return;
      if (s.x>=haven.x && s.x<=haven.x+haven.w && s.y>=haven.y && s.y<=haven.y+haven.h*0.78) oppClear=false;
    });
    const targetClear = !(fly.x1>=haven.x && fly.x1<=haven.x+haven.w && fly.y1>=haven.y && fly.y1<=haven.y+haven.h*0.85);
    return { girl: fly.girl, dest:{x:fly.x1,y:fly.y1}, from:{x:fly.x0,y:fly.y0}, haven, oppClear, targetClear, spots: spots.map(s=>({x:s.x,y:s.y,i:s.i})) };
  });
  await page.screenshot({ path: ART + '/ted-191-gh-basket-phone.png', fullPage: true });
  console.log('GH', JSON.stringify(mid, null, 2));
  await ctx.close();
}
await browser.close();
server.close();
