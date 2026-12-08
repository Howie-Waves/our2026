/* Background music from public/custom/ (mp3 / wav / m4a). Browsers only let a page make sound after
   a first tap, so: try right away (works in WeChat and some desktop browsers), otherwise start on the first touch. */
(function () {
  'use strict';
  const FB = window.FB, U = FB.U;
  const M = (FB.Music = { list: [], playing: false });
  let audio = null, idx = 0, wanted = U.ls.get('fb-sound', true), fadeT = 0, armed = false;

  function fadeTo(target, ms) {
    clearInterval(fadeT);
    const step = 40, n = Math.max(1, ms / step);
    const from = audio.volume, d = (target - from) / n;
    let k = 0;
    fadeT = setInterval(() => {
      k++;
      try { audio.volume = Math.max(0, Math.min(1, from + d * k)); } catch (e) { /* iOS ignores volume */ }
      if (k >= n) { clearInterval(fadeT); if (target === 0) audio.pause(); }
    }, step);
  }
  function load(i) {
    idx = (i + M.list.length) % M.list.length;
    audio.src = M.list[idx];
    audio.loop = M.list.length === 1;
  }
  function paint() {
    const b = document.getElementById('btn-sound');
    if (!b) return;
    b.classList.toggle('off', !wanted);
    b.classList.toggle('spin', M.playing);
    b.title = wanted ? '声音：开' : '声音：关';
    b.setAttribute('aria-pressed', String(wanted));
  }
  M.hasMusic = () => M.list.length > 0;
  M.isWanted = () => wanted;
  M.trackName = function () {
    if (!M.list.length) return '';
    try {
      const raw = decodeURIComponent(M.list[idx] || M.list[0]).split('/').pop() || '';
      return raw.replace(/\.[^.]+$/, '');
    } catch (e) { return ''; }
  };
  M.play = function () {
    if (!audio || !wanted || !M.list.length) return Promise.resolve(false);
    if (M.playing && !audio.paused) return Promise.resolve(true);
    try { audio.volume = 0.05; } catch (e) { /* ignore */ }
    const p = audio.play();
    return (p && p.then ? p : Promise.resolve()).then(() => { M.playing = true; fadeTo(0.68, 1000); paint(); return true; }).catch(() => false);
  };
  M.pause = function () { if (!audio) return; M.playing = false; fadeTo(0, 500); paint(); };
  M.toggle = function () {
    wanted = !wanted;
    U.ls.set('fb-sound', wanted);
    FB.Snd.on = wanted;
    if (wanted) { FB.Snd.unlock(); M.play(); } else M.pause();
    paint();
    return wanted;
  };
  function wxPlay() {
    if (!audio || !wanted || M.playing) return;
    if (window.WeixinJSBridge && window.WeixinJSBridge.invoke) {
      try {
        window.WeixinJSBridge.invoke('getNetworkType', {}, () => { M.play(); });
        return;
      } catch (e) { /* fall through */ }
    }
    M.play();
  }
  function arm() {
    if (armed) return;
    armed = true;
    const go = () => {
      if (M.playing || !wanted) return;
      M.play().then((ok) => { if (ok) off(); });
    };
    const evs = ['touchstart', 'touchend', 'pointerdown', 'mousedown', 'keydown', 'click'];
    const off = () => evs.forEach((e) => document.removeEventListener(e, go, true));
    evs.forEach((e) => document.addEventListener(e, go, { capture: true, passive: true }));
    document.addEventListener('WeixinJSBridgeReady', wxPlay, false);
    if (window.WeixinJSBridge) wxPlay();
  }

  M.init = function (list) {
    M.list = (list || []).filter(Boolean);
    FB.Snd.on = wanted;
    if (!M.list.length) { paint(); return; }
    audio = new Audio();
    audio.autoplay = true;
    audio.preload = 'auto';
    audio.setAttribute('playsinline', '');
    audio.setAttribute('webkit-playsinline', '');
    audio.addEventListener('canplay', () => { if (!M.playing && wanted) wxPlay(); }, { once: true });
    audio.addEventListener('ended', () => { if (M.list.length > 1) { load(idx + 1); M.play(); } });
    audio.addEventListener('error', () => { if (M.list.length > 1 && idx < M.list.length - 1) { load(idx + 1); M.play(); } });
    load(0);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { if (M.playing) { audio.pause(); M.resume = true; } }
      else if (M.resume) { M.resume = false; if (wanted) audio.play().catch(() => {}); }
    });
    arm();
    M.ready = M.play();
    wxPlay();
    paint();
  };
})();
