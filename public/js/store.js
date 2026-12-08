/* Where the book's data lives.
   server mode: talks to server.js (photos and book.json are saved on your server)
   local mode : no server found (preview or plain static hosting); edits stay in this browser only */
(function () {
  'use strict';
  const FB = window.FB, U = FB.U;

  const IDB = {
    db: null,
    open() {
      if (this.db) return Promise.resolve(this.db);
      return new Promise((res, rej) => {
        let r;
        try { r = indexedDB.open('flipbook-2026', 1); } catch (e) { rej(e); return; }
        r.onupgradeneeded = () => r.result.createObjectStore('kv');
        r.onsuccess = () => { this.db = r.result; res(this.db); };
        r.onerror = () => rej(r.error);
      });
    },
    async get(k) {
      const db = await this.open();
      return new Promise((res, rej) => { const t = db.transaction('kv').objectStore('kv').get(k); t.onsuccess = () => res(t.result); t.onerror = () => rej(t.error); });
    },
    async set(k, v) {
      const db = await this.open();
      return new Promise((res, rej) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = () => res(); t.onerror = () => rej(t.error); });
    }
  };
  const memory = new Map();   // fallback when IndexedDB is unavailable
  const blobUrls = new Map();

  const Store = (FB.Store = {
    mode: 'local',
    openEdit: true,
    password: '',
    knownIds: new Set(),

    trackBook(b) {
      this.knownIds.clear();
      if (!b || !b.pages) return;
      Object.values(b.pages).forEach((pg) => {
        if (pg && Array.isArray(pg.stickers)) pg.stickers.forEach((s) => { if (s && s.id) this.knownIds.add(s.id); });
      });
    },

    async init() {
      if (window.FB_PREVIEW) { this.mode = 'local'; this.openEdit = true; return; }
      try {
        const ctl = new AbortController();
        const timer = setTimeout(() => ctl.abort(), 3500);
        const r = await fetch('api/ping', { cache: 'no-store', signal: ctl.signal });
        clearTimeout(timer);
        if (r.ok) {
          const j = await r.json().catch(() => null);
          if (j && j.flipbook) {
            this.mode = 'server';
            this.openEdit = j.openEdit !== false;
          }
        }
      } catch (e) { /* no server: stay local */ }
      this.password = U.ss.get('fb-pw', '') || U.ls.get('fb-pw', '');
    },

    async loadBook() {
      if (this.mode === 'local') {
        try { const saved = await IDB.get('book'); if (saved && saved.pages) { this.trackBook(saved); return saved; } } catch (e) { if (memory.has('book')) return memory.get('book'); }
      }
      try {
        const r = await fetch(window.FB_PREVIEW ? 'data/book.json' : 'data/book.json?t=' + Date.now(), { cache: 'no-store' });
        if (r.ok) {
          const b = await r.json();
          this.trackBook(b);
          return b;
        }
      } catch (e) { /* fall through */ }
      return { pages: {} };
    },

    /* what the owner dropped into public/custom: background music and a desk picture */
    async custom() {
      if (window.FB_PREVIEW) return { music: [], desk: null };
      if (this.mode === 'server') {
        try { const r = await fetch('api/custom', { cache: 'no-store' }); if (r.ok) return await r.json(); } catch (e) { /* fall through */ }
      }
      const probe = async (u) => { try { const r = await fetch(u, { method: 'HEAD', cache: 'no-store' }); return r.ok ? u : null; } catch (e) { return null; } };
      const music = (await Promise.all(['custom/music.mp3', 'custom/music.m4a', 'custom/music.wav'].map(probe))).filter(Boolean).slice(0, 1);
      const desk = (await Promise.all(['custom/desk.jpg', 'custom/desk.png', 'custom/desk.webp'].map(probe))).filter(Boolean)[0] || null;
      return { music, desk };
    },

    async login(pw) {
      if (this.mode !== 'server') return true;
      const r = await fetch('api/login', { method: 'POST', headers: { 'x-edit-password': encodeURIComponent(pw) } });
      if (r.ok) { this.password = pw; return true; }
      if (r.status === 429) throw new Error('密码错误次数太多，请过 10 分钟再试');
      return false;
    },
    remember(pw, persist) {
      U.ss.set('fb-pw', pw);
      if (persist) U.ls.set('fb-pw', pw);
    },
    async authed() {
      if (this.mode !== 'server' || this.openEdit) return true;
      if (!this.password) return false;
      try { return await this.login(this.password); } catch (e) { return false; }
    },

    async saveBook(book, meta) {
      if (this.mode === 'server') {
        const payload = meta ? Object.assign({}, book, {
          _touchedPages: meta.pages || [],
          _touchedMeta: !!meta.meta,
          _knownIds: Array.from(this.knownIds)
        }) : book;
        const r = await fetch('api/save', { method: 'POST', headers: { 'content-type': 'application/json', 'x-edit-password': encodeURIComponent(this.password) }, body: JSON.stringify(payload) });
        if (r.status === 401) throw Object.assign(new Error('需要输入编辑密码（或重启一次 server.js 以生效免密模式）'), { auth: true });
        if (!r.ok) throw new Error('保存失败（' + r.status + '）');
        const j = await r.json().catch(() => null);
        this.trackBook((j && j.book) || book);
        return (j && j.book) || null;
      }
      try { await IDB.set('book', book); } catch (e) { memory.set('book', JSON.parse(JSON.stringify(book))); }
      return null;
    },

    async like(pageId, stickerId, delta) {
      if (this.mode === 'server') {
        const r = await fetch('api/like', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ pageId, stickerId, delta: delta === -1 ? -1 : 1 })
        });
        if (r.ok) {
          const j = await r.json().catch(() => null);
          if (j && typeof j.likes === 'number') return j.likes;
        }
      }
      return null;
    },

    async rsvpYes(book) {
      if (this.mode === 'server') {
        const r = await fetch('api/rsvp', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
        if (r.ok) {
          const j = await r.json().catch(() => null);
          if (j && typeof j.rsvpYes === 'number') return j.rsvpYes;
        }
      }
      if (book) {
        book.rsvpYes = (Number(book.rsvpYes) || 0) + 1;
        try { await IDB.set('book', book); } catch (e) { /* ignore */ }
        return book.rsvpYes;
      }
      return 1;
    },

    /* store an image; returns the src to put into book.json */
    async upload(blob, ext) {
      if (this.mode === 'server') {
        const r = await fetch('api/upload?ext=' + encodeURIComponent(ext), { method: 'POST', headers: { 'content-type': blob.type || 'application/octet-stream', 'x-edit-password': encodeURIComponent(this.password) }, body: blob });
        if (r.status === 401) throw Object.assign(new Error('需要重新输入密码'), { auth: true });
        if (r.status === 413) throw new Error('这张图片太大了');
        if (!r.ok) throw new Error('上传失败（' + r.status + '）');
        const j = await r.json();
        return j.url;
      }
      const id = 'idb:' + U.uid();
      try { await IDB.set(id, blob); } catch (e) { memory.set(id, blob); }
      blobUrls.set(id, URL.createObjectURL(blob));
      return id;
    },

    /* set an <img> src, resolving locally stored images */
    setImg(img, src) {
      if (!src) return;
      if (src.indexOf('idb:') !== 0) { img.src = src; return; }
      if (blobUrls.has(src)) { img.src = blobUrls.get(src); return; }
      img.dataset.pending = src;
      (async () => {
        let blob = null;
        try { blob = await IDB.get(src); } catch (e) { blob = memory.get(src); }
        if (!blob) return;
        if (!blobUrls.has(src)) blobUrls.set(src, URL.createObjectURL(blob));
        if (img.dataset.pending === src) img.src = blobUrls.get(src);
      })();
    },
    async resolve(src) {
      if (!src) return '';
      if (src.indexOf('idb:') !== 0) return src;
      if (blobUrls.has(src)) return blobUrls.get(src);
      let blob = null;
      try { blob = await IDB.get(src); } catch (e) { blob = memory.get(src); }
      if (!blob) return '';
      if (!blobUrls.has(src)) blobUrls.set(src, URL.createObjectURL(blob));
      return blobUrls.get(src);
    },
    srcUrl(src) { return src && src.indexOf('idb:') === 0 ? (blobUrls.get(src) || '') : src; }
  });
})();
