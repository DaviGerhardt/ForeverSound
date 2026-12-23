// Desenha as imagens do instalador (logo e botao apertando) a partir do logo do painel.
// node release/arte.js   (precisa do Playwright e do ImageMagick)
const { chromium } = require('playwright'), fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const OUT = path.join(__dirname, 'setup'), ANIM = path.join(OUT, 'anim'), TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'arte-')), N = 24;
const conv = (a) => execFileSync('convert', a);
// O logo e o proprio botao "Fliperama" dos sons, com o aro aceso e a onda gravada na tampa.
// p = 0 solto, 1 apertado; w = 0..1 som saindo (-1 = parado)
const BARS = [[-15, 7], [-7.5, 15], [0, 23], [7.5, 15], [15, 7]];
function logo(p, w, id) {
  const cy = 43.5 + p * 7, n = (x) => +x.toFixed(2), g = (k) => `url(#${id}${k})`;
  const bars = BARS.map(([x, h], i) => { const k = w < 0 ? 1 : 0.62 + 0.38 * Math.abs(Math.sin(w * Math.PI * 2 + i * 1.15)) + p * 0.25, H = h * k * 0.94; return `<rect x="${n(50 + x * 0.86 - 1.9)}" y="${n(cy + 0.6 - H / 2)}" width="3.8" height="${n(H)}" rx="1.9"/>`; }).join('');
  return `<ellipse cx="50" cy="90" rx="47" ry="9" fill="${g('S')}"/>` +
    `<ellipse cx="50" cy="51" rx="47" ry="44.500" fill="${g('B')}"/><ellipse cx="50" cy="51" rx="46.200" ry="43.700" fill="none" stroke="${g('R')}" stroke-width="1.500"/>` +
    `<ellipse cx="50" cy="51" rx="40" ry="37.800" fill="#06070b"/><ellipse cx="50" cy="51" rx="37.600" ry="35.400" fill="none" stroke="${g('L')}" stroke-width="8" opacity="${n(0.22 + p * 0.3)}"/><ellipse cx="50" cy="51" rx="37.600" ry="35.400" fill="none" stroke="${g('L')}" stroke-width="2.600"/>` +
    `<ellipse cx="50" cy="53.500" rx="32.500" ry="30.700" fill="${g('W')}"/><path d="M17.500 ${n(cy)}V53.500A32.500 30.700 0 0 0 82.500 53.500V${n(cy)}z" fill="${g('W')}"/>` +
    `<ellipse cx="50" cy="${n(cy)}" rx="32.500" ry="30.700" fill="${g('C')}"/><ellipse cx="50" cy="${n(cy)}" rx="32.500" ry="30.700" fill="${g('G')}"/><ellipse cx="50" cy="${n(cy)}" rx="31.800" ry="30" fill="none" stroke="${g('E')}" stroke-width="1.400"/>` +
    `<ellipse cx="50" cy="${n(cy + 1)}" rx="23.500" ry="21.800" fill="${g('D')}"/><ellipse cx="50" cy="${n(cy + 1)}" rx="23.500" ry="21.800" fill="none" stroke="#fff" stroke-opacity=".16" stroke-width=".7"/>` +
    `<g fill="#1a2a7a" opacity=".45" transform="translate(0 1.200)">${bars}</g><g fill="#fff">${bars}</g>`;
}
const defs = (id) => { const L = (k, st, v) => `<linearGradient id="${id}${k}" x1="0" y1="0" x2="${v || 0}" y2="1">${st.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a == null ? '' : ` stop-opacity="${a}"`}/>`).join('')}</linearGradient>`;
  return L('B', [[0, '#59617a'], [0.45, '#2b303e'], [1, '#141720']]) + L('R', [[0, '#fff', 0.6], [0.5, '#fff', 0.06], [1, '#fff', 0.2]]) + L('L', [[0, '#8fd0ff'], [0.5, '#7d9bff'], [1, '#b07bff']], 1) + L('W', [[0, '#3b4fc0'], [1, '#2a2a86']]) + L('C', [[0, '#8fb4ff'], [0.5, '#6f86ff'], [1, '#7a5cf5']], 0.4) + L('E', [[0, '#fff', 0.95], [0.4, '#fff', 0.12], [1, '#fff', 0.28]]) + L('D', [[0, '#1b1f78', 0.3], [1, '#fff', 0.14]]) +
    `<radialGradient id="${id}G" cx=".5" cy="0" r="1"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset=".5" stop-color="#fff" stop-opacity=".04"/><stop offset=".65" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></radialGradient><radialGradient id="${id}S"><stop offset=".4" stop-color="#000" stop-opacity=".6"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>`; };
function art(p, w) {
  const ring = (k) => { const t = (w + k / 3) % 1; return `<ellipse cx="50" cy="51" rx="${(47 + t * 21).toFixed(2)}" ry="${(44.5 + t * 20).toFixed(2)}" fill="none" stroke="#7d9bff" stroke-width="1" opacity="${(Math.sin(t * Math.PI) * 0.4).toFixed(3)}"/>`; };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${w < 0 ? '1 4 98 94' : '-20 -19 140 140'}" width="100%" height="100%"><defs>${defs('g')}</defs>${w < 0 ? '' : ring(0) + ring(1) + ring(2)}${logo(p, w, 'g')}</svg>`;
}
const press = (i) => { const t = i / N; return t < 0.12 ? t / 0.12 : t < 0.2 ? 1 : t < 0.42 ? 1 - (t - 0.2) / 0.22 : 0; };
const wave = (i) => i / N;
(async () => {
  fs.mkdirSync(ANIM, { recursive: true }); fs.readdirSync(ANIM).forEach((f) => /\.bmp$/.test(f) && fs.unlinkSync(path.join(ANIM, f)));
  // o mesmo logo no painel
  const ix = path.join(__dirname, '../extension/index.html'), H0 = fs.readFileSync(ix, 'utf8');
  fs.writeFileSync(ix, H0.replace(/<!--logo-->[\s\S]*<!--\/logo-->/, '<!--logo--><defs>' + defs('l') + '</defs><symbol id="logo" viewBox="1 4 98 94">' + logo(0, -1, 'l') + '</symbol><!--/logo-->'));
  const b = await chromium.launch(), pg = await b.newPage();
  const shot = async (W, H, body, out, clear) => { await pg.setViewportSize({ width: W, height: H }); await pg.setContent(`<style>*{margin:0;box-sizing:border-box}body{width:${W}px;height:${H}px;overflow:hidden;font-family:'Segoe UI',Inter,sans-serif}</style>` + body); await pg.screenshot({ path: out, omitBackground: !!clear }); };
  const bmp = (png, out) => conv([png, '-background', '#1c1c1c', '-flatten', '-type', 'TrueColor', '-define', 'bmp:format=bmp3', 'BMP3:' + out]);
  const side = (W, H, p, w) => { const s = Math.round(W * 0.66); return `<div style="position:relative;width:${W}px;height:${H}px;background:radial-gradient(circle at 50% 38%,#1c2540,#11141d 58%,#0e1015)"><div style="position:absolute;left:${(W - s) / 2}px;top:${H * 0.205}px;width:${s}px;height:${s}px">${art(p, w)}</div><div style="position:absolute;left:0;right:0;top:${H * 0.585}px;text-align:center;color:#f2f4f8;font-weight:700;font-size:${W * 0.107}px;letter-spacing:-.01em">ForeverSound</div><div style="position:absolute;left:0;right:0;top:${H * 0.655}px;text-align:center;color:#98a0b0;font-size:${W * 0.062}px">by revmpt</div></div>`; };
  const small = (S, p) => `<div style="width:${S}px;height:${S}px;padding:${S * 0.045}px"><div style="width:100%;height:100%;border-radius:${S * 0.2}px;background:linear-gradient(#1a2033,#0f1116);padding:${S * 0.05}px">${art(p, -1)}</div></div>`;
  const t = path.join(TMP, 't.png');
  for (const [W, H] of [[164, 314], [205, 392], [246, 471], [287, 549], [328, 628], [410, 785]]) { await shot(W, H, side(W, H, 0, 0), t); bmp(t, path.join(OUT, `wizard-${W}.bmp`)); }
  for (const S of [55, 69, 82, 96, 110, 138]) { await shot(S, S, small(S, 0), t, true); bmp(t, path.join(OUT, `small-${S}.bmp`)); }
  for (let i = 0; i < N; i++) {
    const n = String(i).padStart(2, '0');
    for (const [W, H] of [[164, 314], [246, 471], [328, 628]]) { await shot(W, H, side(W, H, press(i), wave(i)), t); const y0 = Math.round(H * 0.2), s = Math.round(H * 0.36); conv([t, '-crop', `${W}x${s}+0+${y0}`, '+repage', '-type', 'TrueColor', '-define', 'bmp:format=bmp3', 'BMP3:' + path.join(ANIM, `w${W}-${n}.bmp`)]); }
    for (const S of [55, 82, 110]) { await shot(S, S, small(S, press(i)), t, true); bmp(t, path.join(ANIM, `s${S}-${n}.bmp`)); }
  }
  const pngs = []; for (const S of [16, 24, 32, 48, 64, 128, 256]) { const f = path.join(TMP, S + '.png'); await shot(S, S, small(S, 0), f, true); pngs.push(f); }
  conv(pngs.concat(path.join(OUT, 'icon.ico'))); await b.close(); console.log('ok');
})();
