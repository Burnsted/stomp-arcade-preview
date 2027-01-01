#!/usr/bin/env node
/** v0.1.139 — Next badge inside tile + left-lane wings (clamped, seam-free). */
import { chromium } from '@playwright/test';
import fs from 'fs';
import http from 'http';
import { createReadStream, existsSync, statSync } from 'fs';
import { extname, join, normalize } from 'path';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT = '/opt/cursor/artifacts';
fs.mkdirSync(OUT, { recursive: true });

const MIME = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.txt': 'text/plain'
};

function startServer(root, port) {
  const server = http.createServer((req, res) => {
    let url = decodeURIComponent((req.url || '/').split('?')[0]);
    if (url === '/') url = '/index.html';
    const fp = normalize(join(root, url));
    if (!fp.startsWith(root) || !existsSync(fp) || statSync(fp).isDirectory()) {
      res.writeHead(404); res.end('missing'); return;
    }
    res.writeHead(200, {
      'Cache-Control': 'no-store',
      'Content-Type': MIME[extname(fp)] || 'application/octet-stream'
    });
    createReadStream(fp).pipe(res);
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve(server)));
}

async function cdpTouch(client, x, y) {
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: Math.round(x), y: Math.round(y), id: 1, radiusX: 10, radiusY: 10, force: 0.8 }]
  });
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

async function cdpSwipe(client, x0, y0, x1, y1) {
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: Math.round(x0), y: Math.round(y0), id: 1, radiusX: 10, radiusY: 10, force: 0.8 }]
  });
  await new Promise((r) => setTimeout(r, 30));
  for (let i = 1; i <= 6; i++) {
    const t = i / 6;
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{
        x: Math.round(x0 + (x1 - x0) * t),
        y: Math.round(y0 + (y1 - y0) * t),
        id: 1, radiusX: 10, radiusY: 10, force: 0.8
      }]
    });
    await new Promise((r) => setTimeout(r, 16));
  }
  await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

async function bootHome(page, client, W, H, label) {
  await page.addInitScript(() => {
    try { Object.defineProperty(navigator, 'serviceWorker', { get: () => undefined }); } catch (e) {}
    try {
      Object.keys(localStorage).forEach((k) => { if (/haven|garden|hg/i.test(k)) localStorage.removeItem(k); });
      sessionStorage.setItem('hg.skipSplash', '1');
    } catch (e2) {}
  });
  await page.goto(`http://127.0.0.1:${bootHome.port}/index.html?v=139&t=${Date.now()}`, {
    waitUntil: 'domcontentloaded', timeout: 90000
  });
  await page.waitForFunction(() => window.HavensGarden && HavensGarden.VER && window.HGUnlocks, null, { timeout: 120000 });
  const ver = await page.evaluate(() => {
    const ex = HavensGarden.getExtras();
    HGUnlocks.openAll(ex);
    ex.playerName = 'Ted';
    ex.howtoSeen = { menu: 1, color: 1, greenhouse: 1, run: 1, market: 1 };
    ex.cbnHowtoSeen = 1;
    ex.journeyDone = {};
    ex.flowerPoints = 68;
    if (HavensGarden.setCoachQuiet) HavensGarden.setCoachQuiet(1);
    HavensGarden.persist();
    HavensGarden.goTitleHome();
    return HavensGarden.VER;
  });
  console.log('[' + label + '] VER', ver);
  await page.waitForTimeout(500);
  for (let i = 0; i < 3; i++) {
    await cdpTouch(client, Math.round(W / 2), Math.round(H * 0.55));
    await page.waitForTimeout(80);
  }
  await page.waitForTimeout(500);
  return ver;
}

async function main() {
  const port = 8785;
  bootHome.port = port;
  const server = await startServer(ROOT, port);
  const browser = await chromium.launch({
    executablePath: existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined,
    headless: true
  });

  // 1) Portrait home — Next badge inside Flowers tile
  {
    const W = 390, H = 844;
    const ctx = await browser.newContext({
      viewport: { width: W, height: H }, hasTouch: true, isMobile: true, deviceScaleFactor: 2
    });
    const page = await ctx.newPage();
    const client = await ctx.newCDPSession(page);
    await bootHome(page, client, W, H, 'portrait-home');
    await page.waitForTimeout(700);
    await page.screenshot({ path: join(OUT, 'phone-home-portrait-139.png'), fullPage: false });
    console.log('wrote phone-home-portrait-139.png');
    await ctx.close();
  }

  // 2) Real play — left-lane wings
  {
    const W = 390, H = 844;
    const ctx = await browser.newContext({
      viewport: { width: W, height: H }, hasTouch: true, isMobile: true, deviceScaleFactor: 2
    });
    const page = await ctx.newPage();
    const client = await ctx.newCDPSession(page);
    await bootHome(page, client, W, H, 'wings-left');

    await page.evaluate(() => {
      HGUnlocks.openAll(HavensGarden.getExtras());
      HavensGarden.startRunner(false, {
        skipIntro: 1, skipCard: 1, worldId: 'meadow', journeyLevel: 1, goal: 30
      });
    });
    await page.waitForTimeout(600);
    try { await page.evaluate(() => Assets.ensureScene('runner')); } catch (e) {}
    // Dismiss any leftover coach finger
    for (let i = 0; i < 3; i++) {
      await cdpTouch(client, Math.round(W / 2), Math.round(H * 0.82));
      await page.waitForTimeout(80);
    }

    let flew = false;
    for (let i = 0; i < 280 && !flew; i++) {
      const st = await page.evaluate(() => {
        const s = HGRunner.getState();
        const ents = s.entities || [];
        const flight = ents.find((e) => e.kind === 'power' && e.type === 'flight' && !e.taken);
        const pickups = ents
          .filter((e) => !e.taken && e.z > -0.2 && e.z < 2.4
            && (e.kind === 'flower' || e.kind === 'power' || e.kind === 'bug'))
          .sort((a, b) => a.z - b.z);
        const near = pickups[0] || null;
        const logAhead = ents.find((e) => e.kind === 'ob' && e.mode === 'jump' && !e.hit
          && e.lane === s.lane && e.z > 0.15 && e.z < 1.35);
        const branchAhead = ents.find((e) => e.kind === 'ob' && e.mode === 'duck' && !e.hit
          && e.lane === s.lane && e.z > 0.15 && e.z < 1.2);
        return {
          flightT: s.flightT || 0,
          picked: s.totalPicked || 0,
          lane: s.lane,
          ended: !!(s.ended || (s.chase && s.chase.caught)),
          powerLane: flight ? flight.lane : null,
          powerZ: flight ? flight.z : null,
          nearLane: near ? near.lane : null,
          nearZ: near ? near.z : null,
          logAhead: !!logAhead,
          branchAhead: !!branchAhead
        };
      });
      if (i % 20 === 0) console.log('play tick', i, st);
      if (st.flightT > 0.35) { flew = true; break; }
      if (st.ended && st.flightT <= 0) break;

      if (st.logAhead) {
        await cdpSwipe(client, W * 0.5, H * 0.68, W * 0.5, H * 0.42);
        await page.waitForTimeout(120);
        continue;
      }
      if (st.branchAhead) {
        await cdpSwipe(client, W * 0.5, H * 0.55, W * 0.5, H * 0.78);
        await page.waitForTimeout(120);
        continue;
      }
      let want = st.lane;
      if (st.powerLane != null && st.powerZ != null && st.powerZ < 2.5) want = st.powerLane;
      else if (st.nearLane != null && st.nearZ != null && st.nearZ < 1.8) want = st.nearLane;
      if (want !== st.lane) {
        await cdpSwipe(client, W * 0.5, H * 0.62, W * 0.5 + (want < st.lane ? -1 : 1) * 120, H * 0.62);
        await page.waitForTimeout(140);
      } else await page.waitForTimeout(110);
    }

    if (!flew) {
      console.error('FAIL: never entered natural jetpack flight');
      process.exit(2);
    }

    // Move to LEFT lane while flying
    for (let i = 0; i < 10; i++) {
      const lane = await page.evaluate(() => HGRunner.getState().lane);
      if (lane === 0) break;
      if (typeof (await page.evaluate(() => typeof HGRunner.changeLane)) === 'function'
          || true) {
        await page.evaluate(() => { try { HGRunner.changeLane(-1); } catch (e) {} });
      }
      await cdpSwipe(client, W * 0.55, H * 0.62, W * 0.22, H * 0.62);
      await page.waitForTimeout(140);
    }
    for (let i = 0; i < 40; i++) {
      const st = await page.evaluate(() => {
        const s = HGRunner.getState();
        return { flightT: s.flightT || 0, lane: s.lane };
      });
      if (st.lane !== 0) {
        await page.evaluate(() => { try { HGRunner.changeLane(-1); } catch (e) {} });
        await cdpSwipe(client, W * 0.55, H * 0.62, W * 0.22, H * 0.62);
      }
      if (st.flightT > 0.8 && st.flightT < 6.5 && st.lane === 0) break;
      if (st.flightT <= 0) break;
      await page.waitForTimeout(100);
    }
    const mid = await page.evaluate(() => {
      const s = HGRunner.getState();
      return { flightT: s.flightT || 0, lane: s.lane, world: s.worldName || s.worldId };
    });
    console.log('left-lane midFlight', mid);
    if (!(mid.flightT > 0 && mid.lane === 0)) {
      console.error('FAIL: not in left-lane flight for shot', mid);
      process.exit(3);
    }
    await page.screenshot({ path: join(OUT, 'phone-wings-left-lane-139.png'), fullPage: false });
    console.log('wrote phone-wings-left-lane-139.png');

    // Kit color presence check (all 4 wing kits)
    const kits = await page.evaluate(() => {
      const out = {};
      ['Orange', 'Blue', 'Yellow', 'Pink'].forEach((c) => {
        const L = Assets.get('kitBfly' + c + 'Left');
        const R = Assets.get('kitBfly' + c + 'Right');
        out[c] = !!(L && L.width && R && R.width);
      });
      // Quick clamp smoke: force flight in each lane briefly
      const lanes = {};
      for (let lane = 0; lane < 3; lane++) {
        if (HGRunner.debugSetLane) HGRunner.debugSetLane(lane);
        else HGRunner.debugForceLane(lane - HGRunner.getState().lane);
        HGRunner.debugForceFlight(3);
        const s = HGRunner.getState();
        lanes[lane] = { lane: s.lane, flightT: s.flightT };
      }
      return { kits: out, lanes };
    });
    console.log('kits/lanes', kits);
    if (Object.values(kits.kits).some((v) => !v)) {
      console.error('FAIL: missing wing kit');
      process.exit(4);
    }
    await ctx.close();
  }

  await browser.close();
  server.close();
}

main().catch((e) => { console.error(e); process.exit(1); });
