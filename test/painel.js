// Abre o painel de verdade num navegador, com um Premiere de mentira, e mexe em tudo.
// node test/painel.js <pasta para fotos> [site]   (com "site" usa o MyInstants de verdade)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), os = require('os'), vm = require('vm');
const ROOT = path.join(__dirname, '..', 'extension'), OUT = process.argv[2] || os.tmpdir(), HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'fsnd-'));
let bad = 0; const ok = (c, t, x) => { if (!c) bad++; console.log((c ? '  ok  ' : 'FALHA ') + t + (x !== undefined ? '  [' + x + ']' : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- Premiere de mentira: roda o host.jsx de verdade ----------
const T = { CLIP: 1, BIN: 2 }; let nid = 1, passos = 0; // passos = o que o plugin mexe no projeto e vira Ctrl+Z
const coll = (a) => new Proxy({}, { get: (_, k) => k === 'numItems' || k === 'numTracks' || k === 'numSequences' || k === 'numProjects' ? a.length : a[k] });
class Item { constructor(type, name, file) { this.type = type; this.name = name; this.file = file; this.kids = []; this.nodeId = 'i' + nid++; } get children() { return coll(this.kids); }
  getMediaPath() { return this.file; } createBin(n) { passos++; const b = new Item(T.BIN, n); b.up = this; this.kids.push(b); return b; } moveBin(b) { passos++; this.up.kids = this.up.kids.filter((x) => x !== this); this.up = b; b.kids.push(this); } deleteBin() { passos++; this.up.kids = this.up.kids.filter((x) => x !== this); } refreshMedia() { this.fresh = true; } }
const sc = (s) => ({ seconds: s });
function wavLen(f) { return (fs.statSync(f).size - 44) / 48000 / 2 / fs.readFileSync(f).readUInt16LE(22); }
class Clip { constructor(it, s, e) { this.projectItem = it; this.nodeId = 'c' + nid++; this.start = sc(s); this.end = sc(e); this.lvl = { displayName: 'Level', v: Math.pow(10, -15 / 20), setValue(v) { this.v = v; } }; this.components = coll([{ displayName: 'Volume', matchName: 'x', properties: coll([{ displayName: 'Bypass' }, this.lvl]) }]); } get db() { return 20 * Math.log10(this.lvl.v) + 15; } }
class Track { constructor() { this.a = []; this.lock = false; } get clips() { return coll(this.a); } isLocked() { return this.lock; } overwriteClip(it, t) { this.a.push(new Clip(it, t, t + (it.file.endsWith('.wav') ? wavLen(it.file) : 10))); } }
const V = [new Track()], AU = [new Track(), new Track(), new Track()], root = new Item(T.BIN, 'root'); let head = 5;
const seq = { videoTracks: coll(V), audioTracks: coll(AU), getPlayerPosition: () => sc(head) };
// historico do Premiere de mentira: cada passo sabe desfazer e refazer
let H = [], hi = 0, volPasso = false; const passo = (un, re) => { H.length = hi; H.push({ un, re }); hi++; };
{ const o = Track.prototype.overwriteClip; Track.prototype.overwriteClip = function (it, t) { o.call(this, it, t); const c = this.a[this.a.length - 1], v = c.lvl.setValue; c.lvl.setValue = function (x) { const b = this.v; v.call(this, x); if (volPasso) passo(() => { this.v = b; }, () => { this.v = x; }); }; passo(() => { this.a = this.a.filter((y) => y !== c); }, () => { this.a.push(c); }); }; }
const qeU = { undoStackIndex: () => hi, undo() { if (hi) H[--hi].un(); }, redo() { if (hi < H.length) H[hi++].re(); } };
const proj = { path: path.join(HOME, 'teste.prproj'), rootItem: root, activeSequence: seq, sequences: coll([seq]), importFiles: (L, x, bin) => L.forEach((f) => { const it = new Item(T.CLIP, path.basename(f), f); it.up = bin; bin.kids.push(it); }) };
fs.writeFileSync(proj.path, 'x');
const host = vm.createContext({ app: { version: '26', project: proj, projects: coll([proj]), bind() {}, enableQE() {} }, qe: { project: { ...qeU, getActiveSequence: () => ({ addTracks: () => AU.push(new Track()) }) } }, ProjectItemType: T, ExternalObject: function () {}, CSXSEvent: function () {}, $: { evalFile() {} } });
vm.runInContext(fs.readFileSync(path.join(ROOT, 'jsx/host.jsx'), 'utf8'), host);
const clips = () => AU.reduce((a, t, i) => a.concat(t.a.map((c) => ({ c, t: i }))), []);

(async () => {
  const real = process.argv[3] === 'site', b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--allow-file-access-from-files'] });
  const cx = await b.newContext({ viewport: { width: 440, height: 820 }, deviceScaleFactor: 2 }), errs = []; let page = await cx.newPage(); page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  // Node de verdade para o painel: as chamadas simples passam por requisicoes sincronas
  const api = {
    'fs.readFileSync': (f, e) => fs.readFileSync(f, e), 'fs.writeFileSync': (f, d) => fs.writeFileSync(f, d), 'fs.renameSync': fs.renameSync, 'fs.unlinkSync': fs.unlinkSync, 'fs.mkdirSync': (d) => { fs.mkdirSync(d, { recursive: true }); }, 'fs.readdirSync': (d) => fs.readdirSync(d), 'fs.existsSync': fs.existsSync, 'fs.copyFileSync': fs.copyFileSync,
    'fs.appendFileSync': fs.appendFileSync, 'fs.utimesSync': (f, a, c) => fs.utimesSync(f, new Date(a), new Date(c)), 'fs.statSync': (f) => { const s = fs.statSync(f); return { size: s.size, mtimeMs: s.mtimeMs, file: s.isFile() }; }, md5: (s) => require('crypto').createHash('md5').update(s).digest('hex'), host: (code) => String(vm.runInContext(code, host)),
  };
  const mp3 = process.env.SONS;
  await cx.route('http://node/**', async (r) => {
    const u = new URL(r.request().url()), cors = { 'access-control-allow-origin': '*' };
    if (u.pathname === '/call') {
      const { f, a } = JSON.parse(r.request().postData()); let o; const args = a.map((x) => (x && x.$b ? Buffer.from(x.$b, 'base64') : x));
      try { const v = api[f](...args); o = { v: Buffer.isBuffer(v) ? { $b: v.toString('base64') } : v }; } catch (e) { o = { e: e.message, c: e.code }; }
      return r.fulfill({ headers: cors, contentType: 'application/json', body: JSON.stringify(o) });
    }
    const link = u.searchParams.get('u'); // download / pagina
    try {
      if (state.off) throw new Error('offline');
      if (/api\.github/.test(link)) return r.fulfill({ status: state.nova ? 200 : 404, headers: cors, body: state.nova ? JSON.stringify([{ tag_name: 'v9.0.0', body: 'Instalador novo e atualização automática.\n\n### Como instalar', assets: [{ name: 'ForeverSound-Setup-v9.0.0.exe', size: 1, browser_download_url: 'x' }] }]) : '' });
      let body, status = 200;
      if (real) { const q = await fetch(link, { headers: { 'User-Agent': 'Mozilla/5.0' } }); status = q.status; body = Buffer.from(await q.arrayBuffer()); }
      else if (/\.mp3$/.test(link)) { const f = ['snd', 'snd2'].map((d) => path.join(mp3, d, path.basename(link))).find(fs.existsSync); if (!f) status = 404; body = f ? fs.readFileSync(f) : ''; }
      else body = fs.readFileSync(path.join(mp3, /search/.test(link) ? 'search.html' : /recent/.test(link) ? 'rec.html' : /categories/.test(link) ? 'cat.html' : /page=2/.test(link) ? 'p2.html' : /page=/.test(link) ? 'p60.html' : 'home.html'));
      return r.fulfill({ status, headers: cors, body });
    } catch (e) { return r.abort(); }
  });
  const state = { off: false };
  await cx.addInitScript(({ HOME, ROOT }) => {
    const enc = (x) => { if (x instanceof Uint8Array) { let s = ''; for (let i = 0; i < x.length; i += 32768) s += String.fromCharCode.apply(null, x.subarray(i, i + 32768)); return { $b: btoa(s) }; } return x instanceof Date ? x.getTime() : x; };
    const call = (f, ...a) => { const q = new XMLHttpRequest(); q.open('POST', 'http://node/call', false); q.send(JSON.stringify({ f, a: a.map(enc) })); const o = JSON.parse(q.responseText); if (o.e) { const e = new Error(o.e); e.code = o.c; throw e; } const v = o.v; if (v && v.$b != null) { const s = atob(v.$b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; } return v; };
    const F = {}; ['readFileSync', 'writeFileSync', 'renameSync', 'unlinkSync', 'mkdirSync', 'readdirSync', 'existsSync', 'copyFileSync', 'appendFileSync', 'utimesSync'].forEach((k) => { F[k] = (...a) => call('fs.' + k, ...a); });
    F.statSync = (f) => { const s = call('fs.statSync', f); return { size: s.size, mtimeMs: s.mtimeMs, isFile: () => s.file }; };
    const P = { join: (...a) => a.join('/').replace(/\/+/g, '/'), basename: (p) => p.split('/').pop(), dirname: (p) => p.split('/').slice(0, -1).join('/'), normalize: (p) => p };
    class B8 extends Uint8Array { static alloc(n) { return new B8(n); } static from(b, o, l) { return b instanceof ArrayBuffer ? new B8(b, o, l) : new B8(b); } static concat(L) { const r = new B8(L.reduce((s, x) => s + x.length, 0)); let o = 0; L.forEach((x) => { r.set(x, o); o += x.length; }); return r; }
      write(s, o) { for (let i = 0; i < s.length; i++) this[o + i] = s.charCodeAt(i); } writeUInt32LE(v, o) { new DataView(this.buffer).setUint32(o, v, true); } writeUInt16LE(v, o) { new DataView(this.buffer).setUint16(o, v, true); } toString() { return new TextDecoder().decode(this); } }
    const M = { fs: F, path: P, os: { homedir: () => HOME, tmpdir: () => HOME + '/tmp' }, https: {}, http: {}, zlib: {}, child_process: { spawn: () => ({ unref() {} }) }, process: { env: { APPDATA: HOME + '/roaming', LOCALAPPDATA: HOME + '/local' } }, buffer: { Buffer: B8 }, crypto: { createHash: () => { let s = ''; const h = { update(x) { s += x; return h; }, digest: () => call('md5', s) }; return h; } } };
    window.cep_node = { require: (n) => M[n] }; window.__keys = []; window.__ev = {};
    window.__adobe_cep__ = { getSystemPath: (k) => k === 'extension' ? 'file://' + ROOT : 'file://' + HOME + '/Documentos', evalScript: (c, cb) => setTimeout(() => cb(/evalFile/.test(c) ? 'OK' : call('host', c)), 5), registerKeyEventsInterest: (s) => window.__keys.push(s), addEventListener: (n, f) => { window.__ev[n] = f; } };
    // so a rede e trocada: o resto do core.js e o de verdade
    let fsv; Object.defineProperty(window, 'FS', { configurable: true, get: () => fsv, set: (v) => { fsv = v; let d; Object.defineProperty(v, 'download', { get: () => async (u, file) => { const r = await fetch('http://node/get?u=' + encodeURIComponent(u)).catch(() => { throw new Error('ENOTFOUND'); }); if (!r.ok) throw new Error('HTTP ' + r.status); F.writeFileSync(file, new Uint8Array(await r.arrayBuffer())); return file; }, set: (x) => { d = x; } });
      Object.defineProperty(v, 'request', { get: () => async (u) => { const r = await fetch('http://node/get?u=' + encodeURIComponent(u)).catch(() => { throw new Error('ENOTFOUND'); }); const t = new B8(await r.arrayBuffer()); return { status: r.status, body: t, headers: {} }; }, set() {} }); } });
  }, { HOME, ROOT });
  const shot = (n) => page.screenshot({ path: path.join(OUT, n + '.png') }), st = () => page.evaluate(() => { const s = FS.audio.state(); return { id: s.id, playing: s.playing, pos: s.pos, r: s.r }; });
  await page.goto('file://' + ROOT + '/index.html');
  await page.waitForSelector('.tile'); await page.waitForFunction(() => document.querySelectorAll('.tile .m').length && [...document.querySelectorAll('.tile .m')].slice(0, 9).every((m) => m.textContent), null, { timeout: 30000 });
  ok(await page.locator('.tile').count() >= 36, 'lista em alta', await page.locator('.tile').count()); await shot('1-alta');
  const names = await page.locator('.tile .n').allTextContents(); console.log('      ' + names.slice(0, 5).join(' | '));

  // tocar
  const t0 = page.locator('.tile').first(), id0 = await t0.getAttribute('data-id');
  await t0.locator('.btn3').click(); await sleep(500); let s = await st(); ok(s.playing && s.id === id0 && s.pos > s.r.a + 0.1, 'toca ao apertar', s.pos.toFixed(2)); await shot('2-tocando');
  await t0.locator('.btn3').click(); s = await st(); ok(!s.playing, 'aperta de novo: pausa'); const p1 = s.pos; await sleep(200); ok(Math.abs((await st()).pos - p1) < 1e-6, 'agulha fica parada');
  await page.locator('.tile').nth(1).locator('.btn3').click(); await sleep(400); s = await st(); ok(s.playing && s.id !== id0, 'outro som troca na hora');

  // abrir e editar
  const long = real ? 0 : names.indexOf('1000 bits troll'), el = page.locator('.tile').nth(Math.max(0, long));
  await el.locator('.open').click(); await page.waitForSelector('.wbox:not([style*="hidden"]) .nd'); await sleep(500); await shot('3-aberto');
  ok(!(await st()).playing, 'abrir outro som para o que tocava');
  console.log('      ' + (await page.locator('.tr').textContent()) + ' | ' + (await page.locator('.db b').textContent()) + ' | ' + (await page.locator('.pk').textContent()));
  const w = await page.locator('.wave').boundingBox(), D = await page.evaluate(() => FS.media.info[FS.editor.current().id].dur), at = (f) => [w.x + w.width * f, w.y + 40];
  await page.mouse.click(...at(0.5)); s = await st(); ok(Math.abs(s.pos - D / 2) < D * 0.01 && !s.playing, 'clicar leva a agulha sem tocar', s.pos.toFixed(3));
  await page.keyboard.press('i'); let R = await page.evaluate(() => FS.editor.rangeOf(FS.editor.current())); ok(R.m === 'manual' && Math.abs(R.a - s.pos) < 1e-6, 'tecla I marca o inicio na agulha', R.a.toFixed(3));
  await page.mouse.move(...at(0.6)); await page.mouse.down(); await page.mouse.move(...at(0.7), { steps: 4 }); await page.mouse.up(); await page.keyboard.press('o'); R = await page.evaluate(() => FS.editor.rangeOf(FS.editor.current())); ok(Math.abs(R.b - D * 0.7) < D * 0.01, 'arrastar a agulha e tecla O marca o fim', R.b.toFixed(3));
  // arrastar a agulha toca pedacinhos do ponto certo; parado, silencio; so clicar, nada
  await page.evaluate(() => { window.__gr = []; const p = AudioBufferSourceNode.prototype, s0 = p.start; window.__s0 = s0; p.start = function (...x) { const d = this.buffer.getChannelData(0); let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); window.__gr.push({ t: performance.now(), pos: FS.audio.state().pos, len: this.buffer.duration, m, e0: Math.abs(d[0]), e1: Math.abs(d[d.length - 1]) }); return s0.apply(this, x); }; });
  const gr = () => page.evaluate(() => window.__gr);
  await page.mouse.click(...at(0.4)); await sleep(150); ok((await gr()).length === 0, 'so clicar na onda nao faz barulho');
  await page.mouse.move(...at(0.45)); await page.mouse.down(); for (let i = 1; i <= 30; i++) { await page.mouse.move(...at(0.45 + i * 0.01)); await sleep(20); } await sleep(200);
  let G = await gr(); ok(G.length >= 6 && G.every((g, i) => g.len <= 0.111 && g.e0 < 1e-4 && g.e1 < 1e-4 && (!i || (g.pos > G[i - 1].pos && g.t - G[i - 1].t > 40))) && G.some((g) => g.m > 0.05), 'arrastar a agulha toca o som aos poucos', G.length + ' pedacinhos'); ok(!(await st()).playing, 'arrastando: nao fica tocando sozinho');
  await sleep(300); ok((await gr()).length === G.length, 'mouse parado: silencio'); for (let i = 1; i <= 10; i++) { await page.mouse.move(...at(0.75 - i * 0.02)); await sleep(20); } await page.mouse.up(); await sleep(150); ok((await gr()).length > G.length, 'para tras tambem toca');
  await page.keyboard.press(' '); await sleep(200); ok((await st()).playing, 'depois de arrastar, Espaco toca normal'); await page.keyboard.press(' '); await page.evaluate(() => { AudioBufferSourceNode.prototype.start = window.__s0; });
  // ima: barrinha gruda na agulha
  await page.mouse.click(...at(0.3)); const nd = (await st()).pos, hb = await page.locator('[data-h=a]').boundingBox(); await page.mouse.move(hb.x + 10, w.y + 80); await page.mouse.down(); await page.mouse.move(w.x + w.width * 0.3 + 5, w.y + 80, { steps: 8 }); await sleep(100); ok(await page.locator('[data-h=a].snap').count() === 1, 'barrinha gruda na agulha'); await page.mouse.up(); R = await page.evaluate(() => FS.editor.rangeOf(FS.editor.current())); ok(Math.abs(R.a - nd) < 1e-6, 'inicio exatamente na agulha', R.a.toFixed(4));
  await page.mouse.click(w.x + w.width * 0.7 - 14, w.y + 40); await page.mouse.move(w.x + w.width * 0.5, w.y + 40); await page.mouse.down(); await page.mouse.move(w.x + w.width * R.b / D - 5, w.y + 40, { steps: 5 }); await page.mouse.up(); ok(Math.abs((await st()).pos - R.b) < 1e-6, 'agulha gruda na barrinha');
  // tocar respeita o trecho
  await page.mouse.click(...at(0.31)); await page.keyboard.press(' '); await sleep(300); s = await st(); ok(s.playing && s.pos > R.a, 'Espaco toca da agulha'); await page.waitForFunction(() => !FS.audio.state().playing, null, { timeout: 15000 }); ok(Math.abs((await st()).pos - R.a) < 1e-6, 'para no fim do trecho e volta ao inicio');
  await page.keyboard.press('ArrowRight'); ok(Math.abs((await st()).pos - R.a - 0.01) < 1e-6, 'seta anda 0,01 s');
  // fades
  for (const [k, f] of [['fi', 0.38], ['fo', 0.6]]) { const h = await page.locator('[data-f=' + k + ']').boundingBox(); await page.mouse.move(h.x + 12, h.y + 12); await page.mouse.down(); await page.mouse.move(w.x + w.width * f, h.y + 12, { steps: 5 }); await page.mouse.up(); }
  R = await page.evaluate(() => FS.editor.rangeOf(FS.editor.current())); ok(R.fi > 0 && R.fo > 0, 'fades pelos quadradinhos', R.fi.toFixed(2) + ' / ' + R.fo.toFixed(2)); await shot('4-editado');
  // zoom e barra
  await page.mouse.move(...at(0.4)); await page.keyboard.down('Alt'); for (let i = 0; i < 12; i++) await page.mouse.wheel(0, -100); await page.keyboard.up('Alt'); await sleep(200);
  const th = () => page.evaluate(() => { const i = document.querySelector('.zb i').style; return [parseFloat(i.left), parseFloat(i.width)]; }); let z1 = await th(); ok(z1[1] < 12, 'Alt + rodinha da zoom', (100 / z1[1]).toFixed(1) + 'x'); await shot('5-zoom');
  const zi = await page.locator('.zb i').boundingBox(); await page.mouse.move(zi.x + zi.width / 2, zi.y + 5); await page.mouse.down(); await page.mouse.move(zi.x + zi.width / 2 + 120, zi.y + 5, { steps: 5 }); await page.mouse.up(); let z2 = await th(); ok(z2[0] > z1[0] + 20 && Math.abs(z2[1] - z1[1]) < 0.01, 'arrastar a barra anda sem mudar o zoom', z1[0].toFixed(0) + '% para ' + z2[0].toFixed(0) + '%');
  const en = await page.locator('.zb em.r').boundingBox(); await page.mouse.move(en.x + 6, en.y + 8); await page.mouse.down(); await page.mouse.move(en.x + 46, en.y + 8, { steps: 4 }); await page.mouse.up(); ok((await th())[1] > z2[1] + 5, 'puxar a ponta da barra muda o zoom');
  await page.mouse.dblclick(...at(0.5)); ok((await th())[1] > 99, 'dois cliques voltam ao normal');
  // volume
  await page.locator('#db').fill('-20'); ok(/−20,0/.test(await page.locator('.db b').textContent()) && await page.locator('#eauto').count() === 1, 'volume do som na mao');

  // arrastar: arquivo certo, volume certo, historico
  await page.evaluate(() => { window.__dt = {}; });
  const dragIt = async (sel) => page.evaluate((q) => { const e = typeof q === 'string' ? document.querySelector(q) : document.querySelectorAll('.tile')[q], d = { setData: (k, v) => { window.__dt[k] = v; }, setDragImage() {} }, ev = new Event('dragstart', { bubbles: true, cancelable: true }); ev.dataTransfer = d; window.__dt = {}; e.dispatchEvent(ev); window.__de = e; return ev.defaultPrevented ? null : window.__dt['com.adobe.cep.dnd.file.0']; }, sel);
  const drop = async (f, tr, t) => { passos = 0; if (tr != null) { const it = new Item(T.CLIP, path.basename(f), f); it.up = root; root.kids.push(it); if (tr >= 0) AU[tr].overwriteClip(it, t); } await page.evaluate(() => window.__de.dispatchEvent(new Event('dragend', { bubbles: true }))); };
  const f1 = await dragIt('#sheet .drag'); ok(f1 && fs.existsSync(f1), 'arrastar entrega o arquivo', path.basename(f1 || '')); ok(Math.abs(wavLen(f1) - (R.b - R.a)) < 0.001, 'arquivo com a duracao exata do trecho', wavLen(f1).toFixed(3));
  const raw = fs.readFileSync(f1), smp = new Int16Array(raw.buffer.slice(raw.byteOffset + 44, raw.byteOffset + raw.length)); ok(smp[0] === 0 && Math.abs(smp[smp.length - 1]) < 40, 'fades dentro do arquivo');
  ok(f1.startsWith(HOME + '/Documentos/ForeverSound/'), 'vai para Documentos do Windows');
  await sleep(100); await drop(f1, 1, 3); await page.waitForFunction(() => /Entrou na A2/.test(document.querySelector('#toast').textContent), null, { timeout: 8000 }); ok(Math.abs(clips()[0].c.db + 20) < 0.02, 'clipe entrou com o volume certo', clips()[0].c.db.toFixed(2) + ' dB');
  ok(passos === 0, 'depois de soltar, nada por cima no historico: um Ctrl+Z tira o som', passos);
  const pasta = () => root.kids.find((k) => k.name === 'ForeverSound');
  // zerar e usar de novo: outro arquivo
  await page.locator('#ezero').click(); R = await page.evaluate(() => FS.editor.rangeOf(FS.editor.current())); ok(R.m === 'auto' && !R.fi && !R.fo, 'Zerar ajustes');
  const f2 = await dragIt('#sheet .drag'); ok(f2 && f2 !== f1 && fs.existsSync(f1), 'ajuste diferente = outro arquivo; o primeiro nao muda'); await sleep(80); await drop(f2, 2, 3); await page.waitForFunction(() => /Entrou na A3/.test(document.querySelector('#toast').textContent), null, { timeout: 8000 });
  ok(Math.abs(clips()[0].c.db + 20) < 0.02, 'volume do clipe antigo nao mudou'); ok(pasta() && pasta().kids.length === 1 && pasta().kids[0].file === f1 && passos === 0, 'o som anterior foi para a pasta ForeverSound ANTES do novo entrar');
  const other = await page.evaluate(() => { const c = FS.editor.current().id, o = Object.keys(FS.media.info).find((k) => k !== c); return JSON.stringify(FS.edits.get(o)); }); ok(other === '{}', 'ajuste de um som nao passa para outro');
  // Ctrl+Z
  const conf = async () => { await sleep(1700); await page.evaluate(() => FS.media.sweep()); await sleep(100); }, item2 = root.kids.find((k) => k.file === f2), cache2 = path.join(HOME, 'local/ForeverSound/cache', path.basename(f2)), clip2 = AU[2].a[0];
  AU[2].a = []; await conf(); ok(passos === 0 && fs.existsSync(f2), 'Ctrl+Z: o plugin so olha (o Ctrl+Shift+Z continua valendo)', passos);
  root.kids = root.kids.filter((k) => k !== item2); await conf(); ok(passos === 0 && fs.existsSync(f2), 'Ctrl+Z de novo, item fora do projeto: o arquivo espera um minuto');
  root.kids.push(item2); AU[2].a = [clip2]; await conf(); ok(passos === 0 && fs.existsSync(f2), 'Ctrl+Shift+Z: o som volta inteiro, sem ficar offline');
  root.kids = root.kids.filter((k) => k !== item2); AU[2].a = []; await conf(); await page.evaluate(() => { const n = Date.now; Date.now = () => n() + 61000; return FS.media.sweep().then(() => { Date.now = n; }); }); ok(!fs.existsSync(f2) && fs.existsSync(cache2), 'passou um minuto: arquivo volta para o cache'); ok(fs.existsSync(f1), 'o outro som continua');
  root.kids.push(item2); AU[2].a = [clip2]; await conf(); ok(fs.existsSync(f2) && item2.fresh, 'refazer bem depois: o arquivo volta para o lugar');
  AU[1].a = []; AU[2].a = []; await conf(); ok(passos === 0 && fs.existsSync(f1), 'saiu da timeline: fica no projeto por enquanto'); const item1 = pasta().kids[0];
  // Ctrl+Z com o foco no painel, logo depois de soltar (sem clicar na timeline)
  { const nK = () => page.evaluate(() => /"keyCode":90/.test(window.__keys[window.__keys.length - 1])), quer = async (n, t) => { for (let i = 0; i < 40 && clips().length !== n; i++) await sleep(50); ok(clips().length === n, t, clips().length); };
    H = []; hi = 0; let minha = 0; passo(() => { minha--; }, () => { minha++; }); minha = 1; // uma edicao da pessoa, antes do som
    const n = clips().length, f = await dragIt('#sheet .drag'); await sleep(80); await drop(f, 2, 9); ok(await nK(), 'soltou: o painel pede o Ctrl+Z para ele'); await page.keyboard.press('Control+z');
    await sleep(600); await quer(n, 'um Ctrl+Z no painel, mesmo na hora de soltar, tira o som'); ok(minha === 1, 'a edicao de antes do som nao foi desfeita');
    await page.keyboard.press('Control+Shift+Z'); await quer(n + 1, 'um Ctrl+Shift+Z traz de volta'); await page.keyboard.press('Control+z'); await quer(n, 'e tira de novo'); ok(minha === 1, 'a edicao continua la');
    await page.keyboard.press('Control+Shift+Z'); await quer(n + 1, 'de volta'); await page.locator('#db').fill('-18'); ok(!(await nK()), 'mexeu num ajuste: o Ctrl+Z do painel desliga'); await page.keyboard.press('Control+z'); await sleep(300); ok(clips().length === n + 1 && minha === 1, 'e nao desfaz nada sem querer');
    qeU.undo(); H = []; hi = 0; await conf(); await page.locator('#ezero').click(); await page.evaluate((x) => FS.media.release(x), f); }
  // solto no painel Projeto: fica
  await page.locator('#eclose').click(); await page.locator('.tile').nth(3).hover(); await sleep(400); const f3 = await dragIt(3); await sleep(80); await drop(f3, -1); await page.waitForFunction(() => /painel Projeto/.test(document.querySelector('#toast').textContent), null, { timeout: 15000 }); await sleep(1700); await page.evaluate(() => FS.media.sweep()); ok(fs.existsSync(f3), 'solto no painel Projeto: fica guardado');
  ok(!(pasta() && pasta().kids.includes(item1)) && !fs.existsSync(f1), 'o som que saiu da timeline sai do projeto quando outro entra');
  // cancelou
  await page.locator('.tile').nth(4).hover(); await sleep(400); const f4 = await dragIt(4); await sleep(80); await drop(f4, null); await sleep(9500); for (let i = 0; i < 20 && fs.existsSync(f4); i++) { await page.evaluate(() => FS.media.sweep()); await sleep(250); } ok(fs.existsSync(f3), 'solto no painel Projeto: continua la depois de outro som'); ok(!fs.existsSync(f4), 'soltou fora do Premiere: arquivo volta para o cache');
  // inserir na agulha
  V[0].overwriteClip(new Item(T.CLIP, 'video', 'C:/v.mp4'), 0); AU[0].overwriteClip(V[0].a[0].projectItem, 0); AU[1].lock = true; await page.locator('.tile').nth(5).click({ button: 'right' }); await shot('6-menu'); const n0 = clips().length; await page.getByText('Inserir na agulha').click(); await page.waitForFunction(() => /Entrou na A/.test(document.querySelector('#toast').textContent), null, { timeout: 8000 }); const nw = clips().find((x) => x.c.start.seconds === 5); ok(clips().length === n0 + 1 && nw && nw.t >= 2, 'inserir na agulha: pula faixa ocupada e com cadeado', nw && 'A' + (nw.t + 1)); AU[1].lock = false;
  // inserido pelo botao: pode deixar mais de um passo, e um Ctrl+Z tira tudo
  { volPasso = true; const n = clips().length, V0 = V[0].a; V[0].a = []; await page.locator('.tile').nth(8).click({ button: 'right' }); await page.getByText('Inserir na agulha').click(); for (let i = 0; i < 80 && clips().length === n; i++) await sleep(100); await sleep(300); const h1 = hi; await page.keyboard.press('Control+z'); for (let i = 0; i < 40 && clips().length !== n; i++) await sleep(50); ok(clips().length === n && h1 - hi === 2, 'inserir na agulha: um Ctrl+Z tira, mesmo com dois passos', h1 - hi);
    await page.keyboard.press('Control+Shift+Z'); await sleep(300); ok(clips().length === n + 1 && hi === h1, 'e um Ctrl+Shift+Z refaz os dois'); await page.keyboard.press('Control+z'); await sleep(300); volPasso = false; V[0].a = V0; }
  // baixar + Ctrl+Z nao tira
  await page.locator('.tile').nth(6).click({ button: 'right' }); await page.locator('#menu').getByText('Baixar').click(); await page.waitForFunction(() => /Baixado/.test(document.querySelector('#toast').textContent), null, { timeout: 8000 }); ok(true, 'baixar', await page.locator('#toast').textContent());
  await page.locator('.tile').nth(7).hover(); await page.locator('.tile').nth(7).locator('.star').click();
  // nivelador
  const m0 = await page.locator('.tile .m').allTextContents(); ok(m0.filter(Boolean).every((t) => /^[\d,]+ s$/.test(t)), 'na lista: so a duracao', m0[2]);
  await page.locator('.tile .open').nth(2).click(); await sleep(500); const d0 = await page.locator('.db b').textContent(); await page.locator('#lev').click(); const d1 = await page.locator('.db b').textContent(); ok(d0 !== d1 && /^0,0 dB/.test(d1), 'nivelador desligado: volume original', d0 + ' > ' + d1); await page.locator('#lev').click(); await page.locator('#eclose').click();
  // historico
  await page.getByRole('button', { name: 'Histórico', exact: true }).click(); await sleep(400); const hr = await page.locator('.row').count(); ok(hr >= 3 && hr <= 4, 'historico', hr); await shot('7-historico'); await page.locator('.rm').first().click(); ok(await page.locator('.row').count() === hr - 1, 'tirar do historico'); 
  // favoritos: aba propria, mais usados primeiro
  await page.getByRole('button', { name: 'Favoritos', exact: true }).click(); ok(await page.locator('.tile').count() === 1, 'aba Favoritos');
  await page.getByRole('button', { name: 'Em alta', exact: true }).click(); await page.waitForSelector('.tile'); for (const i of [8, 3, 5]) { await page.locator('.tile').nth(i).hover(); await page.locator('.tile').nth(i).locator('.star').click(); }
  const ids = await page.locator('.tile').evaluateAll((L) => L.map((e) => e.dataset.id)), un = await page.evaluate((L) => L.map((i) => FS.uses.get(i)), ids); ok(un[3] === 4 && un[5] === 1 && un[8] === 1 && un[7] === 0, 'conta os usos', un.slice(0, 9).join(' '));
  await page.locator('.tile').nth(3).click({ button: 'right' }); await page.getByText('Inserir na agulha').click(); await page.waitForFunction((i) => FS.uses.get(i) === 4, ids[3], { timeout: 8000 });
  await page.getByRole('button', { name: 'Favoritos', exact: true }).click(); await sleep(300); const fo = await page.locator('.tile').evaluateAll((L) => L.map((e) => e.dataset.id)); ok(fo.join() === [ids[3], ids[5], ids[8], ids[7]].join(), 'os mais usados primeiro'); await shot('16-favoritos');
  ok(await page.evaluate(() => { const n = document.querySelector('nav'); return n.scrollWidth <= n.clientWidth; }), 'as 5 abas cabem na largura padrao');
  await page.locator('.tile').nth(3).hover(); await page.locator('.tile').nth(3).locator('.star').click(); ok(await page.locator('.tile').count() === 3, 'tirar a estrela tira da aba');
  // busca
  await page.locator('#q').click(); await page.keyboard.type('vine', { delay: 40 }); await page.waitForSelector('#sug .si'); await sleep(500); await shot('8-busca'); const keys = await page.evaluate(() => window.__keys[window.__keys.length - 1].length); ok(keys > 100, 'digitando: teclas ficam no painel'); ok(await page.locator('#sug .si').count() >= 5, 'previsoes', (await page.locator('#sug .si').allTextContents()).slice(0, 3).join(' | ')); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await page.waitForSelector('.tile'); ok(/Busca/.test(await page.locator('h1').textContent()), 'resultado da busca', await page.locator('.tile').count());
  // X tira uma busca da lista
  await page.evaluate(() => { FS.recent.add('bruh'); FS.recent.add('aplausos'); }); await page.locator('#q').fill(''); await page.waitForSelector('#sug .sx'); const r0 = await page.evaluate(() => FS.recent.all().slice()); await shot('9-recentes');
  await page.locator('#sug .sr', { hasText: 'bruh' }).locator('.sx').click(); const r1 = await page.evaluate(() => FS.recent.all().slice()); ok(r0.includes('bruh') && r1.length === r0.length - 1 && !r1.includes('bruh') && await page.locator('#sug .si').count() === r1.length && await page.evaluate(() => document.activeElement.id) === 'q', 'X tira so aquela busca e a lista continua aberta', r0.length + ' > ' + r1.length);
  ok(!/bruh/.test(fs.readFileSync(await page.evaluate(() => FS.paths.recent), 'utf8')), 'a busca tirada nao volta ao reabrir');
  while (await page.locator('#sug .sx:visible').count()) await page.locator('#sug .sx').first().click(); ok(await page.locator('#sug').isHidden(), 'tirou todas: a lista some'); await page.locator('#q').press('Escape');
  // categorias, config, rolagem
  await page.getByRole('button', { name: 'Categorias', exact: true }).click(); await shot('9-categorias'); await page.getByRole('button', { name: real ? 'Anime e mangá' : 'Memes' }).click(); await page.waitForSelector('.tile'); ok(true, 'categoria', await page.locator('.tile').count());
  await page.locator('#cfg').click(); await sleep(400); await shot('10-config'); ok(/v\d+\.\d+\.\d+/.test(await page.locator('main').textContent()) && /by revmpt/.test(await page.locator('main').textContent()), 'configuracoes com versao e by revmpt');
  await page.getByRole('button', { name: 'Em alta', exact: true }).click(); await page.waitForSelector('.tile'); await page.evaluate(() => { const m = document.querySelector('main'); m.scrollTop = m.scrollHeight; }); await page.waitForFunction(() => document.querySelectorAll('.tile').length > 40, null, { timeout: 15000 }); ok(true, 'rolar traz mais sons', await page.locator('.tile').count());
  // sem internet: historico toca, lista guardada aparece
  state.off = true; await page.close(); page = await cx.newPage(); page.on('pageerror', (e) => errs.push(e.message)); await page.goto('file://' + ROOT + '/index.html', { waitUntil: 'commit' }); await page.waitForSelector('.warnbar', { timeout: 15000 }); ok(await page.locator('.tile').count() >= 36, 'sem internet: ultima lista + aviso'); await shot('11-offline'); await page.getByRole('button', { name: 'Histórico', exact: true }).click(); await page.locator('.row .btn3').first().click(); await sleep(600); ok((await st()).playing, 'sem internet: usados ainda tocam'); state.off = false;
  // atualizacao: o pop-up aparece sozinho, mas espera o som tocando acabar
  const vm0 = fs.readFileSync(path.join(ROOT, 'CSXS/manifest.xml'), 'utf8').match(/BundleVersion="([^"]+)/)[1]; state.nova = true;
  await page.locator('.row .btn3').first().click(); if (!(await st()).playing) await page.locator('.row .btn3').first().click(); await page.evaluate(() => { const n = Date.now; Date.now = () => n() + 6e5; window.dispatchEvent(new Event('focus')); Date.now = n; }); await page.waitForSelector('#upd:not([hidden])'); ok(await page.locator('#up').isHidden() || !(await st()).playing, 'som tocando: o aviso espera');
  await page.evaluate(() => { FS.audio.stop(); }); await page.waitForSelector('#up:not([hidden])', { timeout: 6000 }); const ut = await page.locator('#up').textContent(); ok(/Versão 9\.0\.0 disponível/.test(ut) && ut.includes(vm0) && !/###|Como instalar/.test(ut), 'pop-up de atualizacao'); await sleep(400); await shot('14-atualizar');
  await page.getByRole('button', { name: 'Depois' }).click(); await sleep(1800); ok(await page.locator('#up').isHidden() && await page.locator('#upd').isVisible(), 'Depois: fecha e deixa o botao no topo');
  await page.locator('#cfg').click(); await page.getByRole('button', { name: 'Procurar atualizações' }).click(); await page.waitForSelector('#up:not([hidden])'); ok(true, 'Procurar atualizacoes abre o aviso');
  await page.evaluate(() => { window.__ap = FS.updater.apply; FS.updater.apply = async (i, f) => { f('Baixando… 60%', 0.6); await new Promise((r) => setTimeout(r, 900)); throw new Error('o download veio incompleto'); }; }); await page.getByRole('button', { name: 'Atualizar agora' }).click(); await sleep(400); await shot('15-baixando'); await page.waitForSelector('#up .bad'); ok(/download veio incompleto/.test(await page.locator('#up').textContent()), 'falhou: explica e oferece tentar de novo');
  await page.evaluate(() => { window.__antes = 1; FS.updater.apply = async (i, f) => { f('Instalando…', 1); }; }); state.nova = false; await page.getByRole('button', { name: 'Tentar de novo' }).click(); await page.waitForFunction(() => !window.__antes && document.querySelector('.tile'), null, { timeout: 8000 }); ok(await page.locator('#up').isHidden(), 'atualizou: o painel recarrega sozinho');
  // instalador rodado por fora, com o manifest em outro formato: recarrega tambem, sem pedir para fechar o Premiere
  const vf = await page.evaluate(() => FS.version); await page.evaluate(() => { window.__antes = 1; FS.updater.onDisk = () => '9.9.9'; window.dispatchEvent(new Event('focus')); }); await page.waitForFunction(() => !window.__antes && document.querySelector('.tile'), null, { timeout: 8000 }); ok(await page.locator('#up').isHidden() && await page.evaluate(() => FS.version) === vf, 'instalou por fora: recarrega sem pedir para fechar o Premiere');
  // largo e estreito
  await page.setViewportSize({ width: 960, height: 680 }); await page.getByRole('button', { name: 'Em alta', exact: true }).click(); await page.waitForSelector('.tile'); await page.locator('.tile .open').first().click(); await sleep(900); await shot('12-largo'); await page.setViewportSize({ width: 270, height: 600 }); await sleep(300); await shot('13-estreito');
  const E = errs.filter((e) => !/Failed to load|ERR_FAILED/.test(e)); ok(!E.length, 'sem erros no painel', E.slice(0, 3).join(' || '));
  console.log(bad ? bad + ' FALHAS' : 'TUDO OK'); await b.close(); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error('PAROU:', e.message.slice(0, 600)); process.exit(2); });
