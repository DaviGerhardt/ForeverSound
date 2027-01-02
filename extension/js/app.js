// ForeverSound - by revmpt
// A tela: abas, busca, botoes, historico, configuracoes e arrastar.
(function () {
  'use strict';
  const FS = window.FS, A = FS.audio, E = FS.editor, M = FS.media;
  const $ = function (s) { return document.querySelector(s); };
  const main = $('#main');
  const esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  const mk = function (tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

  const ICON = {
    search: 'M4.500 11a6.500 6.500 0 1 0 13 0a6.500 6.500 0 1 0-13 0M20 20l-4.200-4.200', x: 'M6 6l12 12M18 6L6 18', reload: 'M20 11a8 8 0 1 0-2.300 5.700M20 5v6h-6',
    cfg: 'M4 7h9M19 7h1M4 17h2M12 17h8M13.400 7a2.600 2.600 0 1 0 5.200 0a2.600 2.600 0 1 0-5.200 0M6.400 17a2.600 2.600 0 1 0 5.200 0a2.600 2.600 0 1 0-5.200 0',
    clock: 'M4 12a8 8 0 1 0 16 0a8 8 0 1 0-16 0M12 8v4.500l3 1.800', lev: 'M4 5h16M6 9v10M10 9v6M14 9v8M18 9v4', star: 'M12 3.500l2.600 5.300 5.900.9-4.300 4.100 1 5.800L12 16.900l-5.200 2.700 1-5.800-4.300-4.100 5.900-.9z',
    down: 'M12 4v11M7.500 11l4.500 4.500 4.500-4.500M5 20h14', ok: 'M5 12.500l4.500 4.500L19 7.500', loop: 'M17 2l3 3-3 3M4 11V9a4 4 0 0 1 4-4h12M7 22l-3-3 3-3M20 13v2a4 4 0 0 1-4 4H4', undo: 'M8 5L4 9l4 4M4 9h10a5.500 5.500 0 0 1 0 11h-3',
    ins: 'M7 3h10v5l-5 4.500L7 8zM12 12.500V21', back: 'M15 5l-7 7 7 7', folder: 'M3 7.500A2.500 2.500 0 0 1 5.500 5H9l2 2h7.500A2.500 2.500 0 0 1 21 9.500v7a2.500 2.500 0 0 1-2.500 2.500h-13A2.500 2.500 0 0 1 3 16.500z',
    play: 'M8.500 6v12l9.500-6z', pause: 'M8.500 6v12M15.500 6v12',
  };
  function icon(n, size) {
    if (n === 'grip') return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="currentColor"><path d="M9 3.100a1.900 1.900 0 1 0 .01 0M15 3.100a1.900 1.900 0 1 0 .01 0M9 10.100a1.900 1.900 0 1 0 .01 0M15 10.100a1.900 1.900 0 1 0 .01 0M9 17.100a1.900 1.900 0 1 0 .01 0M15 17.100a1.900 1.900 0 1 0 .01 0"/></svg>';
    const w = n === 'pause' ? 3.4 : n === 'play' ? 1.5 : 2;
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="' + (n === 'play' ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + ICON[n] + '"/></svg>';
  }

  // ---------- cores dos botoes ----------
  const lum = function (c) { return [1, 3, 5].reduce(function (a, i, j) { return a + parseInt(c.slice(i, i + 2), 16) * [0.3, 0.59, 0.11][j]; }, 0); };
  const clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  function face(c) {
    if (lum(c) < 16) return '#3d424e';
    const [r, g, b] = [1, 3, 5].map(function (i) { return parseInt(c.slice(i, i + 2), 16) / 255; }), X = Math.max(r, g, b), m = Math.min(r, g, b), d = X - m; let l = (X + m) / 2, h = 0;
    const s0 = d ? d / (1 - Math.abs(2 * l - 1) || 1) : 0; if (d) h = X === r ? ((g - b) / d + 6) % 6 : X === g ? (b - r) / d + 2 : (r - g) / d + 4;
    const s = s0 * 0.86; l = clamp(l, 0.3, 0.88); if (s0 > 0.75 && l > 0.42 && l < 0.6) l = h > 3.4 && h < 5 ? 0.62 : 0.57;
    const C = (1 - Math.abs(2 * l - 1)) * s, x = C * (1 - Math.abs(h % 2 - 1)), k = l - C / 2, T = [[C, x, 0], [x, C, 0], [0, C, x], [0, x, C], [x, 0, C], [C, 0, x]][Math.floor(h) % 6];
    return '#' + T.map(function (v) { return Math.round((v + k) * 255).toString(16).padStart(2, '0'); }).join('');
  }
  function button(s, w) {
    return '<button class="btn3" style="width:' + w + 'px;height:' + w + 'px" aria-label="Ouvir ' + esc(s.n) + '"><svg width="' + w + '" height="' + w + '" viewBox="0 0 100 100" style="color:' + face(s.c) + '" aria-hidden="true">' +
      '<ellipse cx="50" cy="88" rx="50" ry="14" fill="url(#gSh)"/><ellipse cx="50" cy="51" rx="46" ry="43.500" fill="url(#gBez)"/><ellipse cx="50" cy="51" rx="45.300" ry="42.800" fill="none" stroke="url(#gRim)" stroke-width="1.400"/>' +
      '<ellipse cx="50" cy="51" rx="38.500" ry="36.500" fill="#07080b"/><ellipse class="idle" cx="50" cy="51" rx="36" ry="34" fill="none" stroke="currentColor" stroke-width="3"/>' +
      '<g class="lit"><ellipse cx="50" cy="51" rx="41" ry="38.800" fill="none" stroke="currentColor" stroke-width="13" opacity=".22"/><ellipse class="pg" cx="50" cy="51" rx="36" ry="34" fill="none" stroke="#fff" stroke-width="3.400" pathLength="100" stroke-dasharray="0 100" transform="rotate(-90 50 51)"/></g>' +
      '<ellipse cx="50" cy="52" rx="31" ry="29.300" fill="currentColor"/><ellipse cx="50" cy="52" rx="31" ry="29.300" fill="#000" opacity=".52"/>' +
      '<g class="dome"><ellipse cx="50" cy="44" rx="31" ry="29.300" fill="currentColor"/><ellipse cx="50" cy="44" rx="31" ry="29.300" fill="url(#gCap)"/><ellipse cx="50" cy="44" rx="30.300" ry="28.600" fill="none" stroke="url(#gEdge)" stroke-width="1.400"/><ellipse cx="50" cy="45" rx="21" ry="19.500" fill="url(#gDish)"/></g></svg></button>';
  }

  // ---------- avisos ----------
  let toastT = 0;
  function toast(t, err) { const b = $('#toast'); b.firstElementChild.textContent = t; b.classList.toggle('err', !!err); b.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(function () { b.classList.remove('on'); }, err ? 4200 : 2600); }
  function why(e) {
    const m = (e && (e.code || '')) + ' ' + (e && e.message || e);
    if (/ENOTFOUND|EAI_AGAIN|ENETUNREACH|ECONNREFUSED|ENETDOWN/.test(m)) return 'sem internet';
    if (/ENOSPC/.test(m)) return 'o disco está cheio';
    if (/EPERM|EACCES/.test(m)) return 'o Windows não deixou gravar na pasta';
    if (/tempo esgotado|ETIMEDOUT|ECONNRESET|interrompida/.test(m)) return 'o MyInstants demorou para responder';
    if (/HTTP 404/.test(m)) return 'este som saiu do site';
    return (e && e.message) || 'erro';
  }

  // ---------- tocar ----------
  let wantPlay = null;
  async function play(s) {
    const st = A.state();
    if (st.id === s.id && st.playing) { A.pause(); return; }
    wantPlay = s.id; A.wake();
    let a = M.ready(s);
    if (!a) {
      if (st.playing) A.pause(); mark(s.id, 'wait3', true);
      try { a = await M.load(s); } catch (e) { toast('Não deu para tocar: ' + why(e), true); bad(s); return; } finally { mark(s.id, 'wait3', false); }
      if (wantPlay !== s.id) return; // ja apertou outro
      meta(s);
    }
    const cur = E.current(); if (cur && cur.id !== s.id) E.close();
    A.load(s.id, a, E.rangeOf(s), E.gainOf(s)); A.play();
  }
  // a tela acompanha o som
  let raf = 0;
  function each(id, fn) { document.querySelectorAll('[data-id="' + id + '"]').forEach(fn); }
  function mark(id, cls, on) { each(id, function (el) { el.querySelector('.btn3').classList.toggle(cls, on); }); }
  function sync() {
    cancelAnimationFrame(raf);
    const st = A.state(), cur = E.current();
    document.querySelectorAll('.on3').forEach(function (b) { if (!st.playing || b.parentNode.dataset.id !== st.id) b.classList.remove('on3'); });
    document.querySelectorAll('[data-id]').forEach(function (el) { el.classList.toggle('sel', !!cur && cur.id === el.dataset.id); });
    if (st.playing) { mark(st.id, 'on3', true); follow(); }
    E.tick();
  }
  function follow() {
    const st = A.state(); if (!st.playing) return;
    const p = clamp((st.pos - st.r.a) / (st.r.b - st.r.a), 0, 1) * 100;
    each(st.id, function (el) { el.querySelector('.pg').setAttribute('stroke-dasharray', p.toFixed(1) + ' 100'); });
    raf = requestAnimationFrame(follow);
  }
  A.onChange = sync;

  // ---------- um som na tela ----------
  function meta(s) {
    const m = M.info[s.id]; if (!m) return;
    each(s.id, function (el) { el.classList.remove('bad'); const x = el.querySelector('.m'); x.textContent = el._when ? el._when() : E.sec(m.dur); });
  }
  function bad(s) { each(s.id, function (el) { el.classList.add('bad'); if (!el._when) el.querySelector('.m').textContent = 'Não carregou'; }); }

  // Mede os sons que aparecem na tela, poucos por vez, sem pesar no site
  const queue = []; let running = 0;
  const seen = new IntersectionObserver(function (L) {
    L.forEach(function (x) { const s = x.target._s, i = queue.indexOf(s); if (x.isIntersecting) { if (i < 0 && !M.info[s.id]) queue.push(s); } else if (i >= 0) queue.splice(i, 1); }); pump();
  }, { root: main, rootMargin: '120px' });
  function pump() {
    while (running < 3 && queue.length && !document.hidden) {
      const s = queue.shift(); if (M.info[s.id]) { meta(s); continue; }
      running++; M.load(s).then(function () { meta(s); }, function () { bad(s); }).then(function () { running--; pump(); });
    }
  }
  document.addEventListener('visibilitychange', pump);

  function wire(el, s) {
    el._s = s; el.dataset.id = s.id; el.draggable = true;
    el.querySelector('.btn3').addEventListener('click', function () { play(s); });
    el.querySelector('.open').addEventListener('click', function () { E.open(s); });
    el.querySelector('.star').addEventListener('click', function () { fav(s); });
    let t = 0; // mouse em cima: deixa pronto para tocar e arrastar na hora
    el.addEventListener('mouseenter', function () { t = setTimeout(function () { M.load(s).then(function () { meta(s); }, function () {}); }, 60); });
    el.addEventListener('mouseleave', function () { clearTimeout(t); });
    el.addEventListener('contextmenu', function (ev) { menu(ev, s, el._h); });
    draggable(el, s); star(el, s);
  }
  function star(el, s) { const b = el.querySelector('.star'), on = FS.favs.has(s.id); b.classList.toggle('on', on); b.title = on ? 'Tirar dos favoritos' : 'Favoritar'; b.setAttribute('aria-label', b.title); }
  function tile(s) {
    const m = M.info[s.id], el = mk('div', 'tile', button(s, 92) + '<button class="open" title="Abrir o som"><span class="n">' + esc(s.n) + '</span><span class="m"></span></button><button class="star">' + icon('star', 16) + '</button>');
    wire(el, s); if (m) el.querySelector('.m').textContent = E.sec(m.dur); seen.observe(el);
    return el;
  }

  // ---------- arrastar para o Premiere ----------
  let dragging = false;
  function draggable(el, s) {
    let file = null, snap = null, db = 0;
    el.addEventListener('dragstart', function (ev) {
      ev.stopPropagation(); file = null;
      try {
        if (M.info[s.id]) file = M.build(s, E.rangeOf(s));
      } catch (e) { ev.preventDefault(); toast('Não deu para preparar o som: ' + why(e), true); return; }
      if (!file) {
        ev.preventDefault(); toast('Carregando o som. Arraste de novo em um instante.');
        M.load(s).then(function () { meta(s); toast('Pronto, pode arrastar'); }, function (e) { toast('Não deu para baixar: ' + why(e), true); }); return;
      }
      A.pause(); db = E.gainOf(s); const dt = ev.dataTransfer;
      dt.effectAllowed = 'copy'; dt.setData('com.adobe.cep.dnd.file.0', file); dt.setData('text/uri-list', 'file:///' + encodeURI(file.replace(/\\/g, '/')).replace(/#/g, '%23')); dt.setData('text/plain', file);
      const b = el.querySelector('.btn3 svg'); if (b) dt.setDragImage(b, 40, 40);
      M.pin(s.id, true); snap = M.snapshot(file); M.tidy(file); M.track(file, 10 * 60 * 1000);
      dragging = true; toast('Solte na timeline do Premiere');
    });
    el.addEventListener('dragend', async function () {
      if (!file) return; const f = file, d = db; file = null; let r;
      try { const p = M.dropped(f, snap, d); entered(f, p); r = await p; } finally { dragging = false; }
      if (!r) { if (!FS.history.has(s.id) && !FS.favs.has(s.id)) M.pin(s.id, false); $('#toast').classList.remove('on'); return; }
      used(s, f, d);
      if (r.where && !r.vol) toast('Entrou na ' + r.where + ', mas não consegui ajustar o volume. Coloque ' + E.dbt(d) + ' no clipe.', true);
      else toast(r.where ? 'Entrou na ' + r.where + ' com ' + E.dbt(d) : 'Guardado no painel Projeto');
    });
  }
  function used(s, file, db) { M.pin(s.id, true); FS.history.add(s, 'u', file, db); FS.uses.add(s.id); if (view.tab === 'hist' && !view.q) show(); }
  // ---------- Ctrl+Z com o foco no painel ----------
  // Depois de arrastar, o foco fica no painel: a tecla chega aqui e o painel pede ao Premiere para desfazer.
  // So vale depois que um som entrou; mexer num ajuste desliga (editor.js), ate o proximo som entrar.
  let armed = false, last = null, redo = null, line = Promise.resolve(); // uma coisa de cada vez, na ordem das teclas
  function entered(file, p) {
    armed = true; FS.undoKeys(true);
    line = line.then(function () { return p; }).then(async function (r) {
      redo = null; last = null;
      if (!r) { armed = false; FS.undoKeys(false); return; } // soltou fora do Premiere
      const x = await FS.host('fs_undoAt'); if (x.ok) last = { file: file, at: x.value };
    }).catch(function (e) { armed = false; FS.undoKeys(false); FS.log('desfazer:', e.message); });
  }
  async function undoRedo(again) {
    if (!armed) return;
    const r = again ? await FS.host('fs_redo', redo ? [redo.n, redo.at] : ['1', '-2']) : await FS.host('fs_undo', last ? [last.file, last.at] : ['', '-2']);
    if (!r.ok) { FS.log('desfazer:', r.error); toast('Clique na timeline para usar o Ctrl+Z', true); return; }
    const v = r.value.split('|'), n = Number(v[0]);
    if (again) { redo = null; if (last && n) last.at = v[1]; } else if (n) redo = { n: v[0], at: v[1] };
    toast(n ? (again ? 'Refeito no Premiere' : 'Desfeito no Premiere') : (again ? 'Nada para refazer' : 'Nada para desfazer'));
  }
  document.addEventListener('keydown', function (ev) {
    if (!ev.ctrlKey || ev.altKey || ev.key.toLowerCase() !== 'z' || !FS.undoKeys.on() || FS.isField(document.activeElement)) return;
    ev.preventDefault(); if (ev.repeat) return; // segurar a tecla nao sai desfazendo tudo
    const again = ev.shiftKey; line = line.then(function () { return undoRedo(again); }).catch(function (e) { FS.log('desfazer:', e.message); });
  });
  // soltar um arquivo no painel nao pode trocar a tela por ele
  ['dragover', 'drop'].forEach(function (k) { document.addEventListener(k, function (ev) { ev.preventDefault(); if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'none'; }); });

  let inserting = false;
  async function insert(s) {
    if (inserting) return; inserting = true;
    try { await M.load(s); const db = E.gainOf(s), r = await M.insert(s, E.rangeOf(s), db); entered(r.file, Promise.resolve(r)); used(s, r.file, db); toast('Entrou na ' + r.where + ' com ' + E.dbt(db)); }
    catch (e) { toast(why(e), true); } finally { inserting = false; }
  }
  async function download(s) {
    try {
      await M.load(s); const f = M.build(s, E.rangeOf(s)); if (!f) throw new Error('tente de novo');
      M.pin(s.id, true); FS.history.add(s, 'b', f, E.gainOf(s)); toast('Baixado em ' + short(FS.config.downloads)); E.flags(); if (view.tab === 'hist' && !view.q) show();
    } catch (e) { toast('Não deu para baixar: ' + why(e), true); }
  }
  function fav(s) {
    const on = FS.favs.toggle(s);
    if (on) M.load(s).then(function () { if (FS.favs.has(s.id)) M.pin(s.id, true); }, function () {}); else if (!FS.history.has(s.id)) M.pin(s.id, false);
    each(s.id, function (el) { star(el, s); }); E.flags(); toast(on ? 'Nos favoritos' : 'Saiu dos favoritos');
    if (view.tab === 'fav' && !view.q) { if (!on) document.querySelectorAll('.tile').forEach(function (el) { if (el.dataset.id === s.id) el.remove(); }); if (on || !document.querySelector('.tile')) show(); }
  }
  function short(p) { const d = FS.paths.documents; return p.toLowerCase().indexOf(d.toLowerCase()) === 0 ? 'Documentos' + p.slice(d.length).replace(/\\/g, ' › ') : p; }

  // ---------- botao direito ----------
  function menu(ev, s, h) {
    ev.preventDefault(); const m = $('#menu'); m.innerHTML = '';
    const add = function (ic, t, fn) { const b = mk('button', '', icon(ic, 15) + esc(t)); b.addEventListener('click', function () { m.hidden = true; fn(); }); m.appendChild(b); };
    let file = h && M.has(h.file) ? h.file : null; if (!file && M.info[s.id]) { const f = M.finalFile(s, E.rangeOf(s)); if (M.has(f)) file = f; }
    add('star', FS.favs.has(s.id) ? 'Tirar dos favoritos' : 'Favoritar', function () { fav(s); });
    add('down', 'Baixar', function () { download(s); });
    add('ins', 'Inserir na agulha', function () { insert(s); });
    // so mostra quando existe um arquivo seu para mostrar
    if (file) add('folder', 'Mostrar no Explorador', function () { FS.showFile(file); });
    if (h) add('x', 'Tirar do histórico', function () { unhist(h); });
    m.hidden = false; m.style.left = clamp(ev.clientX, 6, innerWidth - m.offsetWidth - 6) + 'px'; m.style.top = clamp(ev.clientY, 6, innerHeight - m.offsetHeight - 6) + 'px';
  }
  function escape() { const m = $('#menu'); if (m.hidden) return false; m.hidden = true; return true; }
  document.addEventListener('pointerdown', function (ev) { if (!ev.target.closest('#menu')) escape(); }, true);
  window.addEventListener('blur', escape); main.addEventListener('scroll', escape);

  // ---------- telas ----------
  const view = { tab: 'alta', cat: null, q: '', hf: 'all' };
  let turn = 0, pager = null;
  const TABS = [['alta', 'Em alta'], ['rec', 'Recentes'], ['cat', 'Categorias'], ['fav', 'Favoritos'], ['hist', 'Histórico']];
  function go(p) { Object.assign(view, { cat: null, q: '' }, p); if (!view.q) $('#q').value = ''; $('#qx').hidden = !$('#q').value; if (view.tab === 'cfg') E.close(); show(); }
  function show(fresh) {
    turn++; pager = null; queue.length = 0; seen.disconnect(); main.scrollTop = 0; main.innerHTML = '';
    $('#tabs').innerHTML = ''; TABS.forEach(function (t) { const on = view.tab === t[0] && !view.q, b = mk('button', on ? 'on' : '', t[1]); if (on) b.setAttribute('aria-current', 'page'); b.addEventListener('click', function () { go({ tab: t[0] }); }); $('#tabs').appendChild(b); if (on) b.scrollIntoView({ block: 'nearest', inline: 'nearest' }); });
    $('#cfg').classList.toggle('on', view.tab === 'cfg' && !view.q); $('#reload').style.visibility = view.q || view.tab === 'alta' || view.tab === 'rec' || view.cat ? '' : 'hidden';
    const box = mk('div', 'view'); main.appendChild(box);
    if (view.q) grid(box, { kind: 'search', text: view.q }, 'Busca', '“' + view.q + '”', fresh);
    else if (view.tab === 'alta') grid(box, { kind: 'top' }, 'Em alta no Brasil', 'na ordem do MyInstants', fresh);
    else if (view.tab === 'rec') grid(box, { kind: 'recent' }, 'Recentes', 'acabaram de chegar no site', fresh);
    else if (view.tab === 'cat' && view.cat) grid(box, { kind: 'cat', text: view.cat[1] }, view.cat[0], 'em alta no Brasil', fresh, true);
    else if (view.tab === 'cat') cats(box); else if (view.tab === 'fav') favs(box); else if (view.tab === 'hist') hist(box); else cfg(box);
    sync();
  }
  function cats(box) {
    const g = mk('div', 'cats');
    FS.site.CATS.forEach(function (c) { const b = mk('button', '', '<i style="--c:' + c[2] + '"></i>' + esc(c[0])); b.addEventListener('click', function () { go({ tab: 'cat', cat: c }); }); g.appendChild(b); }); box.appendChild(g);
  }
  const pages = FS.readJSON(FS.paths.pages, {}); // a ultima lista vista, para abrir sem internet
  function grid(box, q, title, sub, fresh, back) {
    const my = turn, ids = {}, head = mk('div', 'h', (back ? '<button class="ic bk" aria-label="Voltar para as categorias">' + icon('back', 16) + '</button>' : '') + '<h1>' + esc(title) + '</h1><span>' + esc(sub) + '</span>'), g = mk('div', 'grid'), more = mk('div', 'more');
    if (back) head.firstChild.addEventListener('click', function () { go({ tab: 'cat' }); });
    box.append(head, g, more); for (let i = 0; i < 12; i++) g.appendChild(mk('div', 'sk'));
    let page = 0, loading = false, end = false;
    const put = function (L) { const f = document.createDocumentFragment(); L.forEach(function (s) { if (ids[s.id]) return; ids[s.id] = true; f.appendChild(tile(s)); }); g.appendChild(f); sync(); };
    const next = async function () {
      if (loading || end) return; loading = true; more.innerHTML = page ? '<div class="spin"></div>' : '';
      try {
        const r = await FS.site.list(q, page + 1, fresh && !page); if (my !== turn) return;
        if (!page) { g.innerHTML = ''; if (q.kind === 'top' && r.items.length) { pages.top = r.items; try { FS.writeJSON(FS.paths.pages, pages); } catch (e) {} } }
        const n = Object.keys(ids).length; page++; put(r.items); end = r.end || Object.keys(ids).length === n; more.innerHTML = '';
        if (page === 1 && !r.items.length) box.replaceChild(mk('p', 'empty', q.kind === 'search' ? 'Nenhum som com esse nome no MyInstants.' : 'Nenhum som aqui por enquanto.'), g);
      } catch (e) {
        if (my !== turn) return; more.innerHTML = '';
        const saved = !page && q.kind === 'top' && pages.top, w = mk('div', page || saved ? 'warnbar' : 'empty', '<span>Não consegui abrir o MyInstants: ' + esc(why(e)) + '.' + (saved ? ' Mostrando a última lista.' : '') + '</span>' + (page || saved ? '' : '<br>') + '<button>Tentar de novo</button>');
        w.querySelector('button').addEventListener('click', function () { if (page) { w.remove(); next(); } else show(true); });
        if (page) { more.appendChild(w); more.style.height = 'auto'; loading = false; pager = null; return; }
        g.innerHTML = ''; end = true; box.insertBefore(w, g); if (saved) put(pages.top);
      }
      loading = false; if (my === turn) { pager = end ? null : next; near(); }
    };
    next();
  }
  function near() { if (pager && main.scrollTop + main.clientHeight > main.scrollHeight - 700) { const p = pager; pager = null; p(); } }
  main.addEventListener('scroll', near); window.addEventListener('resize', near);

  // ---------- historico ----------
  function when(t) {
    const d = new Date(t), n = new Date(), h = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }), day = function (x) { return new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(); }, k = Math.round((day(n) - day(d)) / 864e5);
    return (k <= 0 ? 'hoje' : k === 1 ? 'ontem' : d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })) + ', ' + h;
  }
  function unhist(h) { FS.history.remove(h); if (!FS.history.has(h.id) && !FS.favs.has(h.id)) M.pin(h.id, false); show(); }
  // ---------- favoritos: os mais usados primeiro ----------
  function favs(box) {
    const L = FS.favs.sorted(); if (!L.length) { box.appendChild(mk('p', 'empty', 'Clique na estrela de um som para guardar ele aqui.')); return; }
    box.appendChild(mk('div', 'h', '<h1>Favoritos</h1><span>os mais usados primeiro</span>')); const g = mk('div', 'grid'); box.appendChild(g);
    L.forEach(function (f) { g.appendChild(tile({ id: f.id, n: f.n, c: f.c, u: f.u })); });
  }
  function hist(box) {
    const p = mk('div', 'pills'), F = view.hf;
    [['all', 'Tudo'], ['u', 'Usados'], ['b', 'Baixados']].forEach(function (f) { const b = mk('button', F === f[0] ? 'on' : '', f[1]); b.setAttribute('aria-pressed', F === f[0]); b.addEventListener('click', function () { view.hf = f[0]; show(); }); p.appendChild(b); });
    const L = FS.history.all().filter(function (h) { return F === 'all' || h.t === F; });
    p.appendChild(mk('i'));
    if (L.length) {
      const c = mk('button', 'clr', 'Limpar'); let t = 0;
      c.addEventListener('click', function () { if (!c.classList.contains('warn')) { c.classList.add('warn'); c.textContent = 'Limpar a lista?'; t = setTimeout(function () { c.classList.remove('warn'); c.textContent = 'Limpar'; }, 3000); return; } clearTimeout(t); const gone = L.map(function (h) { return h.id; }); FS.history.clear(F === 'all' ? null : F); gone.forEach(function (id) { if (!FS.history.has(id) && !FS.favs.has(id)) M.pin(id, false); }); show(); }); p.appendChild(c);
    }
    box.appendChild(p);
    L.forEach(function (h) {
      const s = { id: h.id, n: h.n, c: h.c, u: h.u }, el = mk('div', 'row', button(s, 46) + '<button class="open" title="Abrir o som"><span class="n">' + esc(s.n) + '</span><span class="m"></span></button><button class="star">' + icon('star', 16) + '</button>' + '<button class="ic rm" title="Tirar do histórico (o arquivo continua no PC)" aria-label="Tirar do histórico">' + icon('x', 14) + '</button>');
      el._h = h; el._when = function () { return (h.t === 'u' ? 'Usado ' : 'Baixado ') + when(h.at); }; el.querySelector('.rm').addEventListener('click', function () { unhist(h); });
      wire(el, s); el.querySelector('.m').textContent = el._when(); box.appendChild(el);
    });
    if (!L.length) box.appendChild(mk('p', 'empty', 'Os sons que você usar ou baixar aparecem aqui.'));
    else box.appendChild(mk('p', 'note', 'Tirar do histórico não mexe no arquivo do PC nem no projeto.'));
  }

  // ---------- configuracoes ----------
  let updMsg = '';
  function cfg(box) {
    const mb = function (b) { return Math.round(b / 1048576); }, c = M.cacheSize(), max = M.CACHE_MAX;
    const dir = mk('div', 'card', '<div><b>Pasta dos sons usados e baixados</b><small>' + esc(short(FS.config.downloads)) + '</small></div><button class="b">Abrir</button><button class="b">Trocar</button>'), db = dir.querySelectorAll('button');
    db[0].addEventListener('click', function () { FS.openFolder(FS.config.downloads); }); db[1].addEventListener('click', pickDir);
    const ca = mk('div', 'card', '<div><div style="display:flex;justify-content:space-between"><b>Cache</b><small>' + mb(c) + ' de ' + mb(max) + ' MB</small></div><div class="bar"><i style="width:' + clamp(c / max * 100, 0, 100) + '%"></i></div><small>Só os sons que você ouviu e não usou. Os mais antigos saem sozinhos quando enche.</small></div>');
    const cut = mk('div', 'card', '<div><b>Cortar o silêncio do começo</b><small>Para todos os sons. Dá para mudar em cada um.</small></div><button class="sw' + (FS.config.cut ? ' on' : '') + '" role="switch" aria-checked="' + FS.config.cut + '" aria-label="Cortar o silêncio do começo"><i></i></button>');
    cut.querySelector('button').addEventListener('click', function () { FS.config.cut = !FS.config.cut; FS.saveConfig(); this.classList.toggle('on', FS.config.cut); this.setAttribute('aria-checked', FS.config.cut); });
    const ab = mk('div', 'card', '<svg width="42" height="42"><use href="#logo"/></svg><div><b>ForeverSound</b><small>by revmpt · v' + esc(FS.version) + '</small><small id="updm">' + esc(updMsg) + '</small></div><button class="b">Procurar atualizações</button>');
    ab.querySelector('button').addEventListener('click', function () { check(true); });
    box.append(dir, ca, cut, ab);
  }
  function pickDir() {
    let r; try { r = window.cep.fs.showOpenDialogEx ? window.cep.fs.showOpenDialogEx(false, true, 'Pasta dos sons', FS.config.downloads) : window.cep.fs.showOpenDialog(false, true, 'Pasta dos sons', FS.config.downloads); } catch (e) { toast('Não consegui abrir a escolha de pasta', true); return; }
    let d = r && r.data && r.data[0]; if (!d) return;
    try { d = decodeURIComponent(d); } catch (e) {} d = d.replace(/^file:\/{2,3}/, ''); d = FS.node.path.normalize(d);
    // confere se da para gravar la antes de trocar
    try { const t = FS.node.path.join(d, 'foreversound-teste.tmp'); FS.node.fs.writeFileSync(t, 'ok'); FS.node.fs.unlinkSync(t); } catch (e) { toast('Não dá para gravar nessa pasta', true); return; }
    FS.config.downloads = d; FS.saveConfig(); show(); toast('Os próximos sons vão para lá. Os de antes ficam onde estão.');
  }

  // ---------- atualizacao ----------
  const up = $('#up');
  let newer = null, updating = false, lastCheck = 0, later = '', askT = 0;
  function say(t) { updMsg = t; const m = $('#updm'); if (m) m.textContent = t; }
  async function check(manual) {
    if (updating) return; lastCheck = Date.now(); if (manual) say('Procurando…');
    try {
      newer = await FS.updater.check(); const b = $('#upd'); b.hidden = !newer;
      if (newer) { b.textContent = 'Atualizar'; b.title = 'Versão ' + newer.version + ' disponível'; say('Versão ' + newer.version + ' disponível.'); if (manual) ask(); else if (later !== newer.version) soon(); } else if (manual) say('Você está na versão mais nova.');
    } catch (e) { if (manual) say('Não consegui verificar: ' + why(e) + '.'); }
  }
  // o aviso espera voce terminar: nao aparece com som aberto, tocando, digitando ou arrastando
  function soon() { clearTimeout(askT); if (!newer || !up.hidden || later === newer.version) return; if (!$('#sheet').hidden || A.state().playing || FS.isField(document.activeElement) || !$('#menu').hidden || dragging || inserting) askT = setTimeout(soon, 1500); else ask(); }
  function ask(err) {
    if (!newer || updating) return; clearTimeout(askT); const t = String(newer.notes || '').slice(0, 600);
    up.innerHTML = '<div role="dialog" aria-modal="true" aria-label="Atualização do ForeverSound"><svg width="58" height="58"><use href="#logo"/></svg><h2>Versão ' + esc(newer.version) + ' disponível</h2><small>Você está na ' + esc(FS.version) + '</small>' + (t ? '<p>' + esc(t) + '</p>' : '') + '<div class="upb"><i></i></div><small class="ups' + (err ? ' bad' : '') + '">' + (err ? esc(err) : 'Pode atualizar com o Premiere aberto.') + '</small><div class="upa"><button class="b">Depois</button><button class="b yes">' + (err ? 'Tentar de novo' : 'Atualizar agora') + '</button></div></div>';
    const B = up.querySelectorAll('button'); B[0].addEventListener('click', notNow); B[1].addEventListener('click', update); up.hidden = false; B[1].focus();
  }
  function notNow() { if (updating) return; if (newer) later = newer.version; up.hidden = true; }
  async function update() {
    if (updating || !newer) return; updating = true; A.stop(); up.firstChild.classList.add('run'); const m = up.querySelector('.ups'), bar = up.querySelector('.upb i'); m.classList.remove('bad');
    try {
      await FS.updater.apply(newer, function (t, f) { m.textContent = t; bar.style.width = Math.round(f * 100) + '%'; });
      FS.log('atualizado para ' + newer.version); reload();
    } catch (e) { updating = false; FS.log('atualizar', e.message); ask('Não deu para atualizar: ' + why(e) + '.'); }
  }
  // versao nova no disco: recarregar o painel basta (ele le tudo de novo, inclusive o host.jsx). Nunca precisa fechar o Premiere.
  function reload() { updating = true; up.hidden = $('#upd').hidden = true; location.reload(); }
  $('#upd').addEventListener('click', function () { ask(); });
  setTimeout(check, 3000); setInterval(check, 30 * 60 * 1000);
  window.addEventListener('focus', function () {
    // o instalador rodou por fora, com o painel aberto
    const v = updating || dragging || inserting ? '' : FS.updater.onDisk(); if (v && v !== FS.version) { reload(); return; }
    if (Date.now() - lastCheck > 5 * 60 * 1000) check();
  });
  FS.updater.clean();
  if (FS.config.seen && FS.updater.cmp(FS.version, FS.config.seen) > 0) toast('ForeverSound atualizado para a versão ' + FS.version);
  if (FS.config.seen !== FS.version) { FS.config.seen = FS.version; FS.saveConfig(); }

  // ---------- busca com previsoes ----------
  const q = $('#q'), sug = $('#sug'); let sugT = 0, sugN = 0, pick = -1, sugL = [];
  function search(t) { t = t.trim(); if (!t) return; clearTimeout(sugT); sugN++; sug.hidden = true; q.value = t; q.blur(); FS.recent.add(t); go({ q: t }); }
  const plain = function (s) { return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); };
  function bold(n, t) { const N = Array.from(n), T = plain(t), p = N.map(plain); for (let i = 0; i < N.length; i++) { let s = ''; for (let j = i; j < N.length && s.length < T.length; j++) { s += p[j]; if (s === T) return esc(N.slice(0, i).join('')) + '<b>' + esc(N.slice(i, j + 1).join('')) + '</b>' + esc(N.slice(j + 1).join('')); } } return esc(n); }
  function drawSug(title, L, t) {
    L = L.filter(function (x) { return !x.r || FS.recent.all().indexOf(x.n) >= 0; }); // tirou no X enquanto o site respondia
    sugL = L; pick = -1; sug.hidden = !L.length || document.activeElement !== q; if (sug.hidden) return;
    sug.innerHTML = '<p>' + title + '</p>'; L.forEach(function (x) {
      const row = mk('div', 'sr'), b = mk('button', 'si', icon(x.r ? 'clock' : 'search', 15) + '<span>' + bold(x.n, t) + '</span>'); b.addEventListener('mousedown', function (ev) { ev.preventDefault(); search(x.n); }); row.appendChild(b);
      if (x.r) { // tira so esta busca da lista; a lista continua aberta
        const d = mk('button', 'sx', icon('x', 12)); d.title = 'Tirar das buscas recentes'; d.setAttribute('aria-label', 'Tirar das buscas recentes: ' + x.n);
        d.addEventListener('mousedown', function (ev) { ev.preventDefault(); ev.stopPropagation(); if (ev.button === 0) { FS.recent.del(x.n); drawSug(title, L, t); } });
        row.appendChild(d);
      }
      sug.appendChild(row);
    });
  }
  function suggest() {
    clearTimeout(sugT); const t = q.value.trim(), my = ++sugN; $('#qx').hidden = !q.value;
    const rec = FS.recent.all().filter(function (x) { return !t || plain(x).indexOf(plain(t)) >= 0; }).map(function (x) { return { n: x, r: true }; });
    if (t.length < 2) { drawSug('Buscas recentes', t ? rec.slice(0, 3) : rec, t); return; }
    if (rec.length) drawSug('Buscas recentes', rec.slice(0, 2), t);
    sugT = setTimeout(function () {
      FS.site.list({ kind: 'search', text: t }, 1).then(function (r) {
        if (my !== sugN) return; const have = {}, L = rec.slice(0, 2); L.forEach(function (x) { have[plain(x.n)] = true; });
        const T = plain(t), hit = function (s) { return plain(s.n).indexOf(T) >= 0; }; // primeiro os que tem o que voce digitou
        r.items.filter(hit).concat(r.items.filter(function (s) { return !hit(s); })).forEach(function (s) { const k = plain(s.n); if (L.length < 8 && !have[k]) { have[k] = true; L.push({ n: s.n }); } }); drawSug('Sons no MyInstants', L, t);
      }, function () {});
    }, 170);
  }
  q.addEventListener('input', suggest); q.addEventListener('focus', suggest); q.addEventListener('blur', function () { sug.hidden = true; sugN++; });
  q.addEventListener('keydown', function (ev) {
    ev.stopPropagation();
    if (ev.key === 'Enter') search(pick >= 0 && !sug.hidden ? sugL[pick].n : q.value);
    else if (ev.key === 'Escape') { if (sug.hidden) q.blur(); sug.hidden = true; }
    else if ((ev.key === 'ArrowDown' || ev.key === 'ArrowUp') && !sug.hidden) { ev.preventDefault(); const B = sug.querySelectorAll('.si'); pick = (pick + (ev.key === 'ArrowDown' ? 1 : -1) + B.length + (pick < 0 && ev.key === 'ArrowUp' ? 1 : 0)) % B.length; B.forEach(function (b, i) { b.classList.toggle('k', i === pick); }); B[pick].scrollIntoView({ block: 'nearest' }); }
  });
  $('#qx').addEventListener('click', function () { q.value = ''; if (view.q) go({}); else { this.hidden = true; q.focus(); suggest(); } });

  // ---------- rodape ----------
  let lastVol = FS.config.vol || 70, volT = 0;
  function paintFoot() {
    const v = FS.config.vol, L = $('#lev'); $('#vol').value = v; $('#vol').style.setProperty('--v', v + '%'); $('#voln').textContent = v + '%';
    $('#mute').innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z' + (v ? 'M16.500 9.500a3.500 3.500 0 0 1 0 5' + (v > 50 ? 'M19 7a7 7 0 0 1 0 10' : '') : 'M17 9l5 6M22 9l-5 6') + '"/></svg>';
    L.classList.toggle('on', FS.config.level); L.setAttribute('aria-pressed', FS.config.level); L.innerHTML = icon('lev', 17) + '<span>Nivelador ' + (FS.config.level ? 'ligado' : 'desligado') + '</span>'; L.setAttribute('aria-label', L.textContent);
    A.gain(null, Math.pow(v / 100, 1.6));
  }
  function setVol(v) { FS.config.vol = v; if (v) lastVol = v; paintFoot(); clearTimeout(volT); volT = setTimeout(FS.saveConfig, 300); }
  $('#vol').addEventListener('input', function () { setVol(+this.value); });
  $('#mute').addEventListener('click', function () { setVol(FS.config.vol ? 0 : lastVol); });
  $('#lev').addEventListener('click', function () {
    FS.config.level = !FS.config.level; FS.saveConfig(); paintFoot(); E.paint();
    document.querySelectorAll('[data-id]').forEach(function (el) { meta(el._s); }); const st = A.state(); if (st.id) A.gain(E.gainOf({ id: st.id }));
  });
  $('#reload').innerHTML = icon('reload', 17); $('#cfg').innerHTML = icon('cfg', 17); $('#sicon').innerHTML = icon('search', 16); $('#qx').innerHTML = icon('x', 14);
  $('#reload').addEventListener('click', function () { show(true); }); $('#cfg').addEventListener('click', function () { go({ tab: view.tab === 'cfg' && !view.q ? 'alta' : 'cfg' }); });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') { if (!up.hidden) notNow(); else escape(); } });

  E.init({ icon: icon, face: face, lum: lum, why: why, toast: toast, play: play, sync: sync, fav: fav, download: download, insert: insert, draggable: draggable, changed: meta, escape: escape });
  FS.log('painel aberto, v' + FS.version); FS.host('fs_ping').then(function (r) { FS.log('Premiere', r.ok ? r.value : r.error); });
  paintFoot(); show();
})();
