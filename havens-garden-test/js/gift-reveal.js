'use strict';
/**
 * Ted 227: Franz IN-APP present-reveal (1080×1920 webp with plaques baked in).
 * Phone: full-screen cover, bottom-anchored so the plaque stays fully visible
 * (crop sky only). Tablet/landscape: centered portrait over soft Home meadow/
 * sky sides — never a blurred or repeated gift-frame copy.
 * Lid-pop + sparkles between frames 1→2→3; baked plaque is the tap target.
 * Settings Gift medallion crops the new frame1 box.
 */
const HGGiftReveal = (() => {
  const ROOT = 'assets/gift-reveal/';
  const FILES = {
    1: 'frame1-wrapped.webp',
    2: 'frame2-opening.webp',
    3: 'frame3-reveal.webp'
  };
  /** Built-in plaque band in Franz art (fractions of 1920h). */
  const PLAQUE_TOP = 0.845;
  const PLAQUE_BOT = 0.955;
  const PLAQUE_X0 = 0.08;
  const PLAQUE_X1 = 0.92;
  const imgs = { 1: null, 2: null, 3: null };
  let meadowIm = null;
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

  function loadOne(src) {
    return new Promise((resolve) => {
      const im = new Image();
      im.decoding = 'async';
      im.onload = () => resolve(im);
      im.onerror = () => resolve(null);
      const ver = (typeof ASSET_VER !== 'undefined' && ASSET_VER) ? ASSET_VER
        : ((typeof VER !== 'undefined' && VER) ? VER : 'gift-227');
      im.src = ROOT + src + '?v=' + encodeURIComponent(ver);
    });
  }

  function loadMeadow() {
    return new Promise((resolve) => {
      try {
        if (window.Assets && typeof Assets.meadow === 'function') {
          const m = Assets.meadow('day');
          if (m) { resolve(m); return; }
        }
      } catch (e) {}
      try {
        const plate = window.Assets && Assets.get && Assets.get('plateMeadow');
        if (plate) { resolve(plate); return; }
      } catch (e2) {}
      const im = new Image();
      im.decoding = 'async';
      im.onload = () => resolve(im);
      im.onerror = () => resolve(null);
      im.src = 'assets/meadow/meadow-day.webp';
    });
  }

  function ensure() {
    if (loadP) return loadP;
    loadP = Promise.all([
      loadOne(FILES[1]), loadOne(FILES[2]), loadOne(FILES[3]), loadMeadow()
    ]).then(([a, b, c, m]) => {
      imgs[1] = a; imgs[2] = b; imgs[3] = c;
      meadowIm = m;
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

  /** Cover, bottom-anchored — plaque stays on-screen; crop sky only. */
  function coverBottom(W, H, iw, ih) {
    const s = Math.max(W / iw, H / ih);
    const w = iw * s, h = ih * s;
    return { x: (W - w) / 2, y: H - h, w, h };
  }

  function containRect(W, H, iw, ih) {
    const s = Math.min(W / iw, H / ih);
    const w = iw * s, h = ih * s;
    return { x: (W - w) / 2, y: (H - h) / 2, w, h };
  }

  function drawBackdrop(cx, W, H) {
    const im = meadowIm;
    if (im && im.naturalWidth) {
      const s = Math.max(W / im.naturalWidth, H / im.naturalHeight);
      const w = im.naturalWidth * s, h = im.naturalHeight * s;
      const x = (W - w) / 2, y = (H - h) / 2;
      cx.drawImage(im, x, y, w, h);
      return;
    }
    const g = cx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#cfe9ff');
    g.addColorStop(0.42, '#b7e08a');
    g.addColorStop(1, '#6db84e');
    cx.fillStyle = g;
    cx.fillRect(0, 0, W, H);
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

    if (usePad) {
      drawBackdrop(cx, W, H);
      fitted = containRect(W, H, iw, ih);
    } else {
      // Phone: cover fills canvas; bottom-anchor keeps baked plaque on-screen
      fitted = coverBottom(W, H, iw, ih);
      // Soft sky wash behind any rare letterbox (usually none with cover)
      const g = cx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#d8ecff');
      g.addColorStop(1, '#f4f0c8');
      cx.fillStyle = g;
      cx.fillRect(0, 0, W, H);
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

  /** Settings Gift medallion — crop new frame1 pink box + bow. */
  function drawGiftIcon(cx, dx, dy, dw, dh) {
    const im = imgs[1];
    if (!im || !im.naturalWidth) return false;
    const iw = im.naturalWidth, ih = im.naturalHeight;
    // Box body + bow on the new in-app frame1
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
    peek: () => ({ phase, openT, replay, ready: !!(imgs[1] && imgs[2] && imgs[3]) })
  };
})();
if (typeof window !== 'undefined') window.HGGiftReveal = HGGiftReveal;
