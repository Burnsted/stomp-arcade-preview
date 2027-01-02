'use strict';
/**
 * The four prize dresses (Ted, Dec 30: approved, with their small abilities). Each is a picture laid over the standing
 * Haven (assets/character/haven-front.png, 399 x 1077), plus the part that moves: twinkling stars, butterflies that rest and
 * flutter, a caterpillar friend, lucky coins. draw() paints the standing Haven and the dress together, in place of drawing her picture.
 * For every other pose (running, planting, watering ...) use wear(picture, id) in place of the picture, then sparkle().
 */
const HGDress = (() => {
  const HW = 399, HH = 1077, PAD = 70;
  /** can: what it does, for the game that asks. words: for the wardrobe card. */
  const LIST = {
    lady: { name: 'Ladybug dress', words: 'Lucky spots: a few extra coins', can: { coins: 1.2 } },
    leaf: { name: 'Butterfly leaf dress', words: 'Butterflies ride along and fly closer', can: { butterflies: 1.35 } },
    cat: { name: 'Caterpillar dress', words: 'A caterpillar friend points to the next bug', can: { point: 1 } },
    star: { name: 'Starlight dress', words: 'Stars twinkle and swirl, and fireflies drift to her jar', can: { fireflies: 1.35 } }
  };
  const ART = {};
  function wake(id) {
    const want = { haven: './assets/character/haven-front.png' };
    if (LIST[id]) want[id] = './assets/dresses/' + id + '.webp';
    if (id === 'lady') want['lady-back'] = './assets/dresses/lady-back.webp';
    if (id === 'cat') want['friend-cat'] = './assets/dresses/friend-cat.webp';
    if (id === 'leaf') ['blue', 'orange', 'gold', 'lilac'].forEach((c) => { want['fly-' + c] = './assets/dresses/fly-' + c + '.webp'; });
    Object.keys(want).forEach((n) => { if (!ART[n]) { ART[n] = new Image(); ART[n].src = want[n]; } });
    return Object.keys(want).every((n) => ART[n].complete && ART[n].naturalWidth);
  }
  const has = (n) => ART[n] && ART[n].naturalWidth;
  /** How much an ability helps: HGDress.can('leaf', 'butterflies') is 1.35, and 1 for any other dress. */
  const can = (id, what) => (LIST[id] && LIST[id].can[what]) || 1;

  function twinkle(cx, x, y, r, a, c) {
    cx.globalAlpha = a; cx.fillStyle = c; cx.beginPath(); cx.moveTo(x, y - r);
    [[1, 0], [0, 1], [-1, 0], [0, -1]].forEach(([p, q], i) => { const n = [[1, -1], [1, 1], [-1, 1], [-1, -1]][i]; cx.quadraticCurveTo(x + n[0] * r * 0.16, y + n[1] * r * 0.16, x + p * r, y + q * r); });
    cx.fill();
  }
  const STARS = []; for (let i = 0; i < 34; i++) { const v = (i * 0.618) % 1, w = (i * 0.381 + 0.13) % 1, y = 400 + v * 310, half = 78 + (y - 400) / 305 * 58; STARS.push([200 + (w * 2 - 1) * half, y, 6 + (i * 7 % 5) * 2, i * 0.77]); }
  const RIDERS = [['orange', -8, 330, 1.2, 0], ['gold', 404, 300, 1.3, 1.7], ['blue', 418, 560, 1.05, 3.1], ['lilac', -22, 560, 1.05, 4.4]];

  /** x, y, h: her left edge, the top of her head and her height. t: seconds. moving: 0 still to 1 on the go. */
  function draw(cx, id, x, y, h, t, moving) {
    const ok = wake(id), k = h / HH, m = moving || 0;
    if (!has('haven')) return false;
    const layer = (n) => { if (has(n)) cx.drawImage(ART[n], -PAD, -PAD); };
    cx.save(); cx.translate(x, y); cx.scale(k, k);
    if (ok && id === 'lady') { cx.save(); cx.translate(200, 330); cx.scale(1 + Math.sin(t * (2 + m * 8)) * (0.015 + m * 0.04), 1); cx.translate(-200, -330); layer('lady-back'); cx.restore(); }
    if (ok && id === 'star') swirl(cx, t, 0);
    cx.drawImage(ART.haven, 0, 0, HW, HH);
    if (ok && LIST[id]) {
      layer(id);
      if (id === 'star') { STARS.forEach(([a, b, r, p]) => { const s = Math.max(0, Math.sin(t * 2.2 + p)); twinkle(cx, a, b, r * (0.5 + s), s * 0.95, p % 2 > 1 ? '#fff6cc' : '#d8ecff'); }); swirl(cx, t, 1); }
      if (id === 'leaf') RIDERS.forEach(([c, a, b, s, p], i) => {
        const im = ART['fly-' + c], far = 1 + m * 0.5, bx = a + Math.sin(t * 0.9 + p) * 20 * far, by = b + Math.sin(t * 1.7 + p * 2) * 16 * far;
        cx.save(); cx.translate(bx, by); cx.rotate(Math.sin(t + p) * 0.25 + (i % 2 ? -0.3 : 0.3)); cx.scale(s * (0.62 + 0.38 * Math.sin(t * (7 + m * 5) + p)), s); cx.drawImage(im, -50, -50, 100, 96); cx.restore();
      });
      if (id === 'cat') { const s = Math.sin(t * 3); cx.save(); cx.translate(305, 922 - Math.abs(s) * 5); cx.scale(1 + s * 0.035, 1 - s * 0.035); cx.drawImage(ART['friend-cat'], -10, -14, 200, 140); cx.restore(); }
      if (id === 'lady') for (let i = 0; i < 4; i++) { const p = (t * 0.45 + i / 4) % 1; twinkle(cx, [-40, 440, -14, 410][i], 860 - p * 190, 15 * Math.sin(p * Math.PI), Math.sin(p * Math.PI), '#ffe07a'); }
    }
    cx.restore(); cx.globalAlpha = 1;
    return true;
  }
  /** The ribbon of sparkles: half goes behind her, half in front. */
  function swirl(cx, t, front) {
    for (let i = 0; i < 44; i++) {
      const p = (i / 44 + t * 0.09) % 1, a = p * 12.4 + t * 0.7, z = Math.sin(a);
      if ((z > 0) !== !!front) continue;
      twinkle(cx, 200 + Math.cos(a) * (215 - p * 70), 940 - p * 640 + z * 30, (5 + (i * 5 % 4) * 3) * (0.7 + 0.3 * Math.sin(t * 5 + i)), Math.sin(p * Math.PI) * (front ? 0.95 : 0.6), i % 3 ? '#fff2b0' : '#cfe6ff');
    }
    cx.globalAlpha = 1;
  }
  /* ---- every other pose: the same picture with the pink dress repainted, made once and kept ---- */
  const LOOK = {
    lady: { ramp: [[96, 12, 14], [214, 40, 34], [255, 120, 96]] }, star: { ramp: [[20, 24, 84], [48, 66, 172], [126, 158, 240]] },
    leaf: { ramp: [[26, 84, 46], [78, 168, 78], [184, 226, 122]] }, cat: { ramp: [[86, 130, 34], [158, 206, 62], [226, 244, 142]] }
  };
  const WORN = new WeakMap();
  const pinkAt = (r, g, b) => { // the dress and its small flowers; never skin, hair ties or shoes
    const hi = Math.max(r, g, b), d = hi - Math.min(r, g, b); if (hi !== r || d < 46 || b <= g) return 0;
    const hue = (b - g) / d; return hue > 0.24 && hue < 0.95 ? 1 : 0;
  };
  /** 1 where the dress is: the biggest pink patch and the pieces an arm cuts off it (a pink flower on the ground stays pink), small white flowers filled in. */
  function clothOf(d, w, h) {
    const m = new Uint8Array(w * h), seen = new Uint8Array(w * h), parts = [];
    for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] >= 40 && pinkAt(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
    for (let s = 0; s < m.length; s++) {
      if (!m[s] || seen[s]) continue;
      const list = [s], b = [w, h, 0, 0]; seen[s] = 1;
      for (let j = 0; j < list.length; j++) { const p = list[j], x = p % w, y = p / w | 0;
        b[0] = Math.min(b[0], x); b[2] = Math.max(b[2], x); b[1] = Math.min(b[1], y); b[3] = Math.max(b[3], y);
        [x > 0 && p - 1, x < w - 1 && p + 1, y > 0 && p - w, y < h - 1 && p + w].forEach((n) => { if (n !== false && m[n] && !seen[n]) { seen[n] = 1; list.push(n); } }); }
      parts.push({ list, b });
    }
    parts.sort((a, b) => b.list.length - a.list.length); const top = parts[0]; if (!top) return m;
    parts.slice(1).forEach((p) => { const wide = top.b[2] - top.b[0], tall = top.b[3] - top.b[1], c = (p.b[0] + p.b[2]) / 2, e = (p.b[1] + p.b[3]) / 2, big = p.list.length > top.list.length * 0.06;
      if (c < top.b[0] - wide * 0.12 || c > top.b[2] + wide * (big && e > (top.b[1] + top.b[3]) / 2 ? 0.6 : 0.06) || e < top.b[1] - (big ? tall * 0.7 : 0) || e > top.b[3]) p.list.forEach((i) => { m[i] = 0; }); });
    const R = Math.max(2, Math.sqrt(top.list.length) * 0.075 | 0), near = (p, q) => { for (let i = 1; i <= R; i++) if (m[p + q * i] === 1) return 1; return 0; };
    for (let y = top.b[1] + 1; y < top.b[3]; y++) for (let x = top.b[0] + 1; x < top.b[2]; x++) { const p = y * w + x, i = p * 4;
      if (!m[p] && d[i + 3] > 200 && Math.min(d[i], d[i + 1], d[i + 2]) > 105 && near(p, 1) && near(p, -1) && near(p, w) && near(p, -w)) m[p] = 2; }
    return m;
  }
  /** Hand it any picture of Haven; it gives back a picture of the same size in the dress, ready for drawImage. */
  function wear(img, id) {
    const w = img && (img.naturalWidth || img.width), h = img && (img.naturalHeight || img.height);
    if (!w || !LOOK[id] || img.dress) return img; // img.dress: this picture already wears it (js/dresses-h.js)
    const kept = WORN.get(img) || {}; if (kept[id]) return kept[id];
    const mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const out = mk(), cx = out.getContext('2d'), cloth = mk(), cc = cloth.getContext('2d');
    cx.drawImage(img, 0, 0, w, h);
    let px; try { px = cx.getImageData(0, 0, w, h); } catch (e) { return img; }
    const d = px.data, lay = cc.createImageData(w, h), q = lay.data, R = LOOK[id].ramp, box = [w, h, 0, 0], on = clothOf(d, w, h); let n = 0;
    for (let i = 0; i < d.length; i += 4) {
      if (!on[i >> 2]) continue;
      const x = (i >> 2) % w, y = (i >> 2) / w | 0; n++;
      box[0] = Math.min(box[0], x); box[2] = Math.max(box[2], x); box[1] = Math.min(box[1], y); box[3] = Math.max(box[3], y);
      // red tells light from shade; the small flowers are the same red, so they melt into the cloth
      const t = on[i >> 2] === 2 ? 0.84 : Math.max(0, Math.min(1, (d[i] - 120) / 125)), u = t < 0.72 ? t / 0.72 : (t - 0.72) / 0.28 * 0.45, a = t < 0.72 ? R[0] : R[1], b = t < 0.72 ? R[1] : R[2];
      for (let c = 0; c < 3; c++) q[i + c] = a[c] + (b[c] - a[c]) * u; q[i + 3] = d[i + 3];
    }
    if (n < 40) return img;
    cc.putImageData(lay, 0, 0);
    const bw = box[2] - box[0], bh = box[3] - box[1], k = Math.sqrt(n) / 100;
    cc.globalCompositeOperation = 'source-atop'; pattern(cc, id, box[0], box[1], bw, bh, k);
    cx.globalCompositeOperation = 'source-atop'; cx.drawImage(cloth, 0, 0);
    out.dress = { x: (box[0] + box[2]) / 2 / w, y: (box[1] + box[3]) / 2 / h, r: k * 100 / h };
    kept[id] = out; WORN.set(img, kept); return out;
  }
  function pattern(cx, id, x, y, w, h, k) {
    const dot = (a, b, r, c) => { cx.fillStyle = c; cx.beginPath(); cx.arc(a, b, r, 0, 7); cx.fill(); };
    if (id === 'lady') {
      for (let r = 0; r * 27 * k < h + 20; r++) for (let c = -1; c * 31 * k < w + 20; c++) { const a = x + (c + (r % 2) * 0.5) * 31 * k, b = y + (r + 0.45) * 27 * k; dot(a, b, 7.6 * k, '#241414'); dot(a - 2.2 * k, b - 2.4 * k, 1.9 * k, 'rgba(255,255,255,0.4)'); }
    } else if (id === 'star') {
      for (let i = 0; i < 40; i++) twinkle(cx, x + ((i * 0.7549 + 0.2) % 1) * w, y + ((i * 0.5698 + 0.1) % 1) * h, (4 + (i * 5 % 4) * 2.2) * k, 0.92, i % 3 ? '#fff0b4' : '#dcebff');
      cx.globalAlpha = 1;
    } else {
      const leaf = id === 'leaf', st = (leaf ? 21 : 20) * k; cx.lineWidth = 1.6 * k;
      if (leaf) { for (let r = Math.ceil(h / st) + 1; r >= 0; r--) for (let c = -1; c * 25 * k < w + 30; c++) {
        const a = x + (c + (r % 2) * 0.5) * 25 * k, b = y + r * st, l = 31 * k, g = cx.createLinearGradient(0, b - l * 0.4, 0, b + l * 0.7); g.addColorStop(0, 'rgba(38,110,54,0.75)'); g.addColorStop(1, 'rgba(190,232,120,0.62)');
        cx.fillStyle = g; cx.strokeStyle = 'rgba(28,76,38,0.75)'; cx.beginPath(); cx.moveTo(a, b + l * 0.66); cx.bezierCurveTo(a - l * 0.62, b + l * 0.2, a - l * 0.4, b - l * 0.4, a, b - l * 0.5); cx.bezierCurveTo(a + l * 0.4, b - l * 0.4, a + l * 0.62, b + l * 0.2, a, b + l * 0.66); cx.fill(); cx.stroke();
        cx.strokeStyle = 'rgba(236,250,180,0.6)'; cx.beginPath(); cx.moveTo(a, b - l * 0.4); cx.lineTo(a, b + l * 0.6); cx.stroke();
      } } else for (let r = 0; r * st < h + st; r++) {
        const b = y + r * st; cx.strokeStyle = 'rgba(74,104,26,0.8)'; cx.lineWidth = 2.4 * k; cx.beginPath(); cx.moveTo(x - 5, b); cx.quadraticCurveTo(x + w / 2, b + 13 * k, x + w + 5, b); cx.stroke();
        for (let c = 0; c * 34 * k < w + 20; c++) dot(x + (c + (r % 2) * 0.5) * 34 * k, b + 14 * k, 4 * k, r % 2 ? '#ffd23e' : '#ff8f3a');
      }
    }
  }
  /** What moves with her in any pose. Call it after drawing the picture from wear() at x, y, w, h. */
  function sparkle(cx, pic, id, x, y, w, h, t, moving) {
    const at = pic && pic.dress; if (!at || !LIST[id]) return;
    const ok = wake(id), m = moving || 0, r = at.r * h, X = x + at.x * w, Y = y + at.y * h, u = r / 100;
    cx.save();
    if (id === 'star' || id === 'lady') for (let i = 0; i < (id === 'star' ? 16 : 7); i++) {
      const p = (t * 0.55 + i * 0.618) % 1, a = i * 2.4, s = Math.sin(p * Math.PI);
      twinkle(cx, X + Math.cos(a * 0.3) * (i % 2 ? 1 : -1) * r * (0.8 + p * 0.4) - m * p * r * 0.9, Y + Math.sin(a) * r * 0.75 - p * r * 0.45, (6 + (i * 5 % 4) * 2.4) * u * s, s * 0.95, id === 'lady' ? '#ffe07a' : i % 3 ? '#fff2b0' : '#cfe6ff');
    }
    if (ok && id === 'leaf') RIDERS.forEach(([c, , , , p], i) => {
      cx.save(); cx.translate(X + (i % 2 ? 1 : -1) * r * (0.92 + Math.sin(t * 0.9 + p) * 0.12) - m * r * 0.25, Y + (i < 2 ? -0.62 : 0.3) * r + Math.sin(t * 1.7 + p * 2) * r * 0.12);
      cx.rotate(Math.sin(t + p) * 0.25); const s = u * 0.5; cx.scale(s * (0.62 + 0.38 * Math.sin(t * (7 + m * 5) + p)), s); cx.drawImage(ART['fly-' + c], -50, -50, 100, 96); cx.restore();
    });
    cx.restore(); cx.globalAlpha = 1;
  }
  return { LIST, wake, can, draw, wear, sparkle };
})();
if (typeof window !== 'undefined') window.HGDress = HGDress;
