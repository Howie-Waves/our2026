/* Hands-free Autoplay Story Mode:
   Automatically flips through months, opens each photo as a Polaroid postcard (flipping to show
   friends' back-of-card notes when present), and lands on the 2027 ending page. */
(function () {
  'use strict';
  const FB = window.FB, U = FB.U;
  const AP = (FB.Autoplay = {});

  let running = false;
  let paused = false;
  let speed = 1; // 1 = normal, 1.5 = brisk
  let runId = 0;
  let skipResolve = null;
  let dock = null, labelEl = null, progEl = null, pauseB = null, spdB = null;

  AP.isRunning = () => running;

  function buildDock() {
    if (dock) return;
    dock = U.el('div', '', { id: 'autodock', role: 'region', 'aria-label': '自动播放控制' });
    dock.innerHTML =
      '<div class="ad-prog-wrap"><i class="ad-prog"></i></div>' +
      '<div class="ad-row">' +
        '<span class="ad-dot" aria-hidden="true"></span>' +
        '<span class="ad-lbl">准备放映…</span>' +
        '<div class="ad-btns">' +
          '<button class="ad-btn ad-pause" type="button" aria-label="暂停或继续">⏸</button>' +
          '<button class="ad-btn ad-next" type="button" aria-label="下一张">⏭</button>' +
          '<button class="ad-btn ad-spd" type="button" aria-label="切换速度">1×</button>' +
          '<button class="ad-btn ad-stop" type="button" aria-label="退出自动播放">退出</button>' +
        '</div>' +
      '</div>';
    labelEl = dock.querySelector('.ad-lbl');
    progEl = dock.querySelector('.ad-prog');
    pauseB = dock.querySelector('.ad-pause');
    spdB = dock.querySelector('.ad-spd');

    pauseB.addEventListener('click', (e) => { e.stopPropagation(); AP.togglePause(); });
    dock.querySelector('.ad-next').addEventListener('click', (e) => { e.stopPropagation(); AP.skip(); });
    spdB.addEventListener('click', (e) => { e.stopPropagation(); AP.cycleSpeed(); });
    dock.querySelector('.ad-stop').addEventListener('click', (e) => { e.stopPropagation(); AP.stop(false); });
    document.body.appendChild(dock);
  }

  function setStatus(text) {
    if (labelEl) labelEl.textContent = text;
  }
  function setProgress(pct) {
    if (progEl) progEl.style.transform = `scaleX(${U.clamp(pct, 0, 1).toFixed(4)})`;
  }
  function syncUI() {
    document.body.classList.toggle('autoplaying', running);
    document.body.classList.toggle('ap-paused', running && paused);
    if (dock) dock.classList.toggle('paused', paused);
    if (pauseB) pauseB.textContent = paused ? '▶' : '⏸';
    if (spdB) spdB.textContent = speed > 1.2 ? '1.5×' : '1×';
    const topBtn = document.getElementById('btn-auto');
    if (topBtn) {
      topBtn.classList.toggle('on', running);
      topBtn.innerHTML = running ? '<span class="ap-ic">⏹</span>停止播放' : '<span class="ap-ic">▶</span>自动播放';
    }
  }

  function waitStep(ms, myRun, showBar) {
    return new Promise((resolve) => {
      let elapsed = 0;
      let last = performance.now();
      let done = false;
      const fin = (skipped) => {
        if (done) return;
        done = true;
        if (skipResolve === doSkip) skipResolve = null;
        if (showBar) setProgress(skipped ? 1 : 1);
        resolve(!skipped && myRun === runId);
      };
      const doSkip = () => fin(true);
      skipResolve = doSkip;
      const step = (now) => {
        if (done) return;
        if (!running || myRun !== runId) { fin(true); return; }
        const dt = Math.min(80, now - last);
        last = now;
        if (!paused) elapsed += dt * speed;
        const pct = Math.min(1, elapsed / Math.max(1, ms));
        if (showBar) setProgress(pct);
        if (elapsed >= ms) { fin(false); return; }
        requestAnimationFrame(step);
      };
      if (showBar) setProgress(0);
      requestAnimationFrame(step);
    });
  }

  AP.pause = function () {
    if (!running || paused) return;
    paused = true;
    syncUI();
  };
  AP.togglePause = function () {
    if (!running) return;
    paused = !paused;
    syncUI();
    U.toast(paused ? '已暂停自动播放' : '继续播放 ▶', 1300);
  };
  AP.skip = function () {
    if (!running) return;
    paused = false;
    syncUI();
    if (skipResolve) skipResolve();
  };
  AP.cycleSpeed = function () {
    speed = speed > 1.2 ? 1 : 1.5;
    syncUI();
    U.toast(speed > 1.2 ? '切换为 1.5× 轻快播放' : '切换为 1× 舒缓播放', 1400);
  };

  AP.stop = function (silent) {
    if (!running) return;
    running = false;
    paused = false;
    runId++;
    if (skipResolve) { const f = skipResolve; skipResolve = null; f(); }
    if (dock) { dock.remove(); dock = labelEl = progEl = pauseB = spdB = null; }
    syncUI();
    if (!silent && FB.Lightbox && FB.Lightbox.isOpen && FB.Lightbox.isOpen()) {
      FB.Lightbox.close(true);
    }
  };

  AP.toggle = function () {
    if (running) AP.stop(false);
    else AP.start(false);
  };

  AP.start = async function (fromBeginning) {
    if (FB.Editor && FB.Editor.on) FB.Editor.exit();
    if (running) AP.stop(true);
    if (FB.Snd) FB.Snd.unlock();
    if (FB.Music && FB.Music.hasMusic && FB.Music.hasMusic()) {
      if (!FB.Music.isWanted()) FB.Music.toggle();
      else FB.Music.play();
    }

    running = true;
    paused = false;
    const myRun = ++runId;
    buildDock();
    syncUI();

    const curState = FB.Book.state();
    let startM = fromBeginning ? 1 : (curState >= 1 && curState <= 12 ? curState : 1);

    // Check if there are any photos at all from startM..12; if none, start from 1
    let anyPhotos = false;
    for (let m = startM; m <= 12; m++) {
      if (FB.Lightbox.pagePhotos(m).length) { anyPhotos = true; break; }
    }
    if (!anyPhotos) startM = 1;

    for (let m = startM; m <= 12; m++) {
      if (!running || myRun !== runId) return;
      if (FB.Lightbox.isOpen()) {
        await FB.Lightbox.close(true);
        if (!running || myRun !== runId) return;
      }
      setStatus(`${m} 月 · 翻页中`);
      setProgress(0);
      if (FB.Book.state() !== m) {
        FB.Book.flipTo(m);
        await waitStep(820, myRun, false);
        if (!running || myRun !== runId) return;
      }
      const photos = FB.Lightbox.pagePhotos(m);
      setStatus(photos.length ? `${m} 月 · 共 ${photos.length} 张回忆` : `${m} 月`);
      await waitStep(photos.length ? 1150 : 1550, myRun, true);
      if (!running || myRun !== runId) return;

      for (let i = 0; i < photos.length; i++) {
        if (!running || myRun !== runId) return;
        const st = photos[i];
        setStatus(`${m} 月 · ${i + 1} / ${photos.length}`);
        await FB.Lightbox.openAuto(m, i);
        if (!running || myRun !== runId) return;
        // Silently preload the next photo in background for zero-lag transition
        if (i + 1 < photos.length && FB.Lightbox.preloadPhoto) FB.Lightbox.preloadPhoto(photos[i + 1]);

        const hasNotes = Array.isArray(st.notes) && st.notes.length > 0;
        const capLen = (st.caption || '').trim().length;
        const frontMs = (st.video ? 4200 : 3200) + (capLen > 16 ? 700 : 0);

        await waitStep(hasNotes ? Math.round(frontMs * 0.85) : frontMs, myRun, true);
        if (!running || myRun !== runId) return;

        if (hasNotes && FB.Lightbox.isOpen()) {
          setStatus(`${m} 月 · ${i + 1} / ${photos.length} · 背面留言`);
          FB.Lightbox.setFlipped(true);
          await waitStep(2600 + Math.min(1800, st.notes.length * 450), myRun, true);
          if (!running || myRun !== runId) return;
        }
      }
    }

    // Grand finale: close last photo & land on the Ending Page ("2027还要一起吗？")
    if (!running || myRun !== runId) return;
    if (FB.Lightbox.isOpen()) {
      await FB.Lightbox.close(true);
      if (!running || myRun !== runId) return;
    }
    setStatus('年度终章 · 写给你们');
    FB.Book.flipTo(13);
    await waitStep(950, myRun, false);
    if (!running || myRun !== runId) return;
    if (FB.Ambient && FB.Ambient.burst) {
      FB.Ambient.burst(window.innerWidth * 0.5, window.innerHeight * 0.45, 'sparkle');
      setTimeout(() => FB.Ambient.burst(window.innerWidth * 0.5, window.innerHeight * 0.58, 'heart'), 220);
    }
    AP.stop(true);
    U.toast('2026 回忆已全部放映完，愿 2027 依然同行 ♥', 3600);
  };
})();
