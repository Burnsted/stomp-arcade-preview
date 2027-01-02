'use strict';
/**
 * One sound and one small picture answer for every touch (Batch F3).
 * Sounds: assets/audio-f (original, about 75 KB), fetched after her first touch. Until one has
 * arrived, or if it can't load, the old tone in js/audio.js plays instead, so nothing is ever silent.
 * It plays through the game's own audio, so mute, hiding the page and the run music work as before.
 *
 * HGFeedback.play(name, step)          one of SOUNDS; step raises the pitch of 'catch'
 * HGFeedback.bind({ hits, state })     where the buttons are, so the touched one can glow
 * HGFeedback.draw(cx)                  once per frame, last
 */
const HGFeedback = (() => {
  // A bigger event takes over from a smaller one that happens in the same moment
  const SOUNDS = { tap: 1, locked: 2, fill: 3, water: 3, catch: 4, miss: 5, grow: 5, trace: 6, bug: 7, level: 8 };
  const GAP = 90, STREAK = 1600, MAX_GLOW = 0.34;
  const bufs = {}, plays = [];
  let loading = 0, gain = null, last = { at: -1e9, name: '', src: null }, streak = 0, streakAt = -1e9;
  let host = null, glow = null, pressed = null, bits = [], touch = { x: 0, y: 0, at: -1e9 }, clock = 0, lastSign = '', lastPhase = '', look = 0;
  const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const now = () => performance.now();
  const old = {};                                            // the tones as they were

  function load() {
    if (loading) return;
    loading = 1;
    const ac = AudioFX.ensure();
    if (!ac) return;
    Object.keys(SOUNDS).forEach((k) => {
      fetch('assets/audio-f/' + k + '.mp3').then((r) => (r.ok ? r.arrayBuffer() : null))
        .then((b) => b && new Promise((ok, no) => ac.decodeAudioData(b, ok, no)))   // the older form, for old Safari
        .then((d) => { if (d) bufs[k] = d; }).catch(() => {});
    });
    ['sparkle', 'petal'].forEach((k) => pic(k));
  }
  const pics = {};
  function pic(k) {
    if (!pics[k]) { pics[k] = new Image(); pics[k].src = 'assets/feedback-f/' + k + '.svg'; }
    return pics[k].complete && pics[k].naturalWidth ? pics[k] : null;
  }

  /** True when this moment's sound is taken care of (played, or a bigger one is already playing). */
  function play(name, step) {
    if (!SOUNDS[name] || AudioFX.isMuted() || document.hidden) return !!SOUNDS[name];
    const t = now();
    if (t - last.at < GAP) {
      if (SOUNDS[name] <= SOUNDS[last.name]) return true;
      if (last.src) try { last.src.stop(); } catch (e) {}
    }
    if (name === 'catch') { streak = t - streakAt < STREAK ? Math.min(7, streak + 1) : 0; streakAt = t; }
    last = { at: t, name, src: null };
    plays.push({ name, at: Math.round(t) }); if (plays.length > 60) plays.shift();
    const ac = bufs[name] && AudioFX.ensure();
    if (!ac) return false;
    try {
      if (!gain) { gain = ac.createGain(); gain.gain.value = 0.55; gain.connect(ac.destination); }
      const s = ac.createBufferSource();
      s.buffer = bufs[name];
      const up = name === 'catch' ? [0, 2, 4, 5, 7, 9, 11, 12][step == null ? streak : Math.min(7, step)] : 0;
      s.playbackRate.value = Math.pow(2, up / 12);
      s.connect(gain); s.start();
      last.src = s;
    } catch (e) { return false; }
    return true;
  }

  /** The tones the game already asks for, answered by the new sounds. */
  const MAP = { ui: 'tap', rustle: 'locked', pick: 'catch', plant: 'fill', water: 'water', grow: 'grow', ouch: 'miss', bouquetFull: 'level', sunrise: 'level', upgrade: 'level' };
  /** The game's soft "swish" means three things: this is locked, not that one, or only the net going by. */
  function swishIs() {
    const st = host ? host.state() : '';
    if (/^(MENU|ACHIEVE|CBNMAP|BADGES|TITLE)$/.test(st) || (window.HGLevelsE && HGLevelsE.peek().phase)) return 'locked';
    return /^(CBN|MARKET|SHOP)$/.test(st) ? 'miss' : '';
  }
  Object.keys(MAP).forEach((k) => {
    if (typeof AudioFX[k] !== 'function') return;
    old[k] = AudioFX[k];
    AudioFX[k] = (...a) => {
      const name = k === 'rustle' ? swishIs() : MAP[k];
      if (!name) { old[k](...a); return; }
      if (name === 'locked') answerNo(); else if (k !== 'ui' && now() - touch.at < 400) sparkle(touch.x, touch.y, name === 'miss' ? 0 : 5);
      const was = last.at;
      if (!play(name) && last.at !== was) old[k](...a);
    };
  });
  const setMuted = AudioFX.setMuted;
  AudioFX.setMuted = (m) => { setMuted(m); if (gain) gain.gain.value = m ? 0 : 0.55; // also a sound still ringing under the last one
    if (m && last.src) { try { last.src.stop(); } catch (e) {} last.src = null; } };

  /* ---------- the picture answer ---------- */
  const SKIP = /^(sceneHaven|verChip|spots|cbnPageBox|page|scroll|dir|safe)/;
  /** The smallest button under her finger. */
  function buttonAt(x, y) {
    const area = innerWidth * innerHeight * 0.3;
    let best = null, size = area;
    const walk = (o, deep) => {
      if (!o || typeof o !== 'object' || deep > 3) return;
      if (typeof o.x === 'number' && o.w > 0 && o.h > 0) {
        const a = o.w * o.h;
        if (a < size && x >= o.x && x <= o.x + o.w && y >= o.y && y <= o.y + o.h) { best = { x: o.x, y: o.y, w: o.w, h: o.h }; size = a; }
        return;
      }
      (Array.isArray(o) ? o : Object.keys(o).filter((k) => !SKIP.test(k)).map((k) => o[k])).forEach((q) => walk(q, deep + 1));
    };
    try { walk(host.hits(), 0); } catch (e) {}
    try { if (window.HGLevelsE) walk(HGLevelsE.peek().hits, 1); } catch (e) {}
    try { if (window.HGColorStudio && /^COLOR/.test(host.state())) walk(HGColorStudio.peek().hits, 0); } catch (e) {}
    return best;
  }
  /** Which page she is on: a glow never stays behind on the next one. */
  const screen = () => host.state() + (window.HGLevelsE ? HGLevelsE.peek().phase : '');
  function onTouch(e) {
    load();
    const p = host && host.at ? host.at(e) : { x: e.clientX, y: e.clientY }; // the game may be drawn smaller than its page
    touch = { x: p.x, y: p.y, at: now() };
    const b = host && buttonAt(touch.x, touch.y);
    pressed = b;
    glow = b ? { b, t: 0, no: 0, on: screen() } : null;
  }
  addEventListener('pointerdown', onTouch, { capture: true, passive: true });

  function sparkle(x, y, n) {
    if (calm) return;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.5, v = 70 + 34 * ((i * 7) % 3);
      bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, t: 0, k: i % 3 === 2 ? 'petal' : 'sparkle', r: 11 + (i % 3) * 3 });
    }
    if (bits.length > 24) bits = bits.slice(-24);
  }
  function answerNo() { if (pressed && now() - touch.at < 2000) glow = { b: pressed, t: 0, no: 1, on: '' }; }

  /** Events that make no tone of their own today. */
  function watch() {
    if (++look % 6) return;
    try { const s = window.HGBugs1 && HGBugs1.peek().sign || ''; if (s && s !== lastSign) play('bug'); lastSign = s; } catch (e) {}
    try {
      const p = window.HGLevelsE ? HGLevelsE.peek().phase : '';
      if (p !== lastPhase) { if (p === 'finish') play('level'); else if (p === 'again') play('miss'); lastPhase = p; }
    } catch (e) {}
  }
  if (window.HGColorStudio) {
    const move = HGColorStudio.move, press = HGColorStudio.press;
    HGColorStudio.move = (x, y, id) => { const r = move(x, y, id); if (r && r.type === 'trace-done') { play('trace'); sparkle(x, y, 9); } return r; };
    HGColorStudio.press = (x, y, id) => { const r = press(x, y, id); if (r && r.type === 'done') { play('level'); sparkle(x, y, 9); } return r; };
  }

  function draw(cx) {
    const t = now(), dt = Math.min(0.05, clock ? (t - clock) / 1000 : 0.016);
    clock = t;
    watch();
    if (glow) {
      glow.t += dt;
      const life = glow.no ? 0.75 : 0.24, u = glow.t / life;
      if (u >= 1 || !glow.no && glow.on !== screen()) glow = null;
      else {
        const b = glow.b, dx = glow.no && !calm ? Math.sin(u * Math.PI * 5) * 5 * (1 - u) : 0, a = 1 - u;
        cx.save();
        cx.beginPath();
        const r = Math.min(14, b.w / 4, b.h / 4), x = b.x + dx, y = b.y;
        cx.moveTo(x + r, y); cx.arcTo(x + b.w, y, x + b.w, y + b.h, r); cx.arcTo(x + b.w, y + b.h, x, y + b.h, r); cx.arcTo(x, y + b.h, x, y, r); cx.arcTo(x, y, x + b.w, y, r); cx.closePath();
        cx.globalAlpha = a * MAX_GLOW; cx.fillStyle = glow.no ? '#8f8577' : '#fff3b0'; cx.fill();
        cx.globalAlpha = a; cx.lineWidth = 4; cx.strokeStyle = glow.no ? '#8f8577' : '#ffb21a'; cx.stroke();
        if (glow.no && window.HGLevelsE && HGLevelsE.lock) { cx.globalAlpha = Math.min(1, a * 3); HGLevelsE.lock(cx, b.x + b.w / 2 + dx * 1.6, b.y + b.h / 2, Math.max(14, Math.min(30, Math.min(b.w, b.h) * 0.2))); }
        cx.restore();
      }
    }
    if (bits.length) {
      cx.save();
      bits.forEach((q) => {
        q.t += dt; q.vy += 150 * dt; q.x += q.vx * dt; q.y += q.vy * dt;
        const im = pic(q.k), k = Math.max(0, 1 - q.t / 0.6);
        if (im) { cx.globalAlpha = Math.min(1, k * 1.6); cx.drawImage(im, q.x - q.r, q.y - q.r, q.r * 2, q.r * 2); }
      });
      cx.restore();
      bits = bits.filter((q) => q.t < 0.6);
    }
  }

  return { SOUNDS: Object.keys(SOUNDS), play, draw, bind: (h) => { host = h; }, sparkle, peek: () => ({ loaded: Object.keys(bufs), plays: plays.slice(), glow: glow && Object.assign({}, glow), bits: bits.length }) };
})();
window.HGFeedback = HGFeedback;
