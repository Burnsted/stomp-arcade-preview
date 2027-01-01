'use strict';
/**
 * Ted 229/229b: Franz IN-APP gift reveal (1080×1920 webp, plaques baked in).
 * 229b tablet/landscape: Haven-free left strip pads (x0–480) + mirror + 40px feather.
 * Phone (unchanged from 228): contain the WHOLE frame — no side crop of
 * pigtails / butterflies / plaque ribbons. Cream sky/bottom letterbox only.
 * Tablet / landscape: Franz clean background plate (bg-clean.webp) cover-fills
 * the screen behind the centered frame — crisp (no blur stripes). Soft 40px
 * feather on the frame edges. Lid-pop + sparkles kept.
 */
const HGGiftReveal = (() => {
  const ROOT = 'assets/gift-reveal/';
  const FILES = {
    1: 'frame1-wrapped.webp',
    2: 'frame2-opening.webp',
    3: 'frame3-reveal.webp',
    bg: 'bg-clean.webp'
  };
  /** Built-in plaque band in Franz art (fractions of 1920h). */
  const PLAQUE_TOP = 0.845;
  const PLAQUE_BOT = 0.955;
  const PLAQUE_X0 = 0.08;
  const PLAQUE_X1 = 0.92;
  /** Soft edge feather into the clean plate (tablet/landscape). */
  const EDGE_FEATHER = 40;
  /** Haven-free left of Franz clean plate (sky/hills/meadow; no Haven/box). */
  const SAFE_STRIP_W = 480;
  const imgs = { 1: null, 2: null, 3: null };
  let bgIm = null;
  let loadP = null;
  let phase = 1;
  let openT = 0;
  let sinceOpen = 0;
  let startedAt = 0;
  let replay = 0;
  let doneCb = null;
  let presentHit = null;
  let plankHit = null;
  let fitted = null;
  /** Cached cream colors for phone letterbox (228). */
  let edgePal = null;

  function loadOne(src) {
    return new Promise((resolve) => {
      const im = new Image();
      im.decoding = 'async';
      im.onload = () => resolve(im);
      im.onerror = () => resolve(null);
      const ver = (typeof ASSET_VER !== 'undefined' && ASSET_VER) ? ASSET_VER
        : ((typeof VER !== 'undefined' && VER) ? VER : 'gift-229');
      im.src = ROOT + src + '?v=' + encodeURIComponent(ver);
    });
  }

  function sampleEdgePalette(im) {
    try {
      if (!im || !im.naturalWidth) return null;
      const iw = im.naturalWidth, ih = im.naturalHeight;
      const c = document.createElement('canvas');
      c.width = Math.min(iw, 64); c.height = Math.min(ih, 64);
      // sample from full via getImageData on a temp full canvas is heavy — use small draws
      const full = document.createElement('canvas');
      full.width = iw; full.height = ih;
      const x = full.getContext('2d', { willReadFrequently: true });
      x.drawImage(im, 0, 0);
      const avg = (sx, sy, sw, sh) => {
        const d = x.getImageData(
          Math.max(0, sx | 0), Math.max(0, sy | 0),
          Math.max(1, sw | 0), Math.max(1, sh | 0)
        ).data;
        let r = 0, g = 0, b = 0, n = d.length / 4;
        for (let i = 0; i < d.length; i += 4) {
          r += d[i]; g += d[i + 1]; b += d[i + 2];
        }
        return [Math.round(r / n), Math.round(g / n), Math.round(b / n)];
      };
      const rgb = (a) => 'rgb(' + a[0] + ',' + a[1] + ',' + a[2] + ')';
      return {
        creamTop: rgb(avg(iw * 0.2, 4, iw * 0.6, 28)),
        creamBot: rgb(avg(iw * 0.2, ih - 32, iw * 0.6, 28))
      };
    } catch (e) {
      return null;
    }
  }

  function ensure() {
    if (loadP) return loadP;
    loadP = Promise.all([
      loadOne(FILES[1]), loadOne(FILES[2]), loadOne(FILES[3]), loadOne(FILES.bg)
    ]).then(([a, b, c, bg]) => {
      imgs[1] = a; imgs[2] = b; imgs[3] = c;
      bgIm = bg;
      edgePal = sampleEdgePalette(a) || edgePal;
      return !!(a && b && c);
    });
    return loadP;
  }

  function reset(opts) {
    opts = opts || {};
    phase = 1;
    openT = 0;
    sinceOpen = 0;
    startedAt = performance.now() / 1000;
    replay = opts.replay ? 1 : 0;
    doneCb = opts.onDone || null;
    presentHit = null;
    plankHit = null;
    fitted = null;
    ensure();
  }

  function softChime() {
    try {
      if (window.AudioFX) {
        AudioFX.ensure();
        if (AudioFX.chime) AudioFX.chime();
        else {
          AudioFX.sparkle();
          setTimeout(() => { try { AudioFX.ui(); } catch (e) {} }, 80);
        }
      }
    } catch (e) {}
  }

  function containRect(W, H, iw, ih) {
    const s = Math.min(W / iw, H / ih);
    const w = iw * s, h = ih * s;
    return { x: (W - w) / 2, y: (H - h) / 2, w, h };
  }

  function pal() {
    return edgePal || {
      creamTop: 'rgb(254,234,200)',
      creamBot: 'rgb(254,236,202)'
    };
  }

  /** Phone 228 letterbox: cream sky top + cream bottom only. */
  function drawPhoneCreamPads(cx, W, H, fit) {
    const p = pal();
    cx.fillStyle = p.creamTop;
    cx.fillRect(0, 0, W, H);
    if (fit.y > 1) {
      cx.fillStyle = p.creamTop;
      cx.fillRect(0, 0, W, fit.y + 1);
    }
    if (fit.y + fit.h < H - 1) {
      cx.fillStyle = p.creamBot;
      cx.fillRect(0, fit.y + fit.h - 1, W, H - (fit.y + fit.h) + 1);
    }
  }

  /**
   * Tablet/landscape 229b: side pads ONLY from Haven-free left strip
   * (x 0..480 of 1080 — sky/hills/meadow; small butterfly OK).
   * Left + mirrored right. Vertical scale matches the contained center
   * frame so horizons line up. Never shows Haven, the gift box, or a
   * giant butterfly crop from cover-filling the full plate.
   */
  function drawHavenFreeSidePads(cx, W, H, fit) {
    const p = pal();
    cx.fillStyle = p.creamTop;
    cx.fillRect(0, 0, W, H);

    const im = bgIm;
    if (!im || !im.naturalWidth) {
      const g = cx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, p.creamTop);
      g.addColorStop(0.45, '#a8b86a');
      g.addColorStop(0.78, '#7a9a48');
      g.addColorStop(1, p.creamBot);
      cx.fillStyle = g;
      cx.fillRect(0, 0, W, H);
      return;
    }

    const srcW = Math.min(SAFE_STRIP_W, im.naturalWidth | 0);
    const srcH = im.naturalHeight | 0;
    cx.imageSmoothingEnabled = true;
    cx.imageSmoothingQuality = 'high';

    // Same vertical span as the contained Franz frame → horizons match.
    const dy = fit.y;
    const dh = fit.h;

    if (fit.x > 0) {
      cx.drawImage(im, 0, 0, srcW, srcH, 0, dy, fit.x, dh);
    }
    const rx = fit.x + fit.w;
    const rw = W - rx;
    if (rw > 0) {
      cx.save();
      cx.translate(rx + rw, dy);
      cx.scale(-1, 1);
      cx.drawImage(im, 0, 0, srcW, srcH, 0, 0, rw, dh);
      cx.restore();
    }

    if (fit.y > 1) {
      cx.fillStyle = p.creamTop;
      cx.fillRect(0, 0, W, fit.y + 1);
    }
    if (fit.y + fit.h < H - 1) {
      cx.fillStyle = p.creamBot;
      cx.fillRect(0, fit.y + fit.h - 1, W, H - (fit.y + fit.h) + 1);
    }
  }

  /** Soft 40px feather around the contained frame into the clean plate. */
  function featherFrameEdge(cx, W, H, fit) {
    const f = EDGE_FEATHER;
    // Left
    if (fit.x > 0) {
      const g = cx.createLinearGradient(fit.x - f, 0, fit.x + 1, 0);
      g.addColorStop(0, 'rgba(254,234,200,0)');
      g.addColorStop(0.55, 'rgba(254,234,200,0.14)');
      g.addColorStop(1, 'rgba(254,234,200,0)');
      cx.fillStyle = g;
      cx.fillRect(Math.max(0, fit.x - f), fit.y - 2, f + 2, fit.h + 4);
    }
    // Right
    if (fit.x + fit.w < W) {
      const g = cx.createLinearGradient(fit.x + fit.w - 1, 0, fit.x + fit.w + f, 0);
      g.addColorStop(0, 'rgba(254,234,200,0)');
      g.addColorStop(0.45, 'rgba(254,234,200,0.14)');
      g.addColorStop(1, 'rgba(254,234,200,0)');
      cx.fillStyle = g;
      cx.fillRect(fit.x + fit.w - 1, fit.y - 2, f + 2, fit.h + 4);
    }
    // Top
    if (fit.y > 0) {
      const g = cx.createLinearGradient(0, fit.y - f, 0, fit.y + 1);
      g.addColorStop(0, 'rgba(254,234,200,0)');
      g.addColorStop(0.55, 'rgba(254,234,200,0.12)');
      g.addColorStop(1, 'rgba(254,234,200,0)');
      cx.fillStyle = g;
      cx.fillRect(0, Math.max(0, fit.y - f), W, f + 2);
    }
    // Bottom
    if (fit.y + fit.h < H) {
      const g = cx.createLinearGradient(0, fit.y + fit.h - 1, 0, fit.y + fit.h + f);
      g.addColorStop(0, 'rgba(254,236,202,0)');
      g.addColorStop(0.45, 'rgba(254,236,202,0.12)');
      g.addColorStop(1, 'rgba(254,236,202,0)');
      cx.fillStyle = g;
      cx.fillRect(0, fit.y + fit.h - 1, W, f + 2);
    }
  }

  function drawFrame(cx, im, rect) {
    if (!im || !rect) return;
    cx.drawImage(im, rect.x, rect.y, rect.w, rect.h);
  }

  function sparkles(cx, rect, t, burst) {
    const n = burst ? 28 : 14;
    const cx0 = rect.x + rect.w * 0.42;
    const cy0 = rect.y + rect.h * 0.52;
    cx.save();
    for (let i = 0; i < n; i++) {
      const a = t * 2.4 + i * 0.9;
      const r = rect.w * (0.08 + (i % 7) * 0.04) * (burst ? (0.6 + openT) : 1);
      const px = cx0 + Math.cos(a + i) * r;
      const py = cy0 + Math.sin(a * 1.3 + i * 0.6) * r * 0.7 - (burst ? openT * 40 : 0);
      const s = 2 + (i % 4);
      cx.globalAlpha = 0.35 + (i % 3) * 0.2;
      cx.fillStyle = (i % 2) ? '#ffe08a' : '#fff6d0';
      cx.beginPath();
      cx.moveTo(px, py - s);
      cx.lineTo(px + s * 0.35, py);
      cx.lineTo(px, py + s);
      cx.lineTo(px - s * 0.35, py);
      cx.closePath();
      cx.fill();
    }
    cx.restore();
  }

  function plaqueRect(fit) {
    return {
      x: fit.x + fit.w * PLAQUE_X0,
      y: fit.y + fit.h * PLAQUE_TOP,
      w: fit.w * (PLAQUE_X1 - PLAQUE_X0),
      h: fit.h * (PLAQUE_BOT - PLAQUE_TOP)
    };
  }

  function draw(cx, W, H, dt) {
    sinceOpen += dt || 0;
    if (phase === 2 && openT < 1) {
      openT = Math.min(1, openT + (dt || 0) / 0.85);
      if (openT >= 1) {
        phase = 3;
        sinceOpen = 0;
      }
    }

    const landscape = W > H * 1.05;
    const tablet = Math.min(W, H) >= 700 || (landscape && W >= 900);
    const usePad = tablet || landscape;

    const im1 = imgs[1], im2 = imgs[2], im3 = imgs[3];
    const show = phase === 1 ? im1 : (phase === 2 ? (openT < 0.55 ? im1 : im2) : im3);
    const iw = (show && show.naturalWidth) || 1080;
    const ih = (show && show.naturalHeight) || 1920;

    // Always contain the full Franz frame (plaques stay intact; phone layout = 228)
    fitted = containRect(W, H, iw, ih);
    if (!edgePal && im1) edgePal = sampleEdgePalette(im1);

    if (usePad) {
      drawHavenFreeSidePads(cx, W, H, fitted);
    } else {
      drawPhoneCreamPads(cx, W, H, fitted);
    }

    if (phase === 2 && openT < 0.55 && im1) {
      drawFrame(cx, im1, fitted);
      if (im2) {
        const lift = openT / 0.55;
        cx.save();
        cx.globalAlpha = 0.35 + lift * 0.65;
        const ly = fitted.y - lift * fitted.h * 0.06;
        drawFrame(cx, im2, { x: fitted.x, y: ly, w: fitted.w, h: fitted.h });
        cx.restore();
      }
      sparkles(cx, fitted, sinceOpen, 1);
    } else if (show) {
      drawFrame(cx, show, fitted);
      if (phase === 2) sparkles(cx, fitted, sinceOpen, 1);
      else if (phase === 3) sparkles(cx, fitted, sinceOpen, 0);
    } else {
      cx.fillStyle = '#f4a0c0';
      cx.fillRect(fitted.x + fitted.w * 0.28, fitted.y + fitted.h * 0.38, fitted.w * 0.44, fitted.h * 0.22);
    }

    if (usePad) featherFrameEdge(cx, W, H, fitted);

    const pr = plaqueRect(fitted);
    plankHit = {
      x: pr.x - 4,
      y: pr.y - 6,
      w: pr.w + 8,
      h: pr.h + 12
    };
    const pw = fitted.w * 0.55, ph = fitted.h * 0.30;
    presentHit = {
      x: fitted.x + fitted.w * 0.12,
      y: fitted.y + fitted.h * 0.38,
      w: pw,
      h: ph
    };
  }

  function elapsed() {
    return performance.now() / 1000 - startedAt;
  }

  function canSkip() {
    return elapsed() >= 1;
  }

  function advanceFromTap() {
    if (phase === 1) {
      phase = 2;
      openT = 0;
      sinceOpen = 0;
      softChime();
      return 'open';
    }
    if (phase === 2) {
      openT = 1;
      phase = 3;
      sinceOpen = 0;
      return 'reveal';
    }
    finish();
    return 'done';
  }

  function finish() {
    if (doneCb) {
      const cb = doneCb;
      doneCb = null;
      cb({ replay: !!replay });
    }
  }

  function onPointerDown(x, y) {
    if (!canSkip() && phase === 1) {
      const r = presentHit;
      const p = plankHit;
      const onPresent = r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
      const onPlaque = p && x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h;
      if (onPresent || onPlaque) return advanceFromTap();
      return null;
    }
    return advanceFromTap();
  }

  /** Settings Gift medallion — crop frame1 pink box + bow. */
  function drawGiftIcon(cx, dx, dy, dw, dh) {
    const im = imgs[1];
    if (!im || !im.naturalWidth) return false;
    const iw = im.naturalWidth, ih = im.naturalHeight;
    const sx = iw * 0.12, sy = ih * 0.40, sw = iw * 0.48, sh = ih * 0.28;
    cx.drawImage(im, sx, sy, sw, sh, dx, dy, dw, dh);
    return true;
  }

  return {
    ensure, reset, draw, onPointerDown, finish,
    phase: () => phase,
    canSkip, elapsed,
    frame: (n) => imgs[n] || null,
    drawGiftIcon,
    forcePhase: (p) => {
      phase = Math.max(1, Math.min(3, p | 0));
      openT = phase >= 2 ? 1 : 0;
      sinceOpen = 1.2;
    },
    peek: () => ({
      phase, openT, replay,
      ready: !!(imgs[1] && imgs[2] && imgs[3]),
      bgReady: !!(bgIm && bgIm.naturalWidth)
    })
  };
})();
if (typeof window !== 'undefined') window.HGGiftReveal = HGGiftReveal;
