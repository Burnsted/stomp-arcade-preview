'use strict';
/**
 * World 1 Bug Book: twelve bugs, twelve colors, at least one at each of the seven stops.
 * What she has found is read from her saved game, so nothing found before is ever lost.
 *
 *   HGBugs1.sync(extras)                    -> bugs found since last time ([] the first time an old save is seen)
 *   HGBugs1.count(extras)  .TOTAL (12)      -> for "Bugs N / 12" and the gate
 *   HGBugs1.has(extras, id) .list(extras)   -> [{ id, name, stop, fact, found, have, need }]
 *   HGBugs1.draw(cx, box, extras, { place(stopId, x, y, w, h), t })   the book page, inside any box
 *   HGBugs1.press(x, y)                     -> 'open' | 'close' | null
 *   HGBugs1.close()  .update(dt)  .drawBanner(cx, W, top)              "New bug!" sign after a find
 */
const HGBugs1 = (() => {
  const n = (v) => v | 0, len = (v) => (Array.isArray(v) ? v.length : 0);
  const met = (k) => (ex) => n((ex.bugs || {})[k]), flew = (k) => (ex) => ((ex.discoveredButterflies || {})[k] ? 1 : 0);
  const did = (ex, stop) => ((ex.journeyDone || {})[stop] ? 1 : 0);
  // id, name, stop, how many times, how to count it from her save, the fact, soft card color
  const BUGS = [
    ['ladybug', 'Ladybug', 'run', 1, met('ladybug'), 'Birds think her spots taste yucky!', '#ffe0d8'],
    ['grasshopper', 'Grasshopper', 'run', 1, met('grasshopper'), 'It sings by rubbing its legs!', '#e2f4cc'],
    ['rolypoly', 'Roly-Poly', 'greenhouse', 1, (ex) => Math.max(n(ex.ghBlooms), did(ex, 'greenhouse')), 'It rolls up into a tiny ball!', '#e6ebf2'],
    ['woollybear', 'Woolly Bear', 'greenhouse', 6, (ex) => n(ex.ghBlooms), 'This fuzzy one turns into a moth!', '#f2dfca'],
    ['monarch', 'Monarch', 'butterflies', 1, flew('monarch'), 'It flies all the way to Mexico!', '#ffe4c4'],
    ['morpho', 'Blue Morpho', 'butterflies', 1, flew('morpho'), 'Its wings shine like the sky!', '#d8ecff'],
    ['swallowtail', 'Swallowtail', 'butterflies', 1, flew('swallowtail'), 'Its wings have two little tails!', '#fff4bc'],
    ['meadow', 'Teal Meadow', 'butterflies', 1, flew('meadow'), 'Butterflies taste with their feet!', '#d2f4ec'],
    ['honeybee', 'Honey Bee', 'hive', 1, (ex) => Math.max(met('bee')(ex), n(ex.hiveWins), did(ex, 'hive')), 'Bees dance to tell their friends where flowers are!', '#ffeab8'],
    ['emperor', 'Purple Emperor', 'color', 2, (ex) => len(ex.cbnDone), 'It lives way up in the treetops!', '#ecdcff'],
    ['cabbage', 'Cabbage White', 'market', 3, (ex) => Math.max(n((ex.stats || {}).sales), did(ex, 'market')), 'Its babies munch on cabbage!', '#f8f6ea'],
    ['firefly', 'Firefly', 'night', 1, (ex) => Math.max(n(((ex.worlds || {}).wins || {}).night), did(ex, 'night')), 'It blinks its light to say hello!', '#dce2fa']
  ].map((b) => ({ id: b[0], name: b[1], stop: b[2], need: b[3], count: b[4], fact: b[5], tint: b[6] }));
  const TOTAL = BUGS.length, WHERE = { run: 'Flowers', greenhouse: 'Greenhouse', butterflies: 'Butterflies', hive: 'Bees', color: 'Colors', market: 'Market', night: 'Fireflies' };
  const INK = '#2a2218', SOFT = '#5a4030', GREEN = '#2a6a38';
  const ART = {}, DARK = {};
  let open = null, cells = [], closeHit = null, card = null, news = [], sign = null;

  const kept = (ex) => (ex && ex.bugs1) || {};
  const have = (ex, b) => Math.min(b.need, Math.max(0, b.count(ex || {})));
  const got = (ex, b) => !!kept(ex)[b.id] || have(ex, b) >= b.need;
  const byId = (id) => BUGS.find((b) => b.id === id);
  const has = (ex, id) => { const b = byId(id); return !!b && got(ex, b); };
  const count = (ex) => BUGS.filter((b) => got(ex, b)).length;
  const list = (ex) => BUGS.map((b) => ({ id: b.id, name: b.name, stop: b.stop, fact: b.fact, need: b.need, have: got(ex, b) ? b.need : have(ex, b), found: got(ex, b) }));
  /** Write newly found bugs into her save. Bugs an older save already earned go in quietly. */
  function sync(ex) {
    if (!ex) return [];
    const first = !ex.bugs1 || typeof ex.bugs1 !== 'object', fresh = [];
    if (first) ex.bugs1 = {};
    BUGS.forEach((b) => { if (!ex.bugs1[b.id] && have(ex, b) >= b.need) { ex.bugs1[b.id] = 1; fresh.push({ id: b.id, name: b.name, stop: b.stop }); } });
    const quiet = first && fresh.length > 1;
    if (!quiet) news = news.concat(fresh.filter((b) => b.stop !== 'butterflies'));   // Butterfly Catch already says "New: ...!" itself
    return quiet ? [] : fresh;
  }

  /* ---------- pictures ---------- */
  function art(id) {
    if (!ART[id]) { const im = ART[id] = new Image(); im.src = './assets/bugs-w1/' + id + '.webp'; }
    return ART[id].complete && ART[id].naturalWidth ? ART[id] : null;
  }
  const load = () => BUGS.forEach((b) => art(b.id));
  const ready = () => BUGS.every((b) => art(b.id));
  /** The same picture as one soft shadow, made once. */
  function shadow(id) {
    const im = art(id); if (!im) return null;
    if (!DARK[id]) {
      const c = DARK[id] = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
      const g = c.getContext('2d'); g.drawImage(im, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#b5a68f'; g.fillRect(0, 0, c.width, c.height);
    }
    return DARK[id];
  }
  function tinted(id, rgba) {
    const im = art(id); if (!im) return null;
    const key = id + ':hue';
    if (!DARK[key]) {
      const c = DARK[key] = document.createElement('canvas');
      c.width = im.naturalWidth; c.height = im.naturalHeight;
      const g = c.getContext('2d');
      g.drawImage(im, 0, 0);
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = rgba;
      g.fillRect(0, 0, c.width, c.height);
    }
    return DARK[key];
  }
  function drawBug(cx, id, x, y, size, found) {
    let im = found === false ? shadow(id) : art(id);
    // Morpho (sky blue) vs Meadow (teal) looked alike at small size — nudge hues apart
    if (found !== false && id === 'morpho') im = tinted(id, 'rgba(50,120,255,0.35)') || im;
    if (found !== false && id === 'meadow') im = tinted(id, 'rgba(0,170,140,0.38)') || im;
    if (!im) return false;
    cx.drawImage(im, x - size / 2, y - size / 2, size, size); return true;
  }
  function box(cx, x, y, w, h, r, fill, line, ink) {
    cx.beginPath(); if (cx.roundRect) cx.roundRect(x, y, w, h, r); else cx.rect(x, y, w, h);
    cx.fillStyle = fill; cx.fill(); if (line) { cx.strokeStyle = ink || INK; cx.lineWidth = line; cx.stroke(); }
  }
  function say(cx, s, x, y, px, color, fit) {
    const font = (p) => { cx.font = '800 ' + p + 'px Fredoka, system-ui, sans-serif'; };
    cx.textAlign = 'center'; cx.textBaseline = 'middle'; font(px);
    const w = cx.measureText(s).width; if (fit && w > fit) font(Math.max(9, px * fit / w));
    cx.fillStyle = color || INK; cx.fillText(s, x, y);
  }
  function lines(cx, s, px, fit) {
    cx.font = '800 ' + px + 'px Fredoka, system-ui, sans-serif';
    const out = ['']; s.split(' ').forEach((w) => { const t = (out[out.length - 1] + ' ' + w).trim(); if (out[out.length - 1] && cx.measureText(t).width > fit) out.push(w); else out[out.length - 1] = t; }); return out;
  }
  function place(cx, host, stop, x, y, r) {
    if (!host || !host.place) return;
    cx.save(); cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fillStyle = '#fff8e7'; cx.fill(); cx.save(); cx.clip();
    try { host.place(stop, x - r, y - r, r * 2, r * 2); } catch (e) {}
    cx.restore(); cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.strokeStyle = INK; cx.lineWidth = 2; cx.stroke(); cx.restore();
  }

  /* ---------- the page ---------- */
  function draw(cx, b, ex, host) {
    load(); cells = []; closeHit = null; card = null;
    const wide = b.w > b.h * 1.15, cols = wide ? (b.h < 300 ? 6 : 4) : 3, rows = Math.ceil(TOTAL / cols), gap = Math.max(6, Math.min(b.w, b.h) * 0.016);
    const cw = (b.w - gap * (cols - 1)) / cols, ch = (b.h - gap * (rows - 1)) / rows, px = Math.max(12, Math.min(20, ch * 0.15, cw * 0.13));
    cx.save();
    BUGS.forEach((q, i) => {
      const x = b.x + (i % cols) * (cw + gap), y = b.y + ((i / cols) | 0) * (ch + gap), on = got(ex, q);
      const room = ch - px * 1.7 - 6, s = Math.min(room, cw * 0.86);
      box(cx, x, y, cw, ch, 10, on ? q.tint : '#efe7d8', 2.2);
      drawBug(cx, q.id, x + cw * (on ? 0.5 : 0.44), y + 4 + room * (on ? 0.5 : 0.56), s * (on ? 1 : 0.86), on);
      if (on) say(cx, q.name, x + cw / 2, y + ch - px * 0.95, px, INK, cw - 12);
      else { const h = have(ex, q); say(cx, q.need > 1 ? h + ' / ' + q.need : '?', x + cw / 2, y + ch - px * 0.95, px, SOFT); const r = Math.min(24, room * 0.2, cw * 0.17); place(cx, host, q.stop, x + cw - r - 6, y + r + 6, r); }
      cells.push({ id: q.id, x, y, w: cw, h: ch });
    });
    const q = open && byId(open);
    if (q) {
      const on = got(ex, q), w = Math.min(b.w - 16, 440), h = Math.min(b.h - 8, w * 1.02), x = b.x + (b.w - w) / 2, y = b.y + (b.h - h) / 2, f = Math.max(15, h * 0.056);
      cx.fillStyle = 'rgba(42,34,24,0.45)'; cx.fillRect(b.x - 6, b.y - 6, b.w + 12, b.h + 12);
      box(cx, x, y, w, h, 14, on ? q.tint : '#f6eede', 3);
      const bob = Math.sin((host && host.t || 0) * 2.4) * h * 0.012;
      drawBug(cx, q.id, x + w * (on ? 0.5 : 0.36), y + h * 0.31 + bob, h * (on ? 0.5 : 0.42), on);
      if (!on) place(cx, host, q.stop, x + w * 0.74, y + h * 0.3, h * 0.15);
      say(cx, on ? q.name : (WHERE[q.stop] || ''), x + w / 2, y + h * 0.63, f * 1.5, INK, w - 40);
      const text = on ? q.fact : (q.need > 1 ? 'Look here! ' + have(ex, q) + ' / ' + q.need : 'Look here!'), ls = lines(cx, text, f, w - 44);
      ls.forEach((s, i) => say(cx, s, x + w / 2, y + h * 0.735 + (i - (ls.length - 1) / 2) * f * 1.2, f, on ? GREEN : SOFT, w - 30));
      const bw = Math.min(170, w * 0.5), bh = Math.max(46, h * 0.13); closeHit = { x: x + (w - bw) / 2, y: y + h - bh - h * 0.03, w: bw, h: bh }; card = { x, y, w, h };
      box(cx, closeHit.x, closeHit.y, bw, bh, 9, '#ffcf3d', 2.6); say(cx, 'Yay!', x + w / 2, closeHit.y + bh / 2 + 1, f * 1.25);
      if (!on) { box(cx, closeHit.x, closeHit.y, bw, bh, 9, '#ffcf3d', 2.6); say(cx, 'OK', x + w / 2, closeHit.y + bh / 2 + 1, f * 1.25); }
    }
    cx.restore();
  }
  const inside = (r, x, y) => !!r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  function press(x, y) {
    if (open) { if (inside(closeHit, x, y) || !inside(card, x, y)) { open = null; return 'close'; } return null; }
    const c = cells.find((q) => inside(q, x, y)); if (!c) return null;
    open = c.id; return 'open';
  }

  /* ---------- "New bug!" sign: shows by itself for a moment, never stops her game ---------- */
  function update(dt) {
    if (sign) { sign.t += dt; if (sign.t > 3.2) sign = null; }
    if (!sign && news.length) { sign = { bug: news.shift(), t: 0 }; art(sign.bug.id); }
  }
  /** A small sign that rises at the bottom edge and goes away by itself. */
  function drawBanner(cx, W, bottom, high) {
    if (!sign) return false;
    const h = high || 84, w = Math.min(W - 28, h * 4.6), slide = Math.min(1, sign.t / 0.25, (3.2 - sign.t) / 0.25), x = Math.max(8, Math.min((W - w) / 2, W - 78 - w)), y = bottom - h + (1 - slide) * (h + 20), q = byId(sign.bug.id);
    cx.save(); box(cx, x, y, w, h, 12, q.tint, 3);
    drawBug(cx, q.id, x + h * 0.56, y + h / 2, h * 0.86 * (1 + Math.sin(sign.t * 8) * 0.04), true);
    say(cx, 'New bug!', x + h + (w - h) / 2, y + h * 0.29, h * 0.24, GREEN); say(cx, q.name, x + h + (w - h) / 2, y + h * 0.67, h * 0.32, INK, w - h - 24);
    cx.restore(); return true;
  }
  return { TOTAL, BUGS: BUGS.map((b) => b.id), WHERE, sync, count, has, list, load, ready, drawBug, draw, press, close: () => { open = null; }, update, drawBanner, peek: () => ({ open, cells, close: closeHit, sign: sign && sign.bug.id, waiting: news.length }) };
})();
window.HGBugs1 = HGBugs1;
