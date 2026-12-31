'use strict';
/**
 * Local-only problem list for grown-ups.
 * Stores version, screen, error, time, device type on this device.
 * Nothing sends by itself — a grown-up can copy the list to share with Ted.
 */
(function (global) {
  const KEY = 'havensGarden.problems.v1';
  const MAX = 40;

  function deviceType() {
    try {
      const ua = navigator.userAgent || '';
      const touch = navigator.maxTouchPoints > 1;
      if (/iPad|Tablet/i.test(ua) || (touch && Math.min(screen.width, screen.height) >= 600)) return 'tablet';
      if (/iPhone|Android.+Mobile/i.test(ua)) return 'phone';
      if (/Android/i.test(ua)) return 'tablet';
      return touch ? 'tablet' : 'desktop';
    } catch (e) {
      return 'unknown';
    }
  }

  function read() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch (e) {
      return [];
    }
  }

  function write(list) {
    try {
      localStorage.setItem(KEY, JSON.stringify(list.slice(-MAX)));
    } catch (e) {}
  }

  function log(entry) {
    const row = {
      at: Date.now(),
      ver: String((entry && entry.ver) || (global.HavensGarden && HavensGarden.VER) || ''),
      screen: String((entry && entry.screen) || ''),
      error: String((entry && entry.error) || '').slice(0, 240),
      device: String((entry && entry.device) || deviceType())
    };
    if (!row.error) return row;
    const list = read();
    list.push(row);
    write(list);
    return row;
  }

  function list() {
    return read().slice().reverse();
  }

  function clear() {
    try { localStorage.removeItem(KEY); } catch (e) {}
  }

  /** Plain text a grown-up can copy — no email address embedded. */
  function shareText() {
    const rows = list();
    if (!rows.length) return "Haven's Garden — no problems logged on this device.";
    const lines = ["Haven's Garden — problem list (this device only)", ''];
    rows.forEach((r, i) => {
      const when = r.at ? new Date(r.at).toISOString() : '';
      lines.push((i + 1) + '. ' + when);
      lines.push('   version: ' + (r.ver || '?'));
      lines.push('   screen: ' + (r.screen || '?'));
      lines.push('   device: ' + (r.device || '?'));
      lines.push('   error: ' + (r.error || '?'));
      lines.push('');
    });
    return lines.join('\n');
  }

  function installHandlers(getScreen, getVer) {
    const screenOf = typeof getScreen === 'function' ? getScreen : () => '';
    const verOf = typeof getVer === 'function' ? getVer : () => '';
    global.addEventListener('error', (ev) => {
      try {
        log({
          ver: verOf(),
          screen: screenOf(),
          error: (ev && (ev.message || (ev.error && ev.error.message))) || 'error'
        });
      } catch (e) {}
    });
    global.addEventListener('unhandledrejection', (ev) => {
      try {
        const reason = ev && ev.reason;
        const msg = reason && (reason.message || String(reason));
        log({ ver: verOf(), screen: screenOf(), error: msg || 'unhandledrejection' });
      } catch (e) {}
    });
  }

  global.HGProblems = { KEY, log, list, clear, shareText, deviceType, installHandlers };
})(typeof window !== 'undefined' ? window : globalThis);
