'use strict';
/**
 * Ted 225/226: Franz present-reveal opening for a brand-new save.
 * Portrait frames (1080×1920). Cover on phone; tablet/landscape centers
 * the portrait over a blurred, enlarged copy. Bottom plaque area is cropped
 * out and replaced with a painted grass strip; plank text only on frames
 * 1 ("Tap to open!") and 3 ("Tap to play!") — frame 2 has no plank text.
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
    // Soft contact shadow kept inside the plank band (never a strip under the canvas)
    cx.fillStyle = 'rgba(30,18,8,0.22)';
    cx.beginPath();
    cx.ellipse(x + w * 0.5, y + h * 0.92, w * 0.38, Math.max(3, h * 0.08), 0, 0, 7);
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
    if (!text) return;
    cx.font = '800 ' + Math.round(Math.min(28, h * 0.48)) + 'px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.lineJoin = 'round';
    cx.strokeStyle = '#2a1608';
    cx.lineWidth = Math.max(3, h * 0.1);
    cx.strokeText(text, x + w / 2, y + h / 2 + 1);
    cx.fillStyle = '#FFF8E7';
    cx.fillText(text, x + w / 2, y + h / 2 + 1);
  }

  /** Opaque painted meadow strip — no frame bleed, no fake wood rail under the plank. */
  function paintGrassBase(cx, x, y, w, h) {
    const g = cx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, '#86d062');
    g.addColorStop(0.4, '#62b048');
    g.addColorStop(1, '#3f8a30');
    cx.fillStyle = g;
    cx.fillRect(x - 2, y - 1, w + 4, h + 4);
    cx.save();
    cx.beginPath();
    cx.rect(x - 2, y - 1, w + 4, h + 4);
    cx.clip();
    // Soft taller grass blades so the strip reads as garden, not a flat bar
    for (let i = 0; i < 22; i++) {
      const fx = x + w * ((i + 0.35) / 22);
      const base = y + h * 0.55 + (i % 3) * 3;
      cx.strokeStyle = (i % 2) ? 'rgba(40,100,30,0.35)' : 'rgba(30,80,24,0.28)';
      cx.lineWidth = 1.6;
      cx.beginPath();
      cx.moveTo(fx, y + h);
      cx.quadraticCurveTo(fx + ((i % 2) ? 3 : -3), base, fx + ((i % 2) ? 1 : -1), y + h * 0.2);
      cx.stroke();
    }
    for (let i = 0; i < 12; i++) {
      const fx = x + w * ((i + 0.5) / 12);
      const fy = y + h * (0.22 + (i % 3) * 0.2);
      cx.fillStyle = ['#ffe08a', '#f69cbd', '#fff8e7', '#9ad0ff'][i % 4];
      cx.beginPath();
      cx.arc(fx, fy, 2.2 + (i % 3) * 0.6, 0, 7);
      cx.fill();
    }
    cx.restore();
  }

  /** Draw a Franz frame cropped above the baked plaque strip. */
  function drawCroppedFrame(cx, im, rect) {
    if (!im) return;
    const iw = im.naturalWidth || 1080;
    const ih = im.naturalHeight || 1920;
    const crop = 0.118; // hide baked plaque / link strip
    const srcH = ih * (1 - crop);
    const destH = rect.h * (1 - crop);
    cx.drawImage(im, 0, 0, iw, srcH, rect.x, rect.y, rect.w, destH);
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
      drawCroppedFrame(cx, im1, fitted);
      // Lid pop: rising crop of frame2
      if (im2) {
        const lift = openT / 0.55;
        cx.save();
        cx.globalAlpha = 0.35 + lift * 0.65;
        const ly = fitted.y - lift * fitted.h * 0.08;
        drawCroppedFrame(cx, im2, { x: fitted.x, y: ly, w: fitted.w, h: fitted.h });
        cx.restore();
      }
      sparkles(cx, fitted, sinceOpen, 1);
    } else if (show) {
      drawCroppedFrame(cx, show, fitted);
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

    // Ted 226: opaque grass base replaces cropped plaque — fill to canvas bottom
    const plaqueH = Math.max(fitted.h * 0.13, 64);
    const plaqueY = Math.min(fitted.y + fitted.h - plaqueH, H - plaqueH);
    paintGrassBase(cx, 0, plaqueY, W, H - plaqueY + 2);
    const plaqueW = Math.min(fitted.w * 0.78, 460);
    const plaqueX = fitted.x + (fitted.w - plaqueW) / 2;
    const plankHh = Math.min(48, plaqueH * 0.48);
    const plankY = Math.min(plaqueY + Math.max(6, plaqueH * 0.12), H - plankHh - 10);
    // Frame 1: Tap to open! · Frame 2: no plank · Frame 3: Tap to play!
    if (phase === 1) {
      paintPlank(cx, plaqueX, plankY, plaqueW, plankHh, 'Tap to open!');
      plankHit = { x: plaqueX - 4, y: plaqueY - 4, w: plaqueW + 8, h: plaqueH + 8 };
    } else if (phase === 3) {
      paintPlank(cx, plaqueX, plankY, plaqueW, plankHh, 'Tap to play!');
      plankHit = { x: plaqueX - 4, y: plaqueY - 4, w: plaqueW + 8, h: plaqueH + 8 };
    } else {
      plankHit = { x: 0, y: plaqueY, w: W, h: H - plaqueY };
    }
    // Seal the last pixels so plank shadow never reads as a mirrored strip
    cx.fillStyle = '#3f8a30';
    cx.fillRect(0, H - 5, W, 6);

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

  /** Crop of Franz frame1's wrapped present for Settings Gift medallion. */
  function drawGiftIcon(cx, dx, dy, dw, dh) {
    const im = imgs[1];
    if (!im || !im.naturalWidth) return false;
    const iw = im.naturalWidth, ih = im.naturalHeight;
    // Present box sits mid-portrait above the plaque
    const sx = iw * 0.20, sy = ih * 0.38, sw = iw * 0.60, sh = ih * 0.30;
    cx.drawImage(im, sx, sy, sw, sh, dx, dy, dw, dh);
    return true;
  }

  return {
    ensure, reset, draw, onPointerDown, finish,
    phase: () => phase,
    canSkip, elapsed,
    frame: (n) => imgs[n] || null,
    drawGiftIcon,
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
