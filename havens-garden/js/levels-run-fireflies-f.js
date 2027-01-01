'use strict';
/**
 * Level 1, 2 and 3 of Flower Run and Firefly Night (Batch F1).
 * The level screen, finish card and saving come from js/levels-greenhouse-market-e.js.
 * Both games keep their own rules: same speed, same path, same nights, same coins.
 *   Flower Run: kid-win goals within 5 knees (L1–L3). Lowered from 30/50/70 so L2 wins in 1–2 tries.
 *   Fireflies: two nights a level. Level 1 wakes the bunny and the hen, Level 2 the sheep and
 *   the cottage, Level 3 the cow and the barn, and then comes the party.
 */
(() => {
  if (typeof window === 'undefined' || !window.HGLevelsE) return;
  const L = HGLevelsE;
  const pics = {};
  function pic(n) { let p = pics[n]; if (!p) { p = pics[n] = new Image(); p.src = 'assets/levels-f/' + n + '.webp'; } return p.complete && p.naturalWidth ? p : null; }
  /** A picture inside a box, standing on its bottom edge. */
  function put(cx, n, x, y, w, h, turn) {
    const im = pic(n); if (!im) return;
    const k = Math.min(w / im.naturalWidth, h / im.naturalHeight), iw = im.naturalWidth * k, ih = im.naturalHeight * k;
    cx.save(); cx.translate(x + w / 2, y + h); if (turn) cx.rotate(turn); cx.drawImage(im, -iw / 2, -ih, iw, ih); cx.restore();
  }
  const ease = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };

  /* ================= Flower Run ================= */
  // Ted 3:01: L1/L2/L3 = 20/30/40 of daisy / tulip / sunflower (card icon + spawn/count agree).
  const FLOWERS = [20, 30, 40];
  const FLOWER_KIND = ['daisy', 'tulip', 'sunflower'];
  const SAY = ['Swipe to move!', 'Swipe up to jump!', 'Pick the flowers!', 'Run from Eek the Spider!', 'Grab wings and fly!'], EACH = 2.3;
  const best = (ex) => { const w = (ex.worlds && ex.worlds.wins) || {}; return Math.max(w.market | 0, w.meadow | 0, w.bee | 0, w.greenhouse | 0); };
  L.GAMES.run = {
    title: 'Flower Run', line: (t) => SAY[Math.floor(t / EACH) % SAY.length],
    warm: ['cheer', 'greenhouse', 'cart'], own: 1, again: 'Start over', alone: 1,
    levels: FLOWERS.map((n, i) => [{
      key: FLOWER_KIND[i], n,
      draw: (cx, x, y, w, h) => put(cx, FLOWER_KIND[i], x, y, w, h)
    }]),
    fromSave: (ex) => Math.min(3, best(ex)),
    have: (run, tok) => {
      if (L.run === run) {
        const st = HGRunner.getState();
        if (!st) return 0;
        if (tok && tok.key) return ((st.byColor || st.collected || {})[tok.key]) | 0;
        return st.total | 0;
      }
      return (tok && run && run[tok.key]) | 0;
    },
    begin(h, n) { ['basket', 'run'].forEach(pic); FLOWER_KIND.forEach(pic); h.begun('run', n); },
    tick() {},
    place: { id: 'plant', show: () => true, draw: (cx, x, y, w, h, d) => {
      put(cx, 'basket', x, y, w * 0.34, h); d.arrow(x + w * 0.42, y + h / 2, h * 0.2); d.pic('greenhouse', x + w * 0.52, y, w * 0.46, h);
    } },
    sell: (cx, x, y, w, h, d) => { put(cx, 'basket', x, y, w * 0.34, h); d.arrow(x + w * 0.42, y + h / 2, h * 0.18); d.pic('cart', x + w * 0.52, y, w * 0.48, h); },
    lostPic(cx, x, y, w, h) {
      put(cx, 'basket', x + w * 0.08, y + h * 0.3, w * 0.38, h * 0.62);
      HGRunner.drawTickleSpider(cx, x + w * 0.58, y + h * 0.92, h * 0.48, { phase: performance.now() / 130, lookX: -1, happy: true });
    },
    /** One move at a time: change lane, jump, pick, get away, fly. */
    demo(cx, x, y, w, h, t, d) {
      const n = Math.floor(t / EACH) % SAY.length, u = (t % EACH) / EACH, mid = x + w / 2, lw = Math.min(w * 0.2, h * 0.62), hh = Math.min(h * 0.72, lw * 1.7), foot = y + h * 0.95;
      cx.save(); cx.beginPath(); cx.roundRect(x, y, w, h, 10); cx.clip();
      const gr = cx.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#d9efb4'); gr.addColorStop(1, '#a9d67a'); cx.fillStyle = gr; cx.fillRect(x, y, w, h);
      for (let i = 0; i < 26; i++) { const fx = x + ((i * 0.618) % 1) * w, fy = y + ((i * 0.381 + 0.1) % 1) * h; cx.fillStyle = ['#fff8e7', '#ffd84a', '#b9a0ee'][i % 3]; cx.beginPath(); cx.arc(fx, fy, 2.4, 0, 7); cx.fill(); }
      for (let i = -1; i <= 1; i++) {                          // the three paths, narrower far away
        const g = cx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#ecd2a2'); g.addColorStop(1, '#d9ae70');
        cx.beginPath(); cx.moveTo(mid + i * lw * 0.62 - lw * 0.27, y); cx.lineTo(mid + i * lw * 0.62 + lw * 0.27, y); cx.lineTo(mid + i * lw * 1.12 + lw * 0.5, y + h); cx.lineTo(mid + i * lw * 1.12 - lw * 0.5, y + h); cx.closePath();
        cx.fillStyle = g; cx.fill(); cx.strokeStyle = '#a97a45'; cx.lineWidth = 2; cx.stroke();
      }
      const lane = (i, q) => mid + i * lw * (0.62 + 0.5 * q), beat = Math.sin(t * 13) > 0 ? 'run' : 'run2', run = (px, up, p, turn) => put(cx, p || beat, px - hh / 2, foot - hh - (up || 0), hh, hh, turn);
      const fs = { scale: Math.max(0.7, Math.min(1.2, h / 150)) };
      if (n === 0) {
        const go = u < 0.5 ? ease((u - 0.15) / 0.25) : 1 - 2 * ease((u - 0.58) / 0.3);
        const px = lane(go, 0.9); run(px, 0, 0, u > 0.15 && u < 0.4 ? 0.1 : u > 0.58 && u < 0.88 ? -0.1 : 0);
        d.finger(cx, lane(2.05, 0.9), y + h * 0.5, 'swipe', t, fs);
      } else if (n === 1) {
        const q = Math.min(1, u * 1.35), z = 0.05 + 1.05 * q * q, near = Math.sin(Math.max(0, Math.min(1, (u - 0.34) / 0.42)) * Math.PI);
        const fw = lw * (0.4 + 0.75 * z);
        if (z < 0.86) put(cx, 'fence', lane(0, z) - fw / 2, y + h * z * 0.95 - fw * 0.7, fw, fw * 0.7);
        run(mid, near * h * 0.3, near > 0.05 ? 'jump' : 0);
        if (z >= 0.86) put(cx, 'fence', mid - fw / 2, y + h * z * 0.95 - fw * 0.7, fw, fw * 0.7);
        d.arrow && upArrow(cx, lane(1, 0.9), y + h * 0.55 - near * 8, h * 0.13);
      } else if (n === 2) {
        const got = [];
        ['daisy', 'sunflower', 'tulip'].forEach((f, i) => {
          const q = u * 1.7 - i * 0.28; if (q < 0) return;
          const s = lw * (0.45 + 0.4 * Math.min(1, q));
          if (q < 0.75) put(cx, f, lane(0, q) - s / 2, y + h * q * 0.8 - s * 0.4, s, s); else got.push(i);
        });
        run(mid); put(cx, 'basket', lane(1.05, 0.9) - lw * 0.5, foot - lw * (1 + 0.08 * (got.length ? Math.sin(u * 30) : 0)), lw, lw);
        if (got.length) L.text(cx, '+' + got.length, lane(1.05, 0.9), foot - lw * 1.18, h * 0.16, '#2a6a38');
      } else if (n === 3) {
        const go = ease((u - 0.3) / 0.25); run(lane(go, 0.9), 0, 0, u > 0.3 && u < 0.55 ? 0.1 : 0);
        HGRunner.drawTickleSpider(cx, lane(-1 + 0.35 * u, 0.9), foot, hh * 0.62, { phase: t * 8, lookX: 1, happy: true });
        const s = lw * (0.4 + 0.6 * u), z = 0.05 + 0.95 * u; if (z < 0.8) put(cx, 'hay', lane(0, z) - s / 2, y + h * z * 0.9 - s, s, s);
      } else {
        const up = ease((u - 0.25) / 0.2), q = u / 0.3;
        if (q < 1) { const s = lw * (0.5 + 0.3 * q); HGField.drawButterfly(cx, Assets, 'monarch', mid, y + h * 0.5 * q, s, t * 6, 0); run(mid); }
        else { run(mid + Math.sin(t * 3) * lw * 0.3, h * 0.12 * up + Math.sin(t * 5) * 3, 'fly'); ['daisy', 'tulip'].forEach((f, i) => { const z = ((u * 2.4 + i * 0.5) % 1), s = lw * (0.3 + 0.4 * z); if (z < 0.85) put(cx, f, lane(i ? 1 : -1, z) - s / 2, y + h * z * 0.9 - s * 0.6, s, s); }); }
      }
      SAY.forEach((_, i) => { cx.beginPath(); cx.arc(x + w - 12 - (SAY.length - 1 - i) * 15, y + 10, i === n ? 5.5 : 4, 0, 7); cx.fillStyle = i === n ? '#ee9a2a' : '#e6d3ae'; cx.fill(); cx.strokeStyle = '#5a4030'; cx.lineWidth = 1.5; cx.stroke(); });
      cx.restore();
    }
  };
  function upArrow(cx, x, y, r) { cx.save(); cx.translate(x, y); cx.rotate(-Math.PI / 2); L.arrow(cx, 0, 0, r); cx.restore(); }

  /* ================= Fireflies ================= */
  const PALS = ['bunny', 'hen', 'sheep', 'cottage', 'cow', 'barn'];
  const wins = (ex) => (((ex.worlds || {}).wins || {}).night) | 0;
  let night = 1;                                             // the night she is playing, 1 to 6
  const G = L.GAMES.night = {
    title: 'Fireflies', line: 'Light the lanterns!', warm: ['cheer'], own: 1,
    levels: [0, 1, 2].map((n) => [0, 1].map((k) => { const i = n * 2 + k; return { key: PALS[i], i, n: 1, look: 1, wide: 1.15, draw: (cx, x, y, w, h, t) => pal(cx, i, x, y, w, h, t) }; })),
    /** Both friends in one picture: asleep and pale, the next one in the light, awake in full color. */
    tiles: [0, 1, 2].map((n) => [{ key: 'pals', n: 1, plain: 1, wide: 2.2, draw: (cx, x, y, w, h, t) => {
      const side = w > h * 1.25, a = side ? w / 2 : w, b = side ? h : h / 2;
      [0, 1].forEach((k) => pal(cx, n * 2 + k, x + (side ? k * a : 0), y + (side ? 0 : k * b), a, b, t));
    } }]),
    fromSave: (ex) => Math.min(3, Math.floor(wins(ex) / 2)),
    /** Awake for good once she has won that night; when she plays a finished level again, only what she does now counts. */
    have(run, tok) { return tok.i == null ? 0 : run[tok.key] | 0 || (L.done('night') <= (tok.i / 2 | 0) && wins(host.ex()) > tok.i ? 1 : 0); },
    begin(h, n, run) {
      host = h; ['night', 'lantern-on', 'lantern-off'].forEach(pic);
      const list = G.levels[n - 1];
      night = (list.find((k) => !G.have(run, k)) || list[0]).i + 1;
      if (list.every((k) => G.have(run, k))) list.forEach((k) => { delete run[k.key]; });
      h.begun('night', night);
    },
    /** One night is over. True when the level goes on with the next one. */
    won() {
      const run = L.run; if (!run) return false;
      run[PALS[night - 1]] = 1;
      if (night % 2) { night += 1; host.persist('night'); host.begun('night', night); return true; }
      L.finish('night'); return false;
    },
    tick() {},
    get night() { return night; }, replay: () => night <= wins(host.ex()),
    demo(cx, x, y, w, h, t, d) {
      const u = (t % 3.2) / 3.2, k = Math.min(h * 0.92, w * 0.2), jy = y + h * 0.56, jx = x + w * (0.12 + 0.16 * ease(u / 0.3)), lx = x + w * 0.6, px = x + w * 0.86;
      const lit = u > 0.66, tuck = ease((u - 0.2) / 0.14), fly = ease((u - 0.42) / 0.22);
      put(cx, lit ? 'lantern-on' : 'lantern-off', lx - k / 2, y + h * 0.04, k, h * 0.92);
      if (lit) glow(cx, lx + k * 0.12, y + h * 0.36, k * 0.7, 0.7);
      HGFireflies.drawJar(cx, jx, jy, k * 0.72, () => {}, 0.25);
      for (let i = 0; i < 3; i++) {
        const sx = x + w * (0.28 + i * 0.05), sy = y + h * (0.2 + (i % 2) * 0.16), ix = jx + (i - 1) * k * 0.17, iy = jy + k * (0.1 + (i % 2) * 0.12), tx = lx + k * 0.14, ty = y + h * 0.4;
        const ax = sx + (ix - sx) * tuck, ay = sy + (iy - sy) * tuck, q = Math.max(0, Math.min(1, fly * 1.3 - i * 0.12));
        if (q < 1) HGRunner.drawFirefly(cx, ax + (tx - ax) * q, ay + (ty - ay) * q - Math.sin(q * Math.PI) * h * 0.2, k * 0.24, t + i);
      }
      d.arrow(x + w * 0.44, y + h / 2, Math.min(15, w * 0.03)); d.arrow(x + w * 0.735, y + h / 2, Math.min(15, w * 0.03));
      const on = ease((u - 0.7) / 0.12); if (on) glow(cx, px, y + h * 0.55, k * 0.75, on);
      cx.save(); cx.globalAlpha = 0.4 + 0.6 * on; put(cx, 'bunny', px - k / 2, y + h * 0.12 - (on ? Math.abs(Math.sin(t * 5)) * h * 0.05 : 0), k, h * 0.8); cx.restore();
      if (u < 0.36) d.finger(cx, jx + k * 0.1, jy + k * 0.3, 'hold', t, { scale: Math.max(0.7, Math.min(1.2, h / 150)) });
    }
  };
  let host = { ex: () => (window.HavensGarden ? HavensGarden.getExtras() : {}), persist() {} };
  function glow(cx, x, y, r, a) { const g = cx.createRadialGradient(x, y, r * 0.1, x, y, r); g.addColorStop(0, 'rgba(255,218,84,' + 0.85 * a + ')'); g.addColorStop(1, 'rgba(255,218,84,0)'); cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill(); }
  /** A friend. The one she wakes next has a light around it. */
  function pal(cx, i, x, y, w, h, t) {
    const w1 = wins(host.ex());
    cx.save();
    if (i === w1) glow(cx, x + w / 2, y + h / 2, Math.min(w, h) * (0.62 + 0.05 * Math.sin(t * 4)), 1);
    else if (i > w1 && cx.globalAlpha > 0.9) cx.globalAlpha *= 0.42;
    put(cx, PALS[i], x + w * 0.04, y + h * 0.05, w * 0.92, h * 0.9);
    cx.restore();
  }
})();
