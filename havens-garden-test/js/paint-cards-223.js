'use strict';
/**
 * Ted 223: painted finish / help / again cards — scroll frames + irregular object buttons.
 * Shared by runner, levels-e, and game.js (no flat cream rectangles / wood-box buttons).
 */
const HGPaintCards = (() => {
  const FONT = 'px Fredoka, system-ui, sans-serif';
  const INK = '#2a1608';
  const LINE = '#4a2a10';

  let scrollAsked = 0;
  function scrollArt() {
    try {
      const im = window.Assets && Assets.get && Assets.get('fzMarketScrollCard');
      if (im && im.width) return im;
      if (!scrollAsked && window.Assets && Assets.loadKeys) { scrollAsked = 1; Assets.loadKeys(['fzMarketScrollCard']); } // the painted scroll in every game, not only after the Market
      return null;
    } catch (e) { return null; }
  }

  /** Soft confetti petals around a card. */
  function drawPetals(cx, x, y, w, h, t) {
    const cols = ['#f69cbd', '#83c363', '#5aa8ef', '#ffd63c', '#b59bdf', '#ff8a5c'];
    const n = 18;
    cx.save();
    for (let i = 0; i < n; i++) {
      const u = ((i * 73 + 19) % 97) / 97;
      const edge = i % 2 === 0;
      const px = edge
        ? (u < 0.5 ? x - 6 + u * 20 : x + w - 14 + (u - 0.5) * 28)
        : x + 10 + ((i * 41) % 89) / 89 * (w - 20);
      const py = edge
        ? y + 8 + ((i * 29) % 83) / 83 * (h - 16)
        : (u < 0.5 ? y - 4 + u * 18 : y + h - 12 + (u - 0.5) * 24);
      const a = (t || 0) * 1.2 + i * 0.7;
      const s = 5 + (i % 4);
      cx.save();
      cx.translate(px, py + Math.sin(a) * 2);
      cx.rotate(a * 0.4 + i);
      cx.globalAlpha = 0.55 + (i % 3) * 0.1;
      cx.fillStyle = cols[i % cols.length];
      cx.beginPath();
      cx.ellipse(0, 0, s, s * 0.55, 0, 0, 7);
      cx.fill();
      cx.restore();
    }
    cx.restore();
  }

  /** Painted parchment scroll (Franz Market asset when ready; procedural rollers otherwise).
   *  opts.procedural — force procedural rollers. opts.contain — keep the art's own shape inside the box.
   *  Franz fills the whole card; its curled ends are never stretched. */
  function drawScroll(cx, x, y, w, h, opts) {
    const im = (opts && opts.procedural) ? null : scrollArt();
    if (im && opts && opts.contain) { // How to Play is laid out for the narrow scroll: leave it as it is
      const s = Math.min(w / im.width, h / im.height), fw = im.width * s, fh = im.height * s, fx = x + (w - fw) / 2, fy = y + (h - fh) / 2;
      cx.drawImage(im, fx, fy, fw, fh);
      drawPetals(cx, fx, fy, fw, fh, performance.now() / 1000);
      return { roll: fh * 0.1, contentTop: fy + fh * 0.12, contentBot: fy + fh * 0.88, frame: { x: fx, y: fy, w: fw, h: fh } };
    }
    if (im) {
      // The scroll always fills its card (as in 0.1.234), so words and buttons stay on the paper.
      // The curled ends keep their shape; only the plain middle of the paper grows.
      const k = im.width / 680, rollA = 150 * k, leftA = 120 * k, rightA = 140 * k;
      const rollH = Math.min(h * 0.14, rollA * w / im.width), sc = rollH / rollA;
      const sx = [0, leftA, im.width - rightA, im.width], sy = [0, rollA, im.height - rollA, im.height];
      const R = Math.round, dx = [R(x), R(x + leftA * sc), R(x + w - rightA * sc), R(x + w)], dy = [R(y), R(y + rollH), R(y + h - rollH), R(y + h)];
      for (const j of [1, 0, 2]) for (let i = 0; i < 3; i++) {
        cx.drawImage(im, sx[i], sy[j], sx[i + 1] - sx[i], sy[j + 1] - sy[j], dx[i], dy[j], dx[i + 1] - dx[i], dy[j + 1] - dy[j]);
      }
      drawPetals(cx, x, y, w, h, performance.now() / 1000);
      return { roll: h * 0.1, contentTop: y + h * 0.12, contentBot: y + h * 0.88, frame: { x, y, w, h } };
    }
    // Procedural scroll: curled rollers + warm parchment (not a cream rectangle)
    // Body tucks under roller midlines (no meadow gap, no square panel above the bar)
    const roll = Math.max(14, Math.min(28, h * 0.08));
    const bodyX = x + 10, bodyW = w - 20, bodyY = y + roll * 0.48, bodyH = h - roll * 1.0;
    // Shadow
    cx.fillStyle = 'rgba(40, 22, 8, 0.22)';
    cx.beginPath();
    cx.ellipse(x + w * 0.5, y + h - 4, w * 0.42, 8, 0, 0, 7);
    cx.fill();
    // Parchment body with soft bowed sides — fill only; rollers cover the top/bottom edge
    const parch = cx.createLinearGradient(bodyX, bodyY, bodyX + bodyW * 0.15, bodyY + bodyH);
    parch.addColorStop(0, '#f3e0b8');
    parch.addColorStop(0.5, '#e8c990');
    parch.addColorStop(1, '#d4b078');
    cx.fillStyle = parch;
    cx.beginPath();
    cx.moveTo(bodyX + 8, bodyY);
    cx.quadraticCurveTo(bodyX + bodyW * 0.5, bodyY - 2, bodyX + bodyW - 8, bodyY);
    cx.quadraticCurveTo(bodyX + bodyW + 6, bodyY + bodyH * 0.5, bodyX + bodyW - 8, bodyY + bodyH);
    cx.quadraticCurveTo(bodyX + bodyW * 0.5, bodyY + bodyH + 5, bodyX + 8, bodyY + bodyH);
    cx.quadraticCurveTo(bodyX - 6, bodyY + bodyH * 0.5, bodyX + 8, bodyY);
    cx.closePath();
    cx.fill();
    // Side strokes only — a full stroke draws a hard seam under the top roller
    cx.strokeStyle = LINE; cx.lineWidth = 2.2;
    cx.beginPath();
    cx.moveTo(bodyX + 6, bodyY + roll * 0.35);
    cx.quadraticCurveTo(bodyX - 6, bodyY + bodyH * 0.5, bodyX + 8, bodyY + bodyH);
    cx.stroke();
    cx.beginPath();
    cx.moveTo(bodyX + bodyW - 6, bodyY + roll * 0.35);
    cx.quadraticCurveTo(bodyX + bodyW + 6, bodyY + bodyH * 0.5, bodyX + bodyW - 8, bodyY + bodyH);
    cx.stroke();
    // Fiber streaks
    cx.save();
    cx.beginPath();
    cx.moveTo(bodyX + 8, bodyY);
    cx.quadraticCurveTo(bodyX + bodyW * 0.5, bodyY - 4, bodyX + bodyW - 8, bodyY);
    cx.quadraticCurveTo(bodyX + bodyW + 6, bodyY + bodyH * 0.5, bodyX + bodyW - 8, bodyY + bodyH);
    cx.quadraticCurveTo(bodyX + bodyW * 0.5, bodyY + bodyH + 5, bodyX + 8, bodyY + bodyH);
    cx.quadraticCurveTo(bodyX - 6, bodyY + bodyH * 0.5, bodyX + 8, bodyY);
    cx.clip();
    cx.strokeStyle = 'rgba(140,100,50,0.16)'; cx.lineWidth = 1;
    for (let i = 0; i < 7; i++) {
      const gy = bodyY + 10 + i * ((bodyH - 16) / 6);
      cx.beginPath(); cx.moveTo(bodyX + 6, gy); cx.lineTo(bodyX + bodyW - 6, gy + (i % 2 ? 1.5 : -1)); cx.stroke();
    }
    cx.restore();
    // Top + bottom rollers
    [[y + 2, roll], [y + h - roll - 2, roll]].forEach(([ry, rh], idx) => {
      const g = cx.createLinearGradient(x, ry, x, ry + rh);
      g.addColorStop(0, '#c89658'); g.addColorStop(0.45, '#e8c090'); g.addColorStop(1, '#8a5528');
      cx.fillStyle = g;
      cx.beginPath();
      cx.ellipse(x + w * 0.5, ry + rh * 0.5, w * 0.48, rh * 0.48, 0, 0, 7);
      cx.fill();
      cx.strokeStyle = LINE; cx.lineWidth = 2; cx.stroke();
      // End knobs
      [[x + 10, ry + rh * 0.5], [x + w - 10, ry + rh * 0.5]].forEach(([kx, ky]) => {
        cx.fillStyle = '#a06a34';
        cx.beginPath(); cx.arc(kx, ky, rh * 0.38, 0, 7); cx.fill();
        cx.strokeStyle = LINE; cx.lineWidth = 1.6; cx.stroke();
      });
      // Highlight on top roller
      if (idx === 0) {
        cx.strokeStyle = 'rgba(255,230,180,0.45)'; cx.lineWidth = 2;
        cx.beginPath(); cx.ellipse(x + w * 0.5, ry + rh * 0.35, w * 0.35, rh * 0.18, 0, Math.PI, 0); cx.stroke();
      }
    });
    drawPetals(cx, x, y, w, h, performance.now() / 1000);
    return { roll, contentTop: y + roll + 8, contentBot: y + h - roll - 8 };
  }

  function flower(cx, x, y, s) {
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      cx.fillStyle = '#fff8e7'; cx.strokeStyle = LINE; cx.lineWidth = Math.max(1.1, s * 0.05);
      cx.beginPath();
      cx.ellipse(x + Math.cos(a) * s * 0.28, y + Math.sin(a) * s * 0.28, s * 0.2, s * 0.12, a, 0, 7);
      cx.fill(); cx.stroke();
    }
    cx.fillStyle = '#ffd63c'; cx.beginPath(); cx.arc(x, y, s * 0.18, 0, 7); cx.fill();
    cx.strokeStyle = LINE; cx.lineWidth = 1.2; cx.stroke();
  }

  function labelOn(cx, text, x, y, size, maxW) {
    cx.font = '800 ' + Math.round(size) + FONT;
    if (maxW) {
      const mw = cx.measureText(text).width;
      if (mw > maxW) cx.font = '800 ' + Math.round(size * maxW / mw) + FONT;
    }
    cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.lineJoin = 'round';
    cx.strokeStyle = '#2a1608';
    cx.lineWidth = Math.max(3, size * 0.16);
    cx.strokeText(text, x, y);
    cx.fillStyle = '#FFF8E7';
    cx.fillText(text, x, y);
  }

  /**
   * Hanging garden signpost — rope loops, irregular plank, optional arrow tip + flower.
   * Not a rectangle.
   */
  function drawHangSign(cx, x, y, w, h, text, opts) {
    opts = opts || {};
    const arrow = opts.arrow !== false;
    const tip = arrow ? Math.max(14, w * 0.14) : 0;
    const boardW = w - tip;
    const notch = Math.max(8, boardW * 0.06);
    const bow = Math.max(3, h * 0.1);
    // Soft ground shadow
    cx.fillStyle = 'rgba(40,22,8,0.2)';
    cx.beginPath(); cx.ellipse(x + w * 0.45, y + h - 1, w * 0.38, Math.max(4, h * 0.08), 0, 0, 7); cx.fill();
    // Rope hang
    const ix = Math.max(14, boardW * 0.16);
    [[x + ix, y + 2], [x + boardW - ix, y + 2]].forEach(([px, py]) => {
      cx.strokeStyle = '#8a5a28'; cx.lineWidth = Math.max(2.2, h * 0.08); cx.lineCap = 'round';
      cx.beginPath(); cx.moveTo(px - 1, py - 12); cx.quadraticCurveTo(px + 4, py - 2, px, py + 7); cx.stroke();
      cx.fillStyle = '#c08a48'; cx.strokeStyle = LINE; cx.lineWidth = 1.4;
      cx.beginPath(); cx.arc(px, py + 3, Math.max(4, h * 0.12), 0, 7); cx.fill(); cx.stroke();
    });
    const path = () => {
      cx.beginPath();
      cx.moveTo(x + notch, y + 4);
      cx.quadraticCurveTo(x + boardW * 0.3, y - bow * 0.35, x + boardW * 0.5, y + 2);
      cx.quadraticCurveTo(x + boardW * 0.72, y + bow * 0.4, x + boardW - notch, y + 4);
      cx.quadraticCurveTo(x + boardW - 1, y + 8, x + boardW - 2, y + notch);
      if (arrow) {
        // Arrow point on the right
        cx.lineTo(x + boardW - 2, y + h * 0.22);
        cx.lineTo(x + w - 2, y + h * 0.5);
        cx.lineTo(x + boardW - 2, y + h * 0.78);
      } else {
        cx.quadraticCurveTo(x + boardW + bow * 0.4, y + h * 0.45, x + boardW - 3, y + h - bow);
      }
      cx.quadraticCurveTo(x + boardW * 0.7, y + h + bow * 0.5, x + boardW * 0.5, y + h - 1);
      cx.quadraticCurveTo(x + boardW * 0.28, y + h + bow * 0.4, x + 3, y + h - bow);
      cx.quadraticCurveTo(x - bow * 0.35, y + h * 0.5, x + 2, y + notch);
      cx.quadraticCurveTo(x + 1, y + 8, x + notch, y + 4);
      cx.closePath();
    };
    const wood = cx.createLinearGradient(x, y, x + boardW * 0.2, y + h);
    wood.addColorStop(0, '#d0a060'); wood.addColorStop(0.4, '#a87838'); wood.addColorStop(1, '#6e4218');
    cx.fillStyle = wood; path(); cx.fill();
    cx.save(); path(); cx.clip();
    cx.strokeStyle = 'rgba(40,18,6,0.32)'; cx.lineWidth = 1.4;
    for (let i = 0; i < 4; i++) {
      const gy = y + 10 + i * ((h - 14) / 3.2);
      cx.beginPath(); cx.moveTo(x + 6, gy); cx.quadraticCurveTo(x + boardW * 0.5, gy + (i % 2 ? 2 : -2), x + boardW - 6, gy); cx.stroke();
    }
    if (opts.tint) { cx.fillStyle = opts.tint; cx.fillRect(x + 3, y + 4, boardW - 6, h - 8); }
    cx.fillStyle = 'rgba(255,225,170,0.22)'; cx.fillRect(x + 5, y + 4, boardW - 10, Math.max(4, h * 0.2));
    cx.restore();
    cx.strokeStyle = LINE; cx.lineWidth = 2.6; path(); cx.stroke();
    // Flower + label
    const fs = Math.min(h * 0.42, 22);
    const fl = Math.min(h * 0.55, 28);
    flower(cx, x + 12 + fl / 2, y + h / 2, fl);
    labelOn(cx, text, x + 14 + fl + (boardW - 18 - fl) / 2, y + h / 2 + 1, fs, boardW - fl - 28);
    return { x: x - 2, y: y - 14, w: w + 4, h: h + 16 };
  }

  /** Artist palette silhouette with paint blobs + label (Color / secondary warm actions). */
  function drawPalette(cx, x, y, w, h, text) {
    const cx0 = x + w * 0.48, cy0 = y + h * 0.5;
    const rx = w * 0.48, ry = h * 0.46;
    cx.fillStyle = 'rgba(40,22,8,0.18)';
    cx.beginPath(); cx.ellipse(cx0 + 2, cy0 + h * 0.12, rx * 0.9, ry * 0.35, 0, 0, 7); cx.fill();
    const path = () => {
      cx.beginPath();
      // Kidney / classic palette outline
      cx.moveTo(cx0 - rx * 0.75, cy0 - ry * 0.15);
      cx.bezierCurveTo(cx0 - rx * 1.05, cy0 - ry * 0.95, cx0 + rx * 0.15, cy0 - ry * 1.15, cx0 + rx * 0.85, cy0 - ry * 0.35);
      cx.bezierCurveTo(cx0 + rx * 1.15, cy0 + ry * 0.15, cx0 + rx * 0.55, cy0 + ry * 1.05, cx0 - rx * 0.15, cy0 + ry * 0.85);
      cx.bezierCurveTo(cx0 - rx * 0.85, cy0 + ry * 0.95, cx0 - rx * 1.0, cy0 + ry * 0.15, cx0 - rx * 0.75, cy0 - ry * 0.15);
      cx.closePath();
    };
    const wood = cx.createRadialGradient(cx0 - rx * 0.2, cy0 - ry * 0.2, 4, cx0, cy0, rx);
    wood.addColorStop(0, '#e2c090'); wood.addColorStop(0.55, '#c08a50'); wood.addColorStop(1, '#7a4a22');
    cx.fillStyle = wood; path(); cx.fill();
    cx.strokeStyle = LINE; cx.lineWidth = 2.6; path(); cx.stroke();
    // Thumb hole (dark inset — never destination-out, which would punch the scroll behind)
    cx.fillStyle = 'rgba(40, 22, 8, 0.55)';
    cx.beginPath(); cx.ellipse(cx0 - rx * 0.35, cy0 + ry * 0.05, rx * 0.18, ry * 0.22, -0.2, 0, 7);
    cx.fill();
    cx.strokeStyle = LINE; cx.lineWidth = 2;
    cx.beginPath(); cx.ellipse(cx0 - rx * 0.35, cy0 + ry * 0.05, rx * 0.18, ry * 0.22, -0.2, 0, 7); cx.stroke();
    cx.strokeStyle = 'rgba(255,230,180,0.25)'; cx.lineWidth = 1.2;
    cx.beginPath(); cx.ellipse(cx0 - rx * 0.35, cy0 + ry * 0.05, rx * 0.12, ry * 0.14, -0.2, 0, 7); cx.stroke();
    // Paint blobs
    [['#ef6a5a', 0.35, -0.45], ['#5ecf7a', 0.62, -0.2], ['#5aa8ef', 0.55, 0.25], ['#ffd84a', 0.22, -0.55], ['#b59bdf', 0.05, -0.35]].forEach((c) => {
      cx.fillStyle = c[0];
      cx.beginPath(); cx.arc(cx0 + rx * c[1], cy0 + ry * c[2], Math.min(rx, ry) * 0.14, 0, 7); cx.fill();
      cx.strokeStyle = 'rgba(40,20,8,0.35)'; cx.lineWidth = 1; cx.stroke();
    });
    // Short brush
    cx.strokeStyle = '#6a4018'; cx.lineWidth = Math.max(2.2, h * 0.07); cx.lineCap = 'round';
    cx.beginPath(); cx.moveTo(cx0 + rx * 0.55, cy0 - ry * 0.55); cx.lineTo(cx0 + rx * 0.95, cy0 - ry * 0.95); cx.stroke();
    cx.fillStyle = '#f4f0e4'; cx.beginPath(); cx.arc(cx0 + rx * 0.98, cy0 - ry * 0.98, Math.max(3, h * 0.08), 0, 7); cx.fill();
    labelOn(cx, text, cx0 + rx * 0.12, cy0 + ry * 0.08, Math.min(h * 0.38, 20), w * 0.55);
    return { x: x - 2, y: y - 2, w: w + 4, h: h + 4 };
  }

  /** Soft leaf for Later / Levels / Home secondary actions. */
  function drawLeaf(cx, x, y, w, h, text) {
    const cx0 = x + w / 2, cy0 = y + h / 2;
    cx.fillStyle = 'rgba(40,22,8,0.16)';
    cx.beginPath(); cx.ellipse(cx0, cy0 + h * 0.2, w * 0.4, h * 0.18, 0, 0, 7); cx.fill();
    const path = () => {
      cx.beginPath();
      cx.moveTo(x + w * 0.08, cy0);
      cx.quadraticCurveTo(cx0, y - h * 0.05, x + w * 0.92, cy0);
      cx.quadraticCurveTo(cx0, y + h * 1.05, x + w * 0.08, cy0);
      cx.closePath();
    };
    const g = cx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, '#9ad868'); g.addColorStop(0.5, '#58a838'); g.addColorStop(1, '#2e7a28');
    cx.fillStyle = g; path(); cx.fill();
    cx.strokeStyle = '#1e4818'; cx.lineWidth = 2.4; path(); cx.stroke();
    cx.strokeStyle = 'rgba(255,255,220,0.35)'; cx.lineWidth = 1.5;
    cx.beginPath(); cx.moveTo(cx0, y + 4); cx.lineTo(cx0, y + h - 4); cx.stroke();
    labelOn(cx, text, cx0, cy0 + 1, Math.min(h * 0.42, 18), w * 0.7);
    return { x: x - 2, y: y - 2, w: w + 4, h: h + 4 };
  }

  /** Pick primary object by label. */
  function drawPrimary(cx, x, y, w, h, text, fill) {
    if (/color|crayon|paint/i.test(text)) return drawPalette(cx, x, y, w, h, text);
    return drawHangSign(cx, x, y, w, h, text, {
      arrow: /again|play|level|go|greenhouse|nursery|sell|try/i.test(text),
      tint: fill === '#5ecf7a' || fill === '#5ECF7A' ? 'rgba(70,160,70,0.2)' : null
    });
  }

  function drawSecondary(cx, x, y, w, h, text) {
    if (/color|crayon/i.test(text)) return drawPalette(cx, x, y, w, h, text);
    if (/later|levels|home|back/i.test(text)) return drawLeaf(cx, x, y, w, h, text);
    // Ted 224: Greenhouse (and other continue destinations) = pointed wooden signpost
    return drawHangSign(cx, x, y, w, h, text, {
      arrow: /again|play|level|go|greenhouse|nursery|sell|try|next/i.test(text)
    });
  }

  return {
    drawScroll, drawPetals, drawHangSign, drawPalette, drawLeaf,
    drawPrimary, drawSecondary
  };
})();
if (typeof window !== 'undefined') window.HGPaintCards = HGPaintCards;
