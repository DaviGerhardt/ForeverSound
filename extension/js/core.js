// ForeverSound - by revmpt
// Base: acesso ao Node do CEP, pastas, configuracoes, HTTP e ponte com o Premiere.
(function () {
  'use strict';
  const nreq = (window.cep_node && window.cep_node.require) || window.require;
  const fs = nreq('fs');
  const path = nreq('path');
  const os = nreq('os');
  const https = nreq('https');
  const http = nreq('http');
  const zlib = nreq('zlib');
  const cp = nreq('child_process');
  const proc = nreq('process');

  const FS = (window.FS = window.FS || {});
  FS.node = { Buffer: nreq('buffer').Buffer, fs, path, os, https, http, zlib, cp, proc, require: nreq };

  // ---------- pastas ----------
  const appData = proc.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
  const dataDir = path.join(appData, 'ForeverSound');
  const localData = path.join(proc.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'ForeverSound');
  FS.paths = {
    data: dataDir,
    config: path.join(dataDir, 'config.json'),
    used: path.join(dataDir, 'usados.json'),
    history: path.join(dataDir, 'historico.json'),
    favs: path.join(dataDir, 'favoritos.json'),
    uses: path.join(dataDir, 'usos.json'),
    edits: path.join(dataDir, 'ajustes.json'),
    recent: path.join(dataDir, 'buscas.json'),
    log: path.join(dataDir, 'registro.txt'),
    keep: path.join(dataDir, 'sons'),            // MP3 dos usados, baixados e favoritos: tocam sem internet
    temp: path.join(os.tmpdir(), 'ForeverSound'),
    cache: path.join(localData, 'cache'),
    info: path.join(localData, 'medidas.json'),
    pages: path.join(localData, 'listas.json'),
    documents: sysPath('myDocuments') || path.join(os.homedir(), 'Documents'),
    extension: extensionDir(),
  };

  // Pasta de verdade do Windows (vale com OneDrive ou com Documentos em outro disco)
  function sysPath(kind) {
    try {
      let p = String(window.__adobe_cep__.getSystemPath(kind) || '');
      try { p = decodeURIComponent(p); } catch (e) {}
      p = p.replace(/^file:\/\//, '').replace(/\\/g, '/');
      if (/^\/[A-Za-z]:/.test(p)) p = p.slice(1);
      else if (p && !/^([A-Za-z]:|\/)/.test(p)) p = '//' + p; // pasta em rede
      return p ? path.normalize(p) : '';
    } catch (e) { return ''; }
  }

  function extensionDir() {
    return sysPath('extension') || path.normalize(path.dirname(decodeURI(location.pathname)).replace(/^\/([A-Za-z]:)/, '$1'));
  }

  FS.mkdirp = function (dir) { fs.mkdirSync(dir, { recursive: true }); };
  FS.mkdirp(dataDir);

  FS.readJSON = function (file, fallback) {
    try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { return fallback; }
  };
  FS.writeJSON = function (file, obj) {
    const tmp = file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(obj, null, 2));
    fs.renameSync(tmp, file);
  };

  // ---------- configuracoes ----------
  const defaults = {
    vol: 70,           // volume da previa (nao muda o Premiere)
    level: true,       // nivelador
    cut: true,         // corte automatico do comeco
    downloads: path.join(FS.paths.documents, 'ForeverSound'),
  };
  FS.config = Object.assign({}, defaults, FS.readJSON(FS.paths.config, {}));
  FS.saveConfig = function () { try { FS.writeJSON(FS.paths.config, FS.config); } catch (e) { FS.log('config', e.message); } };

  // ---------- versao ----------
  FS.version = (function () {
    try {
      const xml = fs.readFileSync(path.join(FS.paths.extension, 'CSXS', 'manifest.xml'), 'utf8');
      const m = xml.match(/ExtensionBundleVersion="([^"]+)"/);
      return m ? m[1] : '0.0.0';
    } catch (e) { return '0.0.0'; }
  })();

  // ---------- HTTP (Node, sem CORS) ----------
  // O URL do painel e o do navegador, nao o do Node: por isso montamos as opcoes na mao.
  function reqOpts(link, extra) {
    const u = new URL(link);
    return Object.assign({
      protocol: u.protocol, hostname: u.hostname, port: u.port || undefined,
      path: u.pathname + u.search,
    }, extra);
  }

  // opts: { headers, timeout, maxRedirects, onHeaders(res) } -> { status, headers, body(Buffer), url }
  FS.request = function (url, opts) {
    opts = opts || {};
    const max = opts.maxRedirects == null ? 5 : opts.maxRedirects;
    return new Promise(function (resolve, reject) {
      const u = new URL(url);
      const lib = u.protocol === 'http:' ? http : https;
      const req = lib.request(reqOpts(url, { method: opts.method || 'GET', headers: opts.headers || {} }), function (res) {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && max > 0) {
          res.resume();
          const next = new URL(res.headers.location, url).toString();
          resolve(FS.request(next, Object.assign({}, opts, { maxRedirects: max - 1 })));
          return;
        }
        if (opts.onHeaders) opts.onHeaders(res);
        let stream = res;
        const enc = (res.headers['content-encoding'] || '').toLowerCase();
        if (enc === 'gzip') stream = res.pipe(zlib.createGunzip());
        else if (enc === 'deflate') stream = res.pipe(zlib.createInflate());
        else if (enc === 'br' && zlib.createBrotliDecompress) stream = res.pipe(zlib.createBrotliDecompress());
        const chunks = [];
        stream.on('data', function (c) { chunks.push(c); });
        stream.on('end', function () {
          resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks), url: url });
        });
        stream.on('error', reject);
        res.on('error', reject);
        res.on('aborted', function () { reject(new Error('conexao interrompida')); });
      });
      req.on('error', reject);
      req.setTimeout(opts.timeout || 20000, function () { req.destroy(new Error('tempo esgotado')); });
      if (opts.body) req.write(opts.body);
      req.end();
    });
  };

  // Baixa para um arquivo (com .part e rename). onProgress(recebido, total)
  FS.download = function (url, file, onProgress, headers) {
    return new Promise(function (resolve, reject) {
      const part = file + '.part';
      function go(link, left) {
        const u = new URL(link);
        const lib = u.protocol === 'http:' ? http : https;
        const req = lib.get(reqOpts(link, { headers: headers || { 'User-Agent': 'ForeverSound/' + FS.version } }), function (res) {
          if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && left > 0) {
            res.resume();
            go(new URL(res.headers.location, link).toString(), left - 1);
            return;
          }
          if (res.statusCode !== 200) { res.resume(); reject(new Error('HTTP ' + res.statusCode)); return; }
          const total = Number(res.headers['content-length']) || 0;
          let got = 0, cut = false;
          res.on('aborted', function () { cut = true; out.destroy(); try { fs.unlinkSync(part); } catch (e) {} reject(new Error('conexao interrompida')); });
          const out = fs.createWriteStream(part);
          res.on('data', function (c) { got += c.length; if (onProgress) onProgress(got, total); });
          res.pipe(out);
          out.on('finish', function () {
            out.close(function () {
              if (cut) return;
              if (total && got !== total) { try { fs.unlinkSync(part); } catch (e) {} reject(new Error('download incompleto')); return; }
              try { fs.renameSync(part, file); resolve(file); } catch (e) { reject(e); }
            });
          });
          out.on('error', function (e) { try { fs.unlinkSync(part); } catch (x) {} reject(e); });
          res.on('error', reject);
        });
        req.on('error', reject);
        req.setTimeout(60000, function () { req.destroy(new Error('tempo esgotado')); });
      }
      go(url, 5);
    });
  };

  // ---------- ponte com o Premiere ----------
  // O Premiere so le o host.jsx quando carrega o plugin pela primeira vez; depois de uma
  // atualizacao ele continuaria com a versao antiga na memoria. Por isso o painel recarrega
  // o host.jsx sempre que abre, e todo pedido espera isso terminar.
  const hostReady = new Promise(function (resolve) {
    try {
      const jsx = path.join(FS.paths.extension, 'jsx', 'host.jsx').replace(/\\/g, '/');
      window.__adobe_cep__.evalScript('try{$.evalFile(new File(' + JSON.stringify(jsx) + '));"OK"}catch(e){"ERR|"+e}', function (r) {
        FS.hostLoad = String(r);
        resolve();
      });
      setTimeout(resolve, 5000);
    } catch (e) { FS.hostLoad = 'fora do Premiere'; resolve(); }
  });

  FS.host = async function (fn, args) {
    await hostReady;
    return hostCall(fn, args);
  };
  function hostCall(fn, args) {
    const call = fn + '(' + (args || []).map(function (a) { return JSON.stringify(String(a)); }).join(',') + ')';
    return new Promise(function (resolve) {
      try {
        window.__adobe_cep__.evalScript(call, function (r) {
          r = String(r == null ? '' : r);
          if (r.indexOf('OK|') === 0) resolve({ ok: true, value: r.slice(3) });
          else if (r.indexOf('ERR|') === 0) resolve({ ok: false, error: r.slice(4) });
          else resolve({ ok: false, error: r || 'sem resposta do Premiere' });
        });
      } catch (e) {
        resolve({ ok: false, error: 'Fora do Premiere' });
      }
    });
  }

  FS.openFolder = function (dir) {
    try { FS.mkdirp(dir); cp.spawn('explorer.exe', [dir], { detached: true, stdio: 'ignore' }).unref(); } catch (e) {}
  };
  // Abre o Explorador com o arquivo ja selecionado
  FS.showFile = function (file) {
    try { cp.spawn('explorer.exe', ['/select,"' + file + '"'], { detached: true, stdio: 'ignore', windowsVerbatimArguments: true }).unref(); } catch (e) {}
  };
  FS.openUrl = function (url) {
    try { window.cep.util.openURLInDefaultBrowser(url); }
    catch (e) { try { cp.spawn('cmd.exe', ['/c', 'start', '', url], { detached: true, stdio: 'ignore' }).unref(); } catch (x) {} }
  };

  // Registro de diagnostico: %APPDATA%\ForeverSound\registro.txt (fica pequeno sozinho)
  FS.log = function () {
    try {
      const line = new Date().toISOString() + '  ' + Array.prototype.map.call(arguments, function (a) {
        return typeof a === 'string' ? a : JSON.stringify(a);
      }).join(' ') + '\r\n';
      try { if (fs.statSync(FS.paths.log).size > 300 * 1024) fs.renameSync(FS.paths.log, FS.paths.log + '.old'); } catch (e) {}
      fs.appendFileSync(FS.paths.log, line);
    } catch (e) {}
  };

  FS.sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  // Teclado: enquanto um campo de texto do painel esta em foco, as teclas
  // ficam no painel (Enter, espaco, letras...) e nao chegam ao Premiere,
  // entao o video nao da play. Fora do campo, os atalhos voltam ao normal.
  (function () {
    const codes = [8, 13, 27, 32, 35, 36, 37, 38, 39, 40, 46];
    for (let c = 48; c <= 57; c++) codes.push(c);    // 0-9
    for (let c = 65; c <= 90; c++) codes.push(c);    // A-Z
    for (let c = 96; c <= 111; c++) codes.push(c);   // teclado numerico
    [186, 187, 188, 189, 190, 191, 192, 193, 194, 219, 220, 221, 222, 226].forEach(function (c) { codes.push(c); });
    const list = [];
    codes.forEach(function (c) { list.push({ keyCode: c }); list.push({ keyCode: c, shiftKey: true }); });
    [65, 67, 86, 88, 89, 90, 8, 46, 37, 39, 36, 35].forEach(function (c) {
      list.push({ keyCode: c, ctrlKey: true }); list.push({ keyCode: c, ctrlKey: true, shiftKey: true });
    });
    const TYPING = JSON.stringify(list);
    const ED = [];
    [32, 73, 79, 27, 37, 39].forEach(function (c) { ED.push({ keyCode: c }); });
    [37, 39].forEach(function (c) { ED.push({ keyCode: c, shiftKey: true }); });
    const UNDO = [{ keyCode: 90, ctrlKey: true }, { keyCode: 90, ctrlKey: true, shiftKey: true }];
    let cur = '[]', editing = false, undo = false;
    function isField(el) {
      return !!el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !/^(button|checkbox|radio|range|submit)$/i.test(el.type)));
    }
    function sync() {
      const want = isField(document.activeElement) ? TYPING : JSON.stringify((editing ? ED : []).concat(undo ? UNDO : []));
      if (want === cur) return;
      cur = want;
      try { window.__adobe_cep__.registerKeyEventsInterest(want); } catch (e) {}
    }
    FS.isField = isField;
    // som aberto no painel: Espaco, I, O, setas e Esc valem para ele (so com o painel em foco)
    FS.editorKeys = function (v) { editing = v; sync(); };
    // um som acabou de entrar: Ctrl+Z e Ctrl+Shift+Z vem para o painel
    FS.undoKeys = function (v) { undo = v; sync(); };
    FS.undoKeys.on = function () { return undo; };
    document.addEventListener('focusin', sync);
    document.addEventListener('focusout', function () { setTimeout(sync, 0); });
  })();
})();
