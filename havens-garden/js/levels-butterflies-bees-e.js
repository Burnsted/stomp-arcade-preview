'use strict';
/**
 * Level 1, 2 and 3 of Butterfly Catch and the Bee Garden (Batch E2).
 * The level screen, goal bar and finish card come from js/levels-greenhouse-market-e.js;
 * this file says what each level asks for and starts the two games with it.
 * The field and the hive keep their own rules: Catch has no spider (Flower Run does), three bees a jar.
 */
(() => {
  if (typeof window === 'undefined' || !window.HGLevelsE) return;
  const L = HGLevelsE, KIDS = ['monarch', 'morpho', 'swallowtail', 'meadow'];
  const kitOf = (id) => (HGField.KINDS.find((k) => k.id === id) || HGField.KINDS[0]).kit;
  const fly = (cx, id, x, y, s, t, tilt) => HGField.drawButterfly(cx, Assets, kitOf(id), x, y, s, t * 6, tilt || 0);

  /* ================= Butterflies ================= */
  const count = (n) => ({ key: 'any', n, draw: (cx, x, y, w, h, t) => fly(cx, 'monarch', x + w / 2, y + h / 2, Math.min(w, h) * 0.98, t) });
  /** One color to find: pale until she has it. */
  const color = (id) => ({ key: id, n: 1, look: 1, draw: (cx, x, y, w, h, t) => fly(cx, id, x + w / 2, y + h / 2, Math.min(w, h) * 0.98, t) });
  /** The level as one picture: a little group in the colors it asks for, and how many. */
  const group = (n, ids) => ({ key: 'any', n, wide: 1.5, draw: (cx, x, y, w, h, t) => {
    const two = ids.length > 1, s = Math.min(w * (two ? 0.54 : 0.9), h * (two ? 0.56 : 0.95));
    const at = ids.length === 1 ? [[0.5, 0.5]] : ids.length === 3 ? [[0.27, 0.27], [0.73, 0.32], [0.5, 0.74]] : [[0.27, 0.25], [0.73, 0.27], [0.27, 0.75], [0.73, 0.77]];
    ids.forEach((id, i) => fly(cx, id, x + w * at[i][0], y + h * at[i][1], s, t + i * 0.7, (i % 2 ? 1 : -1) * 0.12));
  } });
  const NEED = [[], KIDS.slice(0, 3), KIDS];
  const GOAL = [8, 10, 12];
  L.GAMES.butterflies = {
    title: 'Butterflies', line: 'Run and catch!',
    warm: ['catch', 'cheer', 'greenhouse', 'net'],
    levels: GOAL.map((n, i) => [count(n)].concat(NEED[i].map(color))),
    tiles: GOAL.map((n, i) => [group(n, i ? NEED[i] : ['monarch'])]),
    fromSave: (ex) => Math.min(3, ex.netWins | 0),
    /** What she had caught when she left is in her basket again. */
    begin(h, n, run) {
      const have = [];
      KIDS.forEach((id) => { for (let i = 0; i < (run[id] | 0); i++) have.push(id); });
      let bigNet = 0;
      try {
        const ex = (typeof EX === 'function' && EX())
          || (window.HavensGarden && HavensGarden.getExtras && HavensGarden.getExtras());
        bigNet = !!(ex && ex.owned && ex.owned.bigNet);
      } catch (e) {}
      HGField.start({ level: 1, goal: GOAL[n - 1], need: NEED[n - 1], have, bigNet });
      h.begun('butterflies');
    },
    tick() {
      const run = L.run; if (!run) return;
      const c = HGField.caught;
      KIDS.forEach((id) => { run[id] = c.filter((b) => b.butterflyId === id).length; });
      run.any = c.length;
    },
    glow() {
      const p = HGField.peek(), miss = NEED[L.level - 1].filter((id) => !HGField.caught.some((c) => c.butterflyId === id));
      const near = p.flies.filter((f) => f.x > 40 && f.x < p.view.w - 40 && (!miss.length || miss.includes(f.id)))
        .sort((a, b) => Math.abs(a.fx - p.girl.x) - Math.abs(b.fx - p.girl.x))[0];
      return near ? { x: near.x - 34, y: near.y - 34, w: 68, h: 68 } : null;
    },
    place: { id: 'greenhouse', show: () => true, draw: (cx, x, y, w, h, d) => {
      fly(cx, 'monarch', x + w * 0.18, y + h * 0.5, h * 0.86, performance.now() / 1000); d.arrow(x + w * 0.42, y + h / 2, h * 0.2); d.pic('greenhouse', x + w * 0.52, y, w * 0.46, h);
    } },
    lostPic(cx, x, y, w, h) {
      const im = L.picOf('catch'); if (im) { const k = Math.min(h * 0.92 / im.naturalHeight, w * 0.72 / im.naturalWidth); cx.drawImage(im, x + w * 0.5 - im.naturalWidth * k / 2, y + h * 0.95 - im.naturalHeight * k, im.naturalWidth * k, im.naturalHeight * k); }
    },
    /** A finger leads her to the butterfly, then it goes to the greenhouse. */
    demo(cx, x, y, w, h, t, d) {
      const u = t % 2, go = Math.min(1, u / 1.1), got = u > 1.15, hh = Math.min(h * 0.98, w * 0.3);
      const bx = x + w * 0.5, by = y + h * 0.36, hx = x + w * (0.12 + 0.2 * go);
      d.pic('catch', hx - hh * 0.45, y + (h - hh) / 2, hh * 0.9, hh);
      if (!got) fly(cx, 'monarch', bx, by, hh * 0.46, t);
      d.arrow(x + w * 0.64, y + h / 2, Math.min(15, w * 0.03));
      d.pic('greenhouse', x + w * 0.69, y + h * 0.06, w * 0.3, h * 0.88);
      if (got) { const q = Math.min(1, (u - 1.15) / 0.6); fly(cx, 'monarch', bx + (x + w * 0.84 - bx) * q, by - Math.sin(q * Math.PI) * h * 0.18 + h * 0.1 * q, hh * 0.4, t); }
      if (!got) d.finger(cx, x + w * (0.3 + 0.2 * go), y + h * 0.7, 'hold', t, { scale: Math.max(0.8, Math.min(1.3, h / 150)) });
    }
  };

  /* ================= Bees ================= */
  const JARS = [2, 3, 4];
  /** A jar as full as f says. */
  function jarPic(cx, x, y, w, h, f) {
    const e = L.picOf('jar-empty'), j = L.picOf('jar');
    if (!e || !j) return;
    const k = Math.min(w / j.naturalWidth, h / j.naturalHeight), iw = j.naturalWidth * k, ih = j.naturalHeight * k, ix = x + (w - iw) / 2, iy = y + (h - ih) / 2;
    if (f >= 1) { cx.drawImage(j, ix, iy, iw, ih); return; }
    cx.drawImage(e, ix, iy, iw, ih);
    if (f > 0) { cx.save(); cx.beginPath(); cx.rect(ix, iy + ih * (0.93 - 0.68 * f), iw, ih); cx.clip(); cx.drawImage(j, ix, iy, iw, ih); cx.restore(); }
  }
  const jar = (n) => ({ key: 'jar', art: 'jar', n });
  const bees = { key: 'bee', n: 3, art: 'bee' };
  L.GAMES.hive = {
    title: 'Bees', line: 'Bring the bees home!',
    warm: ['bee', 'jar', 'jar-empty', 'hive', 'cart', 'cheer'],
    levels: JARS.map((n) => [jar(n)]),
    bars: JARS.map((n) => [bees, jar(n)]),
    /** Three bees make one jar: said on every level tile. */
    tiles: JARS.map((n) => [{ key: 'jar', n, wide: 1.75, draw: (cx, x, y, w, h) => {
      const s = Math.min(h * 0.4, w * 0.3), im = L.picOf('bee');
      if (im) for (let i = 0; i < 3; i++) { const bw = s, bh = s * im.naturalHeight / im.naturalWidth; cx.drawImage(im, x + (i % 2 ? w * 0.13 : 0), y + h * (0.18 + i * 0.32) - bh / 2, bw, bh); }
      L.arrow(cx, x + w * 0.47, y + h / 2, Math.min(9, h * 0.12));
      jarPic(cx, x + w * 0.54, y + h * 0.04, w * 0.46, h * 0.92, 1);
    } }]),
    fromSave: (ex) => Math.min(3, ex.hiveWins | 0),
    begin(h, n, run) { HGHive.start(run.jar | 0, 1, JARS[n - 1], run.bee | 0); h.begun('hive'); },
    tick() { const run = L.run; if (!run) return; run.jar = HGHive.jars; run.bee = HGHive.drops; },
    place: { id: 'market', show: () => true, draw: (cx, x, y, w, h, d) => {
      d.pic('jar', x, y, w * 0.32, h); d.arrow(x + w * 0.42, y + h / 2, h * 0.2); d.pic('cart', x + w * 0.52, y, w * 0.46, h);
    } },
    /** Ted: no pointing finger with the bees. A glowing bee flies home and the jar fills, three times over. */
    demo(cx, x, y, w, h, t, d) {
      const f = (t % 2.1) / 0.7, i = Math.floor(f), u = Math.min(1, (f - i) / 0.72), s = Math.min(h * 0.4, w * 0.15), hv = Math.min(h * 0.96, w * 0.34);
      const x0 = x + w * 0.1, y0 = y + h * 0.3, x1 = x + w * 0.46, y1 = y + h * 0.62;
      d.pic('hive', x1 - hv / 2, y + (h - hv) / 2, hv, hv);
      cx.save(); cx.setLineDash([9, 8]); cx.lineDashOffset = -t * 24; cx.strokeStyle = '#ee7a1a'; cx.lineWidth = Math.max(3, h * 0.028); cx.lineCap = 'round';
      cx.beginPath(); cx.moveTo(x0 + s * 0.6, y0 - s * 0.2); cx.quadraticCurveTo((x0 + x1) / 2, y - h * 0.02, x1 - s * 0.2, y1 - s * 0.4); cx.stroke(); cx.restore();
      const im = L.picOf('bee');
      const bee = (bx, by, k, glow) => {
        if (!im) return;
        if (glow) { const g = cx.createRadialGradient(bx, by, k * 0.1, bx, by, k * 0.95); g.addColorStop(0, 'rgba(255,226,90,0.95)'); g.addColorStop(1, 'rgba(255,226,90,0)'); cx.fillStyle = g; cx.beginPath(); cx.arc(bx, by, k * 0.95, 0, 7); cx.fill(); }
        const bh = k * im.naturalHeight / im.naturalWidth; cx.drawImage(im, bx - k / 2, by - bh / 2, k, bh);
      };
      for (let q = i + 1; q < 3; q++) bee(x0 - s * 0.1 + (q - i - 1) * s * 0.7, y + h * 0.8, s * 0.72, 0);
      if (u < 1) { const e = u * u * (3 - 2 * u), m = 1 - e, qx = (x0 + x1) / 2, qy = y - h * 0.05; bee(m * m * x0 + 2 * m * e * qx + e * e * x1, m * m * y0 + 2 * m * e * qy + e * e * y1, s * (1 - 0.35 * e), 1); }
      d.arrow(x + w * 0.67, y + h / 2, Math.min(15, w * 0.03));
      jarPic(cx, x + w * 0.72, y + h * 0.03, w * 0.26, h * 0.94, (i + (u >= 1 ? 1 : 0)) / 3);
    }
  };
})();
