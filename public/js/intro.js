/* Cinematic 12-Second 2-Act Opening Sequence (zero-interaction auto-start):
   - Act 1 (0.0s - 6.8s): 3D Memory Corridor (framed murals gliding past on left & right walls as camera moves forward)
   - Act 2 (6.2s - 12.0s): Diagonal 35mm Cinema Filmstrips sweeping smoothly, dissolving into the Cover at 12.0s.
   - Randomly selects photos across the album; starts music immediately (with non-blocking unlock if browser requires gesture). */
(function () {
  'use strict';
  const FB = window.FB, U = FB.U;
  const Intro = (FB.Intro = { running: false });
  const TOTAL_MS = 12000;

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      const tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
  }

  function collectRandomPhotos(book) {
    const all = [];
    if (!book || !book.pages) return { total: 0, picked: [] };
    for (let p = 0; p <= 13; p++) {
      const pid = FB.Book.pageId(p);
      const pd = book.pages[pid];
      if (!pd || !Array.isArray(pd.stickers)) continue;
      pd.stickers.forEach((s) => {
        if (!s || !s.src || s.style === 'cutout') return;
        const mLabel = p >= 1 && p <= 12 ? `${book.year || 2026}.${U.pad(p)}` : String(book.year || 2026);
        all.push({
          src: s.src,
          caption: s.caption || '',
          label: s.date ? s.date.slice(0, 7).replace('-', '.') : mLabel
        });
      });
    }
    const total = all.length;
    if (!total) return { total: 0, picked: [] };
    const targetCount = Math.min(total, Math.max(10, Math.min(28, Math.round(8 + total * 0.4))));
    return { total, picked: shuffle(all).slice(0, targetCount) };
  }

  function preload(photos) {
    return Promise.race([
      Promise.all(photos.slice(0, 14).map((p) => new Promise((res) => {
        FB.Store.resolve(p.src).then((url) => {
          if (!url) { res(); return; }
          p._url = url;
          const im = new Image();
          im.onload = im.onerror = res;
          im.src = url;
        }).catch(res);
      }))),
      U.sleep(800)
    ]);
  }

  function makeFilmTrack(photos, cls) {
    const strip = U.el('div', 'in-strip ' + cls);
    const track = U.el('div', 'in-track');
    const list = photos.length < 8 ? photos.concat(photos, photos) : photos.concat(photos);
    list.forEach((p, i) => {
      const cell = U.el('div', 'in-cell');
      const im = U.el('img', '', { alt: '', decoding: 'async' });
      if (p._url) im.src = p._url; else FB.Store.setImg(im, p.src);
      cell.appendChild(im);
      cell.appendChild(U.el('span', 'in-code', { text: `${String(i + 1).padStart(2, '0')}A · ${p.label}` }));
      track.appendChild(cell);
    });
    strip.appendChild(track);
    return strip;
  }

  Intro.play = async function (book, onReveal) {
    if (Intro.running) return;
    if (FB.reduced) { if (onReveal) onReveal(); return; }
    const { picked } = collectRandomPhotos(book);
    if (picked.length < 2) { if (onReveal) onReveal(); return; }

    Intro.running = true;

    // Immediately attempt unmuted music playback as the movie starts
    if (FB.Snd) FB.Snd.unlock();
    if (FB.Music && FB.Music.hasMusic && FB.Music.hasMusic() && FB.Music.isWanted() && !FB.Music.playing) {
      FB.Music.play();
    }

    await preload(picked);

    // Exact 12-second choreography: Act 1 (0 -> 6.8s), Act 2 (6.2s -> 12.0s)
    const act1SwitchMs = 6200;
    const corridorCount = Math.min(picked.length, Math.max(8, Math.min(16, Math.round(picked.length * 0.58))));
    const flyZ = corridorCount * 260 + 620;
    const filmShift = Math.min(58, Math.round(34 + picked.length * 0.85));

    const year = (book && book.year) || 2026;
    const subText = (book && book.subtitle) || '对的时间点';

    const root = U.el('div', 'intro-overlay', { id: 'intro', 'aria-label': '2026 电影胶片开场' });
    root.style.setProperty('--fly-dur', '7.2s');
    root.style.setProperty('--fly-z', flyZ + 'px');
    root.style.setProperty('--film-dur', '6.2s');
    root.style.setProperty('--film-shift', filmShift + 'vw');
    root.style.setProperty('--title-dur', (TOTAL_MS / 1000).toFixed(2) + 's');

    root.innerHTML =
      '<div class="in-vignette"></div>' +
      '<div class="in-beam"></div>' +
      '<div class="in-corridor-stage"><div class="in-corridor"></div></div>' +
      '<div class="in-films"></div>' +
      '<div class="in-title">' +
        `<div class="in-year">${year}</div>` +
        `<div class="in-sub">${U.esc(subText)} · MEMORY REEL</div>` +
        '<div class="in-line"></div>' +
      '</div>' +
      '<div class="in-controls">' +
        '<button class="in-snd" type="button" aria-label="声音开关">♪</button>' +
        '<button class="in-skip" type="button">跳过 ▸</button>' +
      '</div>';

    const corridor = root.querySelector('.in-corridor');
    const corridorPhotos = picked.slice(0, corridorCount);
    corridorPhotos.forEach((p, i) => {
      const side = i % 2 === 0 ? 'left' : 'right';
      const z = -220 - i * 260;
      const yOff = ((i % 3) - 1) * 26;
      const frame = U.el('figure', 'in-mural ' + side);
      frame.style.setProperty('--z', z + 'px');
      frame.style.setProperty('--y', yOff + 'px');
      frame.style.setProperty('--d', (Math.min(1.8, i * 0.1)).toFixed(2) + 's');
      const im = U.el('img', '', { alt: '', decoding: 'async' });
      if (p._url) im.src = p._url; else FB.Store.setImg(im, p.src);
      frame.appendChild(im);
      frame.appendChild(U.el('figcaption', '', { text: p.caption || p.label }));
      corridor.appendChild(frame);
    });

    const films = root.querySelector('.in-films');
    const filmPool = shuffle(picked);
    const half = Math.max(4, Math.ceil(filmPool.length / 2));
    films.appendChild(makeFilmTrack(filmPool.slice(0, half), 'top'));
    films.appendChild(makeFilmTrack(filmPool.slice(half).concat(filmPool.slice(0, 2)), 'bot'));

    const sndBtn = root.querySelector('.in-snd');
    const syncSndBtn = () => {
      const on = FB.Music && FB.Music.isWanted ? FB.Music.isWanted() : true;
      const playing = !!(FB.Music && FB.Music.playing);
      sndBtn.classList.toggle('off', !on);
      sndBtn.classList.toggle('need-tap', on && !playing && FB.Music && FB.Music.hasMusic && FB.Music.hasMusic());
      sndBtn.textContent = on ? (playing ? '♪' : '♪ 开启声音') : '♪̸';
    };
    syncSndBtn();
    // Re-check once autoplay promise resolves
    if (FB.Music && FB.Music.ready) FB.Music.ready.then(syncSndBtn);

    sndBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!FB.Music) return;
      if (FB.Music.isWanted() && !FB.Music.playing) {
        FB.Snd && FB.Snd.unlock();
        FB.Music.play().then(syncSndBtn);
      } else {
        FB.Music.toggle();
        syncSndBtn();
      }
    });

    // Any touch/click on the movie attempts to start music if browser blocked autoplay (without skipping movie!)
    const tryUnlockAudio = () => {
      if (FB.Snd) FB.Snd.unlock();
      if (FB.Music && FB.Music.isWanted && FB.Music.isWanted() && !FB.Music.playing) {
        FB.Music.play().then(syncSndBtn);
      }
    };
    root.addEventListener('pointerdown', tryUnlockAudio);
    document.addEventListener('WeixinJSBridgeReady', tryUnlockAudio, { once: true });

    document.body.appendChild(root);
    void root.offsetWidth;
    root.classList.add('play');

    // Retry music right as animation starts
    tryUnlockAudio();

    let finished = false;
    let t1 = 0, t2 = 0;

    const finish = (immediate) => {
      if (finished) return;
      finished = true;
      clearTimeout(t1); clearTimeout(t2);
      if (onReveal) { const cb = onReveal; onReveal = null; cb(); }
      root.classList.add('exit');
      if (FB.Ambient && FB.Ambient.burst) {
        FB.Ambient.burst(window.innerWidth * 0.5, window.innerHeight * 0.48, 'sparkle');
      }
      setTimeout(() => {
        root.remove();
        Intro.running = false;
      }, immediate ? 400 : 750);
    };

    root.querySelector('.in-skip').addEventListener('click', (e) => {
      e.stopPropagation();
      tryUnlockAudio();
      finish(true);
    });

    t1 = setTimeout(() => { root.classList.add('act2'); }, act1SwitchMs);
    t2 = setTimeout(() => { finish(false); }, TOTAL_MS);
  };
})();
