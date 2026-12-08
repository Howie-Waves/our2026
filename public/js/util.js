/* Small helpers shared by every other script. */
(function () {
  'use strict';
  const FB = (window.FB = window.FB || {});
  const U = (FB.U = {});

  FB.CFG = Object.assign({
    year: 2026,
    pageW: 1200,      // width of one page, in design units (your month images: 1200 x 1800)
    pageH: 1800,      // full page height = top half (illustration) + bottom half (calendar)
    rings: true,      // wire-o rings along the binding
    maxDepth: 5       // how many pages peek out of each stack
  }, window.FB_CONFIG || {});

  U.clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  U.lerp = (a, b, t) => a + (b - a) * t;
  U.smooth = (e0, e1, x) => { const t = U.clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
  U.rng = (seed) => { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };
  U.hash = (str) => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  U.uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  U.pad = (n) => String(n).padStart(2, '0');
  U.daysInMonth = (y, m) => new Date(y, m, 0).getDate();
  U.firstWeekdayMon = (y, m) => (new Date(y, m - 1, 1).getDay() + 6) % 7; // Monday = 0
  U.iso = (y, m, d) => `${y}-${U.pad(m)}-${U.pad(d)}`;
  U.parseIso = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? { y: +m[1], m: +m[2], d: +m[3] } : null; };
  U.fmtDate = (s) => {
    const p = U.parseIso(s); if (!p) return '';
    const wd = '日一二三四五六'[new Date(p.y, p.m - 1, p.d).getDay()];
    return `${p.m}月${p.d}日 星期${wd}`;
  };
  U.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  U.el = function (tag, cls, attrs) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (attrs) for (const k in attrs) {
      if (k === 'text') e.textContent = attrs[k];
      else if (k === 'style') e.style.cssText = attrs[k];
      else e.setAttribute(k, attrs[k]);
    }
    return e;
  };
  U.debounce = (fn, ms) => { let t; const f = (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; f.flush = () => { clearTimeout(t); fn(); }; return f; };
  U.sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  U.ls = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } }
  };
  U.ss = {
    get(k, d) { try { const v = sessionStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } }
  };

  /* ---- toast ---- */
  let toastTimer = 0;
  U.toast = function (msg, ms) {
    const t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('on'), ms || 2600);
  };

  /* ---- boutique stationery dialog: fields [{id,label,value,multiline,placeholder,type}] -> values | null ---- */
  U.dialog = function (opt) {
    return new Promise((resolve) => {
      const bg = U.el('div', 'mbg');
      const m = U.el('form', 'modal');
      m.setAttribute('role', 'dialog');
      const head = U.el('div', 'modal-head');
      const hWrap = U.el('div', 'modal-title-wrap');
      hWrap.appendChild(U.el('div', 'modal-eyebrow', { text: opt.eyebrow || '✦ 2026 · 手账便签' }));
      hWrap.appendChild(U.el('h3', '', { text: opt.title || '' }));
      const closeX = U.el('button', 'modal-x', { type: 'button', 'aria-label': '关闭', text: '✕' });
      head.append(hWrap, closeX);
      m.appendChild(head);
      if (opt.text) m.appendChild(U.el('p', 'modal-desc', { text: opt.text }));
      const inputs = {};
      (opt.fields || []).forEach((f, i) => {
        const id = 'dlg-' + f.id;
        if (f.type === 'checkbox') {
          const row = U.el('label', 'chk');
          const inp = U.el('input', '', { type: 'checkbox', id });
          inp.checked = !!f.value;
          row.appendChild(inp); row.appendChild(document.createTextNode(f.label));
          m.appendChild(row); inputs[f.id] = inp; return;
        }
        const fld = U.el('div', 'modal-fld' + (f.multiline ? ' is-paper' : ''));
        if (f.label) fld.appendChild(U.el('label', '', { for: id, text: f.label }));
        const inp = f.multiline ? U.el('textarea', '', { id, rows: f.rows || 4 }) : U.el('input', '', { id, type: f.type || 'text', autocomplete: 'off' });
        inp.value = f.value == null ? '' : f.value;
        if (f.placeholder) inp.placeholder = f.placeholder;
        if (f.maxlength) inp.maxLength = f.maxlength;
        fld.appendChild(inp);
        if (f.multiline && f.maxlength) {
          const cnt = U.el('span', 'fld-cnt', { text: `${inp.value.length} / ${f.maxlength}` });
          inp.addEventListener('input', () => { cnt.textContent = `${inp.value.length} / ${f.maxlength}`; });
          fld.appendChild(cnt);
        }
        m.appendChild(fld);
        inputs[f.id] = inp;
        if (i === 0) setTimeout(() => { try { inp.focus(); } catch (e) { /* ignore */ } }, 90);
      });
      const btns = U.el('div', 'btns');
      const cancel = U.el('button', 'btn-cancel', { type: 'button', text: opt.cancelText || '取消' });
      const ok = U.el('button', 'pri', { type: 'submit', text: opt.okText || '好' });
      if (opt.cancelText !== false) btns.appendChild(cancel);
      btns.appendChild(ok);
      m.appendChild(btns);
      bg.appendChild(m);
      document.body.appendChild(bg);
      const done = (v) => { bg.remove(); document.removeEventListener('keydown', onKey, true); resolve(v); };
      const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); done(null); } e.stopPropagation(); };
      document.addEventListener('keydown', onKey, true);
      cancel.onclick = closeX.onclick = () => done(null);
      bg.addEventListener('pointerdown', (e) => { if (e.target === bg) done(null); });
      m.onsubmit = (e) => {
        e.preventDefault();
        const out = {};
        for (const k in inputs) out[k] = inputs[k].type === 'checkbox' ? inputs[k].checked : inputs[k].value;
        done(out);
      };
    });
  };
  U.confirm = (title, text, okText) => U.dialog({ title, text, okText: okText || '确定', fields: [] }).then((v) => !!v);

  /* ---- EXIF: read the date a JPEG photo was taken ---- */
  U.readExifDate = function (buf) {
    try {
      const v = new DataView(buf);
      if (v.byteLength < 4 || v.getUint16(0) !== 0xffd8) return null;
      let off = 2;
      while (off + 4 < v.byteLength) {
        const marker = v.getUint16(off);
        if ((marker & 0xff00) !== 0xff00) break;
        const len = v.getUint16(off + 2);
        if (marker === 0xffe1 && off + 10 < v.byteLength && v.getUint32(off + 4) === 0x45786966) {
          const tiff = off + 10;
          const le = v.getUint16(tiff) === 0x4949;
          const g16 = (p) => v.getUint16(p, le);
          const g32 = (p) => v.getUint32(p, le);
          const str = (p, n) => { let s = ''; for (let i = 0; i < n && p + i < v.byteLength; i++) { const c = v.getUint8(p + i); if (!c) break; s += String.fromCharCode(c); } return s; };
          const find = (ifd, tag) => { if (ifd + 2 > v.byteLength) return 0; const n = g16(ifd); for (let i = 0; i < n; i++) { const e = ifd + 2 + i * 12; if (e + 12 > v.byteLength) break; if (g16(e) === tag) return e; } return 0; };
          const ifd0 = tiff + g32(tiff + 4);
          let dt = null;
          const ex = find(ifd0, 0x8769);
          if (ex) {
            const exif = tiff + g32(ex + 8);
            for (const t of [0x9003, 0x9004]) { const e = find(exif, t); if (e) { dt = str(tiff + g32(e + 8), 19); break; } }
          }
          if (!dt) { const e = find(ifd0, 0x0132); if (e) dt = str(tiff + g32(e + 8), 19); }
          if (dt && /^\d{4}:\d{2}:\d{2}/.test(dt) && dt.slice(0, 4) !== '0000') return dt.slice(0, 10).replace(/:/g, '-');
          return null;
        }
        if (marker === 0xffda) break;
        off += 2 + len;
      }
    } catch (e) { /* not a readable JPEG */ }
    return null;
  };

  /* ---- image processing: shrink, re-encode (drops GPS and other metadata), detect transparency ---- */
  function loadImg(src) {
    return new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => res(img);
      img.onerror = () => rej(new Error('decode'));
      img.src = src;
    });
  }
  function toBlob(canvas, type, q) {
    return new Promise((res) => {
      try { canvas.toBlob((b) => res(b), type, q); } catch (e) { res(null); }
    });
  }
  function draw(img, max, bg) {
    const w0 = img.naturalWidth, h0 = img.naturalHeight;
    const s = Math.min(1, max / Math.max(w0, h0));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w0 * s));
    c.height = Math.max(1, Math.round(h0 * s));
    const ctx = c.getContext('2d');
    if (bg) { ctx.fillStyle = bg; ctx.fillRect(0, 0, c.width, c.height); }
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return c;
  }
  function hasAlpha(c) {
    try {
      const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      let clear = 0;
      for (let i = 3; i < d.length; i += 16) if (d[i] < 245) { clear++; if (clear > 40) return true; }
    } catch (e) { /* tainted or unsupported */ }
    return false;
  }
  async function encode(c, alpha, q) {
    let b = await toBlob(c, 'image/webp', q);
    if (b && b.type === 'image/webp') return { blob: b, ext: 'webp' };
    if (alpha) { b = await toBlob(c, 'image/png'); return { blob: b, ext: 'png' }; }
    b = await toBlob(c, 'image/jpeg', q);
    return { blob: b, ext: 'jpg' };
  }
  U.processImage = async function (file, opts) {
    opts = opts || {};
    const url = URL.createObjectURL(file);
    try {
      const img = await loadImg(url);
      if (!img.naturalWidth) throw new Error('decode');
      const mayAlpha = /png|webp|gif/i.test(file.type || '') || /\.(png|webp|gif)$/i.test(file.name || '');
      const small = draw(img, opts.thumb || 520, opts.bg);
      const alpha = !opts.bg && mayAlpha && hasAlpha(small);
      const big = draw(img, opts.full || 1400, opts.bg);
      const t = await encode(small, alpha, 0.82);
      const f = await encode(big, alpha, 0.8);
      if (!t.blob || !f.blob) throw new Error('encode');
      return { thumb: t.blob, thumbExt: t.ext, full: f.blob, fullExt: f.ext, w: img.naturalWidth, h: img.naturalHeight, alpha };
    } finally {
      URL.revokeObjectURL(url);
    }
  };

  /* ---- video: shrink to a short, small, silent loop in the browser (≈1–2 MB) before uploading ---- */
  U.isVideo = (f) => /^video\//.test(f.type || '') || /\.(mp4|mov|m4v|webm)$/i.test(f.name || '');
  U.processVideo = async function (file, onProgress) {
    const MAX_SEC = 12, MAX_SIDE = 540;
    const url = URL.createObjectURL(file);
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.preload = 'auto'; v.src = url;
    const once = (ev) => new Promise((res, rej) => {
      const ok = () => { cleanup(); res(); }, bad = () => { cleanup(); rej(new Error('这个视频打不开')); };
      const cleanup = () => { v.removeEventListener(ev, ok); v.removeEventListener('error', bad); };
      v.addEventListener(ev, ok); v.addEventListener('error', bad);
    });
    try {
      await once('loadedmetadata');
      if (!v.videoWidth) throw new Error('这个视频打不开');
      const dur = Math.min(isFinite(v.duration) ? v.duration : MAX_SEC, MAX_SEC);
      const sc = Math.min(1, MAX_SIDE / Math.max(v.videoWidth, v.videoHeight));
      const w = Math.max(2, Math.round((v.videoWidth * sc) / 2) * 2), h = Math.max(2, Math.round((v.videoHeight * sc) / 2) * 2);
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const g = c.getContext('2d');
      v.currentTime = Math.min(0.2, dur / 3);
      await once('seeked');
      g.drawImage(v, 0, 0, w, h);
      const poster = await toBlob(c, 'image/jpeg', 0.8);
      const types = ['video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
      const type = window.MediaRecorder && c.captureStream ? types.find((t) => { try { return MediaRecorder.isTypeSupported(t); } catch (e) { return false; } }) : null;
      if (!type) {
        if (file.size > 12 * 1024 * 1024) throw new Error('这个浏览器压缩不了视频，换手机或 Chrome 试试，或者先剪短一点');
        return { video: file, videoExt: /webm/i.test(file.type) ? 'webm' : 'mp4', poster, w, h };
      }
      const stream = c.captureStream(30);
      const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 1100000 });
      const chunks = [];
      rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
      const stopped = new Promise((res) => { rec.onstop = res; });
      v.currentTime = 0;
      await once('seeked');
      rec.start(250);
      await v.play();
      await new Promise((res) => {
        let done = false;
        const fin = () => { if (!done) { done = true; res(); } };
        v.addEventListener('ended', fin, { once: true });
        setTimeout(fin, (dur + 4) * 1000);
        const step = () => {
          if (done) return;
          g.drawImage(v, 0, 0, w, h);
          if (onProgress) onProgress(Math.min(1, v.currentTime / dur));
          if (v.ended || v.currentTime >= dur) { fin(); return; }
          (v.requestVideoFrameCallback ? v.requestVideoFrameCallback.bind(v) : requestAnimationFrame)(step);
        };
        step();
      });
      v.pause();
      rec.stop();
      await stopped;
      const out = new Blob(chunks, { type: type.split(';')[0] });
      if (!out.size) throw new Error('视频压缩失败');
      return { video: out, videoExt: /mp4/.test(type) ? 'mp4' : 'webm', poster, w, h };
    } finally {
      try { v.removeAttribute('src'); v.load(); } catch (e) { /* ignore */ }
      URL.revokeObjectURL(url);
    }
  };
})();
