// ForeverSound - by revmpt
// O som aberto: onda, agulha, barrinhas, fades, zoom, barra de rolagem e volume.
(function () {
  'use strict';
  const FS = window.FS, A = FS.audio;
  const $ = function (s) { return document.querySelector(s); };
  const clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

  // ---------- numeros ----------
  const num = function (v, d) { return v.toFixed(d).replace('.', ',').replace('-', '−'); };
  const sec = function (v) { return num(v, v < 10 ? 2 : 1) + ' s'; };
  const dbt = function (v) { return (v > 0.04 ? '+' : '') + num(Math.abs(v) < 0.05 ? 0 : v, 1) + ' dB'; };

  // ---------- regras do som ----------
  // Nivelador: igual ao do ForeverDeck. So abaixa, nunca aumenta.
  function autoDb(m) { return FS.config.level && m.lv > -16 ? -16 - m.lv : 0; }
  function gainOf(s) { const m = FS.media.info[s.id], e = FS.edits.get(s.id); return e.db != null ? e.db : m ? autoDb(m) : 0; }
  // -> { m: modo, a, b, fi, fo }
  function rangeOf(s) {
    const m = FS.media.info[s.id], e = FS.edits.get(s.id), D = m.dur, mode = e.mode || (FS.config.cut ? 'auto' : 'off');
    let a = 0, b = D;
    if (mode === 'auto') a = m.st;
    if (mode === 'manual') { a = clamp(e.a || 0, 0, Math.max(0, D - 0.03)); b = e.b == null ? D : clamp(e.b, a + 0.03, D); if (b > D) b = D; }
    const L = b - a, fi = clamp(e.fi || 0, 0, L);
    return { m: mode, a: a, b: b, fi: fi, fo: clamp(e.fo || 0, 0, L - fi) };
  }

  let S = null, a = null, D = 0, z = 1, o = 0, free = false, box = null, pk = null, raf = 0, els = {}, busy = null;
  const zmax = function () { return clamp(D / 0.05, 1, 64); };
  const X = function (t) { return (t / D - o) * z * 100; };
  function tAt(ev) { const r = els.wave.getBoundingClientRect(); return clamp((clamp((ev.clientX - r.left) / r.width, 0, 1) / z + o) * D, 0, D); }
  const near = function (t, u) { return Math.abs(t - u) / D * z * els.wave.clientWidth <= 8; }; // ima: 8 pontos na tela
  const needle = function () { const st = A.state(); return st.id === S.id ? st.pos : rangeOf(S).a; };

  function html(i) {
    return '<div class="hd1"><button id="pl"><span></span></button><div><h2></h2><div class="len"></div></div>' +
      '<button class="star" id="efav" title="Favoritar" aria-label="Favoritar">' + i('star', 17) + '</button>' +
      '<button class="ic" id="edown" aria-label="Baixar">' + i('down', 18) + '</button>' +
      '<button class="ic" id="eclose" title="Fechar (Esc)" aria-label="Fechar o som">' + i('x', 15) + '</button></div>' +
      '<div class="wbox"><div class="wave"><canvas></canvas><canvas class="c2"></canvas><svg class="fd" viewBox="0 0 1000 100" preserveAspectRatio="none"><path class="s" fill="rgba(11,12,16,.66)"/><path class="l" fill="none" stroke="#c9b8ff" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg><div class="hv"></div><div class="nd"></div>' +
      '<div class="hd" data-h="a" title="Início (I)"></div><div class="hd" data-h="b" title="Fim (O)"></div><div class="fh" data-f="fi" title="Fade in. Dois cliques tiram."></div><div class="fh" data-f="fo" title="Fade out. Dois cliques tiram."></div></div></div>' +
      '<div class="zb" title="Alt + rodinha na onda dá zoom"><i><em class="l"></em><em class="r"></em></i><u></u></div>' +
      '<div class="tl"><span class="tr"></span><span class="num ps"></span></div>' +
      '<div class="md"><div role="group" aria-label="Início e fim"><button data-m="auto">Automático</button><button data-m="off">Sem corte</button><button data-m="manual">Manual</button></div>' +
      '<button id="eloop" title="Repetir o trecho" aria-label="Repetir o trecho">' + i('loop', 16) + '</button><button id="ezero" title="Zerar ajustes: volta tudo ao automático" aria-label="Zerar ajustes">' + i('undo', 16) + '</button></div>' +
      '<div class="db"><label for="db">Entra no Premiere com</label><b></b></div><input id="db" type="range" min="-45" max="6" step="0.1"><div class="pk"></div>' +
      '<div class="go"><div class="drag" draggable="true">' + i('grip', 16) + 'Arraste para a timeline</div><button id="eins" title="Inserir na agulha do Premiere" aria-label="Inserir na agulha do Premiere">' + i('ins', 19) + '</button></div>';
  }

  // ---------- desenhar a onda ----------
  const BLK = 256;
  function drawWave() {
    const w = els.wave.clientWidth, h = els.wave.clientHeight, r = window.devicePixelRatio || 1; if (!w || !a) return;
    const W = Math.round(w * r), H = Math.round(h * r), R = rangeOf(S), top = FS.media.info[S.id].pk, k = top > -60 ? Math.pow(10, -top / 20) : 1;
    const per = a.len / z / W, from = o * a.len, y = new Float32Array(W);
    for (let x = 0; x < W; x++) {
      let i0 = Math.floor(from + x * per), i1 = Math.max(i0 + 1, Math.floor(from + (x + 1) * per)), p = 0;
      if (per >= BLK) { for (let b = Math.floor(i0 / BLK), e = Math.min(pk.length, Math.ceil(i1 / BLK)); b < e; b++) if (pk[b] > p) p = pk[b]; }
      else { i1 = Math.min(a.len, i1); for (const d of a.ch) for (let i = i0; i < i1; i++) { const v = d[i] < 0 ? -d[i] : d[i]; if (v > p) p = v; } }
      y[x] = Math.max(0.018, p * k * 0.95);
    }
    [[els.c1, '#434b5e'], [els.c2, '#7d9bff']].forEach(function (c, n) {
      const cv = c[0]; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
      const g = cv.getContext('2d'); g.clearRect(0, 0, W, H); g.fillStyle = c[1]; g.beginPath(); g.moveTo(0, H / 2);
      for (let x = 0; x < W; x++) g.lineTo(x, H / 2 - y[x] * H / 2);
      for (let x = W - 1; x >= 0; x--) g.lineTo(x, H / 2 + y[x] * H / 2);
      g.fill();
      if (!n) { // fora do trecho fica apagado
        g.fillStyle = 'rgba(20,22,28,.8)'; const xa = X(R.a) / 100 * W, xb = X(R.b) / 100 * W;
        if (xa > 0) g.fillRect(0, 0, Math.min(W, xa), H); if (xb < W) g.fillRect(Math.max(0, xb), 0, W, H);
      }
    });
  }
  function put(el, p) { el.style.left = p.toFixed(3) + '%'; el.style.visibility = p < -0.5 || p > 100.5 ? 'hidden' : ''; }
  function tick() {
    cancelAnimationFrame(raf); if (!S || !a) return;
    const st = A.state(), on = st.id === S.id && st.playing, p = needle(), R = rangeOf(S);
    if (on && z > 1 && !free) { const f = p / D; if (f < o + 0.05 / z || f > o + 0.95 / z) zoom(z, f - 0.5 / z); }
    put(els.nd, X(p)); els.zn.style.left = (p / D * 100).toFixed(2) + '%';
    els.c2.style.clipPath = 'inset(0 ' + clamp(100 - X(p), 0, 100).toFixed(3) + '% 0 ' + clamp(X(R.a), 0, 100).toFixed(3) + '%)';
    els.pos.textContent = num(p, 2) + ' s';
    els.pl.style.background = 'conic-gradient(#a98bff ' + (clamp((p - R.a) / (R.b - R.a), 0, 1) * 100).toFixed(1) + '%, #2a2838 0)';
    if (els.on !== on) { els.on = on; els.plIn.innerHTML = box.icon(on ? 'pause' : 'play', 18); els.pl.setAttribute('aria-label', on ? 'Pausar' : 'Ouvir'); }
    if (on) raf = requestAnimationFrame(tick);
  }
  function zoom(nz, no) {
    z = clamp(nz, 1, zmax()); if (z < 1.01) z = 1; o = clamp(no, 0, 1 - 1 / z);
    els.zi.style.left = (o * 100) + '%'; els.zi.style.width = (100 / z) + '%'; els.zb.classList.toggle('on', z > 1);
    lines(); drawWave();
  }
  function lines() {
    const R = rangeOf(S), q = function (t) { return X(t) * 10; };
    put(els.ha, X(R.a)); put(els.hb, X(R.b)); put(els.fi, X(R.a + R.fi)); put(els.fo, X(R.b - R.fo)); put(els.nd, X(needle()));
    let sh = '', ln = ''; // a mesma curva do som
    const cv = function (x0, x1) { let d = ''; for (let i = 0; i <= 16; i++) d += (i ? 'L' : 'M') + (x0 + (x1 - x0) * i / 16).toFixed(1) + ' ' + (100 - 100 * Math.sin(i / 16 * Math.PI / 2)).toFixed(1); return d; };
    if (R.fi > 0) { const c = cv(q(R.a), q(R.a + R.fi)); ln += c; sh += c + 'L' + q(R.a).toFixed(1) + ' 0Z'; }
    if (R.fo > 0) { const c = cv(q(R.b), q(R.b - R.fo)); ln += c; sh += c + 'L' + q(R.b).toFixed(1) + ' 0Z'; }
    els.fs.setAttribute('d', sh); els.fl.setAttribute('d', ln);
  }
  // tudo que depende dos ajustes
  function paint() {
    if (!S || !a) return;
    const m = FS.media.info[S.id], R = rangeOf(S), e = FS.edits.get(S.id), g = gainOf(S), top = m.pk + g, sh = $('#sheet');
    sh.querySelector('.len').textContent = R.b - R.a < D - 0.005 ? sec(R.b - R.a) + ' de ' + sec(D) : sec(D);
    const t = [R.m === 'auto' ? (R.a ? 'Corta ' + num(R.a, 2) + ' s do começo' : 'Já começa no som') : R.m === 'off' ? 'Som inteiro' : 'Trecho de ' + sec(R.b - R.a)];
    if (R.fi) t.push('fade in ' + num(R.fi, 2) + ' s'); if (R.fo) t.push('fade out ' + num(R.fo, 2) + ' s');
    sh.querySelector('.tr').textContent = t.join(' · ');
    sh.querySelectorAll('[data-m]').forEach(function (b) { const on = b.dataset.m === R.m; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    sh.querySelector('.db b').textContent = dbt(g);
    const sl = $('#db'); sl.value = g; sl.style.setProperty('--v', (clamp((g + 45) / 51, 0, 1) * 100).toFixed(1) + '%');
    $('.pk').innerHTML = '<span class="' + (top > 0.05 ? 'hot' : '') + '">Pico no medidor: ' + dbt(top) + (top > 0.05 ? ', vai estourar' : '') + '</span>' +
      (e.db != null ? '<button id="eauto">Voltar ao automático</button>' : '<em>' + (FS.config.level ? (autoDb(m) < 0 ? 'Nivelado' : 'Já estava baixo') : 'Volume original') + '</em>');
    $('#ezero').hidden = !Object.keys(e).length;
    flags(); lines(); drawWave(); tick();
  }
  function flags() {
    if (!S) return;
    const f = $('#efav'), d = $('#edown'); f.classList.toggle('on', FS.favs.has(S.id));
    let got = false; try { const file = a && FS.media.finalFile(S, rangeOf(S)); got = !!file && FS.history.downloaded(file) && FS.media.has(file); } catch (e) {}
    d.classList.toggle('ok', got); d.innerHTML = box.icon(got ? 'ok' : 'down', 18); d.title = got ? 'Já baixado' : 'Baixar para a pasta ForeverSound';
    $('#eloop').classList.toggle('on', loop);
  }
  let loop = false, liveT = 0;
  // o ajuste mudou: guarda, redesenha e vale na hora no que esta tocando
  function change(p, live) {
    FS.undoKeys(false); // mexeu no ajuste: o Ctrl+Z daqui nao pode desfazer algo da timeline sem querer
    FS.edits.set(S.id, p); paint(); clearTimeout(liveT);
    const go = function () { if (!S || !a) return; const st = A.state(); if (st.id === S.id) { A.region(rangeOf(S)); A.gain(gainOf(S)); } tick(); };
    if (live) liveT = setTimeout(go, 70); else go();
    box.changed(S);
  }
  function arm(at) { const st = A.state(); if (st.id !== S.id) A.load(S.id, a, rangeOf(S), gainOf(S), at); }
  function toggle() { if (!a) return; free = false; const st = A.state(); if (st.id === S.id && st.playing) { A.pause(); return; } box.play(S); }

  // ---------- mouse ----------
  function drag(ev, move, up) {
    ev.preventDefault(); ev.stopPropagation(); if (busy) busy();
    const end = function () { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', end); window.removeEventListener('pointercancel', end); busy = null; if (up) up(); };
    try { ev.target.setPointerCapture(ev.pointerId); } catch (e) {}
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', end); window.addEventListener('pointercancel', end); busy = end;
  }
  function bind() {
    const w = els.wave;
    w.addEventListener('pointerdown', function (ev) { // clicar ou arrastar leva a agulha; ela gruda nas barrinhas
      if (ev.button !== 0 || ev.target.closest('.hd,.fh')) return;
      A.ready(); arm(tAt(ev)); let moved = false; // so o clique nao faz barulho; arrastar toca
      const go = function (e) {
        if (Math.abs(e.clientX - ev.clientX) >= 2) moved = true;
        let t = tAt(e); const R = rangeOf(S); let s = false;
        if (!e.ctrlKey) { if (near(t, R.a)) { t = R.a; s = true; } else if (near(t, R.b)) { t = R.b; s = true; } }
        els.nd.classList.toggle('snap', s); if (moved) A.scrub(t); else A.seek(t); tick(); box.sync();
      };
      free = true; go(ev); drag(ev, go, function () { els.nd.classList.remove('snap'); });
    });
    w.addEventListener('pointermove', function (ev) { const r = w.getBoundingClientRect(); els.hv.style.left = clamp((ev.clientX - r.left) / r.width * 100, 0, 100) + '%'; });
    [els.ha, els.hb].forEach(function (h) {
      h.addEventListener('pointerdown', function (ev) {
        if (ev.button !== 0) return; h.classList.add('g'); free = true;
        const R0 = rangeOf(S), x0 = tAt(ev), off = (h === els.ha ? R0.a : R0.b) - x0; let moved = false; // pega onde clicou, sem pular
        drag(ev, function (e) {
          let t = clamp(tAt(e) + off, 0, D); const n = needle(), R = rangeOf(S), s = !e.ctrlKey && A.state().id === S.id && near(t, n);
          if (!moved && Math.abs(e.clientX - ev.clientX) < 2) return; moved = true;
          if (s) t = n; h.classList.toggle('snap', s);
          change(h === els.ha ? { mode: 'manual', a: clamp(t, 0, R.b - 0.03), b: R.b >= D ? null : R.b } : { mode: 'manual', a: R.a, b: t >= D - 0.002 ? null : clamp(t, R.a + 0.03, D) }, true);
        }, function () { h.classList.remove('g', 'snap'); });
      });
    });
    [els.fi, els.fo].forEach(function (h) {
      const k = h.dataset.f;
      h.addEventListener('pointerdown', function (ev) {
        if (ev.button !== 0) return; h.classList.add('g');
        drag(ev, function (e) { const R = rangeOf(S), t = tAt(e); let v = k === 'fi' ? clamp(t - R.a, 0, R.b - R.a - R.fo) : clamp(R.b - t, 0, R.b - R.a - R.fi); if (v < 0.008) v = 0; const p = {}; p[k] = v; change(p, true); }, function () { h.classList.remove('g'); });
      });
      h.addEventListener('dblclick', function (ev) { ev.stopPropagation(); const p = {}; p[k] = 0; change(p); });
    });
    // Alt + rodinha: zoom no ponto do mouse. Rodinha com zoom: anda para os lados.
    w.addEventListener('wheel', function (ev) {
      if (!a) return;
      if (ev.altKey) {
        ev.preventDefault(); free = true; const r = w.getBoundingClientRect(), mx = clamp((ev.clientX - r.left) / r.width, 0, 1), at = o + mx / z;
        const nz = clamp(z * ((ev.deltaY || ev.deltaX) < 0 ? 1.25 : 0.8), 1, zmax()); zoom(nz, at - mx / nz); tick();
      } else if (z > 1) { ev.preventDefault(); free = true; const d = Math.abs(ev.deltaX) > Math.abs(ev.deltaY) ? ev.deltaX : ev.deltaY; zoom(z, o + d / 100 * 0.15 / z); tick(); }
    }, { passive: false });
    w.addEventListener('dblclick', function (ev) { if (!ev.target.closest('.hd,.fh') && z > 1) { zoom(1, 0); tick(); } });
    // barra de rolagem: arrastar anda, clicar fora vai para la, puxar as pontas da zoom
    els.zb.addEventListener('pointerdown', function (ev) {
      if (ev.button !== 0 || !a) return;
      const r = els.zb.getBoundingClientRect(), end = ev.target.closest('em'); free = true;
      if (!ev.target.closest('i')) zoom(z, (ev.clientX - r.left) / r.width - 0.5 / z);
      const a0 = o, b0 = o + 1 / z, min = 1 / zmax(), z0 = z; els.zb.classList.add('g');
      drag(ev, function (e) {
        const d = (e.clientX - ev.clientX) / r.width;
        if (!end) zoom(z0, a0 + d);
        else if (end.classList.contains('l')) { const n = clamp(a0 + d, 0, b0 - min); zoom(1 / (b0 - n), n); }
        else { const n = clamp(b0 + d, a0 + min, 1); zoom(1 / (n - a0), a0); }
        tick();
      }, function () { els.zb.classList.remove('g'); });
    });
    els.zb.addEventListener('dblclick', function () { zoom(1, 0); tick(); });
    els.pl.addEventListener('click', toggle);
    $('#sheet').querySelectorAll('[data-m]').forEach(function (b) { b.addEventListener('click', function () { const R = rangeOf(S); change(b.dataset.m === 'manual' ? { mode: 'manual', a: R.a, b: R.b >= D ? null : R.b } : { mode: b.dataset.m === (FS.config.cut ? 'auto' : 'off') ? null : b.dataset.m, a: null, b: null }); }); });
    $('#db').addEventListener('input', function () { change({ db: Math.round(+this.value * 10) / 10 }); });
    $('.pk').addEventListener('click', function (ev) { if (ev.target.id === 'eauto') change({ db: null }); });
    $('#eloop').addEventListener('click', function () { loop = !loop; A.loop(loop); flags(); });
    $('#ezero').addEventListener('click', function () { FS.edits.reset(S.id); change({}); box.toast('Ajustes zerados'); });
    $('#efav').addEventListener('click', function () { box.fav(S); });
    $('#edown').addEventListener('click', function () { box.download(S); });
    $('#eclose').addEventListener('click', close);
    $('#eins').addEventListener('click', function () { box.insert(S); });
    box.draggable($('#sheet .drag'), S);
  }

  // ---------- abrir e fechar ----------
  async function open(s) {
    if (S && S.id === s.id) { close(); return; }
    const was = S; if (busy) busy();
    const st = A.state(); if (st.id && st.id !== s.id) A.stop();
    S = s; a = null; z = 1; o = 0; free = false;
    const sh = $('#sheet'); sh.innerHTML = html(box.icon); sh.hidden = false; if (!was) { sh.style.animation = 'none'; void sh.offsetWidth; sh.style.animation = ''; }
    const q = function (x) { return sh.querySelector(x); };
    els = { wave: q('.wave'), c1: q('canvas'), c2: q('.c2'), fs: q('.fd .s'), fl: q('.fd .l'), hv: q('.hv'), nd: q('.nd'), ha: q('[data-h=a]'), hb: q('[data-h=b]'), fi: q('[data-f=fi]'), fo: q('[data-f=fo]'), zb: q('.zb'), zi: q('.zb i'), zn: q('.zb u'), pos: q('.ps'), pl: q('#pl'), plIn: q('#pl span'), on: null };
    q('h2').textContent = s.n; els.plIn.style.background = box.face(s.c); els.plIn.style.color = box.lum(box.face(s.c)) > 140 ? '#14161c' : '#fff'; els.plIn.innerHTML = box.icon('play', 18);
    q('.len').textContent = 'Carregando…'; q('.wbox').style.visibility = 'hidden'; $('#ezero').hidden = true;
    FS.editorKeys(true); box.sync(); flags();
    try {
      const got = await FS.media.load(s); if (S !== s) return;
      a = got; D = a.dur; pk = A.peaks(a, BLK); q('.wbox').style.visibility = '';
      bind(); arm(); zoom(1, 0); paint(); box.changed(s);
    } catch (e) { if (S === s) { q('.len').textContent = 'Não deu para abrir: ' + box.why(e); $('#eclose').addEventListener('click', close); } }
  }
  function close() { if (busy) busy(); cancelAnimationFrame(raf); S = null; a = null; $('#sheet').hidden = true; $('#sheet').innerHTML = ''; FS.editorKeys(false); box.sync(); }

  // ---------- teclado ----------
  document.addEventListener('keydown', function (ev) {
    if (!S || !a || FS.isField(document.activeElement) || ev.ctrlKey || ev.altKey || ev.metaKey) return;
    const k = ev.key.toLowerCase(), R = rangeOf(S), rng = document.activeElement && document.activeElement.type === 'range';
    if (k === ' ') { ev.preventDefault(); if (!ev.repeat) toggle(); }
    else if (k === 'escape') { if (!box.escape()) close(); }
    else if ((k === 'arrowleft' || k === 'arrowright') && !rng) { ev.preventDefault(); arm(); free = false; A.seek(needle() + (ev.shiftKey ? 0.1 : 0.01) * (k === 'arrowleft' ? -1 : 1)); if (z > 1) { const f = needle() / D; if (f < o || f > o + 1 / z) zoom(z, f - 0.5 / z); } tick(); box.sync(); }
    else if (k === 'i' && !ev.repeat) { const n = needle(); change({ mode: 'manual', a: clamp(n, 0, D - 0.03), b: R.b >= D || R.b < n + 0.03 ? null : R.b }); }
    else if (k === 'o' && !ev.repeat) { const n = needle(); if (n < R.a + 0.03) box.toast('O fim precisa ficar depois do início', true); else change({ mode: 'manual', a: R.a, b: n >= D - 0.002 ? null : n }); }
  });
  // o Espaco solto num botao em foco clicaria nele tambem
  document.addEventListener('keyup', function (ev) { if (ev.key === ' ' && S && !FS.isField(document.activeElement)) ev.preventDefault(); });
  window.addEventListener('resize', function () { if (S && a) { lines(); drawWave(); tick(); } });

  FS.editor = { init: function (b) { box = b; }, open: open, close: close, paint: paint, flags: flags, tick: tick, current: function () { return S; }, rangeOf: rangeOf, gainOf: gainOf, sec: sec, dbt: dbt, num: num };
})();
