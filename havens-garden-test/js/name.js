'use strict';
/**
 * First-time name screen. Big letters, her own keyboard, no word or name suggestions,
 * so she spells it herself. The name goes back to the game and stays in this tablet's save.
 */
const HGName = (() => {
  const MAX = 12;
  const ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
  let el = null, letters = '', opts = {}, asking = false;

  const CSS = `
#nameAsk{position:fixed;inset:0;z-index:8;background:#FEF9E9;color:#4A2E1B;font-family:Fredoka,system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:space-evenly;padding:max(14px,env(safe-area-inset-top)) 8px max(18px,env(safe-area-inset-bottom));box-sizing:border-box;text-align:center;touch-action:manipulation}
#nameAsk h1{margin:0;font-size:clamp(32px,8.6vw,60px);font-weight:700;line-height:1.1;overflow-wrap:anywhere}
#nameAsk p{margin:8px 0 0;font-size:clamp(20px,5vw,30px);font-weight:500}
#nameBox{min-height:1.35em;min-width:min(86vw,560px);max-width:94vw;box-sizing:border-box;padding:4px 14px;background:#fff;border:4px solid #4A2E1B;border-radius:14px;font-size:clamp(40px,11vw,84px);font-weight:700;line-height:1.25;white-space:pre}
#nameBox.long{font-size:clamp(30px,8vw,64px)}
#nameBox i{display:inline-block;width:4px;height:.85em;margin-left:4px;vertical-align:-.08em;background:#e2559a;animation:nameBlink 1s steps(2) infinite}
@keyframes nameBlink{50%{opacity:0}}
#nameKeys{width:min(100%,820px)}
#nameKeys div{display:flex;justify-content:center;gap:clamp(3px,1vw,9px);margin-bottom:clamp(6px,1.2vw,10px)}
#nameAsk button{font:700 clamp(24px,6vw,40px)/1 Fredoka,system-ui,sans-serif;color:#1e1814;border:3px solid #4A2E1B;border-radius:10px;background:#fff;padding:0;margin:0;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
#nameKeys button{flex:1 1 0;max-width:76px;height:clamp(54px,8.4vh,80px)}
#nameKeys button:active{background:#ffe08a}
#nameAsk .big{height:clamp(58px,8.6vh,84px);padding:0 clamp(16px,5vw,40px);max-width:none;flex:0 1 auto;font-size:clamp(22px,5.4vw,34px)}
#nameAsk .go{background:#5ecf7a}#nameAsk .no{background:#ffd4a8}#nameAsk .go[disabled]{background:#e6e0d2;color:#8d8371;border-color:#b7ac98}
#nameRow{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}
@media (max-height:560px){#nameKeys button,#nameAsk .big{height:44px}#nameAsk h1{font-size:28px}#nameBox{font-size:34px}}`;

  function pretty(s) { return s.toLowerCase().replace(/(^|[ ])([a-z])/g, (m, a, b) => a + b.toUpperCase()); }
  function name() { return pretty(letters.replace(/ +/g, ' ').trim()); }

  function press(k) {
    if (asking) return;
    if (k === 'DEL') letters = letters.slice(0, -1);
    else if (k === ' ') { if (letters && !letters.endsWith(' ') && letters.length < MAX) letters += ' '; }
    else if (letters.length < MAX) letters += k;
    if (opts.onKey) opts.onKey();
    paintName();
  }
  function paintName() {
    const b = el.querySelector('#nameBox');
    b.textContent = pretty(letters);
    b.classList.toggle('long', letters.length > 8);
    b.appendChild(document.createElement('i'));
    el.querySelector('.go').disabled = name().length < 2;
  }
  function btn(txt, cls, fn, label) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = txt; if (cls) b.className = cls; if (label) b.setAttribute('aria-label', label);
    b.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
    return b;
  }
  function head(h, p) {
    const d = document.createElement('div'), a = document.createElement('h1'), c = document.createElement('p');
    a.textContent = h; c.textContent = p; d.append(a, c); return d;
  }
  function typing() {
    asking = false; el.textContent = '';
    const box = document.createElement('div'); box.id = 'nameBox'; box.setAttribute('aria-live', 'polite');
    const keys = document.createElement('div'); keys.id = 'nameKeys';
    ROWS.forEach((r) => { const d = document.createElement('div'); for (const ch of r) d.append(btn(ch, '', () => press(ch))); keys.append(d); });
    const row = document.createElement('div'); row.id = 'nameRow';
    row.append(btn('Erase', 'big no', () => press('DEL')), btn('Space', 'big', () => press(' ')), btn('Done!', 'big go', confirm));
    el.append(head('What is your name?', 'Tap the letters to spell it.'), box, keys, row);
    paintName();
  }
  function confirm() {
    const n = name(); if (n.length < 2) return;
    if (opts.onKey) opts.onKey();
    asking = true; el.textContent = '';
    const row = document.createElement('div'); row.id = 'nameRow';
    row.append(btn('Fix it', 'big no', typing), btn("Yes, let's play!", 'big go', () => { close(); opts.onDone(n); }));
    el.append(head('Hi, ' + n + '!', 'Did you spell it right?'), row);
  }
  function onKeyDown(e) {
    if (!el) return;
    e.stopImmediatePropagation();
    if (e.key === 'Escape' && opts.canClose) { close(); return; }
    if (e.key === 'Enter') { if (e.target && e.target.tagName === 'BUTTON') return; e.preventDefault(); if (!asking) confirm(); return; }
    if (e.key === 'Backspace') { e.preventDefault(); press('DEL'); return; }
    if (/^[a-z]$/i.test(e.key)) { e.preventDefault(); press(e.key.toUpperCase()); }
  }
  function close() {
    if (el) el.remove(); el = null; asking = false;
    window.removeEventListener('keydown', onKeyDown, true);
  }
  function open(o) {
    if (el) close();
    opts = o || {}; letters = String(opts.start || '').toUpperCase().slice(0, MAX);
    if (!document.getElementById('nameCss')) { const s = document.createElement('style'); s.id = 'nameCss'; s.textContent = CSS; document.head.append(s); }
    el = document.createElement('div'); el.id = 'nameAsk'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'What is your name?');
    // The game blocks touches page-wide; without this an iPad would never "click" these buttons
    ['touchstart', 'touchend', 'pointerdown', 'pointerup'].forEach((t) => el.addEventListener(t, (e) => e.stopPropagation(), { passive: true }));
    document.body.append(el);
    window.addEventListener('keydown', onKeyDown, true);
    typing();
  }
  return { open, close, isOpen: () => !!el };
})();
window.HGName = HGName;
