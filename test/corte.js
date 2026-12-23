// Confere o corte automatico com sons de verdade: node test/corte.js <pasta com mp3>
const fs = require('fs'), path = require('path'), cp = require('child_process');
global.window = { FS: { node: { Buffer } } }; require('../extension/js/audio.js');
const A = window.FS.audio, SR = 48000;
let bad = 0;
for (const dir of process.argv.slice(2)) for (const f of fs.readdirSync(dir)) {
  const raw = cp.execFileSync('ffmpeg', ['-v', 'error', '-i', path.join(dir, f), '-ac', '2', '-ar', SR, '-f', 'f32le', '-'], { maxBuffer: 1 << 30 });
  const x = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length - raw.length % 8)), n = x.length / 2, ch = [new Float32Array(n), new Float32Array(n)];
  for (let i = 0; i < n; i++) for (let c = 0; c < 2; c++) ch[c][i] = Math.max(-1, Math.min(1, x[i * 2 + c]));
  const a = { ch, len: n, dur: n / SR }, m = A.measure(a), k = Math.round(m.st * SR);
  let p = 0; for (const d of ch) for (let i = 0; i < k; i++) p = Math.max(p, Math.abs(d[i]));
  const lost = 20 * Math.log10(p || 1e-6) - m.pk, W = Math.round(SR * 0.02); let nx = [];
  for (let b = 0; b < 6; b++) { let q = 0; for (let i = k + b * W; i < k + b * W + W && i < n; i++) q = Math.max(q, Math.abs(ch[0][i])); nx.push(Math.round(20 * Math.log10(q || 1e-6))); }
  if (lost > -33) bad++;
  console.log(f.slice(0, 32).padEnd(33), 'corta', m.st.toFixed(3), '| o mais alto que saiu', lost.toFixed(0).padStart(5), 'dB do pico | depois:', nx.join(' '));
}
console.log(bad ? bad + ' COM PERDA' : 'nenhum som perdeu parte audivel'); process.exit(bad ? 1 : 0);
