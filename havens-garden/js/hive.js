'use strict';
/**
 * Bee Hive. One job: guide the bees with pollen home to the hive, along the arrow. A tap works too.
 * Each bee home pours honey into the next jar; three bees fill a jar, four jars fill the shelf.
 * Every place below is a point in the picture (720 x 1280), so taps always match what she sees.
 */
const HGHive = (() => {
  const PW = 720, PH = 1280;
  const PER_JAR = 3, JARS = 4, BEES = 5;
  let need = JARS, perJar = PER_JAR, lively = 0;   // later levels: more pollen for each jar, quicker bees
  const DOOR = { x: 284, y: 838 };
  const BLOSSOMS = [{ x: 105, y: 318 }, { x: 362, y: 400 }, { x: 70, y: 540 }, { x: 60, y: 800 }, { x: 520, y: 470 }, { x: 215, y: 560 }, { x: 420, y: 620 }];
  const GLASS = [[464, 700, 528, 752], [535, 706, 602, 758], [464, 800, 529, 855], [536, 807, 603, 865]];
  const SHELF = { x: 410, y: 640, w: 270, h: 260 };
  let W = 390, H = 844, k = 1, ox = 0, oy = 0, safeBot = 0;
  let bees = [], jars = 0, drops = 0, level = 0, held = null, done = 0, doneT = 0, clock = 0, drip = 0, stars = [], medalT = 0, medalsWere = -1, puffs = [], rested = 0, guided = null;

  function setView(w, h, topPad, botPad) {
    W = w; H = h;
    safeBot = Math.max(0, botPad | 0);
    k = Math.max(W / PW, H / PH);
    ox = (W - PW * k) / 2;
    // On a wide tablet the picture is taller than the screen: keep the table, hive and jars in it
    oy = H - PH * k;
    if (oy < 0) oy = Math.max(H - PH * k, Math.min(0, H * 0.7 - 850 * k));
    if (PW * k > W) ox = Math.max(W - PW * k, Math.min(0, W * 0.5 - 372 * k));
  }
  const px = (x) => ox + x * k, py = (y) => oy + y * k;
  const beeSize = () => Math.max(58, Math.min(92, Math.min(W, H) * 0.13));

  /** Blossoms she can see and reach on this screen, clear of the header. */
  function places() {
    const m = beeSize() * 0.6;
    const seen = BLOSSOMS.filter((b) => px(b.x) > m && px(b.x) < W - m && py(b.y) > 150 && py(b.y) < H - m);
    return seen.length >= 3 ? seen : [{ x: 150, y: 700 }, { x: 370, y: 650 }, { x: 110, y: 830 }].concat(seen);
  }

  /** want: jars to fill this time. pre: bees already home for the next jar. */
  function start(full, lv, want, pre) {
    need = want || JARS;
    lv = Math.max(1, lv | 0); perJar = lv >= 5 ? 5 : lv >= 2 ? 4 : PER_JAR; lively = Math.min(0.6, (lv - 1) * 0.12);
    jars = Math.min(need, full | 0); drops = Math.min(perJar - 1, pre | 0); level = 0; held = null; done = jars >= need ? 1 : 0; doneT = 0;
    clock = 0; drip = 0; puffs = []; stars = []; medalT = 0; medalsWere = -1; rested = 0; guided = null;
    bees = [];
    const at = places();
    for (let i = 0; i < BEES; i++) {
      const p = at[i % at.length];
      bees.push({ x: px(p.x) + (i >= at.length ? 40 : 0), y: py(p.y), vx: 0, vy: 0, ph: i * 1.7, mode: 'visit', t: 0.4 + i * 0.5, pollen: i < 2 ? 1 : 0, spot: p, face: 1 });
    }
  }

  function beeAt(x, y) {
    let best = null, bd = beeSize() * 0.5 + 26;
    bees.forEach((b) => {
      if (b.mode === 'home' || b.mode === 'in') return;
      const d = Math.hypot(b.x - x, b.y - y) - (b.pollen ? 14 : 0);   // a bee with pollen wins a close call
      if (d < bd) { bd = d; best = b; }
    });
    return best;
  }
  /** True when a bee took the tap. */
  function press(x, y) {
    if (done) return false;
    const b = beeAt(x, y);
    rested = 0;
    if (!b) return false;
    if (b.pollen) { b.mode = 'home'; held = { b, x0: x, y0: y, moved: 0 }; } else { b.wiggle = 0.6; b.t = Math.min(b.t, 0.25); }
    return true;
  }
  function drag(x, y) {
    if (!held || held.b.mode === 'in') return;
    if (Math.hypot(x - held.x0, y - held.y0) > 14) held.moved = 1;
    if (held.moved && held.b.mode !== 'in') { held.b.mode = 'held'; held.b.x += (x - held.b.x) * 0.6; held.b.y += (y - held.b.y) * 0.6; }
    // Brought to the door: in it goes, without letting go first
    if (held.b.mode === 'held' && Math.hypot(held.b.x - px(DOOR.x), held.b.y - py(DOOR.y)) < beeSize() * 0.7) release();
  }
  /** Wherever she lets go, the bee finds its own way home. */
  function release() { if (held && held.b.mode === 'held') held.b.mode = 'home'; held = null; }

  function update(dt) {
    const ev = [];
    dt = Math.min(dt, 0.05); clock += dt; rested += dt;
    drip = Math.max(0, drip - dt);
    puffs.forEach((p) => { p.t += dt; }); puffs = puffs.filter((p) => p.t < 0.7);
    stars.forEach((p) => { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; }); stars = stars.filter((p) => p.t < 1);
    medalT = Math.max(0, medalT - dt);
    const goal = jars + drops / perJar;
    level += Math.sign(goal - level) * Math.min(Math.abs(goal - level), dt * 0.55);
    if (doneT > 0) { doneT -= dt; if (doneT <= 0) { done = 1; ev.push({ type: 'done' }); } }
    const quick = 1 + lively + jars * 0.14;                          // a little livelier with every jar
    bees.forEach((b, i) => {
      b.ph += dt; b.wiggle = Math.max(0, (b.wiggle || 0) - dt);
      if (b.mode === 'held') return;
      if (b.mode === 'in') {
        b.t -= dt;
        if (b.t <= 0) { b.mode = 'fly'; b.x = px(DOOR.x); b.y = py(DOOR.y) - 10; b.spot = pick(b); }
        return;
      }
      const home = b.mode === 'home';
      const tx = home ? px(DOOR.x) : px(b.spot.x) + Math.sin(b.ph * 0.9 + i) * 16;
      const ty = home ? py(DOOR.y) : py(b.spot.y) + Math.cos(b.ph * 1.3 + i) * 12;
      const dx = tx - b.x, dy = ty - b.y, d = Math.hypot(dx, dy) || 1;
      const top = home ? Math.max(300, H * 0.55) : 95 * quick;
      const sp = Math.min(top, d * (home ? 6 : 2.2)), wob = home ? 0.12 : 0.35 * Math.min(1, d / 60);
      const s = Math.sin(b.ph * 5 + i) * wob;
      b.vx += ((dx / d - dy / d * s) * sp - b.vx) * (1 - Math.exp(-dt * 5));
      b.vy += ((dy / d + dx / d * s) * sp - b.vy) * (1 - Math.exp(-dt * 5));
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (Math.abs(b.vx) > 18) b.face = b.vx > 0 ? 1 : -1;
      if (home && d < 20) {
        b.mode = 'in'; b.t = 0.7; b.pollen = 0;
        if (jars < need) {
          drops += 1; drip = 0.8;
          ev.push({ type: 'honey' });
          if (drops >= perJar) { drops = 0; jars += 1; ev.push({ type: 'jar', jars }); jarStars(jars - 1); if (jars >= need) doneT = 1.6; }
        }
      } else if (b.mode === 'fly' && d < 34) { b.mode = 'visit'; b.t = b.pollen ? 3 + Math.random() * 3 : 0.7 + Math.random() * 0.8; }
      else if (b.mode === 'visit') {
        b.t -= dt;
        if (b.t <= 0) {
          if (!b.pollen) { b.pollen = 1; b.t = 2.5 + Math.random() * 3; puffs.push({ x: b.x, y: b.y, t: 0 }); }
          else { b.spot = pick(b); b.mode = 'fly'; }
        }
      }
    });
    return ev;
  }
  /** A little burst of stars, for a full jar or a new medal. */
  function burst(x, y, n, big) {
    for (let i = 0; i < n; i++) {
      const a = i / n * 6.283 + Math.random() * 0.4, v = big * (0.6 + Math.random() * 0.6);
      // Ted: no dress-pink sparkles — gold / cream / teal / green
      stars.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - big * 0.5, t: 0, r: 5 + Math.random() * 5, c: ['#ffd63c', '#fff3b0', '#2EC4B6', '#8fd66b'][i % 4], turn: Math.random() * 6 });
    }
  }
  function jarStars(i) { const g = GLASS[i]; if (g) burst(px((g[0] + g[2]) / 2), py((g[1] + g[3]) / 2) - 20 * k, 14, 190); }
  function drawStars(cx) {
    stars.forEach((p) => {
      cx.save(); cx.translate(p.x, p.y); cx.rotate(p.turn + p.t * 4); cx.globalAlpha = Math.min(1, (1 - p.t) * 2.5);
      star(cx, p.r); cx.fillStyle = p.c; cx.strokeStyle = '#7a4a16'; cx.lineWidth = 1.5; cx.fill(); cx.stroke(); cx.restore();
    });
  }
  function star(cx, r) { cx.beginPath(); for (let i = 0; i < 10; i++) { const a = i * 0.6283 - 1.571, q = i % 2 ? r * 0.46 : r; cx.lineTo(Math.cos(a) * q, Math.sin(a) * q); } cx.closePath(); }

  /* ---------- her three honey medals, on a wooden sign ---------- */
  const METAL = [['#e0985a', '#a55f2b'], ['#e6ebf0', '#8d99a6'], ['#ffd84a', '#c48a12']];
  /** Jars she has filled in all, the medals she has, and the next one. null when the game has no save yet. */
  function medals() {
    const ex = window.HavensGarden && HavensGarden.getExtras && HavensGarden.getExtras();
    if (!ex || !window.HGBadges) return null;
    const b = HGBadges.ensureOnExtras(ex), mode = HGBadges.MODES.find((m) => m.id === 'hive'), n = HGBadges.TIERS.length;
    let have = 0;
    while (have < n && b.earned.hive[HGBadges.TIERS[have]]) have++;
    return { have, filled: b.counters.jarsFilled | 0, need: have < n ? mode[HGBadges.TIERS[have]].goal : 0 };
  }
  /**
   * Jars counter strip — under the jar rack (right), never in Haven's bottom standing zone.
   * Ted: move HUD to make room; never shrink standing Haven to fit the strip.
   */
  function medalsBox() {
    const u = Math.max(0.8, Math.min(1.25, Math.min(W, H) / 640));
    // Layout needs ~250u (stars at 34/76/118, count text centered at 192)
    const w = Math.min(250 * u, Math.max(200, W * 0.58));
    const h = 66 * u;
    // Centered under the shelf / jar rack
    let x = px(SHELF.x + SHELF.w / 2) - w / 2;
    x = Math.max(8, Math.min(x, W - w - 8));
    let y = py(SHELF.y + SHELF.h) + 6;
    // Stay clear of the "?" chip (bottom-right)
    const helpS = 44, helpPad = 12, helpGap = 8;
    const helpLeft = W - helpS - helpPad;
    const helpY = H - helpS - 14 - safeBot;
    if (x + w > helpLeft - 4 && y + h > helpY) {
      y = Math.min(y, helpY - h - 8);
      x = Math.min(x, helpLeft - w - helpGap);
      x = Math.max(8, x);
    }
    // Prefer staying under the rack; never drop into the bottom safe/help band
    y = Math.min(y, helpY - h - 6);
    y = Math.max(py(SHELF.y) + 8, y);
    return { x, y, w, h, u };
  }
  function drawMedals(cx) {
    const m = medals();
    if (!m) return;
    const box = medalsBox(), u = box.u, w = box.w, h = box.h, x = box.x, y = box.y;
    if (medalsWere >= 0 && m.have > medalsWere) { medalT = 1.6; burst(x + (34 + (m.have - 1) * 42) * u, y + h / 2, 22, 260); }
    medalsWere = m.have;
    cx.save();
    cx.fillStyle = '#fff8e7'; cx.strokeStyle = '#5a3820'; cx.lineWidth = 2.6;
    cx.beginPath(); cx.roundRect(x, y, w, h, 8); cx.fill(); cx.stroke();
    METAL.forEach((c, i) => {
      const on = i < m.have, pop = on && i === m.have - 1 && medalT > 0 ? 1 + 0.45 * Math.sin(medalT / 1.6 * Math.PI) : 1, r = 17 * u * pop;
      cx.save(); cx.translate(x + (34 + i * 42) * u, y + h * 0.5); cx.globalAlpha = on ? 1 : 0.32;
      cx.beginPath(); cx.arc(0, 0, r, 0, 7); cx.fillStyle = c[0]; cx.strokeStyle = c[1]; cx.lineWidth = 3 * u; cx.fill(); cx.stroke();
      star(cx, r * 0.62); cx.fillStyle = on ? '#fffdf2' : c[1]; cx.fill(); cx.restore();
    });
    cx.fillStyle = '#3a2412'; cx.textAlign = 'center';
    const tx = x + 192 * u;
    cx.font = '800 ' + Math.round(24 * u) + 'px Fredoka, system-ui, sans-serif';
    cx.fillText(m.need ? Math.min(m.filled, m.need) + ' / ' + m.need : 'All 3!', tx, y + h * 0.48);
    cx.font = '700 ' + Math.round(15 * u) + 'px Fredoka, system-ui, sans-serif';
    cx.fillText(m.need ? 'jars' : 'You did it!', tx, y + h * 0.78);
    cx.restore();
  }
  /** A blossom no other bee is on. */
  function pick(b) {
    const at = places(), free = at.filter((p) => bees.every((o) => o === b || o.spot !== p));
    const from = free.length ? free : at;
    return from[(Math.random() * from.length) | 0];
  }

  /* ---------- drawing ---------- */
  function draw(cx, A, showWay) {
    const plate = A.get('hivePlay') || A.get('plateHive');
    if (plate) cx.drawImage(plate, ox, oy, PW * k, PH * k);
    else { cx.fillStyle = '#d9c56a'; cx.fillRect(0, 0, W, H); }
    drawJars(cx, A);
    if (!(window.HGLevelsE && HGLevelsE.on('hive'))) drawMedals(cx);   // a level shows its own goal
    puffs.forEach((p) => {
      const u = p.t / 0.7;
      for (let i = 0; i < 6; i++) {
        cx.fillStyle = 'rgba(255,214,74,' + (0.9 * (1 - u)) + ')';
        cx.beginPath(); cx.arc(p.x + Math.cos(i * 1.05) * u * 34, p.y + Math.sin(i * 1.05) * u * 26, 4, 0, 7); cx.fill();
      }
    });
    const g = showWay && guide();
    if (g) drawArrow(cx, g);
    bees.forEach((b) => { if (b.mode !== 'in') drawBee(cx, A, b); });
    drawStars(cx);
  }
  /** The bee the arrow starts from: the one she holds, or the nearest one with pollen. */
  function guide() {
    if (done || doneT > 0) return null;
    if (held && held.b.mode === 'held') return held.b;
    if (bees.some((b) => b.mode === 'home')) return null;
    const far = (b) => Math.hypot(b.x - px(DOOR.x), b.y - py(DOOR.y));
    const ready = bees.filter((b) => b.pollen && b.mode !== 'in' && far(b) > beeSize());
    if (!ready.includes(guided)) guided = ready.sort((a, b) => far(a) - far(b))[0] || null;
    return guided;
  }
  /** A dashed arrow, curving over from the bee to the hive door. */
  function drawArrow(cx, b) { drawWay(cx, b.x, b.y, px(DOOR.x), py(DOOR.y), beeSize(), 0, clock, '#ee7a1a'); }
  /** The arrow itself, for any game: from (x0, y0) to (x1, y1), starting clear of one thing and stopping short of the other. */
  function drawWay(cx, x0, y0, x1, y1, clear, short, t, color) {
    const d = Math.hypot(x1 - x0, y1 - y0);
    if (d < clear + short + (short ? 50 : 0)) return;
    const mx = (x0 + x1) / 2, my = Math.min(y0, y1) - Math.min(90, d * 0.25);
    const at = (u) => ({ x: (1 - u) * (1 - u) * x0 + 2 * u * (1 - u) * mx + u * u * x1, y: (1 - u) * (1 - u) * y0 + 2 * u * (1 - u) * my + u * u * y1 });
    const u0 = Math.min(0.3, clear * 0.6 / d), end = 1 - Math.min(0.4, short / d), tip = at(end), back = at(end - Math.min(0.3, 30 / d));
    const a = Math.atan2(tip.y - back.y, tip.x - back.x);
    const path = () => { cx.beginPath(); for (let i = 0; i <= 24; i++) { const p = at(u0 + (end - u0 - Math.min(0.2, 18 / d)) * i / 24); if (i) cx.lineTo(p.x, p.y); else cx.moveTo(p.x, p.y); } };
    cx.save();
    cx.lineCap = 'butt'; cx.lineJoin = 'round';
    cx.setLineDash([17, 8]); cx.lineDashOffset = -t * 26;
    cx.strokeStyle = '#fff8e7'; cx.lineWidth = 15; path(); cx.stroke();
    cx.strokeStyle = color; cx.lineWidth = 9; path(); cx.stroke();
    cx.setLineDash([]);
    cx.translate(tip.x, tip.y); cx.rotate(a);
    cx.beginPath(); cx.moveTo(6, 0); cx.lineTo(-28, -20); cx.lineTo(-28, 20); cx.closePath();
    cx.strokeStyle = '#fff8e7'; cx.lineWidth = 6; cx.stroke(); cx.fillStyle = color; cx.fill();
    cx.restore();
  }
  function drawJars(cx, A) {
    const empty = A.get('hiveJarsEmpty'), plate = A.get('hivePlay');
    if (!empty || !plate) return;
    cx.drawImage(empty, px(SHELF.x), py(SHELF.y), SHELF.w * k, SHELF.h * k);
    GLASS.forEach((g, i) => {
      const u = Math.max(0, Math.min(1, level - i));
      if (u > 0) {
        const h = (g[3] - g[1]) * u, y = g[3] - h;
        cx.drawImage(plate, g[0], y, g[2] - g[0], h, px(g[0]), py(y), (g[2] - g[0]) * k, h * k);
      }
      if (i === jars && !done) {
        cx.strokeStyle = 'rgba(255,240,150,' + (0.65 + 0.35 * Math.sin(clock * 4)) + ')'; cx.lineWidth = 3;
        cx.beginPath(); cx.roundRect(px(g[0] - 5), py(g[1] - 48), (g[2] - g[0] + 10) * k, (g[3] - g[1] + 54) * k, 9 * k); cx.stroke();
      }
      if (u > 0 && u < 1 && drip > 0) {
        cx.strokeStyle = '#f5a51c'; cx.lineWidth = 5 * k; cx.lineCap = 'round';
        const mx = px((g[0] + g[2]) / 2);
        cx.beginPath(); cx.moveTo(mx, py(g[1] - 14)); cx.lineTo(mx, py(g[3] - (g[3] - g[1]) * u)); cx.stroke();
      }
      if (level >= i + 1) tick(cx, px(g[2] - 6), py(g[1] - 36), 13 * k);
    });
  }
  function tick(cx, x, y, r) {
    cx.fillStyle = '#58b947'; cx.strokeStyle = '#fff8e7'; cx.lineWidth = 2.5;
    cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fill(); cx.stroke();
    cx.beginPath(); cx.moveTo(x - r * 0.45, y); cx.lineTo(x - r * 0.1, y + r * 0.4); cx.lineTo(x + r * 0.5, y - r * 0.35); cx.stroke();
  }
  function drawBee(cx, A, b, size) {
    const s = size || beeSize(), im = A.get('bee01') || A.get('bugBee');
    const bob = b.mode === 'held' ? 0 : Math.sin(b.ph * 4) * 3, shake = b.wiggle ? Math.sin(b.ph * 40) * 0.18 : 0;
    const guidedBee = guided && b === guided;
    cx.save(); cx.translate(b.x, b.y + bob);
    // Soft pulse on the bee the dashed arrow starts from (Ted: no pointing finger)
    if (guidedBee && b.mode !== 'home' && b.mode !== 'in') {
      const pulse = 0.55 + 0.45 * Math.sin(clock * 4.2);
      const ring = cx.createRadialGradient(0, 0, s * 0.15, 0, 0, s * 0.95);
      ring.addColorStop(0, 'rgba(255, 236, 120, ' + (0.55 * pulse) + ')');
      ring.addColorStop(0.55, 'rgba(255, 200, 60, ' + (0.28 * pulse) + ')');
      ring.addColorStop(1, 'rgba(255, 200, 60, 0)');
      cx.fillStyle = ring;
      cx.beginPath();
      cx.arc(0, 0, s * (0.95 + 0.06 * pulse), 0, 7);
      cx.fill();
    }
    if (b.pollen && b.mode !== 'home') {
      const g = cx.createRadialGradient(0, 0, s * 0.2, 0, 0, s * 0.72);
      g.addColorStop(0, 'rgba(255,246,170,0.9)'); g.addColorStop(1, 'rgba(255,240,140,0)');
      cx.fillStyle = g; cx.beginPath(); cx.arc(0, 0, s * (0.72 + 0.05 * Math.sin(clock * 5)), 0, 7); cx.fill();
    }
    cx.scale(b.face, 1); cx.rotate(shake + Math.sin(b.ph * 4) * 0.05);
    if (im) { const w = s, h = s * im.height / im.width; cx.drawImage(im, -w / 2, -h / 2 * (1 + 0.03 * Math.sin(b.ph * 30)), w, h * (1 + 0.03 * Math.sin(b.ph * 30))); }
    if (b.pollen) {
      cx.fillStyle = '#ffd23c'; cx.strokeStyle = '#b87410'; cx.lineWidth = 2;
      cx.beginPath(); cx.arc(-s * 0.02, s * 0.4, s * 0.15, 0, 7); cx.fill(); cx.stroke();
      cx.fillStyle = '#fff3b0'; cx.beginPath(); cx.arc(-s * 0.06, s * 0.36, s * 0.045, 0, 7); cx.fill();
    }
    cx.restore();
  }
  /** Ted redline: no pointing-finger hint — dashed arrow + guided-bee glow only. */
  function helpSpot() { return null; }

  return {
    PER_JAR, JARS, drawBee, drawWay, setView, start, press, drag, release, update, draw, helpSpot,
    medals, get jars() { return jars; }, get drops() { return drops; }, get done() { return !!done; }, get filling() { return doneT > 0; },
    peek: () => ({ arrow: (() => { const g = guide(); return g ? { x: g.x, y: g.y } : null; })(), jars, drops, done: !!done, bees: bees.map((b) => ({ x: b.x, y: b.y, pollen: b.pollen, mode: b.mode })), door: { x: px(DOOR.x), y: py(DOOR.y) },
      jarBoxes: GLASS.map((g) => ({ x: px(g[0]), y: py(g[1]), w: (g[2] - g[0]) * k, h: (g[3] - g[1]) * k })),
      medals: medalsBox() })
  };
})();
if (typeof window !== 'undefined') window.HGHive = HGHive;
