/* Interactive 3D Flippable Polaroid × Postcard Lightbox:
   - Front: keepsake Polaroid with washi tape, recessed film frame, festival badge, handwritten note, postmark, double-tap heart likes
   - Back: vintage postcard guestbook where friends can leave handwritten notes */
(function () {
  'use strict';
  const FB = window.FB, U = FB.U;
  const LB = (FB.Lightbox = {});
  const EN_MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  const CN_NUMS = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'];
  let root, card, flipper, frameEl, tapeEl, img, vid, popHeart, badgeEl, dateEl, capEl, stampEl;
  let likeB, likeNum, flipFrontB, flipBackB, backDateEl, backStampEl, notesListEl, addNoteB;
  let countEl, dockEl, prevB, nextB, editB;
  let list = [], idx = 0, open = false, flipped = false, fromEl = null, pageIdx = 0, closing = false;
  let lastTapT = 0;

  function likedMap() {
    const m = U.ls.get('fb-liked-ids', {});
    return m && typeof m === 'object' ? m : {};
  }
  function isLiked(id) { return !!likedMap()[id]; }
  function setLiked(id, on) {
    const m = likedMap();
    if (on) m[id] = 1; else delete m[id];
    U.ls.set('fb-liked-ids', m);
  }
  function paintLikeBtn(st) {
    const likes = Math.max(0, Number(st.likes) || 0);
    const mine = isLiked(st.id);
    likeB.classList.toggle('liked', mine);
    likeB.querySelector('.h-ic').textContent = mine ? '♥' : '♡';
    likeNum.textContent = likes > 0 ? String(likes) : (mine ? '1' : '喜欢');
    likeB.setAttribute('aria-pressed', String(mine));
  }

  LB.isOpen = () => open;

  function canEditNote() {
    if (FB.Editor && FB.Editor.on) return true;
    if (FB.Store && FB.Store.openEdit !== false) return true;
    return new URLSearchParams(location.search).has('edit') || !!window.FB_PREVIEW;
  }

  function sorted(p) {
    const pd = FB.Book.data().pages[FB.Book.pageId(p)];
    return ((pd && pd.stickers) || []).filter((s) => s.src).slice().sort((a, b) => {
      if (a.date && b.date && a.date !== b.date) return a.date < b.date ? -1 : 1;
      if (!!a.date !== !!b.date) return a.date ? -1 : 1;
      return a.y - b.y || a.x - b.x;
    });
  }
  LB.pagePhotos = (p) => sorted(p).filter((s) => s.style !== 'cutout');
  LB.setFlipped = (on) => setFlipped(on);

  function monthAccent(m, parsedDate) {
    const mm = (parsedDate && parsedDate.m) || (m >= 1 && m <= 12 ? m : 0);
    if (mm >= 1 && mm <= 12 && FB.Art && FB.Art.MONTHS[mm - 1]) {
      const M = FB.Art.MONTHS[mm - 1];
      return { m: mm, color: M.color, tint: M.tint, en: EN_MONTHS[mm - 1], cn: CN_NUMS[mm - 1] + '月' };
    }
    return { m: 0, color: '#b56952', tint: '#f6e4dc', en: 'MEMO', cn: '手账' };
  }

  function buildPostmarkSvg(year, en, dayStr, color) {
    const sub = dayStr || 'KEEP';
    return `<svg viewBox="0 0 92 92" width="60" height="60" fill="none" stroke="${color}" aria-hidden="true">` +
      `<circle cx="46" cy="46" r="40" stroke-width="1.8" stroke-dasharray="10 3 24 2 40 3"/>` +
      `<circle cx="46" cy="46" r="34" stroke-width="1.1" opacity="0.75"/>` +
      `<line x1="15" y1="35" x2="77" y2="35" stroke-width="1.1" opacity="0.65"/>` +
      `<line x1="15" y1="57" x2="77" y2="57" stroke-width="1.1" opacity="0.65"/>` +
      `<text x="46" y="28" text-anchor="middle" fill="${color}" stroke="none" font-family="'Playpen Sans', sans-serif" font-weight="800" font-size="10.5" letter-spacing="1.2">${en}</text>` +
      `<text x="46" y="50" text-anchor="middle" fill="${color}" stroke="none" font-family="'Playpen Sans', sans-serif" font-weight="800" font-size="13.5" letter-spacing="0.6">${sub}</text>` +
      `<text x="46" y="70" text-anchor="middle" fill="${color}" stroke="none" font-family="'Playpen Sans', sans-serif" font-weight="500" font-size="9.5" letter-spacing="1">${year}</text>` +
      `<path d="M2 39 Q10 35 18 39 T34 39" stroke-width="1.3" opacity="0.55" stroke-linecap="round"/>` +
      `<path d="M0 47 Q9 43 17 47 T33 47" stroke-width="1.3" opacity="0.55" stroke-linecap="round"/>` +
      `<path d="M2 55 Q10 51 18 55 T34 55" stroke-width="1.3" opacity="0.55" stroke-linecap="round"/>` +
    `</svg>`;
  }

  function buildPostageSvg(year, en, color, tint) {
    return `<svg viewBox="0 0 64 78" width="46" height="56" aria-hidden="true">` +
      `<rect x="2" y="2" width="60" height="74" rx="2" fill="${tint}" stroke="${color}" stroke-width="1.5" stroke-dasharray="3 3"/>` +
      `<rect x="8" y="8" width="48" height="62" rx="2" fill="#fffdf8" stroke="${color}" stroke-width="1" opacity="0.9"/>` +
      `<circle cx="32" cy="34" r="14" fill="${tint}"/>` +
      `<text x="32" y="39" text-anchor="middle" fill="${color}" font-size="16">✿</text>` +
      `<text x="32" y="56" text-anchor="middle" fill="${color}" font-family="'Playpen Sans', sans-serif" font-weight="800" font-size="9" letter-spacing="0.8">${en}</text>` +
      `<text x="32" y="65" text-anchor="middle" fill="${color}" font-family="'Playpen Sans', sans-serif" font-size="7.5" opacity="0.8">${year}</text>` +
    `</svg>`;
  }

  function spawnHearts(cx, cy) {
    if (FB.reduced) return;
    const cols = ['#e06a78', '#ef9ca6', '#d9a452', '#e88276'];
    for (let i = 0; i < 9; i++) {
      const h = U.el('span', 'lb-fheart', { text: i % 3 === 0 ? '✦' : '♥' });
      const dx = (Math.random() - 0.5) * 120;
      const dy = -75 - Math.random() * 90;
      const rot = (Math.random() - 0.5) * 34;
      h.style.cssText = `left:${cx}px;top:${cy}px;color:${cols[i % cols.length]};font-size:${14 + Math.round(Math.random() * 12)}px;--dx:${dx.toFixed(0)}px;--dy:${dy.toFixed(0)}px;--hr:${rot.toFixed(0)}deg;animation-delay:${(i * 32)}ms`;
      root.appendChild(h);
      h.addEventListener('animationend', () => h.remove(), { once: true });
    }
  }

  function setFlipped(on) {
    flipped = !!on;
    card.classList.toggle('is-flipped', flipped);
    if (FB.Snd) FB.Snd.tap();
  }

  function renderNotes(st) {
    const notes = Array.isArray(st.notes) ? st.notes : [];
    const cnt = notes.length;
    flipFrontB.textContent = cnt ? `↻ 背面留言 (${cnt})` : '↻ 翻看背面';
    notesListEl.innerHTML = '';
    if (!cnt) {
      notesListEl.appendChild(U.el('div', 'lb-notes-empty', {
        text: canEditNote() ? '明信片背面还是空白的\n点下方按钮写一句留在这里吧 ✿' : '这一张明信片背面安静留白 ✿'
      }));
      return;
    }
    notes.forEach((n) => {
      const item = U.el('div', 'lb-note-item');
      item.appendChild(U.el('p', 'lb-note-text', { text: n.text || '' }));
      const foot = U.el('div', 'lb-note-foot');
      foot.textContent = (n.author ? `—— ${n.author}` : '—— 朋友') + (n.at ? ` · ${n.at}` : '');
      item.appendChild(foot);
      notesListEl.appendChild(item);
    });
  }

  function fill() {
    const st = list[idx];
    if (!st) return;
    const isCut = st.style === 'cutout';
    card.classList.toggle('cut', isCut);
    card.classList.remove('is-flipped');
    flipped = false;

    const parsed = st.date ? U.parseIso(st.date) : null;
    const bookYear = (FB.Book.data() && FB.Book.data().year) || 2026;
    const acc = monthAccent(pageIdx, parsed);
    card.style.setProperty('--mc', acc.color);
    card.style.setProperty('--mtint', acc.tint);

    img.removeAttribute('src');
    try { vid.pause(); } catch (e) { /* ignore */ }
    vid.hidden = !st.video;
    img.hidden = !!st.video;
    if (st.video) {
      vid.removeAttribute('src');
      FB.Store.resolve(st.src).then((u) => { if (u) vid.poster = u; });
      FB.Store.resolve(st.video).then((u) => { if (u && list[idx] === st) { vid.src = u; const p = vid.play(); if (p && p.catch) p.catch(() => {}); } });
    } else FB.Store.setImg(img, st.src);
    if (!st.video && st.full && st.full !== st.src) {
      const f = new Image();
      f.onload = () => { if (list[idx] === st) img.src = f.src; };
      FB.Store.setImg(f, st.full);
    }
    img.alt = st.caption || '照片';

    let fests = [];
    if (parsed && FB.Art && FB.Art.labelsFor) fests = FB.Art.labelsFor(parsed.y, parsed.m, parsed.d);
    badgeEl.textContent = fests.length ? `${acc.cn} · ${fests[0]}` : (pageIdx === 0 ? '封面珍藏' : pageIdx === 13 ? '岁末寄语' : `${acc.en} · ${acc.cn}`);

    const dateStr = st.date ? U.fmtDate(st.date) : (pageIdx >= 1 && pageIdx <= 12 ? `${bookYear}年 ${pageIdx}月` : `${bookYear} · 纪念`);
    dateEl.textContent = dateStr;
    backDateEl.textContent = dateStr;

    const editable = canEditNote();
    editB.hidden = !editable;
    addNoteB.hidden = !editable;
    const hasCap = !!(st.caption && st.caption.trim());
    capEl.classList.toggle('empty', !hasCap);
    capEl.classList.toggle('editable', editable && !hasCap);
    capEl.textContent = hasCap ? st.caption : (editable ? '轻点这里，写下这一刻的心情…' : `留存在 ${bookYear} 的一帧温暖时光`);

    const dayCode = parsed ? `${U.pad(parsed.m)}.${U.pad(parsed.d)}` : (pageIdx >= 1 && pageIdx <= 12 ? `M.${U.pad(pageIdx)}` : '2026');
    stampEl.innerHTML = isCut ? '' : buildPostmarkSvg(parsed ? parsed.y : bookYear, acc.en, dayCode, acc.color);
    backStampEl.innerHTML = buildPostageSvg(parsed ? parsed.y : bookYear, acc.en, acc.color, acc.tint);
    tapeEl.hidden = isCut;
    flipFrontB.hidden = isCut;

    paintLikeBtn(st);
    renderNotes(st);

    countEl.textContent = list.length > 1 ? `${idx + 1} / ${list.length}` : '1 / 1';
    dockEl.classList.toggle('single', list.length < 2);
    prevB.disabled = nextB.disabled = list.length < 2;

    const tilt = U.clamp((st.rot || 0) * 0.22, -1.8, 1.8).toFixed(2);
    card.style.setProperty('--r', tilt + 'deg');
    card.style.transform = `translate(-50%, -50%) rotate(${tilt}deg)`;
  }

  async function persistCurrentPage() {
    const pid = FB.Book.pageId(pageIdx);
    try {
      const merged = await FB.Store.saveBook(FB.Book.data(), { pages: [pid], meta: false });
      if (merged && FB.normalize && merged.pages && merged.pages[pid]) {
        const curId = list[idx] && list[idx].id;
        FB.Book.data().pages[pid] = FB.normalize(merged).pages[pid];
        if (curId) {
          list = sorted(pageIdx);
          const ni = list.findIndex((s) => s.id === curId);
          if (ni >= 0) idx = ni;
        }
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  let likeBusy = false;
  async function toggleLike(cx, cy, fromDoubleTap) {
    const st = list[idx];
    if (!st) return;
    const already = isLiked(st.id);
    if (already && fromDoubleTap) {
      popHeart.classList.remove('go');
      void popHeart.offsetWidth;
      popHeart.classList.add('go');
      U.toast('已经给这张照片点过赞啦 ♥', 1800);
      return;
    }
    if (likeBusy) return;
    likeBusy = true;
    const delta = already ? -1 : 1;
    setLiked(st.id, !already);
    st.likes = Math.max(0, (Number(st.likes) || 0) + delta);
    paintLikeBtn(st);
    if (delta > 0) {
      likeB.classList.remove('pop');
      void likeB.offsetWidth;
      likeB.classList.add('pop');
      popHeart.classList.remove('go');
      void popHeart.offsetWidth;
      popHeart.classList.add('go');
      const r = likeB.getBoundingClientRect();
      spawnHearts(cx || (r.left + r.width / 2), cy || r.top);
      if (FB.Snd) { FB.Snd.unlock(); FB.Snd.chime(698.46); }
    } else {
      U.toast('已取消点赞', 1400);
    }
    const pid = FB.Book.pageId(pageIdx);
    try {
      const serverLikes = await FB.Store.like(pid, st.id, delta);
      if (typeof serverLikes === 'number') {
        st.likes = serverLikes;
        if (list[idx] === st) paintLikeBtn(st);
      } else if (FB.Store.mode !== 'server') {
        await persistCurrentPage();
      }
    } finally {
      likeBusy = false;
    }
  }

  async function editCurrentNote() {
    if (!canEditNote()) return;
    if (FB.Autoplay && FB.Autoplay.pause) FB.Autoplay.pause();
    const st = list[idx];
    if (!st) return;
    if (FB.Store.mode === 'server' && !(await FB.Store.authed())) {
      if (FB.Editor && FB.Editor.ensureAuth && !(await FB.Editor.ensureAuth())) return;
    }
    const v = await U.dialog({
      title: '拍立得寄语',
      text: '写下当时的心情、地点或署名，大家点开拍立得时都能看到。',
      okText: '印在正面',
      fields: [
        { id: 'cap', label: '卡片正面文字', value: st.caption || '', multiline: true, rows: 3, placeholder: '比如：晚风很温柔，下次还要一起去', maxlength: 200 },
        { id: 'date', label: '拍摄日期（选填）', type: 'date', value: st.date || '' }
      ]
    });
    if (!v) return;
    st.caption = v.cap.trim();
    st.date = v.date || null;
    fill();
    FB.Book.refreshPage(pageIdx);
    const ok = await persistCurrentPage();
    U.toast(ok ? '已印在拍立得正面 ✿' : '保存失败，请稍后重试');
  }

  async function addBackNote() {
    if (!canEditNote()) return;
    if (FB.Autoplay && FB.Autoplay.pause) FB.Autoplay.pause();
    const st = list[idx];
    if (!st) return;
    if (FB.Store.mode === 'server' && !(await FB.Store.authed())) {
      if (FB.Editor && FB.Editor.ensureAuth && !(await FB.Editor.ensureAuth())) return;
    }
    const lastNick = U.ls.get('fb-nick', '');
    const v = await U.dialog({
      title: '在明信片背面留句话',
      text: '写给照片里的我们，会永久印在这张明信片背面。',
      okText: '落笔留念',
      fields: [
        { id: 'text', label: '想说的话', value: '', multiline: true, rows: 3, placeholder: '比如：这张抓拍太神了哈哈！', maxlength: 140 },
        { id: 'author', label: '你的署名（选填）', value: lastNick, placeholder: '比如：阿泽 / 小林', maxlength: 18 }
      ]
    });
    if (!v || !v.text.trim()) return;
    const author = v.author.trim();
    if (author) U.ls.set('fb-nick', author);
    const d = new Date();
    const at = `${d.getMonth() + 1}/${d.getDate()}`;
    if (!Array.isArray(st.notes)) st.notes = [];
    st.notes.push({ id: U.uid(), text: v.text.trim(), author, at });
    renderNotes(st);
    if (FB.Snd) { FB.Snd.unlock(); FB.Snd.chime(784); }
    const ok = await persistCurrentPage();
    U.toast(ok ? '已写在明信片背面 ✿' : '保存失败，请稍后重试');
  }

  function ready() {
    return new Promise((res) => {
      if (!vid.hidden) { if (vid.readyState >= 2) { res(); return; } const t = setTimeout(res, 600); vid.onloadeddata = () => { clearTimeout(t); res(); }; return; }
      if (img.complete && img.naturalWidth) { res(); return; }
      const t = setTimeout(res, 450);
      img.onload = () => { clearTimeout(t); res(); };
    });
  }

  function flipFrom(el, reverse) {
    if (!el || !card.animate || FB.reduced || !el.isConnected) return null;
    const a = el.getBoundingClientRect(), b = card.getBoundingClientRect();
    if (!a.width || !b.width) return null;
    const st = list[idx] || {};
    const dx = a.left + a.width / 2 - (b.left + b.width / 2), dy = a.top + a.height / 2 - (b.top + b.height / 2);
    const s = Math.min(a.width / b.width, a.height / b.height);
    const from = `translate(-50%, -50%) translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) rotate(${st.rot || 0}deg) scale(${Math.max(0.12, s).toFixed(3)})`;
    const to = card.style.transform;
    return card.animate(
      reverse ? [{ transform: to, opacity: 1 }, { transform: from, opacity: 0.25 }] : [{ transform: from, opacity: 0.5 }, { transform: to, opacity: 1 }],
      { duration: reverse ? 280 : 420, easing: 'cubic-bezier(.2,.82,.22,1)', fill: 'forwards' }
    );
  }

  async function show() {
    open = true;
    closing = false;
    document.body.classList.add('lb-open');
    root.classList.add('on');
    root.setAttribute('aria-hidden', 'false');
    fill();
    card.style.visibility = 'hidden';
    await ready();
    card.style.visibility = '';
    root.classList.add('show');
    const an = flipFrom(fromEl, false);
    if (an) an.onfinish = () => an.cancel();
  }

  LB.close = async function (fromAuto) {
    if (!open || closing) return;
    if (document.querySelector('.mbg')) return;
    if (!fromAuto && FB.Autoplay && FB.Autoplay.isRunning && FB.Autoplay.isRunning()) {
      FB.Autoplay.stop(true);
    }
    closing = true;
    card.classList.remove('is-flipped');
    flipped = false;
    root.classList.remove('show');
    const cur = list[idx];
    const el = cur && document.querySelector(`.face .sk[data-id="${CSS.escape(cur.id)}"]`);
    const an = flipFrom(el && el.offsetParent ? el : null, true);
    if (an) await an.finished.catch(() => {});
    else await U.sleep(200);
    try { vid.pause(); } catch (e) { /* ignore */ }
    root.classList.remove('on');
    root.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('lb-open');
    open = false;
    closing = false;
    if (an) an.cancel();
  };

  LB.preloadPhoto = function (st) {
    if (!st || st.video) return Promise.resolve();
    const target = st.full || st.src;
    if (!target) return Promise.resolve();
    return FB.Store.resolve(target).then((u) => {
      if (!u) return;
      return new Promise((res) => {
        const im = new Image();
        im.onload = im.onerror = res;
        im.src = u;
        setTimeout(res, 600);
      });
    }).catch(() => {});
  };

  let transStep = 0;
  LB.openAuto = async function (p, photoIdx) {
    const photos = LB.pagePhotos(p);
    if (!photos.length || photoIdx < 0 || photoIdx >= photos.length) return false;
    const nextSt = photos[photoIdx];

    if (open) {
      // Preload incoming photo first so the transition never blinks
      const pre = LB.preloadPhoto(nextSt);
      const variants = [
        { out: 'translate(-34px, -18px) rotate(-5.5deg) scale(0.91)', inp: 'translate(38px, 22px) rotate(5deg) scale(0.92)' },
        { out: 'translate(32px, -16px) rotate(5deg) scale(0.91)', inp: 'translate(-36px, 20px) rotate(-4.5deg) scale(0.92)' },
        { out: 'translate(0px, -28px) rotate(-3.5deg) scale(0.9)', inp: 'translate(0px, 30px) rotate(3.8deg) scale(0.92)' }
      ];
      const v = variants[transStep++ % variants.length];
      const baseOut = card.style.transform || 'translate(-50%, -50%)';
      if (card.animate && !FB.reduced) {
        const outAnim = card.animate(
          [
            { opacity: 1, transform: baseOut, filter: 'blur(0px)' },
            { opacity: 0, transform: `${baseOut} ${v.out}`, filter: 'blur(2.5px)' }
          ],
          { duration: 360, easing: 'cubic-bezier(.4, 0, .6, 1)', fill: 'forwards' }
        );
        await Promise.all([outAnim.finished.catch(() => {}), pre]);
        if (!open) { outAnim.cancel(); return false; }
        pageIdx = p;
        list = photos;
        idx = photoIdx;
        fromEl = document.querySelector(`.face .sk[data-id="${CSS.escape(nextSt.id)}"]`) || null;
        fill();
        await ready();
        outAnim.cancel();
        // restart Ken Burns zoom smoothly on new image
        img.classList.remove('kb-run');
        void img.offsetWidth;
        img.classList.add('kb-run');
        if (FB.Snd) FB.Snd.tap();
        const baseIn = card.style.transform || 'translate(-50%, -50%)';
        const inAnim = card.animate(
          [
            { opacity: 0, transform: `${baseIn} ${v.inp}`, filter: 'blur(2.5px)' },
            { opacity: 1, transform: baseIn, filter: 'blur(0px)' }
          ],
          { duration: 560, easing: 'cubic-bezier(.18, .92, .26, 1)' }
        );
        await inAnim.finished.catch(() => {});
      } else {
        await pre;
        pageIdx = p; list = photos; idx = photoIdx;
        fill();
      }
      return true;
    }

    await LB.preloadPhoto(nextSt);
    pageIdx = p;
    list = photos;
    idx = photoIdx;
    fromEl = document.querySelector(`.face .sk[data-id="${CSS.escape(nextSt.id)}"]`) || null;
    await show();
    img.classList.remove('kb-run');
    void img.offsetWidth;
    img.classList.add('kb-run');
    return true;
  };

  function go(d) {
    if (list.length < 2) return;
    idx = (idx + d + list.length) % list.length;
    fill();
    if (card.animate && !FB.reduced) {
      card.animate(
        [{ opacity: 0.25, transform: card.style.transform + ` translateX(${d * 28}px) scale(0.97)` }, { opacity: 1, transform: card.style.transform }],
        { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' }
      );
    }
  }

  LB.openFrom = function (el) {
    const id = el.dataset.id;
    const data = FB.Book.data();
    pageIdx = -1;
    for (let p = 0; p <= 14; p++) {
      const pd = data.pages[FB.Book.pageId(p)];
      if (pd && pd.stickers && pd.stickers.some((s) => s.id === id)) { pageIdx = p; break; }
    }
    if (pageIdx < 0) return;
    list = sorted(pageIdx);
    idx = list.findIndex((s) => s.id === id);
    if (idx < 0) return;
    fromEl = el;
    show();
  };

  LB.openRandom = function () {
    const data = FB.Book.data();
    const pool = [];
    for (let p = 1; p <= 12; p++) {
      const pd = data.pages[FB.Book.pageId(p)];
      if (pd && pd.stickers) pd.stickers.forEach((s) => { if (s.src && s.style !== 'cutout') pool.push({ p, id: s.id }); });
    }
    if (!pool.length) { U.toast('相册里还没有照片，点右上角「＋ 贴照片」贴第一张吧'); return; }
    const pick = pool[(Math.random() * pool.length) | 0];
    if (FB.Snd) { FB.Snd.unlock(); FB.Snd.chime(587.33); }
    const openPicked = () => {
      pageIdx = pick.p;
      list = sorted(pageIdx);
      idx = Math.max(0, list.findIndex((s) => s.id === pick.id));
      fromEl = document.querySelector(`.face .sk[data-id="${CSS.escape(pick.id)}"]`) || null;
      show();
    };
    if (FB.Book.state() !== pick.p) {
      FB.Book.flipTo(pick.p);
      setTimeout(openPicked, 640);
    } else {
      openPicked();
    }
  };

  LB.init = function () {
    root = document.getElementById('lb');
    root.innerHTML =
      '<div class="lb-bg"></div>' +
      '<div class="lb-topbar">' +
        '<button class="lb-pill lb-edit-cap" type="button" aria-label="写寄语">✎ 编辑寄语</button>' +
        '<button class="lb-btn lb-x" type="button" aria-label="关闭">✕</button>' +
      '</div>' +
      '<div class="lb-card">' +
        '<div class="lb-flipper">' +
          '<figure class="lb-side lb-front">' +
            '<i class="lb-tape" aria-hidden="true"></i>' +
            '<div class="lb-frame">' +
              '<img alt="">' +
              '<video class="lb-vid" muted loop playsinline webkit-playsinline hidden></video>' +
              '<i class="lb-gloss" aria-hidden="true"></i>' +
              '<span class="lb-pop-heart" aria-hidden="true">♥</span>' +
            '</div>' +
            '<figcaption class="lb-meta">' +
              '<div class="lb-note">' +
                '<div class="lb-kicker"><span class="lb-badge"></span><span class="lb-date"></span></div>' +
                '<div class="lb-cap"></div>' +
              '</div>' +
              '<div class="lb-stamp" aria-hidden="true"></div>' +
            '</figcaption>' +
            '<div class="lb-bar">' +
              '<button class="lb-act lb-like" type="button" aria-label="喜欢"><span class="h-ic">♥</span><span class="h-num">喜欢</span></button>' +
              '<button class="lb-act lb-flip-btn" type="button" aria-label="翻看背面">↻ 翻看背面</button>' +
            '</div>' +
          '</figure>' +
          '<div class="lb-side lb-back">' +
            '<div class="lb-back-head">' +
              '<div><div class="lb-pc-title">POST CARD · 2026</div><div class="lb-back-date"></div></div>' +
              '<div class="lb-back-stamp" aria-hidden="true"></div>' +
            '</div>' +
            '<div class="lb-notes-list"></div>' +
            '<div class="lb-back-foot">' +
              '<button class="lb-act lb-add-note pri" type="button">✎ 写一句留念</button>' +
              '<button class="lb-act lb-unflip" type="button">↻ 翻回正面</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="lb-dock">' +
        '<button class="lb-nav lb-prev" type="button" aria-label="上一张">‹ 上一张</button>' +
        '<div class="lb-count"></div>' +
        '<button class="lb-nav lb-next" type="button" aria-label="下一张">下一张 ›</button>' +
      '</div>';

    card = root.querySelector('.lb-card');
    flipper = card.querySelector('.lb-flipper');
    frameEl = card.querySelector('.lb-frame');
    tapeEl = card.querySelector('.lb-tape');
    img = card.querySelector('img');
    vid = card.querySelector('video');
    vid.muted = true;
    popHeart = card.querySelector('.lb-pop-heart');
    badgeEl = root.querySelector('.lb-badge');
    dateEl = root.querySelector('.lb-date');
    capEl = root.querySelector('.lb-cap');
    stampEl = root.querySelector('.lb-stamp');
    likeB = root.querySelector('.lb-like');
    likeNum = root.querySelector('.h-num');
    flipFrontB = root.querySelector('.lb-flip-btn');
    flipBackB = root.querySelector('.lb-unflip');
    backDateEl = root.querySelector('.lb-back-date');
    backStampEl = root.querySelector('.lb-back-stamp');
    notesListEl = root.querySelector('.lb-notes-list');
    addNoteB = root.querySelector('.lb-add-note');
    countEl = root.querySelector('.lb-count');
    dockEl = root.querySelector('.lb-dock');
    prevB = root.querySelector('.lb-prev');
    nextB = root.querySelector('.lb-next');
    editB = root.querySelector('.lb-edit-cap');

    root.querySelector('.lb-x').addEventListener('click', () => LB.close(false));
    editB.addEventListener('click', (e) => { e.stopPropagation(); editCurrentNote(); });
    likeB.addEventListener('click', (e) => { e.stopPropagation(); toggleLike(e.clientX, e.clientY, false); });
    flipFrontB.addEventListener('click', (e) => { e.stopPropagation(); setFlipped(true); });
    flipBackB.addEventListener('click', (e) => { e.stopPropagation(); setFlipped(false); });
    addNoteB.addEventListener('click', (e) => { e.stopPropagation(); addBackNote(); });
    capEl.addEventListener('click', (e) => {
      if (canEditNote() && capEl.classList.contains('editable')) {
        e.stopPropagation();
        editCurrentNote();
      }
    });
    prevB.addEventListener('click', (e) => { e.stopPropagation(); go(-1); });
    nextB.addEventListener('click', (e) => { e.stopPropagation(); go(1); });

    let sx = 0, sy = 0, st = 0, down = false, tgt = null;
    root.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button') || document.querySelector('.mbg')) return;
      down = true; sx = e.clientX; sy = e.clientY; st = performance.now(); tgt = e.target;
    });
    root.addEventListener('pointerup', (e) => {
      if (!down) return;
      down = false;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.abs(dx) > 46 && Math.abs(dx) > Math.abs(dy) * 1.15) { go(dx < 0 ? 1 : -1); return; }
      if (Math.abs(dy) > 80 && Math.abs(dy) > Math.abs(dx) * 1.15 && !(tgt && tgt.closest('.lb-notes-list'))) { LB.close(); return; }
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10 && performance.now() - st < 550) {
        if (tgt && tgt.closest('.lb-frame') && !flipped) {
          const now = performance.now();
          if (now - lastTapT < 340) { lastTapT = 0; toggleLike(e.clientX, e.clientY, true); return; }
          lastTapT = now;
          return;
        }
        if (tgt && !tgt.closest('.lb-card, .lb-dock, .lb-topbar')) LB.close();
      }
    });
    window.addEventListener('keydown', (e) => {
      if (!open || document.querySelector('.mbg')) return;
      if (e.key === 'Escape') { e.preventDefault(); LB.close(); }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); go(-1); }
      else if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === ' ') { e.preventDefault(); go(1); }
    });
    void flipper;
  };
})();
