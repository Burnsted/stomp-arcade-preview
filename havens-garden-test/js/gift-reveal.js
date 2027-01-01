'use strict';
/**
 * Ted 228: Franz IN-APP gift reveal (1080×1920 webp, plaques baked in).
 * Phone: fit the WHOLE frame (contain) — no side crop of pigtails / butterflies /
 * plaque ribbons. Letterbox pads extend only the plain cream sky (top) and cream
 * bottom from the art itself — no planks, no blur stretch.
 * Tablet / landscape: centered portrait; side pads continue cream sky (top) +
 * soft painted meadow greens sampled from Franz’s own edges, soft-blended.
 * Never a blurred gift copy or repeated band. Lid-pop + sparkles kept.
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
  /** Cached soft edge colors sampled from Franz frame1 (cream + meadow). */
  let edgePal = null;

  function loadOne(src) {
    return new Promise((resolve) => {
      const im = new Image();
      im.decoding = 'async';
      im.onload = () => resolve(im);
      im.onerror = () => resolve(null);
      const ver = (typeof ASSET_VER !== 'undefined' && ASSET_VER) ? ASSET_VER
        : ((typeof VER !== 'undefined' && VER) ? VER : 'gift-228');
      im.src = ROOT + src + '?v=' + encodeURIComponent(ver);
    });
  }

  function sampleEdgePalette(im) {
    try {
      if (!im || !im.naturalWidth) return null;
      const iw = im.naturalWidth, ih = im.naturalHeight;
      const c = document.createElement('canvas');
      c.width = iw; c.height = ih;
      const x = c.getContext('2d', { willReadFrequently: true });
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
        return [
          Math.round(r / n),
          Math.round(g / n),
          Math.round(b / n)
        ];
      };
      const rgb = (a) => 'rgb(' + a[0] + ',' + a[1] + ',' + a[2] + ')';
      const creamTop = avg(iw * 0.2, 4, iw * 0.6, 28);
      const creamBot = avg(iw * 0.2, ih - 32, iw * 0.6, 28);
      // Soft Franz meadow from lower side edges (avoid pink gift / plaque)
      const meadowL = avg(4, ih * 0.55, 36, ih * 0.18);
      const meadowR = avg(iw - 40, ih * 0.55, 36, ih * 0.18);
      const meadow = [
        Math.round((meadowL[0] + meadowR[0]) / 2),
        Math.round((meadowL[1] + meadowR[1]) / 2),
        Math.round((meadowL[2] + meadowR[2]) / 2)
      ];
      const meadowDeep = avg(8, ih * 0.72, 48, ih * 0.08);
      // Vertical color story along Franz’s left edge (for side-wing wash)
      const fracs = [0.04, 0.18, 0.36, 0.52, 0.68, 0.82, 0.93];
      const edgeStops = fracs.map((f) => ({
        t: f,
        c: rgb(avg(2, ih * f - 6, 28, 14))
      }));
      return {
        creamTop: rgb(creamTop),
        creamBot: rgb(creamBot),
        meadow: rgb(meadow),
        meadowDeep: rgb(meadowDeep),
        edgeStops,
        creamTopA: creamTop,
        creamBotA: creamBot
      };
    } catch (e) {
      return null;
    }
  }

  function ensure() {
    if (loadP) return loadP;
    loadP = Promise.all([
      loadOne(FILES[1]), loadOne(FILES[2]), loadOne(FILES[3])
    ]).then(([a, b, c]) => {
      imgs[1] = a; imgs[2] = b; imgs[3] = c;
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
      creamBot: 'rgb(254,236,202)',
      meadow: 'rgb(140,155,90)',
      meadowDeep: 'rgb(110,135,70)'
    };
  }

  /**
   * Pads match Franz: cream sky / cream footer letterbox, and side wings that
   * continue the portrait’s own edge colors (thin edge strip, soft-feathered —
   * not a blurred full-frame copy, not Home meadow, no repeated bands).
   */
  function drawFranzPads(cx, W, H, fit, im) {
    const p = pal();
    // Full canvas cream first (phone top/bottom letterbox + outer wings)
    cx.fillStyle = p.creamTop;
    cx.fillRect(0, 0, W, H);

    // Side wings + under-portrait band: Franz edge-matched vertical wash
    // (sampled colors only — no stretched/blurred copy of the gift art)
    const wingGrad = (x0, x1) => {
      const g = cx.createLinearGradient(0, fit.y, 0, fit.y + fit.h);
      if (p.edgeStops && p.edgeStops.length) {
        p.edgeStops.forEach((s) => g.addColorStop(Math.max(0, Math.min(1, s.t)), s.c));
      } else {
        g.addColorStop(0, p.creamTop);
        g.addColorStop(0.45, p.meadow);
        g.addColorStop(0.78, p.meadowDeep);
        g.addColorStop(1, p.creamBot);
      }
      cx.fillStyle = g;
      cx.fillRect(x0, fit.y, Math.max(1, x1 - x0), fit.h);
    };
    if (fit.x > 1) wingGrad(0, fit.x + 1);
    if (fit.x + fit.w < W - 1) wingGrad(fit.x + fit.w - 1, W);
    // Top / bottom letterbox stay cream (already filled)
    if (fit.y > 1) {
      cx.fillStyle = p.creamTop;
      cx.fillRect(0, 0, W, fit.y + 1);
    }
    if (fit.y + fit.h < H - 1) {
      cx.fillStyle = p.creamBot;
      cx.fillRect(0, fit.y + fit.h - 1, W, H - (fit.y + fit.h) + 1);
    }

    // Soft seam into the portrait — widen feather so sides never hard-cut
    const feather = Math.min(56, Math.max(22, fit.w * 0.07));
    if (fit.x > 1) {
      const lg = cx.createLinearGradient(fit.x - feather, 0, fit.x + 3, 0);
      lg.addColorStop(0, 'rgba(254,234,200,0)');
      lg.addColorStop(0.5, 'rgba(254,234,200,0.16)');
      lg.addColorStop(1, 'rgba(254,234,200,0)');
      cx.fillStyle = lg;
      cx.fillRect(fit.x - feather, Math.max(0, fit.y - 2), feather + 5, fit.h + 4);
    }
    if (fit.x + fit.w < W - 1) {
      const rg = cx.createLinearGradient(fit.x + fit.w - 3, 0, fit.x + fit.w + feather, 0);
      rg.addColorStop(0, 'rgba(254,234,200,0)');
      rg.addColorStop(0.5, 'rgba(254,234,200,0.16)');
      rg.addColorStop(1, 'rgba(254,234,200,0)');
      cx.fillStyle = rg;
      cx.fillRect(fit.x + fit.w - 3, Math.max(0, fit.y - 2), feather + 5, fit.h + 4);
    }

    const vFeather = Math.min(28, Math.max(10, fit.h * 0.025));
    if (fit.y > 1) {
      const tg = cx.createLinearGradient(0, fit.y - vFeather, 0, fit.y + 4);
      tg.addColorStop(0, 'rgba(254,234,200,0)');
      tg.addColorStop(1, 'rgba(254,234,200,0.2)');
      cx.fillStyle = tg;
      cx.fillRect(0, fit.y - vFeather, W, vFeather + 4);
    }
    if (fit.y + fit.h < H - 1) {
      const bg = cx.createLinearGradient(0, fit.y + fit.h - 4, 0, fit.y + fit.h + vFeather);
      bg.addColorStop(0, 'rgba(254,236,202,0.2)');
      bg.addColorStop(1, 'rgba(254,236,202,0)');
      cx.fillStyle = bg;
      cx.fillRect(0, fit.y + fit.h - 4, W, vFeather + 4);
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

    const im1 = imgs[1], im2 = imgs[2], im3 = imgs[3];
    const show = phase === 1 ? im1 : (phase === 2 ? (openT < 0.55 ? im1 : im2) : im3);
    const iw = (show && show.naturalWidth) || 1080;
    const ih = (show && show.naturalHeight) || 1920;

    // Always contain the full Franz frame — never side-crop ribbons / pigtails / butterflies
    fitted = containRect(W, H, iw, ih);
    if (!edgePal && im1) edgePal = sampleEdgePalette(im1);
    drawFranzPads(cx, W, H, fitted, show || im1);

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
