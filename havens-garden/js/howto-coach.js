'use strict';
/**
 * Haven's Garden — kid how-to coach (show, don't tell).
 * Research rules (Subway Surfers / AC / Happy Color / Khan Kids / NN/g):
 *  - ~1–2s Bees-style painted arrow showing the exact move
 *  - one short big line of 5-year-old words
 *  - first visit auto-plays; later visits skip unless "?" is tapped
 *  - soft pulsing glow on the next tappable thing after ~4s idle
 */
const HGCoach = (function () {
  const IDLE_SEC = 4;
  const HOWTO_SEC = 1.7;

  /** Per-mode tip line + gesture kind. Goal numbers come from the host. */
  const TIPS = {
    menu: { line: 'Tap a place!', gesture: 'tap' },
    run: { line: 'Swipe to run!', gesture: 'swipe' },
    greenhouse: { line: 'Tap a pot!', gesture: 'tap' },
    outdoor: { line: 'Tap a bed!', gesture: 'tap' },
    market: { line: 'Tap to sell!', gesture: 'tap' },
    hive: { line: 'Tap a bee!', gesture: 'tap' },
    butterflies: { line: 'Hold to run!', gesture: 'hold' },
    color: { line: 'Pick Color by Numbers, Free Draw, or Trace!', gesture: 'tap' },
    night: { line: 'Slide the jar!', gesture: 'drag' },
    badges: { line: 'See your stars!', gesture: 'tap' }
  };

  let phase = null; // null | 'howto' | 'goal'
  let mode = '';
  let t = 0;
  let idleT = 0;
  let forceHowto = 0;
  let lastPtrAge = 0;
  let goalOpts = null;
  let howtoHit = null;
  let helpHit = null;
  let goalGoHit = null;
  let host = null; // { getSeen, setSeen, drawGoal, onGoalGo, glowRect, W, H, top }

  function tipFor(id) {
    return TIPS[id] || TIPS.menu;
  }

  function bind(h) {
    host = h || null;
  }

  function seenMap() {
    if (!host || !host.getSeen) return {};
    return host.getSeen() || {};
  }

  function markSeen(id) {
    if (!host || !host.setSeen) return;
    const m = seenMap();
    m[id] = 1;
    host.setSeen(m);
  }

  function isSeen(id) {
    return !!(seenMap()[id]);
  }

  /** Open goal card (and first-time how-to after Go). Returns true if a card is showing. */
  function openGoal(id, opts) {
    mode = id;
    goalOpts = opts || {};
    forceHowto = 0;
    idleT = 0;
    lastPtrAge = 0;
    t = 0;
    phase = 'goal';
    return true;
  }

  /** Force the arrow how-to (from "?"). */
  function replayHowto(id) {
    mode = id || mode;
    // Ted 194: Flower Run uses small L/R arrows beside Haven — never the cream text card
    if (mode === 'run') {
      markSeen('run');
      forceHowto = 0;
      phase = null;
      t = 0;
      idleT = 0;
      if (host && host.pulseRunSwipe) host.pulseRunSwipe();
      return true;
    }
    forceHowto = 1;
    phase = 'howto';
    t = 0;
    idleT = 0;
    return true;
  }

  /** Auto-show how-to on first visit when the mode has no separate goal card. */
  function maybeAutoHowto(id) {
    mode = id;
    // Ted 194: runner owns the Level-1 swipe arrows; skip "Swipe to run!" card over Goal
    if (id === 'run') {
      markSeen('run');
      forceHowto = 0;
      phase = null;
      t = 0;
      idleT = 0;
      if (host && host.pulseRunSwipe) host.pulseRunSwipe();
      return false;
    }
    if (forceHowto || !isSeen(id)) {
      phase = 'howto';
      t = 0;
      idleT = 0;
      return true;
    }
    phase = null;
    return false;
  }

  function closeHowto() {
    if (mode) markSeen(mode);
    forceHowto = 0;
    phase = null;
    t = 0;
  }

  function closeGoal() {
    // Finger demo lives ON the start card — Go! marks how-to seen (no second overlay)
    if (mode) markSeen(mode);
    forceHowto = 0;
    phase = null;
    t = 0;
  }

  function active() {
    return phase === 'howto' || phase === 'goal';
  }

  function showingHowto() {
    return phase === 'howto';
  }

  function showingGoal() {
    return phase === 'goal';
  }

  function noteInput() {
    idleT = 0;
    lastPtrAge = 0;
  }

  function update(dt) {
    if (!dt || dt < 0) return;
    lastPtrAge += dt;
    if (phase === 'howto') {
      t += dt;
      if (t >= HOWTO_SEC) closeHowto();
      return;
    }
    if (phase === 'goal') {
      t += dt;
      return;
    }
    if (active()) return;
    idleT += dt;
  }

  function idleReady() {
    return !active() && idleT >= IDLE_SEC;
  }

  /** Soft gold pulse around a hit rect (or point). */
  function drawGlow(cx, rect, pulse) {
    if (!rect || !cx) return;
    const u = pulse != null ? pulse : (0.55 + 0.45 * Math.sin(idleT * 3.4));
    const pad = 10 + u * 8;
    const x = rect.x - pad;
    const y = rect.y - pad;
    const w = rect.w + pad * 2;
    const h = rect.h + pad * 2;
    cx.save();
    cx.globalAlpha = 0.22 + 0.28 * u;
    // An oval of light that fades to nothing: a cut-off gradient left a yellow square around the pot
    cx.translate(x + w / 2, y + h / 2); cx.scale(w * 0.68, h * 0.68);
    const g = cx.createRadialGradient(0, 0, 0.15, 0, 0, 1);
    g.addColorStop(0, 'rgba(255, 230, 120, 0.95)');
    g.addColorStop(1, 'rgba(255, 200, 80, 0)');
    cx.fillStyle = g;
    cx.beginPath(); cx.arc(0, 0, 1, 0, 7);
    cx.fill();
    cx.restore();
  }

  /**
   * Bees-style painted arrow (Ted: no pointing hands anywhere).
   * Same API as the old finger so every how-to / demo call site keeps working.
   * Animates for swipe / tap / drag / hold.
   */
  function drawFinger(cx, x, y, gesture, age, opts) {
    const sc = (opts && opts.scale) || 1;
    const u = Math.min(1, age / 0.25);
    let fx = x, fy = y, ang = -Math.PI / 2; // tip points at the action
    if (gesture === 'swipe') {
      fx = x + Math.sin(age * 3.6) * 28 * sc;
      fy = y + Math.sin(age * 7.2) * 2 * sc;
      ang = 0; // point right along the swipe
    } else if (gesture === 'drag') {
      fx = x + Math.sin(age * 2.8) * 36 * sc;
      fy = y + Math.cos(age * 2.2) * 8 * sc;
      ang = Math.atan2(Math.cos(age * 2.2) * 0.35, Math.cos(age * 2.8));
    } else if (gesture === 'hold') {
      const press = 0.5 + 0.5 * Math.sin(age * 2.2);
      fy = y + 4 * sc + press * 8 * sc;
      fx = x;
      ang = -Math.PI / 2;
    } else {
      const tap = Math.abs(Math.sin(age * 6.5));
      fy = y + tap * 12 * sc;
      fx = x;
      ang = -Math.PI / 2;
    }
    const shaft = 42 * sc;
    const tipX = fx + Math.cos(ang) * 6 * sc;
    const tipY = fy + Math.sin(ang) * 6 * sc;
    const sx = tipX - Math.cos(ang) * shaft;
    const sy = tipY - Math.sin(ang) * shaft;
    cx.save();
    cx.globalAlpha = u;
    // Soft glow at tip
    cx.fillStyle = 'rgba(255, 220, 120, 0.32)';
    cx.beginPath();
    cx.arc(tipX, tipY, (14 + Math.abs(Math.sin(age * 8)) * 4) * sc, 0, 7);
    cx.fill();
    // Cream outline + painted shaft (Bees guide)
    cx.lineCap = 'round';
    cx.lineJoin = 'round';
    cx.setLineDash([10 * sc, 6 * sc]);
    cx.lineDashOffset = -age * 22;
    cx.strokeStyle = '#fff8e7';
    cx.lineWidth = 11 * sc;
    cx.beginPath(); cx.moveTo(sx, sy); cx.lineTo(tipX, tipY); cx.stroke();
    cx.strokeStyle = '#2a9fd8';
    cx.lineWidth = 6.5 * sc;
    cx.beginPath(); cx.moveTo(sx, sy); cx.lineTo(tipX, tipY); cx.stroke();
    cx.setLineDash([]);
    // Arrow head
    cx.translate(tipX, tipY);
    cx.rotate(ang);
    cx.beginPath();
    cx.moveTo(5 * sc, 0);
    cx.lineTo(-18 * sc, -12 * sc);
    cx.lineTo(-18 * sc, 12 * sc);
    cx.closePath();
    cx.strokeStyle = '#fff8e7';
    cx.lineWidth = 4 * sc;
    cx.stroke();
    cx.fillStyle = '#2a9fd8';
    cx.fill();
    cx.restore();
  }

  function drawHowtoOverlay(cx, view) {
    howtoHit = null;
    if (phase !== 'howto' || !host) return;
    // Never paint the run text card / foot arrow (Ted 194)
    if (mode === 'run') {
      closeHowto();
      if (host.pulseRunSwipe) host.pulseRunSwipe();
      return;
    }
    const W = view.W;
    const H = view.H;
    const tip = tipFor(mode);
    const target = (host.howtoPoint && host.howtoPoint(mode)) || { x: W * 0.5, y: H * 0.55 };
    cx.save();
    cx.fillStyle = 'rgba(20, 18, 28, 0.28)';
    cx.fillRect(0, 0, W, H);
    // Big kid line
    const bw = Math.min(W - 32, 340);
    const bh = 56;
    const bx = (W - bw) / 2;
    const by = (view.top || 40) + 18;
    cx.fillStyle = 'rgba(255, 248, 231, 0.96)';
    cx.strokeStyle = '#5a4030';
    cx.lineWidth = 2.4;
    if (cx.roundRect) {
      cx.beginPath();
      cx.roundRect(bx, by, bw, bh, 10);
      cx.fill();
      cx.stroke();
    } else {
      cx.fillRect(bx, by, bw, bh);
      cx.strokeRect(bx, by, bw, bh);
    }
    cx.fillStyle = '#1e1814';
    cx.font = '800 28px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center';
    cx.textBaseline = 'middle';
    cx.fillText(tip.line, W / 2, by + bh / 2 + 1);
    drawFinger(cx, target.x, target.y, tip.gesture, t);
    // Tap anywhere to skip
    howtoHit = { x: 0, y: 0, w: W, h: H };
    cx.restore();
  }

  function drawGoalOverlay(cx, view) {
    goalGoHit = null;
    if (phase !== 'goal' || !host) return;
    const tip = tipFor(mode);
    if (host.drawGoal) {
      const spots = host.drawGoal(cx, view, t, Object.assign({ gesture: tip.gesture, tipLine: tip.line }, goalOpts)) || {};
      goalGoHit = spots.go || spots.main || null;
      // Runner/start card already paints the arrow when gesture is set — only add one if asked
      if (spots.needFinger) {
        const fx = spots.demoX != null ? spots.demoX : view.W * 0.5;
        const fy = spots.demoY != null ? spots.demoY : (view.top || 40) + Math.min(view.H * 0.52, 360);
        drawFinger(cx, fx, fy, tip.gesture, t);
      }
      return;
    }
    // Ted 223: painted scroll help/goal card + hang-sign Go (not cream / green boxes)
    const W = view.W;
    const H = view.H;
    const top = view.top || 40;
    const o = goalOpts || {};
    const k = Math.max(0.86, Math.min(1.35, Math.min((W - 28) / 340, (H - top - 24) / 420)));
    const w = 340 * k;
    const h = 360 * k;
    const x = (W - w) / 2;
    const y = top + Math.max(8, (H - top - h) / 2);
    cx.save();
    cx.fillStyle = 'rgba(20,18,28,0.4)';
    cx.fillRect(0, 0, W, H);
    const scroll = (window.HGPaintCards && HGPaintCards.drawScroll)
      ? HGPaintCards.drawScroll(cx, x, y, w, h)
      : null;
    if (!scroll) {
      cx.fillStyle = '#FFF8E7';
      cx.strokeStyle = '#5a4030';
      cx.lineWidth = 3;
      if (cx.roundRect) { cx.beginPath(); cx.roundRect(x, y, w, h, 14); cx.fill(); cx.stroke(); }
      else { cx.fillRect(x, y, w, h); cx.strokeRect(x, y, w, h); }
    }
    const titleY = scroll ? scroll.contentTop + 28 * k : y + 42 * k;
    cx.fillStyle = '#1e1814';
    cx.font = '800 ' + Math.round(26 * k) + 'px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center';
    cx.fillText(o.title || 'Play!', W / 2, titleY);
    cx.font = '800 ' + Math.round(22 * k) + 'px Fredoka, system-ui, sans-serif';
    cx.fillStyle = '#2A6A38';
    cx.fillText((o.verb || 'Get') + ' ' + (o.count != null ? o.count : ''), W / 2, titleY + 58 * k);
    cx.fillStyle = '#5a4030';
    cx.font = '700 ' + Math.round(18 * k) + 'px Fredoka, system-ui, sans-serif';
    cx.fillText(o.tip || tipFor(mode).line, W / 2, titleY + 108 * k);
    if (o.have != null && o.need != null) {
      cx.fillText(o.have + ' / ' + o.need, W / 2, titleY + 148 * k);
    }
    const bw = 220 * k;
    const bh = 58 * k;
    const bx = W / 2 - bw / 2;
    const by = scroll ? Math.min(scroll.contentBot - bh - 4, y + h - 70 * k) : y + h - 70 * k;
    if (window.HGPaintCards) {
      goalGoHit = HGPaintCards.drawHangSign(cx, bx, by, bw, bh, 'Go!', { arrow: true });
    } else {
      cx.fillStyle = '#5ecf7a';
      if (cx.roundRect) { cx.beginPath(); cx.roundRect(bx, by, bw, bh, 12); cx.fill(); cx.stroke(); }
      else { cx.fillRect(bx, by, bw, bh); cx.strokeRect(bx, by, bw, bh); }
      cx.fillStyle = '#1e1814';
      cx.font = '800 ' + Math.round(28 * k) + 'px Fredoka, system-ui, sans-serif';
      cx.fillText('Go!', W / 2, by + bh * 0.68);
      goalGoHit = { x: bx, y: by, w: bw, h: bh };
    }
    // Animated move demo on the card
    drawFinger(cx, W / 2, y + h * 0.58, tipFor(mode).gesture, t);
    cx.restore();
  }

  /** Small "?" help chip — Ted 180: bottom-left (Home floats bottom-right). Market/greenhouse: top-right under chrome. */
  function drawHelpButton(cx, view) {
    helpHit = null;
    if (!host || active() || view.mode === 'menu') return null;   // Home explains itself with pictures; the ? lay on a tile and opened nothing
    const W = view.W;
    const H = view.H;
    const s = 44;
    const modeId = mode || view.mode || '';
    let x = 12;
    let y;
    if (modeId === 'market' && W > H * 1.1 && H < 520) {
      x = W - s - 12;
      y = (view.top || 40) + 182; // under chrome, clear of Sell + floating Home
    } else if (modeId === 'greenhouse') {
      x = W - s - 12;
      y = (view.top || 40) + (window.HGLevelsE && HGLevelsE.playing('greenhouse') ? (H < 520 ? 24 : 74) : 8);
      y = Math.max(y, (view.banner || 0) + 6); // never behind the banner (Claude J 190)
    } else if (modeId === 'hive' && W > H * 1.1 && H < 520) {
      x = W - s - 16;
      y = H - s - 74 - (view.safeBot || 0); // Haven stands in the left corner sideways, so it sits above Home
    } else if (modeId === 'outdoor') {
      y = H - s - 14 - (view.safeBot || 0); // bottom-left — door/Home stay on the right
    } else {
      y = H - s - 14 - (view.safeBot || 0);
    }
    cx.save();
    cx.fillStyle = 'rgba(255, 248, 231, 0.94)';
    cx.strokeStyle = '#5a4030';
    cx.lineWidth = 2.2;
    cx.beginPath();
    cx.arc(x + s / 2, y + s / 2, s / 2, 0, 7);
    cx.fill();
    cx.stroke();
    cx.fillStyle = '#3a2a18';
    cx.font = '800 26px Fredoka, system-ui, sans-serif';
    cx.textAlign = 'center';
    cx.textBaseline = 'middle';
    cx.fillText('?', x + s / 2, y + s / 2 + 1);
    cx.restore();
    helpHit = { x, y, w: s, h: s, mode: mode || view.mode || '' };
    return helpHit;
  }

  function draw(cx, view) {
    if (!cx || !host) return;
    drawGoalOverlay(cx, view);
    drawHowtoOverlay(cx, view);
    drawHelpButton(cx, view || {});
  }

  function inRect(p, r) {
    return !!(r && p && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h);
  }

  /** Returns true if the tap was consumed by the coach. */
  function handleTap(p) {
    if (!p) return false;
    noteInput();
    if (phase === 'howto') {
      closeHowto();
      return true;
    }
    if (phase === 'goal') {
      if (t < 0.28) return true; // ignore the open-tap
      if (!goalGoHit || inRect(p, goalGoHit) || true) {
        // whole card is Go (kid-friendly)
        closeGoal();
        if (host && host.onGoalGo) host.onGoalGo(mode, goalOpts);
        return true;
      }
      return true;
    }
    if (helpHit && p && p.x >= helpHit.x - 2 && p.x <= helpHit.x + helpHit.w + 2 && p.y >= helpHit.y - 2 && p.y <= helpHit.y + helpHit.h + 2) {
      replayHowto(helpHit.mode || mode);
      return true;
    }
    return false;
  }

  function peek() {
    return {
      phase,
      mode,
      t,
      idleT,
      idleReady: idleReady(),
      forceHowto: !!forceHowto,
      help: helpHit ? Object.assign({}, helpHit) : null,
      howto: howtoHit ? Object.assign({}, howtoHit) : null,
      goalGo: goalGoHit ? Object.assign({}, goalGoHit) : null,
      tips: TIPS
    };
  }

  function reset() {
    phase = null;
    mode = '';
    t = 0;
    idleT = 0;
    forceHowto = 0;
    goalOpts = null;
    howtoHit = null;
    helpHit = null;
    goalGoHit = null;
  }

  return {
    IDLE_SEC,
    HOWTO_SEC,
    TIPS,
    bind,
    openGoal,
    replayHowto,
    maybeAutoHowto,
    closeHowto,
    closeGoal,
    active,
    showingHowto,
    showingGoal,
    noteInput,
    update,
    idleReady,
    drawGlow,
    drawFinger,
    draw,
    drawHelpButton,
    handleTap,
    peek,
    reset,
    isSeen,
    markSeen,
    tipFor
  };
})();

window.HGCoach = HGCoach;
