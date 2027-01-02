#!/usr/bin/env node
/**
 * Ted 242 / 244 — APPROVED IS FROZEN.
 * Hash every approved image (title, Haven sprites, Home tiles, Market, Banner A)
 * against public v0.1.234-howto and fail on any difference unless explicitly
 * listed in frozen-assets-234.allowlist.json as Ted-requested.
 *
 * Ted 244: also prove which image files are ACTUALLY loaded at runtime for every
 * approved scene (so a compressed LIGHT .webp twin cannot pass), plus the app
 * icon paths and manifest display / display_override from public 234.
 */
import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO = path.resolve(ROOT, '../..');
const PUB = 'https://burnsted.github.io/havens-garden/';
const ALLOW = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'scripts/frozen-assets-234.allowlist.json'), 'utf8')
);
const allow = new Set((ALLOW.tedRequested || []).map((p) => String(p).replace(/^\.\//, '')));

/** Exact Banner A / wordmark hashes from public v0.1.234-howto (Ted title regression). */
const TITLE_PINS = {
  'assets/batch-g/banner/wordmark.svg':
    '1d4f343e140d5af0395bcff798e11b70982bb8d62bbf6f45059c96e7b4ddaccd',
  'assets/batch-g/banner/banner-a-390.svg':
    '99232d940877f8259530db3da043b0cdb27a02d2106e3b20edc4146c7a5bee1e',
  'assets/batch-g/banner/banner-a-1024.svg':
    '2c5ccc2eb867535103812770beba9d69a15292d76fd54c9524beac605e4a726a',
  'assets/share/og-havens-garden-1200x630.png':
    '2cdb8cd6e342b4df98b035e3a99af617bebcd419c5ad89a8b1e2ed1c28e1cbf8',
  'assets/share/og-havens-garden-1200x630.jpg':
    '6c86a4db821eaf23f1435bd28dc74338ae421f6264c55955bbcd1ea2e1adbd0a'
};

const FROZEN_PREFIXES = [
  'assets/batch-g/banner/',
  'assets/title/',
  'assets/haven-v2/',
  'assets/character/',
  'assets/batch-k/home/',
  'assets/haven-kit/market/',
  'assets/market-franz/',
  'assets/share/og-havens-garden'
];

/** Scenes Ted treats as approved surfaces — runtime must load originals, not LIGHT twins. */
const APPROVED_SCENES = [
  'meadow', 'greenhouse', 'hive', 'shop', 'runner', 'drying', 'pond', 'night', 'color', 'home'
];

const EXPECT_ICON = [
  'assets/icon/app-icon-192.png',
  'assets/icon/app-icon-512.png'
];

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function isFrozen(rel) {
  const r = rel.replace(/^\.\//, '');
  return FROZEN_PREFIXES.some((p) => r === p || r.startsWith(p));
}

function stripQuery(u) {
  return String(u || '').split('?')[0];
}

function toAssetRel(u) {
  const s = stripQuery(u);
  const i = s.indexOf('/assets/');
  if (i >= 0) return s.slice(i + 1);
  if (s.startsWith('assets/')) return s;
  if (s.startsWith('./assets/')) return s.slice(2);
  return null;
}

async function fetchBuf(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('HTTP ' + res.status + ' ' + url);
  return Buffer.from(await res.arrayBuffer());
}

function parseLightSet(assetsJs) {
  const lightBlock = (assetsJs.match(/const LIGHT = new Set\(\[([\s\S]*?)\]\);/) || [])[1] || '';
  return new Set([...lightBlock.matchAll(/'([^']+\.png)'/g)].map((m) => m[1]));
}

function startLocalServer() {
  const mime = {
    '.html': 'text/html',
    '.js': 'text/javascript',
    '.mjs': 'text/javascript',
    '.css': 'text/css',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
    '.webmanifest': 'application/manifest+json',
    '.woff2': 'font/woff2'
  };
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let u = decodeURIComponent((req.url || '/').split('?')[0]);
      if (u.endsWith('/')) u += 'index.html';
      const fp = path.join(ROOT, u.replace(/^\//, ''));
      if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
        res.writeHead(404); res.end('missing'); return;
      }
      res.writeHead(200, {
        'Content-Type': mime[path.extname(fp)] || 'application/octet-stream',
        'Cache-Control': 'no-store'
      });
      fs.createReadStream(fp).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, port, base: 'http://127.0.0.1:' + port + '/' });
    });
  });
}

async function runtimeLoadedCheck(report, lightPngs) {
  const require = createRequire(import.meta.url);
  let chromium;
  try {
    ({ chromium } = require('@playwright/test'));
  } catch (e) {
    report.diffs.push({ rel: 'runtime', reason: 'playwright-missing', err: String(e.message || e) });
    return;
  }

  const { server, base } = await startLocalServer();
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  const loaded = new Set();
  const failed = [];

  page.on('response', async (res) => {
    try {
      const url = res.url();
      const rel = toAssetRel(url);
      if (!rel) return;
      if (!/\.(png|webp|jpg|jpeg|svg)$/i.test(rel)) return;
      if (res.status() >= 400) failed.push({ rel, status: res.status() });
      else loaded.add(rel);
    } catch (_) {}
  });

  try {
    await page.goto(base + 'index.html', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => !!(window.Assets && window.AssetManifest), null, { timeout: 60000 });

    // Force-load every approved scene's catalog keys + known direct PNG originals.
    const sceneResult = await page.evaluate(async (scenes) => {
      const out = { scenes: {}, extras: {}, mapSrc: {} };
      const A = window.Assets;
      if (A.loadCore) await A.loadCore();
      for (const name of scenes) {
        try {
          if (A.loadScene) await A.loadScene(name);
          out.scenes[name] = 'ok';
        } catch (e) {
          out.scenes[name] = String(e && e.message || e);
        }
      }
      // Direct approved originals that bypass AssetManifest (Ted 244 Batch V1).
      const extras = [
        './assets/character/haven-front.png',
        './assets/storybook/animal-bunny.png',
        './assets/storybook/barn-red.png',
        './assets/batch-l/signs/blank-game@2x.png',
        './assets/icon/app-icon-192.png',
        './assets/icon/app-icon-512.png'
      ];
      await Promise.all(extras.map((src) => new Promise((resolve) => {
        const im = new Image();
        im.onload = () => { out.extras[src] = 'ok'; resolve(); };
        im.onerror = () => { out.extras[src] = 'fail'; resolve(); };
        im.src = src;
      })));
      // Record the URL Assets actually kept after LIGHT preference.
      if (A.map) {
        Object.keys(A.map).forEach((k) => {
          const im = A.map[k];
          if (im && im.src) out.mapSrc[k] = String(im.src).split('?')[0];
        });
      }
      return out;
    }, APPROVED_SCENES);

    report.runtime = {
      scenes: sceneResult.scenes,
      extras: sceneResult.extras,
      loadedCount: loaded.size,
      sample: [...loaded].sort().slice(0, 40)
    };

    // Fail if any approved scene failed to load.
    for (const [name, st] of Object.entries(sceneResult.scenes)) {
      if (st !== 'ok') report.diffs.push({ rel: 'scene:' + name, reason: 'runtime-load-fail', detail: st });
    }
    for (const [src, st] of Object.entries(sceneResult.extras)) {
      if (st !== 'ok') report.diffs.push({ rel: src, reason: 'runtime-extra-fail' });
    }

    // Compressed LIGHT twin must never win for a non-cbn PNG that exists on disk.
    for (const [key, srcUrl] of Object.entries(sceneResult.mapSrc)) {
      const rel = toAssetRel(srcUrl);
      if (!rel) continue;
      if (/^assets\/cbn-/i.test(rel)) continue;
      // If catalog listed a .png (or LIGHT lists the png) but runtime kept .webp twin → fail.
      const asPng = rel.replace(/\.webp$/i, '.png');
      if (/\.webp$/i.test(rel) && lightPngs.has(asPng) && fs.existsSync(path.join(ROOT, asPng))) {
        report.diffs.push({
          rel,
          reason: 'runtime-loaded-light-twin',
          key,
          want: asPng
        });
      }
    }

    // Network-observed loads: same LIGHT twin rule for approved/frozen prefixes + icon + storybook + blank-game.
    for (const rel of loaded) {
      if (/^assets\/cbn-/i.test(rel)) continue;
      const asPng = rel.replace(/\.webp$/i, '.png');
      const watched =
        isFrozen(rel) ||
        isFrozen(asPng) ||
        /^assets\/(?:icon|storybook|batch-l\/signs|character)\//.test(rel) ||
        /^assets\/(?:icon|storybook|batch-l\/signs|character)\//.test(asPng);
      if (watched && /\.webp$/i.test(rel) && lightPngs.has(asPng) && fs.existsSync(path.join(ROOT, asPng))) {
        report.diffs.push({ rel, reason: 'network-loaded-light-twin', want: asPng });
      }
    }

    // Must have actually fetched the restored app icons + blank-game@2x.png + haven-front.png.
    for (const must of [
      'assets/icon/app-icon-192.png',
      'assets/character/haven-front.png',
      'assets/batch-l/signs/blank-game@2x.png'
    ]) {
      if (![...loaded].some((r) => r === must) && sceneResult.extras['./' + must] !== 'ok') {
        report.diffs.push({ rel: must, reason: 'runtime-not-observed' });
      }
    }

    // Forbidden new icon path must not load.
    for (const rel of loaded) {
      if (/^assets\/batch-t\/app-icon/.test(rel)) {
        report.diffs.push({ rel, reason: 'forbidden-new-app-icon' });
      }
    }

    if (failed.length) {
      report.diffs.push({ rel: 'runtime', reason: 'image-404', paths: failed.slice(0, 20) });
    }
  } catch (e) {
    report.diffs.push({ rel: 'runtime', reason: 'runtime-exception', err: String(e && e.stack || e) });
  } finally {
    await browser.close().catch(() => {});
    await new Promise((r) => server.close(r));
  }
}

const report = {
  ok: false,
  same: 0,
  diffs: [],
  missingLocal: [],
  missingRemote: [],
  titlePins: [],
  allowlisted: [],
  manifest: null,
  icons: null,
  runtime: null
};

try {
  // 1) Hard title / Banner A pins (no network required)
  for (const [rel, want] of Object.entries(TITLE_PINS)) {
    const fp = path.join(ROOT, rel);
    if (!fs.existsSync(fp)) {
      report.titlePins.push({ rel, pass: false, detail: 'missing local' });
      continue;
    }
    const got = sha256(fs.readFileSync(fp));
    const pass = got === want;
    report.titlePins.push({ rel, pass, got, want });
    if (!pass) report.diffs.push({ rel, reason: 'title-pin', got, want });
  }

  // 2) Live compare frozen paths listed in public 234 offline-manifest
  const man = await (await fetch(PUB + 'assets/offline-manifest.json')).json();
  const paths = (Array.isArray(man) ? man : (man.files || man.urls || []))
    .map((p) => String(p).replace(/^\.\//, ''))
    .filter(isFrozen);

  for (const rel of paths) {
    if (allow.has(rel)) {
      report.allowlisted.push(rel);
      continue;
    }
    const local = path.join(ROOT, rel);
    if (!fs.existsSync(local)) {
      report.missingLocal.push(rel);
      report.diffs.push({ rel, reason: 'missing-local' });
      continue;
    }
    let remote;
    try {
      remote = await fetchBuf(PUB + rel);
    } catch (e) {
      report.missingRemote.push({ rel, err: String(e.message || e) });
      continue;
    }
    const lh = sha256(fs.readFileSync(local));
    const rh = sha256(remote);
    if (lh === rh) report.same += 1;
    else report.diffs.push({ rel, reason: 'hash', local: lh, remote: rh, localBytes: fs.statSync(local).size, remoteBytes: remote.length });
  }

  // 3) Guard: LIGHT must not include frozen paths (source regression)
  const assetsJs = fs.readFileSync(path.join(ROOT, 'js/assets.js'), 'utf8');
  const lightPngs = parseLightSet(assetsJs);
  const lightFrozen = [...lightPngs].filter((p) => isFrozen(p));
  if (lightFrozen.length) {
    report.diffs.push({ rel: 'js/assets.js LIGHT', reason: 'frozen-in-light', paths: lightFrozen });
  }
  if (!/FROZEN_NO_LIGHT/.test(assetsJs)) {
    report.diffs.push({ rel: 'js/assets.js', reason: 'missing-FROZEN_NO_LIGHT-guard' });
  }
  // Ted 244: only coloring pages (cbn-) may prefer a smaller copy.
  if (!/FROZEN_NO_LIGHT = \/\^assets\\\/\(\?!cbn-\)/.test(assetsJs)
    && !/FROZEN_NO_LIGHT = \/\^assets\\\/\(\?!cbn-\)/i.test(assetsJs)
    && !/const FROZEN_NO_LIGHT = \/\^assets\\\/\(\?!cbn-\)\/i;/.test(assetsJs)) {
    // Accept the exact source form used in Batch V1.
    if (!assetsJs.includes("const FROZEN_NO_LIGHT = /^assets\\/(?!cbn-)/i;")) {
      report.diffs.push({ rel: 'js/assets.js', reason: 'FROZEN_NO_LIGHT-not-all-non-cbn' });
    }
  }

  // 4) Manifest display must match public 234 (Ted has not approved standalone-only).
  const localManifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8'));
  const wantDisplay = 'fullscreen';
  const wantOverride = ['fullscreen', 'standalone'];
  report.manifest = {
    display: localManifest.display,
    display_override: localManifest.display_override,
    icons: (localManifest.icons || []).map((i) => i.src)
  };
  if (localManifest.display !== wantDisplay) {
    report.diffs.push({
      rel: 'manifest.webmanifest',
      reason: 'display',
      got: localManifest.display,
      want: wantDisplay
    });
  }
  const gotOv = Array.isArray(localManifest.display_override) ? localManifest.display_override : [];
  if (gotOv.length !== wantOverride.length || wantOverride.some((v, i) => gotOv[i] !== v)) {
    report.diffs.push({
      rel: 'manifest.webmanifest',
      reason: 'display_override',
      got: gotOv,
      want: wantOverride
    });
  }

  // 5) App icon must be the old approved assets/icon/* (not batch-t).
  const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const iconSrcs = (localManifest.icons || []).map((i) => i.src);
  report.icons = { manifest: iconSrcs, index: [] };
  for (const want of EXPECT_ICON) {
    if (!iconSrcs.includes(want)) {
      report.diffs.push({ rel: want, reason: 'manifest-missing-old-icon' });
    }
    if (!fs.existsSync(path.join(ROOT, want))) {
      report.diffs.push({ rel: want, reason: 'icon-file-missing' });
    }
  }
  if (/assets\/batch-t\/app-icon/.test(JSON.stringify(iconSrcs)) || /assets\/batch-t\/app-icon/.test(indexHtml)) {
    report.diffs.push({ rel: 'app-icon', reason: 'new-batch-t-icon-present' });
  }
  const iconHref = [...indexHtml.matchAll(/href="(assets\/[^"]*app-icon[^"]+)"/g)].map((m) => m[1]);
  report.icons.index = iconHref;
  if (!iconHref.some((h) => h.startsWith('assets/icon/'))) {
    report.diffs.push({ rel: 'index.html', reason: 'index-icon-not-assets-icon', got: iconHref });
  }

  // 6) Runtime: which files are actually loaded for approved scenes.
  await runtimeLoadedCheck(report, lightPngs);

  report.ok = report.diffs.length === 0
    && report.titlePins.every((t) => t.pass)
    && report.missingLocal.length === 0;

  const outDir = path.join(ROOT, 'test-evidence/ted-244-batch-v');
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'frozen-assets-report.json'), JSON.stringify(report, null, 2));

  if (!report.ok) {
    console.error('FAIL frozen assets vs public v0.1.234-howto / runtime');
    console.error(JSON.stringify({
      diffs: report.diffs,
      missingLocal: report.missingLocal,
      titlePins: report.titlePins.filter((t) => !t.pass),
      manifest: report.manifest,
      icons: report.icons,
      runtime: report.runtime
    }, null, 2));
    process.exit(1);
  }
  console.log('ok frozen assets', {
    same: report.same,
    titlePins: report.titlePins.length,
    allowlisted: report.allowlisted.length,
    manifest: report.manifest,
    runtimeLoaded: report.runtime && report.runtime.loadedCount
  });
} catch (e) {
  console.error('FAIL frozen check', e && e.stack || e);
  process.exit(1);
}
