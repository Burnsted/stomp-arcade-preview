'use strict';
/** Finished Color Book pictures: a clean copy to look at, keep as a file, or print. */
window.HGMyPictures = (() => {
  // The private preview page saves files through its own helper; everywhere else the browser does it.
  const hosted = () => !!(window.claude && typeof claude.use === 'function');
  let helper = null;
  const getHelper = () => helper || (helper = hosted() ? Promise.resolve(claude.use('downloads')).catch(() => null) : Promise.resolve(null));
  let ready = null;      // { id, canvas, blob, name }: made when a picture opens, so a tap can save it at once

  /** The colored picture with its lines, no numbers, on white paper. */
  function clip(fillCanvas, ink, box, long) {
    const fw = fillCanvas.width, fh = fillCanvas.height;
    const bw = box[2] * fw, bh = box[3] * fh;
    const k = long / Math.max(bw, bh), pad = Math.round(long * 0.04);
    const c = document.createElement('canvas');
    c.width = Math.round(bw * k) + pad * 2; c.height = Math.round(bh * k) + pad * 2;
    const g = c.getContext('2d');
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height);
    g.imageSmoothingQuality = 'high';
    [fillCanvas, ink].forEach((img) => {
      const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
      g.drawImage(img, box[0] * iw, box[1] * ih, box[2] * iw, box[3] * ih, pad, pad, bw * k, bh * k);
    });
    return c;
  }
  function prepare(id, title, canvas) {
    getHelper();
    if (ready && ready.id === id) return;
    const it = ready = { id, canvas, blob: null, name: title.replace(/[^\w ]+/g, '').trim().replace(/ +/g, '-') + '.png' };
    canvas.toBlob((b) => { it.blob = it.blob || b; }, 'image/png');
  }
  /** The browser makes that blob in its spare time, which can take seconds in a busy game. A tap never waits for it. */
  function blobNow(it) {
    if (it && !it.blob) {
      const raw = atob(it.canvas.toDataURL('image/png').split(',')[1]), bytes = new Uint8Array(raw.length);
      for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
      it.blob = new Blob([bytes], { type: 'image/png' });
    }
    return it && it.blob;
  }

  /** On an iPad or iPhone the share sheet is the way into Photos, Files and Print. Android's has no plain "save", so there the file is downloaded. */
  const appleTouch = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

  /** Resolves 'saved', or 'no' when it was turned down or could not be done. */
  async function saveFile() {
    const it = ready;
    if (!blobNow(it)) return 'no';
    try {
      const d = await Promise.race([getHelper(), new Promise((ok) => setTimeout(() => ok(null), 2500))]);
      if (d) { await d.save({ filename: it.name, data: it.blob }); return 'saved'; }
      const file = new File([it.blob], it.name, { type: 'image/png' });
      if (appleTouch() && navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file] }); return 'saved'; }
        catch (e) { if (e && e.name === 'AbortError') return 'no'; }   // she closed the sheet; anything else falls through to a download
      }
      if (hosted()) return 'no';                     // a plain download is blocked on that page
      const a = document.createElement('a');
      a.href = URL.createObjectURL(it.blob); a.download = it.name;
      document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      return 'saved';
    } catch (e) { return 'no'; }
  }

  /** Resolves 'print' when the print window opened, 'no' when this browser would not open one. */
  function print() {
    const it = ready;
    if (!blobNow(it)) return Promise.resolve('no');
    return new Promise((done) => {
      const box = document.createElement('div');
      box.id = 'hg-print';
      const css = document.createElement('style');
      css.textContent = '#hg-print{display:none}@media print{@page{margin:12mm}html,body{background:#fff!important;height:auto!important;overflow:visible!important;position:static!important}'
        + 'body>*:not(#hg-print){display:none!important}#hg-print{display:block!important;text-align:center}#hg-print img{max-width:100%;max-height:235mm}}@media print and (orientation:landscape){#hg-print img{max-height:170mm}}';
      const img = new Image();
      box.append(css, img);
      let opened = false;
      const saw = () => { opened = true; };
      window.addEventListener('beforeprint', saw, { once: true });
      const clean = () => { box.remove(); URL.revokeObjectURL(img.src); };
      window.addEventListener('afterprint', () => setTimeout(clean, 500), { once: true });
      img.onload = () => {
        document.body.append(box);
        try { window.print(); } catch (e) {}
        setTimeout(() => {
          window.removeEventListener('beforeprint', saw);
          if (!opened) clean();
          done(opened ? 'print' : 'no');
        }, 900);
      };
      img.onerror = () => done('no');
      img.src = URL.createObjectURL(it.blob);
    });
  }
  return { clip, prepare, saveFile, print, isReady: () => !!(ready && ready.blob), peek: () => ready };
})();
