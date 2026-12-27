// ForeverSound - by revmpt
// Os arquivos, em tres lugares:
// - cache: MP3 ouvidos e sons que voce desistiu de usar. Tem limite e se limpa sozinho.
// - sons (AppData): copia do MP3 do que foi usado, baixado ou favoritado, para tocar sem internet.
// - Documentos\ForeverSound: os sons prontos que foram para o Premiere ou baixados.
//   Nunca se apaga sozinha, porque o projeto do Premiere aponta para esses arquivos.
(function () {
  'use strict';
  const FS = window.FS;
  const { fs, path } = FS.node;
  const crypto = FS.node.require('crypto');
  const CACHE_MAX = 200 * 1024 * 1024;

  function size(f) { try { const s = fs.statSync(f); return s.isFile() ? s.size : 0; } catch (e) { return 0; } }
  const has = function (f) { return size(f) > 0; };
  function move(a, b) {
    FS.mkdirp(path.dirname(b));
    try { fs.renameSync(a, b); } // outro disco: copia, confere e so entao tira o original
    catch (e) {
      if (e.code !== 'EXDEV') throw e;
      fs.copyFileSync(a, b + '.part');
      if (size(b + '.part') !== size(a)) throw new Error('copia incompleta');
      fs.renameSync(b + '.part', b);
      try { fs.unlinkSync(a); } catch (x) { try { fs.unlinkSync(b); } catch (y) {} throw x; }
    }
  }

  // ---------- cache ----------
  let pruneT = 0;
  function cacheFiles() {
    try {
      return fs.readdirSync(FS.paths.cache).map(function (n) {
        const p = path.join(FS.paths.cache, n);
        try { const st = fs.statSync(p); return st.isFile() ? { p: p, n: n, size: st.size, t: st.mtimeMs } : null; } catch (e) { return null; }
      }).filter(Boolean);
    } catch (e) { return []; }
  }
  function cacheSize() { return cacheFiles().reduce(function (s, f) { return s + f.size; }, 0); }
  function prune() {
    clearTimeout(pruneT);
    pruneT = setTimeout(function () {
      const now = Date.now(), all = cacheFiles();
      all.filter(function (f) { return /\.part$/.test(f.n) && now - f.t > 600000; }).forEach(function (f) { try { fs.unlinkSync(f.p); } catch (e) {} });
      const live = all.filter(function (f) { return !/\.part$/.test(f.n); }).sort(function (a, b) { return a.t - b.t; });
      let total = live.reduce(function (s, f) { return s + f.size; }, 0);
      for (const f of live) { if (total <= CACHE_MAX) break; try { fs.unlinkSync(f.p); total -= f.size; } catch (e) {} }
    }, 1500);
  }

  // ---------- MP3 e som decodificado ----------
  const info = FS.readJSON(FS.paths.info, {}); // medidas de cada som: duracao, nivel, pico, comeco
  let infoT = 0;
  function saveInfo() {
    clearTimeout(infoT);
    infoT = setTimeout(function () {
      const k = Object.keys(info); if (k.length > 6000) k.slice(0, k.length - 5000).forEach(function (x) { delete info[x]; });
      try { FS.writeJSON(FS.paths.info, info); } catch (e) {}
    }, 1500);
  }
  function cachedMp3(id) { return path.join(FS.paths.cache, id + '.mp3'); }
  function keptMp3(id) { return path.join(FS.paths.keep, id + '.mp3'); }
  const loading = {}, bufs = new Map(); // id -> som na memoria (os ultimos usados)
  let bufBytes = 0;
  function remember(id, a) {
    if (bufs.has(id)) { bufBytes -= bufs.get(id).bytes; bufs.delete(id); }
    bufs.set(id, a); bufBytes += a.bytes;
    for (const k of Array.from(bufs.keys())) { if (bufBytes <= 160 * 1024 * 1024 || bufs.size <= 1) break; if (k === id) continue; bufBytes -= bufs.get(k).bytes; bufs.delete(k); }
  }
  function ready(s) { const a = bufs.get(s.id); if (a) { bufs.delete(s.id); bufs.set(s.id, a); } return a || null; }

  function fetchMp3(s) {
    if (has(keptMp3(s.id))) return Promise.resolve(keptMp3(s.id));
    const f = cachedMp3(s.id);
    if (has(f)) { const t = new Date(); try { fs.utimesSync(f, t, t); } catch (e) {} return Promise.resolve(f); }
    FS.mkdirp(FS.paths.cache);
    const h = { 'User-Agent': FS.site.UA, 'Referer': 'https://www.myinstants.com/' };
    return FS.download(s.u, f, null, h).catch(function () { return FS.sleep(400).then(function () { return FS.download(s.u, f, null, h); }); }).then(function (x) { prune(); return x; });
  }
  // Deixa o som pronto na memoria. Devolve o som decodificado.
  function load(s) {
    const a = ready(s); if (a) return Promise.resolve(a);
    if (loading[s.id]) return loading[s.id];
    const p = fetchMp3(s).then(function (file) {
      const b = fs.readFileSync(file);
      return FS.audio.decode(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)).catch(function () {
        try { if (file === cachedMp3(s.id)) fs.unlinkSync(file); } catch (e) {} // arquivo estragado: baixa de novo na proxima
        throw new Error('este som está com defeito no site');
      });
    }).then(function (a) {
      if (!a.len) throw new Error('este som está vazio');
      remember(s.id, a);
      if (!info[s.id] || info[s.id].v !== 1) { info[s.id] = FS.audio.measure(a); saveInfo(); }
      return a;
    });
    loading[s.id] = p;
    const end = function () { delete loading[s.id]; }; p.then(end, end);
    return p;
  }
  // usado, baixado ou favorito: guarda o MP3 fora do cache. Deixou de ser: volta para o cache.
  function pin(id, on) {
    try {
      if (on) { if (!has(keptMp3(id)) && has(cachedMp3(id))) move(cachedMp3(id), keptMp3(id)); }
      else if (has(keptMp3(id))) { move(keptMp3(id), cachedMp3(id)); prune(); }
    } catch (e) { FS.log('guardar mp3', id, e.message); }
  }

  // ---------- o som pronto (WAV) ----------
  // Mesmo som com o mesmo ajuste = mesmo arquivo. Ajuste diferente = outro arquivo:
  // o que ja esta na timeline nunca muda.
  function fileName(s, r) {
    const key = [s.id, r.a.toFixed(3), r.b.toFixed(3), r.fi.toFixed(3), r.fo.toFixed(3)].join('|');
    const n = s.n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 _.,!()-]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 50).replace(/[ .]+$/, '') || 'Som';
    return n + ' ' + crypto.createHash('md5').update(key).digest('hex').slice(0, 6) + '.wav';
  }
  function finalFile(s, r) { return path.join(FS.config.downloads, fileName(s, r)); }
  // Na hora, sem esperar (o arrastar precisa do arquivo pronto). null se o som ainda nao carregou.
  function build(s, r) {
    const dst = finalFile(s, r); if (has(dst)) return dst;
    FS.mkdirp(FS.config.downloads);
    const back = path.join(FS.paths.cache, path.basename(dst));
    if (has(back)) { move(back, dst); return dst; }
    const a = ready(s); if (!a) return null;
    const data = FS.audio.wav(FS.audio.segment(a, r));
    fs.writeFileSync(dst + '.part', data);
    if (size(dst + '.part') !== data.length) throw new Error('disco cheio?');
    fs.renameSync(dst + '.part', dst);
    return dst;
  }

  // ---------- Ctrl+Z ----------
  // Cada arquivo levado para o Premiere fica anotado por 24 h. Se ele ESTEVE na timeline e saiu
  // (Ctrl+Z ou Delete), sai do projeto e volta para o cache. Se foi solto direto no painel Projeto, fica.
  // Mexer no projeto cria passos no historico do Premiere e mata o Ctrl+Shift+Z. Por isso a conferencia so OLHA;
  // quem arruma e o tidy, um instante antes de outro som entrar.
  // Baixados nunca saem da pasta. Projeto fechado: ninguem mexe.
  const WATCH = 24 * 3600 * 1000, REDO = 60 * 1000;
  let used = FS.readJSON(FS.paths.used, []); if (!Array.isArray(used)) used = [];
  function saveUsed() { try { FS.writeJSON(FS.paths.used, used); } catch (e) {} }
  // Em quais projetos cada arquivo esta. Enquanto um projeto (mesmo fechado) usar o som, o arquivo fica.
  const homesFile = path.join(FS.paths.data, 'projetos.json');
  const homes = FS.readJSON(homesFile, {});
  function home(file, proj, on) {
    const k = path.basename(file).toLowerCase(), h = homes[k] || [], i = h.indexOf(proj);
    if (on === i >= 0) return;
    if (on) h.push(proj); else h.splice(i, 1);
    if (h.length) homes[k] = h; else delete homes[k];
    try { FS.writeJSON(homesFile, homes); } catch (e) {}
  }
  function elsewhere(file, proj) { return (homes[path.basename(file).toLowerCase()] || []).some(function (p) { return p !== proj && fs.existsSync(p); }); }
  function isDownloaded(file) { return FS.history && FS.history.downloaded(file); }
  function track(file, hold) {
    let e = used.find(function (x) { return x.file === file; });
    // o mesmo som usado de novo: continua valendo o que ja se sabia dele
    if (!e) { e = { file: file, seen: false, project: null }; used.push(e); }
    e.t = Date.now(); e.after = Date.now() + hold; e.back = null; e.miss = 0; saveUsed();
    return FS.host('fs_projectPath').then(function (r) {
      if (!r.ok || !r.value) return; cur = r.value;
      if (e.project && e.project !== r.value) e.seen = false;
      e.project = r.value; saveUsed();
    });
  }
  function release(file, seen) { const e = used.find(function (x) { return x.file === file; }); if (e) { e.after = Date.now() + 1500; if (seen) e.seen = true; saveUsed(); } }

  let sweeping = false;
  async function sweep() {
    if (sweeping) return; sweeping = true;
    try {
      const now = Date.now();
      used = used.filter(function (x) { return x && x.file && now - x.t < WATCH && (has(x.file) || (x.back && has(x.back))); });
      const by = {};
      used.forEach(function (x) { if (x.project && now > x.after) (by[x.project] = by[x.project] || []).push(x); });
      for (const proj of Object.keys(by)) {
        const g = by[proj], r = await FS.host('fs_state', [proj, g.map(function (x) { return x.file; }).join('\n')]);
        if (!r.ok) { FS.log('conferencia falhou:', r.error); continue; }
        const out = [];
        g.forEach(function (x, i) {
          const m = r.value.charAt(i);
          if (m === 'U' || m === 'P') home(x.file, proj, true);
          if (x.back) { // ja tinha voltado para o cache; se reapareceu (refazer), devolve o arquivo
            if ((m === 'U' || m === 'P') && has(x.back)) { try { move(x.back, x.file); x.back = null; x.seen = m === 'U'; FS.host('fs_refresh', [x.file]); FS.log('de volta:', path.basename(x.file)); } catch (e) { FS.log('nao voltou', e.message); } }
            return;
          }
          if (m === 'U') x.seen = true;
          if (m !== 'A') { x.had = true; x.miss = 0; return; }
          // sumiu do projeto: espera um minuto, para o Ctrl+Shift+Z achar o arquivo no lugar
          if (!x.miss) x.miss = now;
          if (!x.had || now - x.miss >= REDO) out.push(x);
        });
        toCache(out);
      }
      saveUsed();
    } finally { sweeping = false; }
  }
  function toCache(L) {
    L.forEach(function (x) {
      if (Date.now() < x.after) return;
      x.seen = x.had = false; x.miss = 0; home(x.file, x.project, false);
      if (isDownloaded(x.file) || elsewhere(x.file, x.project)) { x.t = 0; return; }
      const dst = path.join(FS.paths.cache, path.basename(x.file));
      try { move(x.file, dst); const t = new Date(); fs.utimesSync(dst, t, t); x.back = dst; x.t = Date.now(); FS.log('voltou ao cache:', path.basename(dst)); }
      catch (e) { FS.log('ainda em uso:', path.basename(x.file), e.code || e.message); } // tenta de novo depois
    });
    if (L.length) prune();
  }
  // Chamado logo antes de um som entrar (o projeto aberto e o de "e.project"). O som que esta entrando fica de fora.
  // Um pedido so ao Premiere, para terminar antes de voce soltar o som.
  let cur = ''; FS.host('fs_projectPath').then(function (r) { if (r.ok && !cur) cur = r.value; });
  async function tidy(file) {
    const now = Date.now(), pr = cur, mine = used.filter(function (x) { return pr && x.project === pr && x.file !== file && !x.back; });
    const go = mine.filter(function (x) { return x.seen && !x.miss && now > x.after; }), loose = mine.filter(function (x) { return x.up; });
    if (!go.length && !loose.length) return;
    const r = await FS.host('fs_tidy', [pr, go.map(function (x) { return x.file; }).join('\n'), loose.map(function (x) { return x.file + '\t' + x.up; }).join('\n')]);
    if (!r.ok) { FS.log('arrumar o projeto:', r.error); return; }
    loose.forEach(function (x) { x.up = ''; }); toCache(go.filter(function (x, i) { return r.value.charAt(i) === 'N'; })); saveUsed();
  }
  let soon = 0;
  function sweepSoon(ms) { clearTimeout(soon); soon = setTimeout(sweep, ms || 900); }
  try { window.__adobe_cep__.addEventListener('com.revmpt.foreversound.structure', function () { sweepSoon(); }); } catch (e) {}

  // ---------- levar para o Premiere ----------
  // Foto do que ja existe, para mexer so no clipe novo
  function snapshot(file) { return FS.host('fs_clipsOf', [file]).then(function (r) { return r.ok ? r.value : null; }); }

  // Depois de soltar: acha o clipe novo, poe o volume nele e anota onde o item caiu no projeto (o tidy arruma depois).
  // Resolve com { where: 'A2' } (timeline), { where: '' } (painel Projeto) ou null (soltou fora do Premiere)
  async function dropped(file, snapP, db) {
    const snap = await Promise.race([snapP, FS.sleep(6000).then(function () { return null; })]);
    if (snap == null) { release(file); return null; }
    let bin = false;
    for (const wait of [150, 250, 400, 700, 1200, 2000, 3000]) {
      await FS.sleep(wait);
      const r = await FS.host('fs_fixNew', [file, snap, db.toFixed(2)]);
      if (!r.ok) { FS.log('soltar:', r.error); continue; }
      const p = r.value.split('|'); // faixa | itens novos | volume | pasta onde caiu
      if (Number(p[1]) > 0) { bin = true; const e = used.find(function (x) { return x.file === file; }); if (e && p[3]) e.up = p[3]; }
      if (p[0]) { release(file, true); return { where: p[0], vol: p[2] === '1' }; }
    }
    if (bin) { const e = used.find(function (x) { return x.file === file; }); if (e) e.seen = false; } // solto no painel Projeto: fica
    release(file); sweepSoon(1700);
    return bin ? { where: '' } : null;
  }
  async function insert(s, r, db) {
    await load(s);
    const file = build(s, r); if (!file) throw new Error('não consegui montar o som');
    await track(file, 15000); await tidy(file);
    const x = await FS.host('fs_insert', [file, db.toFixed(2), (r.b - r.a).toFixed(4)]);
    release(file, x.ok); if (!x.ok) { sweepSoon(1700); throw new Error(x.error); }
    return { file: file, where: x.value };
  }

  FS.mkdirp(FS.paths.cache); prune();
  FS.host('fs_bindEvents').then(function (r) { if (!r.ok) FS.log('aviso do Premiere falhou:', r.error); });
  setTimeout(sweep, 4000);
  setInterval(function () { if (used.length) sweep(); }, 20000);

  FS.media = { CACHE_MAX, info, load, ready, build, finalFile, fileName, pin, track, snapshot, dropped, insert, sweep, tidy, cacheSize, has, release };
})();
