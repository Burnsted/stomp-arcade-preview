'use strict';
/**
 * Batch T1: the game as an app on the phone.
 * HGInstall.installed()       opened from its own icon: no browser bar to hide, so the game never asks for full screen,
 *                             and Android never shows "To exit full screen..."
 * HGInstall.draw(cx, at, text) the "Add to my phone" sign in Settings. It shows only when Chrome on Android says the game can be
 *                             added and it is not added yet. A grown-up holds it 2 seconds, then Android asks.
 */
const HGInstall = (() => {
  const HOLD = 2000;
  let offer = null, heldAt = 0, spot = null, done = 0;
  const mode = (m) => { try { return matchMedia('(display-mode: ' + m + ')').matches; } catch (e) { return false; } };
  // Read once at opening: later on, full screen in the browser would also answer "fullscreen"
  const asApp = mode('standalone') || mode('minimal-ui') || (mode('fullscreen') && !document.fullscreenElement) || navigator.standalone === true;
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e; });
  addEventListener('appinstalled', () => { offer = null; done = 1; });
  const android = () => /Android/i.test(navigator.userAgent);
  const can = () => !!(offer && !done && !asApp && android());
  const frac = () => (heldAt ? Math.min(1, (performance.now() - heldAt) / HOLD) : 0);

  function draw(cx, at, text) {
    spot = null;
    if (!can()) { heldAt = 0; return null; }
    const PC = window.HGPaintCards, f = frac();
    if (!PC || !PC.drawHangSign) return null;
    PC.drawHangSign(cx, at.x, at.y, at.w, at.h, f >= 1 ? 'Let go!' : 'Add to my phone', { arrow: false, tint: 'rgba(110,160,70,0.28)' });
    if (f > 0) { cx.save(); cx.fillStyle = 'rgba(150, 210, 90, 0.35)'; cx.beginPath(); cx.roundRect(at.x + 8, at.y + 8, (at.w - 16) * f, at.h - 12, 10); cx.fill(); cx.restore(); }
    text('Grown-ups: hold', at.x + at.w / 2, at.y + at.h + 13);
    return (spot = { x: at.x, y: at.y, w: at.w, h: at.h });
  }
  /** True when the sign took this touch. */
  function press(p) {
    if (!spot || !can() || p.x < spot.x || p.x > spot.x + spot.w || p.y < spot.y || p.y > spot.y + spot.h) return false;
    heldAt = performance.now();
    return true;
  }
  function up(e) {
    const ok = heldAt && frac() >= 1 && e.type === 'pointerup', o = offer; heldAt = 0;
    if (!ok || !o) return;
    offer = null;                              // Chrome allows one question for each offer and sends a new one later
    try { o.prompt(); if (o.userChoice) o.userChoice.then((c) => { if (c && c.outcome === 'accepted') done = 1; }).catch(() => {}); } catch (err) {}
  }
  addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);
  return { installed: () => asApp, can, draw, press };
})();
window.HGInstall = HGInstall;
