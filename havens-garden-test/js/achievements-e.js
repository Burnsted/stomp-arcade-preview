'use strict';
/**
 * One simple achievement view (Batch E3), in place of the wall of trophies.
 * Her level now is large in the middle, the one before and the one after are small beside it,
 * and under them is one goal with a picture, how far she is, and Play.
 *   Little Gardener: Level 1 in the Greenhouse, Market, Butterflies and Bees
 *   Garden Helper: Level 2 in all four      Master Gardener: Level 3 in all four
 * Each game also has a small award of its own for its Level 3.
 * "My badges" shows every Bronze, Silver and Gold trophy she has, one at a time.
 *
 * Nothing is counted here: it all follows from the finished levels (js/levels-greenhouse-market-e.js).
 * Only what she has already been shown is saved, under extras.achieveE. No coins.
 */
const HGAchieveE = (() => {
  const L = window.HGLevelsE;
  const GAMES = ['greenhouse', 'market', 'butterflies', 'hive'];
  const AWARDS = [{ id: 'little-gardener', name: 'Little Gardener' }, { id: 'garden-helper', name: 'Garden Helper' }, { id: 'master-gardener', name: 'Master Gardener' }];
  const INK = '#3a2412', LINE = '#5a4030', CREAM = '#fff8e7', GREEN = '#5ecf7a';
  let host = null, page = 'levels', at = 0, goal = 0, badge = 0, tier = 0, hits = [], t = 0, slide = 0;

  const pics = {};
  function pic(n) { let p = pics[n]; if (!p) { p = pics[n] = new Image(); p.src = n === 'run' ? 'assets/levels-f/run.webp' : 'assets/achievements-e/' + n + '.svg'; } return p.complete && p.naturalWidth ? p : null; }
  function art(cx, n, x, y, w, h, grey) {
    const im = pic(n); if (!im) return;
    const k = Math.min(w / im.naturalWidth, h / im.naturalHeight), iw = im.naturalWidth * k, ih = im.naturalHeight * k;
    cx.save(); if (grey) cx.globalAlpha = 0.32; cx.drawImage(im, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih); cx.restore();
  }

  /** How many of the four games have finished level n. */
  const part = (n) => GAMES.filter((g) => L.done(g) >= n).length;
  const has = (n) => part(n) === GAMES.length;
  const now = () => Math.min(2, [1, 2, 3].filter(has).length);
  function store() {
    const ex = host.ex();
    if (!ex.achieveE || typeof ex.achieveE !== 'object') {
      // An older save: what it already holds is hers, without a party for each
      ex.achieveE = { v: 1, seen: {} };
      [1, 2, 3].forEach((n) => { if (has(n)) ex.achieveE.seen[AWARDS[n - 1].id] = 1; });
      GAMES.forEach((g) => { if (L.done(g) >= 3) ex.achieveE.seen[g] = 1; });
    }
    return ex.achieveE;
  }
  /** What this finished level completes, for its finish card. Each award is given once. */
  function awards(game, level) {
    if (!host || !GAMES.includes(game)) return [];
    const s = store(), out = [];
    const give = (id) => { if (s.seen[id]) return; s.seen[id] = 1; out.push({ draw: (cx, x, y, w, h) => art(cx, id, x, y, w, h) }); };
    if (level === 3) give(game);
    if (has(level)) give(AWARDS[level - 1].id);
    if (out.length) host.persist('award');
    return out;
  }

  function open() {
    page = 'levels'; t = 0; at = now(); pickGoal(); store();
    AWARDS.forEach((a) => pic(a.id)); GAMES.forEach(pic);
  }
  /** The first goal she can play now, or the first one left. */
  function pickGoal() {
    const left = GAMES.filter((g) => L.done(g) < at + 1), free = left.find((g) => !host.locked(g));
    goal = Math.max(0, GAMES.indexOf(free || left[0] || GAMES[0]));
  }

  /* ---------- drawing ---------- */
  function btn(cx, id, x, y, w, h, fill, draw, extra) {
    L.box(cx, x, y, w, h, 12, fill, LINE, 3); draw(x, y, w, h); hits.push(Object.assign({ id, x, y, w, h }, extra));
  }
  function side(cx, dir, x, y, s, id) {
    btn(cx, id, x, y, s, s, '#ffe08a', () => { cx.save(); cx.translate(x + s / 2, y + s / 2); cx.scale(dir, 1); L.arrow(cx, 0, 0, s * 0.27); cx.restore(); }, { dir });
  }
  function draw() {
    if (!host) return;
    const cx = host.cx, v = host.view(), now2 = performance.now() / 1000;
    t += Math.min(0.05, now2 - (draw.was || now2)); draw.was = now2;
    slide *= 0.8; hits = [];
    cx.save(); host.pattern();
    if (page === 'badges') drawBadges(cx, v); else drawLevels(cx, v);
    cx.restore();
  }
  function frame(v) {
    const big = Math.min(v.W, v.H) >= 700, wide = v.W > v.H * 1.1, top = v.padT + 52, bot = v.H - v.padB - 10;
    return { big, wide, low: wide && !big, top, bot, m: big ? 26 : 12, a: big ? 68 : 52 };
  }
  function drawLevels(cx, v) {
    const f = frame(v), A = AWARDS[at], got = has(at + 1), shut = at > now();
    const paneW = f.wide ? (v.W - f.m * 3) * 0.52 : v.W - f.m * 2, paneH = f.wide ? f.bot - f.top : (f.bot - f.top) * 0.56;
    // The award now, with the one before and the one after beside it
    const cxm = f.m + paneW / 2, nameH = f.big ? 58 : f.low ? 34 : 42;
    const midW = Math.min(paneW - (f.a + (f.big ? 40 : 10)) * 2, (paneH - nameH - 6) * 0.95, f.big ? 440 : 330), midH = midW / 0.95, y0 = f.top + Math.max(0, (paneH - midH - nameH) / 2);
    const mx = cxm - midW / 2 + slide * 60, beat = got ? 1 + 0.012 * Math.sin(t * 3) : 1;
    if (got) { const g = cx.createRadialGradient(cxm, y0 + midH / 2, midH * 0.1, cxm, y0 + midH / 2, midH * 0.62); g.addColorStop(0, 'rgba(255,220,90,0.75)'); g.addColorStop(1, 'rgba(255,220,90,0)'); cx.fillStyle = g; cx.fillRect(cxm - midH * 0.7, y0 - midH * 0.1, midH * 1.4, midH * 1.2); }
    const sm = Math.min(f.big ? 130 : 64, (paneW - midW) / 2 - 8), sy = y0 + midH * 0.5 - f.a * 0.5;
    [-1, 1].forEach((d) => {
      const n = at + d; if (n < 0 || n > 2) return;
      const c = d < 0 ? f.m + sm / 2 + 2 : f.m + paneW - sm / 2 - 2;
      art(cx, AWARDS[n].id, c - sm / 2, sy - sm * 1.12, sm, sm * 1.05, !has(n + 1));
      if (has(n + 1)) L.tick(cx, c + sm * 0.34, sy - sm * 0.2, Math.max(10, sm * 0.15)); else if (n > now()) L.lock(cx, c, sy - sm * 0.66, Math.max(10, sm * 0.17));
      side(cx, d, c - f.a / 2, sy + 4, f.a, 'move');
    });
    cx.save(); cx.translate(cxm, y0 + midH / 2); cx.scale(beat, beat); cx.translate(-cxm, -y0 - midH / 2);
    art(cx, A.id, mx, y0, midW, midH, 0); cx.restore();
    if (got) L.tick(cx, cxm + midW * 0.36, y0 + midH * 0.74, midW * 0.09); else if (shut) L.lock(cx, cxm + midW * 0.36, y0 + midH * 0.7, midW * 0.09);
    L.text(cx, A.name, cxm, y0 + midH + nameH * 0.5, f.big ? 40 : f.low ? 24 : 30, INK, paneW - 20);

    // One goal
    const gx = f.wide ? f.m * 2 + paneW : f.m, gw = f.wide ? v.W - gx - f.m : paneW, gy = f.wide ? f.top + (f.big ? (f.bot - f.top) * 0.12 : 0) : f.top + paneH + 8;
    const bh = f.big ? 74 : f.low ? 44 : 54, gh = (f.wide ? (f.bot - f.top) * (f.big ? 0.76 : 1) : f.bot - gy) - bh - 10;
    const g = GAMES[goal], fin = L.done(g) > at, dark = host.locked(g);
    L.box(cx, gx, gy, gw, gh, 16, CREAM, LINE, 3.4);
    const pad = f.big ? 16 : 9, dotH = f.big ? 58 : f.low ? 36 : 42, play = f.big ? 82 : f.low ? 48 : 58, th = f.big ? 46 : f.low ? 26 : 32;
    // Which of the four: small awards, a tick on the finished ones
    GAMES.forEach((q, i) => { const c = gx + gw / 2 + (i - 1.5) * (dotH + (f.big ? 26 : 12)); if (i === goal) { cx.beginPath(); cx.arc(c, gy + pad + dotH / 2, dotH * 0.62, 0, 7); cx.fillStyle = '#ffe08a'; cx.fill(); }
      art(cx, q, c - dotH / 2, gy + pad, dotH, dotH, L.done(q) <= at && i !== goal); if (L.done(q) > at) L.tick(cx, c + dotH * 0.34, gy + pad + dotH * 0.8, dotH * 0.2); hits.push({ id: 'goal', n: i, x: c - dotH * 0.62, y: gy + pad - 4, w: dotH * 1.24, h: dotH + 8 }); });
    const ay = gy + pad + dotH + (f.big ? 10 : 4), ph = gy + gh - pad - play - ay - 6, sy2 = gy + pad + (dotH + th - f.a) / 2;
    side(cx, -1, gx + pad, sy2, f.a, 'page'); side(cx, 1, gx + gw - pad - f.a, sy2, f.a, 'page');
    const ix = gx + pad, iw = gw - pad * 2;
    L.text(cx, L.GAMES[g].title, gx + gw / 2, ay + th * 0.5, th * 0.86, INK, gw - (pad + f.a + 6) * 2);
    const run = ((host.ex().levelsE || {}).runs || {})[g] || {}, list = L.faces(g, at + 1), r = run[at + 1] || {};
    cx.save(); if (dark) cx.globalAlpha = 0.45;
    L.tokens(cx, list, ix, ay + th, iw, Math.max(10, Math.min(ph - th, f.big ? 190 : 120, iw / list.length * 0.42)), fin ? list.map((k) => k.n) : list.map((k) => L.haveOf(g, r, k))); cx.restore();
    if (dark) L.lock(cx, gx + gw / 2, ay + th + (ph - th) * 0.4, f.big ? 30 : 20);
    const b = 1 + 0.012 * Math.sin(t * 5), pw = Math.min(gw - pad * 2, f.big ? 420 : 300);
    cx.save(); cx.translate(gx + gw / 2, 0); cx.scale(b, 1); cx.translate(-gx - gw / 2, 0);
    btn(cx, 'play', gx + (gw - pw) / 2, gy + gh - pad - play, pw, play, GREEN, (x, y, w, h) => {
      if (dark) { art(cx, 'run', x + w * 0.05, y + h * 0.08, h * 0.84, h * 0.84); L.text(cx, host.next ? host.next() : 'Play', x + w * 0.6, y + h / 2 + 2, h * 0.5, INK, w * 0.68); return; }
      cx.beginPath(); cx.moveTo(x + w * 0.24, y + h * 0.24); cx.lineTo(x + w * 0.24 + h * 0.46, y + h / 2); cx.lineTo(x + w * 0.24, y + h * 0.76); cx.closePath(); cx.fillStyle = CREAM; cx.fill(); cx.strokeStyle = LINE; cx.lineWidth = 3; cx.lineJoin = 'round'; cx.stroke();
      L.text(cx, 'Play', x + w * 0.62, y + h / 2 + 2, h * 0.56, INK);
    }, { game: g, level: at + 1 }); cx.restore();
    const mw = Math.min(gw, f.big ? 340 : 240);
    btn(cx, 'badges', gx + (gw - mw) / 2, gy + gh + 10, mw, bh, '#ffe08a', (x, y, w, h) => { cup(cx, x + 8, y + 4, h * 0.9, h - 8, 'gold', 1, 'run'); L.text(cx, 'My badges', x + w * 0.57, y + h / 2 + 1, h * 0.46, INK, w * 0.68); });
  }
  /** The trophies she already knows, at any size. */
  function cup(cx, x, y, w, h, tr, earned, icon, under) {
    const k = Math.min(w / 92, h / 172); cx.save(); cx.translate(x + (w - 92 * k) / 2, y + (h - 172 * k) / 2); cx.scale(k, k);
    cx.textBaseline = 'middle'; cx.textAlign = 'center'; host.cup(0, 0, 92, 172, tr, icon, earned);
    if (!earned) { cx.globalAlpha = 0.62; cx.fillStyle = under || CREAM; cx.fillRect(0, -1, 92, 160); } cx.restore();
  }

  /** Every badge, one at a time: the seven trophy sets, then the four level awards. */
  function pages() {
    return host.badges().map((b) => ({ b, title: b.title })).concat(GAMES.map((g) => ({ g, title: L.GAMES[g].title })));
  }
  function show(n) {
    const all = pages(); badge = (n + all.length) % all.length;
    const b = all[badge].b; tier = b ? Math.max(0, b.tiers.filter((q) => q.earned).length - 1) : 0;
  }
  function drawBadges(cx, v) {
    const f = frame(v), P = pages()[badge], w = Math.min(v.W - f.m * 2, 760), x = (v.W - w) / 2, th = f.big ? 56 : f.low ? 34 : 44, bh = f.big ? 66 : 44;
    const h = f.bot - f.top - bh - 12, y = f.top; L.box(cx, x, y, w, h, 16, CREAM, LINE, 3.4);
    const nh = !P.b || f.low ? 0 : f.big ? 130 : 92, lab = f.big ? 48 : f.low ? 26 : 38, cy = y + th, ch = h - th - nh - lab - 12, slip = slide * 60, ix = x + f.a + 20, iw = w - (f.a + 20) * 2;
    const heads = () => { L.text(cx, P.title, x + w / 2, y + th * 0.62, th * 0.7, INK, w - 30); side(cx, -1, x + 10, cy + ch / 2 - f.a / 2, f.a, 'flip'); side(cx, 1, x + w - 10 - f.a, cy + ch / 2 - f.a / 2, f.a, 'flip'); };
    if (P.g) {
      const e = L.done(P.g) >= 3; art(cx, P.g, ix + slip, cy, iw, ch, !e);
      if (e) L.tick(cx, x + w / 2 + Math.min(iw, ch) * 0.36, cy + ch * 0.82, f.big ? 28 : 18);
      L.text(cx, 'Level 3', x + w / 2, cy + ch + lab * 0.5, lab * 0.62, INK); heads();
    } else {
      // Sideways phone: the trophy on the left, its three sizes on the right
      const q = P.b.tiers[tier], ic = ICON[P.b.icon] || 'run', bw = f.low ? iw * 0.42 : iw, bh2 = f.low ? h - th - 8 : ch, mid = ix + bw / 2, k = Math.min(bw, bh2 * 0.535);
      cx.save(); cx.beginPath(); cx.rect(x + 3, y + 3, w - 6, h - 6); cx.clip(); cup(cx, ix + slip, cy, bw, bh2, q.tier, q.earned, ic); cx.restore(); heads();
      if (q.earned) L.tick(cx, mid + k * 0.5, cy + bh2 * 0.62, f.big ? 28 : 16);
      const rc = f.low ? ix + bw + (iw - bw) / 2 : x + w / 2, s = f.low ? Math.min(96, h - th - lab - 26) : nh - 6, gap = f.big ? 34 : f.low ? 8 : 18, ty = f.low ? cy + lab + 14 : y + h - nh - 2;
      L.text(cx, Math.min(q.have, q.need) + ' / ' + q.need, rc, f.low ? cy + lab * 0.5 + 6 : cy + ch + lab * 0.5, lab * (f.low ? 0.95 : 0.7), INK);
      P.b.tiers.forEach((q2, i) => { const c = rc + (i - 1) * (s + gap);
        if (i === tier) L.box(cx, c - s / 2, ty, s, s, 12, '#ffe08a', LINE, 2.6);
        cup(cx, c - s / 2 + 4, ty + 3, s - 8, s - 6, q2.tier, q2.earned, ic, i === tier ? '#ffe08a' : CREAM); if (q2.earned) L.tick(cx, c + s * 0.34, ty + s * 0.82, s * 0.13);
        hits.push({ id: 'tier', n: i, x: c - s / 2 - 3, y: ty, w: s + 6, h: s }); });
    }
    // A badge she can still earn has its own way there: the game that gives it
    const to = P.g ? (L.done(P.g) >= 3 ? '' : P.g) : (P.b.tiers.every((q) => q.earned) ? '' : GO[P.b.icon]);
    const mw = Math.min(to ? (w - 12) / 2 : w, f.big ? 320 : 220), bx = x + (w - (to ? mw * 2 + 12 : mw)) / 2;
    if (to) btn(cx, 'go', bx + mw + 12, y + h + 10, mw, bh, GREEN, (a, b, c, d) => {
      cx.beginPath(); cx.moveTo(a + c * 0.2, b + d * 0.24); cx.lineTo(a + c * 0.2 + d * 0.46, b + d / 2); cx.lineTo(a + c * 0.2, b + d * 0.76); cx.closePath(); cx.fillStyle = CREAM; cx.fill(); cx.strokeStyle = LINE; cx.lineWidth = 3; cx.lineJoin = 'round'; cx.stroke();
      L.text(cx, 'Play', a + c * 0.62, b + d / 2 + 1, d * 0.52, INK, c * 0.5);
    }, { game: to });
    btn(cx, 'back', bx, y + h + 10, mw, bh, '#ffe08a', (a, b, c, d) => { art(cx, AWARDS[now()].id, a + 8, b + 4, d, d - 8); L.text(cx, 'My level', a + c * 0.58, b + d / 2 + 1, d * 0.46, INK, c * 0.6); });
  }
  const GO = { flower: 'run', seed: 'greenhouse', butterfly: 'butterflies', color: 'color', bouquet: 'market', honey: 'hive', bug: 'bugbook' };
  const ICON = { flower: 'run', seed: 'nursery', butterfly: 'butter', color: 'color', bouquet: 'market', honey: 'hive', bug: 'bugs' };

  /** True when the touch was for this page. */
  function press(p) {
    const h = hits.slice().reverse().find((r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h);
    if (!h) return false;
    if (h.id === 'play') { host.tap(); host.play(h.game, h.level); return true; }
    if (h.id === 'go' && host.go) { host.tap(); host.go(h.game); return true; }
    host.tap();
    if (h.id === 'move') { at = Math.max(0, Math.min(2, at + h.dir)); slide = h.dir; pickGoal(); }
    else if (h.id === 'page') goal = (goal + h.dir + 4) % 4;
    else if (h.id === 'goal') goal = h.n;
    else if (h.id === 'badges') { page = 'badges'; show(0); }
    else if (h.id === 'flip') { slide = h.dir; show(badge + h.dir); }
    else if (h.id === 'tier') tier = h.n;
    else if (h.id === 'back') { page = 'levels'; at = now(); pickGoal(); }
    return true;
  }
  return { AWARDS, bind: (h) => { host = h; }, on: () => !!host, open, draw, press, awards, has, now,
    peek: () => ({ page, at, goal: GAMES[goal], badge, tier, hits: hits.map((h) => ({ ...h })), seen: host && Object.keys(store().seen) }) };
})();
if (typeof window !== 'undefined') window.HGAchieveE = HGAchieveE;
