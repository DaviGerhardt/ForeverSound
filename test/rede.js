// Confere download e paginas do core.js de verdade, com um servidor que falha de proposito
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), zlib = require('zlib');
const H = fs.mkdtempSync(path.join(os.tmpdir(), 'fsrede-')); process.env.APPDATA = H; process.env.LOCALAPPDATA = H;
global.window = { require, addEventListener() {} }; global.document = { addEventListener() {} }; global.location = { pathname: '/x/index.html' };
require('../extension/js/core.js'); const FS = window.FS; let bad = 0; const ok = (c, t) => { if (!c) bad++; console.log((c ? '  ok  ' : 'FALHA ') + t); };
const big = Buffer.alloc(300000, 7), srv = http.createServer((q, r) => {
  if (q.url === '/ir') { r.writeHead(302, { location: '/ok' }); return r.end(); }
  if (q.url === '/ok') { r.writeHead(200, { 'content-length': big.length }); return r.end(big); }
  if (q.url === '/corta') { r.writeHead(200, { 'content-length': big.length }); r.write(big.subarray(0, 1000)); return setTimeout(() => r.destroy(), 50); }
  if (q.url === '/gz') { r.writeHead(200, { 'content-encoding': 'gzip' }); return r.end(zlib.gzipSync('olá')); }
  r.writeHead(404); r.end();
}).listen(0, async () => {
  const U = 'http://127.0.0.1:' + srv.address().port, f = path.join(H, 'a.mp3'), e = async (p) => { try { await p; return ''; } catch (x) { return x.message; } };
  await FS.download(U + '/ir', f); ok(fs.statSync(f).size === big.length, 'baixa inteiro, com redirecionamento');
  const g = path.join(H, 'b.mp3'); ok(/interrompida|incompleto|aborted/.test(await e(FS.download(U + '/corta', g))) && !fs.existsSync(g), 'conexao cortada: avisa e nao deixa arquivo pela metade');
  ok(/404/.test(await e(FS.download(U + '/nada', g))), 'som que nao existe mais');
  ok((await FS.request(U + '/gz')).body.toString() === 'olá', 'pagina comprimida');
  console.log(bad ? 'FALHOU' : 'TUDO OK'); process.exit(bad);
});
