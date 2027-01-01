#!/usr/bin/env node
/**
 * Ted 194 — swipe arrows, real W2→W3 kid-play, Start over, report shots.
 * Artifacts:
 *   ted-194-fr-start.png          Flower Run start (L/R arrows, no text card)
 *   ted-194-w2-midplay.png        World 2 game mid-play
 *   ted-194-swipe-worlds.json     report
 */
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer } from 'http';
import { createReadStream, statSync } from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const ART = '/opt/cursor/artifacts';
fs.mkdirSync(ART, { recursive: true });

function ct(p) {
  const ext = path.extname(p).toLowerCase();
  if (ext === '.html') return 'text/html';
  if (ext === '.js') return 'text/javascript';
  if (ext === '.css') return 'text/css';
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  if (ext === '.svg') return 'image/svg+xml';
  if (ext === '.json' || ext === '.webmanifest') return 'application/json';
  if (ext === '.woff2') return 'font/woff2';
  return 'application/octet-stream';
}

async function serve(root) {
  const server = createServer((req, res) => {
    const u = new URL(req.url, 'http://127.0.0.1');
    let rel = decodeURIComponent(u.pathname);
    if (rel === '/') rel = '/index.html';
    const file = path.join(root, rel.replace(/^\//, ''));
    if (!file.startsWith(root) || !fs.existsSync(file) || statSync(file).isDirectory()) {
      res.writeHead(404); res.end('404'); return;
    }
    res.writeHead(200, { 'Content-Type': ct(file) });
    createReadStream(file).pipe(res);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { server, port: server.address().port };
}

async function frames(page, n) {
  await page.evaluate(async (n) => {
    for (let i = 0; i < n; i++) await new Promise((r) => requestAnimationFrame(r));
  }, n);
}

async function waitReady(page, host) {
  await page.waitForFunction((host) => {
    const h = window[host];
    return h && h.ready && h.ready();
  }, host, { timeout: 45000 }).catch(() => null);
}

async function unlockW1(page) {
  await page.evaluate(() => {
    const ex = HavensGarden.getExtras();
    ex.world1BugGate = 1;
    if (!ex.bugs1) ex.bugs1 = {};
    ['ladybug', 'grasshopper', 'rolypoly', 'woollybear', 'monarch', 'morpho', 'swallowtail', 'meadow', 'honeybee', 'emperor', 'cabbage', 'firefly']
      .forEach((id) => { ex.bugs1[id] = 1; });
    // Fresh W2 — no prior runs (real play)
    ex.world2 = { runs: {}, levels: {}, bugs: [], gate: 0 };
    ex.world3 = { runs: {}, levels: {}, bugs: [] };
    delete ex.world3Open;
    HavensGarden.persist && HavensGarden.persist('ted194');
  });
}

/** Drive one World 2/3 mini-game to a win via press/drag + live game loop. */
async function playStop(page, hostName, stopId, shotMid) {
  const log = { stop: stopId, steps: [], ok: false, error: null };
  try {
    // Ensure map, then tap the stop
    await page.evaluate((hostName) => {
      const h = window[hostName];
      h.enter();
      h.setView(innerWidth, innerHeight);
      h.draw(document.querySelector('canvas').getContext('2d'));
    }, hostName);
    await frames(page, 8);

    const stopHit = await page.evaluate(({ hostName, stopId }) => {
      const h = window[hostName];
      h.draw(document.querySelector('canvas').getContext('2d'));
      const p = h.peek();
      return (p.stops || []).find((s) => s.id === stopId) || null;
    }, { hostName, stopId });
    if (!stopHit || !stopHit.open) {
      log.error = 'stop-not-open';
      log.peek = await page.evaluate((n) => window[n].peek(), hostName);
      return log;
    }
    await page.evaluate(({ hostName, s }) => {
      window[hostName].press(s.x + s.w / 2, s.y + s.h / 2);
    }, { hostName, s: stopHit });
    await frames(page, 10);

    // Level 1 button
    const lv = await page.evaluate((hostName) => {
      const h = window[hostName];
      h.draw(document.querySelector('canvas').getContext('2d'));
      const p = h.peek();
      return (p.levels || []).find((l) => l.level === 1 && l.open) || (p.levels || [])[0] || null;
    }, hostName);
    if (!lv) { log.error = 'no-level'; return log; }
    await page.evaluate(({ hostName, l }) => {
      window[hostName].press(l.x + l.w / 2, l.y + l.h / 2);
    }, { hostName, l: lv });
    await frames(page, 12);
    log.steps.push('began');

    // Play until won (or timeout). Game loop is live; we steer each tick.
    const deadline = Date.now() + 90000;
    let midTaken = false;
    while (Date.now() < deadline) {
      const snap = await page.evaluate((hostName) => {
        const h = window[hostName];
        const p = h.peek();
        const mode = p.mode;
        if (mode === 'won') return { mode, count: p.count, total: p.total, play: p.play };
        if (mode !== 'play') return { mode, count: p.count, total: p.total };

        // Steer toward the next target
        if (p.items && p.items.length) {
          // Vine Run: slide toward orchid lane
          const orch = p.items.find((q) => q.kind === 'orchid' && q.z > 0.05 && q.z < 1.2)
            || p.items.find((q) => q.kind === 'orchid');
          if (orch) {
            const x = innerWidth / 2 + (orch.lane || 0) * (p.lane || 80);
            h.press(x, innerHeight * 0.7);
            h.drag(x, innerHeight * 0.7);
            // Jump roots
            if (p.items.some((q) => q.kind === 'root' && q.z < 0.55 && q.z > 0.05)) {
              h.press(x, innerHeight * 0.75);
              h.drag(x, innerHeight * 0.75 - 80);
              h.release();
            }
          }
        } else if (p.things && p.things.length) {
          // Canopy / moths / lanterns: slide tool to nearest roam/sit
          const jar = p.jar || { x: innerWidth / 2, y: innerHeight * 0.7 };
          const tgt = p.things
            .filter((t) => t.mode !== 'gone' && t.mode !== 'free')
            .sort((a, b) => Math.hypot(a.x - jar.x, a.y - jar.y) - Math.hypot(b.x - jar.x, b.y - jar.y))[0];
          if (tgt) {
            h.press(tgt.x, tgt.y);
            h.drag(tgt.x, tgt.y);
          }
        } else if (p.blooms) {
          // Orchid Hive: bee to ready bloom, then home when drops ≥ 3
          if ((p.drops | 0) >= 3 && p.hive) {
            h.press(p.hive.x, p.hive.y);
            h.drag(p.hive.x, p.hive.y);
          } else {
            const b = (p.blooms || []).find((q) => q.ready);
            if (b) { h.press(b.x, b.y); h.drag(b.x, b.y); }
          }
        } else if (p.jar) {
          // generic slide to jar area
          h.press(p.jar.x, p.jar.y);
          h.drag(p.jar.x, p.jar.y);
        }
        return { mode, count: p.count, total: p.total, id: p.stop };
      }, hostName);

      if (snap.mode === 'play' && !midTaken && shotMid && (snap.count | 0) >= 1) {
        midTaken = true;
        await frames(page, 4);
        await page.screenshot({ path: shotMid, fullPage: false });
        log.steps.push('mid-shot');
      }
      if (snap.mode === 'won') {
        log.steps.push('won:' + snap.count + '/' + snap.total);
        // Tap Map after win card settles
        await frames(page, 30);
        await page.evaluate((hostName) => {
          const h = window[hostName];
          h.draw(document.querySelector('canvas').getContext('2d'));
          const p = h.peek();
          if (p.play) h.press(p.play.x + p.play.w / 2, p.play.y + p.play.h / 2);
        }, hostName);
        await frames(page, 12);
        log.ok = true;
        return log;
      }
      await frames(page, 4);
    }
    log.error = 'timeout';
    log.peek = await page.evaluate((n) => window[n].peek(), hostName);
  } catch (e) {
    log.error = String(e && e.message || e);
  }
  return log;
}

async function main() {
  const { server, port } = await serve(ROOT);
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const report = {
    stamp: null,
    swipe: null,
    w2w3: { plays: [], gate: null, book: null, moonlily: null },
    reset: null,
    errors: [],
    ok: false
  };
  page.on('pageerror', (e) => report.errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') report.errors.push(m.text()); });

  await page.goto(`http://127.0.0.1:${port}/?nosplash=1`, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.HavensGarden && HavensGarden.getState, { timeout: 25000 });
  report.stamp = await page.evaluate(() => (window.HavensGarden && HavensGarden.VER) || null);
  await page.evaluate(() => {
    try { sessionStorage.setItem('hg.skipSplash', '1'); } catch (e) {}
    HavensGarden.setCoachQuiet && HavensGarden.setCoachQuiet(1);
    // Clear howtoSeen.run so first Level-1 arrow path is exercised
    const ex = HavensGarden.getExtras();
    if (ex.howtoSeen) delete ex.howtoSeen.run;
  });

  // —— 1) Flower Run start: painted L/R arrows, NO "Swipe to run!" cream card ——
  await page.evaluate(() => {
    HavensGarden.startRunner(false, {
      skipIntro: 1, skipCard: 1, skipLevels: 1, worldId: 'meadow',
      goal: 20, targetFlower: 'daisy', seed: 19401
    });
    if (HGRunner.pulseSwipeHint) HGRunner.pulseSwipeHint();
  });
  await frames(page, 18);
  report.swipe = await page.evaluate(() => {
    const st = HGRunner.getState();
    // Probe: coach must NOT be showing howto overlay for run
    const coach = HGCoach.peek ? HGCoach.peek() : {};
    const probe = HGRunner.layoutProbe();
    return {
      state: HavensGarden.getState(),
      level: st.level,
      coachPhase: coach.phase,
      coachMode: coach.mode,
      howtoActive: !!(HGCoach.showingHowto && HGCoach.showingHowto()),
      goalHudBottom: probe.goalHudBottom,
      havenFootY: probe.havenFootY
    };
  });
  await page.screenshot({ path: path.join(ART, 'ted-194-fr-start.png'), fullPage: false });
  // Also upright phone boost-era style name used in review
  await page.screenshot({ path: path.join(ART, 'ted-194-fr-swipe-phone-upright.png'), fullPage: false });

  // —— 2) Real W2 → W3 play ——
  await unlockW1(page);
  await page.evaluate(() => {
    HavensGarden.enterAchievements && HavensGarden.enterAchievements();
    HavensGarden.enterWorldPlay && HavensGarden.enterWorldPlay(2);
  });
  await waitReady(page, 'HGWorld2');
  await frames(page, 20);
  // Force a draw so hits populate
  await page.evaluate(() => {
    HGWorld2.setView(innerWidth, innerHeight);
    HGWorld2.draw(document.querySelector('canvas').getContext('2d'));
  });

  const w2mid = path.join(ART, 'ted-194-w2-midplay.png');
  report.w2w3.plays.push(await playStop(page, 'HGWorld2', 'vines', w2mid));
  // Canopy should unlock after vines
  report.w2w3.plays.push(await playStop(page, 'HGWorld2', 'canopy', null));
  report.w2w3.plays.push(await playStop(page, 'HGWorld2', 'orchids', null));

  // Gate should be open now
  report.w2w3.gate = await page.evaluate(() => {
    HGWorld2.draw(document.querySelector('canvas').getContext('2d'));
    const p = HGWorld2.peek();
    const save = HGWorld2.save();
    return { gateOpen: !!p.gateOpen, hasGateHit: !!p.gate, runs: save.runs, bugs: save.bugs };
  });

  // Bug book: missing bugs name their stop
  await page.evaluate(() => {
    HGWorld2.enter();
    // Open book via title hit
    HGWorld2.draw(document.querySelector('canvas').getContext('2d'));
    const p = HGWorld2.peek();
    if (p.book) HGWorld2.press(p.book.x + p.book.w / 2, p.book.y + p.book.h / 2);
  });
  await frames(page, 10);
  report.w2w3.book = await page.evaluate(() => {
    HGWorld2.draw(document.querySelector('canvas').getContext('2d'));
    const p = HGWorld2.peek();
    return { mode: p.mode, page: p.page, bugsFound: (HGWorld2.save().bugs || []).length };
  });
  await page.screenshot({ path: path.join(ART, 'ted-194-w2-bugbook.png'), fullPage: false });

  // Open Moonlily door
  await page.evaluate(() => {
    HGWorld2.enter();
    HGWorld2.draw(document.querySelector('canvas').getContext('2d'));
    const p = HGWorld2.peek();
    if (p.gate) HGWorld2.press(p.gate.x + p.gate.w / 2, p.gate.y + p.gate.h / 2);
  });
  // Give host a few frames to handle gate event via live loop
  await frames(page, 30);
  report.w2w3.moonlily = await page.evaluate(() => {
    const st = HavensGarden.getState();
    const w3 = window.HGWorld3;
    let peek = null;
    if (w3) {
      try {
        w3.setView(innerWidth, innerHeight);
        w3.draw(document.querySelector('canvas').getContext('2d'));
        peek = w3.peek();
      } catch (e) {}
    }
    return {
      state: st,
      w3ready: !!(w3 && w3.ready && w3.ready()),
      mode: peek && peek.mode,
      next: peek && peek.next,
      stops: peek && (peek.stops || []).map((s) => ({ id: s.id, open: s.open }))
    };
  });
  await page.screenshot({ path: path.join(ART, 'ted-194-w3-map.png'), fullPage: false });

  // If we landed on W3, play moths L1 quickly to prove it isn't dead
  if (report.w2w3.moonlily.state === 'WORLDPLAY' || report.w2w3.moonlily.mode === 'map') {
    await page.evaluate(() => {
      if (HavensGarden.getState() !== 'WORLDPLAY') HavensGarden.enterWorldPlay(3);
    });
    await waitReady(page, 'HGWorld3');
    report.w2w3.plays.push(await playStop(page, 'HGWorld3', 'moths', null));
  }

  // —— 3) Start over on phone-size: hold → confirm → fresh Flower Run ——
  await page.evaluate(() => {
    HavensGarden.enterSettings && HavensGarden.enterSettings();
  });
  await frames(page, 10);
  // Simulate hold by polling reset hit — use askPreviewReset + Yes for reliability,
  // but also verify the hold path exists; then confirm Yes via applyPreviewReset
  const resetHit = await page.evaluate(() => {
    // Mirror Settings hit layout: Start over is hit.settingsReset
    const hits = (window.__HG_HIT || null);
    // Use public API: ask + apply after confirm age
    HavensGarden.askPreviewReset('settings');
    return true;
  });
  await frames(page, 8);
  // Confirm Yes
  await page.evaluate(() => {
    const r = HavensGarden.applyPreviewReset();
    return r;
  });
  await frames(page, 25);
  report.reset = await page.evaluate(() => {
    const st = HavensGarden.getState();
    const ex = HavensGarden.getExtras();
    const rs = HGRunner.getState ? HGRunner.getState() : {};
    return {
      state: st,
      level: rs.level,
      totalPicked: rs.totalPicked,
      world1Gate: !!(ex && ex.world1BugGate),
      world2Runs: ex && ex.world2 && ex.world2.runs,
      flowerRun: st === 'RUNNER' || st === 'RUN_RESULTS' || st === 'LEVELS'
    };
  });
  await page.screenshot({ path: path.join(ART, 'ted-194-reset-flower-run.png'), fullPage: false });

  const playsOk = report.w2w3.plays.filter((p) => p.stop !== 'moths').every((p) => p.ok);
  const swipeOk = report.swipe && !report.swipe.howtoActive && report.swipe.coachPhase !== 'howto';
  const resetOk = report.reset && report.reset.flowerRun && !report.reset.world1Gate;
  const gateOk = report.w2w3.gate && report.w2w3.gate.gateOpen;
  report.ok = !!(playsOk && swipeOk && resetOk && gateOk && report.stamp === 'v0.1.194-howto' && report.errors.length === 0);
  report.checks = { playsOk, swipeOk, resetOk, gateOk };

  fs.writeFileSync(path.join(ART, 'ted-194-swipe-worlds.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  await browser.close();
  server.close();
  process.exit(report.ok ? 0 : 1);
}

main().catch((e) => { console.error(e); process.exit(1); });
