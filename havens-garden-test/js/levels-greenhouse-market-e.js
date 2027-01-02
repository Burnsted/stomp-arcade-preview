'use strict';
/**
 * Level 1, 2, 3 inside a game (Batch E): one picture-led level screen, one goal bar
 * while she plays, one finish card. The four games share it; this file also holds
 * the levels of the Greenhouse and the Market. Butterflies and Bees add theirs in
 * js/levels-butterflies-bees-e.js.
 *
 * game.js talks to it through a few hooks: bind, open, update, draw, press, event.
 * Everything it remembers is in her save under extras.levelsE:
 *   done { greenhouse: 0..3, ... }  runs { greenhouse: { 1: { daisy: 2 } } }  seen { greenhouse: 1 }
 */
const HGLevelsE = (() => {
  const FONT = 'px Fredoka, system-ui, sans-serif';
  const INK = '#3a2412', LINE = '#5a4030', CREAM = '#fff8e7', GREEN = '#5ecf7a', GOLD = '#ffd84a';
  const TILE = ['#c8eca0', '#ffe078', '#b0dcfa'];
  const FINISH_WAIT = 1.1;    // seconds to see the last flower land before the card
  const GAMES = {};
  let host = null;
  let cur = null;             // { game, level, run } while a level is played
  let phase = '';             // '' | 'levels' | 'help' | 'finish' | 'again'
  let shown = '';             // the game a card belongs to
  let demo = 0, t = 0, clock = 0, wait = 0, lockedN = 0, lockedT = 0, pop = 0, popKey = '', errand = '', errandN = 1, card = null;
  let hits = [], slots = [], coins0 = 0;

  /* ---------- pictures: approved art already in the game, small copies, loaded when first needed ---------- */
  const pics = {};
  function pic(name) {
    let p = pics[name];
    if (!p) { p = pics[name] = new Image(); p.src = 'assets/levels-e/' + name + '.webp'; }
    const worn = window.HGDresses && HGDresses.dressed ? HGDresses.dressed(p) : p; // asked for early, so the card never opens in pink
    return p.complete && p.naturalWidth ? worn : null;
  }
  function draw1(cx, name, x, y, w, h) {
    const im = pic(name);
    if (!im) return;
    const k = Math.min(w / im.naturalWidth, h / im.naturalHeight), iw = im.naturalWidth * k, ih = im.naturalHeight * k;
    cx.drawImage(im, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
  }

  /* ---------- what she has done ---------- */
  function store() {
    const ex = host.ex();
    let s = ex.levelsE;
    if (!s || typeof s !== 'object') {
      s = ex.levelsE = { v: 1, done: {}, runs: {}, seen: {}, at: null };
    }
    ['done', 'runs', 'seen'].forEach((k) => { if (!s[k] || typeof s[k] !== 'object') s[k] = {}; });
    // Older saves: what she did before levels existed counts once, and never goes down
    Object.keys(GAMES).forEach((g) => {
      if (s.done[g] == null) s.done[g] = Math.max(0, Math.min(3, GAMES[g].fromSave(ex) | 0));
    });
    return s;
  }
  const done = (g) => (host && GAMES[g] ? store().done[g] | 0 : 0);
  const nextLevel = (g) => Math.min(3, done(g) + 1);
  const isOpen = (g, n) => n <= done(g) + 1;
  const goals = (g, n) => GAMES[g].levels[n - 1];
  /** The same goal as it is shown on cards and in the bar, where a game draws it its own way. */
  const faces = (g, n) => (GAMES[g].tiles || GAMES[g].levels)[n - 1];
  const barList = (g, n) => (GAMES[g].bars || GAMES[g].levels)[n - 1];
  function runOf(g, n) {
    const r = store().runs;
    if (!r[g]) r[g] = {};
    if (!r[g][n]) r[g][n] = {};
    return r[g][n];
  }
  /** What counts: what the game itself counted, or what she has picked, sold and filled. */
  const haveOf = (g, run, tok) => Math.min(tok.n, GAMES[g].have ? GAMES[g].have(run, tok) : (run[tok.key] | 0));
  /** What the strip shows while she plays (a bloomed flower already moves the number; the check comes when it is picked). */
  const stripOf = (g, run, tok) => (GAMES[g].shown ? Math.min(tok.n, GAMES[g].shown(run, tok)) : haveOf(g, run, tok));
  const complete = (g, n, run) => goals(g, n).every((tok) => haveOf(g, run, tok) >= tok.n);

  /* ---------- opening and closing ---------- */
  function on(g) { return !!(host && GAMES[g]); }
  /** She opened one of the games. True: the level screen (or her running level) takes it from here. */
  function open(g) {
    if (!on(g)) return false;
    if (cur && cur.game === g) return true;              // back through the garden door, still in her level
    const s = store();
    if (errand && errand !== g && s.seen[g]) { play(g, nextLevel(g)); return true; }   // sent here to fetch something
    if (errand === g) { errand = ''; play(g, errandN); return true; }
    cur = null; shown = g; phase = 'levels'; demo = s.seen[g] ? 0 : 1; t = 0; lockedT = 0; wait = 0;
    GAMES[g].warm.forEach(pic);
    return true;
  }
  /** The page was closed in the middle of a level: straight back into it. */
  function resume(g) {
    if (!on(g)) return false;
    const at = store().at;
    if (at && at.g === g && isOpen(g, at.n)) { play(g, at.n); return true; }
    return open(g);
  }
  function play(g, n) {
    const s = store();
    s.seen[g] = 1; s.at = { g, n };
    cur = { game: g, level: n, run: runOf(g, n) };
    phase = ''; shown = g; t = 0; wait = 0; card = null; popKey = ''; pop = 0; coins0 = host.coins();
    GAMES[g].warm.forEach(pic);
    if (GAMES[g].begin) GAMES[g].begin(host, n, cur.run);
    host.persist('level-start');
    if (complete(g, n, cur.run)) { cur.run = store().runs[g][n] = {}; }
  }
  function leave() { cur = null; phase = ''; shown = ''; card = null; wait = 0; slots = []; }

  /** Something she did that counts: keys are names of goals, by = -1 takes one back. */
  function event(g, keys, by) {
    if (!cur || cur.game !== g || wait > 0) return;
    const run = cur.run, before = goals(g, cur.level).map((k) => haveOf(g, run, k));
    keys.forEach((k) => { run[k] = Math.max(0, (run[k] | 0) + (by || 1)); });
    goals(g, cur.level).forEach((k, i) => { if (haveOf(g, run, k) > before[i]) { pop = 0.6; popKey = k.key; } });
    check();
  }
  /** Saved the moment the goal is met; the card follows once she has seen it happen. */
  function check() {
    if (!cur || wait > 0 || !complete(cur.game, cur.level, cur.run)) return false;
    const s = store(), g = cur.game, n = cur.level, first = (s.done[g] | 0) < n;
    s.done[g] = Math.max(s.done[g] | 0, n);
    if (s.runs[g]) delete s.runs[g][n];
    s.at = null;
    card = { game: g, level: n, first, coins: 0 };
    wait = FINISH_WAIT;
    host.persist('level-done');
    return true;
  }
  /** Games that count for themselves: copy their count into her save, and say when they are done. */
  function sync(g) { if (cur && cur.game === g && !wait && !phase) GAMES[g].tick(host); }
  function finish(g) { sync(g); return check(); }
  /** Caught by the spider: same level again, no prize. */
  function failed(g) {
    if (!cur || cur.game !== g) return false;
    const n = cur.level;
    store().runs[g][n] = {};
    card = { game: g, level: n, lost: 1 };
    phase = 'again'; t = 0; host.persist('level-again');
    return true;
  }

  /** Moves the cards on. True while a card is up and the game below should stand still. */
  function update(dt) {
    if (!host) return false;
    clock += dt; t += dt; pop = Math.max(0, pop - dt); lockedT = Math.max(0, lockedT - dt);
    const at = host.scene();
    if (at === 'menu') errand = '';
    if ((cur && at !== cur.game) || (!cur && phase && at !== shown)) { leave(); return false; }
    if (cur && !phase && !wait && GAMES[cur.game].tick && !host.busy()) GAMES[cur.game].tick(host);
    if (wait > 0 && !phase && !host.busy()) {
      wait -= dt;
      if (wait <= 0) {
        phase = 'finish'; t = 0;
        card.coins = Math.max(0, host.coins() - coins0);
        card.medals = host.trophies();
        card.awards = window.HGAchieveE && HGAchieveE.on() ? HGAchieveE.awards(card.game, card.level) : [];
        host.win();
      }
    }
    return !!phase;
  }
  const active = () => !!phase;
  const playing = (g) => !!(cur && (!g || cur.game === g));
  /** Trophies wait for the finish card, so two cards never lie on each other. */
  const holds = () => !!(cur || phase);

  /* ---------- touches ---------- */
  function press(p) {
    if (!phase) return false;
    const h = hits.slice().reverse().find((r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h);
    if (!h) return true;
    if (h.level) {
      if (!isOpen(shown, h.level)) { lockedN = h.level; lockedT = 2.6; host.no(); return true; }
      host.tap(); play(shown, h.level); return true;
    }
    host.tap();
    if (h.id === 'help') { demo = demo ? 0 : 1; t = 0; }
    else if (h.id === 'play') { phase = ''; t = 0; }
    else if (h.id === 'levels') { const g = shown; cur = null; card = null; shown = g; phase = 'levels'; demo = 0; t = 0; }
    else if (h.id === 'again') play(shown, card.level);
    else if (h.id === 'place') { const to = GAMES[shown].place.id; leave(); host.go(to); }
    else if (h.id === 'market') { leave(); host.go('market'); }
    return true;
  }
  /** The "?" while she plays: the same pictures again. */
  function help() {
    if (!cur || phase || wait > 0) return false;
    phase = 'help'; t = 0; shown = cur.game; host.tap();
    return true;
  }

  /* ---------- drawing ---------- */
  function box(cx, x, y, w, h, r, fill, line, lw) {
    cx.beginPath(); cx.roundRect(x, y, w, h, r);
    if (fill) { cx.fillStyle = fill; cx.fill(); }
    if (line) { cx.strokeStyle = line; cx.lineWidth = lw || 2.6; cx.stroke(); }
  }
  function text(cx, s, x, y, size, color, max, align) {
    cx.font = '800 ' + size + FONT;
    if (max) { const w = cx.measureText(s).width; if (w > max) cx.font = '800 ' + size * max / w + FONT; }
    cx.fillStyle = color || INK; cx.textAlign = align || 'center'; cx.textBaseline = 'middle';
    cx.fillText(s, x, y);
  }
  function tick(cx, x, y, r) {
    cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fillStyle = '#58b947'; cx.fill(); cx.strokeStyle = CREAM; cx.lineWidth = r * 0.2; cx.stroke();
    cx.beginPath(); cx.moveTo(x - r * 0.45, y); cx.lineTo(x - r * 0.1, y + r * 0.4); cx.lineTo(x + r * 0.5, y - r * 0.35);
    cx.lineWidth = r * 0.26; cx.lineCap = 'round'; cx.lineJoin = 'round'; cx.stroke();
  }
  function lock(cx, x, y, r) {
    cx.save(); cx.lineJoin = 'round'; cx.strokeStyle = LINE;
    cx.lineWidth = r * 0.26; cx.beginPath(); cx.arc(x, y - r * 0.2, r * 0.48, Math.PI, 0); cx.lineTo(x + r * 0.48, y + r * 0.1); cx.moveTo(x - r * 0.48, y - r * 0.2); cx.lineTo(x - r * 0.48, y + r * 0.1); cx.stroke();
    box(cx, x - r * 0.78, y, r * 1.56, r * 1.15, r * 0.24, '#f2b632', LINE, Math.max(2, r * 0.12));
    cx.fillStyle = LINE; cx.beginPath(); cx.arc(x, y + r * 0.45, r * 0.17, 0, 7); cx.fill(); cx.fillRect(x - r * 0.07, y + r * 0.45, r * 0.14, r * 0.38);
    cx.restore();
  }
  /** Ted 212: irregular carved wood / crate silhouette — no perfect roundRect boxes. */
  function woodPlank(cx, x, y, w, h, tint) {
    const wob = Math.max(2.5, Math.min(7, h * 0.1));
    const path = () => {
      cx.beginPath();
      cx.moveTo(x + wob * 0.6, y + 1);
      cx.quadraticCurveTo(x + w * 0.22, y - wob * 0.65, x + w * 0.5, y + 0.5);
      cx.quadraticCurveTo(x + w * 0.78, y + wob * 0.8, x + w - wob * 0.4, y + 1);
      cx.quadraticCurveTo(x + w + wob * 0.3, y + h * 0.45, x + w - 1, y + h - wob * 0.3);
      cx.quadraticCurveTo(x + w * 0.68, y + h + wob * 0.55, x + w * 0.35, y + h - 0.5);
      cx.quadraticCurveTo(x + w * 0.12, y + h + wob * 0.3, x + wob * 0.4, y + h - 1);
      cx.quadraticCurveTo(x - wob * 0.35, y + h * 0.55, x + wob * 0.6, y + 1);
      cx.closePath();
    };
    const wood = cx.createLinearGradient(x, y, x + w * 0.2, y + h);
    wood.addColorStop(0, '#c08a50'); wood.addColorStop(0.45, '#a06a34'); wood.addColorStop(1, '#7a4a22');
    cx.fillStyle = wood; path(); cx.fill();
    cx.save(); path(); cx.clip();
    cx.strokeStyle = 'rgba(40,18,6,0.35)'; cx.lineWidth = 1.4;
    for (let i = 0; i < 5; i++) {
      const gy = y + 4 + i * ((h - 6) / 4);
      cx.beginPath(); cx.moveTo(x + 2, gy); cx.quadraticCurveTo(x + w * 0.5, gy + (i % 2 ? 2 : -2), x + w - 2, gy); cx.stroke();
    }
    // Vertical slats so level picks read as crates/boards
    cx.strokeStyle = 'rgba(30,12,4,0.22)';
    cx.beginPath();
    cx.moveTo(x + w * 0.33, y + 3); cx.lineTo(x + w * 0.33, y + h - 3);
    cx.moveTo(x + w * 0.66, y + 3); cx.lineTo(x + w * 0.66, y + h - 3);
    cx.stroke();
    if (tint) { cx.fillStyle = tint; cx.fillRect(x + 2, y + 2, w - 4, h - 4); }
    cx.fillStyle = 'rgba(255,220,160,0.2)'; cx.fillRect(x + 3, y + 2, w - 6, Math.max(4, h * 0.22));
    cx.restore();
    cx.strokeStyle = LINE; cx.lineWidth = 2.8; path(); cx.stroke();
  }
  function button(cx, id, label, x, y, w, h, fill, size, extra) {
    const b = 1 + (id !== 'levels' && id !== 'place' && id !== 'market' ? 0.012 * Math.sin(clock * 5) : 0);
    cx.save(); cx.translate(x + w / 2, y + h / 2); cx.scale(b, b); cx.translate(-x - w / 2, -y - h / 2);
    // Ted 223: hanging sign / leaf / palette — irregular silhouettes (not wood rectangles)
    let hitBox = { x, y, w, h };
    if (window.HGPaintCards) {
      if (extra) {
        hitBox = HGPaintCards.drawHangSign(cx, x, y, w, h, ' ', { arrow: false });
        extra(x, y, w, h);
      } else if (id === 'levels' || /levels|later|home/i.test(label || '')) {
        hitBox = HGPaintCards.drawLeaf(cx, x, y, w, h, label || 'Levels');
      } else if (fill === '#ffe08a' || fill === '#ffd3a8' || fill === CREAM) {
        hitBox = HGPaintCards.drawSecondary(cx, x, y, w, h, label || id);
      } else {
        hitBox = HGPaintCards.drawPrimary(cx, x, y, w, h, label || id, fill);
      }
    } else {
      const tint = fill === GREEN ? 'rgba(70,160,70,0.28)'
        : fill === '#ffe08a' ? 'rgba(255,200,80,0.22)'
        : fill === '#ffd3a8' ? 'rgba(255,160,90,0.2)'
        : 'rgba(255,240,210,0.12)';
      woodPlank(cx, x, y, w, h, tint);
      if (extra) extra(x, y, w, h);
      else text(cx, label, x + w / 2, y + h / 2 + 1, size, INK, w - 16);
    }
    cx.restore();
    hits.push({ id, x: hitBox.x, y: hitBox.y, w: hitBox.w, h: hitBox.h });
  }
  function drawTok(cx, tok, x, y, w, h) {
    if (tok.draw) tok.draw(cx, x, y, w, h, clock); else draw1(cx, tok.art, x, y, w, h);
  }
  /** The goal as pictures, each with its number. have = how many so far, or null for the plain goal. */
  function tokens(cx, list, x, y, w, h, haves, real) {
    const each = Math.min(w / list.length, h * 2.3), x0 = x + (w - each * list.length) / 2;
    list.forEach((tok, i) => {
      const bx = x0 + i * each, got = haves ? haves[i] : 0, full = haves && (real ? real[i] : got) >= tok.n;
      const up = haves && pop > 0 && popKey === tok.key ? 1 + 0.3 * Math.sin((0.6 - pop) / 0.6 * Math.PI) : 1;
      const label = tok.look || tok.plain ? '' : haves ? got + ' / ' + tok.n : '' + tok.n;
      const size = Math.min(h * (haves ? 0.5 : 0.62), each * (haves ? 0.27 : 0.42));
      cx.font = '800 ' + size + FONT;
      const tw = full ? h * 0.5 : cx.measureText(label).width, ph = h * 0.92, pw = Math.min(ph * (tok.wide || 1), each - tw - 8);
      const left = bx + (each - pw - tw - 6) / 2;
      cx.save(); cx.translate(left + pw / 2, y + h / 2); cx.scale(up, up); if (tok.look && !full) cx.globalAlpha = 0.42; drawTok(cx, tok, -pw / 2, -ph / 2, pw, ph); cx.restore();
      if (full) tick(cx, left + pw + 6 + tw / 2, y + h / 2, h * 0.24);
      else text(cx, label, left + pw + 6 + tw / 2, y + h / 2 + 1, size, INK);
    });
  }

  /** One to three large pictures that show how it goes, and one short line. */
  function drawDemo(cx, g, x, y, w, h) {
    const G = GAMES[g], lh = Math.min(38, h * 0.24);
    woodPlank(cx, x, y, w, h, 'rgba(255,248,230,0.3)');
    text(cx, typeof G.line === 'function' ? G.line(t) : G.line, x + w / 2, y + h - lh * 0.62, Math.min(26, lh * 0.72), INK, w - 20);
    G.demo(cx, x + 10, y + 8, w - 20, h - lh - 10, t, { pic: (n, a, b, c, d) => draw1(cx, n, a, b, c, d), finger: host.finger, tick: (a, b, r) => tick(cx, a, b, r), arrow: (a, b, r) => arrow(cx, a, b, r) });
  }
  function arrow(cx, x, y, r) {
    cx.beginPath(); cx.moveTo(x - r * 0.5, y - r * 0.8); cx.lineTo(x + r * 0.6, y); cx.lineTo(x - r * 0.5, y + r * 0.8); cx.closePath();
    cx.fillStyle = '#ee9a2a'; cx.fill(); cx.strokeStyle = LINE; cx.lineWidth = 2; cx.lineJoin = 'round'; cx.stroke();
  }

  function drawLevels(cx, v) {
    // padT already clears the shared Home+menu banner A (Ted 3:01 — no play triangle)
    const G = GAMES[shown], top = v.padT + 8, bot = v.H - v.padB - 10, wide = v.W > v.H * 1.1, big = Math.min(v.W, v.H) >= 700;
    const m = big ? 28 : 14, th = wide && !big ? 34 : big ? 58 : 44;
    // Ted 221: painted scene behind the signs (blurred meadow / GH / market / …)
    if (host.levelScene) host.levelScene(shown); else host.pattern();
    text(cx, G.title, v.W / 2, top + th / 2, big ? 40 : th * 0.7, INK, v.W - 130);
    const q = big ? 54 : 44, qx = v.W - q - 12, qy = top + (th - q) / 2 + 2;
    cx.beginPath(); cx.arc(qx + q / 2, qy + q / 2, q / 2, 0, 7); cx.fillStyle = demo ? '#ffe89a' : CREAM; cx.fill(); cx.strokeStyle = LINE; cx.lineWidth = 2.4; cx.stroke();
    text(cx, '?', qx + q / 2, qy + q / 2 + 2, q * 0.6, INK);
    hits.push({ id: 'help', x: qx - 4, y: qy - 4, w: q + 8, h: q + 8 });

    const y0 = top + th + 8, room = Math.max(180, bot - y0), pw = v.W - (v.homeR || 0), inW = Math.min(pw - 2 * m, wide ? 1120 : 720), x0 = (pw - inW) / 2, // homeR: the floating Home's strip, sideways phones
      gap = big ? 20 : 12;
    let ly = y0, lh = room, lx = x0, lw = inW;
    if (demo) {
      if (wide && !big) { const dw = inW * 0.36; drawDemo(cx, shown, x0, y0, dw, room); lx = x0 + dw + gap; lw = inW - dw - gap; }
      else { const dh = Math.min(room * 0.36, big ? 340 : 230); drawDemo(cx, shown, x0, y0, inW, dh); ly = y0 + dh + gap; lh = Math.max(160, room - dh - gap); }
    }
    const now = nextLevel(shown), allDone = done(shown) >= 3;
    for (let n = 1; n <= 3; n++) {
      let bx, by, bw, bh;
      if (wide) {
        bw = (lw - gap * 2) / 3;
        bh = Math.max(120, Math.min(lh, bw * 1.15, big ? 430 : 999));
        bx = lx + (n - 1) * (bw + gap);
        by = ly + Math.max(0, (lh - bh) / 2);
      } else {
        // Never allow negative / hairline cards (Ted 189 — 187/188 upright squash)
        bh = Math.max(96, Math.min((lh - gap * 2) / 3, big ? 230 : 170));
        bw = lw;
        bx = lx;
        by = ly + Math.max(0, (lh - bh * 3 - gap * 2) / 2) + (n - 1) * (bh + gap);
      }
      drawLevel(cx, n, bx, by, bw, bh, wide, !allDone && n === now);
    }
  }
  /** Round wooden medallion with a carved level number (Ted 219 — no flat square tiles). */
  function woodMedallion(cx, cx0, cy0, r, label) {
    cx.save();
    cx.fillStyle = 'rgba(40,22,8,0.28)';
    cx.beginPath(); cx.ellipse(cx0 + 1.5, cy0 + 2.5, r * 0.95, r * 0.55, 0, 0, 7); cx.fill();
    const g = cx.createRadialGradient(cx0 - r * 0.25, cy0 - r * 0.3, r * 0.15, cx0, cy0, r);
    g.addColorStop(0, '#e2b878'); g.addColorStop(0.55, '#b07840'); g.addColorStop(1, '#6a3e18');
    cx.fillStyle = g; cx.beginPath(); cx.arc(cx0, cy0, r, 0, 7); cx.fill();
    cx.strokeStyle = '#4a2a12'; cx.lineWidth = Math.max(2, r * 0.12); cx.stroke();
    // Inner carved ring
    cx.strokeStyle = 'rgba(60,30,10,0.55)'; cx.lineWidth = Math.max(1.4, r * 0.08);
    cx.beginPath(); cx.arc(cx0, cy0, r * 0.72, 0, 7); cx.stroke();
    cx.strokeStyle = 'rgba(255,230,180,0.5)'; cx.lineWidth = Math.max(1.2, r * 0.06);
    cx.beginPath(); cx.arc(cx0, cy0, r * 0.78, -2.4, -0.4); cx.stroke();
    text(cx, '' + label, cx0, cy0 + r * 0.06, r * 1.15, '#2a1608');
    cx.restore();
  }
  /** Hanging garden signpost plank — notched top for rope, bowed sides (Ted 219). */
  function gardenSignPlank(cx, x, y, w, h, tint) {
    const notch = Math.max(10, Math.min(18, w * 0.05));
    const bow = Math.max(4, Math.min(10, h * 0.08));
    const path = () => {
      cx.beginPath();
      cx.moveTo(x + notch, y + 3);
      cx.quadraticCurveTo(x + w * 0.28, y - bow * 0.35, x + w * 0.5, y + 1);
      cx.quadraticCurveTo(x + w * 0.72, y + bow * 0.4, x + w - notch, y + 3);
      // right rope ear
      cx.quadraticCurveTo(x + w - 1, y + 8, x + w - 2, y + notch + 2);
      cx.quadraticCurveTo(x + w + bow * 0.45, y + h * 0.45, x + w - 3, y + h - bow);
      cx.quadraticCurveTo(x + w * 0.7, y + h + bow * 0.55, x + w * 0.5, y + h - 1);
      cx.quadraticCurveTo(x + w * 0.3, y + h + bow * 0.45, x + 3, y + h - bow);
      cx.quadraticCurveTo(x - bow * 0.4, y + h * 0.5, x + 2, y + notch + 2);
      cx.quadraticCurveTo(x + 1, y + 8, x + notch, y + 3);
      cx.closePath();
    };
    const wood = cx.createLinearGradient(x, y, x + w * 0.18, y + h);
    wood.addColorStop(0, '#d0a060'); wood.addColorStop(0.4, '#a87838'); wood.addColorStop(1, '#6e4218');
    cx.fillStyle = wood; path(); cx.fill();
    cx.save(); path(); cx.clip();
    cx.strokeStyle = 'rgba(40,18,6,0.32)'; cx.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) {
      const gy = y + 10 + i * ((h - 16) / 3.2);
      cx.beginPath(); cx.moveTo(x + 6, gy); cx.quadraticCurveTo(x + w * 0.5, gy + (i % 2 ? 2.5 : -2.5), x + w - 6, gy); cx.stroke();
    }
    if (tint) { cx.fillStyle = tint; cx.fillRect(x + 3, y + 4, w - 6, h - 8); }
    cx.fillStyle = 'rgba(255,225,170,0.22)'; cx.fillRect(x + 5, y + 4, w - 10, Math.max(5, h * 0.2));
    cx.restore();
    cx.strokeStyle = '#4a2a10'; cx.lineWidth = 2.8; path(); cx.stroke();
  }
  /** Rope loops that hang a garden sign plank from above. */
  function ropeHang(cx, x, y, w, inset) {
    const ix = inset == null ? Math.max(16, w * 0.13) : inset;
    const ly = y + 5, r = Math.max(5, Math.min(9, w * 0.028));
    [[x + ix, ly], [x + w - ix, ly]].forEach(([px, py]) => {
      cx.strokeStyle = '#8a5a28'; cx.lineWidth = Math.max(2.4, r * 0.5); cx.lineCap = 'round';
      cx.beginPath(); cx.moveTo(px - 2, py - 14); cx.quadraticCurveTo(px + 5, py - 4, px, py + 8); cx.stroke();
      cx.fillStyle = '#c08a48'; cx.strokeStyle = '#5a3410'; cx.lineWidth = 1.5;
      cx.beginPath(); cx.arc(px, py + 3, r, 0, 7); cx.fill(); cx.stroke();
      cx.fillStyle = '#6a4018'; cx.beginPath(); cx.arc(px, py + 3, r * 0.28, 0, 7); cx.fill();
    });
  }
  function drawLevel(cx, n, x, y, w, h, tall, glow) {
    const opened = isOpen(shown, n), fin = done(shown) >= n, tell = lockedT > 0 && lockedN === n, first = lockedT > 0 && n === done(shown) + 1;
    cx.save();
    const beat = first ? 1 + 0.03 * Math.abs(Math.sin(clock * 7)) : glow ? 1 + 0.008 * Math.sin(clock * 4) : 1;
    cx.translate(x + w / 2 + (tell ? Math.sin(lockedT * 40) * Math.max(0, lockedT - 2.2) * 14 : 0), y + h / 2); cx.scale(beat, beat); cx.translate(-x - w / 2, -y - h / 2);
    // Soft ground shadow — no chrome box
    cx.fillStyle = 'rgba(40, 24, 10, 0.22)';
    cx.beginPath(); cx.ellipse(x + w * 0.5, y + h - 2, w * 0.42, Math.max(5, h * 0.06), 0, 0, 7); cx.fill();
    const sx = x + 2, sy = y + 8, sw = w - 4, sh = h - 12;
    if (glow || first) {
      const a = 0.45 + 0.45 * Math.sin(clock * 4);
      cx.save();
      cx.shadowColor = 'rgba(255, 190, 60, ' + (0.55 + 0.35 * a) + ')';
      cx.shadowBlur = 18 + 10 * a;
      gardenSignPlank(cx, sx, sy, sw, sh, opened ? 'rgba(255,240,200,0.12)' : 'rgba(80,60,40,0.16)');
      cx.restore();
    } else {
      gardenSignPlank(cx, sx, sy, sw, sh, opened ? 'rgba(255,240,200,0.1)' : 'rgba(80,60,40,0.18)');
    }
    ropeHang(cx, sx, sy, sw);
    const medR = tall ? Math.min(w * 0.16, h * 0.16, 36) : Math.min(h * 0.34, w * 0.11, 40);
    const mx = tall ? x + w * 0.5 : x + 14 + medR;
    const my = tall ? y + 20 + medR : y + h * 0.5;
    woodMedallion(cx, mx, my, medR, tell ? done(shown) + 1 : n);
    const mr = Math.max(13, medR * 0.42), mw = tall ? 0 : mr * 2 + 16;
    const ax = tall ? x + 12 : mx + medR + 12, ay = tall ? my + medR + 8 : y + 14;
    const aw = tall ? w - 24 : x + w - ax - 12 - mw, ah = tall ? y + h - ay - 14 : h - 28;
    const list = faces(shown, tell ? done(shown) + 1 : n);
    if (tell) {                                              // tapped too early: this one first
      const fh = Math.min(30, ah * 0.3);
      tokens(cx, list, ax, ay, aw, ah - fh, null);
      text(cx, 'first!', ax + aw / 2, ay + ah - fh / 2, fh * 0.9, INK);
      cx.restore(); hits.push({ level: n, x, y, w, h });
      return;
    }
    cx.save(); if (!opened) cx.globalAlpha = 0.5;
    const run = store().runs[shown] && store().runs[shown][n], begun = opened && run && list.some((k) => haveOf(shown, run, k) > 0);
    if (tall && list.length > 2) { const c = 2, rw = aw / c, rh = ah / 2; list.forEach((k, i) => tokens(cx, [k], ax + (i % c) * rw, ay + (i / c | 0) * rh, rw, rh, begun ? [haveOf(shown, run, k)] : null)); }
    else if (tall && list.length === 2) list.forEach((k, i) => tokens(cx, [k], ax, ay + i * ah / 2, aw, ah / 2, begun ? [haveOf(shown, run, k)] : null));
    else if (!tall && list.length > 3) list.forEach((k, i) => tokens(cx, [k], ax + (i % 2) * aw / 2, ay + (i / 2 | 0) * ah / 2, aw / 2, ah / 2, begun ? [haveOf(shown, run, k)] : null));
    else tokens(cx, list, ax, ay + (tall ? Math.max(0, ah - 190) / 2 : 0), aw, Math.min(ah, tall ? 190 : 130), begun ? list.map((k) => haveOf(shown, run, k)) : null);
    cx.restore();
    const cxm = x + w - mr - 16, cym = tall ? my : y + h / 2;
    if (fin) tick(cx, cxm, cym, mr); else if (!opened) lock(cx, cxm, cym - mr * 0.3, mr);
    cx.restore();
    hits.push({ level: n, x, y, w, h });
  }

  /** The goal while she plays: pictures and how many so far. Stays clear of the "?" and of everything she taps. */
  function barBox(v) {
    const G = GAMES[cur.game], big = Math.min(v.W, v.H) >= 700, n = barList(cur.game, cur.level).length;
    // Ted 180: landscape phones — keep the goal bar one thin strip under the slim chrome row
    const land = v.W > v.H * 1.05 || v.H < 520;
    const h = big ? (G.barBig || 58) : (land ? Math.min(G.bar || 42, 30) : (G.bar || 42));
    const w = Math.min(v.W - (n > 2 ? 24 : 132), Math.max(big ? 230 : 150, n * h * (n > 2 && !big ? 1.75 : 2.5) + 20));
    return { x: (v.W - w) / 2, y: v.padT + (land ? 2 : 8), w, h };
  }
  function drawBar(cx, v) {
    const b = barBox(v), g = cur.game, list = barList(g, cur.level);
    // Ted 211: goal strip is a wood plank sign, not a cream chip
    woodPlank(cx, b.x, b.y, b.w, b.h, 'rgba(255,248,230,0.22)');
    tokens(cx, list, b.x + 8, b.y + 3, b.w - 16, b.h - 6, list.map((k) => stripOf(g, cur.run, k)), list.map((k) => haveOf(g, cur.run, k)));
  }

  function drawCard(cx, v) {
    const G = GAMES[shown], lost = phase === 'again', helping = phase === 'help';
    cx.fillStyle = 'rgba(20,18,28,0.45)'; cx.fillRect(0, 0, v.W, v.H);
    const top = v.padT + 8, room = v.H - v.padB - top - 8, side = room < 430 && v.W > 640;
    const w = Math.min(v.W - 24, side ? 704 : 520), h = Math.min(room, side ? 320 : helping ? 420 : 560), x = (v.W - w) / 2, y = top + (room - h) / 2;
    const rise = Math.min(1, t / 0.25); cx.save(); cx.translate(0, (1 - rise) * 30); cx.globalAlpha = rise;
    // Ted 223: painted scroll / garden frame with petal confetti (not wood/cream rectangle)
    if (window.HGPaintCards && HGPaintCards.drawScroll) HGPaintCards.drawScroll(cx, x, y, w, h);
    else woodPlank(cx, x, y, w, h, 'rgba(255,248,230,0.35)');
    const bh = Math.min(72, h * 0.2), pad = 18;
    if (helping) {
      const L = faces(shown, cur.level);
      if (side) {
        drawDemo(cx, shown, x + pad, y + pad, w * 0.55, h - pad * 2);
        tokens(cx, L, x + w * 0.55 + pad * 1.6, y + pad, w * 0.45 - pad * 2.6, h - bh - pad * 3, L.map((k) => haveOf(shown, cur.run, k)));
        button(cx, 'play', 'Play', x + w * 0.55 + pad * 1.6, y + h - bh - pad, w * 0.45 - pad * 2.6, bh, GREEN, bh * 0.52);
      } else {
        const gh = h * 0.18;
        drawDemo(cx, shown, x + pad, y + pad, w - pad * 2, h - bh - gh - pad * 4);
        tokens(cx, L, x + pad, y + h - bh - gh - pad * 2, w - pad * 2, gh, L.map((k) => haveOf(shown, cur.run, k)));
        button(cx, 'play', 'Play', x + pad, y + h - bh - pad, w - pad * 2, bh, GREEN, bh * 0.52);
      }
      cx.restore(); return;
    }
    const n = card.level, title = lost ? 'Try again!' : 'You did it!';
    const rx = side ? x + w * 0.5 : x + pad, rw = side ? w * 0.5 - pad : w - pad * 2;      // the buttons' side
    const aw = side ? w * 0.5 - pad * 2 : w - pad * 2, ts = side ? 34 : Math.min(42, h * 0.085);
    const roll = side ? 6 : ts * 0.55; // the painted scroll has a wooden roll along its top: the title sits below it
    text(cx, title, x + pad + aw / 2, y + pad + roll + ts * 0.6, ts, lost ? INK : '#2a6a38', aw);
    const lowH = bh * 0.78, py = y + pad + roll + ts * 1.25, pb = side ? y + h - pad : y + h - bh - lowH - pad * 3;
    const won = card.awards || [], medals = won.concat(card.medals || []), info = !lost && (card.coins > 0 || medals.length) ? Math.min(won.length ? 150 : 62, (pb - py) * (won.length ? 0.42 : 0.24)) : 0;
    if (lost) (G.lostPic || (() => {}))(cx, x + pad, py, aw, pb - py, host);
    else {
      const up = info && side ? 12 : 0, ph = pb - py - info - up, r = Math.min(aw, ph) * 0.5, mx = x + pad + aw / 2, my = py + ph / 2;
      const glow = cx.createRadialGradient(mx, my, r * 0.2, mx, my, r * 1.15); glow.addColorStop(0, 'rgba(255,222,96,0.75)'); glow.addColorStop(1, 'rgba(255,222,96,0)');
      cx.fillStyle = glow; cx.fillRect(x + pad, py, aw, ph);
      // Ted 182: cheer fills the card slot (natural jump pose, not shrunk)
      const cw = Math.min(aw * 0.5, ph * 0.88); draw1(cx, 'cheer', mx - aw * 0.30 - cw / 2, py + 2, cw, ph - 4);
      const L = faces(shown, n), bx = mx - aw * 0.06, bw = aw * 0.54, rows = L.length > 2 ? 2 : L.length, cols = Math.ceil(L.length / rows), ch = Math.min(ph / rows, 110);
      L.forEach((k, i) => { const cw2 = bw / cols, tx = bx + (i / rows | 0) * cw2, ty = my - ch * rows / 2 + (i % rows) * ch; drawTok(cx, k, tx + 6, ty + 5, cw2 - 12, ch - 10); tick(cx, tx + cw2 - Math.min(20, cw2 * 0.18), ty + ch - 18, Math.min(15, ch * 0.16)); });
      if (info) {
        const items = medals.slice(0, 3).map((m) => ({ w: info * 0.95, d: (a) => (m.draw ? m.draw(cx, a, pb - up - info, info * 0.95, info) : host.medal(m, a, pb - up - info, info * 0.95, info)) }));
        if (card.coins > 0) { const s = Math.min(30, info * 0.56), lab = '+' + card.coins; cx.font = '800 ' + s + FONT; const lw = cx.measureText(lab).width; items.unshift({ w: s + 8 + lw + 22, d: (a) => { HGRunner.drawCoin(cx, a + s / 2, pb - up - info / 2, s * 0.5); text(cx, lab, a + s + 8 + lw / 2, pb - up - info / 2 + 1, s, INK); } }); }
        let a = mx - items.reduce((q, it) => q + it.w, 0) / 2; items.forEach((it) => { it.d(a); a += it.w; });
      }
    }
    const by = side ? y + h * 0.24 : pb + pad;
    if (lost) button(cx, 'again', G.again || 'Try again', rx, by, rw, bh, GREEN, bh * 0.46);
    else if (n < 3) {
      const nx = faces(shown, n + 1);
      button(cx, 'next', '', rx, by, rw, bh, GREEN, 0, (a, b, c, d) => { text(cx, 'Level ' + (n + 1), a + c * 0.28, b + d / 2 + 1, d * 0.44, INK, c * 0.44); tokens(cx, nx, a + c * 0.5, b + 7, c * 0.48, d - 14, null); });
      hits[hits.length - 1].level = n + 1;
    } else button(cx, 'again', 'Play again', rx, by, rw, bh, GREEN, bh * 0.46);
    if (lost && G.alone) { cx.restore(); return; }        // one big button
    const ly = by + bh + pad, place = !lost && G.place && G.place.show(n);
    if (place && G.sell) {                                 // two places to take the flowers, both as pictures
      const p = () => ({ pic: (q, a1, b1, c1, d1) => draw1(cx, q, a1, b1, c1, d1), arrow: (a1, b1, r) => arrow(cx, a1, b1, r) });
      button(cx, 'place', '', rx, ly, rw * 0.37, lowH, '#ffe08a', 0, (a, b, c, d) => G.place.draw(cx, a + 5, b + 5, c - 10, d - 10, p()));
      button(cx, 'market', '', rx + rw * 0.4, ly, rw * 0.32, lowH, '#ffd3a8', 0, (a, b, c, d) => G.sell(cx, a + 5, b + 5, c - 10, d - 10, p()));
      button(cx, 'levels', 'Levels', rx + rw * 0.75, ly, rw * 0.25, lowH, CREAM, lowH * 0.36);
    } else if (place) {
      button(cx, 'place', '', rx, ly, rw * 0.56, lowH, '#ffe08a', 0, (a, b, c, d) => G.place.draw(cx, a + 8, b + 5, c - 16, d - 10, { pic: (q, a1, b1, c1, d1) => draw1(cx, q, a1, b1, c1, d1), arrow: (a1, b1, r) => arrow(cx, a1, b1, r) }));
      button(cx, 'levels', 'Levels', rx + rw * 0.6, ly, rw * 0.4, lowH, CREAM, lowH * 0.4);
    } else button(cx, 'levels', 'Levels', rx + rw * 0.25, ly, rw * 0.5, lowH, CREAM, lowH * 0.42);
    cx.restore();
  }

  function draw() {
    if (!host) return;
    hits = [];
    if (!cur && !phase) return;
    const cx = host.cx, v = host.view();
    cx.save();
    if (phase === 'levels') drawLevels(cx, v);
    else {
      if (cur && !GAMES[cur.game].own) { drawBar(cx, v); drawBack(cx, v); }   // own: the game shows its goal itself
      if (phase) drawCard(cx, v);
    }
    cx.restore();
  }

  /** Sent from the Market and the bouquet is on the cart: one big picture button takes her back. */
  function backBox(v) {
    if (errand !== 'market' || !cur || cur.game !== 'greenhouse' || phase || wait > 0 || !host.outside() || !host.stock().bouquet) return null;
    const big = Math.min(v.W, v.H) >= 700, w = big ? 190 : 132, h = big ? 112 : 78;
    return { x: (v.W - w) / 2, y: v.padT + (big ? 122 : 102), w, h };
  }
  function drawBack(cx, v) {
    const b = backBox(v);
    if (!b) return;
    const a = 0.5 + 0.5 * Math.sin(clock * 4);
    cx.save(); cx.shadowColor = 'rgba(255,176,32,0.95)'; cx.shadowBlur = 14 + 14 * a; box(cx, b.x, b.y, b.w, b.h, 12, '#ffe89a', '#e08a10', 4); cx.restore();
    arrow(cx, b.x + b.w * 0.2, b.y + b.h / 2, b.h * 0.18); draw1(cx, 'cart', b.x + b.w * 0.34, b.y + 6, b.w * 0.6, b.h - 12);
  }
  function quickTap(p) {
    const b = host && backBox(host.view());
    if (!b || p.x < b.x || p.x > b.x + b.w || p.y < b.y || p.y > b.y + b.h) return false;
    host.tap(); leave(); host.go('market');
    return true;
  }

  /** What should glow after a quiet moment, when the level knows better than the game. */
  function glow() {
    if (!cur || phase || wait > 0) return null;
    return GAMES[cur.game].glow ? GAMES[cur.game].glow(host, cur) : null;
  }
  const unmet = () => (cur ? goals(cur.game, cur.level).filter((k) => haveOf(cur.game, cur.run, k) < k.n) : []);

  /* ================= Greenhouse ================= */
  const flower = (id, n) => ({ key: id, art: id, n });
  /** Still to be planted for this goal: what is missing and not already growing. */
  function missingSeeds() {
    if (!cur || cur.game !== 'greenhouse') return [];
    return unmet().filter((k) => k.key !== 'any' && host.growing(k.key) < k.n - haveOf('greenhouse', cur.run, k));
  }
  /** While the goal still needs flowers she stays with her pots; a full armful, or a bouquet for the Market, goes outside as always. */
  const staysInside = (cut) => playing('greenhouse') && wait <= 0 && unmet().length > 0 && cut < (errand ? 6 : 21);
  GAMES.greenhouse = {
    title: 'Greenhouse', line: 'Plant, water, pick!',
    warm: ['flowers', 'daisy', 'tulip', 'sunflower', 'bluebell', 'pot-sprout', 'can', 'cheer'],
    levels: [
      [{ key: 'any', art: 'flowers', n: 3, wide: 1.3 }],
      [flower('daisy', 2), flower('sunflower', 2)],
      [flower('daisy', 1), flower('tulip', 1), flower('sunflower', 1), flower('bluebell', 1)]
    ],
    fromSave: (ex) => { const b = ex.ghBlooms | 0; return b >= 12 ? 3 : b >= 6 ? 2 : b >= 3 ? 1 : 0; },
    /** Only for the strip at the top: picked, plus the bloomed ones still in their pots. Winning, seeds and arrows go by picked. */
    shown(run, tok) { return (run[tok.key] | 0) + (host && host.blooming ? host.blooming(tok.key === 'any' ? null : tok.key).length : 0); },
    begin(h, n, run) {
      const need = goals('greenhouse', n).reduce((q, k) => q + Math.max(0, k.n - (run[k.key] | 0)), 0);
      h.seeds(need);
      if (!errand) h.inside();
    },
    tick(h) {
      const miss = missingSeeds().reduce((q, k) => q + k.n - haveOf('greenhouse', cur.run, k) - h.growing(k.key), 0);
      if (miss > 0) h.seeds(miss);                          // her goal can always be planted
      h.plantNext();
    },
    glow(h) {
      const miss = missingSeeds(), seed = miss.length && h.seedSpots().find((s) => miss.some((k) => k.key === s.id));
      return seed ? { x: seed.x, y: seed.y, w: seed.w, h: seed.h } : null;
    },
    demo(cx, x, y, w, h, t, d) {
      const c = w / 3, s = Math.min(c * 0.8, h * 0.96), u = (t % 2.4) / 0.8 | 0;
      ['pot-sprout', 'can', 'daisy'].forEach((n, i) => {
        const mx = x + c * (i + 0.5), up = u === i ? 1.1 : 1;
        d.pic(n, mx - s * up / 2, y + (h - s * up) / 2, s * up, s * up);
        if (i < 2) d.arrow(x + c * (i + 1), y + h / 2, Math.min(13, c * 0.1));
      });
      const f = t % 2.4, k = Math.min(2, f / 0.8 | 0), q = Math.min(1, (f - k * 0.8) / 0.25), from = k ? k - 1 : 0;
      d.finger(cx, x + c * (from + (k - from) * q + 0.62), y + h * 0.8, 'tap', 1 + (f % 0.8), { scale: Math.max(0.8, Math.min(1.3, h / 150)) });
    }
  };

  /* ================= Market ================= */
  const KIND = { flower: 'flowers', bouquet: 'bouquet', jar: 'jar' };
  /** What to tap for this order. A bouquet is made of flowers, so it fills a flower order too. */
  function wanted() {
    if (!cur || cur.game !== 'market' || wait > 0) return {};
    const st = host.stock(), out = {};
    unmet().forEach((k) => {
      if (st[k.key] > 0) out[k.key] = 'sell';
      else if (k.key === 'flower' && st.bouquet > 0) out.bouquet = 'sell';
      else out[k.key] = 'fetch';
    });
    return out;
  }
  GAMES.market = {
    title: 'Market', line: 'Tap to sell!', bar: 58, barBig: 80,
    warm: ['flowers', 'bouquet', 'jar', 'ladybug', 'greenhouse', 'hive', 'cheer', 'cart'],
    // Ted: after she sells, invite her to buy something
    place: { id: 'shop', show: () => true, draw: (cx, x, y, w, h, d) => {
      HGRunner.drawCoin(cx, x + w * 0.16, y + h / 2, h * 0.36); d.arrow(x + w * 0.42, y + h / 2, h * 0.2); d.pic('cart', x + w * 0.52, y, w * 0.46, h);
    } },
    levels: [
      [{ key: 'flower', art: 'flowers', n: 3, wide: 1.3 }],
      [{ key: 'flower', art: 'flowers', n: 2, wide: 1.3 }, { key: 'jar', art: 'jar', n: 1 }],
      [{ key: 'flower', art: 'flowers', n: 4, wide: 1.3 }, { key: 'jar', art: 'jar', n: 2 }] // bouquets can't be made since picked flowers go straight to her basket
    ],
    fromSave: (ex) => Math.min(3, ((ex.stats || {}).sales) | 0),
    glow() {
      const w = wanted(), s = slots.find((q) => w[q.kind] === 'sell') || slots.find((q) => w[q.kind]);
      return s ? { x: s.x, y: s.y, w: s.w, h: s.h } : null;
    },
    demo(cx, x, y, w, h, t, d) {
      const c = w / 3, s = Math.min(c * 0.86, h * 0.96), f = t % 2, go = Math.max(0, Math.min(1, (f - 0.5) / 0.7));
      d.pic('ladybug', x + c * 1.5 - s / 2, y + (h - s) / 2, s, s);
      if (f > 1.2) { const r = s * 0.26; HGRunner.drawCoin(cx, x + c * 2.5, y + h / 2 - Math.sin(Math.min(1, (f - 1.2) / 0.5) * Math.PI) * h * 0.16, r); }
      d.arrow(x + c * 2, y + h / 2, Math.min(13, c * 0.1));
      const fs = s * (1 - 0.45 * go); if (go < 1) d.pic('flowers', x + c * (0.5 + go * 0.95) - fs / 2, y + (h - fs) / 2, fs, fs);
      // Ted 199 / pre-show: arrows only — never a pointing hand on Market demo
      if (f < 0.7) d.arrow(x + c * 0.55, y + h * 0.22, Math.min(14, c * 0.12));
    }
  };
  /** One kind on the selling table: how many she has, or the way to get some. True when drawn here. */
  function drawSlot(kind, x, y, w, h, n) {
    if (!cur || cur.game !== 'market') return false;
    const want = wanted()[kind];
    // Ted 211: host paints Concept-1 crates (big picture + chalkboard count)
    if (host.marketCrate) host.marketCrate(kind, x, y, w, h, n, want);
    else {
      const cx = host.cx, a = 0.5 + 0.5 * Math.sin(clock * 4), k = Math.min(h - 8, 96);
      cx.save();
      box(cx, x, y, w, h, 10, want === 'sell' ? '#ffe89a' : want ? '#d6f0c4' : n ? '#fff3d2' : '#efe8da', want ? '#e08a10' : n ? LINE : '#b9ae9a', want ? 3 + 1.6 * a : 2.2);
      if (want === 'fetch') {
        const pw = Math.min(k * 1.1, w * 0.46);
        draw1(cx, kind === 'jar' ? 'hive' : 'greenhouse', x + 6, y + 4, pw, h - 8);
        arrow(cx, x + 6 + pw + 12, y + h / 2, 9);
        draw1(cx, KIND[kind], x + pw + 30, y + 6, w - pw - 36, h - 12);
      } else {
        if (!n) cx.globalAlpha = 0.45;
        const pw = Math.min(k, w * 0.52), nw = Math.min(40, w * 0.36), l = x + (w - pw - nw - 4) / 2;
        draw1(cx, KIND[kind], l, y + 4, pw, h - 8);
        text(cx, '' + n, l + pw + 4 + nw / 2, y + h / 2 + 1, Math.min(34, h * 0.5), INK, nw);
      }
      cx.restore();
    }
    slots = slots.filter((s) => s.kind !== kind); slots.push({ kind, x, y, w, h, n, want });
    return true;
  }
  /** A touch on the selling table: sells one, or takes her to fetch what the order still needs. */
  function marketTap(p) {
    if (!cur || cur.game !== 'market' || phase || wait > 0) return false;
    const s = slots.find((r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h);
    if (!s) return false;
    if (wanted()[s.kind] === 'fetch') { host.tap(); errand = 'market'; errandN = cur.level; leave(); host.go(s.kind === 'jar' ? 'hive' : 'greenhouse'); return true; }
    if (host.stock()[s.kind] > 0) host.sellOne(s.kind, s); else host.no();
    return true;
  }
  /** Every sale counts, one at a time or all together. */
  function sold(what) {
    const keys = [];
    const add = (k, n) => { for (let i = 0; i < n; i++) keys.push(k); };
    add('flower', (what.flowers | 0) + (what.inBouquets | 0)); add('jar', what.jars | 0); add('bouquet', what.bouquets | 0);
    if (keys.length) event('market', keys);
  }

  return {
    GAMES, on, open, resume, play, event, check, failed, update, draw, press, quickTap, help, active, playing, holds, glow, done, nextLevel,
    clear: leave, leave,
    drawSlot, marketTap, sold, staysInside, unmet, missingSeeds, pic: draw1, tick, box, text, haveOf,
    /** The seed the goal still needs, unless she chose one herself. */
    seedPick: () => { const m = missingSeeds()[0]; return m ? m.key : null; },
    bind: (h) => { host = h; }, faces, tokens, lock, arrow, seen: (g) => !!(host && store().seen[g]), start: (g, n) => play(g, Math.min(n, done(g) + 1)), picOf: pic, get run() { return cur ? cur.run : null; }, get errand() { return errand; }, set errand(g) { errand = g; },
    get level() { return cur ? cur.level : 0; }, get card() { return card; },
    drawPic: (cx, name, x, y, w, h) => draw1(cx, name, x, y, w, h),
    sync, finish, bar: () => { const b = barBox(host.view()); return { x: b.x + 6, y: b.y, w: b.w - 12, h: b.h }; }, barBottom: () => { const b = barBox(host.view()); return b.y + b.h; },
    peek: () => ({ phase, shown, demo, game: cur && cur.game, level: cur ? cur.level : 0, wait, errand,
      have: cur ? goals(cur.game, cur.level).map((k) => [k.key, haveOf(cur.game, cur.run, k), k.n]) : null,
      bar: cur ? barBox(host.view()) : null, back: host ? backBox(host.view()) : null, hits: hits.map((h) => Object.assign({}, h)), slots: slots.map((s) => Object.assign({}, s)) })
  };
})();
if (typeof window !== 'undefined') window.HGLevelsE = HGLevelsE;
