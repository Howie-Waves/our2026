/* The flip engine: leaves turning up and down around the middle binding. */
(function () {
  'use strict';
  const FB = window.FB, U = FB.U, CFG = FB.CFG, Art = FB.Art;
  const L = 14;                                   // leaves: cover, Jan..Dec, ending
  const LAST = L;                                 // states 0..14 (14 = only the back board left below)
  const RATIO = CFG.pageH / 2 / CFG.pageW;        // half-page height / width
  const TAPES = ['rgba(233,190,112,.62)', 'rgba(232,163,181,.6)', 'rgba(156,195,221,.62)', 'rgba(169,214,177,.6)', 'rgba(214,190,230,.6)'];
  const Book = (FB.Book = { L, LAST });
  let data = null;
  let s = 0;
  let PW = 360, PH = 270;
  const leaves = [];
  let raf = 0, lastT = 0;
  const tops = { down: null, up: null };
  const listeners = { change: [], settle: [] };
  const $ = {};
  FB.reduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  Book.on = (ev, fn) => listeners[ev].push(fn);
  const emit = (ev, a) => listeners[ev].forEach((f) => { try { f(a); } catch (e) { console.error(e); } });
  const pageId = (Book.pageId = (p) => (p === 0 ? 'cover' : p <= 12 ? 'm' + p : p === 13 ? 'end' : 'back'));
  Book.pageName = (p) => (p === 0 ? '封面' : p <= 12 ? p + ' 月' : p === 13 ? '结尾' : '封底');
  Book.state = () => s;
  Book.dims = () => ({ PW, PH });
  Book.data = () => data;
  Book.replaceData = (next) => { if (next && typeof next === 'object') { data = next; Book.refreshAll(); } };
  Book.busy = () => leaves.some((l) => l.anim || l.drag || l.mode === 'fly');
  Book.flipping = () => leaves.some((l) => l.drag || (l.anim && !l.anim.settle));

  /* ---------------- sound: a soft paper swish made with WebAudio ---------------- */
  const Snd = (FB.Snd = {
    on: U.ls.get('fb-sound', true), ctx: null, buf: null,
    unlock() {
      if (!this.on) return;
      try {
        if (!this.ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; this.ctx = new AC(); }
        if (this.ctx.state === 'suspended') this.ctx.resume();
      } catch (e) { /* audio unavailable */ }
    },
    noise() {
      if (this.buf) return this.buf;
      const c = this.ctx, len = Math.floor(c.sampleRate * 0.6);
      const b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) { last = last * 0.55 + (Math.random() * 2 - 1) * 0.45; d[i] = last; }
      return (this.buf = b);
    },
    flip(n) {
      if (!this.on || !this.ctx || this.ctx.state !== 'running') return;
      try {
        const c = this.ctx, t0 = c.currentTime, count = Math.min(n || 1, 6);
        for (let k = 0; k < count; k++) {
          const t = t0 + k * 0.075;
          const src = c.createBufferSource(); src.buffer = this.noise();
          const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.8;
          bp.frequency.setValueAtTime(650, t); bp.frequency.exponentialRampToValueAtTime(2400, t + 0.2);
          const g = c.createGain(), peak = count > 1 ? 0.06 : 0.1;
          g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
          src.connect(bp); bp.connect(g); g.connect(c.destination);
          src.start(t, Math.random() * 0.25, 0.3);
        }
      } catch (e) { /* ignore */ }
    },
    tap() {
      if (!this.on || !this.ctx || this.ctx.state !== 'running') return;
      try {
        const c = this.ctx, t = c.currentTime;
        const src = c.createBufferSource(); src.buffer = this.noise();
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520;
        const g = c.createGain();
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
        src.connect(lp); lp.connect(g); g.connect(c.destination);
        src.start(t, Math.random() * 0.3, 0.14);
      } catch (e) { /* ignore */ }
    },
    chime(pitch) {
      if (!this.on || !this.ctx || this.ctx.state !== 'running') return;
      try {
        const c = this.ctx, t = c.currentTime;
        const osc = c.createOscillator();
        const g = c.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(pitch || 659.25, t);
        osc.frequency.exponentialRampToValueAtTime((pitch || 659.25) * 1.25, t + 0.14);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.06, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
        osc.connect(g); g.connect(c.destination);
        osc.start(t); osc.stop(t + 0.36);
      } catch (e) { /* ignore */ }
    },
    toggle() { this.on = !this.on; U.ls.set('fb-sound', this.on); if (this.on) this.unlock(); return this.on; }
  });

  /* ---------------- page faces ---------------- */
  function extentY(st) {
    const wd = st.w * CFG.pageW, hd = (wd / (st.ar || 1)) * 1.3;
    return (0.5 * Math.sqrt(wd * wd + hd * hd)) / CFG.pageH;
  }
  function intersects(st, half, p) {
    if (p === 0) return half === 'bottom';
    const e = extentY(st);
    return half === 'top' ? st.y - e < 0.5 : st.y + e > 0.5;
  }

  Book.stickerEl = function (st, where, eager) {
    const e = U.el('div', 'sk ' + (st.style || 'photo'));
    e.dataset.id = st.id;
    const top = where === 'spread' ? st.y * 100 : where === 'top' ? st.y * 200 : (st.y - 0.5) * 200;
    const h = U.hash(st.id || 'sk');
    const phase = -((h % 50) / 10).toFixed(2);
    const bd = (4.4 + (h % 23) * 0.1).toFixed(2);
    const sway = (h % 2 ? 1 : -1) * (0.9 + (h % 5) * 0.16);
    e.style.cssText = `left:${(st.x * 100).toFixed(3)}%;top:${top.toFixed(3)}%;--w:${st.w};--rot:${st.rot || 0}deg;--ar:${st.ar || 1};--ph:${phase}s;--bd:${bd}s;--sway:${sway.toFixed(2)}deg;z-index:${st.z || 1}`;
    const ph = U.el('div', 'ph');
    let im;
    if (st.video) {
      im = U.el('video', 'im', { muted: '', loop: '', playsinline: '', 'webkit-playsinline': '', preload: eager ? 'auto' : 'none', 'aria-label': st.caption || '视频' });
      im.muted = true;
      FB.Store.resolve(st.src).then((u) => { if (u) im.poster = u; });
      FB.Store.setImg(im, st.video);
      if (eager) { const pl = im.play(); if (pl && pl.catch) pl.catch(() => {}); }
      e.classList.add('vid');
    } else {
      im = U.el('img', 'im', { alt: st.caption || '照片', draggable: 'false', decoding: 'async' });
      if (!eager) im.loading = 'lazy';
      FB.Store.setImg(im, st.src);
    }
    ph.appendChild(im);
    if (st.style === 'polaroid') ph.appendChild(U.el('span', 'pcap', { text: st.caption || '' }));
    e.appendChild(ph);
    if (st.tape && st.style !== 'cutout') {
      const t = U.el('i', 'tape');
      t.style.setProperty('--tape', TAPES[U.hash(st.id) % TAPES.length]);
      t.style.setProperty('--trot', ((U.hash(st.id + 't') % 15) - 7) + 'deg');
      e.appendChild(t);
    }
    return e;
  };

  function addDayNumbers(fc, p, pd) {
    if (pd.image || pd.bottom) return;
    const g = Art.gridFor(p, data);
    if (!g) return;
    const M = Art.MONTHS[p - 1];
    const taken = new Set();
    (pd.stickers || []).forEach((st) => { if (st.style === 'cutout') return; const c = Art.cellAt(g, st.x, st.y); if (c) taken.add(c.day); });
    const lay = U.el('div', 'nums');
    Art.cells(g).forEach((c) => {
      if (taken.has(c.day)) return;
      const left = c.x * 100, top = (c.y - 0.5) * 200, w = c.w * 100, h = c.h * 200;
      const dn = U.el('span', 'dn', { text: String(c.day) });
      dn.style.cssText = `left:${(left + w * 0.09).toFixed(2)}%;top:${(top + h * 0.07).toFixed(2)}%;` + (c.col >= 5 ? `color:${M.color}` : '');
      lay.appendChild(dn);
      const labels = Art.labelsFor(g.year, p, c.day);
      if (labels.length) {
        const fl = U.el('span', 'fl');
        fl.textContent = labels.join('\n');
        fl.style.cssText = `right:${(100 - left - w + w * 0.08).toFixed(2)}%;bottom:${(100 - top - h + h * 0.08).toFixed(2)}%;color:${M.color}`;
        lay.appendChild(fl);
      }
    });
    fc.appendChild(lay);
  }

  function buildFace(p, half) {
    const fc = U.el('div', 'fc');
    const pd = data.pages[pageId(p)] || {};
    let custom = null, full = false;
    if (p === 0) custom = half === 'bottom' ? pd.image || null : null;
    else if (half === 'top' && pd.top) custom = pd.top;
    else if (half === 'bottom' && pd.bottom) custom = pd.bottom;
    else if (pd.image) { custom = pd.image; full = true; }
    if (custom) {
      const img = U.el('img', 'pimg' + (full ? ' full' : '') + (full && half === 'bottom' ? ' lower' : ''), { alt: '', draggable: 'false', decoding: 'async' });
      FB.Store.setImg(img, custom);
      fc.appendChild(img);
    } else {
      const svg = Art.render(p, half, data);
      if (svg) { const art = U.el('div', 'art'); art.appendChild(svg); fc.appendChild(art); }
    }
    if (p >= 1 && p <= 12 && half === 'bottom') addDayNumbers(fc, p, pd);
    if (p === 13 && half === 'bottom' && !custom) {
      fc.appendChild(U.el('div', 'txt letter', { text: data.letter || '' }));
      if (data.signature) fc.appendChild(U.el('div', 'txt sign', { text: data.signature }));
      fc.appendChild(buildRsvpWidget());
    }
    if (p === 14 && half === 'bottom') {
      const b = U.el('button', 'close-book', { type: 'button', text: '合上本子' });
      b.addEventListener('click', (e) => { e.stopPropagation(); Book.flipTo(0); });
      fc.appendChild(b);
    }
    const stk = U.el('div', 'stk');
    (pd.stickers || []).forEach((st) => { if (intersects(st, half, p)) stk.appendChild(Book.stickerEl(st, half)); });
    fc.appendChild(stk);
    return fc;
  }

  function buildRsvpWidget() {
    const box = U.el('div', 'rsvp-box');
    const renderDone = (count) => {
      box.innerHTML = '';
      box.classList.add('done');
      const seal = U.el('button', 'rsvp-seal', { type: 'button' });
      const n = Math.max(1, Number(count) || 1);
      seal.innerHTML = `<span class="rs-icon">✿</span><span class="rs-main">已拉钩约定 2027 · 一起出发 ♥</span><span class="rs-sub">已有 ${n} 位朋友许下约定</span>`;
      seal.addEventListener('click', (e) => {
        e.stopPropagation();
        Snd.unlock(); Snd.chime(784);
        if (FB.Ambient && FB.Ambient.burst) FB.Ambient.burst(e.clientX, e.clientY, 'heart');
      });
      box.appendChild(seal);
    };
    const serverCount = Math.max(0, Number(data.rsvpYes) || 0);
    if (serverCount === 0 && U.ls.get('fb-rsvp-2027', false)) {
      U.ls.set('fb-rsvp-2027', false);
    }
    if (U.ls.get('fb-rsvp-2027', false)) {
      renderDone(serverCount);
      return box;
    }
    const btns = U.el('div', 'rsvp-btns');
    const yesB = U.el('button', 'rsvp-btn rsvp-yes', { type: 'button', text: '要！拉钩约定 ♥' });
    const noB = U.el('button', 'rsvp-btn rsvp-no', { type: 'button', text: '不要' });
    const sub = U.el('div', 'rsvp-count');
    const cnt = Number(data.rsvpYes) || 0;
    sub.textContent = cnt > 0 ? `已有 ${cnt} 位朋友选择了「要」` : '点一下，许下明年的小约定';

    let dodges = 0;
    const agree = async (ev) => {
      if (yesB.disabled) return;
      yesB.disabled = noB.disabled = true;
      Snd.unlock();
      Snd.chime(523.25);
      setTimeout(() => Snd.chime(659.25), 110);
      setTimeout(() => Snd.chime(783.99), 220);
      if (FB.Ambient && FB.Ambient.burst) {
        const x = (ev && ev.clientX) || window.innerWidth / 2;
        const y = (ev && ev.clientY) || window.innerHeight * 0.65;
        FB.Ambient.burst(x, y, 'heart');
        setTimeout(() => FB.Ambient.burst(x - 65, y - 40, 'sparkle'), 150);
        setTimeout(() => FB.Ambient.burst(x + 65, y - 30, 'heart'), 300);
      }
      U.ls.set('fb-rsvp-2027', true);
      const nextCount = await FB.Store.rsvpYes(data);
      data.rsvpYes = nextCount;
      renderDone(nextCount);
      U.toast('拉钩上吊一百年不许变，2027 也要一起呀 ♥', 3600);
    };
    yesB.addEventListener('click', (e) => { e.stopPropagation(); agree(e); });
    noB.addEventListener('click', (e) => {
      e.stopPropagation();
      Snd.unlock();
      if (dodges >= 3) { agree(e); return; }
      dodges++;
      Snd.tap();
      if (dodges === 1) {
        noB.textContent = '再想想嘛~';
        noB.style.transform = 'translate(14%, -52%) rotate(6deg)';
        yesB.style.transform = 'scale(1.07)';
      } else if (dodges === 2) {
        noB.textContent = '真的不要吗🥺';
        noB.style.transform = 'translate(-12%, 44%) rotate(-6deg) scale(0.94)';
        yesB.style.transform = 'scale(1.13)';
      } else {
        noB.textContent = '好啦当然要 ♥';
        noB.classList.add('surrender');
        noB.style.transform = 'translate(0, 0) scale(1)';
        yesB.style.transform = 'scale(1.04)';
      }
    });
    btns.append(yesB, noB);
    box.append(btns, sub);
    return box;
  }

  function renderFace(l, side) {
    const face = side === 'front' ? l.front : l.back;
    const p = side === 'front' ? l.i : l.i + 1;
    const fc = buildFace(p, side === 'front' ? 'bottom' : 'top');
    const old = face.querySelector(':scope > .fc');
    if (old) face.replaceChild(fc, old); else face.insertBefore(fc, face.firstChild);
    l.rendered[side] = true;
  }
  function ensureFaces(l, which) {
    if ((which === 'front' || which === 'both') && !l.rendered.front) renderFace(l, 'front');
    if ((which === 'back' || which === 'both') && !l.rendered.back) renderFace(l, 'back');
  }
  function renderBoard() {
    const fc = buildFace(14, 'bottom');
    const old = $.board.querySelector(':scope > .fc');
    if (old) $.board.replaceChild(fc, old); else $.board.insertBefore(fc, $.board.firstChild);
  }
  /* faces that show page p: [element, kind] */
  function facesOf(p) {
    const out = [];
    if (p <= 13 && leaves[p]) out.push([leaves[p], 'front']);
    if (p >= 1 && leaves[p - 1]) out.push([leaves[p - 1], 'back']);
    return out;
  }
  Book.refreshPage = function (p) {
    if (p === 14) renderBoard();
    facesOf(p).forEach(([l, side]) => {
      const visible = l.mode === 'fly' || (side === 'front' ? l.mode === 'rest-front' : l.mode === 'rest-back');
      l.rendered[side] = false;
      if (visible || Math.abs(l.i - s) < 3) renderFace(l, side);
    });
    Book.setEditing(editingPage, editingPage != null);
  };
  const _refresh = Book.refreshPage;
  Book.refreshPage = function (p) { _refresh(p); if (!Book.busy()) setLive(); };
  Book.refreshStats = () => Book.refreshPage(13);
  Book.refreshAll = function () {
    leaves.forEach((l) => { l.rendered.front = l.rendered.back = false; });
    renderBoard();
    relayout();
    leaves.forEach((l) => { if (Math.abs(l.i - s) < 3) ensureFaces(l, 'both'); });
    Book.setEditing(editingPage, editingPage != null);
  };
  let editingPage = null;
  Book.setEditing = function (p, on) {
    document.querySelectorAll('.face.editing').forEach((f) => f.classList.remove('editing'));
    editingPage = on ? p : null;
    if (!on || p == null) return;
    if (p === 14) $.board.classList.add('editing');
    facesOf(p).forEach(([l, side]) => (side === 'front' ? l.front : l.back).classList.add('editing'));
  };

  /* ---------------- leaves ---------------- */
  function makeLeaf(i) {
    const el = U.el('div', 'leaf rest-front');
    const front = U.el('div', 'face front'), back = U.el('div', 'face back');
    back.style.display = 'none';
    const fShade = U.el('i', 'shade'), fCast = U.el('i', 'cast'), bShade = U.el('i', 'shade'), bCast = U.el('i', 'cast');
    const fSheen = U.el('i', 'sheen'), bSheen = U.el('i', 'sheen');
    front.append(fShade, fSheen, fCast);
    back.append(bShade, bSheen, bCast);
    el.append(front, back);
    return { i, el, front, back, fShade, fCast, bShade, bCast, fSheen, bSheen, angle: 0, mode: 'rest-front', _flyBack: null, anim: null, drag: null, hover: null, rendered: { front: false, back: false }, k: 0 };
  }
  const depthOff = (k) => (k <= 0 ? 0 : PH * 0.15 * (1 - Math.pow(0.7, k)));
  const maxStack = () => (window.innerWidth < 600 ? 3 : CFG.maxDepth);

  function setRest(l, side, k) {
    const mode = 'rest-' + side;
    const changed = l.mode !== mode;
    const fromFly = l.mode === 'landing' || l.mode === 'fly' || l.mode === 'jump';
    const hidden = k > maxStack();
    if (changed) {
      if (fromFly) l.el.style.transition = 'none';
      l.el.classList.remove('flying', 'rest-front', 'rest-back');
      l.el.classList.add(mode);
      l.mode = mode;
      l._flyBack = null;
      if (side === 'front') {
        l.front.style.display = '';
        l.back.style.display = 'none';
        l.back.style.transform = '';
      } else {
        l.front.style.display = 'none';
        l.back.style.display = '';
        l.back.style.transform = 'scaleY(-1)';
      }
    }
    l.el.classList.toggle('hidden', hidden);
    const off = depthOff(k), sx = 1 - 0.012 * k;
    l.el.style.transform = side === 'front'
      ? `translate3d(0,${off.toFixed(1)}px,0) scaleX(${sx.toFixed(4)})`
      : `translate3d(0,${(-off).toFixed(1)}px,0) scaleY(-1) scaleX(${sx.toFixed(4)})`;
    l.el.style.zIndex = String(500 - k);
    l.fShade.style.opacity = side === 'front' ? String(Math.min(0.42, k * 0.085)) : '0';
    l.bShade.style.opacity = side === 'back' ? String(Math.min(0.42, k * 0.085)) : '0';
    if (changed && fromFly) requestAnimationFrame(() => { if (l.mode !== 'fly') l.el.style.transition = ''; });
    l.k = k;
    if (!hidden && k <= 1) ensureFaces(l, side);
  }

  function relayout() {
    const downs = [], ups = [];
    leaves.forEach((l) => { if (l.mode === 'fly') return; (l.angle < 90 ? downs : ups).push(l); });
    downs.sort((a, b) => a.i - b.i);
    ups.sort((a, b) => b.i - a.i);
    tops.down = downs[0] || null;
    tops.up = ups[0] || null;
    downs.forEach((l, k) => setRest(l, 'front', k));
    ups.forEach((l, k) => setRest(l, 'back', k));
    const ms = maxStack();
    const kb = Math.min(downs.length, ms + 1);
    $.board.style.transform = `translate3d(0,${depthOff(kb).toFixed(1)}px,0) scaleX(${(1 - 0.012 * kb).toFixed(4)})`;
    leaves.forEach((l) => { l.fCast.style.opacity = '0'; l.bCast.style.opacity = '0'; });
    const anyUp = ups.length > 0 || leaves.some((l) => l.mode === 'fly');
    const topY = anyUp ? -depthOff(Math.min(Math.max(ups.length - 1, 0), ms)) : PH;
    const botY = 2 * PH + depthOff(Math.min(downs.length, ms + 1));
    $.shadow.style.top = topY + 'px';
    $.shadow.style.height = (botY - topY) + 'px';
    $.book.classList.toggle('closed', s === 0 && !leaves[0].anim && leaves[0].mode !== 'fly');
  }

  function startFly(l) {
    clearLive();
    l.el.classList.remove('rest-front', 'rest-back', 'hidden');
    l.el.classList.add('flying');
    l.mode = 'fly';
    l._flyBack = null;
    ensureFaces(l, 'both');
    // also ensure the newly exposed face underneath is ready before the leaf lifts
    if (l.i + 1 < L) ensureFaces(leaves[l.i + 1], 'front');
    if (l.i - 1 >= 0) ensureFaces(leaves[l.i - 1], 'back');
    applyFly(l);
    relayout();
    if (FB.Editor) FB.Editor.beforeFlip();
  }
  function applyFly(l) {
    const a = U.clamp(l.angle, 0, 180);
    const showBack = a >= 90;
    if (l._flyBack !== showBack) {
      l._flyBack = showBack;
      l.front.style.display = showBack ? 'none' : '';
      l.back.style.display = showBack ? '' : 'none';
      l.back.style.transform = showBack ? 'scaleY(-1)' : '';
    }
    const persp = Math.round(PW * 4.6);
    l.el.style.transform = `perspective(${persp}px) rotateX(${a.toFixed(2)}deg)`;
    l.el.style.zIndex = String(1000 + Math.round(Math.sin((a * Math.PI) / 180) * 800));
    l.fShade.style.opacity = showBack ? '0' : (0.32 * U.smooth(0, 90, a)).toFixed(3);
    l.bShade.style.opacity = showBack ? (0.32 * U.smooth(0, 90, 180 - a)).toFixed(3) : '0';
    const sn = Math.sin((a * Math.PI) / 180);
    if (!showBack) {
      l.fSheen.style.opacity = (sn * 0.85).toFixed(3);
      l.fSheen.style.backgroundPosition = `0 ${(100 - a / 1.8).toFixed(1)}%`;
    } else {
      l.bSheen.style.opacity = (sn * 0.85).toFixed(3);
      l.bSheen.style.backgroundPosition = `0 ${(a / 1.8).toFixed(1)}%`;
    }
  }
  function land(l) {
    l.anim = null;
    l.drag = null;
    l.mode = 'landing';
    relayout();
  }
  function applyShift() {
    const open = U.clamp(leaves[0].angle / 180, 0, 1);
    $.bookpos.style.transform = `translateY(${(-PH / 2 * (1 - open)).toFixed(1)}px)`;
  }
  function updateCasts() {
    let down = 0, up = 0;
    for (const l of leaves) {
      if (l.mode !== 'fly') continue;
      const a = l.angle;
      if (a < 90) down = Math.max(down, (1 - a / 90) * Math.min(1, a / 8));
      else up = Math.max(up, (1 - (180 - a) / 90) * Math.min(1, (180 - a) / 8));
    }
    if (tops.down) tops.down.fCast.style.opacity = (down * 0.6).toFixed(3);
    if (tops.up) tops.up.bCast.style.opacity = (up * 0.6).toFixed(3);
  }

  function hermite(p0, p1, m0, u) {
    const u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * p0 + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * p1;
  }
  function launch(l, to, opts) {
    opts = opts || {};
    const from = l.angle, d = to - from;
    if (Math.abs(d) < 0.01 && l.mode !== 'fly') { l.anim = null; return; }
    const dur = opts.dur || (FB.reduced ? 240 : 640 * Math.sqrt(Math.abs(d) / 180) + 120);
    let m0 = ((opts.v0 || 0) * dur) / 1000;
    if (d !== 0) { const r = m0 / d; if (r > 2.6) m0 = 2.6 * d; if (r < -0.6) m0 = -0.6 * d; } else m0 = 0;
    l.drag = null;
    l.hover = null;
    l.anim = { from, to, m0, t0: performance.now() + (opts.delay || 0), dur, bounce: !!opts.bounce && !FB.reduced && Math.abs(d) > 40 };
    kick();
  }
  function kick() { if (!raf) { lastT = performance.now(); raf = requestAnimationFrame(tick); } }

  function tick(t) {
    const dt = Math.min(0.05, Math.max(0.001, (t - lastT) / 1000));
    lastT = t;
    let busy = false;
    for (const l of leaves) {
      if (l.drag) {
        busy = true;
        l.angle += (l.drag.target - l.angle) * (1 - Math.exp(-dt * 24));
        applyFly(l);
      } else if (l.anim && l.anim.settle) {
        busy = true;
        const a = l.anim, u = (t - a.t0) / a.dur;
        if (u >= 1) { l.angle = a.to; land(l); continue; }
        l.angle = a.to + a.dir * a.amp * Math.exp(-u * 4) * Math.abs(Math.sin(u * Math.PI * 2.2));
        applyFly(l);
      } else if (l.anim) {
        busy = true;
        const a = l.anim, u = (t - a.t0) / a.dur;
        if (u < 0) continue;
        if (l.mode !== 'fly') startFly(l);
        if (u >= 1) {
          l.angle = a.to;
          if (a.bounce) { l.anim = { settle: true, to: a.to, dir: a.to > 90 ? -1 : 1, amp: 7, t0: t, dur: 620 }; applyFly(l); Snd.tap(); continue; }
          land(l); continue;
        }
        l.angle = U.clamp(hermite(a.from, a.to, a.m0, u), 0, 180);
        applyFly(l);
      } else if (l.hover != null) {
        busy = true;
        if (l.mode !== 'fly') startFly(l);
        l.angle += (l.hover - l.angle) * (1 - Math.exp(-dt * 9));
        applyFly(l);
        const rest = l.angle < 90 ? 0 : 180;
        if (l.hover === rest && Math.abs(l.angle - rest) < 0.15) { l.hover = null; l.angle = rest; land(l); }
      } else if (l.mode === 'fly') {
        land(l);
      }
    }
    applyShift();
    updateCasts();
    if (busy) raf = requestAnimationFrame(tick);
    else { raf = 0; relayout(); settled(); }
  }

  let settleTimer = 0;
  function warmNeighbors() {
    for (let d = -1; d <= 2; d++) {
      const i = s + d;
      if (i >= 0 && i < L) ensureFaces(leaves[i], 'both');
    }
  }
  function settled() {
    clearTimeout(settleTimer);
    settleTimer = setTimeout(() => {
      if (!Book.busy()) {
        setLive();
        emit('settle', s);
        setTimeout(() => { if (!Book.busy()) warmNeighbors(); }, 120);
      }
    }, 30);
  }

  /* the page being looked at: its drawings move, its videos play, its photos get pasted in */
  let liveShown = -1;
  function liveFaces() {
    const out = [];
    if (s <= 13 && leaves[s]) out.push(leaves[s].front);
    if (s >= 1 && leaves[s - 1]) out.push(leaves[s - 1].back);
    if (s === 14) out.push($.board);
    return out.map((f) => f.querySelector(':scope > .fc')).filter(Boolean);
  }
  function clearLive() {
    document.querySelectorAll('.fc.live').forEach((f) => f.classList.remove('live'));
    document.querySelectorAll('.fc video').forEach((v) => { try { v.pause(); } catch (e) { /* ignore */ } });
  }
  function setLive() {
    clearLive();
    const fresh = liveShown !== s;
    liveShown = s;
    let i = 0;
    liveFaces().forEach((fc) => {
      fc.classList.add('live');
      fc.querySelectorAll('video').forEach((v) => { v.preload = 'auto'; const p = v.play(); if (p && p.catch) p.catch(() => {}); });
      if (fresh && !FB.reduced) fc.querySelectorAll('.stk .sk').forEach((sk) => {
        sk.style.setProperty('--i', String(i++));
        sk.classList.add('paste');
        sk.addEventListener('animationend', () => sk.classList.remove('paste'), { once: true });
      });
    });
  }
  Book.setLive = setLive;
  Book.clearLive = clearLive;

  /* lift a page a little (mouse near its edge, or the cover inviting a tap) */
  function peek(i, angle) {
    const l = leaves[i];
    if (!l || l.anim || l.drag) return;
    if (angle == null) { if (l.hover != null) l.hover = l.angle < 90 ? 0 : 180; }
    else l.hover = angle;
    kick();
  }
  let invite = 0;
  function startInvite() {
    clearInterval(invite);
    if (FB.reduced) return;
    invite = setInterval(() => {
      if (s !== 0 || Book.busy() || editing()) return;
      peek(0, 22);
      setTimeout(() => { if (s === 0) peek(0, null); }, 520);
    }, 4200);
  }
  Book.startInvite = startInvite;

  Book.flipTo = function (t) {
    t = U.clamp(Math.round(t), 0, LAST);
    if (t === s) return;
    if (FB.Editor) FB.Editor.beforeFlip();
    const dir = t > s ? 1 : -1, n = Math.abs(t - s);
    const stagger = n > 1 ? Math.max(30, Math.min(95, 560 / n)) : 0;
    const dur = n > 1 ? (FB.reduced ? 200 : 540) : undefined;
    for (let j = 0; j < n; j++) {
      const i = dir > 0 ? s + j : s - 1 - j;
      launch(leaves[i], dir > 0 ? 180 : 0, { delay: j * stagger, dur, bounce: j === n - 1 });
    }
    s = t;
    Snd.flip(n);
    emit('change', s);
  };
  Book.next = () => Book.flipTo(s + 1);
  Book.prev = () => Book.flipTo(s - 1);
  /* jump without animation (first load from a link) */
  Book.jump = function (t) {
    t = U.clamp(Math.round(t), 0, LAST);
    leaves.forEach((l) => { l.anim = null; l.drag = null; l.angle = l.i < t ? 180 : 0; l.mode = 'jump'; });
    s = t;
    relayout();
    applyShift();
    emit('change', s);
    settled();
  };

  /* ---------------- input ---------------- */
  let ptr = null;
  const bindingY = () => $.binding.getBoundingClientRect().top;
  const editing = () => !!(FB.Editor && FB.Editor.on);

  function findStickerNear(x, y, target, isMouse) {
    const direct = target && target.closest && target.closest('.sk');
    if (direct) return direct;
    const pad = isMouse ? 6 : 16;
    let best = null, bestDist = Infinity, bestZ = -1;
    const faces = liveFaces();
    for (const fc of faces) {
      const nodes = fc.querySelectorAll('.stk .sk');
      for (const sk of nodes) {
        const r = sk.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        if (x < r.left - pad || x > r.right + pad || y < r.top - pad || y > r.bottom + pad) continue;
        const dx = x < r.left ? r.left - x : x > r.right ? x - r.right : 0;
        const dy = y < r.top ? r.top - y : y > r.bottom ? y - r.bottom : 0;
        const d = Math.hypot(dx, dy);
        const z = parseInt(sk.style.zIndex, 10) || 1;
        if (d < bestDist - 2 || (Math.abs(d - bestDist) <= 2 && z >= bestZ)) {
          best = sk;
          bestDist = d;
          bestZ = z;
        }
      }
    }
    return best;
  }

  function onDown(e) {
    if (e.button && e.button !== 0) return;
    if (ptr) return;
    if (FB.Lightbox && FB.Lightbox.isOpen()) return;
    if (e.target.closest && e.target.closest('button, a, input, textarea, #edit-layer, .menu, #etool, #nav, #picker, #corner, #top-left, #autodock')) return;
    const isMouse = e.pointerType === 'mouse';
    const onSticker = !editing() ? findStickerNear(e.clientX, e.clientY, e.target, isMouse) : null;
    ptr = { id: e.pointerId, x0: e.clientX, y0: e.clientY, t0: performance.now(), moved: false, dir: 0, leaf: null, target: e.target, onSticker, isMouse };
    Snd.unlock();
    hidePicker();
  }
  function onMove(e) {
    if (!ptr || e.pointerId !== ptr.id) return;
    const dx = e.clientX - ptr.x0, dy = e.clientY - ptr.y0;
    if (!ptr.moved) {
      const slop = ptr.onSticker ? (ptr.isMouse ? 14 : 28) : (ptr.isMouse ? 8 : 15);
      if (Math.hypot(dx, dy) < slop) return;
      ptr.moved = true;
      if (editing() || Math.abs(dy) < Math.abs(dx) * 1.05) return;
      beginDrag(dy < 0 ? 1 : -1);
    }
    if (ptr.leaf) dragTo(e.clientY);
  }
  function beginDrag(dir) {
    const i = dir > 0 ? s : s - 1;
    if (i < 0 || i >= L) return;
    const l = leaves[i];
    ptr.dir = dir;
    ptr.leaf = l;
    if (FB.Editor) FB.Editor.beforeFlip();
    const bY = bindingY();
    const d0 = dir > 0 ? ptr.y0 - bY : bY - ptr.y0;
    ptr.D = Math.max(d0, PH * 0.42);
    const c0 = Math.cos((l.angle * Math.PI) / 180);
    ptr.base = dir > 0 ? ptr.D * (1 - c0) : ptr.D * (1 + c0);
    ptr.samples = [];
    l.anim = null;
    l.hover = null;
    peeking = -1;
    l.drag = { target: l.angle };
    if (l.mode !== 'fly') startFly(l);
    $.scene.classList.add('dragging');
    kick();
  }
  function dragTo(y) {
    const l = ptr.leaf;
    const delta = ptr.dir > 0 ? ptr.y0 - y : y - ptr.y0;
    const k = ptr.base + delta;
    const c = U.clamp(ptr.dir > 0 ? 1 - k / ptr.D : -1 + k / ptr.D, -1, 1);
    const target = (Math.acos(c) * 180) / Math.PI;
    l.drag.target = target;
    const now = performance.now();
    ptr.samples.push([now, target]);
    while (ptr.samples.length > 2 && now - ptr.samples[0][0] > 100) ptr.samples.shift();
  }
  function onUp(e) {
    if (!ptr || e.pointerId !== ptr.id) return;
    const p = ptr;
    ptr = null;
    $.scene.classList.remove('dragging');
    if (p.leaf) {
      const l = p.leaf, sm = p.samples, now = performance.now();
      let v = 0;
      if (sm.length >= 2 && now - sm[sm.length - 1][0] < 120) {
        const a = sm[0], b = sm[sm.length - 1], dt = (b[0] - a[0]) / 1000;
        if (dt > 0.008) v = (b[1] - a[1]) / dt;
      }
      const a = l.drag ? l.drag.target : l.angle;
      const commit = p.dir > 0 ? (Math.abs(v) > 260 ? v > 0 : a > 90) : (Math.abs(v) > 260 ? v < 0 : a < 90);
      const to = p.dir > 0 ? (commit ? 180 : 0) : (commit ? 0 : 180);
      const dist = Math.abs(to - l.angle);
      const dur = U.clamp((dist / Math.max(Math.abs(v), 220)) * 1700, 200, 620);
      l.drag = null;
      launch(l, to, { v0: v, dur, bounce: true });
      if (commit) { s = p.dir > 0 ? l.i + 1 : l.i; Snd.flip(1); emit('change', s); }
      return;
    }
    if (!p.moved && performance.now() - p.t0 < 700) onTap(e, p);
  }
  function onTap(e, p) {
    if (editing()) return;
    const sk = p.onSticker || findStickerNear(e.clientX, e.clientY, p.target, p.isMouse);
    if (sk) {
      if (FB.Lightbox && !Book.flipping()) FB.Lightbox.openFrom(sk);
      return;
    }
    if (s === 0) {
      if (FB.Ambient && FB.Ambient.burst) FB.Ambient.burst(e.clientX, e.clientY, 'sparkle');
      Book.flipTo(1);
      return;
    }
    if (FB.Ambient && FB.Ambient.burst) FB.Ambient.burst(e.clientX, e.clientY, 'sparkle');
  }

  let wheelLock = false, wheelAcc = 0, wheelTimer = 0, wheelLast = 0;
  function onWheel(e) {
    if (e.ctrlKey) return;
    if (e.target.closest && e.target.closest('#etool, .menu, #picker, .mbg')) return;
    e.preventDefault();
    if (FB.Lightbox && FB.Lightbox.isOpen()) return;
    let dy = e.deltaY;
    if (e.deltaMode === 1) dy *= 16; else if (e.deltaMode === 2) dy *= 400;
    const now = performance.now();
    const discrete = e.deltaMode !== 0 || (Math.abs(e.deltaY) >= 50 && Number.isInteger(e.deltaY));
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(() => { wheelLock = false; wheelAcc = 0; }, discrete ? 80 : 220);
    if (wheelLock) {
      if (discrete && now - wheelLast > 280) wheelLock = false;
      else return;
    }
    wheelAcc += dy;
    if (Math.abs(wheelAcc) > 34) {
      Book.flipTo(s + (wheelAcc > 0 ? 1 : -1));
      wheelLock = true; wheelLast = now; wheelAcc = 0;
    }
  }
  function onKey(e) {
    if (e.target.closest && e.target.closest('input, textarea')) return;
    if (document.querySelector('.mbg')) return;
    if (FB.Lightbox && FB.Lightbox.isOpen()) return;
    if (editing() && FB.Editor.handleKey(e)) return;
    Snd.unlock();
    const k = e.key;
    if (k === 'ArrowDown' || k === 'PageDown' || k === ' ' || k === 'ArrowRight') { e.preventDefault(); Book.next(); }
    else if (k === 'ArrowUp' || k === 'PageUp' || k === 'ArrowLeft') { e.preventDefault(); Book.prev(); }
    else if (k === 'Home') { e.preventDefault(); Book.flipTo(0); }
    else if (k === 'End') { e.preventDefault(); Book.flipTo(13); }
  }
  let peeking = -1;
  function onHover(e) {
    if (ptr || editing() || e.pointerType !== 'mouse') return;
    if (!(FB.Lightbox && FB.Lightbox.isOpen())) {
      const bY = bindingY(), y = e.clientY - bY;
      const r0 = $.book.getBoundingClientRect();
      const inX = e.clientX > r0.left && e.clientX < r0.right;
      let want = -1, ang = null;
      if (inX && s < L && y > PH * 0.68 && y < PH * 1.05) { want = s; ang = s === 0 ? 14 : 9; }
      else if (inX && s > 0 && y < -PH * 0.68 && y > -PH * 1.05) { want = s - 1; ang = 171; }
      if (want !== peeking) { if (peeking >= 0) peek(peeking, null); peeking = want; if (want >= 0) peek(want, ang); }
    }
    const nx = e.clientX / window.innerWidth - 0.5, ny = e.clientY / window.innerHeight - 0.5;
    const r = document.documentElement.style;
    r.setProperty('--tx', (-ny * 3).toFixed(2) + 'deg');
    r.setProperty('--ty', (nx * 4).toFixed(2) + 'deg');
  }
  function hidePicker() { const pk = document.getElementById('picker'); if (pk && !pk.hidden) pk.hidden = true; }

  /* ---------------- sizing ---------------- */
  function drawRings() {
    $.binding.innerHTML = '';
    $.binding.appendChild(U.el('div', 'crease'));
    if (!CFG.rings || (data && data.rings === false)) return;
    const n = Math.max(8, Math.round(PW / 24));
    const m = PW * 0.07, gap = (PW - 2 * m) / (n - 1);
    const h = Math.max(5, PH * 0.036), sw = Math.max(1.2, PW / 300);
    let holesUp = '', holesDown = '', rings = '';
    for (let i = 0; i < n; i++) {
      const x = m + i * gap;
      holesUp += `<ellipse cx="${x.toFixed(1)}" cy="${(-h * 0.72).toFixed(1)}" rx="${(sw * 2.3).toFixed(1)}" ry="${(sw * 1.2).toFixed(1)}"/>`;
      holesDown += `<ellipse cx="${x.toFixed(1)}" cy="${(h * 0.72).toFixed(1)}" rx="${(sw * 2.3).toFixed(1)}" ry="${(sw * 1.2).toFixed(1)}"/>`;
      for (const dx of [-sw * 1.3, sw * 1.3]) {
        const xx = (x + dx).toFixed(1);
        rings += `<path d="M${xx} ${(-h).toFixed(1)} q${(-sw * 2.6).toFixed(1)} ${h.toFixed(1)} 0 ${(2 * h).toFixed(1)}" stroke="#7a5b32" stroke-width="${(sw * 1.6).toFixed(2)}"/>`;
        rings += `<path d="M${(x + dx + sw * 0.32).toFixed(1)} ${(-h + 1).toFixed(1)} q${(-sw * 2.1).toFixed(1)} ${h.toFixed(1)} 0 ${(2 * h - 2).toFixed(1)}" stroke="#ebd29d" stroke-width="${(sw * 0.65).toFixed(2)}"/>`;
      }
    }
    const H2 = 2 * h + 8;
    $.binding.insertAdjacentHTML('beforeend',
      `<svg width="${PW}" height="${H2.toFixed(1)}" viewBox="0 ${(-h - 4).toFixed(1)} ${PW} ${H2.toFixed(1)}" style="top:${(-h - 4).toFixed(1)}px" aria-hidden="true">` +
      `<g class="holes-up" fill="rgba(46,30,16,.38)">${holesUp}</g><g fill="rgba(46,30,16,.38)">${holesDown}</g>` +
      `<g fill="none" stroke-linecap="round">${rings}</g></svg>`);
  }

  function measure() {
    const vw = window.innerWidth, vh = window.innerHeight;
    const mobile = vw < 600;
    const ed = document.body.classList.contains('editing');
    const bottomUI = ed ? (mobile ? 136 : 128) : (mobile ? 76 : 100);
    const topUI = ed ? (mobile ? 50 : 56) : (mobile ? 54 : 22);
    const sidePad = mobile ? 16 : 26;
    const availH = Math.max(220, vh - bottomUI - topUI);
    let pw = Math.min(vw - sidePad, availH / (RATIO * (mobile ? 2.16 : 2.32)), 760);
    pw = Math.max(150, Math.floor(pw));
    PW = pw;
    PH = Math.round(pw * RATIO);
    const r = document.documentElement.style;
    r.setProperty('--pw', PW + 'px');
    r.setProperty('--ph', PH + 'px');
    r.setProperty('--cy', Math.round(topUI + availH / 2 + (mobile ? 0 : PH * 0.02)) + 'px');
    drawRings();
    relayout();
    applyShift();
    if (FB.Ambient && FB.Ambient.place) FB.Ambient.place();
  }
  Book.resize = measure;
  Book.applyDesk = function () {
    const sc = document.getElementById('scene');
    const deskSrc = (data && data.desk) || FB.customDesk;
    if (deskSrc) {
      const u = FB.Store.srcUrl(deskSrc);
      sc.style.backgroundImage = u ? `linear-gradient(rgba(10,12,22,.18), rgba(10,12,22,.32)), url("${u.replace(/"/g, '%22')}")` : '';
      sc.style.backgroundSize = 'cover';
      sc.style.backgroundPosition = 'center';
    } else {
      sc.style.backgroundImage = '';
    }
  };

  Book.init = function (bookData, root) {
    data = bookData;
    $.scene = document.getElementById('scene');
    $.book = document.getElementById('book');
    $.bookpos = document.getElementById('bookpos');
    $.board = document.getElementById('board');
    $.binding = document.getElementById('binding');
    $.shadow = document.getElementById('bshadow');
    $.board.append(U.el('i', 'shade'));
    for (let i = 0; i < L; i++) {
      const l = makeLeaf(i);
      leaves.push(l);
      $.book.insertBefore(l.el, $.binding);
    }
    renderBoard();
    measure();
    Book.applyDesk();
    if (data.desk && data.desk.indexOf('idb:') === 0) { const probe = new Image(); probe.onload = Book.applyDesk; FB.Store.setImg(probe, data.desk); }
    $.scene.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    $.scene.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKey);
    if (window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches && !FB.reduced) window.addEventListener('pointermove', onHover, { passive: true });
    let rt = 0;
    window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(measure, 80); });
    void root;
    // pre-render the remaining faces smoothly while idle so flips never stall
    let next = 0;
    const warm = () => {
      if (Book.busy() || (FB.Intro && FB.Intro.running)) { setTimeout(warm, 350); return; }
      while (next < L && leaves[next].rendered.front && leaves[next].rendered.back) next++;
      if (next >= L) return;
      ensureFaces(leaves[next], 'both');
      setTimeout(warm, 90);
    };
    setTimeout(warm, 600);
    startInvite();
  };
})();
