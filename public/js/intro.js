/* Cinematic 2-Act Opening Sequence:
   Act 1: 3D Memory Corridor (framed murals gliding past on left & right walls as camera moves forward)
   Act 2: Diagonal 35mm Cinema Filmstrips sweeping across with gentle whirl dissolve into the Cover. */
(function () {
  'use strict';
  const FB = window.FB, U = FB.U;
  const Intro = (FB.Intro = { running: false });

  function collectPhotos(book) {
    const out = [];
    if (!book || !book.pages) return out;
    // pick evenly across months first so the whole year appears
    for (let pass = 0; pass < 3 && out.length < 12; pass++) {
      for (let m = 1; m <= 12 && out.length < 12; m++) {
        const pd = book.pages['m' + m];
        if (!pd || !Array.isArray(pd.stickers)) continue;
        const pics = pd.stickers.filter((s) => s && s.src && s.style !== 'cutout');
        if (pics[pass]) {
          out.push({
            src: pics[pass].src,
            caption: pics[pass].caption || '',
            label: pics[pass].date ? pics[pass].date.slice(0, 7).replace('-', '.') : `${book.year || 2026}.${U.pad(m)}`
          });
        }
      }
    }
    return out;
  }

  function preload(photos) {
    return Promise.race([
      Promise.all(photos.slice(0, 10).map((p) => new Promise((res) => {
        FB.Store.resolve(p.src).then((url) => {
          if (!url) { res(); return; }
          p._url = url;
          const im = new Image();
          im.onload = im.onerror = res;
          im.src = url;
        }).catch(res);
      }))),
      U.sleep(950)
    ]);
  }

  function makeFilmTrack(photos, cls) {
    const strip = U.el('div', 'in-strip ' + cls);
    const track = U.el('div', 'in-track');
    // duplicate list so the filmstrip stays rich across the full viewport width
    const list = photos.concat(photos);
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
    const photos = collectPhotos(book);
    if (photos.length < 2) { if (onReveal) onReveal(); return; }

    Intro.running = true;
    await preload(photos);

    const root = U.el('div', 'intro-overlay', { id: 'intro', 'aria-label': '2026 电影胶片开场' });
    root.innerHTML =
      '<div class="in-vignette"></div>' +
      '<div class="in-beam"></div>' +
      '<div class="in-corridor-stage"><div class="in-corridor"></div></div>' +
      '<div class="in-films"></div>' +
      '<div class="in-title">' +
        `<div class="in-year">${(book && book.year) || 2026}</div>` +
        `<div class="in-sub">${U.esc((book && book.subtitle) || '对的时间点')} · MEMORY REEL</div>` +
        '<div class="in-line"></div>' +
      '</div>' +
      '<button class="in-skip" type="button">跳过 ▸</button>';

    const corridor = root.querySelector('.in-corridor');
    const corridorPhotos = photos.slice(0, 8);
    corridorPhotos.forEach((p, i) => {
      const side = i % 2 === 0 ? 'left' : 'right';
      const z = -240 - i * 260;
      const yOff = ((i % 3) - 1) * 26;
      const frame = U.el('figure', 'in-mural ' + side);
      frame.style.setProperty('--z', z + 'px');
      frame.style.setProperty('--y', yOff + 'px');
      frame.style.setProperty('--d', (i * 0.08).toFixed(2) + 's');
      const im = U.el('img', '', { alt: '', decoding: 'async' });
      if (p._url) im.src = p._url; else FB.Store.setImg(im, p.src);
      frame.appendChild(im);
      const cap = U.el('figcaption', '', { text: p.caption || p.label });
      frame.appendChild(cap);
      corridor.appendChild(frame);
    });

    const films = root.querySelector('.in-films');
    const half = Math.max(3, Math.ceil(photos.length / 2));
    films.appendChild(makeFilmTrack(photos.slice(0, half), 'top'));
    films.appendChild(makeFilmTrack(photos.slice(half).concat(photos.slice(0, 2)), 'bot'));

    document.body.appendChild(root);
    // force layout before kicking off CSS animations
    void root.offsetWidth;
    root.classList.add('play');

    let finished = false;
    let t1 = 0, t2 = 0, t3 = 0;

    const finish = (immediate) => {
      if (finished) return;
      finished = true;
      clearTimeout(t1); clearTimeout(t2); clearTimeout(t3);
      if (onReveal) { const cb = onReveal; onReveal = null; cb(); }
      root.classList.add('exit');
      if (FB.Ambient && FB.Ambient.burst) {
        FB.Ambient.burst(window.innerWidth * 0.5, window.innerHeight * 0.48, 'sparkle');
      }
      setTimeout(() => {
        root.remove();
        Intro.running = false;
      }, immediate ? 420 : 780);
    };

    root.querySelector('.in-skip').addEventListener('click', (e) => {
      e.stopPropagation();
      if (FB.Snd) FB.Snd.unlock();
      finish(true);
    });
    // gentle tap anywhere after 1.1s also advances cleanly
    const born = performance.now();
    root.addEventListener('click', () => {
      if (FB.Snd) FB.Snd.unlock();
      if (performance.now() - born > 1100) finish(true);
    });

    // Act 2: bring in the diagonal 35mm filmstrips
    t1 = setTimeout(() => { root.classList.add('act2'); }, 2350);
    // Reveal book underneath as filmstrips whirl out
    t2 = setTimeout(() => { finish(false); }, 4950);
    // Hard safety cap
    t3 = setTimeout(() => { finish(true); }, 6200);
  };
})();
