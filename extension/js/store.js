// ForeverSound - by revmpt
// O que fica guardado: ajustes de cada som, historico, favoritos e buscas recentes.
(function () {
  'use strict';
  const FS = window.FS;
  const { path } = FS.node;
  const obj = function (v) { return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; };
  const arr = function (v) { return Array.isArray(v) ? v.filter(Boolean) : []; };
  function save(file, v) { try { FS.writeJSON(file, v); } catch (e) { FS.log('guardar', path.basename(file), e.message); } }
  const lite = function (s) { return { id: s.id, n: s.n, c: s.c, u: s.u }; };

  // ---------- ajustes: cada som tem os seus. Um som nunca herda o ajuste de outro. ----------
  const edits = obj(FS.readJSON(FS.paths.edits, {}));
  let t = 0;
  FS.edits = {
    get: function (id) { return edits[id] || {}; },
    set: function (id, p) {
      const e = Object.assign({}, edits[id], p); Object.keys(e).forEach(function (k) { if (e[k] == null || (e[k] === 0 && (k === 'fi' || k === 'fo'))) delete e[k]; });
      if (Object.keys(e).length) edits[id] = e; else delete edits[id];
      clearTimeout(t); t = setTimeout(FS.edits.flush, 400) || 1;
    },
    reset: function (id) { delete edits[id]; clearTimeout(t); FS.edits.flush(); },
    flush: function () { clearTimeout(t); t = 0; save(FS.paths.edits, edits); },
  };
  window.addEventListener('beforeunload', function () { if (t) FS.edits.flush(); });

  // ---------- historico ----------
  let hist = arr(FS.readJSON(FS.paths.history, []));
  const got = path.join(FS.paths.data, 'baixados.json');
  let down = arr(FS.readJSON(got, [])); // arquivos que o botao Baixar guardou: nunca saem da pasta
  FS.history = {
    all: function () { return hist; },
    add: function (s, t, file, db) {
      hist = hist.filter(function (h) { return !(h.id === s.id && h.t === t); });
      hist.unshift(Object.assign(lite(s), { t: t, file: file, db: db, at: Date.now() }));
      hist.length = Math.min(hist.length, 500); save(FS.paths.history, hist);
      if (t === 'b' && down.indexOf(path.basename(file)) < 0) { down.push(path.basename(file)); save(got, down); }
    },
    // tira so da lista: nenhum arquivo e tocado
    remove: function (h) { hist = hist.filter(function (x) { return x !== h; }); save(FS.paths.history, hist); },
    clear: function (t) { hist = hist.filter(function (h) { return t && h.t !== t; }); save(FS.paths.history, hist); },
    has: function (id) { return hist.some(function (h) { return h.id === id; }); },
    downloaded: function (file) { return down.indexOf(path.basename(file)) >= 0; },
  };

  // ---------- favoritos ----------
  let favs = arr(FS.readJSON(FS.paths.favs, []));
  FS.favs = {
    all: function () { return favs; },
    has: function (id) { return favs.some(function (f) { return f.id === id; }); },
    toggle: function (s) { const on = !FS.favs.has(s.id); favs = on ? [lite(s)].concat(favs) : favs.filter(function (f) { return f.id !== s.id; }); save(FS.paths.favs, favs); return on; },
  };

  // ---------- quantas vezes cada som foi para o Premiere (ordem dos favoritos) ----------
  let uses = FS.readJSON(FS.paths.uses, null);
  if (!uses || typeof uses !== 'object' || Array.isArray(uses)) { uses = {}; hist.forEach(function (h) { if (h.t === 'u') uses[h.id] = 1; }); }
  FS.uses = {
    get: function (id) { return +uses[id] || 0; },
    add: function (id) { uses[id] = FS.uses.get(id) + 1; save(FS.paths.uses, uses); },
  };
  // os mais usados primeiro; empate: o favoritado por ultimo vem antes
  FS.favs.sorted = function () { return favs.map(function (f, i) { return { f: f, i: i, n: FS.uses.get(f.id) }; }).sort(function (a, b) { return b.n - a.n || a.i - b.i; }).map(function (x) { return x.f; }); };

  // ---------- buscas recentes ----------
  let rec = arr(FS.readJSON(FS.paths.recent, [])).filter(function (x) { return typeof x === 'string'; });
  FS.recent = {
    all: function () { return rec; },
    add: function (q) { rec = [q].concat(rec.filter(function (x) { return x.toLowerCase() !== q.toLowerCase(); })).slice(0, 8); save(FS.paths.recent, rec); },
    del: function (q) { rec = rec.filter(function (x) { return x !== q; }); save(FS.paths.recent, rec); },
  };
})();
