'use strict';
/**
 * First-time name screen. Big letters, her own keyboard, no word or name suggestions,
 * so she spells it herself. The name goes back to the game and stays in this tablet's save.
 * Ted 225/226: painted meadow overlay — wood letter tiles, eraser, plank Space, flower Done.
 * Banner A is the real canvas chrome (hole at top); title + subtitle use separate planks.
 */
const HGName = (() => {
  const MAX = 12;
  const ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
  let el = null, letters = '', opts = {};
  let art = null;

  const CSS = `
#nameAsk{position:fixed;inset:0;z-index:8;color:#3b2416;font-family:Fredoka,system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:clamp(6px,1.4vh,14px);padding:0 8px max(14px,env(safe-area-inset-bottom));box-sizing:border-box;text-align:center;touch-action:manipulation;overflow:hidden;background:transparent}
#nameAsk::before{content:"";position:absolute;left:0;right:0;top:var(--nameBannerH,132px);bottom:0;z-index:0;pointer-events:none;
background-color:#6aaa48;
background-image:radial-gradient(ellipse at 50% 42%,rgba(255,248,220,0.08) 0%,rgba(42,28,12,0.18) 58%,rgba(28,16,8,0.48) 100%),url(assets/meadow/meadow-day.webp);
background-size:cover,cover;background-position:center,center;background-repeat:no-repeat,no-repeat}
#nameAsk>*{position:relative;z-index:1}
#nameBannerHole{flex:0 0 auto;width:100%;height:var(--nameBannerH,132px);pointer-events:none;margin:0;padding:0}
#nameHeadWrap{display:flex;flex-direction:column;align-items:center;gap:6px;width:min(94vw,520px)}
#nameMark{display:none;height:28px;width:auto;max-width:min(42vw,240px);flex:0 0 auto;object-fit:contain;filter:drop-shadow(0 2px 0 rgba(40,22,8,0.28))}
#nameHead{display:flex;align-items:center;justify-content:center;width:100%;min-height:clamp(52px,8.5vh,78px);padding:14px 28px 16px;box-sizing:border-box;background:url(assets/batch-l/signs/blank-game@2x.png) center/100% 100% no-repeat;filter:drop-shadow(0 4px 0 rgba(40,22,8,0.22))}
#nameSub{display:flex;align-items:center;justify-content:center;width:min(92%,420px);min-height:clamp(40px,6.2vh,56px);padding:12px 24px 14px;box-sizing:border-box;background:url(assets/batch-l/signs/blank-game@2x.png) center/100% 100% no-repeat;filter:drop-shadow(0 3px 0 rgba(40,22,8,0.18))}
#nameAsk h1{margin:0;font-size:clamp(26px,6.4vw,46px);font-weight:700;line-height:1.15;overflow-wrap:anywhere;color:#3b2416;text-shadow:0 1px 0 rgba(255,244,210,0.7)}
#nameAsk p{margin:0;font-size:clamp(15px,3.6vw,22px);font-weight:600;line-height:1.35;color:#5a3a1c;text-shadow:0 1px 0 rgba(255,244,210,0.55)}
#nameBox{min-height:1.35em;min-width:min(86vw,560px);max-width:94vw;box-sizing:border-box;padding:10px 22px 12px;background-color:transparent;background-repeat:no-repeat;background-position:center;background-size:100% 100%;border:0;border-radius:0;font-size:clamp(36px,10vw,76px);font-weight:700;line-height:1.25;white-space:pre;color:#3b2416;text-shadow:0 1px 0 rgba(255,244,210,0.55);filter:drop-shadow(0 3px 0 rgba(40,22,8,0.2))}
#nameBox.long{font-size:clamp(28px,7.4vw,58px)}
#nameBox i{display:inline-block;width:4px;height:.85em;margin-left:4px;vertical-align:-.08em;background:#c43d78;animation:nameBlink 1s steps(2) infinite}
@keyframes nameBlink{50%{opacity:0}}
#nameKeys{width:min(100%,820px);margin-top:auto}
#nameKeys div{display:flex;justify-content:center;gap:clamp(3px,1vw,9px);margin-bottom:clamp(6px,1.2vw,10px)}
#nameAsk button{font:700 clamp(22px,5.6vw,38px)/1 Fredoka,system-ui,sans-serif;color:#2a1608;border:0;border-radius:0;background-color:transparent;background-repeat:no-repeat;background-position:center;background-size:100% 100%;padding:0;margin:0;-webkit-tap-highlight-color:transparent;touch-action:manipulation;text-shadow:0 1px 0 rgba(255,236,196,0.75),0 0 6px rgba(255,244,210,0.45)}
#nameKeys button{flex:1 1 0;max-width:76px;height:clamp(54px,8.4vh,80px);clip-path:polygon(10% 6%,88% 3%,97% 14%,95% 86%,86% 97%,12% 95%,3% 82%,5% 16%)}
#nameKeys button:nth-child(3n){clip-path:polygon(8% 4%,92% 7%,98% 18%,94% 90%,84% 96%,9% 98%,2% 80%,6% 12%)}
#nameKeys button:nth-child(3n+1){clip-path:polygon(12% 3%,86% 5%,96% 12%,98% 84%,88% 98%,8% 94%,4% 86%,3% 18%)}
#nameKeys button:active{filter:brightness(1.08) saturate(1.08);transform:translateY(1px)}
#nameAsk .big{height:clamp(58px,8.6vh,84px);padding:0 clamp(14px,4vw,36px);max-width:none;flex:0 1 auto;font-size:clamp(20px,5vw,32px);min-width:clamp(92px,24vw,168px)}
#nameAsk .no{min-width:clamp(108px,28vw,180px);color:#5a2030;clip-path:polygon(8% 18%,22% 8%,78% 6%,94% 16%,98% 48%,92% 86%,70% 96%,18% 94%,4% 72%,3% 36%)}
#nameAsk .space{min-width:clamp(120px,32vw,220px);clip-path:polygon(4% 18%,10% 6%,90% 4%,97% 16%,98% 82%,90% 96%,8% 94%,2% 78%)}
#nameAsk .go{min-width:clamp(128px,34vw,220px);min-height:clamp(64px,10vh,96px);color:#fff8e0;text-shadow:0 2px 0 #1e4818,0 0 8px rgba(30,72,24,0.45);clip-path:polygon(50% 2%,62% 10%,78% 6%,86% 18%,98% 28%,90% 42%,98% 58%,88% 70%,92% 86%,74% 90%,62% 98%,50% 90%,38% 98%,26% 90%,8% 86%,12% 70%,2% 58%,10% 42%,2% 28%,14% 18%,22% 6%,38% 10%)}
#nameAsk .go[disabled]{opacity:.6;filter:saturate(.55) brightness(.96);color:#fff8e0;pointer-events:none}
#nameRow{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin:2px 0 4px}
@media (max-height:560px){#nameAsk{--nameBannerH:88px}#nameKeys button,#nameAsk .big{height:44px}#nameAsk .go{min-height:48px}#nameAsk h1{font-size:24px}#nameBox{font-size:32px;padding:6px 16px}#nameHead{padding:8px 18px 10px;min-height:44px}#nameSub{padding:6px 16px 8px;min-height:30px}#nameAsk p{font-size:14px}}
/* Sideways phone: letters, Erase, Space and Done! must all fit, or she can never leave this page.
   Ted 231: hide truncated Banner A (≤460px tall) and show a compact painted wordmark in the plank row. */
@media (max-height:460px){#nameAsk{--nameBannerH:0px;gap:4px;padding-bottom:max(6px,env(safe-area-inset-bottom))}#nameAsk::before{top:0}#nameBannerHole{display:none;height:0;margin:0;padding:0}#nameMark{display:block;height:22px;max-width:min(46vw,240px);margin:4px 0 0}#nameHeadWrap{flex-direction:column;flex-wrap:nowrap;justify-content:flex-start;align-items:center;gap:6px;width:min(94vw,520px)}#nameSub{display:none}#nameHead{width:min(86vw,460px);min-height:34px;padding:3px 16px 5px}#nameAsk h1{font-size:20px}#nameBox{font-size:26px;min-height:0;padding:3px 16px 4px}#nameKeys div{margin-bottom:4px}#nameKeys button{height:42px}#nameRow{margin:0}#nameAsk .big,#nameAsk .go{height:46px;min-height:46px}}
@media (max-height:384px){#nameMark{height:18px;max-width:min(40vw,190px);margin:2px 0 0}#nameHeadWrap{gap:4px}#nameHead{min-height:30px;padding:2px 14px 3px}#nameAsk h1{font-size:18px}#nameBox{font-size:22px}#nameKeys button{height:38px}#nameAsk .big,#nameAsk .go{height:42px;min-height:42px}}
@media (max-width:420px){#nameKeys button{max-width:42px}}`;

  function pretty(s) { return s.toLowerCase().replace(/(^|[ ])([a-z])/g, (m, a, b) => a + b.toUpperCase()); }
  function name() { return pretty(letters.replace(/ +/g, ' ').trim()); }

  function hash(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  function canvasURL(w, h, draw) {
    try {
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      const cx = c.getContext('2d');
      if (!cx) return '';
      draw(cx, w, h);
      return c.toDataURL('image/png');
    } catch (e) { return ''; }
  }

  function woodFill(cx, x, y, w, h, light) {
    const g = cx.createLinearGradient(x, y, x + w * 0.18, y + h);
    if (light) {
      g.addColorStop(0, '#f0d8a4'); g.addColorStop(0.45, '#d8b06a'); g.addColorStop(1, '#b07a38');
    } else {
      g.addColorStop(0, '#e0b56a'); g.addColorStop(0.42, '#c08a42'); g.addColorStop(1, '#7a4a1c');
    }
    cx.fillStyle = g;
  }

  function grain(cx, x, y, w, h, seed) {
    cx.save();
    cx.strokeStyle = 'rgba(70,36,12,0.28)';
    cx.lineWidth = 1.3;
    for (let i = 0; i < 5; i++) {
      const gy = y + 10 + i * ((h - 18) / 4.2);
      const wob = (hash(seed + i) - 0.5) * 5;
      cx.beginPath();
      cx.moveTo(x + 8, gy);
      cx.quadraticCurveTo(x + w * 0.5, gy + wob, x + w - 8, gy + wob * 0.4);
      cx.stroke();
    }
    cx.fillStyle = 'rgba(255,230,180,0.22)';
    cx.fillRect(x + 8, y + 6, w - 16, Math.max(6, h * 0.18));
    cx.restore();
  }

  function tilePath(cx, w, h, seed) {
    const j = (n, a) => (hash(seed + n) - 0.5) * a;
    cx.beginPath();
    cx.moveTo(10 + j(1, 4), 8 + j(2, 3));
    cx.quadraticCurveTo(w * 0.5, 2 + j(3, 3), w - 10 + j(4, 4), 9 + j(5, 3));
    cx.quadraticCurveTo(w - 2, h * 0.45, w - 8 + j(6, 3), h - 10 + j(7, 3));
    cx.quadraticCurveTo(w * 0.5, h - 2, 9 + j(8, 3), h - 8 + j(9, 3));
    cx.quadraticCurveTo(3, h * 0.5, 10 + j(1, 4), 8 + j(2, 3));
    cx.closePath();
  }

  function paintWoodTile(seed) {
    return canvasURL(128, 128, (cx, w, h) => {
      cx.clearRect(0, 0, w, h);
      cx.fillStyle = 'rgba(40,22,8,0.22)';
      tilePath(cx, w, h, seed + 3);
      cx.save(); cx.translate(2, 3); cx.fill(); cx.restore();
      woodFill(cx, 0, 0, w, h, true);
      tilePath(cx, w, h, seed);
      cx.fill();
      cx.save(); tilePath(cx, w, h, seed); cx.clip(); grain(cx, 0, 0, w, h, seed); cx.restore();
      cx.strokeStyle = '#4a2a10'; cx.lineWidth = 5; cx.lineJoin = 'round';
      tilePath(cx, w, h, seed); cx.stroke();
    });
  }

  function paintEraser() {
    return canvasURL(280, 120, (cx, w, h) => {
      cx.clearRect(0, 0, w, h);
      const path = () => {
        cx.beginPath();
        cx.moveTo(28, 22);
        cx.quadraticCurveTo(18, 18, 22, 40);
        cx.quadraticCurveTo(16, h * 0.55, 26, h - 22);
        cx.quadraticCurveTo(40, h - 10, w * 0.5, h - 14);
        cx.quadraticCurveTo(w - 36, h - 10, w - 22, h - 26);
        cx.quadraticCurveTo(w - 12, h * 0.5, w - 24, 24);
        cx.quadraticCurveTo(w - 40, 12, w * 0.55, 16);
        cx.quadraticCurveTo(70, 12, 28, 22);
        cx.closePath();
      };
      cx.fillStyle = 'rgba(40,22,8,0.2)';
      cx.save(); cx.translate(3, 4); path(); cx.fill(); cx.restore();
      const rubber = cx.createLinearGradient(0, 16, 0, h - 12);
      rubber.addColorStop(0, '#f7b0c4'); rubber.addColorStop(0.45, '#e87898'); rubber.addColorStop(1, '#c45070');
      cx.fillStyle = rubber; path(); cx.fill();
      cx.save(); path(); cx.clip();
      cx.fillStyle = '#f4efe4';
      cx.fillRect(0, h * 0.38, w, h * 0.2);
      cx.fillStyle = 'rgba(255,255,255,0.28)';
      cx.fillRect(24, 20, w - 50, 14);
      cx.restore();
      cx.strokeStyle = '#6a2838'; cx.lineWidth = 5; cx.lineJoin = 'round'; path(); cx.stroke();
    });
  }

  function paintSpacePlank() {
    return canvasURL(360, 120, (cx, w, h) => {
      cx.clearRect(0, 0, w, h);
      const path = () => {
        cx.beginPath();
        cx.moveTo(18, 16);
        cx.quadraticCurveTo(w * 0.5, 6, w - 16, 18);
        cx.quadraticCurveTo(w - 4, h * 0.5, w - 18, h - 16);
        cx.quadraticCurveTo(w * 0.5, h - 6, 16, h - 18);
        cx.quadraticCurveTo(6, h * 0.5, 18, 16);
        cx.closePath();
      };
      cx.fillStyle = 'rgba(40,22,8,0.22)';
      cx.save(); cx.translate(2, 4); path(); cx.fill(); cx.restore();
      woodFill(cx, 0, 0, w, h, false);
      path(); cx.fill();
      cx.save(); path(); cx.clip(); grain(cx, 0, 0, w, h, 19); cx.restore();
      cx.strokeStyle = '#4a2a10'; cx.lineWidth = 5; cx.lineJoin = 'round'; path(); cx.stroke();
    });
  }

  function paintDoneFlower() {
    // Always full color — disabled state uses CSS opacity ~60% + soft desaturate (Ted 226)
    return canvasURL(280, 160, (cx, w, h) => {
      cx.clearRect(0, 0, w, h);
      const cx0 = w * 0.5, cy0 = h * 0.5;
      cx.fillStyle = 'rgba(40,22,8,0.2)';
      cx.beginPath(); cx.ellipse(cx0 + 2, cy0 + 10, w * 0.34, 12, 0, 0, 7); cx.fill();
      const petal = '#5ecf7a';
      const petalDeep = '#2e8a40';
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4 - Math.PI / 8;
        cx.save();
        cx.translate(cx0 + Math.cos(a) * 38, cy0 + Math.sin(a) * 32);
        cx.rotate(a);
        const g = cx.createRadialGradient(-4, -4, 2, 0, 0, 28);
        g.addColorStop(0, '#9ae08a');
        g.addColorStop(1, petal);
        cx.fillStyle = g;
        cx.beginPath(); cx.ellipse(0, 0, 28, 16, 0, 0, 7); cx.fill();
        cx.strokeStyle = '#1e4818'; cx.lineWidth = 3; cx.stroke();
        cx.restore();
      }
      cx.fillStyle = petalDeep;
      cx.beginPath();
      cx.moveTo(cx0 - 18, cy0 + 28);
      cx.quadraticCurveTo(cx0 - 46, cy0 + 58, cx0 - 8, cy0 + 52);
      cx.quadraticCurveTo(cx0 - 22, cy0 + 40, cx0 - 18, cy0 + 28);
      cx.fill();
      cx.beginPath();
      cx.moveTo(cx0 + 16, cy0 + 30);
      cx.quadraticCurveTo(cx0 + 48, cy0 + 56, cx0 + 10, cy0 + 54);
      cx.quadraticCurveTo(cx0 + 24, cy0 + 40, cx0 + 16, cy0 + 30);
      cx.fill();
      const disk = cx.createRadialGradient(cx0 - 8, cy0 - 8, 4, cx0, cy0, 36);
      disk.addColorStop(0, '#ffe878');
      disk.addColorStop(1, '#e8a820');
      cx.fillStyle = disk;
      cx.beginPath(); cx.arc(cx0, cy0, 34, 0, 7); cx.fill();
      cx.strokeStyle = '#6a4010'; cx.lineWidth = 3.4; cx.stroke();
    });
  }

  function paintParchment() {
    return canvasURL(640, 140, (cx, w, h) => {
      cx.clearRect(0, 0, w, h);
      const path = () => {
        cx.beginPath();
        cx.moveTo(28, 18);
        cx.quadraticCurveTo(w * 0.5, 6, w - 26, 20);
        cx.quadraticCurveTo(w - 8, h * 0.5, w - 24, h - 18);
        cx.quadraticCurveTo(w * 0.5, h - 6, 26, h - 20);
        cx.quadraticCurveTo(10, h * 0.5, 28, 18);
        cx.closePath();
      };
      cx.fillStyle = 'rgba(40,22,8,0.2)';
      cx.save(); cx.translate(2, 4); path(); cx.fill(); cx.restore();
      const parch = cx.createLinearGradient(0, 10, w * 0.1, h);
      parch.addColorStop(0, '#f6e6bc'); parch.addColorStop(0.5, '#e8c990'); parch.addColorStop(1, '#d4b078');
      cx.fillStyle = parch; path(); cx.fill();
      cx.save(); path(); cx.clip();
      cx.strokeStyle = 'rgba(140,100,50,0.18)'; cx.lineWidth = 1.2;
      for (let i = 0; i < 6; i++) {
        const gy = 22 + i * 16;
        cx.beginPath(); cx.moveTo(24, gy); cx.lineTo(w - 24, gy + (i % 2 ? 1.5 : -1)); cx.stroke();
      }
      cx.restore();
      cx.strokeStyle = '#6a4420'; cx.lineWidth = 5; cx.lineJoin = 'round'; path(); cx.stroke();
      // rolled ends
      [[22, h * 0.5], [w - 22, h * 0.5]].forEach(([kx, ky]) => {
        const g = cx.createLinearGradient(kx - 12, ky - 28, kx + 12, ky + 28);
        g.addColorStop(0, '#e8c090'); g.addColorStop(1, '#8a5528');
        cx.fillStyle = g;
        cx.beginPath(); cx.ellipse(kx, ky, 14, h * 0.38, 0, 0, 7); cx.fill();
        cx.strokeStyle = '#4a2a10'; cx.lineWidth = 3; cx.stroke();
      });
    });
  }

  function ensureArt() {
    if (art) return art;
    const tiles = {};
    let n = 1;
    ROWS.join('').split('').forEach((ch) => { tiles[ch] = paintWoodTile(n++); });
    const done = paintDoneFlower();
    art = {
      tiles,
      erase: paintEraser(),
      space: paintSpacePlank(),
      done,
      doneOff: done,
      box: paintParchment()
    };
    return art;
  }

  function paintBtn(b, url) {
    if (url) b.style.backgroundImage = 'url(' + url + ')';
  }

  function press(k) {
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
    const go = el.querySelector('.go');
    const ready = name().length >= 2;
    go.disabled = !ready;
    paintBtn(go, ready ? art.done : art.doneOff);
  }
  function btn(txt, cls, fn, label) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = txt; if (cls) b.className = cls; if (label) b.setAttribute('aria-label', label);
    b.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
    return b;
  }
  function head(h, p) {
    const wrap = document.createElement('div'); wrap.id = 'nameHeadWrap';
    // Ted 231: painted wordmark for short landscape (CSS shows only at max-height ≤460)
    const mark = document.createElement('img');
    mark.id = 'nameMark';
    mark.src = 'assets/batch-g/banner/wordmark.svg';
    mark.alt = "Haven's Garden";
    mark.setAttribute('aria-hidden', 'true');
    mark.draggable = false;
    const title = document.createElement('div'); title.id = 'nameHead';
    const a = document.createElement('h1'); a.textContent = h; title.append(a);
    const sub = document.createElement('div'); sub.id = 'nameSub';
    const c = document.createElement('p'); c.textContent = p; sub.append(c);
    wrap.append(mark, title, sub);
    return wrap;
  }
  /** Reserve the canvas Banner A strip; pointer-events none so Worlds/coins stay tappable. */
  function bannerHole() {
    const d = document.createElement('div');
    d.id = 'nameBannerHole';
    d.setAttribute('aria-hidden', 'true');
    return d;
  }
  function syncBannerHole() {
    if (!el) return;
    let h = 132;
    try {
      // Ted 231: short landscape hides Banner A; meadow covers the top (wordmark in plank row)
      if (window.innerHeight <= 460 && window.innerWidth > window.innerHeight * 1.05) h = 0;
      else if (typeof chromeBannerBottom === 'number' && chromeBannerBottom > 40) h = Math.ceil(chromeBannerBottom + 4);
      else if (window.innerWidth >= 700) h = 148;
      else if (window.innerWidth > window.innerHeight * 1.05) h = 72;
      else h = Math.round(Math.min(148, Math.max(112, window.innerWidth * 0.3)));
    } catch (e) {}
    el.style.setProperty('--nameBannerH', h + 'px');
  }
  function typing() {
    el.textContent = '';
    ensureArt();
    syncBannerHole();
    const box = document.createElement('div'); box.id = 'nameBox'; box.setAttribute('aria-live', 'polite');
    paintBtn(box, art.box);
    const keys = document.createElement('div'); keys.id = 'nameKeys';
    ROWS.forEach((r) => {
      const d = document.createElement('div');
      for (const ch of r) {
        const b = btn(ch, '', () => press(ch));
        paintBtn(b, art.tiles[ch]);
        d.append(b);
      }
      keys.append(d);
    });
    const row = document.createElement('div'); row.id = 'nameRow';
    const erase = btn('Erase', 'big no', () => press('DEL'));
    const space = btn('Space', 'big space', () => press(' '));
    const done = btn('Done!', 'big go', finish);
    paintBtn(erase, art.erase);
    paintBtn(space, art.space);
    paintBtn(done, art.done);
    row.append(erase, space, done);
    el.append(bannerHole(), head('What is your name?', 'Tap the letters to spell it.'), box, keys, row);
    // Re-measure after a paint so Banner A height matches the live chrome
    requestAnimationFrame(() => { syncBannerHole(); requestAnimationFrame(syncBannerHole); });
    paintName();
  }
  /** Ted 195: Done! / Enter saves and closes right away — no spell-check confirm card. */
  function finish() {
    const n = name(); if (n.length < 2) return;
    if (opts.onKey) opts.onKey();
    close();
    if (opts.onDone) opts.onDone(n);
  }
  function onKeyDown(e) {
    if (!el) return;
    e.stopImmediatePropagation();
    if (e.key === 'Escape' && opts.canClose) { close(); return; }
    if (e.key === 'Enter') { if (e.target && e.target.tagName === 'BUTTON') return; e.preventDefault(); finish(); return; }
    if (e.key === 'Backspace') { e.preventDefault(); press('DEL'); return; }
    if (/^[a-z]$/i.test(e.key)) { e.preventDefault(); press(e.key.toUpperCase()); }
  }
  function close() {
    if (el) el.remove(); el = null;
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
