/* Start-up, the little navigation pill, hints and the corner buttons. */
(function () {
  'use strict';
  const FB = window.FB, U = FB.U, CFG = FB.CFG;
  const $ = (q) => document.querySelector(q);
  const DEFAULT_LETTER = '亲爱的你们：\n这一年过得好快。翻着这本本子，才发现我们一起做了这么多事：吃过的蛋糕，看过的晚霞，一起熬过的夜，还有笑到肚子疼的那些瞬间。\n\n2027还要一起吗？';
  const params = new URLSearchParams(location.search);

  const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
  function fixSticker(s) {
    s.id = String(s.id || U.uid());
    s.x = num(s.x, 0.5); s.y = num(s.y, 0.75);
    s.w = U.clamp(num(s.w, 0.14), 0.02, 1.5);
    s.ar = num(s.ar, 1) || 1;
    s.rot = num(s.rot, 0);
    s.z = Math.round(num(s.z, 1));
    s.style = ['photo', 'polaroid', 'plain', 'cutout'].indexOf(s.style) >= 0 ? s.style : 'photo';
    if (s.likes != null) s.likes = Math.max(0, Math.round(num(s.likes, 0)));
    if (s.notes != null && !Array.isArray(s.notes)) delete s.notes;
    return s;
  }
  function normalize(b) {
    b = b && typeof b === 'object' ? b : {};
    b.version = 1;
    b.year = Math.round(num(b.year, CFG.year));
    if (typeof b.title !== 'string') b.title = '我们的一年';
    if (typeof b.subtitle !== 'string') b.subtitle = '对的时间点';
    if (typeof b.letter !== 'string') b.letter = DEFAULT_LETTER;
    if (typeof b.signature !== 'string') b.signature = '';
    if (typeof b.desk !== 'string') b.desk = null;
    if (b.rings !== false) b.rings = true;
    b.pages = b.pages && typeof b.pages === 'object' ? b.pages : {};
    for (let p = 0; p <= 14; p++) {
      const id = FB.Book.pageId(p);
      const pg = (b.pages[id] = b.pages[id] && typeof b.pages[id] === 'object' ? b.pages[id] : {});
      pg.stickers = Array.isArray(pg.stickers) ? pg.stickers.filter((s) => s && s.src).map(fixSticker) : [];
    }
    return b;
  }
  FB.normalize = normalize;

  /* ---------------- navigation pill + month picker ---------------- */
  function setupNav() {
    const prev = $('#nav-prev'), next = $('#nav-next'), label = $('#nav-label'), picker = $('#picker');
    prev.addEventListener('click', () => { FB.Snd.unlock(); FB.Book.prev(); });
    next.addEventListener('click', () => { FB.Snd.unlock(); FB.Book.next(); });
    const items = [[0, '封面']];
    for (let m = 1; m <= 12; m++) items.push([m, m + ' 月']);
    items.push([13, '结尾']);
    picker.innerHTML = '';
    items.forEach(([p, t]) => {
      const b = U.el('button', p === 0 || p === 13 ? 'wide' : '', { type: 'button' });
      if (p >= 1 && p <= 12) { const i = U.el('i'); i.style.setProperty('--c', FB.Art.MONTHS[p - 1].color); b.appendChild(i); }
      b.appendChild(document.createTextNode(t));
      b.dataset.p = p;
      b.addEventListener('click', () => { picker.hidden = true; FB.Snd.unlock(); FB.Book.flipTo(p); });
      picker.appendChild(b);
    });
    const autoAllB = U.el('button', 'full-row pri-row', { type: 'button', text: '▶ 从头自动播放全年回忆' });
    autoAllB.addEventListener('click', () => {
      picker.hidden = true;
      FB.Snd.unlock();
      if (FB.Autoplay) FB.Autoplay.start(true);
    });
    picker.appendChild(autoAllB);
    const replayB = U.el('button', 'full-row', { type: 'button', text: '🎬 重温电影胶片开场' });
    replayB.addEventListener('click', () => {
      picker.hidden = true;
      FB.Snd.unlock();
      if (FB.Intro) FB.Intro.play(FB.Book.data(), () => { if (FB.Book.state() !== 0) FB.Book.flipTo(0); });
    });
    picker.appendChild(replayB);
    label.addEventListener('click', (e) => {
      e.stopPropagation();
      picker.hidden = !picker.hidden;
      picker.querySelectorAll('button').forEach((b) => b.classList.toggle('cur', +b.dataset.p === FB.Book.state()));
    });
    document.addEventListener('pointerdown', (e) => { if (!picker.hidden && !e.target.closest('#picker, #nav-label, #etool .pg')) picker.hidden = true; });
    const update = (s) => {
      label.textContent = FB.Book.pageName(s);
      prev.disabled = s <= 0;
      next.disabled = s >= FB.Book.LAST;
      const M = s >= 1 && s <= 12 && FB.Art.MONTHS[s - 1];
      document.documentElement.style.setProperty('--accent', (M && M.color) || '#c89b5a');
    };
    FB.Book.on('change', update);
    FB.Book.on('change', (s) => { if (s > 0) hideHint(); });
    update(FB.Book.state());
  }

  /* ---------------- hints ---------------- */
  let hintTimer = 0;
  function hint(text, pulse, ms) {
    const h = $('#hint');
    clearTimeout(hintTimer);
    h.textContent = text;
    h.classList.toggle('pulse', !!pulse);
    h.classList.add('on');
    if (ms) hintTimer = setTimeout(() => h.classList.remove('on', 'pulse'), ms);
  }
  function hideHint() { clearTimeout(hintTimer); $('#hint').classList.remove('on', 'pulse'); }
  const fine = window.matchMedia && matchMedia('(pointer: fine)').matches;
  let shownSwipe = U.ls.get('fb-swipe-hint', false), shownSample = false;
  function onSettle(s) {
    FB.Editor.onSettle(s);
    try { history.replaceState(null, '', s ? '#' + FB.Book.pageId(s) : location.pathname + location.search); } catch (e) { /* ignore */ }
    if (FB.Editor.on) { hideHint(); return; }
    if (window.innerWidth > window.innerHeight * 1.25 && window.innerHeight < 500) { hint('把手机竖过来看，本子会大一些', false, 5000); return; }
    if (s === 0) { hint('轻触封面，翻开我们的 2026 ✦', true); return; }
    if (!shownSwipe) {
      shownSwipe = true;
      U.ls.set('fb-swipe-hint', true);
      hint(fine ? '往上拖、滚动滚轮或按 ↓ 翻到下一页' : '往上滑，翻到下一页；往下滑，翻回来', false, 4200);
      return;
    }
    hideHint();
    if (window.FB_PREVIEW && !shownSample && s >= 1) {
      shownSample = true;
      const has = Object.values(FB.Book.data().pages).some((p) => p.stickers && p.stickers.some((x) => x.sample));
      if (has) U.toast('现在格子里是示例照片；点右上角「贴照片」可以换成你们的', 4500);
    }
  }

  /* ---------------- corner buttons ---------------- */
  function setupCorner() {
    const snd = $('#btn-sound'), ed = $('#btn-edit'), rand = $('#btn-rand'), auto = $('#btn-auto');
    snd.addEventListener('click', (e) => { e.stopPropagation(); FB.Music.toggle(); });
    if (auto) auto.addEventListener('click', (e) => { e.stopPropagation(); FB.Snd.unlock(); if (FB.Autoplay) FB.Autoplay.toggle(); });
    if (rand) rand.addEventListener('click', (e) => { e.stopPropagation(); FB.Snd.unlock(); FB.Lightbox.openRandom(); });
    if (FB.Store.openEdit !== false || params.has('edit') || window.FB_PREVIEW) {
      ed.hidden = false;
      ed.addEventListener('click', () => { FB.Snd.unlock(); FB.Editor.enter(); });
    }
  }

  function parseHash() {
    const h = (location.hash || '').slice(1);
    if (h === 'end') return 13;
    if (h === 'back') return 14;
    const m = /^m(\d{1,2})$/.exec(h);
    return m ? U.clamp(+m[1], 1, 12) : 0;
  }

  async function boot() {
    const slow = setTimeout(() => hint('正在准备本子…'), 700);
    await FB.Store.init();
    const [loaded, custom] = await Promise.all([FB.Store.loadBook(), FB.Store.custom().catch(() => ({}))]);
    const data = normalize(loaded);
    FB.Music.init((custom && custom.music) || []);
    FB.customDesk = (custom && custom.desk) || null;
    if (FB.customDesk) { const pre = new Image(); pre.src = FB.customDesk; }
    try {
      if (document.fonts && document.fonts.load) {
        await Promise.race([
          Promise.all([document.fonts.load("800 40px 'Playpen Sans'", '0123456789'), document.fonts.load("500 40px 'Playpen Sans'", 'JanFebMayDec'), document.fonts.load("40px 'LXGW WenKai'", (data.title || '') + (data.subtitle || '') + '轻点封面翻开它')]),
          U.sleep(1800)
        ]);
      }
    } catch (e) { /* fonts are optional */ }
    clearTimeout(slow);
    hideHint();
    FB.Book.init(data);
    FB.Lightbox.init();
    FB.Editor.init();
    if (FB.Ambient) { FB.Ambient.init(); FB.Book.on('change', (p) => FB.Ambient.setPage(p)); }
    setupNav();
    setupCorner();
    FB.Book.on('settle', onSettle);
    const bk = $('#book');
    const hot = window.claude && window.claude.hot;
    if (hot && hot.snapshot) { try { hot.snapshot(() => ({ s: FB.Book.state() })); } catch (e) { /* ignore */ } }
    const resume = hot && hot.data && typeof hot.data.s === 'number' ? hot.data.s : 0;
    const target = resume || parseHash();
    const revealBook = () => {
      bk.classList.remove('pre');
      bk.classList.add('enter');
      setTimeout(() => {
        if (target > 0) FB.Book.flipTo(target); else onSettle(0);
        if (params.has('edit') && FB.Store.mode === 'server') FB.Editor.enter();
      }, FB.reduced ? 100 : 950);
    };
    const wantIntro = target === 0 && !params.has('edit') && !params.has('nointro') && FB.Intro && !FB.reduced;
    if (wantIntro) {
      FB.Intro.play(data, revealBook);
    } else {
      revealBook();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
