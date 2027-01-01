'use strict';
/**
 * Ted 225: Franz present-reveal opening for a brand-new save.
 * Portrait frames (1080×1920). Cover on phone; tablet/landscape centers
 * the portrait over a blurred, enlarged copy. Baked link plaque is covered
 * by a painted plank ("Tap to open!" / "Tap to play!") until Franz ships
 * in-app frames without link text.
 */
const HGGiftReveal = (() => {
  const ROOT = 'assets/gift-reveal/';
  const FILES = {
    1: 'frame1-wrapped.jpg',
    2: 'frame2-opening.jpg',
    3: 'frame3-reveal.jpg'
  };
  const imgs = { 1: null, 2: null, 3: null };
  let loadP = null;
  let phase = 1;          // 1 wrapped, 2 opening, 3 reveal
  let openT = 0;          // 0..1 while animating 1→2
  let sinceOpen = 0;      // seconds in current phase
  let startedAt = 0;
  let replay = 0;
  let doneCb = null;
  let presentHit = null;
  let plankHit = null;
  let fitted = null;      // { x,y,w,h } of the portrait plane

  function loadOne(src) {
    return new Promise((resolve) => {
      const im = new Image();
      im.decoding = 'async';
      im.onload = () => resolve(im);
      im.onerror = () => resolve(null);
      const ver = (typeof ASSET_VER !== 'undefined' && ASSET_VER) ? ASSET_VER : 'gift-225';
      im.src = ROOT + src + '?v=' + ver;
    });
  }

  function ensure() {
    if (loadP) return loadP;
    loadP = Promise.all([
      loadOne(FILES[1]), loadOne(FILES[2]), loadOne(FILES[3])
    ]).then(([a, b, c]) => {
      imgs[1] = a; imgs[2] = b; imgs[3] = c;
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

  /** Cover-fit portrait into the canvas; returns dest rect. */
  function coverRect(W, H, iw, ih) {
    const s = Math.max(W / iw, H / ih);
    const w = iw * s, h = ih * s;
    return { x: (W - w) / 2, y: (H - h) / 2, w, h };
  }

  /** Contain portrait centered (tablet / landscape). */
  function containRect(W, H, iw, ih) {
    const s = Math.min(W / iw, H / ih);
    const w = iw * s, h = ih * s;
    return { x: (W - w) / 2, y: (H - h) / 2, w, h };
  }

  function drawBlurredBg(cx, im, W, H) {
    if (!im) {
      cx.fillStyle = '#7ecf6a';
      cx.fillRect(0, 0, W, H);
      return;
    }
    const s = Math.max(W / im.naturalWidth, H / im.naturalHeight) * 1.18;
    const w = im.naturalWidth * s, h = im.naturalHeight * s;
    const x = (W - w) / 2, y = (H - h) / 2;
    cx.save();
    if (cx.filter != null) cx.filter = 'blur(18px) saturate(1.05) brightness(0.92)';
    cx.drawImage(im, x, y, w, h);
    if (cx.filter != null) cx.filter = 'none';
    cx.fillStyle = 'rgba(40, 60, 30, 0.18)';
    cx.fillRect(0, 0, W, H);
    cx.restore();
  }

  function paintPlank(cx, x, y, w, h, text) {
    const notch = Math.max(6, w * 0.04);
    const bow = Math.max(3, h * 0.12);
    const path = () => {
      cx.beginPath();
      cx.moveTo(x + notch, y + 2);
      cx.quadraticCurveTo(x + w * 0.5, y - bow * 0.4, x + w - notch, y + 2);
      cx.quadraticCurveTo(x + w + bow * 0.3, y + h * 0.5, x + w - notch, y + h - 2);
      cx.quadraticCurveTo(x + w * 0.5, y + h + bow * 0.45, x + notch, y + h - 2);
      cx.quadraticCurveTo(x - bow * 0.3, y + h * 0.5, x + notch, y + 2);
      cx.closePath();
    };
    cx.fillStyle = 'rgba(30,18,8,0.28)';
    cx.beginPath();
    cx.ellipse(x + w * 0.5, y + h - 1, w * 0.42, Math.max(4, h * 0.12), 0, 0, 7);
    cx.fill();
    const g = cx.createLinearGradient(x, y, x + w * 0.15, y + h);
    g.addColorStop(0, '#e0b878');
    g.addColorStop(0.45, '#b88848');
    g.addColorStop(1, '#6e4218');
    cx.fillStyle = g;
    path(); cx.fill();
    cx.save(); path(); cx.clip();
    cx.strokeStyle = 'rgba(40,18,6,0.28)'; cx.lineWidth = 1.4;
    for (let i = 0; i < 4; i++) {
      const gy = y + 8 + i * ((h - 12) / 3.2);
      cx.beginPath();
      cx.moveTo(x + 8, gy);
      cx.quadraticCurveTo(x + w * 0.5, gy + (i % 2 ? 2 : -2), x + w - 8, gy);
      cx.stroke();
    }
    cx.fillStyle = 'rgba(255,230,180,0.22)';
    cx.fillRect(x + 6, y + 3, w - 12, Math.max(4, h * 0.22));
    cx.restore();
    cx.strokeStyle = '#2a1608'; cx.lineWidth = 2.6; path(); cx.stroke();
    cx.font = '800 ' + Math.round(Math.min(28, h * 0.48)) + 'px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.lineJoin = 'round';
    cx.strokeStyle = '#2a1608';
    cx.lineWidth = Math.max(3, h * 0.1);
    cx.strokeText(text, x + w / 2, y + h / 2 + 1);
    cx.fillStyle = '#FFF8E7';
    cx.fillText(text, x + w / 2, y + h / 2 + 1);
  }

  function sparkles(cx, rect, t, burst) {
    const n = burst ? 28 : 14;
    const cx0 = rect.x + rect.w * 0.5;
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
    const useBlurPad = tablet || landscape;
    const im1 = imgs[1], im2 = imgs[2], im3 = imgs[3];
    const show = phase === 1 ? im1 : (phase === 2 ? (openT < 0.55 ? im1 : im2) : im3);
    const iw = (show && show.naturalWidth) || 1080;
    const ih = (show && show.naturalHeight) || 1920;

    if (useBlurPad) {
      drawBlurredBg(cx, show || im1, W, H);
      fitted = containRect(W, H, iw, ih);
    } else {
      fitted = coverRect(W, H, iw, ih);
      cx.fillStyle = '#1a2a18';
      cx.fillRect(0, 0, W, H);
    }

    if (phase === 2 && openT < 0.55 && im1) {
      cx.drawImage(im1, fitted.x, fitted.y, fitted.w, fitted.h);
      // Lid pop: rising crop of frame2
      if (im2) {
        const lift = openT / 0.55;
        cx.save();
        cx.globalAlpha = 0.35 + lift * 0.65;
        const ly = fitted.y - lift * fitted.h * 0.08;
        cx.drawImage(im2, fitted.x, ly, fitted.w, fitted.h);
        cx.restore();
      }
      sparkles(cx, fitted, sinceOpen, 1);
    } else if (show) {
      cx.drawImage(show, fitted.x, fitted.y, fitted.w, fitted.h);
      if (phase === 2) sparkles(cx, fitted, sinceOpen, 1);
      else if (phase === 3) sparkles(cx, fitted, sinceOpen, 0);
    } else {
      // Soft painted placeholder while frames load
      const g = cx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#9fd6ff'); g.addColorStop(0.55, '#8fd06a'); g.addColorStop(1, '#5aaa48');
      cx.fillStyle = g; cx.fillRect(0, 0, W, H);
      cx.fillStyle = '#f4a0c0';
      cx.fillRect(W * 0.28, H * 0.38, W * 0.44, H * 0.22);
    }

    // Cover Franz's baked "Tap the link…" plaque with meadow wash + painted plank
    const plaqueH = fitted.h * 0.14;
    const plaqueY = fitted.y + fitted.h - plaqueH;
    const plaqueW = Math.min(fitted.w * 0.78, 460);
    const plaqueX = fitted.x + (fitted.w - plaqueW) / 2;
    // Opaque garden wash — hide the white ribbon plaque completely
    const wash = cx.createLinearGradient(0, plaqueY - 8, 0, fitted.y + fitted.h);
    wash.addColorStop(0, 'rgba(140, 190, 90, 0)');
    wash.addColorStop(0.18, 'rgba(120, 175, 75, 0.95)');
    wash.addColorStop(1, 'rgba(90, 150, 55, 1)');
    cx.fillStyle = wash;
    cx.fillRect(fitted.x - 2, plaqueY - 10, fitted.w + 4, fitted.y + fitted.h - plaqueY + 14);
    // Tiny painted flowers along the wash so it reads as garden, not a flat bar
    for (let i = 0; i < 9; i++) {
      const fx = fitted.x + fitted.w * (0.08 + i * 0.1);
      const fy = plaqueY + plaqueH * 0.12 + (i % 3) * 3;
      cx.fillStyle = ['#ffe08a', '#f69cbd', '#fff8e7'][i % 3];
      cx.beginPath(); cx.arc(fx, fy, 3 + (i % 2), 0, 7); cx.fill();
    }
    const label = phase === 1 ? 'Tap to open!' : 'Tap to play!';
    paintPlank(cx, plaqueX, plaqueY + plaqueH * 0.28, plaqueW, plaqueH * 0.55, label);
    plankHit = { x: plaqueX - 4, y: plaqueY - 4, w: plaqueW + 8, h: plaqueH + 8 };

    // Present hit — middle of the portrait (gift box)
    const pw = fitted.w * 0.55, ph = fitted.h * 0.34;
    presentHit = {
      x: fitted.x + (fitted.w - pw) / 2,
      y: fitted.y + fitted.h * 0.38,
      w: pw,
      h: ph
    };

    // After 1s, any tap may skip/advance (hint via plank only — no text instructions)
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
      // Finish the pop quickly, then reveal
      openT = 1;
      phase = 3;
      sinceOpen = 0;
      return 'reveal';
    }
    // phase 3 → done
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
      // Only the present itself may open early; wait 1s for skip-anywhere
      const r = presentHit;
      if (r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
        return advanceFromTap();
      }
      return null;
    }
    return advanceFromTap();
  }

  return {
    ensure, reset, draw, onPointerDown, finish,
    phase: () => phase,
    canSkip, elapsed,
    /** Test helper — jump to a phase without finishing. */
    forcePhase: (p) => {
      phase = Math.max(1, Math.min(3, p | 0));
      openT = phase >= 2 ? 1 : 0;
      sinceOpen = 1.2;
    },
    peek: () => ({ phase, openT, replay, ready: !!(imgs[1] && imgs[2] && imgs[3]) })
  };
})();
if (typeof window !== 'undefined') window.HGGiftReveal = HGGiftReveal;
