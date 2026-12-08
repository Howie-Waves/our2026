/* Default hand-drawn page art (used until a page gets its own image), calendar maths and festival labels. */
(function () {
  'use strict';
  const FB = window.FB, U = FB.U, CFG = FB.CFG;
  const NS = 'http://www.w3.org/2000/svg';
  const W = 1200, H = 900;                      // one half page, in design units
  const INK = '#3f352c', SOFT = '#8a7663';
  const CN = "'LXGW WenKai', 'Kaiti SC', 'STKaiti', 'KaiTi', serif";
  const HAND = "'Playpen Sans', 'LXGW WenKai', cursive";

  const MONTHS = [
    { en: 'Jan.', color: '#6f93bf', tint: '#e4ecf6', pat: 'snow', motif: 'snowman' },
    { en: 'Feb.', color: '#d0625f', tint: '#f9e2de', pat: 'dot', motif: 'lantern' },
    { en: 'Mar.', color: '#de8ea6', tint: '#fbe6ec', pat: 'flower', motif: 'blossom' },
    { en: 'Apr.', color: '#5f9e9a', tint: '#e0efed', pat: 'drop', motif: 'umbrella' },
    { en: 'May.', color: '#dd7f99', tint: '#fbe3ea', pat: 'flower', motif: 'bouquet' },
    { en: 'Jun.', color: '#6faa63', tint: '#e5f1dd', pat: 'dot', motif: 'melon' },
    { en: 'Jul.', color: '#4f8fc2', tint: '#ddeaf6', pat: 'wave', motif: 'boat' },
    { en: 'Aug.', color: '#d99f32', tint: '#fbefd3', pat: 'star', motif: 'icecream' },
    { en: 'Sep.', color: '#d17f47', tint: '#f8e5d8', pat: 'dot', motif: 'leaves' },
    { en: 'Oct.', color: '#c08f31', tint: '#f6ebd0', pat: 'star', motif: 'moon' },
    { en: 'Nov.', color: '#c76f44', tint: '#f6e0d4', pat: 'flower', motif: 'persimmon' },
    { en: 'Dec.', color: '#4f8a6c', tint: '#dfeee5', pat: 'snow', motif: 'tree' }
  ];

  /* festival and solar-term labels; lunar dates are for 2026 */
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

  /* ---- calendar grid geometry (bottom half of a month page) ---- */
  const GRID = { x0: 54, x1: 1146, y0: 118, y1: 866 };
  function defaultGrid(year, m) {
    const first = U.firstWeekdayMon(year, m), days = U.daysInMonth(year, m);
    return {
      x0: GRID.x0 / W, x1: GRID.x1 / W, y0: 0.5 + GRID.y0 / (2 * H), y1: 0.5 + GRID.y1 / (2 * H),
      rows: Math.ceil((first + days) / 7), first, days, year, month: m
    };
  }
  /* grid in full-page fractions; a custom image only has one if its grid was marked in the editor */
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

  /* ---- svg + rough.js helpers ---- */
  function mk(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function newSvg() {
    return mk('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': 'true' });
  }
  function pen(svg, seed) {
    const rc = window.rough ? window.rough.svg(svg) : null;
    let n = (Math.abs(seed) % 2147483646) + 1;
    const o = (opt) => { n = (n * 16807) % 2147483647; return Object.assign({ seed: n, stroke: INK, strokeWidth: 3, roughness: 1.1, bowing: 1.1, fillWeight: 2.2, hachureGap: 9 }, opt || {}); };
    const add = (node, g) => { if (node) (g || svg).appendChild(node); return node; };
    const safe = (fn) => (...a) => (rc ? fn(...a) : null);
    return {
      line: safe((x1, y1, x2, y2, opt, g) => add(rc.line(x1, y1, x2, y2, o(opt)), g)),
      rect: safe((x, y, w, h, opt, g) => add(rc.rectangle(x, y, w, h, o(opt)), g)),
      circle: safe((x, y, d, opt, g) => add(rc.circle(x, y, d, o(opt)), g)),
      ellipse: safe((x, y, w, h, opt, g) => add(rc.ellipse(x, y, w, h, o(opt)), g)),
      poly: safe((pts, opt, g) => add(rc.polygon(pts, o(opt)), g)),
      path: safe((d, opt, g) => add(rc.path(d, o(opt)), g)),
      curve: safe((pts, opt, g) => add(rc.curve(pts, o(opt)), g)),
      arc: safe((x, y, w, h, a0, a1, closed, opt, g) => add(rc.arc(x, y, w, h, a0, a1, closed, o(opt)), g))
    };
  }
  function text(parent, x, y, str, a) {
    const t = mk('text', Object.assign({ x, y, fill: INK, 'font-family': CN, 'font-size': 40 }, a || {}), parent);
    t.textContent = str;
    return t;
  }
  function group(parent, tf) { return mk('g', tf ? { transform: tf } : {}, parent); }
  function mix(a, b, t) {
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    const c = [16, 8, 0].map((s) => Math.round(((pa >> s) & 255) * (1 - t) + ((pb >> s) & 255) * t));
    return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
  }
  const solid = (fill, extra) => Object.assign({ fill, fillStyle: 'solid' }, extra || {});

  function star4(P, x, y, r, col, g) {
    const k = r * 0.18;
    P.path(`M${x} ${y - r} Q${x + k} ${y - k} ${x + r} ${y} Q${x + k} ${y + k} ${x} ${y + r} Q${x - k} ${y + k} ${x - r} ${y} Q${x - k} ${y - k} ${x} ${y - r}Z`, solid(col, { strokeWidth: 2.2, roughness: 0.8 }), g);
  }
  function flower5(P, x, y, r, col, center, g) {
    for (let k = 0; k < 5; k++) {
      const a = (k * 72 - 90) * Math.PI / 180;
      P.circle(x + Math.cos(a) * r * 0.56, y + Math.sin(a) * r * 0.56, r * 0.8, solid(col, { strokeWidth: 2.2 }), g);
    }
    P.circle(x, y, r * 0.42, solid(center || '#f2c35c', { strokeWidth: 2 }), g);
  }
  function leafShape(P, svg, x, y, len, ang, col, vein) {
    const g = group(svg, `translate(${x} ${y}) rotate(${ang})`);
    P.path(`M0 0 Q${len * 0.45} ${-len * 0.34} ${len} 0 Q${len * 0.45} ${len * 0.34} 0 0Z`, solid(col, { strokeWidth: 2.4 }), g);
    if (vein !== false) P.line(0, 0, len * 0.92, 0, { strokeWidth: 1.8, roughness: 0.6 }, g);
    return g;
  }
  function flake(P, x, y, r, col, g) {
    for (let k = 0; k < 3; k++) {
      const a = k * Math.PI / 3;
      P.line(x - Math.cos(a) * r, y - Math.sin(a) * r, x + Math.cos(a) * r, y + Math.sin(a) * r, { stroke: col, strokeWidth: 2.6, roughness: 0.6 }, g);
    }
  }
  function cloud(P, x, y, s, g) {
    P.path(`M${x - 120 * s} ${y + 40 * s} Q${x - 160 * s} ${y - 10 * s} ${x - 86 * s} ${y - 22 * s} Q${x - 64 * s} ${y - 86 * s} ${x} ${y - 62 * s} Q${x + 64 * s} ${y - 104 * s} ${x + 104 * s} ${y - 30 * s} Q${x + 166 * s} ${y - 20 * s} ${x + 132 * s} ${y + 40 * s} Z`, solid('#fffdf7', { strokeWidth: 2.8 }), g);
  }
  function tape(svg, x, y, ang, col, w, h) {
    w = w || 150; h = h || 44;
    const g = group(svg, `translate(${x} ${y}) rotate(${ang})`);
    mk('path', { d: `M${-w / 2} ${-h / 2} L${w / 2 - 4} ${-h / 2 + 3} L${w / 2} ${-h / 6} L${w / 2 - 5} ${h / 6} L${w / 2} ${h / 2} L${-w / 2 + 3} ${h / 2 - 2} L${-w / 2 - 3} ${h / 5} L${-w / 2 + 2} ${-h / 6} Z`, fill: col, opacity: 0.62 }, g);
  }
  function patternDef(svg, id, kind, color, tint) {
    const defs = mk('defs', {}, svg);
    const p = mk('pattern', { id, patternUnits: 'userSpaceOnUse', width: 56, height: 56, patternTransform: 'rotate(14)' }, defs);
    mk('rect', { width: 56, height: 56, fill: tint }, p);
    const c = color;
    if (kind === 'flower') {
      for (let k = 0; k < 5; k++) { const a = k * 72 * Math.PI / 180; mk('circle', { cx: 18 + Math.cos(a) * 6, cy: 18 + Math.sin(a) * 6, r: 4.6, fill: c, opacity: 0.85 }, p); }
      mk('circle', { cx: 18, cy: 18, r: 3, fill: '#f6d27a' }, p);
      mk('circle', { cx: 44, cy: 44, r: 3.4, fill: c, opacity: 0.6 }, p);
    } else if (kind === 'snow') {
      for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; mk('line', { x1: 18 - Math.cos(a) * 8, y1: 18 - Math.sin(a) * 8, x2: 18 + Math.cos(a) * 8, y2: 18 + Math.sin(a) * 8, stroke: c, 'stroke-width': 2.6, 'stroke-linecap': 'round' }, p); }
      mk('circle', { cx: 44, cy: 44, r: 3, fill: c, opacity: 0.7 }, p);
    } else if (kind === 'star') {
      mk('path', { d: 'M18 8 Q20 16 28 18 Q20 20 18 28 Q16 20 8 18 Q16 16 18 8Z', fill: c }, p);
      mk('circle', { cx: 44, cy: 42, r: 3, fill: c, opacity: 0.7 }, p);
    } else if (kind === 'drop') {
      mk('path', { d: 'M18 8 Q26 20 18 26 Q10 20 18 8Z', fill: c, opacity: 0.85 }, p);
      mk('path', { d: 'M44 34 Q50 43 44 48 Q38 43 44 34Z', fill: c, opacity: 0.6 }, p);
    } else if (kind === 'wave') {
      mk('path', { d: 'M0 20 Q14 10 28 20 T56 20', fill: 'none', stroke: c, 'stroke-width': 3, 'stroke-linecap': 'round' }, p);
      mk('path', { d: 'M0 46 Q14 36 28 46 T56 46', fill: 'none', stroke: c, 'stroke-width': 3, opacity: 0.6, 'stroke-linecap': 'round' }, p);
    } else {
      mk('circle', { cx: 16, cy: 16, r: 5.5, fill: c, opacity: 0.85 }, p);
      mk('circle', { cx: 44, cy: 42, r: 4, fill: c, opacity: 0.55 }, p);
    }
  }
  function bigNumber(svg, x, y, str, size, fill, stroke, anchor) {
    text(svg, x, y, str, { 'font-family': HAND, 'font-weight': 800, 'font-size': size, 'text-anchor': anchor || 'end', fill, stroke, 'stroke-width': 6.5, 'stroke-linejoin': 'round', 'letter-spacing': -4 });
  }

  /* ---- month illustrations (drawn in the left ~55% of the top half) ---- */
  /* animated group: CSS animation runs only while the page is the one being looked at (.live) */
  function ag(parent, cls, ox, oy, phase) {
    const g = mk('g', { class: 'an ' + cls }, parent);
    g.style.transformOrigin = `${ox.toFixed(0)}px ${oy.toFixed(0)}px`;
    if (phase) g.style.animationDelay = (-phase).toFixed(2) + 's';
    return g;
  }
  const MOTIF = {
    snowman(P, svg, M) {
      P.curve([[60, 792], [220, 774], [420, 790], [660, 770]], { strokeWidth: 3 });
      const body = ag(svg, 'a-bob-s', 330, 780, 0);
      P.circle(330, 628, 300, solid('#fffdf7'), body);
      const head = ag(body, 'a-tilt', 330, 480, 0.4);
      P.circle(330, 404, 206, solid('#fffdf7'), head);
      P.path('M250 350 Q330 236 410 350 Z', solid('#d0625f'), head);
      P.rect(240, 340, 180, 34, solid('#f2e3c6', { strokeWidth: 2.6 }), head);
      const pom = ag(head, 'a-bob', 330, 262, 0.2);
      P.circle(330, 262, 52, solid('#fffdf7', { strokeWidth: 2.4 }), pom);
      P.circle(300, 404, 18, solid(INK, { strokeWidth: 1 }), head);
      P.circle(362, 404, 18, solid(INK, { strokeWidth: 1 }), head);
      P.poly([[330, 426], [330, 446], [404, 440]], solid('#e8955a', { strokeWidth: 2.2 }), head);
      P.path('M246 488 Q330 524 414 488 L418 522 Q330 560 242 522 Z', solid(M.color, { strokeWidth: 2.6 }), body);
      const tail = ag(body, 'a-sway', 384, 518, 0.7);
      P.path('M366 520 L380 612 L414 604 L402 516 Z', solid(M.color, { strokeWidth: 2.6 }), tail);
      [596, 662, 726].forEach((y) => P.circle(330, y, 20, solid(INK, { strokeWidth: 1 }), body));
      const armL = ag(body, 'a-wave-arm', 190, 600, 0);
      P.line(190, 600, 88, 512, { stroke: '#7a5a40', strokeWidth: 5 }, armL);
      P.line(122, 542, 98, 490, { stroke: '#7a5a40', strokeWidth: 4 }, armL);
      P.line(470, 596, 572, 506, { stroke: '#7a5a40', strokeWidth: 5 }, body);
      P.line(540, 534, 582, 488, { stroke: '#7a5a40', strokeWidth: 4 }, body);
      [[110, 150], [560, 180], [620, 380], [90, 380], [520, 640], [160, 280], [420, 130], [250, 560]].forEach(([x, y], i) => flake(P, x, y, 14 + (i % 3) * 5, M.color, ag(svg, 'a-fall', x, y, i * 0.9)));
    },
    lantern(P, svg, M) {
      P.curve([[30, 120], [200, 152], [360, 160], [520, 150], [690, 112]], { strokeWidth: 3 });
      const one = (x, y, w, h, top, ph) => {
        const g = ag(svg, 'a-swing', x, top, ph);
        P.line(x, top, x, y - h / 2 - 22, { strokeWidth: 2.6 }, g);
        P.rect(x - w * 0.23, y - h / 2 - 24, w * 0.46, 28, solid('#e6b64e', { strokeWidth: 2.6 }), g);
        P.ellipse(x, y, w, h, solid('#d65c56'), g);
        const glow = ag(g, 'a-glow', x, y, ph);
        mk('ellipse', { cx: x, cy: y, rx: w * 0.3, ry: h * 0.32, fill: '#ffd27a', opacity: 0.55 }, glow);
        P.ellipse(x, y, w * 0.5, h * 0.98, { strokeWidth: 2.2 }, g);
        P.line(x, y - h / 2 + 4, x, y + h / 2 - 4, { strokeWidth: 2.2 }, g);
        P.rect(x - w * 0.23, y + h / 2 - 4, w * 0.46, 28, solid('#e6b64e', { strokeWidth: 2.6 }), g);
        P.circle(x, y + h / 2 + 40, 22, solid('#e6b64e', { strokeWidth: 2 }), g);
        const t = ag(g, 'a-sway', x, y + h / 2 + 46, ph + 0.5);
        for (let i = -2; i <= 2; i++) P.line(x + i * 6, y + h / 2 + 50, x + i * 10, y + h / 2 + 128, { stroke: '#c94f49', strokeWidth: 2.6, roughness: 0.7 }, t);
      };
      one(230, 420, 250, 220, 148, 0);
      one(500, 360, 186, 166, 152, 1.3);
      [[110, 640], [400, 690], [610, 610], [560, 790]].forEach(([x, y], i) => flower5(P, x, y, 26 + (i % 2) * 6, '#f4b8b4', '#f2c35c', ag(svg, 'a-twinkle', x, y, i * 0.6)));
    },
    blossom(P, svg, M) {
      const tree = ag(svg, 'a-breeze', 50, 780, 0);
      P.curve([[50, 780], [170, 650], [300, 560], [440, 420], [640, 290]], { stroke: '#7a5a40', strokeWidth: 10, roughness: 1.3 }, tree);
      P.curve([[300, 560], [262, 440], [286, 320]], { stroke: '#7a5a40', strokeWidth: 6 }, tree);
      P.curve([[440, 420], [530, 470], [620, 452]], { stroke: '#7a5a40', strokeWidth: 6 }, tree);
      P.curve([[170, 650], [110, 560], [130, 470]], { stroke: '#7a5a40', strokeWidth: 5 }, tree);
      [[640, 288, 78], [440, 416, 64], [286, 318, 70], [530, 470, 52], [130, 468, 58], [350, 520, 46], [210, 640, 50]].forEach(([x, y, r], i) => flower5(P, x, y, r, '#f4bccb', '#f2c35c', ag(tree, 'a-bloom', x, y, i * 0.5)));
      [[600, 370], [380, 610], [230, 470]].forEach(([x, y]) => P.ellipse(x, y, 26, 38, solid('#e99ab0', { strokeWidth: 2 }), tree));
      const r = U.rng(31);
      for (let i = 0; i < 11; i++) {
        const x = 70 + r() * 600, y = 120 + r() * 560;
        const a = ag(svg, 'a-petal', x, y, i * 0.8);
        const g = group(a, `translate(${x} ${y}) rotate(${r() * 180})`);
        P.ellipse(0, 0, 30, 18, solid('#f7c9d4', { strokeWidth: 1.8 }), g);
      }
    },
    umbrella(P, svg, M) {
      cloud(P, 190, 200, 0.95, ag(svg, 'a-drift', 190, 200, 0));
      cloud(P, 520, 150, 0.7, ag(svg, 'a-drift', 520, 150, 3));
      const cx = 350, cy = 520, R = 240;
      const u = ag(svg, 'a-rock', cx, cy + 250, 0);
      let d = `M${cx - R} ${cy} Q${cx - R} ${cy - R * 1.06} ${cx} ${cy - R} Q${cx + R} ${cy - R * 1.06} ${cx + R} ${cy}`;
      const n = 4, step = (2 * R) / n;
      for (let i = 0; i < n; i++) { const x0 = cx + R - i * step; d += ` Q${x0 - step / 2} ${cy - 46} ${x0 - step} ${cy}`; }
      P.path(d + 'Z', solid(M.color), u);
      for (let i = 1; i < n; i++) P.curve([[cx, cy - R + 4], [cx - R + i * step + (i - 2) * 14, cy - R * 0.5], [cx - R + i * step, cy - 4]], { strokeWidth: 2.2 }, u);
      P.line(cx, cy - R, cx, cy - R - 30, { strokeWidth: 5 }, u);
      P.line(cx, cy - 4, cx, cy + 250, { strokeWidth: 6, stroke: '#7a5a40' }, u);
      P.arc(cx - 32, cy + 250, 64, 64, 0, Math.PI, false, { strokeWidth: 6, stroke: '#7a5a40' }, u);
      const r = U.rng(44);
      for (let i = 0, k = 0; i < 40 && k < 24; i++) {
        const x = 50 + r() * 620, y = 270 + r() * 520;
        if (Math.abs(x - cx) < R + 10 && y < cy + 10 && y > cy - R - 20) continue;
        k++;
        P.line(x, y, x - 10, y + 30, { stroke: '#7fa9c9', strokeWidth: 3, roughness: 0.5 }, ag(svg, 'a-rain', x, y, r() * 1.2));
      }
      const pd = ag(svg, 'a-ripple', 350, 830, 0);
      P.ellipse(350, 830, 360, 40, { strokeWidth: 2.4, stroke: '#7fa9c9' }, pd);
    },
    bouquet(P, svg, M) {
      const all = ag(svg, 'a-breeze', 350, 860, 0);
      [[350, 700, 250, 430], [350, 700, 440, 410], [350, 700, 350, 300], [350, 700, 180, 330], [350, 700, 520, 300]].forEach(([x1, y1, x2, y2]) => P.line(x1, y1, x2, y2, { stroke: '#6f9a5d', strokeWidth: 4 }, all));
      leafShape(P, ag(all, 'a-sway', 300, 560, 0.3), 300, 560, 120, -150, '#8fbb7a');
      leafShape(P, ag(all, 'a-sway', 400, 560, 1.1), 400, 560, 120, -30, '#8fbb7a');
      leafShape(P, all, 330, 470, 100, -110, '#9cc788');
      const peony = (x, y, r, col, ph) => {
        const g = ag(all, 'a-bloom', x, y, ph);
        P.circle(x, y, r * 2, solid(col), g);
        P.circle(x + r * 0.06, y - r * 0.04, r * 1.32, solid(mix(col, '#ffffff', 0.35), { strokeWidth: 2.2 }), g);
        P.arc(x, y + r * 0.1, r * 1.3, r * 0.8, Math.PI * 0.1, Math.PI * 0.9, false, { strokeWidth: 2 }, g);
        P.circle(x, y - r * 0.05, r * 0.56, solid(mix(col, '#ffffff', 0.55), { strokeWidth: 2 }), g);
      };
      peony(250, 430, 78, M.color, 0);
      peony(445, 410, 88, '#e9a0b4', 0.9);
      peony(350, 300, 82, '#f0b49b', 1.7);
      flower5(P, 180, 330, 50, '#fffaf0', '#f2c35c', ag(all, 'a-twinkle', 180, 330, 0.4));
      flower5(P, 525, 296, 46, '#fffaf0', '#f2c35c', ag(all, 'a-twinkle', 525, 296, 1.4));
      P.poly([[218, 520], [482, 520], [380, 860], [320, 860]], solid('#ecd5a8'), all);
      P.poly([[218, 520], [482, 520], [350, 640]], { fill: 'rgba(160,120,60,0.35)', fillStyle: 'hachure', hachureGap: 12, strokeWidth: 2.4 }, all);
      const bow = ag(all, 'a-sway', 350, 648, 0.6);
      P.ellipse(306, 648, 84, 46, solid('#d65c56', { strokeWidth: 2.4 }), bow);
      P.ellipse(394, 648, 84, 46, solid('#d65c56', { strokeWidth: 2.4 }), bow);
      P.circle(350, 648, 30, solid('#c94f49', { strokeWidth: 2.2 }), bow);
      P.line(340, 662, 304, 740, { stroke: '#c94f49', strokeWidth: 5 }, bow);
      P.line(360, 662, 392, 744, { stroke: '#c94f49', strokeWidth: 5 }, bow);
    },
    melon(P, svg, M) {
      P.circle(170, 200, 150, solid('#f2c75c'));
      const rays = ag(svg, 'a-spin', 170, 200, 0);
      for (let k = 0; k < 9; k++) { const a = k * 40 * Math.PI / 180; P.line(170 + Math.cos(a) * 98, 200 + Math.sin(a) * 98, 170 + Math.cos(a) * 132, 200 + Math.sin(a) * 132, { strokeWidth: 3.2 }, rays); }
      const sl = ag(svg, 'a-bob-s', 390, 600, 0);
      P.arc(390, 470, 520, 520, 0, Math.PI, true, solid('#6faa63'), sl);
      P.arc(390, 470, 466, 466, 0, Math.PI, true, solid('#f4f2da', { strokeWidth: 2.4 }), sl);
      P.arc(390, 470, 432, 432, 0, Math.PI, true, solid('#e8737a', { strokeWidth: 2.4 }), sl);
      const r = U.rng(66);
      for (let i = 0; i < 11; i++) {
        const a = 0.25 + r() * 2.6, rr = 60 + r() * 130;
        const g = group(sl, `translate(${390 + Math.cos(a) * rr} ${470 + Math.sin(a) * rr}) rotate(${a * 57 + 90})`);
        P.ellipse(0, 0, 14, 24, solid(INK, { strokeWidth: 1 }), g);
      }
      const w = ag(svg, 'a-bob', 590, 680, 1);
      P.poly([[520, 640], [660, 600], [610, 770]], solid('#e8737a', { strokeWidth: 2.6 }), w);
      P.line(612, 772, 666, 598, { stroke: '#6faa63', strokeWidth: 10 }, w);
    },
    boat(P, svg, M) {
      P.circle(540, 190, 160, solid('#f2c75c'));
      const b = ag(svg, 'a-rock', 320, 640, 0);
      P.line(320, 566, 320, 260, { strokeWidth: 5 }, b);
      P.poly([[328, 270], [328, 540], [480, 540]], solid('#fffdf7'), b);
      P.poly([[312, 300], [312, 540], [200, 540]], solid(mix(M.color, '#ffffff', 0.55)), b);
      P.poly([[320, 256], [320, 226], [370, 242]], solid('#d0625f', { strokeWidth: 2 }), ag(b, 'a-flag', 320, 241, 0));
      P.poly([[170, 566], [480, 566], [440, 640], [210, 640]], solid('#c97c5d'), b);
      for (let row = 0; row < 3; row++) {
        const y = 680 + row * 62;
        let d = `M10 ${y}`;
        for (let x = 10; x < 720; x += 64) d += ` Q${x + 32} ${y - 30} ${x + 64} ${y}`;
        P.path(d, { stroke: M.color, strokeWidth: 4, roughness: 0.8 }, ag(svg, 'a-wave', 350, y, row * 0.9));
      }
      [[150, 250], [220, 210], [430, 330]].forEach(([x, y], i) => P.path(`M${x - 26} ${y} Q${x - 12} ${y - 16} ${x} ${y} Q${x + 12} ${y - 16} ${x + 26} ${y}`, { strokeWidth: 3 }, ag(svg, 'a-fly', x, y, i * 1.3)));
    },
    icecream(P, svg, M) {
      const c = ag(svg, 'a-bob-s', 350, 830, 0);
      P.poly([[250, 486], [450, 486], [350, 830]], { fill: '#e2b878', fillStyle: 'cross-hatch', hachureGap: 18, fillWeight: 2, strokeWidth: 3 }, c);
      P.circle(290, 440, 190, solid('#f4b6c4'), c);
      P.circle(410, 440, 190, solid('#a9dcc4'), c);
      P.circle(350, 330, 196, solid('#f7dc8a'), c);
      const ch = ag(c, 'a-sway', 350, 220, 0.5);
      P.circle(350, 196, 54, solid('#d65c56', { strokeWidth: 2.4 }), ch);
      P.curve([[350, 172], [372, 128], [402, 112]], { strokeWidth: 3 }, ch);
      const r = U.rng(12);
      const cols = ['#d65c56', '#5f9ecb', '#6faa63', '#ffffff'];
      for (let i = 0; i < 14; i++) {
        const a = r() * Math.PI * 2, rr = r() * 70;
        const x = 350 + Math.cos(a) * rr, y = 330 + Math.sin(a) * rr * 0.8;
        const ang = r() * Math.PI;
        P.line(x - Math.cos(ang) * 11, y - Math.sin(ang) * 11, x + Math.cos(ang) * 11, y + Math.sin(ang) * 11, { stroke: cols[i % 4], strokeWidth: 5, roughness: 0.3 }, c);
      }
      [[120, 220, 26], [580, 260, 22], [600, 600, 30], [120, 620, 20], [480, 130, 16]].forEach(([x, y, s], i) => star4(P, x, y, s, M.color, ag(svg, 'a-twinkle', x, y, i * 0.7)));
    },
    leaves(P, svg, M) {
      const cols = ['#d17f47', '#e2a647', '#c4583f', '#b98a4f', '#e8b85a'];
      [[110, 200, 150, 30], [380, 150, 130, 70], [250, 380, 170, -20], [480, 380, 140, 120], [130, 560, 140, 60], [390, 600, 160, -60], [560, 720, 120, 20], [230, 760, 120, 150]].forEach(([x, y, l, a], i) => leafShape(P, ag(svg, i % 2 ? 'a-flutter' : 'a-flutter2', x, y, i * 0.7), x, y, l, a, cols[i % cols.length]));
      const p = ag(svg, 'a-bob', 470, 520, 0.8);
      const g = group(p, 'translate(470 520) rotate(-35)');
      P.rect(0, -18, 230, 36, solid('#f2c75c'), g);
      P.rect(230, -18, 32, 36, solid('#f4b6c4'), g);
      P.poly([[0, -18], [-52, 0], [0, 18]], solid('#f0d9b5'), g);
      P.poly([[-36, -6], [-52, 0], [-36, 6]], solid(INK, { strokeWidth: 1 }), g);
    },
    moon(P, svg, M) {
      const cx = 290, cy = 340, R = 190;
      const halo = ag(svg, 'a-glow', cx, cy, 0);
      mk('circle', { cx: cx - 40, cy, r: R * 1.15, fill: '#fbe9b5', opacity: 0.45 }, halo);
      const mn = ag(svg, 'a-bob', cx, cy, 0.5);
      P.path(`M${cx} ${cy - R} A${R} ${R} 0 1 0 ${cx} ${cy + R} A${R * 0.74} ${R} 0 1 1 ${cx} ${cy - R}Z`, solid('#f1cf6e'), mn);
      [[520, 170, 30], [600, 330, 22], [460, 300, 16], [120, 140, 18], [560, 520, 20]].forEach(([x, y, s], i) => star4(P, x, y, s, M.color, ag(svg, 'a-twinkle', x, y, i * 0.55)));
      const mx = 430, my = 690, mr = 120;
      let d = '';
      for (let k = 0; k <= 16; k++) {
        const a = k / 16 * Math.PI * 2, a2 = (k + 0.5) / 16 * Math.PI * 2;
        const x = mx + Math.cos(a) * mr, y = my + Math.sin(a) * mr;
        d += (k === 0 ? `M${x} ${y}` : ` Q${mx + Math.cos(a2 - Math.PI / 8) * (mr + 18)} ${my + Math.sin(a2 - Math.PI / 8) * (mr + 18)} ${x} ${y}`);
      }
      P.path(d + 'Z', solid('#d9a35a'));
      P.circle(mx, my, mr * 1.3, { strokeWidth: 2.4 });
      P.path(`M${mx - 40} ${my} Q${mx} ${my - 50} ${mx + 40} ${my} Q${mx} ${my + 50} ${mx - 40} ${my}`, { strokeWidth: 2.4 });
      const r = U.rng(9);
      for (let i = 0; i < 14; i++) {
        const x = 90 + r() * 240, y = 600 + r() * 220;
        const g = ag(svg, i % 3 ? 'a-twinkle' : 'a-fall', x, y, i * 0.4);
        for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; mk('circle', { cx: x + Math.cos(a) * 7, cy: y + Math.sin(a) * 7, r: 6, fill: '#f0b440' }, g); }
      }
    },
    persimmon(P, svg, M) {
      P.curve([[40, 120], [200, 150], [380, 140], [560, 170], [690, 150]], { stroke: '#7a5a40', strokeWidth: 9 });
      const fruit = (x, y, d, col, ph) => {
        const g = ag(svg, 'a-swing', x, 150, ph);
        P.line(x, 150, x, y - d / 2, { stroke: '#7a5a40', strokeWidth: 3 }, g);
        P.circle(x, y, d, solid(col), g);
        P.poly([[x, y - d / 2 - 14], [x + 34, y - d / 2 + 6], [x + 6, y - d / 2 + 4], [x - 10, y - d / 2 + 26], [x - 8, y - d / 2 + 2], [x - 36, y - d / 2 + 4]], solid('#6f9a5d', { strokeWidth: 2.2 }), g);
        P.arc(x - d * 0.18, y - d * 0.16, d * 0.36, d * 0.36, Math.PI * 1.1, Math.PI * 1.5, false, { stroke: '#fff5e8', strokeWidth: 5, roughness: 0.4 }, g);
      };
      fruit(180, 400, 190, '#e38a4f', 0);
      fruit(420, 470, 220, M.color, 1.1);
      fruit(600, 360, 150, '#eba05a', 2);
      leafShape(P, ag(svg, 'a-sway', 260, 160, 0.3), 260, 160, 120, 20, '#8fbb7a');
      leafShape(P, ag(svg, 'a-sway', 520, 168, 1.2), 520, 168, 110, 150, '#8fbb7a');
      const f = ag(svg, 'a-flutter', 200, 700, 0.6);
      const g = group(f, 'translate(200 700) rotate(-18)');
      P.poly([[0, -80], [22, -30], [72, -48], [50, 0], [86, 22], [30, 30], [36, 80], [0, 46], [-36, 80], [-30, 30], [-86, 22], [-50, 0], [-72, -48], [-22, -30]], solid('#d65c56'), g);
      P.line(0, 46, 0, 120, { strokeWidth: 3 }, g);
    },
    tree(P, svg, M) {
      const t = ag(svg, 'a-breeze', 350, 776, 0);
      P.poly([[350, 170], [226, 380], [474, 380]], solid(M.color), t);
      P.poly([[350, 270], [190, 520], [510, 520]], solid(M.color), t);
      P.poly([[350, 390], [150, 690], [550, 690]], solid(M.color), t);
      P.rect(318, 690, 64, 86, solid('#8a6447'), t);
      const st = [];
      for (let k = 0; k < 10; k++) { const a = (k * 36 - 90) * Math.PI / 180, r = k % 2 ? 22 : 52; st.push([350 + Math.cos(a) * r, 156 + Math.sin(a) * r]); }
      const sg = ag(t, 'a-twinkle', 350, 156, 0);
      mk('circle', { cx: 350, cy: 156, r: 70, fill: '#ffe39a', opacity: 0.5 }, sg);
      P.poly(st, solid('#f2c75c'), sg);
      [[300, 350, '#d65c56'], [400, 330, '#f2c75c'], [260, 480, '#f2c75c'], [420, 470, '#d65c56'], [350, 560, '#fffdf7'], [230, 640, '#d65c56'], [470, 630, '#f2c75c'], [350, 440, '#d65c56']].forEach(([x, y, c], i) => P.circle(x, y, 34, solid(c, { strokeWidth: 2.2 }), ag(t, 'a-blink', x, y, i * 0.45)));
      P.curve([[250, 400], [350, 430], [450, 398]], { stroke: '#fffdf7', strokeWidth: 5 }, t);
      P.curve([[210, 560], [350, 600], [490, 556]], { stroke: '#fffdf7', strokeWidth: 5 }, t);
      const gift = ag(svg, 'a-hop', 590, 810, 0.8);
      P.rect(520, 700, 140, 110, solid('#e8a3b5'), gift);
      P.rect(578, 700, 24, 110, solid('#d65c56', { strokeWidth: 2 }), gift);
      P.ellipse(560, 690, 70, 40, solid('#d65c56', { strokeWidth: 2.2 }), gift);
      P.ellipse(620, 690, 70, 40, solid('#d65c56', { strokeWidth: 2.2 }), gift);
      [[100, 160], [600, 200], [620, 420], [90, 460], [110, 640], [470, 120]].forEach(([x, y], i) => flake(P, x, y, 14, mix(M.color, '#ffffff', 0.3), ag(svg, 'a-fall', x, y, i * 1.1)));
    }
  };

  function sprinkle(P, M, seed, svg) {
    const r = U.rng(seed);
    const spots = [[730, 110], [1150, 470], [740, 720], [1110, 800], [900, 780], [690, 420]];
    spots.forEach(([x, y], i) => {
      const jx = x + (r() - 0.5) * 40, jy = y + (r() - 0.5) * 40;
      const g = ag(svg, i % 3 === 0 ? 'a-twinkle' : 'a-bob', jx, jy, i * 0.7);
      if (i % 3 === 0) star4(P, jx, jy, 16 + r() * 10, M.color, g);
      else P.circle(jx, jy, 12 + r() * 8, solid(mix(M.color, '#ffffff', 0.25), { stroke: 'none' }), g);
    });
  }

  function monthTop(m) {
    const M = MONTHS[m - 1];
    const svg = newSvg();
    const P = pen(svg, 1000 + m * 97);
    patternDef(svg, 'pat-m' + m, M.pat, M.color, M.tint);
    MOTIF[M.motif](P, svg, M);
    bigNumber(ag(svg, 'a-float', 960, 300, 0), 1130, 410, U.pad(m), 330, `url(#pat-m${m})`, M.color);
    text(ag(svg, 'a-float', 960, 560, 1.6), 1124, 610, M.en, { 'font-family': HAND, 'font-weight': 500, 'font-size': 152, 'text-anchor': 'end', fill: M.color });
    P.curve([[760, 650], [860, 640], [960, 652], [1060, 638], [1120, 646]], { stroke: M.color, strokeWidth: 4, roughness: 0.9 });
    sprinkle(P, M, 77 + m, svg);
    return svg;
  }

  function monthBottom(m, year) {
    const M = MONTHS[m - 1];
    const svg = newSvg();
    const P = pen(svg, 5000 + m * 131);
    const first = U.firstWeekdayMon(year, m), days = U.daysInMonth(year, m);
    const rows = Math.ceil((first + days) / 7);
    const { x0, x1, y0, y1 } = GRID;
    const cw = (x1 - x0) / 7, ch = (y1 - y0) / rows;
    ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'].forEach((w, i) => text(svg, x0 + cw * i + cw / 2, 92, w, { 'font-family': HAND, 'font-weight': 500, 'font-size': 38, 'text-anchor': 'middle', fill: i >= 5 ? M.color : SOFT }));
    const lo = { strokeWidth: 2.6, roughness: 0.8, bowing: 0.5, disableMultiStroke: true };
    for (let r = 0; r <= rows; r++) P.line(x0 - 6, y0 + ch * r + (r % 2 ? 2 : -1), x1 + 6, y0 + ch * r + (r % 2 ? -1 : 2), lo);
    for (let c = 0; c <= 7; c++) P.line(x0 + cw * c + (c % 2 ? 2 : -1), y0 - 6, x0 + cw * c + (c % 2 ? -2 : 1), y1 + 6, lo);
    // a doodle in a couple of the empty cells before the 1st and after the last day
    const empties = [];
    for (let i = 0; i < first; i++) empties.push(i);
    for (let i = first + days; i < rows * 7; i++) empties.push(i);
    const r = U.rng(900 + m);
    empties.filter((_, k) => k % 2 === 0).slice(0, 3).forEach((i, k) => {
      const cx = x0 + (i % 7 + 0.5) * cw, cy = y0 + (Math.floor(i / 7) + 0.5) * ch;
      if (k % 2 === 0) {
        const g = group(svg, `translate(${cx - 40} ${cy + 46}) rotate(-58)`);
        P.line(0, 0, 112, 0, { stroke: '#6f9a5d', strokeWidth: 3 }, g);
        for (let j = 0; j < 3; j++) {
          const lg = group(g, `translate(${26 + j * 30} 0) rotate(${j % 2 ? 40 : -40})`);
          P.path('M0 0 Q20 -14 40 0 Q20 14 0 0Z', solid('#8fbb7a', { strokeWidth: 2 }), lg);
        }
      } else {
        star4(P, cx, cy, 26 + r() * 8, M.color);
      }
    });
    return svg;
  }

  function coverArt(book) {
    const year = book.year || CFG.year;
    const svg = newSvg();
    const P = pen(svg, 77);
    mk('rect', { x: 0, y: 0, width: W, height: H, fill: '#ecd08a' }, svg);
    P.rect(-30, -30, W + 60, H + 60, { fill: 'rgba(150,110,40,0.10)', fillStyle: 'hachure', hachureGap: 13, hachureAngle: -38, fillWeight: 1.4, stroke: 'none', roughness: 1.6 });
    const g = group(svg, 'rotate(-2.2 600 430)');
    P.rect(290, 214, 620, 420, solid('#fbf6ec', { strokeWidth: 3.2 }), g);
    patternDef(svg, 'pat-cover', 'flower', '#dd7f99', '#fbe3ea');
    bigNumber(g, 600, 432, String(year), 190, 'url(#pat-cover)', '#dd7f99', 'middle');
    text(g, 600, 548, book.title || '我们的一年', { 'font-size': 72, 'text-anchor': 'middle' });
    tape(svg, 322, 230, -30, '#e8a3b5', 170, 50);
    tape(svg, 880, 626, -26, '#9cc3dd', 170, 50);
    if (book.subtitle) text(svg, 600, 760, book.subtitle, { 'font-size': 46, 'text-anchor': 'middle', fill: '#6b5a3e' });
    [[150, 170, 30], [1060, 210, 24], [1080, 720, 30], [130, 690, 22]].forEach(([x, y, s], i) => star4(P, x, y, s, '#fbf6ec', ag(svg, 'a-twinkle', x, y, i * 0.8)));
    flower5(P, 1000, 360, 46, '#fbf6ec', '#dd7f99', ag(svg, 'a-spin-s', 1000, 360, 0));
    flower5(P, 200, 440, 38, '#fbf6ec', '#6f93bf', ag(svg, 'a-spin-s', 200, 440, 3));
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
    const P = pen(svg, 333);
    text(svg, 96, 196, '这一年', { 'font-size': 100 });
    patternDef(svg, 'pat-end', 'star', '#d99f32', '#fbefd3');
    bigNumber(svg, 1124, 214, String(year), 170, 'url(#pat-end)', '#d99f32');
    const lines = st.total
      ? [`一起贴下了 ${st.total} 张照片`, st.days ? `记下了 ${st.days} 个日子` : '每一张都是好日子', st.busy ? `最热闹的是 ${st.busy} 月，有 ${st.busyN} 张` : '']
      : ['照片还没有贴上来', '翻回去，一格一格把日子填满吧', ''];
    const cols = ['#dd7f99', '#6faa63', '#4f8fc2'];
    lines.filter(Boolean).forEach((l, i) => {
      P.circle(122, 372 + i * 140, 34, solid(cols[i], { strokeWidth: 2.2 }));
      text(svg, 170, 390 + i * 140, l, { 'font-size': 60 });
    });
    const hx = 1010, hy = 720;
    P.path(`M${hx} ${hy + 70} C${hx - 120} ${hy - 10} ${hx - 70} ${hy - 110} ${hx} ${hy - 40} C${hx + 70} ${hy - 110} ${hx + 120} ${hy - 10} ${hx} ${hy + 70}Z`, solid('#e8737a'), ag(svg, 'a-beat', hx, hy, 0));
    star4(P, 900, 600, 24, '#d99f32', ag(svg, 'a-twinkle', 900, 600, 0));
    star4(P, 1120, 560, 18, '#d99f32', ag(svg, 'a-twinkle', 1120, 560, 1));
    return svg;
  }

  function endBottom() {
    const svg = newSvg();
    const P = pen(svg, 444);
    text(svg, 104, 124, '写给你们', { 'font-size': 66 });
    for (let y = 200, i = 0; y < 850; y += 64, i++) P.line(104, y + (i % 2), 1096, y - (i % 2), { stroke: 'rgba(63,53,44,0.2)', strokeWidth: 2, roughness: 0.5, disableMultiStroke: true });
    const g = group(svg, 'translate(1000 92) rotate(8)');
    P.rect(-70, -44, 140, 92, solid('#fbe3ea', { strokeWidth: 2.6 }), g);
    P.poly([[-70, -44], [0, 10], [70, -44]], { strokeWidth: 2.6 }, g);
    P.path('M0 -4 C-24 -30 -40 -6 0 22 C40 -6 24 -30 0 -4Z', solid('#e8737a', { strokeWidth: 1.6 }), g);
    return svg;
  }

  function backTop(book) {
    const year = (book.year || CFG.year) + 1;
    const svg = newSvg();
    const P = pen(svg, 555);
    patternDef(svg, 'pat-back', 'dot', '#4f8fc2', '#ddeaf6');
    bigNumber(svg, 600, 470, String(year), 230, 'url(#pat-back)', '#4f8fc2', 'middle');
    text(svg, 600, 620, '明年，也一起', { 'font-size': 70, 'text-anchor': 'middle' });
    P.ellipse(600, 380, 820, 330, { stroke: '#4f8fc2', strokeWidth: 3, roughness: 1.6 });
    [[220, 200, 28], [980, 180, 24], [1020, 640, 30], [180, 660, 22]].forEach(([x, y, s], i) => star4(P, x, y, s, '#d99f32', ag(svg, 'a-twinkle', x, y, i * 0.7)));
    return svg;
  }

  function backBottom() {
    const svg = newSvg();
    const P = pen(svg, 666);
    mk('rect', { x: 0, y: 0, width: W, height: H, fill: '#ecd08a' }, svg);
    P.rect(-30, -30, W + 60, H + 60, { fill: 'rgba(150,110,40,0.10)', fillStyle: 'hachure', hachureGap: 13, hachureAngle: -38, fillWeight: 1.4, stroke: 'none', roughness: 1.6 });
    const g = group(svg, 'rotate(-10 600 330)');
    P.circle(600, 330, 250, { stroke: '#c4584c', strokeWidth: 5, roughness: 1.2 }, g);
    P.circle(600, 330, 212, { stroke: '#c4584c', strokeWidth: 2.6, roughness: 1.2 }, g);
    text(g, 600, 372, '完', { 'font-size': 120, 'text-anchor': 'middle', fill: '#c4584c' });
    return svg;
  }

  const cache = new Map();
  function cached(key, make) {
    if (!cache.has(key)) cache.set(key, make());
    return cache.get(key).cloneNode(true);
  }

  /* returns an <svg> of the default art for page p, half 'top' | 'bottom' */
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
