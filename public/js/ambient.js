/* The desk's atmosphere: drifting things that change with the month (snow, petals, fireflies, leaves...)
   and a couple of hand-drawn things lying next to the notebook. */
(function () {
  'use strict';
  const FB = window.FB, U = FB.U;
  const A = (FB.Ambient = {});
  const KIND = ['dust', 'snow', 'spark', 'petal', 'drop', 'petal', 'firefly', 'bubble', 'sparkle', 'leaf', 'osmanthus', 'leaf', 'snow', 'dust', 'dust'];
  let cv, ctx, W = 0, H = 0, dpr = 1, parts = [], bursts = [], drops = [], kind = 'dust', raf = 0, last = 0, running = false;
  const sprites = {};
  const photoCards = new Map();
  let photoPool = [];
  let bagIdx = 0;

  function makeMiniPolaroid(img) {
    const cw = 84, ch = 98, pad = 6, imgW = cw - pad * 2, imgH = imgW, m = 10;
    const c = document.createElement('canvas');
    c.width = cw + m * 2; c.height = ch + m * 2;
    const g = c.getContext('2d');
    // pre-bake soft shadow ONCE into the sprite so per-frame drawing has zero shadowBlur cost
    g.save();
    g.shadowColor = 'rgba(18, 10, 4, 0.34)';
    g.shadowBlur = 9;
    g.shadowOffsetY = 4;
    g.fillStyle = '#fdfaf2';
    g.beginPath();
    if (g.roundRect) g.roundRect(m + 1, m + 1, cw - 2, ch - 2, 5);
    else g.rect(m + 1, m + 1, cw - 2, ch - 2);
    g.fill();
    g.restore();
    g.strokeStyle = 'rgba(130, 102, 74, 0.28)';
    g.lineWidth = 1.5;
    g.beginPath();
    if (g.roundRect) g.roundRect(m + 1, m + 1, cw - 2, ch - 2, 5);
    else g.rect(m + 1, m + 1, cw - 2, ch - 2);
    g.stroke();
    // center-crop photo inside square frame
    const sw = img.naturalWidth || 1, sh = img.naturalHeight || 1;
    const side = Math.min(sw, sh);
    const sx = (sw - side) / 2, sy = (sh - side) / 2;
    g.drawImage(img, sx, sy, side, side, m + pad, m + pad, imgW, imgH);
    const gr = g.createLinearGradient(m + pad, m + pad, m + pad + imgW, m + pad + imgH);
    gr.addColorStop(0, 'rgba(255,255,255,0.22)');
    gr.addColorStop(0.45, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(m + pad, m + pad, imgW, imgH);
    g.fillStyle = 'rgba(185, 147, 87, 0.45)';
    g.beginPath();
    g.arc(m + cw / 2, m + ch - 8, 2, 0, Math.PI * 2);
    g.fill();
    return c;
  }

  function loadPhotoPool() {
    const data = FB.Book && FB.Book.data && FB.Book.data();
    if (!data || !data.pages) return;
    const srcs = [];
    const seen = new Set();
    Object.values(data.pages).forEach((pg) => {
      if (!pg || !Array.isArray(pg.stickers)) return;
      pg.stickers.forEach((s) => {
        if (!s || !s.src || s.style === 'cutout' || seen.has(s.src)) return;
        seen.add(s.src);
        srcs.push(s.src);
      });
    });
    // shuffle pool
    for (let i = srcs.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      const t = srcs[i]; srcs[i] = srcs[j]; srcs[j] = t;
    }
    photoPool = srcs;
    bagIdx = 0;
    // warm up offscreen mini Polaroid canvases lazily
    srcs.slice(0, 28).forEach((src) => {
      if (photoCards.has(src)) return;
      photoCards.set(src, null);
      FB.Store.resolve(src).then((url) => {
        if (!url) return;
        const im = new Image();
        im.onload = () => { if (im.naturalWidth) photoCards.set(src, makeMiniPolaroid(im)); };
        im.src = url;
      }).catch(() => {});
    });
  }
  A.refreshPhotos = loadPhotoPool;

  function nextPhotoCard() {
    if (!photoPool.length) loadPhotoPool();
    const ready = photoPool.filter((s) => photoCards.get(s));
    if (!ready.length) return null;
    const src = ready[bagIdx % ready.length];
    bagIdx = (bagIdx + 1) % ready.length;
    return photoCards.get(src);
  }

  function spawnPhotoDrop(x, y, vxHint) {
    if (FB.reduced || !ctx) return;
    const card = nextPhotoCard();
    if (!card) return;
    if (!running) start();
    if (drops.length >= 18) drops.shift();
    const baseScale = Math.min(1, Math.max(0.62, W / 540));
    drops.push({
      card,
      x: x + (Math.random() - 0.5) * 14,
      y: y + (Math.random() - 0.5) * 10,
      vx: (vxHint || 0) * 0.16 + (Math.random() - 0.5) * 58,
      vy: -38 - Math.random() * 44,
      g: 235 + Math.random() * 85,
      rot: (Math.random() - 0.5) * 0.48,
      vr: (Math.random() - 0.5) * 1.9,
      ph: Math.random() * Math.PI * 2,
      sway: 18 + Math.random() * 22,
      flipSpd: 1.6 + Math.random() * 1.8,
      scale: (0.58 + Math.random() * 0.24) * baseScale,
      t: 0,
      dur: 1.65 + Math.random() * 0.65
    });
  }

  function sprite(k, variant) {
    const key = k + variant;
    if (sprites[key]) return sprites[key];
    const S = 64, c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d');
    const mid = S / 2;
    const glow = (col, r) => { const gr = g.createRadialGradient(mid, mid, 0, mid, mid, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, S, S); };
    if (k === 'dust') glow(['rgba(255,214,150,0.9)', 'rgba(255,236,200,0.9)', 'rgba(255,190,120,0.8)'][variant], 22);
    else if (k === 'snow') { glow('rgba(255,255,255,0.95)', 16); }
    else if (k === 'spark') glow(['rgba(255,120,80,0.95)', 'rgba(255,205,110,0.95)', 'rgba(255,160,90,0.9)'][variant], 16);
    else if (k === 'firefly') glow(['rgba(240,255,150,0.95)', 'rgba(255,230,140,0.95)', 'rgba(210,255,170,0.9)'][variant], 20);
    else if (k === 'bubble') { g.strokeStyle = 'rgba(220,240,255,0.85)'; g.lineWidth = 2.5; g.beginPath(); g.arc(mid, mid, 18, 0, Math.PI * 2); g.stroke(); g.fillStyle = 'rgba(255,255,255,0.8)'; g.beginPath(); g.arc(mid - 7, mid - 7, 4, 0, Math.PI * 2); g.fill(); }
    else if (k === 'sparkle') { glow('rgba(255,220,130,0.5)', 22); g.fillStyle = 'rgba(255,236,170,1)'; g.beginPath(); g.moveTo(mid, mid - 20); g.quadraticCurveTo(mid + 3, mid - 3, mid + 20, mid); g.quadraticCurveTo(mid + 3, mid + 3, mid, mid + 20); g.quadraticCurveTo(mid - 3, mid + 3, mid - 20, mid); g.quadraticCurveTo(mid - 3, mid - 3, mid, mid - 20); g.fill(); }
    else if (k === 'drop') { g.strokeStyle = 'rgba(200,225,255,0.7)'; g.lineWidth = 2; g.lineCap = 'round'; g.beginPath(); g.moveTo(mid + 4, 8); g.lineTo(mid - 4, S - 8); g.stroke(); }
    else if (k === 'petal') {
      g.fillStyle = ['#f6c3d0', '#f9d6de', '#f3b2c4'][variant];
      g.beginPath(); g.ellipse(mid, mid, 16, 9, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.45)'; g.beginPath(); g.ellipse(mid - 4, mid - 2, 7, 3, 0, 0, Math.PI * 2); g.fill();
    } else if (k === 'leaf') {
      g.fillStyle = ['#d9843f', '#e6ac45', '#c4583f'][variant];
      g.beginPath(); g.moveTo(mid - 20, mid); g.quadraticCurveTo(mid, mid - 15, mid + 20, mid); g.quadraticCurveTo(mid, mid + 15, mid - 20, mid); g.fill();
      g.strokeStyle = 'rgba(90,50,20,0.55)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(mid - 18, mid); g.lineTo(mid + 18, mid); g.stroke();
    } else if (k === 'osmanthus') {
      g.fillStyle = ['#f4b942', '#f7cd63', '#ec9f2e'][variant];
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; g.beginPath(); g.arc(mid + Math.cos(a) * 6, mid + Math.sin(a) * 6, 6, 0, Math.PI * 2); g.fill(); }
    } else if (k === 'heart') {
      g.fillStyle = ['#e67a84', '#f2a2a8', '#e5b869'][variant];
      g.beginPath();
      g.moveTo(mid, mid + 14);
      g.bezierCurveTo(mid - 22, mid - 2, mid - 16, mid - 20, mid, mid - 7);
      g.bezierCurveTo(mid + 16, mid - 20, mid + 22, mid - 2, mid, mid + 14);
      g.fill();
    }
    return (sprites[key] = c);
  }

  function spawn(p, fresh) {
    const k = kind;
    p.k = k;
    p.v = (Math.random() * 3) | 0;
    p.ph = Math.random() * Math.PI * 2;
    p.rot = Math.random() * Math.PI * 2;
    p.vr = (Math.random() - 0.5) * 1.6;
    const s = Math.min(W, H) / 400;
    const rising = k === 'spark' || k === 'bubble' || k === 'dust' || k === 'firefly' || k === 'sparkle';
    p.x = Math.random() * W;
    p.y = fresh ? Math.random() * H : (rising ? H + 30 : -30);
    if (k === 'firefly' || k === 'sparkle' || k === 'dust') { p.y = fresh || Math.random() < 0.5 ? Math.random() * H : H + 30; }
    p.size = ({ dust: 18, snow: 12, spark: 10, petal: 20, drop: 22, firefly: 16, bubble: 16, sparkle: 18, leaf: 24, osmanthus: 11 }[k] || 14) * (0.55 + Math.random() * 0.7) * Math.max(0.8, s);
    const sp = 0.6 + Math.random() * 0.8;
    p.vx = (Math.random() - 0.5) * 14;
    p.vy = ({ dust: -6, snow: 26, spark: -30, petal: 30, drop: 180, firefly: -4, bubble: -24, sparkle: -3, leaf: 34, osmanthus: 22 }[k] || 10) * sp * Math.max(0.8, s);
    p.a = 0;
    p.life = 0;
  }

  function resize() {
    const mobile = window.innerWidth < 600;
    dpr = Math.min(mobile ? 1.5 : 2, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const target = Math.round(Math.min(mobile ? 20 : 42, Math.max(12, (W * H) / 24000)));
    while (parts.length < target) { const p = {}; spawn(p, true); parts.push(p); }
    parts.length = target;
    placeProps();
  }

  function frame(t) {
    const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
    last = t;
    // yield mobile GPU while a page leaf is actively mid-flip
    if (W < 600 && FB.Book && FB.Book.flipping && FB.Book.flipping() && !drops.length && !bursts.length) {
      raf = running ? requestAnimationFrame(frame) : 0;
      return;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    for (const p of parts) {
      p.life += dt;
      p.ph += dt;
      const k = p.k;
      let alpha = 1;
      if (k === 'firefly' || k === 'sparkle') alpha = 0.35 + 0.65 * Math.abs(Math.sin(p.ph * (k === 'firefly' ? 1.3 : 2.1)));
      if (k === 'dust') alpha = 0.25 + 0.35 * Math.abs(Math.sin(p.ph * 0.7));
      p.x += (p.vx + Math.sin(p.ph * 0.9) * (k === 'petal' || k === 'leaf' ? 26 : k === 'snow' ? 12 : 6)) * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
      p.a = Math.min(1, p.a + dt * 0.8);
      const off = p.y > H + 40 || p.y < -40 || p.x < -60 || p.x > W + 60;
      if (off || (p.k !== kind && p.life > 3 && Math.random() < dt * 0.6)) { spawn(p, false); continue; }
      const img = sprite(k, p.v);
      const sz = p.size;
      ctx.globalAlpha = alpha * p.a * (k === 'drop' ? 0.6 : 0.85);
      if (k === 'petal' || k === 'leaf' || k === 'osmanthus') {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.scale(1, 0.55 + 0.45 * Math.abs(Math.sin(p.ph * 1.7)));
        ctx.drawImage(img, -sz / 2, -sz / 2, sz, sz); ctx.restore();
      } else {
        ctx.drawImage(img, p.x - sz / 2, p.y - sz / 2, sz, sz);
      }
    }
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.t += dt;
      if (b.t >= b.dur) { bursts.splice(i, 1); continue; }
      const u = b.t / b.dur;
      b.x += (b.vx + Math.sin(b.t * 5 + b.ph) * b.sway) * dt;
      b.y += b.vy * dt;
      b.vy += b.g * dt;
      b.vx *= 0.98;
      const alpha = u < 0.15 ? u / 0.15 : 1 - (u - 0.15) / 0.85;
      const sc = b.k === 'heart' ? (0.7 + 0.55 * Math.sin(Math.min(1, u * 2.2) * Math.PI * 0.5)) : (1 - u * 0.35);
      const sz = b.size * sc;
      const img = sprite(b.k, b.v);
      ctx.globalAlpha = Math.max(0, alpha * 0.95);
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.rot + Math.sin(b.t * 4 + b.ph) * 0.2);
      ctx.drawImage(img, -sz / 2, -sz / 2, sz, sz);
      ctx.restore();
    }
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      d.t += dt;
      if (d.t >= d.dur || d.y > H + 90) { drops.splice(i, 1); continue; }
      const u = d.t / d.dur;
      d.vy += d.g * dt;
      d.vx *= Math.pow(0.42, dt);
      d.x += (d.vx + Math.sin(d.t * 3.8 + d.ph) * d.sway) * dt;
      d.y += d.vy * dt;
      d.rot += d.vr * dt;
      const enter = u < 0.12 ? (0.45 + 0.55 * (u / 0.12)) : 1;
      const alpha = u < 0.12 ? (u / 0.12) : u > 0.72 ? (1 - (u - 0.72) / 0.28) : 1;
      const w = d.card.width * d.scale * enter;
      const h = d.card.height * d.scale * enter;
      const tiltX = 0.78 + 0.22 * Math.cos(d.t * d.flipSpd + d.ph);
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha * 0.94);
      ctx.translate(d.x, d.y);
      ctx.rotate(d.rot);
      ctx.scale(tiltX, 1);
      ctx.drawImage(d.card, -w / 2, -h / 2, w, h);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    raf = running ? requestAnimationFrame(frame) : 0;
  }

  function start() { if (running || FB.reduced) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); }
  function stop() { running = false; if (raf) cancelAnimationFrame(raf); raf = 0; if (ctx) ctx.clearRect(0, 0, cv.width, cv.height); }
  A.setPage = function (p) {
    kind = KIND[p] || 'dust';
    const M = p >= 1 && p <= 12 && FB.Art && FB.Art.MONTHS[p - 1];
    const glow = (M && M.glow) || 'rgba(255, 206, 140, 0.38)';
    document.documentElement.style.setProperty('--season-glow', glow);
  };
  A.burst = function (x, y, mode) {
    if (FB.reduced || !ctx) return;
    if (!running) start();
    const isHeart = mode === 'heart';
    const n = isHeart ? 14 : 11;
    for (let i = 0; i < n; i++) {
      const ang = isHeart ? (-Math.PI / 2 + (Math.random() - 0.5) * 1.35) : (Math.random() * Math.PI * 2);
      const spd = isHeart ? (70 + Math.random() * 120) : (40 + Math.random() * 95);
      bursts.push({
        k: isHeart ? 'heart' : 'sparkle',
        v: (Math.random() * 3) | 0,
        x: x + (Math.random() - 0.5) * 18,
        y: y + (Math.random() - 0.5) * 18,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - (isHeart ? 30 : 12),
        g: isHeart ? -26 : 36,
        sway: isHeart ? (14 + Math.random() * 16) : 4,
        rot: (Math.random() - 0.5) * 0.4,
        ph: Math.random() * Math.PI * 2,
        size: isHeart ? (18 + Math.random() * 14) : (12 + Math.random() * 12),
        t: 0,
        dur: isHeart ? (1.05 + Math.random() * 0.55) : (0.65 + Math.random() * 0.45)
      });
    }
  };
  A.pause = function (on) { cv.style.display = on ? 'none' : ''; if (on) stop(); else start(); };

  /* ---- things on the desk (only where there is room beside the book) ---- */
  let props = null;
  function drawProps() {
    props = document.getElementById('props');
    if (!props || !window.rough) return;
    const NS = 'http://www.w3.org/2000/svg';
    const make = (w, h) => { const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', `0 0 ${w} ${h}`); s.setAttribute('width', w); s.setAttribute('height', h); return s; };
    // a mug of cocoa with steam
    const mug = make(170, 210);
    mug.id = 'prop-mug';
    const rc = window.rough.svg(mug);
    const o = (x) => Object.assign({ stroke: '#3f352c', strokeWidth: 2.6, roughness: 1.1, seed: 7 }, x);
    mug.appendChild(rc.ellipse(80, 196, 150, 26, o({ fill: 'rgba(40,20,8,0.35)', fillStyle: 'solid', stroke: 'none' })));
    mug.appendChild(rc.path('M24 92 L36 186 Q80 200 124 186 L136 92 Z', o({ fill: '#e88f7c', fillStyle: 'solid' })));
    mug.appendChild(rc.ellipse(80, 92, 112, 26, o({ fill: '#fbf2e4', fillStyle: 'solid' })));
    mug.appendChild(rc.ellipse(80, 94, 92, 16, o({ fill: '#7a4a2c', fillStyle: 'solid', strokeWidth: 1.5 })));
    mug.appendChild(rc.path('M134 112 Q170 112 162 142 Q156 166 128 160', o({ strokeWidth: 5, stroke: '#e88f7c' })));
    mug.appendChild(rc.path('M60 130 C50 116 66 106 80 122 C94 106 110 116 100 130 L80 150 Z', o({ fill: '#fbf2e4', fillStyle: 'solid', strokeWidth: 1.8 })));
    ['M62 78 C52 58 74 46 62 22', 'M84 76 C74 52 96 42 84 14', 'M104 78 C96 60 114 50 104 30'].forEach((d, i) => {
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('d', d); p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'rgba(255,240,220,0.7)'); p.setAttribute('stroke-width', '4'); p.setAttribute('stroke-linecap', 'round');
      p.setAttribute('class', 'steam'); p.style.animationDelay = (-i * 0.9) + 's';
      mug.appendChild(p);
    });
    // a pencil and a little sprig of dried flowers
    const sp = make(230, 250);
    sp.id = 'prop-sprig';
    const r2 = window.rough.svg(sp);
    const o2 = (x) => Object.assign({ stroke: '#3f352c', strokeWidth: 2.4, roughness: 1.2, seed: 11 }, x);
    const pg = document.createElementNS(NS, 'g'); pg.setAttribute('transform', 'translate(20 200) rotate(-24)'); sp.appendChild(pg);
    pg.appendChild(r2.rectangle(0, -10, 150, 20, o2({ fill: '#f2c75c', fillStyle: 'solid' })));
    pg.appendChild(r2.rectangle(150, -10, 22, 20, o2({ fill: '#e8a3b5', fillStyle: 'solid' })));
    pg.appendChild(r2.polygon([[0, -10], [-30, 0], [0, 10]], o2({ fill: '#f0d9b5', fillStyle: 'solid' })));
    pg.appendChild(r2.polygon([[-20, -4], [-30, 0], [-20, 4]], o2({ fill: '#3f352c', fillStyle: 'solid', strokeWidth: 1 })));
    const fg = document.createElementNS(NS, 'g'); fg.setAttribute('class', 'sprig'); sp.appendChild(fg);
    fg.appendChild(r2.curve([[120, 180], [130, 120], [150, 60], [176, 20]], o2({ stroke: '#8a6a45', strokeWidth: 3 })));
    fg.appendChild(r2.curve([[136, 110], [110, 80], [96, 50]], o2({ stroke: '#8a6a45', strokeWidth: 2.4 })));
    [[176, 20, '#e9a6b8'], [96, 50, '#f2c75c'], [158, 64, '#e9a6b8'], [120, 86, '#fbf2e4'], [142, 120, '#f2c75c']].forEach(([x, y, c]) => {
      for (let k = 0; k < 5; k++) { const a = k * 1.2566; fg.appendChild(r2.circle(x + Math.cos(a) * 8, y + Math.sin(a) * 8, 12, o2({ fill: c, fillStyle: 'solid', strokeWidth: 1.4 }))); }
    });
    props.append(mug, sp);
  }
  function placeProps() {
    if (!props || !FB.Book || !FB.Book.dims) return;
    const { PW, PH } = FB.Book.dims();
    const cx = W / 2;
    const cy = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--cy')) || H / 2;
    const room = (W - PW) / 2;
    const mug = document.getElementById('prop-mug'), sp = document.getElementById('prop-sprig');
    const show = room > 230 && !document.body.classList.contains('editing');
    [mug, sp].forEach((e) => { if (e) e.style.display = show ? '' : 'none'; });
    if (!show) return;
    mug.style.left = (cx - PW / 2 - Math.min(room - 30, 230)) + 'px';
    mug.style.top = (cy + PH * 0.35) + 'px';
    sp.style.left = (cx + PW / 2 + Math.min(room - 250, 70)) + 'px';
    sp.style.top = (cy - PH * 0.85) + 'px';
  }
  A.place = placeProps;

  function setupTrail() {
    let activeId = null, lx = 0, ly = 0, hasLast = false, lastT = 0;
    const allowed = (target) => {
      if (FB.reduced) return false;
      if (FB.Editor && FB.Editor.on) return false;
      if (FB.Lightbox && FB.Lightbox.isOpen()) return false;
      if (FB.Intro && FB.Intro.running) return false;
      if (document.querySelector('.mbg')) return false;
      if (target && target.closest && target.closest('button, input, textarea, #nav, #picker, #corner, #top-left')) return false;
      return true;
    };
    window.addEventListener('pointerdown', (e) => {
      if (!allowed(e.target)) { activeId = null; return; }
      activeId = e.pointerId;
      lx = e.clientX; ly = e.clientY; hasLast = true;
    }, { passive: true });
    window.addEventListener('pointermove', (e) => {
      const isTouch = e.pointerType !== 'mouse';
      if (isTouch && e.pointerId !== activeId) return;
      if (!allowed(e.target)) return;
      if (!hasLast) { lx = e.clientX; ly = e.clientY; hasLast = true; return; }
      const now = performance.now();
      const dx = e.clientX - lx, dy = e.clientY - ly;
      const dist = Math.hypot(dx, dy);
      const step = isTouch ? 42 : 76;
      if (dist >= step && now - lastT >= 85) {
        spawnPhotoDrop(e.clientX, e.clientY, dx / Math.max(0.016, (now - lastT) / 1000) * 0.22);
        lx = e.clientX; ly = e.clientY; lastT = now;
      }
    }, { passive: true });
    const end = (e) => { if (e.pointerId === activeId) activeId = null; };
    window.addEventListener('pointerup', end, { passive: true });
    window.addEventListener('pointercancel', end, { passive: true });
  }

  A.init = function () {
    cv = document.getElementById('ambient');
    if (!cv) return;
    ctx = cv.getContext('2d');
    drawProps();
    resize();
    loadPhotoPool();
    setupTrail();
    let rt = 0;
    window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(resize, 120); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else if (!(FB.Editor && FB.Editor.on)) start(); });
    start();
  };
})();
