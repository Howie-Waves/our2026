/* Keepsake editorial artwork: linen & gold-foil cover, soft watercolor monthly vignettes,
   airy Hobonichi-inspired calendar grid, and warm stationery ending pages. */
(function () {
  'use strict';
  const FB = window.FB, U = FB.U, CFG = FB.CFG;
  const NS = 'http://www.w3.org/2000/svg';
  const W = 1200, H = 900;
  const INK = '#43362c', SOFT = '#8c7866', GOLD = '#b99357', GOLD_LT = '#dcc18d';
  const CN = "'LXGW WenKai', 'Kaiti SC', 'STKaiti', 'KaiTi', serif";
  const HAND = "'Playpen Sans', 'LXGW WenKai', cursive";

  const MONTHS = [
    { en: 'Jan.', full: 'January', cn: '一月', poet: '凛冬散尽，星河长明', season: 'WINTER', color: '#6e8ca8', tint: '#e6edf4', glow: 'rgba(138, 176, 212, 0.24)', motif: 'snowman' },
    { en: 'Feb.', full: 'February', cn: '二月', poet: '灯火可亲，岁岁平安', season: 'WINTER', color: '#c8655c', tint: '#f8e5e1', glow: 'rgba(232, 128, 104, 0.28)', motif: 'lantern' },
    { en: 'Mar.', full: 'March', cn: '三月', poet: '春风有信，花开有期', season: 'SPRING', color: '#d0859a', tint: '#faeaef', glow: 'rgba(236, 162, 186, 0.26)', motif: 'blossom' },
    { en: 'Apr.', full: 'April', cn: '四月', poet: '微雨过，小荷初晴', season: 'SPRING', color: '#629790', tint: '#e4f0ee', glow: 'rgba(128, 194, 184, 0.24)', motif: 'umbrella' },
    { en: 'May.', full: 'May', cn: '五月', poet: '人间五月，温柔满怀', season: 'SPRING', color: '#cc7c8f', tint: '#f9e7ec', glow: 'rgba(230, 148, 172, 0.26)', motif: 'bouquet' },
    { en: 'Jun.', full: 'June', cn: '六月', poet: '盛夏将至，万物可爱', season: 'SUMMER', color: '#729c68', tint: '#e8f2e4', glow: 'rgba(154, 204, 138, 0.24)', motif: 'melon' },
    { en: 'Jul.', full: 'July', cn: '七月', poet: '晚风吹过，热烈的夏', season: 'SUMMER', color: '#558ab3', tint: '#e2edf6', glow: 'rgba(118, 176, 222, 0.26)', motif: 'boat' },
    { en: 'Aug.', full: 'August', cn: '八月', poet: '蝉鸣橘汽，长日留念', season: 'SUMMER', color: '#c9953e', tint: '#faf0d8', glow: 'rgba(238, 192, 102, 0.28)', motif: 'icecream' },
    { en: 'Sep.', full: 'September', cn: '九月', poet: '秋风起时，刚好想你', season: 'AUTUMN', color: '#c27b4b', tint: '#f7e8dc', glow: 'rgba(224, 150, 98, 0.28)', motif: 'leaves' },
    { en: 'Oct.', full: 'October', cn: '十月', poet: '月色温柔，人间圆满', season: 'AUTUMN', color: '#b88b3a', tint: '#f6edd6', glow: 'rgba(230, 184, 94, 0.28)', motif: 'moon' },
    { en: 'Nov.', full: 'November', cn: '十一月', poet: '落叶知秋，暖茶相伴', season: 'AUTUMN', color: '#b86c48', tint: '#f5e3d8', glow: 'rgba(216, 132, 92, 0.26)', motif: 'persimmon' },
    { en: 'Dec.', full: 'December', cn: '十二月', poet: '岁末将至，敬颂冬绥', season: 'WINTER', color: '#528067', tint: '#e3efe8', glow: 'rgba(142, 196, 162, 0.24)', motif: 'tree' }
  ];

  const FIXED = { '01-01': '元旦', '02-14': '情人节', '03-08': '妇女节', '04-01': '愚人节', '05-01': '劳动节', '05-04': '青年节', '06-01': '儿童节', '09-10': '教师节', '10-01': '国庆', '12-24': '平安夜', '12-25': '圣诞', '12-31': '跨年' };
  const Y2026 = {
    '01-05': '小寒', '01-20': '大寒', '01-26': '腊八', '02-04': '立春', '02-16': '除夕', '02-17': '春节', '02-18': '雨水',
    '03-03': '元宵', '03-05': '惊蛰', '03-20': '春分', '04-05': '清明', '04-20': '谷雨', '05-05': '立夏', '05-10': '母亲节',
    '05-21': '小满', '06-05': '芒种', '06-19': '端午', '06-21': '夏至|父亲节', '07-07': '小暑', '07-23': '大暑', '08-07': '立秋',
    '08-19': '七夕', '08-23': '处暑', '09-07': '白露', '09-23': '秋分', '09-25': '中秋', '10-08': '寒露', '10-18': '重阳',
    '10-23': '霜降', '10-31': '万圣夜', '11-07': '立冬', '11-22': '小雪', '12-07': '大雪', '12-22': '冬至'
  };
  function labelsFor(y, m, d) {
    const k = U.pad(m) + '-' + U.pad(d);
    const out = [];
    if (y === 2026 && Y2026[k]) out.push(...Y2026[k].split('|'));
    if (FIXED[k]) out.push(FIXED[k]);
    return out.slice(0, 2);
  }

  /* ---- calendar grid geometry (kept exact for existing photo placement) ---- */
  const GRID = { x0: 54, x1: 1146, y0: 118, y1: 866 };
  function defaultGrid(year, m) {
    const first = U.firstWeekdayMon(year, m), days = U.daysInMonth(year, m);
    return {
      x0: GRID.x0 / W, x1: GRID.x1 / W, y0: 0.5 + GRID.y0 / (2 * H), y1: 0.5 + GRID.y1 / (2 * H),
      rows: Math.ceil((first + days) / 7), first, days, year, month: m
    };
  }
  function gridFor(p, book) {
    if (p < 1 || p > 12) return null;
    const pd = book.pages['m' + p] || {};
    const year = book.year || CFG.year;
    if (pd.image || pd.bottom) {
      if (!pd.grid) return null;
      const first = pd.grid.sunday ? new Date(year, p - 1, 1).getDay() : U.firstWeekdayMon(year, p), days = U.daysInMonth(year, p);
      return { x0: pd.grid.x0, x1: pd.grid.x1, y0: pd.grid.y0, y1: pd.grid.y1, rows: pd.grid.rows || Math.ceil((first + days) / 7), first, days, year, month: p };
    }
    return defaultGrid(year, p);
  }
  function cells(g) {
    const out = [];
    const cw = (g.x1 - g.x0) / 7, ch = (g.y1 - g.y0) / g.rows;
    for (let d = 1; d <= g.days; d++) {
      const i = g.first + d - 1, r = Math.floor(i / 7), c = i % 7;
      if (r >= g.rows) break;
      out.push({ day: d, date: U.iso(g.year, g.month, d), col: c, row: r, x: g.x0 + c * cw, y: g.y0 + r * ch, w: cw, h: ch, cx: g.x0 + (c + 0.5) * cw, cy: g.y0 + (r + 0.5) * ch });
    }
    return out;
  }
  function cellAt(g, x, y) {
    if (!g) return null;
    return cells(g).find((c) => x >= c.x && x < c.x + c.w && y >= c.y && y < c.y + c.h) || null;
  }

  /* ---- SVG helpers ---- */
  function mk(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function newSvg() {
    return mk('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': 'true' });
  }
  function text(parent, x, y, str, a) {
    const t = mk('text', Object.assign({ x, y, fill: INK, 'font-family': CN, 'font-size': 40 }, a || {}), parent);
    t.textContent = str;
    return t;
  }
  function group(parent, tf) { return mk('g', tf ? { transform: tf } : {}, parent); }
  function ag(parent, cls, ox, oy, phase) {
    const g = mk('g', { class: 'an ' + cls }, parent);
    g.style.transformOrigin = `${ox.toFixed(0)}px ${oy.toFixed(0)}px`;
    if (phase) g.style.animationDelay = (-phase).toFixed(2) + 's';
    return g;
  }
  function mix(a, b, t) {
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    const c = [16, 8, 0].map((s) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t));
    return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
  }
  function addRadGrad(defs, id, stops, cx, cy, r) {
    const g = mk('radialGradient', { id, cx: cx || '50%', cy: cy || '50%', r: r || '50%' }, defs);
    stops.forEach(([off, col, op]) => mk('stop', { offset: off, 'stop-color': col, 'stop-opacity': op == null ? 1 : op }, g));
    return `url(#${id})`;
  }
  function addLinGrad(defs, id, stops, x1, y1, x2, y2) {
    const g = mk('linearGradient', { id, x1: x1 || '0%', y1: y1 || '0%', x2: x2 || '100%', y2: y2 || '100%' }, defs);
    stops.forEach(([off, col, op]) => mk('stop', { offset: off, 'stop-color': col, 'stop-opacity': op == null ? 1 : op }, g));
    return `url(#${id})`;
  }

  /* delicate reusable botanical & celestial motifs */
  function sparkle4(parent, x, y, r, fill, op) {
    const k = r * 0.2;
    return mk('path', {
      d: `M${x} ${y - r} Q${x + k} ${y - k} ${x + r} ${y} Q${x + k} ${y + k} ${x} ${y + r} Q${x - k} ${y + k} ${x - r} ${y} Q${x - k} ${y - k} ${x} ${y - r}Z`,
      fill, opacity: op == null ? 0.85 : op
    }, parent);
  }
  function petalFlower(parent, x, y, r, fill, center, op) {
    const g = group(parent, `translate(${x} ${y})`);
    for (let k = 0; k < 5; k++) {
      const a = k * 72;
      mk('ellipse', { cx: 0, cy: -r * 0.56, rx: r * 0.38, ry: r * 0.54, fill, opacity: op == null ? 0.88 : op, transform: `rotate(${a})` }, g);
    }
    mk('circle', { cx: 0, cy: 0, r: r * 0.24, fill: center || '#e8be66' }, g);
    return g;
  }
  function leafOval(parent, x, y, len, ang, fill, stroke, op) {
    const g = group(parent, `translate(${x} ${y}) rotate(${ang})`);
    mk('path', { d: `M0 0 Q${len * 0.45} ${-len * 0.34} ${len} 0 Q${len * 0.45} ${len * 0.34} 0 0Z`, fill, opacity: op == null ? 0.88 : op }, g);
    if (stroke !== false) mk('path', { d: `M4 0 Q${len * 0.48} ${-len * 0.04} ${len * 0.9} 0`, fill: 'none', stroke: stroke || 'rgba(70,54,40,0.3)', 'stroke-width': 1.5, 'stroke-linecap': 'round' }, g);
    return g;
  }
  function botanicalSprig(parent, x, y, ang, scale, leafCol, berryCol) {
    const g = group(parent, `translate(${x} ${y}) rotate(${ang}) scale(${scale})`);
    mk('path', { d: 'M0 0 Q45 -60 110 -150 Q150 -200 186 -256', fill: 'none', stroke: '#8c725a', 'stroke-width': 2.4, 'stroke-linecap': 'round' }, g);
    const leaves = [[36, -48, 54, -120], [58, -76, 56, -24], [86, -118, 58, -118], [108, -148, 52, -18], [136, -188, 50, -112], [156, -214, 44, -20], [182, -252, 42, -62]];
    leaves.forEach(([lx, ly, len, a]) => leafOval(g, lx, ly, len, a, leafCol, 'rgba(76,60,44,0.22)', 0.82));
    [[74, -92], [122, -166], [164, -226]].forEach(([bx, by]) => {
      mk('circle', { cx: bx, cy: by, r: 6.5, fill: berryCol || GOLD }, g);
      mk('circle', { cx: bx - 2, cy: by - 2, r: 2, fill: '#fff8ec', opacity: 0.7 }, g);
    });
    return g;
  }
  function softWash(svg, defs, id, cx, cy, rx, ry, col, op) {
    const fill = addRadGrad(defs, id, [['0%', col, op || 0.42], ['62%', col, (op || 0.42) * 0.45], ['100%', col, 0]]);
    return mk('ellipse', { cx, cy, rx, ry, fill }, svg);
  }
  function linenDefs(defs, idPrefix) {
    const pat = mk('pattern', { id: idPrefix + '-weave', patternUnits: 'userSpaceOnUse', width: 12, height: 12 }, defs);
    mk('path', { d: 'M0 3 H12 M0 9 H12', stroke: 'rgba(110,84,56,0.055)', 'stroke-width': 1 }, pat);
    mk('path', { d: 'M3 0 V12 M9 0 V12', stroke: 'rgba(255,250,242,0.16)', 'stroke-width': 1 }, pat);
    const goldG = addLinGrad(defs, idPrefix + '-gold', [['0%', '#c9a66b'], ['38%', '#ebd6a6'], ['68%', '#b58d4f'], ['100%', '#d7b97e']], '0%', '0%', '100%', '100%');
    return { weave: `url(#${idPrefix}-weave)`, gold: goldG };
  }

  /* ---- 12 soft painterly monthly vignettes (left ~56% of top half) ---- */
  const MOTIF = {
    snowman(svg, defs, M) {
      softWash(svg, defs, 'm1w1', 340, 440, 290, 270, M.color, 0.24);
      softWash(svg, defs, 'm1w2', 200, 260, 170, 140, '#e8be66', 0.14);
      // snow hill
      mk('path', { d: 'M40 780 Q220 710 420 752 T720 760 L720 840 L40 840 Z', fill: '#f3f6fa', opacity: 0.9 }, svg);
      mk('path', { d: 'M60 778 Q220 714 420 752 T690 756', fill: 'none', stroke: M.color, 'stroke-width': 1.8, opacity: 0.45, 'stroke-linecap': 'round' }, svg);
      // distant soft pines
      [[130, 745, 0.72], [555, 748, 0.85], [612, 756, 0.62]].forEach(([x, y, s]) => {
        const g = group(svg, `translate(${x} ${y}) scale(${s})`);
        mk('path', { d: 'M0 -170 L-46 -68 L-24 -68 L-58 0 L58 0 L24 -68 L46 -68 Z', fill: mix(M.color, '#7a9e8c', 0.45), opacity: 0.42 }, g);
      });
      // delicate winter snowman
      const body = ag(svg, 'a-bob-s', 340, 750, 0);
      mk('ellipse', { cx: 340, cy: 762, rx: 118, ry: 22, fill: 'rgba(90,112,136,0.16)' }, body);
      mk('circle', { cx: 340, cy: 626, r: 126, fill: '#fffdf9', stroke: '#9db1c4', 'stroke-width': 2 }, body);
      const head = ag(body, 'a-tilt', 340, 488, 0.4);
      mk('circle', { cx: 340, cy: 422, r: 86, fill: '#fffdf9', stroke: '#9db1c4', 'stroke-width': 2 }, head);
      // cozy knitted beanie
      mk('path', { d: 'M268 386 Q340 282 412 386 Z', fill: '#c86c64', opacity: 0.92 }, head);
      mk('rect', { x: 260, y: 374, width: 160, height: 28, rx: 14, fill: '#f4e6cf', stroke: '#bfa98a', 'stroke-width': 1.6 }, head);
      mk('circle', { cx: 340, cy: 312, r: 21, fill: '#fbf4e7', stroke: '#bfa98a', 'stroke-width': 1.5 }, ag(head, 'a-bob', 340, 312, 0.2));
      // face
      mk('circle', { cx: 314, cy: 422, r: 6.5, fill: INK }, head);
      mk('circle', { cx: 366, cy: 422, r: 6.5, fill: INK }, head);
      mk('ellipse', { cx: 294, cy: 438, rx: 12, ry: 7, fill: '#e8a8a8', opacity: 0.55 }, head);
      mk('ellipse', { cx: 386, cy: 438, rx: 12, ry: 7, fill: '#e8a8a8', opacity: 0.55 }, head);
      mk('path', { d: 'M340 434 L388 442 L340 450 Z', fill: '#e08e5a' }, head);
      // scarf
      mk('path', { d: 'M268 494 Q340 526 412 494 L416 524 Q340 554 264 524 Z', fill: M.color, opacity: 0.92 }, body);
      const tail = ag(body, 'a-sway', 386, 520, 0.5);
      mk('path', { d: 'M370 520 L382 606 L414 598 L402 516 Z', fill: M.color, opacity: 0.9 }, tail);
      mk('line', { x1: 386, y1: 604, x2: 388, y2: 620, stroke: M.color, 'stroke-width': 3 }, tail);
      mk('line', { x1: 398, y1: 601, x2: 400, y2: 617, stroke: M.color, 'stroke-width': 3 }, tail);
      // buttons & twig arms
      [584, 636, 688].forEach((y) => mk('circle', { cx: 340, cy: y, r: 6, fill: '#6c5a4b', opacity: 0.78 }, body));
      const armL = ag(body, 'a-wave-arm', 222, 594, 0);
      mk('path', { d: 'M222 594 L138 524 M168 548 L148 504', fill: 'none', stroke: '#8c6d52', 'stroke-width': 4.5, 'stroke-linecap': 'round' }, armL);
      mk('path', { d: 'M458 594 L536 528 M508 552 L532 508', fill: 'none', stroke: '#8c6d52', 'stroke-width': 4.5, 'stroke-linecap': 'round' }, body);
      // soft snowflakes
      [[112, 160, 14], [540, 175, 16], [625, 360, 12], [105, 390, 11], [492, 270, 10], [218, 225, 13], [430, 132, 15]].forEach(([x, y, r], i) => {
        const g = ag(svg, 'a-fall', x, y, i * 0.95);
        for (let k = 0; k < 3; k++) {
          const a = k * Math.PI / 3;
          mk('line', { x1: x - Math.cos(a) * r, y1: y - Math.sin(a) * r, x2: x + Math.cos(a) * r, y2: y + Math.sin(a) * r, stroke: M.color, 'stroke-width': 2.2, opacity: 0.7, 'stroke-linecap': 'round' }, g);
        }
      });
    },
    lantern(svg, defs, M) {
      softWash(svg, defs, 'm2w1', 260, 410, 260, 250, '#f3b76e', 0.34);
      softWash(svg, defs, 'm2w2', 500, 350, 200, 190, M.color, 0.22);
      mk('path', { d: 'M30 130 Q360 176 700 116', fill: 'none', stroke: '#8c6e54', 'stroke-width': 2.5, opacity: 0.7 }, svg);
      const drawLantern = (x, y, rx, ry, top, ph) => {
        const g = ag(svg, 'a-swing', x, top, ph);
        mk('line', { x1: x, y1: top, x2: x, y2: y - ry - 14, stroke: '#9b7748', 'stroke-width': 2.2 }, g);
        const halo = ag(g, 'a-glow', x, y, ph);
        mk('ellipse', { cx: x, cy: y, rx: rx * 1.4, ry: ry * 1.35, fill: addRadGrad(defs, 'm2gl' + x, [['0%', '#ffd784', 0.55], ['60%', '#f09a68', 0.16], ['100%', '#f09a68', 0]]) }, halo);
        const fill = addRadGrad(defs, 'm2f' + x, [['0%', '#f4a374', 0.96], ['48%', '#d46658', 0.95], ['100%', '#aa423b', 0.96]], '42%', '38%', '68%');
        mk('ellipse', { cx: x, cy: y, rx, ry, fill }, g);
        mk('ellipse', { cx: x, cy: y, rx: rx * 0.56, ry: ry * 0.98, fill: 'none', stroke: 'rgba(255,226,168,0.42)', 'stroke-width': 1.8 }, g);
        mk('line', { x1: x, y1: y - ry, x2: x, y2: y + ry, stroke: 'rgba(255,226,168,0.42)', 'stroke-width': 1.6 }, g);
        mk('rect', { x: x - rx * 0.36, y: y - ry - 14, width: rx * 0.72, height: 20, rx: 5, fill: '#d6ae60' }, g);
        mk('rect', { x: x - rx * 0.36, y: y + ry - 6, width: rx * 0.72, height: 20, rx: 5, fill: '#d6ae60' }, g);
        mk('circle', { cx: x, cy: y + ry + 26, r: 9, fill: '#d6ae60' }, g);
        const t = ag(g, 'a-sway', x, y + ry + 30, ph + 0.5);
        for (let i = -2; i <= 2; i++) mk('line', { x1: x + i * 4.5, y1: y + ry + 32, x2: x + i * 7.5, y2: y + ry + 108, stroke: '#c75a50', 'stroke-width': 2.2, opacity: 0.85, 'stroke-linecap': 'round' }, t);
      };
      drawLantern(240, 412, 114, 98, 152, 0);
      drawLantern(506, 354, 84, 74, 150, 1.3);
      // delicate plum blossoms
      mk('path', { d: 'M40 790 Q240 700 480 730 Q590 740 670 680', fill: 'none', stroke: '#7d624d', 'stroke-width': 3.5, 'stroke-linecap': 'round', opacity: 0.7 }, svg);
      [[156, 740, 26], [340, 718, 22], [536, 728, 28], [625, 695, 20]].forEach(([x, y, r], i) => petalFlower(ag(svg, 'a-bloom', x, y, i * 0.5), x, y, r, '#efaba6', '#f2cf78', 0.9));
      [[120, 270, 14], [388, 240, 12], [620, 460, 15], [375, 590, 11]].forEach(([x, y, r], i) => sparkle4(ag(svg, 'a-twinkle', x, y, i * 0.6), x, y, r, '#e2b55a', 0.85));
    },
    blossom(svg, defs, M) {
      softWash(svg, defs, 'm3w1', 370, 430, 310, 270, '#f3b7c8', 0.34);
      softWash(svg, defs, 'm3w2', 520, 290, 190, 170, '#fce0c4', 0.28);
      const tree = ag(svg, 'a-breeze', 45, 790, 0);
      mk('path', { d: 'M45 790 Q180 650 320 555 Q460 440 645 305', fill: 'none', stroke: '#7b604e', 'stroke-width': 9, 'stroke-linecap': 'round', opacity: 0.82 }, tree);
      mk('path', { d: 'M290 572 Q256 445 292 318', fill: 'none', stroke: '#7b604e', 'stroke-width': 5.5, 'stroke-linecap': 'round', opacity: 0.8 }, tree);
      mk('path', { d: 'M442 454 Q535 488 632 456', fill: 'none', stroke: '#7b604e', 'stroke-width': 5, 'stroke-linecap': 'round', opacity: 0.78 }, tree);
      mk('path', { d: 'M174 668 Q112 568 134 470', fill: 'none', stroke: '#7b604e', 'stroke-width': 4.5, 'stroke-linecap': 'round', opacity: 0.75 }, tree);
      [[640, 302, 54], [452, 434, 48], [292, 318, 52], [538, 472, 38], [136, 472, 42], [358, 522, 36], [220, 628, 38], [568, 358, 34]].forEach(([x, y, r], i) => {
        const fl = ag(tree, 'a-bloom', x, y, i * 0.45);
        petalFlower(fl, x, y, r, i % 2 ? '#f7c5d3' : '#f2b2c4', '#f2cf7a', 0.92);
      });
      const r = U.rng(31);
      for (let i = 0; i < 12; i++) {
        const x = 70 + r() * 580, y = 120 + r() * 560;
        const a = ag(svg, 'a-petal', x, y, i * 0.8);
        mk('ellipse', { cx: 0, cy: 0, rx: 13, ry: 7.5, fill: i % 2 ? '#f6bfd0' : '#fbd8e2', opacity: 0.82, transform: `translate(${x} ${y}) rotate(${r() * 180})` }, a);
      }
    },
    umbrella(svg, defs, M) {
      softWash(svg, defs, 'm4w1', 350, 450, 290, 260, M.color, 0.22);
      const drawCloud = (x, y, s, ph) => {
        const g = ag(svg, 'a-drift', x, y, ph);
        mk('path', { d: `M${x - 105 * s} ${y + 30 * s} Q${x - 138 * s} ${y - 10 * s} ${x - 76 * s} ${y - 20 * s} Q${x - 54 * s} ${y - 76 * s} ${x} ${y - 54 * s} Q${x + 56 * s} ${y - 88 * s} ${x + 92 * s} ${y - 26 * s} Q${x + 144 * s} ${y - 16 * s} ${x + 114 * s} ${y + 30 * s} Z`, fill: '#fffdf9', opacity: 0.92 }, g);
      };
      drawCloud(200, 196, 0.95, 0);
      drawCloud(520, 152, 0.72, 3.2);
      const cx = 352, cy = 516, R = 224;
      const u = ag(svg, 'a-rock', cx, cy + 230, 0);
      mk('path', { d: `M${cx} ${cy - R - 22} L${cx} ${cy + 228} Q${cx} ${cy + 266} ${cx - 32} ${cy + 266} Q${cx - 60} ${cy + 266} ${cx - 60} ${cy + 238}`, fill: 'none', stroke: '#8b6d52', 'stroke-width': 6, 'stroke-linecap': 'round' }, u);
      const uGrad = addLinGrad(defs, 'm4u', [['0%', '#82b7b0'], ['55%', M.color], ['100%', '#4d7f79']], '0%', '0%', '100%', '100%');
      let d = `M${cx - R} ${cy} Q${cx - R} ${cy - R * 1.04} ${cx} ${cy - R} Q${cx + R} ${cy - R * 1.04} ${cx + R} ${cy}`;
      const n = 4, step = (2 * R) / n;
      for (let i = 0; i < n; i++) { const x0 = cx + R - i * step; d += ` Q${x0 - step / 2} ${cy - 38} ${x0 - step} ${cy}`; }
      mk('path', { d: d + 'Z', fill: uGrad, opacity: 0.94 }, u);
      for (let i = 1; i < n; i++) mk('path', { d: `M${cx} ${cy - R + 4} Q${cx - R + i * step + (i - 2) * 14} ${cy - R * 0.5} ${cx - R + i * step} ${cy - 6}`, fill: 'none', stroke: 'rgba(255,253,247,0.5)', 'stroke-width': 2 }, u);
      const r = U.rng(44);
      for (let i = 0, k = 0; i < 42 && k < 22; i++) {
        const x = 60 + r() * 600, y = 260 + r() * 510;
        if (Math.abs(x - cx) < R + 12 && y < cy + 12 && y > cy - R - 18) continue;
        k++;
        mk('line', { x1: x, y1: y, x2: x - 9, y2: y + 28, stroke: '#86b2c7', 'stroke-width': 2.2, opacity: 0.68, 'stroke-linecap': 'round' }, ag(svg, 'a-rain', x, y, r() * 1.2));
      }
      const pd = ag(svg, 'a-ripple', 352, 816, 0);
      mk('ellipse', { cx: 352, cy: 816, rx: 175, ry: 22, fill: 'none', stroke: M.color, 'stroke-width': 1.8, opacity: 0.45 }, pd);
      mk('ellipse', { cx: 352, cy: 816, rx: 112, ry: 13, fill: 'none', stroke: M.color, 'stroke-width': 1.4, opacity: 0.35 }, pd);
    },
    bouquet(svg, defs, M) {
      softWash(svg, defs, 'm5w1', 350, 440, 290, 270, '#f0b6c4', 0.32);
      softWash(svg, defs, 'm5w2', 350, 620, 200, 170, '#ecd3a4', 0.28);
      const all = ag(svg, 'a-breeze', 350, 840, 0);
      // eucalyptus & stems
      [[350, 720, 255, 425], [350, 720, 440, 405], [350, 720, 352, 295], [350, 720, 185, 335], [350, 720, 520, 305]].forEach(([x1, y1, x2, y2]) => mk('line', { x1, y1, x2, y2, stroke: '#7b9c71', 'stroke-width': 3.2, 'stroke-linecap': 'round' }, all));
      leafOval(ag(all, 'a-sway', 288, 540, 0.3), 288, 540, 118, -148, '#8eb282', 'rgba(70,92,62,0.3)', 0.85);
      leafOval(ag(all, 'a-sway', 412, 540, 1.1), 412, 540, 118, -32, '#8eb282', 'rgba(70,92,62,0.3)', 0.85);
      leafOval(all, 240, 470, 92, -162, '#a3c296', false, 0.78);
      leafOval(all, 466, 468, 92, -18, '#a3c296', false, 0.78);
      // layered watercolor peonies
      const peony = (x, y, r, col, ph) => {
        const g = ag(all, 'a-bloom', x, y, ph);
        for (let k = 0; k < 7; k++) {
          const a = (k * 360 / 7) * Math.PI / 180;
          mk('circle', { cx: x + Math.cos(a) * r * 0.34, cy: y + Math.sin(a) * r * 0.34, r: r * 0.62, fill: col, opacity: 0.72 }, g);
        }
        mk('circle', { cx: x, cy: y, r: r * 0.64, fill: mix(col, '#ffffff', 0.34), opacity: 0.86 }, g);
        mk('circle', { cx: x, cy: y, r: r * 0.34, fill: mix(col, '#ffffff', 0.62), opacity: 0.9 }, g);
        mk('circle', { cx: x, cy: y, r: r * 0.14, fill: '#f0cb72' }, g);
      };
      peony(252, 428, 72, M.color, 0);
      peony(446, 412, 78, '#e39eb1', 0.9);
      peony(352, 302, 74, '#eba992', 1.7);
      petalFlower(ag(all, 'a-twinkle', 186, 336, 0.4), 186, 336, 34, '#fffaf2', '#ecc56c', 0.94);
      petalFlower(ag(all, 'a-twinkle', 522, 304, 1.4), 522, 304, 30, '#fffaf2', '#ecc56c', 0.94);
      // kraft linen wrapping paper
      mk('polygon', { points: '220,518 480,518 386,842 314,842', fill: '#e8d5b5', opacity: 0.96 }, all);
      mk('polygon', { points: '220,518 480,518 350,636', fill: '#dcc39b', opacity: 0.85 }, all);
      // silk ribbon bow
      const bow = ag(all, 'a-sway', 350, 646, 0.6);
      mk('ellipse', { cx: 312, cy: 646, rx: 38, ry: 18, fill: '#c86a66', opacity: 0.92, transform: 'rotate(-10 312 646)' }, bow);
      mk('ellipse', { cx: 388, cy: 646, rx: 38, ry: 18, fill: '#c86a66', opacity: 0.92, transform: 'rotate(10 388 646)' }, bow);
      mk('circle', { cx: 350, cy: 646, r: 12, fill: '#b55652' }, bow);
      mk('path', { d: 'M344 656 Q326 704 308 738 M356 656 Q374 704 392 740', fill: 'none', stroke: '#c86a66', 'stroke-width': 6, 'stroke-linecap': 'round' }, bow);
    },
    melon(svg, defs, M) {
      softWash(svg, defs, 'm6w1', 190, 210, 180, 180, '#f3ca6b', 0.36);
      softWash(svg, defs, 'm6w2', 410, 560, 280, 240, M.color, 0.22);
      // warm sunlit orb
      mk('circle', { cx: 185, cy: 205, r: 64, fill: addRadGrad(defs, 'm6sun', [['0%', '#fae39c'], ['100%', '#ebb956']]) }, svg);
      const rays = ag(svg, 'a-spin', 185, 205, 0);
      for (let k = 0; k < 12; k++) {
        const a = k * 30 * Math.PI / 180;
        mk('line', { x1: 185 + Math.cos(a) * 82, y1: 205 + Math.sin(a) * 82, x2: 185 + Math.cos(a) * 106, y2: 205 + Math.sin(a) * 106, stroke: '#dfb256', 'stroke-width': 2.6, 'stroke-linecap': 'round', opacity: 0.72 }, rays);
      }
      // painterly watermelon slice
      const sl = ag(svg, 'a-bob-s', 392, 580, 0);
      mk('path', { d: 'M152 478 A240 240 0 0 0 632 478 Z', fill: '#6c9c64', opacity: 0.94 }, sl);
      mk('path', { d: 'M176 478 A216 216 0 0 0 608 478 Z', fill: '#f5f2dc' }, sl);
      mk('path', { d: 'M192 478 A200 200 0 0 0 592 478 Z', fill: addRadGrad(defs, 'm6mel', [['0%', '#f19296'], ['100%', '#d96972']]) }, sl);
      const r = U.rng(66);
      for (let i = 0; i < 11; i++) {
        const a = 0.25 + r() * 2.6, rr = 58 + r() * 116;
        mk('ellipse', { cx: 0, cy: 0, rx: 5, ry: 9, fill: '#4c3a32', opacity: 0.8, transform: `translate(${392 + Math.cos(a) * rr} ${478 + Math.sin(a) * rr}) rotate(${a * 57 + 90})` }, sl);
      }
      // mint leaves
      leafOval(svg, 560, 412, 82, -32, '#78a86e', false, 0.85);
      leafOval(svg, 584, 438, 66, 16, '#96be8a', false, 0.82);
      [[120, 620, 14], [610, 290, 16], [520, 740, 12]].forEach(([x, y, sz], i) => sparkle4(ag(svg, 'a-twinkle', x, y, i * 0.7), x, y, sz, '#e5b95b', 0.82));
    },
    boat(svg, defs, M) {
      softWash(svg, defs, 'm7w1', 500, 240, 220, 200, '#f4c878', 0.36);
      softWash(svg, defs, 'm7w2', 350, 620, 320, 190, M.color, 0.22);
      mk('circle', { cx: 520, cy: 215, r: 74, fill: addRadGrad(defs, 'm7sun', [['0%', '#fde6a2'], ['100%', '#eab260']]) }, svg);
      const b = ag(svg, 'a-rock', 324, 620, 0);
      mk('line', { x1: 324, y1: 562, x2: 324, y2: 266, stroke: '#7b5e46', 'stroke-width': 4.5, 'stroke-linecap': 'round' }, b);
      mk('path', { d: 'M332 276 Q424 388 474 536 L332 536 Z', fill: '#fffdf8', stroke: 'rgba(120,100,80,0.18)', 'stroke-width': 1.5 }, b);
      mk('path', { d: 'M316 306 Q246 410 208 536 L316 536 Z', fill: mix(M.color, '#ffffff', 0.56) }, b);
      mk('polygon', { points: '324,264 324,238 368,251', fill: '#d26f64' }, ag(b, 'a-flag', 324, 251, 0));
      mk('path', { d: 'M182 562 L472 562 Q450 628 424 634 L224 634 Q198 628 182 562 Z', fill: '#bf795c' }, b);
      mk('line', { x1: 196, y1: 584, x2: 458, y2: 584, stroke: '#f7ead6', 'stroke-width': 3.5, opacity: 0.78 }, b);
      // gentle layered sea waves
      for (let row = 0; row < 3; row++) {
        const y = 668 + row * 56;
        let d = `M20 ${y}`;
        for (let x = 20; x < 700; x += 68) d += ` Q${x + 34} ${y - 22} ${x + 68} ${y}`;
        mk('path', { d, fill: 'none', stroke: M.color, 'stroke-width': 3.2 - row * 0.5, opacity: 0.65 - row * 0.14, 'stroke-linecap': 'round' }, ag(svg, 'a-wave', 350, y, row * 0.9));
      }
      [[156, 255], [228, 212], [412, 318]].forEach(([x, y], i) => mk('path', { d: `M${x - 22} ${y} Q${x - 10} ${y - 13} ${x} ${y} Q${x + 10} ${y - 13} ${x + 22} ${y}`, fill: 'none', stroke: '#6c5a4c', 'stroke-width': 2.4, opacity: 0.72, 'stroke-linecap': 'round' }, ag(svg, 'a-fly', x, y, i * 1.3)));
    },
    icecream(svg, defs, M) {
      softWash(svg, defs, 'm8w1', 350, 440, 290, 270, '#f3c978', 0.32);
      softWash(svg, defs, 'm8w2', 310, 380, 210, 190, '#f4b8c4', 0.24);
      const c = ag(svg, 'a-bob-s', 350, 810, 0);
      mk('polygon', { points: '258,488 442,488 350,806', fill: addLinGrad(defs, 'm8cn', [['0%', '#e8c488'], ['100%', '#cf9f5c']]) }, c);
      for (let k = -3; k <= 3; k++) {
        mk('line', { x1: 274 + k * 24, y1: 500, x2: 350 + k * 14, y2: 760, stroke: 'rgba(130,86,36,0.2)', 'stroke-width': 1.6 }, c);
      }
      mk('circle', { cx: 294, cy: 444, r: 86, fill: '#f3b7c4' }, c);
      mk('circle', { cx: 406, cy: 444, r: 86, fill: '#a9d5be' }, c);
      mk('circle', { cx: 350, cy: 344, r: 92, fill: '#f6dc93' }, c);
      mk('ellipse', { cx: 318, cy: 310, rx: 22, ry: 12, fill: '#fffdf7', opacity: 0.55, transform: 'rotate(-24 318 310)' }, c);
      const ch = ag(c, 'a-sway', 350, 240, 0.5);
      mk('path', { d: 'M350 220 Q374 166 406 150', fill: 'none', stroke: '#7a5c44', 'stroke-width': 3, 'stroke-linecap': 'round' }, ch);
      mk('circle', { cx: 350, cy: 230, r: 26, fill: '#cf5e5a' }, ch);
      mk('circle', { cx: 341, cy: 221, r: 6.5, fill: '#fff5f2', opacity: 0.65 }, ch);
      [[128, 224, 22], [575, 256, 18], [592, 588, 24], [134, 608, 16], [486, 148, 14]].forEach(([x, y, s], i) => sparkle4(ag(svg, 'a-twinkle', x, y, i * 0.7), x, y, s, M.color, 0.85));
    },
    leaves(svg, defs, M) {
      softWash(svg, defs, 'm9w1', 350, 450, 300, 270, '#df9e6c', 0.28);
      softWash(svg, defs, 'm9w2', 220, 270, 180, 150, '#edc674', 0.24);
      const cols = ['#c97b4c', '#dfa44d', '#be5e48', '#b8894f', '#e5b860'];
      [[116, 204, 134, 28], [386, 154, 118, 68], [248, 384, 154, -22], [486, 378, 128, 118], [136, 560, 126, 56], [394, 594, 142, -56], [552, 712, 108, 18], [234, 746, 112, 146]].forEach(([x, y, l, a], i) => {
        leafOval(ag(svg, i % 2 ? 'a-flutter' : 'a-flutter2', x, y, i * 0.7), x, y, l, a, cols[i % cols.length], 'rgba(84,48,24,0.28)', 0.86);
      });
      // delicate fountain pen / journal bookmark accent
      const p = ag(svg, 'a-bob', 466, 518, 0.8);
      const g = group(p, 'translate(466 518) rotate(-36)');
      mk('rect', { x: 0, y: -14, width: 210, height: 28, rx: 4, fill: '#e8c166' }, g);
      mk('rect', { x: 204, y: -14, width: 26, height: 28, rx: 4, fill: '#e6a3b0' }, g);
      mk('rect', { x: 192, y: -14, width: 14, height: 28, fill: '#d6be88' }, g);
      mk('polygon', { points: '0,-14 -44,0 0,14', fill: '#f1dcba' }, g);
      mk('polygon', { points: '-30,-4.5 -44,0 -30,4.5', fill: INK }, g);
    },
    moon(svg, defs, M) {
      softWash(svg, defs, 'm10w1', 300, 350, 260, 260, '#f3d17c', 0.42);
      softWash(svg, defs, 'm10w2', 440, 670, 200, 150, '#df9d58', 0.2);
      const cx = 304, cy = 342, R = 172;
      const halo = ag(svg, 'a-glow', cx, cy, 0);
      mk('circle', { cx, cy, r: R * 1.32, fill: addRadGrad(defs, 'm10h', [['0%', '#fae5a6', 0.55], ['65%', '#f2cf78', 0.16], ['100%', '#f2cf78', 0]]) }, halo);
      const mn = ag(svg, 'a-bob', cx, cy, 0.5);
      mk('path', { d: `M${cx} ${cy - R} A${R} ${R} 0 1 0 ${cx} ${cy + R} A${R * 0.72} ${R} 0 1 1 ${cx} ${cy - R}Z`, fill: addLinGrad(defs, 'm10m', [['0%', '#fbe49c'], ['100%', '#dfb252']]) }, mn);
      [[524, 174, 24], [598, 326, 18], [462, 294, 14], [126, 148, 16], [562, 514, 18]].forEach(([x, y, s], i) => sparkle4(ag(svg, 'a-twinkle', x, y, i * 0.55), x, y, s, M.color, 0.88));
      // warm lantern-gold osmanthus sprig & clouds
      mk('path', { d: 'M86 680 Q210 640 340 676 Q465 710 610 658', fill: 'none', stroke: 'rgba(184,139,58,0.35)', 'stroke-width': 2.4, 'stroke-linecap': 'round' }, svg);
      const r = U.rng(9);
      for (let i = 0; i < 16; i++) {
        const x = 90 + r() * 480, y = 580 + r() * 220;
        const g = ag(svg, i % 3 ? 'a-twinkle' : 'a-fall', x, y, i * 0.4);
        for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; mk('circle', { cx: x + Math.cos(a) * 5.5, cy: y + Math.sin(a) * 5.5, r: 4.8, fill: '#eab246', opacity: 0.86 }, g); }
      }
    },
    persimmon(svg, defs, M) {
      softWash(svg, defs, 'm11w1', 370, 440, 290, 260, '#e39660', 0.28);
      mk('path', { d: 'M40 130 Q220 162 400 148 T685 154', fill: 'none', stroke: '#7b5f48', 'stroke-width': 7.5, 'stroke-linecap': 'round', opacity: 0.85 }, svg);
      const fruit = (x, y, r, col, ph) => {
        const g = ag(svg, 'a-swing', x, 152, ph);
        mk('line', { x1: x, y1: 152, x2: x, y2: y - r + 4, stroke: '#7b5f48', 'stroke-width': 2.6 }, g);
        mk('circle', { cx: x, cy: y, r, fill: addRadGrad(defs, 'm11p' + x, [['0%', mix(col, '#fff3dc', 0.35)], ['60%', col], ['100%', mix(col, '#7d3a1e', 0.22)]], '36%', '34%', '70%') }, g);
        mk('ellipse', { cx: x - r * 0.32, cy: y - r * 0.3, rx: r * 0.16, ry: r * 0.09, fill: '#fff6ea', opacity: 0.55, transform: `rotate(-30 ${x - r * 0.32} ${y - r * 0.3})` }, g);
        mk('path', { d: `M${x} ${y - r - 10} L${x + 28} ${y - r + 5} L${x + 6} ${y - r + 3} L${x - 6} ${y - r + 20} L${x - 6} ${y - r + 2} L${x - 28} ${y - r + 5} Z`, fill: '#6d8e5c' }, g);
      };
      fruit(188, 396, 86, '#dc8348', 0);
      fruit(422, 466, 98, M.color, 1.1);
      fruit(596, 362, 68, '#e39954', 2);
      leafOval(ag(svg, 'a-sway', 260, 162, 0.3), 260, 162, 108, 22, '#8aa876', false, 0.85);
      leafOval(ag(svg, 'a-sway', 524, 166, 1.2), 524, 166, 98, 150, '#8aa876', false, 0.85);
      // warm ceramic teacup at bottom left
      const cup = ag(svg, 'a-bob-s', 220, 760, 0.5);
      mk('ellipse', { cx: 220, cy: 794, rx: 86, ry: 15, fill: 'rgba(90,60,36,0.14)' }, cup);
      mk('path', { d: 'M152 686 L168 784 Q220 802 272 784 L288 686 Z', fill: '#f3e5cf', stroke: '#bfa484', 'stroke-width': 2 }, cup);
      mk('ellipse', { cx: 220, cy: 686, rx: 68, ry: 14, fill: '#d6a468', opacity: 0.72 }, cup);
      mk('path', { d: 'M284 704 Q324 704 316 738 Q310 762 278 756', fill: 'none', stroke: '#bfa484', 'stroke-width': 5, 'stroke-linecap': 'round' }, cup);
      ['M198 666 Q188 640 202 612', 'M222 664 Q212 634 226 604', 'M244 666 Q236 642 248 618'].forEach((d, i) => mk('path', { d, fill: 'none', stroke: 'rgba(180,145,112,0.55)', 'stroke-width': 2.6, 'stroke-linecap': 'round', class: 'an a-float', style: `animation-delay:${-i * 0.9}s` }, svg));
    },
    tree(svg, defs, M) {
      softWash(svg, defs, 'm12w1', 350, 440, 290, 270, M.color, 0.24);
      softWash(svg, defs, 'm12w2', 350, 210, 170, 170, '#f5d27a', 0.34);
      const t = ag(svg, 'a-breeze', 350, 770, 0);
      mk('rect', { x: 324, y: 678, width: 52, height: 88, rx: 6, fill: '#8a684e' }, t);
      mk('path', { d: 'M350 382 L162 684 Q350 714 538 684 Z', fill: mix(M.color, '#2f4e3c', 0.14) }, t);
      mk('path', { d: 'M350 274 L202 522 Q350 550 498 522 Z', fill: M.color }, t);
      mk('path', { d: 'M350 176 L236 382 Q350 404 464 382 Z', fill: mix(M.color, '#92bfa6', 0.2) }, t);
      // warm fairy light garlands
      mk('path', { d: 'M252 406 Q350 444 448 402 M214 562 Q350 606 486 558', fill: 'none', stroke: 'rgba(255,244,214,0.72)', 'stroke-width': 2.4, 'stroke-dasharray': '5 7', 'stroke-linecap': 'round' }, t);
      const sg = ag(t, 'a-twinkle', 350, 162, 0);
      mk('circle', { cx: 350, cy: 162, r: 58, fill: addRadGrad(defs, 'm12st', [['0%', '#ffe79e', 0.72], ['100%', '#ffe79e', 0]]) }, sg);
      sparkle4(sg, 350, 162, 34, '#efd078', 0.98);
      [[302, 350, '#d06760'], [400, 332, '#f0cc72'], [266, 482, '#f0cc72'], [418, 470, '#d06760'], [350, 560, '#fff7e8'], [236, 636, '#d06760'], [462, 628, '#f0cc72'], [350, 440, '#d06760']].forEach(([x, y, c], i) => {
        mk('circle', { cx: x, cy: y, r: 12, fill: c, opacity: 0.92 }, ag(t, 'a-blink', x, y, i * 0.45));
      });
      [[105, 166, 12], [590, 206, 15], [612, 424, 11], [96, 464, 13], [486, 128, 12]].forEach(([x, y, r], i) => sparkle4(ag(svg, 'a-fall', x, y, i * 1.1), x, y, r, '#e9c774', 0.72));
    }
  };

  function monthTop(m) {
    const M = MONTHS[m - 1];
    const svg = newSvg();
    const defs = mk('defs', {}, svg);
    // subtle warm cream paper gradient
    mk('rect', { width: W, height: H, fill: addLinGrad(defs, 'mtbg' + m, [['0%', '#fdfaf2'], ['100%', '#f8f0e2']], '0%', '0%', '100%', '100%') }, svg);
    // delicate corner frame border
    mk('rect', { x: 34, y: 34, width: W - 68, height: H - 68, rx: 14, fill: 'none', stroke: M.color, 'stroke-width': 1.2, opacity: 0.22 }, svg);
    MOTIF[M.motif](svg, defs, M);

    // editorial right-column typography
    const rx = 1106;
    // soft watercolor circle behind month numeral
    softWash(svg, defs, 'mtn' + m, 960, 310, 175, 160, M.color, 0.16);
    // season micro-pill
    mk('rect', { x: 924, y: 102, width: 182, height: 42, rx: 21, fill: M.tint }, svg);
    text(svg, 1015, 131, `2026 · ${M.season}`, { 'font-family': HAND, 'font-weight': 500, 'font-size': 22, 'text-anchor': 'middle', fill: M.color, 'letter-spacing': 1.5 });

    // refined month number with subtle gradient
    const numG = addLinGrad(defs, 'mnf' + m, [['0%', mix(M.color, '#ffffff', 0.12)], ['100%', mix(M.color, '#3f3024', 0.22)]], '0%', '0%', '0%', '100%');
    text(ag(svg, 'a-float', 975, 315, 0), rx, 405, U.pad(m), { 'font-family': HAND, 'font-weight': 800, 'font-size': 286, 'text-anchor': 'end', fill: numG, 'letter-spacing': -8 });

    // English month + Chinese month
    text(svg, rx - 4, 512, M.full, { 'font-family': HAND, 'font-weight': 500, 'font-size': 78, 'text-anchor': 'end', fill: M.color, opacity: 0.9 });
    mk('line', { x1: 786, y1: 556, x2: rx - 4, y2: 556, stroke: M.color, 'stroke-width': 1.6, opacity: 0.35 }, svg);
    text(svg, rx - 4, 622, `${M.cn}  ·  ${M.poet}`, { 'font-family': CN, 'font-size': 38, 'text-anchor': 'end', fill: INK, opacity: 0.84 });

    // gentle floating dust sparkles
    [[748, 148, 12], [1124, 690, 14], [790, 742, 10]].forEach(([x, y, s], i) => sparkle4(ag(svg, 'a-twinkle', x, y, i * 0.8), x, y, s, M.color, 0.52));
    return svg;
  }

  function monthBottom(m, year) {
    const M = MONTHS[m - 1];
    const svg = newSvg();
    const defs = mk('defs', {}, svg);
    mk('rect', { width: W, height: H, fill: addLinGrad(defs, 'mbbg' + m, [['0%', '#fcf9f1'], ['100%', '#f8f2e6']], '0%', '0%', '0%', '100%') }, svg);
    const first = U.firstWeekdayMon(year, m), days = U.daysInMonth(year, m);
    const rows = Math.ceil((first + days) / 7);
    const { x0, x1, y0, y1 } = GRID;
    const cw = (x1 - x0) / 7, ch = (y1 - y0) / rows;

    // subtle weekend tint columns (Sat & Sun)
    mk('rect', { x: x0 + cw * 5, y: y0, width: cw * 2, height: y1 - y0, fill: M.color, opacity: 0.055 }, svg);

    // weekday header pills
    const wds = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
    wds.forEach((w, i) => {
      const cx = x0 + cw * i + cw / 2;
      text(svg, cx, 88, w, {
        'font-family': HAND, 'font-weight': 500, 'font-size': 28, 'text-anchor': 'middle',
        fill: i >= 5 ? M.color : SOFT, 'letter-spacing': 2.2, opacity: i >= 5 ? 0.92 : 0.78
      });
    });

    // airy Hobonichi hairline grid
    mk('rect', { x: x0, y: y0, width: x1 - x0, height: y1 - y0, rx: 10, fill: 'none', stroke: 'rgba(116, 94, 72, 0.24)', 'stroke-width': 1.6 }, svg);
    for (let r = 1; r < rows; r++) {
      mk('line', { x1: x0, y1: y0 + ch * r, x2: x1, y2: y0 + ch * r, stroke: 'rgba(116, 94, 72, 0.16)', 'stroke-width': 1.2 }, svg);
    }
    for (let c = 1; c < 7; c++) {
      mk('line', { x1: x0 + cw * c, y1: y0, x2: x0 + cw * c, y2: y1, stroke: 'rgba(116, 94, 72, 0.16)', 'stroke-width': 1.2 }, svg);
    }

    // subtle tiny botanical accent in up to 2 empty cells
    const empties = [];
    for (let i = 0; i < first; i++) empties.push(i);
    for (let i = first + days; i < rows * 7; i++) empties.push(i);
    empties.filter((_, k) => k === 0 || k === empties.length - 1).slice(0, 2).forEach((i, k) => {
      const cx = x0 + (i % 7 + 0.5) * cw, cy = y0 + (Math.floor(i / 7) + 0.5) * ch;
      if (k === 0) sparkle4(svg, cx, cy, 14, M.color, 0.28);
      else petalFlower(svg, cx, cy, 16, M.color, '#e9c675', 0.26);
    });
    return svg;
  }

  function coverArt(book) {
    const year = book.year || CFG.year;
    const svg = newSvg();
    const defs = mk('defs', {}, svg);
    const { weave, gold } = linenDefs(defs, 'cv');

    // warm oatmeal linen base
    mk('rect', { width: W, height: H, fill: addRadGrad(defs, 'cv-bg', [['0%', '#f5ecdd'], ['72%', '#eadbc4'], ['100%', '#dcc7a8']], '50%', '46%', '72%') }, svg);
    mk('rect', { width: W, height: H, fill: weave }, svg);

    // terracotta-cocoa cloth top spine band + delicate cream stitch
    mk('rect', { x: 0, y: 0, width: W, height: 108, fill: addLinGrad(defs, 'cv-sp', [['0%', '#9a6856'], ['100%', '#b47f6a']], '0%', '0%', '0%', '100%') }, svg);
    mk('rect', { x: 0, y: 0, width: W, height: 108, fill: weave, opacity: 0.65 }, svg);
    mk('line', { x1: 28, y1: 94, x2: W - 28, y2: 94, stroke: 'rgba(255,244,228,0.52)', 'stroke-width': 2.2, 'stroke-dasharray': '10 9', 'stroke-linecap': 'round' }, svg);

    // soft sunlit warmth overlay
    softWash(svg, defs, 'cv-lamp', 540, 340, 500, 360, '#fff7e6', 0.36);

    // delicate champagne-gold double frame
    mk('rect', { x: 54, y: 138, width: W - 108, height: H - 192, rx: 14, fill: 'none', stroke: gold, 'stroke-width': 2.4, opacity: 0.78 }, svg);
    mk('rect', { x: 68, y: 152, width: W - 136, height: H - 220, rx: 10, fill: 'none', stroke: gold, 'stroke-width': 1.1, opacity: 0.48 }, svg);

    // subtle swaying corner watercolor botanical sprigs
    botanicalSprig(ag(svg, 'a-breeze', 110, 770, 0), 108, 778, 12, 0.92, '#96ab8b', '#cf8972');
    botanicalSprig(ag(svg, 'a-breeze', 1090, 210, 1.8), 1092, 224, -166, 0.85, '#96ab8b', '#d9b066');

    // embossed ivory label plaque in center
    mk('rect', { x: 256, y: 218, width: 688, height: 472, rx: 16, fill: 'rgba(84, 58, 36, 0.12)', transform: 'translate(0 8)' }, svg);
    mk('rect', { x: 256, y: 218, width: 688, height: 472, rx: 16, fill: '#fdfaf3', stroke: 'rgba(185, 147, 87, 0.45)', 'stroke-width': 2 }, svg);
    mk('rect', { x: 274, y: 236, width: 652, height: 436, rx: 10, fill: 'none', stroke: 'rgba(185, 147, 87, 0.28)', 'stroke-width': 1.2 }, svg);

    // plaque content
    text(svg, 600, 296, 'KEEPSAKE MEMORY JOURNAL', { 'font-family': HAND, 'font-weight': 500, 'font-size': 22, 'text-anchor': 'middle', fill: GOLD, 'letter-spacing': 5.5 });
    text(svg, 600, 444, String(year), { 'font-family': HAND, 'font-weight': 800, 'font-size': 166, 'text-anchor': 'middle', fill: gold, 'letter-spacing': 6 });

    // gold divider with star
    mk('line', { x1: 378, y1: 484, x2: 562, y2: 484, stroke: gold, 'stroke-width': 1.5, opacity: 0.65 }, svg);
    mk('line', { x1: 638, y1: 484, x2: 822, y2: 484, stroke: gold, 'stroke-width': 1.5, opacity: 0.65 }, svg);
    sparkle4(ag(svg, 'a-twinkle', 600, 484, 0), 600, 484, 15, GOLD, 0.9);

    // book title & subtitle
    text(svg, 600, 566, book.title || '我们的一年', { 'font-size': 68, 'text-anchor': 'middle', fill: INK, 'letter-spacing': 6 });
    if (book.subtitle) {
      text(svg, 600, 634, book.subtitle, { 'font-size': 34, 'text-anchor': 'middle', fill: SOFT, 'letter-spacing': 2.5 });
    }

    // crimson-terracotta wax seal on bottom-right corner of plaque
    const wx = 908, wy = 656;
    const seal = ag(svg, 'a-bloom', wx, wy, 0.4);
    mk('circle', { cx: wx + 2, cy: wy + 5, r: 50, fill: 'rgba(74, 34, 24, 0.22)' }, seal);
    mk('path', {
      d: `M${wx} ${wy - 48} C${wx + 24} ${wy - 50} ${wx + 50} ${wy - 28} ${wx + 48} ${wy + 2} C${wx + 46} ${wy + 28} ${wx + 24} ${wy + 50} ${wx - 2} ${wy + 48} C${wx - 28} ${wy + 46} ${wx - 50} ${wy + 26} ${wx - 48} ${wy - 2} C${wx - 46} ${wy - 28} ${wx - 24} ${wy - 46} ${wx} ${wy - 48} Z`,
      fill: addRadGrad(defs, 'cv-wax', [['0%', '#d47464'], ['62%', '#b44f44'], ['100%', '#8d362e']], '38%', '32%', '70%')
    }, seal);
    mk('circle', { cx: wx, cy: wy, r: 35, fill: 'none', stroke: 'rgba(255, 224, 200, 0.45)', 'stroke-width': 2 }, seal);
    text(seal, wx, wy + 13, '✿', { 'font-size': 36, 'text-anchor': 'middle', fill: 'rgba(255, 232, 214, 0.85)' });

    // bottom poetic footer & subtle silk ribbon tail
    text(svg, 600, 774, '珍藏每一页时光', { 'font-size': 28, 'text-anchor': 'middle', fill: '#8a725a', 'letter-spacing': 4.5, opacity: 0.86 });
    const rib = ag(svg, 'a-sway', 600, 840, 0);
    mk('polygon', { points: '584,846 616,846 616,900 600,884 584,900', fill: '#b8685c', opacity: 0.9 }, rib);

    // delicate floating gold sparkles
    [[188, 226, 13], [1016, 360, 11], [192, 650, 10], [1024, 742, 13]].forEach(([x, y, s], i) => sparkle4(ag(svg, 'a-twinkle', x, y, i * 0.9), x, y, s, GOLD_LT, 0.78));
    return svg;
  }

  function stats(book) {
    let total = 0;
    const days = new Set();
    const per = new Array(13).fill(0);
    for (let m = 1; m <= 12; m++) {
      const pd = book.pages['m' + m];
      if (!pd || !pd.stickers) continue;
      pd.stickers.forEach((s) => {
        if (s.style === 'cutout') return;
        total++; per[m]++;
        if (s.date) days.add(s.date);
      });
    }
    let busy = 0;
    for (let m = 1; m <= 12; m++) if (per[m] > (per[busy] || 0)) busy = m;
    return { total, days: days.size, busy, busyN: per[busy] || 0 };
  }

  function endTop(book) {
    const year = book.year || CFG.year;
    const st = stats(book);
    const svg = newSvg();
    const defs = mk('defs', {}, svg);
    const { gold } = linenDefs(defs, 'et');
    mk('rect', { width: W, height: H, fill: addLinGrad(defs, 'et-bg', [['0%', '#fdfaf2'], ['100%', '#f6ecdc']], '0%', '0%', '100%', '100%') }, svg);
    mk('rect', { x: 42, y: 42, width: W - 84, height: H - 84, rx: 14, fill: 'none', stroke: gold, 'stroke-width': 1.6, opacity: 0.45 }, svg);
    softWash(svg, defs, 'et-w1', 960, 260, 240, 200, '#ebd08a', 0.24);
    softWash(svg, defs, 'et-w2', 260, 620, 260, 200, '#e8b6be', 0.18);

    text(svg, 98, 152, 'ANNUAL RECAP', { 'font-family': HAND, 'font-size': 24, fill: GOLD, 'letter-spacing': 4.5 });
    text(svg, 96, 232, '这一年的足迹', { 'font-size': 78, fill: INK, 'letter-spacing': 3 });
    text(svg, 1106, 232, String(year), { 'font-family': HAND, 'font-weight': 800, 'font-size': 138, 'text-anchor': 'end', fill: gold });
    mk('line', { x1: 96, y1: 282, x2: 1104, y2: 282, stroke: gold, 'stroke-width': 1.5, opacity: 0.45 }, svg);

    const lines = st.total
      ? [`一起贴下了 ${st.total} 张珍贵瞬间`, st.days ? `点亮了 ${st.days} 个闪闪发光的日子` : '每一张都是好日子', st.busy ? `最热闹的是 ${st.busy} 月，共留下了 ${st.busyN} 份回忆` : '']
      : ['相册还等着大家填满', '点右上角「＋ 贴照片」，一起留下 2026 的故事吧', ''];
    const cols = ['#d0859a', '#729c68', '#6e8ca8'];
    lines.filter(Boolean).forEach((l, i) => {
      const y = 396 + i * 126;
      mk('circle', { cx: 124, cy: y - 16, r: 12, fill: cols[i], opacity: 0.85 }, svg);
      mk('circle', { cx: 124, cy: y - 16, r: 20, fill: cols[i], opacity: 0.18 }, svg);
      text(svg, 168, y, l, { 'font-size': 50, fill: INK });
    });

    const hx = 992, hy = 720;
    mk('path', { d: `M${hx} ${hy + 58} C${hx - 102} ${hy - 8} ${hx - 62} ${hy - 94} ${hx} ${hy - 34} C${hx + 62} ${hy - 94} ${hx + 102} ${hy - 8} ${hx} ${hy + 58}Z`, fill: '#d6787a', opacity: 0.88 }, ag(svg, 'a-beat', hx, hy, 0));
    sparkle4(ag(svg, 'a-twinkle', 892, 622, 0), 892, 622, 20, GOLD, 0.8);
    sparkle4(ag(svg, 'a-twinkle', 1094, 594, 1), 1094, 594, 15, GOLD, 0.75);
    return svg;
  }

  function endBottom() {
    const svg = newSvg();
    const defs = mk('defs', {}, svg);
    mk('rect', { width: W, height: H, fill: addLinGrad(defs, 'eb-bg', [['0%', '#fdfaf2'], ['100%', '#f7efe1']], '0%', '0%', '0%', '100%') }, svg);
    text(svg, 106, 122, '写给你们', { 'font-size': 58, fill: INK, 'letter-spacing': 4 });
    mk('line', { x1: 106, y1: 146, x2: 332, y2: 146, stroke: GOLD, 'stroke-width': 1.8, opacity: 0.5 }, svg);
    for (let y = 204; y < 840; y += 64) {
      mk('line', { x1: 106, y1: y, x2: 1094, y2: y, stroke: 'rgba(130, 108, 86, 0.18)', 'stroke-width': 1.4, 'stroke-dasharray': '2 0' }, svg);
    }
    // delicate miniature wax-sealed envelope
    const g = group(svg, 'translate(1012 102) rotate(7)');
    mk('rect', { x: -64, y: -40, width: 128, height: 82, rx: 6, fill: '#f8e6e2', stroke: '#c9a398', 'stroke-width': 1.8 }, g);
    mk('polyline', { points: '-62,-38 0,8 62,-38', fill: 'none', stroke: '#c9a398', 'stroke-width': 1.8 }, g);
    mk('circle', { cx: 0, cy: 6, r: 12, fill: '#c8655c' }, g);
    return svg;
  }

  function backTop(book) {
    const year = (book.year || CFG.year) + 1;
    const svg = newSvg();
    const defs = mk('defs', {}, svg);
    const { gold } = linenDefs(defs, 'bt');
    mk('rect', { width: W, height: H, fill: addLinGrad(defs, 'bt-bg', [['0%', '#fdfaf2'], ['100%', '#f5ebdc']], '0%', '0%', '100%', '100%') }, svg);
    softWash(svg, defs, 'bt-w', 600, 420, 340, 260, '#e8cfa0', 0.25);
    mk('ellipse', { cx: 600, cy: 400, rx: 410, ry: 175, fill: 'none', stroke: gold, 'stroke-width': 1.8, 'stroke-dasharray': '6 8', opacity: 0.55 }, svg);
    text(svg, 600, 466, String(year), { 'font-family': HAND, 'font-weight': 800, 'font-size': 210, 'text-anchor': 'middle', fill: gold, 'letter-spacing': 8 });
    text(svg, 600, 616, '明年，也要继续一起', { 'font-size': 56, 'text-anchor': 'middle', fill: INK, 'letter-spacing': 5 });
    [[210, 210, 20], [990, 196, 18], [1012, 646, 22], [190, 654, 16]].forEach(([x, y, s], i) => sparkle4(ag(svg, 'a-twinkle', x, y, i * 0.7), x, y, s, GOLD, 0.78));
    return svg;
  }

  function backBottom() {
    const svg = newSvg();
    const defs = mk('defs', {}, svg);
    const { weave, gold } = linenDefs(defs, 'bb');
    mk('rect', { width: W, height: H, fill: addRadGrad(defs, 'bb-bg', [['0%', '#f2e6d4'], ['100%', '#dac4a5']], '50%', '50%', '72%') }, svg);
    mk('rect', { width: W, height: H, fill: weave }, svg);
    mk('rect', { x: 54, y: 54, width: W - 108, height: H - 108, rx: 14, fill: 'none', stroke: gold, 'stroke-width': 2.2, opacity: 0.68 }, svg);
    const g = group(svg, 'rotate(-8 600 350)');
    mk('circle', { cx: 600, cy: 350, r: 108, fill: 'rgba(185, 92, 78, 0.08)', stroke: '#b85c4e', 'stroke-width': 3.5, 'stroke-dasharray': '18 6 42 5' }, g);
    mk('circle', { cx: 600, cy: 350, r: 90, fill: 'none', stroke: '#b85c4e', 'stroke-width': 1.6, opacity: 0.7 }, g);
    text(g, 600, 386, '完', { 'font-size': 102, 'text-anchor': 'middle', fill: '#b85c4e' });
    text(svg, 600, 560, 'TO BE CONTINUED · 爱与回忆永不落幕', { 'font-family': HAND, 'font-size': 22, 'text-anchor': 'middle', fill: SOFT, 'letter-spacing': 3 });
    return svg;
  }

  const cache = new Map();
  function cached(key, make) {
    if (!cache.has(key)) cache.set(key, make());
    return cache.get(key).cloneNode(true);
  }

  function render(p, half, book) {
    const year = book.year || CFG.year;
    if (p === 0) return half === 'bottom' ? cached(`c|${year}|${book.title}|${book.subtitle}`, () => coverArt(book)) : null;
    if (p >= 1 && p <= 12) return half === 'top' ? cached('mt' + p, () => monthTop(p)) : cached(`mb${p}|${year}`, () => monthBottom(p, year));
    if (p === 13) {
      if (half === 'top') { const st = stats(book); return cached(`et|${year}|${st.total}|${st.days}|${st.busy}|${st.busyN}`, () => endTop(book)); }
      return cached('eb', endBottom);
    }
    if (p === 14) return half === 'top' ? cached('bt' + year, () => backTop(book)) : cached('bb', backBottom);
    return null;
  }

  FB.Art = { W, H, MONTHS, GRID, labelsFor, gridFor, defaultGrid, cells, cellAt, render, stats, mix };
})();
