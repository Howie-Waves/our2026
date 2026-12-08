#!/usr/bin/env node
/*
 * 翻翻书服务器 —— 不需要安装任何依赖，只要有 Node.js 16 或更新版本。
 * 启动：node server.js
 * 打开：http://你的服务器地址:8080        （朋友们看的）
 *       http://你的服务器地址:8080/?edit  （你自己贴照片，需要密码）
 * 端口和编辑密码在 config.json 里。
 */
'use strict';
const http = require('http');
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const crypto = require('crypto');
const zlib = require('zlib');
const os = require('os');

const ROOT = __dirname;
const PUB = path.join(ROOT, 'public');
const DATA = path.join(ROOT, 'data');
const PHOTOS = path.join(DATA, 'photos');
const BACKUPS = path.join(DATA, 'backups');
const BOOK = path.join(DATA, 'book.json');
const CONFIG = path.join(ROOT, 'config.json');
const VERSION = '1.1.0';

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
  '.woff': 'font/woff', '.ttf': 'font/ttf', '.txt': 'text/plain; charset=utf-8', '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.aac': 'audio/aac', '.ogg': 'audio/ogg', '.flac': 'audio/flac'
};

/* ---------- config (hot-reloads openEdit / password when config.json changes) ---------- */
let cfgMtime = 0;
let cfg = {};
let pwHash = Buffer.alloc(32);

function loadConfig(initial) {
  let next = {};
  try {
    const st = fs.statSync(CONFIG);
    if (!initial && st.mtimeMs === cfgMtime) return cfg;
    cfgMtime = st.mtimeMs;
    next = JSON.parse(fs.readFileSync(CONFIG, 'utf8'));
  } catch (e) {
    if (!initial && cfg.port) return cfg;
  }
  let changed = false;
  if (!next.port) { next.port = 8080; changed = true; }
  if (!next.host) { next.host = '0.0.0.0'; changed = true; }
  if (typeof next.openEdit !== 'boolean') { next.openEdit = true; changed = true; }
  if (!next.password || String(next.password).trim() === '' || next.password === '改成你自己的密码') {
    next.password = crypto.randomBytes(4).toString('hex');
    changed = true;
    console.log('\n  已经为你生成了一个编辑密码：' + next.password + '（保存在 config.json 里，可以改）\n');
  }
  if (changed) {
    fs.writeFileSync(CONFIG, JSON.stringify(next, null, 2) + '\n');
    try { cfgMtime = fs.statSync(CONFIG).mtimeMs; } catch (e) { /* ignore */ }
  }
  if (process.env.PORT) next.port = +process.env.PORT;
  if (process.env.EDIT_PASSWORD) next.password = process.env.EDIT_PASSWORD;
  if (process.env.OPEN_EDIT != null) next.openEdit = process.env.OPEN_EDIT !== '0' && process.env.OPEN_EDIT !== 'false';
  cfg = next;
  pwHash = crypto.createHash('sha256').update(String(cfg.password)).digest();
  return cfg;
}
loadConfig(true);

for (const d of [DATA, PHOTOS, BACKUPS]) fs.mkdirSync(d, { recursive: true });
if (!fs.existsSync(BOOK)) fs.writeFileSync(BOOK, JSON.stringify({ version: 1, pages: {} }));

/* ---------- helpers ---------- */
function send(res, code, body, headers) {
  res.writeHead(code, Object.assign({ 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' }, headers || {}));
  res.end(body);
}
function json(res, code, obj) {
  send(res, code, JSON.stringify(obj), { 'Content-Type': 'application/json; charset=utf-8' });
}
function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(Object.assign(new Error('too large'), { code: 413 })); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
function sniff(buf) {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.length > 8 && buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf.length > 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  if (buf.length > 6 && buf.toString('ascii', 0, 3) === 'GIF') return 'gif';
  if (buf.length > 12 && buf.toString('ascii', 4, 8) === 'ftyp') return 'mp4';
  if (buf.length > 4 && buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return 'webm';
  return null;
}
function stamp() {
  const d = new Date(), p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`;
}
async function writeAtomic(file, text) {
  const tmp = file + '.tmp-' + process.pid;
  await fsp.writeFile(tmp, text);
  await fsp.rename(tmp, file);
}

/* ---------- password checks with a simple lockout ---------- */
const fails = new Map();
function clientIp(req) {
  const xf = req.headers['x-forwarded-for'];
  return (xf ? String(xf).split(',')[0] : req.socket.remoteAddress || '').trim();
}
function lockedOut(ip) {
  const f = fails.get(ip);
  if (!f) return false;
  if (Date.now() - f.t > 10 * 60 * 1000) { fails.delete(ip); return false; }
  return f.n >= 10;
}
function noteFail(ip) {
  const f = fails.get(ip) || { n: 0, t: Date.now() };
  f.n++; f.t = Date.now();
  fails.set(ip, f);
}
function passwordOk(req) {
  let given = req.headers['x-edit-password'] || '';
  try { given = decodeURIComponent(given); } catch (e) { /* keep raw */ }
  const h = crypto.createHash('sha256').update(String(given)).digest();
  return given.length > 0 && crypto.timingSafeEqual(h, pwHash);
}

/* ---------- backups: keep a copy of book.json at most every 10 minutes, newest 60 ---------- */
let lastBackup = 0;
async function backup() {
  if (Date.now() - lastBackup < 10 * 60 * 1000) return;
  try {
    await fsp.copyFile(BOOK, path.join(BACKUPS, `book-${stamp()}.json`));
    lastBackup = Date.now();
    const files = (await fsp.readdir(BACKUPS)).filter((f) => /^book-.*\.json$/.test(f)).sort();
    for (const f of files.slice(0, Math.max(0, files.length - 60))) await fsp.unlink(path.join(BACKUPS, f)).catch(() => {});
  } catch (e) { console.error('备份失败：', e.message); }
}

/* ---------- API ---------- */
async function mergeBookSave(incoming) {
  const touchedPages = Array.isArray(incoming._touchedPages) ? incoming._touchedPages : null;
  const touchedMeta = !!incoming._touchedMeta;
  const knownIds = Array.isArray(incoming._knownIds) ? new Set(incoming._knownIds) : null;
  const clean = Object.assign({}, incoming);
  delete clean._touchedPages;
  delete clean._touchedMeta;
  delete clean._knownIds;
  if (!touchedPages) return clean;
  let disk = null;
  try { disk = JSON.parse(await fsp.readFile(BOOK, 'utf8')); } catch (e) { /* use clean */ }
  if (!disk || typeof disk !== 'object' || typeof disk.pages !== 'object') return clean;
  if (touchedMeta) {
    for (const k of ['version', 'year', 'title', 'subtitle', 'letter', 'signature', 'desk', 'rings']) {
      if (k in clean) disk[k] = clean[k];
    }
  }
  disk.rsvpYes = Math.max(Number(disk.rsvpYes) || 0, Number(clean.rsvpYes) || 0);
  for (const pid of touchedPages) {
    const nextPg = clean.pages[pid];
    if (!nextPg || typeof nextPg !== 'object') continue;
    const prevPg = disk.pages[pid];
    if (prevPg && Array.isArray(prevPg.stickers) && Array.isArray(nextPg.stickers)) {
      const prevById = new Map(prevPg.stickers.filter((s) => s && s.id).map((s) => [s.id, s]));
      for (const s of nextPg.stickers) {
        if (!s || !s.id) continue;
        const old = prevById.get(s.id);
        if (!old) continue;
        if (typeof old.likes === 'number') s.likes = Math.max(old.likes, Number(s.likes) || 0);
        if (Array.isArray(old.notes) && old.notes.length) {
          const curNotes = Array.isArray(s.notes) ? s.notes : [];
          const seen = new Set(curNotes.map((n) => n && n.id).filter(Boolean));
          const mergedNotes = curNotes.slice();
          for (const n of old.notes) {
            if (n && n.id && !seen.has(n.id)) mergedNotes.push(n);
          }
          s.notes = mergedNotes;
        }
      }
      if (knownIds) {
        const curIds = new Set(nextPg.stickers.map((s) => s && s.id).filter(Boolean));
        const concurrent = prevPg.stickers.filter((s) => s && s.id && !knownIds.has(s.id) && !curIds.has(s.id));
        if (concurrent.length) nextPg.stickers = nextPg.stickers.concat(concurrent);
      }
    }
    disk.pages[pid] = nextPg;
  }
  return disk;
}

async function api(req, res, p, url) {
  const curCfg = loadConfig(false);
  const isOpen = curCfg.openEdit !== false;
  if (p === '/api/ping') return json(res, 200, { flipbook: true, version: VERSION, openEdit: isOpen });
  if (p === '/api/custom') {
    let names = [];
    try { names = (await fsp.readdir(path.join(PUB, 'custom'))).filter((n) => !n.startsWith('.')).sort((a, b) => a.localeCompare(b, 'zh')); } catch (e) { /* no folder */ }
    const url = (n) => 'custom/' + encodeURIComponent(n);
    return json(res, 200, {
      music: names.filter((n) => /\.(mp3|wav|m4a|aac|ogg|flac)$/i.test(n)).map(url),
      desk: (names.filter((n) => /\.(jpe?g|png|webp)$/i.test(n)).map(url))[0] || null
    });
  }
  if (req.method !== 'POST') return json(res, 405, { error: 'method' });

  if (p === '/api/like') {
    let body;
    try { body = await readBody(req, 16 * 1024); } catch (e) { return json(res, e.code || 400, { error: 'body' }); }
    let payload;
    try { payload = JSON.parse(body.toString('utf8')); } catch (e) { return json(res, 400, { error: 'json' }); }
    const pid = String(payload.pageId || '');
    const sid = String(payload.stickerId || '');
    const delta = payload.delta === -1 ? -1 : 1;
    let disk;
    try { disk = JSON.parse(await fsp.readFile(BOOK, 'utf8')); } catch (e) { return json(res, 500, { error: 'read' }); }
    const pg = disk && disk.pages && disk.pages[pid];
    const st = pg && Array.isArray(pg.stickers) && pg.stickers.find((s) => s && s.id === sid);
    if (!st) return json(res, 404, { error: 'not_found' });
    st.likes = Math.max(0, (Number(st.likes) || 0) + delta);
    await writeAtomic(BOOK, JSON.stringify(disk));
    return json(res, 200, { ok: true, likes: st.likes });
  }

  if (p === '/api/rsvp') {
    let body;
    try { body = await readBody(req, 8 * 1024); } catch (e) { return json(res, e.code || 400, { error: 'body' }); }
    void body;
    let disk;
    try { disk = JSON.parse(await fsp.readFile(BOOK, 'utf8')); } catch (e) { return json(res, 500, { error: 'read' }); }
    disk.rsvpYes = Math.max(0, Number(disk.rsvpYes) || 0) + 1;
    await writeAtomic(BOOK, JSON.stringify(disk));
    return json(res, 200, { ok: true, rsvpYes: disk.rsvpYes });
  }

  if (!isOpen) {
    const ip = clientIp(req);
    if (lockedOut(ip)) return json(res, 429, { error: 'locked', message: '密码错误次数太多，请过 10 分钟再试' });
    if (!passwordOk(req)) {
      noteFail(ip);
      await new Promise((r) => setTimeout(r, 400));
      return json(res, 401, { error: 'password', message: '编辑权限已关闭，请输入管理员密码' });
    }
    fails.delete(ip);
  }
  if (p === '/api/login') return json(res, 200, { ok: true, openEdit: isOpen });

  if (p === '/api/save') {
    let body;
    try { body = await readBody(req, 8 * 1024 * 1024); } catch (e) { return json(res, e.code || 400, { error: 'body' }); }
    let data;
    try { data = JSON.parse(body.toString('utf8')); } catch (e) { return json(res, 400, { error: 'json' }); }
    if (!data || typeof data !== 'object' || typeof data.pages !== 'object') return json(res, 400, { error: 'shape' });
    const merged = await mergeBookSave(data);
    await backup();
    await writeAtomic(BOOK, JSON.stringify(merged));
    return json(res, 200, { ok: true, savedAt: Date.now(), book: merged });
  }

  if (p === '/api/upload') {
    let body;
    try { body = await readBody(req, 40 * 1024 * 1024); } catch (e) { return json(res, e.code || 400, { error: 'too_large', message: '图片太大了' }); }
    const kind = sniff(body);
    if (!kind) return json(res, 415, { error: 'type', message: '只能放 JPG、PNG、WebP、GIF 图片或 MP4、WebM 视频' });
    const name = `${stamp()}-${crypto.randomBytes(6).toString('hex')}.${kind}`;
    await fsp.writeFile(path.join(PHOTOS, name), body);
    return json(res, 200, { ok: true, url: 'data/photos/' + name });
  }
  void url;
  return json(res, 404, { error: 'not_found' });
}

/* ---------- static files ---------- */
const gzCache = new Map();
async function serveFile(req, res, file, cacheControl) {
  let st;
  try { st = await fsp.stat(file); } catch (e) { return send(res, 404, '找不到这个文件'); }
  if (st.isDirectory()) {
    file = path.join(file, 'index.html');
    try { st = await fsp.stat(file); } catch (e) { return send(res, 404, '找不到这个文件'); }
  }
  const ext = path.extname(file).toLowerCase();
  const type = MIME[ext] || 'application/octet-stream';
  const etag = `W/"${st.size.toString(16)}-${Math.floor(st.mtimeMs).toString(16)}"`;
  const headers = { 'Content-Type': type, 'Cache-Control': cacheControl, ETag: etag, 'X-Content-Type-Options': 'nosniff' };
  if (req.headers['if-none-match'] === etag) { res.writeHead(304, headers); return res.end(); }
  const compressible = /^(text\/|application\/json|image\/svg)/.test(type) && st.size > 1024;
  if (compressible && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
    const key = file + etag;
    let gz = gzCache.get(key);
    if (!gz) {
      gz = zlib.gzipSync(await fsp.readFile(file));
      if (gzCache.size > 200) gzCache.clear();
      gzCache.set(key, gz);
    }
    Object.assign(headers, { 'Content-Encoding': 'gzip', 'Content-Length': gz.length, Vary: 'Accept-Encoding' });
    res.writeHead(200, headers);
    return res.end(req.method === 'HEAD' ? undefined : gz);
  }
  headers['Accept-Ranges'] = 'bytes';
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
  if (range && st.size > 0) {
    let start = range[1] === '' ? st.size - (+range[2] || 0) : +range[1];
    let end = range[1] !== '' && range[2] !== '' ? +range[2] : st.size - 1;
    start = Math.max(0, start); end = Math.min(st.size - 1, end);
    if (start > end) { res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }); return res.end(); }
    Object.assign(headers, { 'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Content-Length': end - start + 1 });
    res.writeHead(206, headers);
    if (req.method === 'HEAD') return res.end();
    return fs.createReadStream(file, { start, end }).on('error', () => res.destroy()).pipe(res);
  }
  headers['Content-Length'] = st.size;
  res.writeHead(200, headers);
  if (req.method === 'HEAD') return res.end();
  fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    let p;
    try { p = decodeURIComponent(url.pathname); } catch (e) { return send(res, 400, 'bad url'); }
    if (p.includes('\0')) return send(res, 400, 'bad url');
    if (p.startsWith('/api/')) return await api(req, res, p, url);
    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'method not allowed');
    if (p.startsWith('/data/')) {
      const rel = p.slice('/data/'.length);
      if (rel === 'book.json') return serveFile(req, res, BOOK, 'no-cache');
      if (/^photos\/[\w.-]+$/.test(rel)) return serveFile(req, res, path.join(DATA, rel), 'public, max-age=31536000, immutable');
      return send(res, 404, '找不到这个文件');
    }
    if (p === '/') p = '/index.html';
    const file = path.normalize(path.join(PUB, p));
    if (!file.startsWith(PUB + path.sep)) return send(res, 404, '找不到这个文件');
    const cc = file.includes(path.sep + 'custom' + path.sep) ? 'no-cache' : /\.(woff2?|ttf)$/.test(file) || file.includes(path.sep + 'vendor' + path.sep) ? 'public, max-age=2592000'
      : /\.(png|jpe?g|webp|gif|svg)$/.test(file) ? 'public, max-age=604800' : 'no-cache';
    return serveFile(req, res, file, cc);
  } catch (e) {
    console.error(e);
    if (!res.headersSent) send(res, 500, '服务器出错了');
    else res.destroy();
  }
});

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') console.error(`\n  端口 ${cfg.port} 已经被占用了。请在 config.json 里把 "port" 改成别的数字（比如 8081），再启动一次。\n`);
  else console.error(e);
  process.exit(1);
});

server.listen(cfg.port, cfg.host, () => {
  const ips = [];
  for (const list of Object.values(os.networkInterfaces())) for (const a of list || []) if (a.family === 'IPv4' && !a.internal) ips.push(a.address);
  console.log('\n  翻翻书已经启动了 ✿');
  console.log(`  本机打开：   http://localhost:${cfg.port}`);
  ips.slice(0, 3).forEach((ip) => console.log(`  局域网打开： http://${ip}:${cfg.port}`));
  console.log(`  贴照片权限： ${cfg.openEdit !== false ? '公开开放中（所有人打开即可贴照片；在 config.json 设 "openEdit": false 可随时关闭）' : '已关闭公开贴图（仅 /?edit 凭密码可编辑）'}`);
  console.log('  按 Ctrl + C 可以停止。\n');
});
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { server.close(); process.exit(0); });
