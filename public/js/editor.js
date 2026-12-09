/* 贴照片模式: add photos, move / resize / turn them, write a line for each, swap a page's background. */
(function () {
  'use strict';
  const FB = window.FB, U = FB.U, Art = FB.Art, CFG = FB.CFG;
  const E = (FB.Editor = { on: false });
  const STYLES = [['photo', '白边'], ['polaroid', '拍立得'], ['plain', '无边框'], ['cutout', '贴纸']];
  const ICON_SCALE = '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-top:5px"><path d="M4 4l12 12M4 4h5M4 4v5M16 16h-5M16 16v-5"/></svg>';
  const ICON_ROT = '<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="margin-top:5px"><path d="M15.5 8.5A6 6 0 1 0 16 12"/><path d="M16 3.5v5h-5"/></svg>';
  let book = null;
  let page = null;          // page index mounted in the edit layer
  let layer = null, tool = null, status = null, fileInput = null, menu = null;
  let sel = null, act = null, dirty = false, gridMode = false;
  const pointers = new Map();
  const undo = [];
  let lastNudge = 0;
  let saving = false, saveAgain = false, saveState = 'ok', pending = false;
  const touchedPages = new Set();
  let touchedMeta = false;

  const pid = (p) => FB.Book.pageId(p);
  function markPage(p) { if (p != null) touchedPages.add(pid(p)); }
  function markMeta() { touchedMeta = true; }
  function pd(p) {
    const id = pid(p);
    if (!book.pages[id]) book.pages[id] = { stickers: [] };
    if (!book.pages[id].stickers) book.pages[id].stickers = [];
    return book.pages[id];
  }
  const cur = () => (page == null ? null : pd(page));
  const find = (id) => { const c = cur(); return c ? c.stickers.find((s) => s.id === id) : null; };
  const nextZ = () => { const c = cur(); return c ? c.stickers.reduce((m, s) => Math.max(m, s.z || 1), 0) + 1 : 1; };
  const minY = () => (page === 0 ? 0.52 : -0.04);

  /* ---------------- saving ---------------- */
  function setSave(state, msg) {
    saveState = state;
    if (!status) return;
    status.classList.remove('err', 'preview');
    if (state === 'busy') { status.textContent = msg || '保存中…'; return; }
    if (state === 'err') { status.classList.add('err'); status.textContent = (msg || '没保存上') + '，点这里重试'; return; }
    if (FB.Store.mode !== 'server') { status.classList.add('preview'); status.textContent = '预览版：照片只存在这台设备的浏览器里'; return; }
    status.textContent = '已自动保存';
  }
  async function doSave() {
    pending = false;
    if (saving) { saveAgain = true; return; }
    const pagesSnap = Array.from(touchedPages);
    const metaSnap = touchedMeta;
    touchedPages.clear();
    touchedMeta = false;
    saving = true;
    setSave('busy');
    try {
      const merged = await FB.Store.saveBook(book, { pages: pagesSnap, meta: metaSnap });
      if (merged && FB.normalize) {
        const norm = FB.normalize(merged);
        Object.keys(norm.pages).forEach((k) => {
          if (!touchedPages.has(k)) book.pages[k] = norm.pages[k];
        });
      }
      setSave('ok');
    } catch (e) {
      pagesSnap.forEach((k) => touchedPages.add(k));
      if (metaSnap) touchedMeta = true;
      if (e.auth && (await askPassword())) { saving = false; return doSave(); }
      setSave('err', e.message);
    }
    saving = false;
    if (saveAgain) { saveAgain = false; doSave(); }
  }
  const saveSoon = U.debounce(doSave, 650);
  function changed(rerender, isMeta) {
    if (isMeta) markMeta();
    else if (page != null) markPage(page);
    dirty = true;
    pending = true;
    if (rerender) render();
    saveSoon();
    updateTool();
  }

  /* ---------------- undo ---------------- */
  function snapshot() { if (page == null) return; undo.push({ page, json: JSON.stringify(cur()) }); if (undo.length > 80) undo.shift(); }
  function doUndo() {
    const u = undo.pop();
    if (!u) { U.toast('没有可以撤销的了'); return; }
    book.pages[pid(u.page)] = JSON.parse(u.json);
    markPage(u.page);
    sel = null;
    if (u.page !== page) { FB.Book.flipTo(u.page); dirty = true; saveSoon(); return; }
    FB.Book.refreshPage(page);
    changed(true);
  }

  /* ---------------- password ---------------- */
  async function askPassword() {
    for (;;) {
      const v = await U.dialog({ title: '输入编辑密码', text: '密码写在服务器上的 config.json 里。', okText: '进入贴照片模式', fields: [{ id: 'pw', label: '密码', type: 'password' }, { id: 'keep', type: 'checkbox', label: '在这台设备上记住密码', value: true }] });
      if (!v) return false;
      try {
        if (await FB.Store.login(v.pw)) { FB.Store.remember(v.pw, v.keep); return true; }
        U.toast('密码不对，再试一次');
      } catch (e) { U.toast(e.message, 4000); return false; }
    }
  }
  E.ensureAuth = askPassword;

  /* ---------------- edit layer ---------------- */
  function stickerNode(st) {
    const e = FB.Book.stickerEl(st, 'spread', true);
    if (st.id === sel) e.classList.add('sel');
    const hs = U.el('i', 'hnd scale'); hs.dataset.h = 'scale'; hs.innerHTML = ICON_SCALE;
    const hr = U.el('i', 'hnd rot'); hr.dataset.h = 'rot'; hr.innerHTML = ICON_ROT;
    e.append(hs, hr);
    return e;
  }
  function place(e, st) {
    e.style.left = (st.x * 100).toFixed(3) + '%';
    e.style.top = (st.y * 100).toFixed(3) + '%';
    e.style.setProperty('--w', st.w);
    e.style.setProperty('--rot', (st.rot || 0) + 'deg');
    e.style.setProperty('--ar', st.ar || 1);
  }
  function takenDays(g, P) {
    const set = new Set();
    P.stickers.forEach((s) => { if (s.style === 'cutout') return; const c = Art.cellAt(g, s.x, s.y); if (c) set.add(c.day); });
    return set;
  }
  function render() {
    if (!layer) return;
    layer.textContent = '';
    layer.className = page === 0 ? 'cover-only' : '';
    if (page !== 0) layer.appendChild(U.el('div', 'fold'));
    const P = cur();
    const g = Art.gridFor(page, book);
    if (g && !gridMode) {
      const taken = takenDays(g, P);
      Art.cells(g).forEach((c) => {
        if (taken.has(c.day)) return;
        const b = U.el('button', 'plus', { type: 'button', 'aria-label': `在 ${c.day} 日放照片`, text: '+' });
        b.style.left = (c.cx * 100).toFixed(2) + '%';
        b.style.top = (c.cy * 100).toFixed(2) + '%';
        b.dataset.date = c.date;
        layer.appendChild(b);
      });
    }
    P.stickers.forEach((st) => layer.appendChild(stickerNode(st)));
  }
  function select(id) {
    sel = id;
    if (layer) {
      layer.querySelectorAll('.sk.sel').forEach((e) => e.classList.remove('sel'));
      if (id) { const e = layer.querySelector(`.sk[data-id="${CSS.escape(id)}"]`); if (e) e.classList.add('sel'); }
    }
    updateTool();
  }

  function mount(p) {
    if (!E.on || page === p) return;
    unmount();
    page = p;
    dirty = false;
    layer = U.el('div', '', { id: 'edit-layer' });
    document.getElementById('book').appendChild(layer);
    layer.addEventListener('pointerdown', onLDown);
    layer.addEventListener('pointermove', onLMove);
    layer.addEventListener('pointerup', onLUp);
    layer.addEventListener('pointercancel', onLUp);
    layer.addEventListener('click', onLClick);
    FB.Book.setEditing(p, true);
    render();
    updateTool();
  }
  function unmount() {
    if (page == null) return;
    const p = page;
    if (layer) layer.remove();
    layer = null;
    act = null;
    pointers.clear();
    gridMode = false;
    page = null;
    sel = null;
    FB.Book.setEditing(p, false);
    if (dirty) { FB.Book.refreshPage(p); if (p >= 1 && p <= 12) FB.Book.refreshStats(); }
    dirty = false;
  }
  E.beforeFlip = function () { if (page != null) { unmount(); updateTool(); } closeMenu(); };
  E.onSettle = function (s) { if (E.on) mount(s); updateTool(); };

  /* ---------------- pointer handling in the layer ---------------- */
  function onLClick(e) {
    const b = e.target.closest('.plus');
    if (!b) return;
    e.stopPropagation();
    pickFiles(true).then((files) => addFiles(files, { date: b.dataset.date }));
  }
  function onLDown(e) {
    if (e.button && e.button !== 0) return;
    if (e.target.closest('.plus')) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { layer.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
    if (gridMode) { gridDown(e); return; }
    if (act && pointers.size === 2) {
      const st = find(act.id);
      if (st) {
        const [a, b] = [...pointers.values()];
        Object.assign(act, { mode: 'pinch', moved: true, pd0: Math.hypot(a.x - b.x, a.y - b.y), pa0: Math.atan2(b.y - a.y, b.x - a.x), w0: st.w, r0: st.rot || 0 });
      }
      return;
    }
    const skEl = e.target.closest('.sk');
    if (!skEl) { select(null); closeMenu(); return; }
    e.preventDefault();
    const st = find(skEl.dataset.id);
    if (!st) return;
    select(st.id);
    const h = e.target.closest('.hnd');
    const R = layer.getBoundingClientRect();
    const cx = R.left + st.x * R.width, cy = R.top + st.y * R.height;
    snapshot();
    act = { mode: h ? h.dataset.h : 'move', id: st.id, el: skEl, R, x0: e.clientX, y0: e.clientY, sx: st.x, sy: st.y, w0: st.w, r0: st.rot || 0, cx, cy,
      d0: Math.max(8, Math.hypot(e.clientX - cx, e.clientY - cy)), a0: Math.atan2(e.clientY - cy, e.clientX - cx), moved: false };
  }
  function onLMove(e) {
    if (pointers.has(e.pointerId)) pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (gridMode) { gridMove(e); return; }
    if (!act) return;
    const st = find(act.id);
    if (!st) return;
    if (act.mode === 'pinch') {
      if (pointers.size < 2) return;
      const [a, b] = [...pointers.values()];
      st.w = U.clamp(act.w0 * Math.hypot(a.x - b.x, a.y - b.y) / Math.max(act.pd0, 1), 0.035, 1.2);
      st.rot = Math.round((act.r0 + (Math.atan2(b.y - a.y, b.x - a.x) - act.pa0) * 180 / Math.PI) * 10) / 10;
      place(act.el, st);
      return;
    }
    const dx = e.clientX - act.x0, dy = e.clientY - act.y0;
    if (!act.moved && Math.hypot(dx, dy) < 3) return;
    act.moved = true;
    if (act.mode === 'move') {
      st.x = U.clamp(act.sx + dx / act.R.width, -0.08, 1.08);
      st.y = U.clamp(act.sy + dy / act.R.height, minY(), 1.04);
    } else if (act.mode === 'scale') {
      st.w = U.clamp(act.w0 * Math.hypot(e.clientX - act.cx, e.clientY - act.cy) / act.d0, 0.035, 1.2);
    } else if (act.mode === 'rot') {
      let a = act.r0 + (Math.atan2(e.clientY - act.cy, e.clientX - act.cx) - act.a0) * 180 / Math.PI;
      a = ((((a + 180) % 360) + 360) % 360) - 180;
      if (Math.abs(a) < 2.5) a = 0;
      st.rot = Math.round(a * 10) / 10;
    }
    place(act.el, st);
  }
  function onLUp(e) {
    pointers.delete(e.pointerId);
    if (gridMode) { gridUp(e); return; }
    if (!act) return;
    if (pointers.size > 0) return;
    const a = act;
    act = null;
    if (!a.moved) { undo.pop(); return; }
    const st = find(a.id);
    if (st) {
      const g = Art.gridFor(page, book);
      if (a.mode === 'move' && g && st.style !== 'cutout') {
        const c = Art.cellAt(g, st.x, st.y);
        if (c && Math.abs(st.x - c.cx) < c.w * 0.2 && Math.abs(st.y - c.cy) < c.h * 0.2) { st.x = c.cx; st.y = c.cy; }
      }
      const c = g && Art.cellAt(g, st.x, st.y);
      if (c) st.date = c.date;
    }
    FB.Book.refreshPage(page);
    changed(true);
  }

  /* ---------------- marking the calendar grid on your own month image ---------------- */
  let gStart = null, gBox = null;
  function gridDown(e) {
    const R = layer.getBoundingClientRect();
    gStart = { R, x: (e.clientX - R.left) / R.width, y: (e.clientY - R.top) / R.height };
    gBox = U.el('div', 'gridbox');
    layer.appendChild(gBox);
  }
  function gridMove(e) {
    if (!gStart) return;
    const R = gStart.R, x = (e.clientX - R.left) / R.width, y = (e.clientY - R.top) / R.height;
    const x0 = Math.min(x, gStart.x), x1 = Math.max(x, gStart.x), y0 = Math.min(y, gStart.y), y1 = Math.max(y, gStart.y);
    Object.assign(gBox.style, { left: x0 * 100 + '%', top: y0 * 100 + '%', width: (x1 - x0) * 100 + '%', height: (y1 - y0) * 100 + '%' });
    gStart.box = { x0: U.clamp(x0, 0, 1), x1: U.clamp(x1, 0, 1), y0: U.clamp(y0, 0, 1), y1: U.clamp(y1, 0, 1) };
  }
  async function gridUp() {
    if (!gStart) return;
    const box = gStart.box;
    gStart = null;
    gridMode = false;
    if (!box || box.x1 - box.x0 < 0.2 || box.y1 - box.y0 < 0.08) { U.toast('框太小了，再试一次'); render(); return; }
    const y = book.year || CFG.year;
    const rowsNeeded = Math.ceil((U.firstWeekdayMon(y, page) + U.daysInMonth(y, page)) / 7);
    const v = await U.dialog({ title: '这个月的格子', text: '框好了。再告诉我两件事：', okText: '好了', fields: [
      { id: 'rows', label: '日期格子一共有几行？', type: 'number', value: rowsNeeded },
      { id: 'sun', type: 'checkbox', label: '每周从星期日开始（第一列是周日）', value: false }] });
    if (!v) { render(); return; }
    snapshot();
    cur().grid = { x0: +box.x0.toFixed(4), x1: +box.x1.toFixed(4), y0: +box.y0.toFixed(4), y1: +box.y1.toFixed(4), rows: U.clamp(parseInt(v.rows, 10) || rowsNeeded, 4, 6), sunday: !!v.sun };
    U.toast('记住了。现在点格子里的 + 就能按日期放照片');
    changed(true);
  }

  /* ---------------- adding photos ---------------- */
  function pickFiles(multiple, imagesOnly) {
    return new Promise((res) => {
      fileInput.accept = imagesOnly ? 'image/*' : 'image/*,video/*';
      fileInput.multiple = !!multiple;
      fileInput.value = '';
      fileInput.onchange = () => res(Array.from(fileInput.files || []));
      fileInput.click();
    });
  }
  function frameH(st) { return (st.style === 'polaroid' ? 1.33 : st.style === 'photo' ? 1.07 : 1) / (st.ar || 1); }
  function fitToCell(st, c, n) {
    const cw = c.w * CFG.pageW, ch = c.h * CFG.pageH;
    const side = Math.min(cw, ch / frameH(st)) * 0.88;
    st.w = +(side / CFG.pageW).toFixed(4);
    const off = n ? [[0.16, 0.1], [-0.14, 0.12], [0.12, -0.12]][(n - 1) % 3] : [0, 0];
    st.x = +(c.cx + off[0] * c.w).toFixed(4);
    st.y = +(c.cy + off[1] * c.h).toFixed(4);
    if (n) st.rot = +(st.rot + (n % 2 ? 6 : -6)).toFixed(1);
  }
  async function addFiles(files, opts) {
    opts = opts || {};
    files = (files || []).filter((f) => /^image\//.test(f.type) || U.isVideo(f) || /\.(jpe?g|png|webp|gif|heic|heif|avif)$/i.test(f.name || ''));
    if (!files.length) return;
    if (page == null) { U.toast('等这一页停稳再放照片'); return; }
    const P = cur(), g = Art.gridFor(page, book);
    const ym = g ? `${g.year}-${U.pad(g.month)}` : '';
    snapshot();
    let byDate = 0, loose = 0, failed = 0, added = 0;
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      setSave('busy', files.length > 1 ? `正在处理照片 ${i + 1}/${files.length}…` : '正在处理照片…');
      let date = null;
      try { if (/jpe?g/i.test(f.type) || /\.jpe?g$/i.test(f.name || '')) date = U.readExifDate(await f.slice(0, 262144).arrayBuffer()); } catch (e) { /* no date */ }
      let pic, vid = null;
      try {
        if (U.isVideo(f)) {
          const r = await U.processVideo(f, (q) => setSave('busy', `正在压缩视频 ${Math.round(q * 100)}%…`));
          pic = { w: r.w, h: r.h, alpha: false };
          vid = r;
        } else pic = await U.processImage(f);
      } catch (e) { failed++; if (U.isVideo(f)) U.toast(e.message || '这个视频打不开', 4500); continue; }
      let src, full, video = null;
      try {
        if (vid) {
          src = full = await FB.Store.upload(vid.poster, 'jpg');
          video = await FB.Store.upload(vid.video, vid.videoExt);
        } else {
          src = await FB.Store.upload(pic.thumb, pic.thumbExt);
          full = await FB.Store.upload(pic.full, pic.fullExt);
        }
      } catch (e) {
        if (e.auth && (await askPassword())) { i--; continue; }
        failed++; U.toast(e.message, 4000); continue;
      }
      const st = { id: U.uid(), src, full, x: 0.5, y: 0.75, w: 0.14, ar: 1, nar: +(pic.w / pic.h).toFixed(4), rot: +(Math.random() * 7 - 3.5).toFixed(1), style: pic.alpha ? 'cutout' : 'photo', tape: !pic.alpha && Math.random() < 0.3, caption: '', date: null, z: nextZ() };
      if (video) st.video = video;
      if (pic.alpha) { st.ar = st.nar; st.w = 0.16; st.rot = 0; }
      const target = opts.date || (date && ym && date.slice(0, 7) === ym ? date : null);
      const cell = target && g ? Art.cells(g).find((c) => c.date === target) : null;
      if (cell && !pic.alpha) {
        const n = P.stickers.filter((s) => s.style !== 'cutout' && (Art.cellAt(g, s.x, s.y) || {}).day === cell.day).length;
        fitToCell(st, cell, n);
        st.date = cell.date;
        if (!opts.date) byDate++;
      } else {
        const base = opts.at || { x: 0.5, y: page === 0 ? 0.76 : 0.72 };
        st.x = +U.clamp(base.x + (loose % 5) * 0.04 - 0.08, 0.08, 0.92).toFixed(4);
        st.y = +U.clamp(base.y + (loose % 5) * 0.03 - 0.06, page === 0 ? 0.56 : 0.04, 0.96).toFixed(4);
        if (date) st.date = date;
        loose++;
      }
      P.stickers.push(st);
      sel = st.id;
      added++;
      FB.Book.refreshPage(page);
      render();
    }
    if (!added) { undo.pop(); setSave(saveState === 'busy' ? 'ok' : saveState); if (failed && !files.some(U.isVideo)) U.toast('这些图片打不开。iPhone 的 HEIC 照片请先转成 JPG 再放', 5000); return; }
    changed(true);
    const parts = [];
    if (byDate) parts.push(`${byDate} 张按拍摄日期放进了格子`);
    if (loose && g) parts.push(`${loose} 张放在了中间，拖到想放的格子里`);
    if (failed) parts.push(`${failed} 张打不开`);
    if (parts.length) U.toast(parts.join('；'), 4200);
  }

  /* ---------------- actions on the selected photo ---------------- */
  function withSel(fn, rerender) {
    const st = find(sel);
    if (!st) return;
    snapshot();
    fn(st);
    FB.Book.refreshPage(page);
    changed(rerender !== false);
  }
  async function editCaption() {
    const st = find(sel);
    if (!st) return;
    const v = await U.dialog({ title: '给这张照片写一句话', okText: '保存', fields: [
      { id: 'cap', label: '点开照片时会看到这句话', value: st.caption || '', multiline: true, rows: 3, placeholder: '比如：第一次一起看海', maxlength: 200 },
      { id: 'date', label: '日期', type: 'date', value: st.date || '' }] });
    if (!v) return;
    withSel((s) => { s.caption = v.cap.trim(); s.date = v.date || null; });
  }
  function cycleStyle() { withSel((s) => { const i = STYLES.findIndex((x) => x[0] === (s.style || 'photo')); s.style = STYLES[(i + 1) % STYLES.length][0]; }); }
  function toggleTape() { withSel((s) => { s.tape = !s.tape; }); }
  function toggleRatio() { withSel((s) => { s.ar = Math.abs((s.ar || 1) - 1) < 0.001 && s.nar ? s.nar : 1; }); }
  function layerUp(top) {
    withSel((s) => {
      const zs = cur().stickers.map((x) => x.z || 1);
      s.z = top ? Math.max(...zs) + 1 : Math.min(...zs) - 1;
      if (s.z < 1) cur().stickers.forEach((x) => { x.z = (x.z || 1) + 2; });
    });
  }
  function removeSel() {
    const st = find(sel);
    if (!st) return;
    snapshot();
    const P = cur();
    P.stickers = P.stickers.filter((s) => s.id !== st.id);
    sel = null;
    FB.Book.refreshPage(page);
    changed(true);
    U.toast('删掉了，点「撤销」可以找回');
  }

  /* ---------------- page-level actions ---------------- */
  async function replaceBackground() {
    const [f] = await pickFiles(false, true);
    if (!f) return;
    const p = page;
    setSave('busy', '正在处理图片…');
    let pic, url;
    try {
      pic = await U.processImage(f, { thumb: 64, full: 2400, bg: '#fbf6ec' });
      url = await FB.Store.upload(pic.full, pic.fullExt);
    } catch (e) { setSave('err', e.message || '图片打不开'); return; }
    if (page !== p) return;
    snapshot();
    const P = cur();
    P.image = url;
    delete P.top; delete P.bottom;
    const want = p === 0 ? CFG.pageW / (CFG.pageH / 2) : CFG.pageW / CFG.pageH;
    const got = pic.w / pic.h;
    FB.Book.refreshPage(p);
    changed(true);
    if (Math.abs(got - want) / want > 0.03) U.toast(`这张图的比例和页面不一样，边缘会被裁掉一点。建议做成 ${p === 0 ? '1200×900' : '1200×1800'} 像素`, 6000);
    else if (p >= 1 && p <= 12) U.toast('换好了。想按日期放照片，可以在「更多」里「标出日历格子」', 5000);
  }
  function restoreBackground() {
    snapshot();
    const P = cur();
    delete P.image; delete P.top; delete P.bottom; delete P.grid;
    FB.Book.refreshPage(page);
    changed(true);
  }
  async function editCover() {
    const v = await U.dialog({ title: '封面上的字', okText: '保存', fields: [
      { id: 't', label: '标题', value: book.title || '', maxlength: 16 },
      { id: 'sub', label: '下面一行小字（可以空着）', value: book.subtitle || '', maxlength: 30 }] });
    if (!v) return;
    book.title = v.t.trim() || '我们的一年';
    book.subtitle = v.sub.trim();
    FB.Book.refreshPage(0);
    changed(true, true);
  }
  async function editLetter() {
    const v = await U.dialog({ title: '结尾的信', okText: '保存', fields: [
      { id: 'letter', label: '信的内容（这一页大约写得下 240 个字）', value: book.letter || '', multiline: true, rows: 9, maxlength: 320 },
      { id: 'sign', label: '落款（可以空着）', value: book.signature || '', maxlength: 30 }] });
    if (!v) return;
    book.letter = v.letter;
    book.signature = v.sign.trim();
    FB.Book.refreshPage(13);
    changed(true, true);
  }
  async function clearSamples() {
    let n = 0;
    Object.values(book.pages).forEach((p) => { if (p.stickers) n += p.stickers.filter((s) => s.sample).length; });
    if (!n) return;
    if (!(await U.confirm('清除示例照片', `会删掉 ${n} 张示例照片，你自己放的照片不受影响。`, '清除'))) return;
    Object.keys(book.pages).forEach((k) => {
      const p = book.pages[k];
      if (p && p.stickers) { p.stickers = p.stickers.filter((s) => !s.sample); touchedPages.add(k); }
    });
    undo.length = 0;
    sel = null;
    FB.Book.refreshAll();
    changed(true, true);
  }
  function toggleRings() {
    book.rings = book.rings === false;
    FB.Book.resize();
    changed(false, true);
  }
  async function replaceDesk() {
    const [f] = await pickFiles(false, true);
    if (!f) return;
    setSave('busy', '正在处理图片…');
    try {
      const pic = await U.processImage(f, { thumb: 64, full: 2200, bg: '#232b3e' });
      book.desk = await FB.Store.upload(pic.full, pic.fullExt);
    } catch (e) { setSave('err', e.message || '图片打不开'); return; }
    const probe = new Image();
    probe.onload = FB.Book.applyDesk;
    FB.Store.setImg(probe, book.desk);
    changed(false, true);
  }
  function startGrid() {
    gridMode = true;
    sel = null;
    render();
    U.toast('在日历格子上拖一个框：从第一行最左边格子的左上角，拖到最后一行最右边格子的右下角，不要框住星期那一行', 7000);
  }

  /* ---------------- toolbar ---------------- */
  function btn(label, fn, cls, title) {
    const b = U.el('button', cls || '', { type: 'button', text: label });
    if (title) b.title = title;
    b.addEventListener('click', (e) => { e.stopPropagation(); fn(e); });
    return b;
  }
  function closeMenu() { if (menu) { menu.remove(); menu = null; } }
  function openMenu(anchor) {
    if (menu) { closeMenu(); return; }
    menu = U.el('div', 'menu');
    const items = [];
    if (page != null) {
      const P = cur();
      items.push([page === 0 ? '换封面图片…' : page <= 12 ? '换这个月的底图…' : '换这一页的底图…', replaceBackground]);
      if (P.image || P.top || P.bottom) items.push(['恢复默认底图', restoreBackground]);
      if (page >= 1 && page <= 12 && (P.image || P.bottom)) items.push([P.grid ? '重新标出日历格子' : '标出日历格子', startGrid]);
      if (page === 0) items.push(['改封面上的字', editCover]);
      if (page === 13) items.push(['写结尾的信', editLetter]);
    }
    items.push([book.rings === false ? '显示装订圈' : '隐藏装订圈', toggleRings]);
    items.push(['换桌面背景…', replaceDesk]);
    if (book.desk) items.push(['恢复默认桌面', () => { book.desk = null; FB.Book.applyDesk(); changed(false, true); }]);
    const hasSample = Object.values(book.pages).some((p) => p.stickers && p.stickers.some((s) => s.sample));
    if (hasSample) items.push(['清除所有示例照片', clearSamples, 'danger']);
    items.push(['退出贴照片模式', E.exit]);
    items.forEach(([t, fn, c]) => menu.appendChild(btn(t, () => { closeMenu(); fn(); }, c)));
    document.body.appendChild(menu);
    const r = anchor.getBoundingClientRect();
    const mw = menu.offsetWidth, mh = menu.offsetHeight;
    menu.style.left = U.clamp(r.left + r.width / 2 - mw / 2, 8, window.innerWidth - mw - 8) + 'px';
    menu.style.top = Math.max(8, r.top - mh - 8) + 'px';
  }
  function toggleMonthPicker() {
    const picker = document.getElementById('picker');
    if (!picker) return;
    closeMenu();
    picker.hidden = !picker.hidden;
    if (!picker.hidden) {
      picker.querySelectorAll('button').forEach((b) => b.classList.toggle('cur', +b.dataset.p === FB.Book.state()));
    }
  }
  function buildTool() {
    tool = U.el('div', '', { id: 'etool' });
    const selRow = U.el('div', 'row selrow');
    selRow.append(
      btn('✎ 写寄语', editCaption),
      btn('样式', cycleStyle, 'st-style'),
      btn('胶带', toggleTape, 'st-tape'),
      btn('方形', toggleRatio, 'st-ratio'),
      btn('删除', removeSel, 'danger'),
      btn('置顶', () => layerUp(true)),
      btn('置底', () => layerUp(false)));
    const main = U.el('div', 'row mainrow');
    const pg = btn('1 月', toggleMonthPicker, 'pg', '点击选择月份');
    main.append(
      btn('‹', () => FB.Book.prev(), 'arrow nav-p', '上一页'), pg, btn('›', () => FB.Book.next(), 'arrow nav-n', '下一页'),
      U.el('span', 'sep'),
      btn('＋ 加照片', () => pickFiles(true).then((f) => addFiles(f)), 'pri add', '放照片或短视频'),
      btn('撤销', doUndo),
      btn('更多', (e) => openMenu(e.currentTarget)),
      btn('完成', E.exit, 'done-btn'));
    tool.append(selRow, main);
    document.body.appendChild(tool);
    status = U.el('div', '', { id: 'estatus', role: 'status' });
    status.addEventListener('click', () => { if (saveState === 'err') doSave(); });
    document.body.appendChild(status);
    fileInput = U.el('input', '', { type: 'file', accept: 'image/*,video/*', hidden: '' });
    document.body.appendChild(fileInput);
  }
  function updateTool() {
    if (!tool) return;
    const s = FB.Book.state();
    tool.querySelector('.pg').textContent = FB.Book.pageName(s);
    tool.querySelector('.nav-p').disabled = s <= 0;
    tool.querySelector('.nav-n').disabled = s >= FB.Book.LAST;
    tool.querySelector('.add').disabled = page == null;
    const st = find(sel);
    const row = tool.querySelector('.selrow');
    row.hidden = !st;
    if (st) {
      const si = STYLES.find((x) => x[0] === (st.style || 'photo'));
      row.querySelector('.st-style').textContent = '样式：' + (si ? si[1] : '白边');
      row.querySelector('.st-tape').classList.toggle('on', !!st.tape);
      row.querySelector('.st-tape').hidden = st.style === 'cutout';
      row.querySelector('.st-ratio').textContent = Math.abs((st.ar || 1) - 1) < 0.001 ? '原比例' : '方形';
      row.querySelector('.st-ratio').hidden = !st.nar || Math.abs(st.nar - 1) < 0.01;
    }
  }

  /* ---------------- keyboard, paste, drop ---------------- */
  E.handleKey = function (e) {
    const k = e.key;
    if ((e.ctrlKey || e.metaKey) && (k === 'z' || k === 'Z')) { e.preventDefault(); doUndo(); return true; }
    if (k === 'Escape') { if (gridMode) { gridMode = false; render(); } else select(null); closeMenu(); return true; }
    const st = find(sel);
    if (!st) return false;
    if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); removeSel(); return true; }
    const step = e.shiftKey ? 0.02 : 0.004;
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[k];
    if (d) {
      e.preventDefault();
      const now = performance.now();
      if (now - lastNudge > 800) snapshot();
      lastNudge = now;
      st.x = U.clamp(st.x + d[0], -0.08, 1.08);
      st.y = U.clamp(st.y + d[1], minY(), 1.04);
      const el = layer && layer.querySelector(`.sk[data-id="${CSS.escape(st.id)}"]`);
      if (el) place(el, st);
      dirty = true;
      saveSoon();
      return true;
    }
    return false;
  };
  function onPaste(e) {
    if (!E.on || page == null || document.querySelector('.mbg')) return;
    const files = Array.from((e.clipboardData && e.clipboardData.files) || []);
    if (files.length) { e.preventDefault(); addFiles(files); }
  }
  function onDrop(e) {
    if (!E.on) return;
    const files = Array.from((e.dataTransfer && e.dataTransfer.files) || []);
    if (!files.length || page == null) return;
    const R = layer.getBoundingClientRect();
    addFiles(files, { at: { x: U.clamp((e.clientX - R.left) / R.width, 0.05, 0.95), y: U.clamp((e.clientY - R.top) / R.height, page === 0 ? 0.56 : 0.04, 0.96) } });
  }

  /* ---------------- enter / exit ---------------- */
  E.enter = async function () {
    if (E.on) return;
    if (FB.Autoplay && FB.Autoplay.isRunning && FB.Autoplay.isRunning()) FB.Autoplay.stop(false);
    if (FB.Store.mode === 'server' && !(await FB.Store.authed()) && !(await askPassword())) return;
    if (FB.Store.mode === 'server' && FB.normalize) {
      try {
        const fresh = await FB.Store.loadBook();
        if (fresh && fresh.pages) FB.Book.replaceData(FB.normalize(fresh));
      } catch (e) { /* keep current */ }
    }
    book = FB.Book.data();
    E.on = true;
    document.body.classList.add('editing');
    document.documentElement.style.setProperty('--tx', '0deg');
    document.documentElement.style.setProperty('--ty', '0deg');
    document.getElementById('nav').classList.add('away');
    document.getElementById('corner').hidden = true;
    buildTool();
    if (FB.Ambient) FB.Ambient.pause(true);
    FB.Book.resize();
    setSave('ok');
    if (FB.Book.state() === 0) {
      FB.Book.flipTo(1);
    } else if (!FB.Book.busy()) {
      mount(FB.Book.state());
    }
    updateTool();
    if (!U.ls.get('fb-edit-hint', false)) {
      U.ls.set('fb-edit-hint', true);
      setTimeout(() => U.toast(matchMedia('(pointer: fine)').matches ? '点格子里的 + 放照片，也可以把照片直接拖到本子上' : '点日历格子里的 + 或底部「＋ 加照片」即可贴图', 4800), 650);
    }
  };
  E.exit = function () {
    if (!E.on) return;
    saveSoon.flush();
    closeMenu();
    unmount();
    E.on = false;
    document.body.classList.remove('editing');
    if (tool) tool.remove();
    if (status) status.remove();
    if (fileInput) fileInput.remove();
    tool = status = fileInput = null;
    document.getElementById('nav').classList.remove('away');
    document.getElementById('corner').hidden = false;
    if (FB.Ambient) { FB.Ambient.pause(false); if (FB.Ambient.refreshPhotos) FB.Ambient.refreshPhotos(); }
    FB.Book.resize();
    FB.Book.refreshStats();
  };
  E.init = function () {
    window.addEventListener('paste', onPaste);
    document.addEventListener('dragover', (e) => e.preventDefault());
    document.addEventListener('drop', (e) => { e.preventDefault(); onDrop(e); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && pending) saveSoon.flush(); });
    document.addEventListener('pointerdown', (e) => { if (menu && !e.target.closest('.menu')) closeMenu(); }, true);
    window.addEventListener('beforeunload', (e) => {
      if (!pending && !saving) return;
      try { saveSoon.flush(); } catch (_) { /* ignore */ }
      e.preventDefault();
      e.returnValue = '';
    });
  };
})();
