// ForeverSound - by revmpt
// Tudo do som: decodificar, medir, achar o comeco, montar o trecho pronto e tocar.
// O que voce ouve e o que vai para o Premiere saem da MESMA funcao (segment).
(function () {
  'use strict';
  const FS = window.FS;
  const SR = 48000; // o som entra no Premiere em 48 kHz, o padrao de video

  // ---------- decodificar ----------
  let dctx = null;
  function decode(arrayBuffer) {
    dctx = dctx || new OfflineAudioContext(2, 1, SR);
    return dctx.decodeAudioData(arrayBuffer).then(function (buf) {
      const ch = [];
      for (let c = 0; c < Math.min(2, buf.numberOfChannels); c++) {
        const d = buf.getChannelData(c);
        // som estourado passa do maximo no MP3: aqui ele estoura no mesmo ponto que no site
        for (let i = 0; i < d.length; i++) { if (d[i] > 1) d[i] = 1; else if (d[i] < -1) d[i] = -1; }
        ch.push(d);
      }
      return { ch: ch, len: buf.length, dur: buf.length / SR, bytes: buf.length * 4 * ch.length };
    });
  }

  // ---------- medir ----------
  const toDb = function (v) { return v > 0 ? 20 * Math.log10(v) : -120; };

  // o trecho de 0,1 segundo mais forte (media), em dB. A mesma conta do nivelador do ForeverDeck.
  function level(a) {
    const win = Math.round(SR * 0.1); let best = 0;
    for (let i = 0; i < a.len; i += win) {
      const e = Math.min(a.len, i + win); let sum = 0;
      if (i > 0 && e - i < win / 2) break;
      for (const d of a.ch) for (let j = i; j < e; j++) sum += d[j] * d[j];
      const m = sum / ((e - i) * a.ch.length); if (m > best) best = m;
    }
    return best > 0 ? 10 * Math.log10(best) : -120;
  }
  function peaks(a, win) {
    const out = [];
    for (let i = 0; i < a.len; i += win) {
      const e = Math.min(a.len, i + win); let p = 0;
      for (const d of a.ch) for (let j = i; j < e; j++) { const v = d[j] < 0 ? -d[j] : d[j]; if (v > p) p = v; }
      out.push(p);
    }
    return out;
  }

  // Onde o som comeca de verdade (em segundos).
  // 1. acha o primeiro ponto que da para ouvir (ate 40 dB abaixo do pico);
  // 2. se dali vem um chiado parado e baixinho antes do som, pula o chiado;
  // 3. volta pela subida do som ate o fundo, para o ataque entrar inteiro.
  const STEP = 0.002;
  function findStart(a) {
    const L = peaks(a, Math.round(SR * STEP)).map(toDb);
    const top = L.reduce(function (m, v) { return v > m ? v : m; }, -120);
    if (top < -50) return 0; // arquivo quase mudo: nao mexe
    const onset = function (thr, from) {
      for (let i = from; i + 2 < L.length; i++) if (L[i] > thr && L[i + 1] > thr && L[i + 2] > thr) return i;
      return -1;
    };
    // comeca no silencio de verdade? (senao o arquivo ja comeca no som)
    let k = onset(top - 40, 0);
    if (k < 0) return 0;
    // blocos de 10 ms a partir dali: um fundo parado, bem baixo, por mais de 0,12 segundo
    const B = [];
    for (let i = k; i + 5 <= L.length && B.length < 1000; i += 5) B.push(Math.max(L[i], L[i + 1], L[i + 2], L[i + 3], L[i + 4]));
    if (B.length > 12) {
      const head = B.slice(0, 12).sort(function (x, y) { return x - y; }), med = head[6];
      if (med < top - 33) {
        let n = 0; while (n < B.length && B[n] < med + 6 && B[n] > med - 8) n++;
        const after = B.slice(n, n + 6);
        if (n >= 12 && after.length && Math.max.apply(null, after) > med + 10) {
          const k2 = onset(med + 6, k + n * 5 - 5);
          if (k2 > k) k = k2;
        }
      }
    }
    // a subida: enquanto fica mais baixo para tras, ainda e o ataque (ate 0,05 segundo)
    const env = function (i) { return Math.max(L[i], i > 0 ? L[i - 1] : -120, i > 1 ? L[i - 2] : -120); };
    let s = k; const floor = top - 62;
    while (s > 0 && k - s < 25 && L[s - 1] > floor && env(s - 1) <= env(s) + 0.5) s--;
    const t = s * STEP - 0.004;
    return t < 0.006 ? 0 : Math.round(t * 1000) / 1000;
  }

  function measure(a) {
    let pk = 0; for (const d of a.ch) for (let i = 0; i < a.len; i++) { const v = d[i] < 0 ? -d[i] : d[i]; if (v > pk) pk = v; }
    return { v: 1, dur: a.dur, lv: Math.round(level(a) * 10) / 10, pk: Math.round(toDb(pk) * 10) / 10, st: findStart(a) };
  }

  // ---------- o trecho pronto: corte + fades ----------
  // r: { a, b, fi, fo } em segundos. Devolve [Float32Array por canal]
  function segment(a, r) {
    const i0 = Math.max(0, Math.min(a.len - 1, Math.round(r.a * SR))), i1 = Math.max(i0 + 1, Math.min(a.len, Math.round(r.b * SR)));
    const n = i1 - i0, fi = Math.min(n, Math.round((r.fi || 0) * SR)), fo = Math.min(n, Math.round((r.fo || 0) * SR));
    // um corte no meio da onda daria um estalo: 1 ms na entrada e 3 ms na saida, so onde houve corte
    const ei = i0 > 0 && !fi ? Math.min(n, 48) : 0, eo = i1 < a.len && !fo ? Math.min(n, 144) : 0;
    return a.ch.map(function (d) {
      const o = new Float32Array(n); o.set(d.subarray(i0, i1));
      for (let i = 0; i < fi; i++) o[i] *= Math.sin((i / fi) * Math.PI / 2);
      for (let i = 0; i < fo; i++) o[n - 1 - i] *= Math.sin((i / fo) * Math.PI / 2);
      for (let i = 0; i < ei; i++) o[i] *= i / ei;
      for (let i = 0; i < eo; i++) o[n - 1 - i] *= i / eo;
      return o;
    });
  }

  // WAV 16 bits (Buffer do Node), pronto para o Premiere
  function wav(ch) {
    const B = window.FS.node.Buffer, n = ch[0].length, c = ch.length, size = n * c * 2;
    const h = B.alloc(44), pcm = new Int16Array(n * c);
    h.write('RIFF', 0); h.writeUInt32LE(36 + size, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(c, 22);
    h.writeUInt32LE(SR, 24); h.writeUInt32LE(SR * c * 2, 28); h.writeUInt16LE(c * 2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(size, 40);
    for (let k = 0; k < c; k++) { const d = ch[k]; for (let i = 0, j = k; i < n; i++, j += c) { const v = d[i] * 32767; pcm[j] = v < 0 ? v - 0.5 : v + 0.5; } }
    return B.concat([h, B.from(pcm.buffer, pcm.byteOffset, pcm.byteLength)]);
  }

  // ---------- tocar ----------
  // Um som por vez, direto da memoria: comeca e termina no ponto exato, sem engasgo.
  let ctx = null, sleepT = 0;
  const P = { id: null, a: null, r: null, pos: 0, playing: false, loop: false, db: 0, vol: 1, src: null, g: null, t0: 0, off: 0, n: 0 };
  function wake() {
    if (!ctx || ctx.state === 'closed') ctx = new AudioContext({ latencyHint: 'interactive' });
    if (ctx.state !== 'running') ctx.resume().catch(function () {});
    clearTimeout(sleepT); sleepT = setTimeout(function () { if (ctx && !P.playing) ctx.suspend().catch(function () {}); }, 120000);
    return ctx;
  }
  function gain() { return Math.pow(10, P.db / 20) * P.vol; }
  function lat() { return ctx ? (ctx.outputLatency || ctx.baseLatency || 0) : 0; }
  // o ponto que voce esta ouvindo agora
  function pos() {
    if (!P.playing || !P.src) return P.pos;
    const len = P.r.b - P.r.a; let t = P.off + Math.max(0, ctx.currentTime - P.t0 - lat());
    if (P.loop && t >= len) t = t % len;
    return P.r.a + Math.min(len, t);
  }
  function halt() {
    const s = P.src, g = P.g; P.src = null; P.g = null;
    if (s) fade(s, g);
  }
  // 5 ms para baixar: parar no meio da onda estala
  function fade(s, g) {
    s.onended = null;
    try { const t = ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + 0.005); s.stop(t + 0.01); } catch (e) { try { s.stop(); } catch (x) {} }
  }
  // Arrastando a agulha: toca um pedacinho de onde ela passou, um emendado no outro. Mouse parado = silencio.
  // Fora do trecho tambem toca, para dar para achar o ponto do corte.
  const GR = 0.11, EVERY = 50;
  let gr = null, grT = 0, grAt = 0;
  function hush() { clearTimeout(grT); grT = 0; if (gr) { fade(gr.s, gr.g); gr = null; } }
  function grain() {
    grT = 0; if (!P.a || P.playing) return;
    const c = wake(), a = P.a, r = P.r, t = P.pos;
    if (c.state !== 'running') { c.resume().then(function () { if (!grT) grT = setTimeout(grain, 0); }, function () {}); return; }
    grAt = performance.now();
    const i0 = Math.round(t * SR), n = Math.min(a.len - i0, Math.round(GR * SR)), up = 384, dn = 1440;
    if (n < 96) return;
    let k = 1; // o fade do trecho tambem vale aqui
    if (t >= r.a && t <= r.b) { if (r.fi && t < r.a + r.fi) k = Math.sin((t - r.a) / r.fi * Math.PI / 2); if (r.fo && t > r.b - r.fo) k *= Math.sin((r.b - t) / r.fo * Math.PI / 2); }
    const buf = c.createBuffer(a.ch.length, n, SR), s = c.createBufferSource(), g = c.createGain();
    a.ch.forEach(function (d, j) { const o = d.slice(i0, i0 + n); for (let i = 0; i < n; i++) o[i] *= k * Math.min(1, i / up, (n - 1 - i) / dn); buf.copyToChannel(o, j); });
    if (gr) fade(gr.s, gr.g);
    s.buffer = buf; g.gain.value = gain(); s.connect(g); g.connect(c.destination); s.start();
    const me = gr = { s: s, g: g }; s.onended = function () { if (gr === me) gr = null; };
  }
  function go(from) {
    hush();
    const c = wake(), len = P.r.b - P.r.a;
    halt();
    const ch = segment(P.a, P.r), buf = c.createBuffer(ch.length, ch[0].length, SR);
    ch.forEach(function (d, i) { buf.copyToChannel(d, i); });
    const src = c.createBufferSource(), g = c.createGain();
    src.buffer = buf; src.loop = P.loop; src.connect(g); g.connect(c.destination);
    P.off = Math.max(0, Math.min(len - 0.001, from - P.r.a));
    // a placa de som estava dormindo: espera um instante, para o comeco nao se perder
    const cold = c.state !== 'running', n = ++P.n;
    const start = function () {
      if (n !== P.n || !P.playing) return;
      const when = c.currentTime + (cold ? 0.15 : 0.01);
      if (P.off > 0.001) { g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(gain(), when + 0.003); } else g.gain.setValueAtTime(gain(), when);
      src.start(when, P.off);
      P.t0 = when; P.src = src; P.g = g;
      src.onended = function () { if (P.src !== src) return; P.src = null; P.g = null; P.playing = false; P.pos = P.r.a; if (A.onChange) A.onChange(); };
    };
    P.playing = true; P.pos = P.r.a + P.off;
    if (cold) c.resume().then(start, function () { P.playing = false; if (A.onChange) A.onChange(); }); else start();
  }
  const A = FS.audio = {
    SR: SR, decode: decode, measure: measure, segment: segment, wav: wav, peaks: peaks, findStart: findStart, onChange: null, wake: function () { if (ctx) wake(); },
    state: function () { return { id: P.id, playing: P.playing, pos: pos(), r: P.r }; },
    // troca de som sem tocar
    load: function (id, a, r, db, at) { if (P.id !== id || P.a !== a) { A.stop(); P.id = id; P.a = a; P.pos = at == null ? r.a : at; } P.r = r; P.db = db; },
    play: function () {
      if (!P.a) return;
      const inside = P.pos >= P.r.a - 0.0005 && P.pos < P.r.b - 0.01;
      go(inside ? P.pos : P.r.a); if (A.onChange) A.onChange();
    },
    pause: function () { if (!P.playing) return; const p = pos(); P.playing = false; P.n++; halt(); P.pos = p; if (A.onChange) A.onChange(); },
    stop: function () { hush(); P.playing = false; P.n++; halt(); P.id = null; P.a = null; if (A.onChange) A.onChange(); },
    // leva a agulha (para se estava tocando)
    seek: function (t) { if (P.playing) A.pause(); const p = P.pos; P.pos = Math.max(0, Math.min(P.a ? P.a.dur : 0, t)); return p; },
    // leva a agulha tocando o que passa embaixo dela, como no Premiere
    scrub: function (t) { const p = A.seek(t); if (Math.abs(P.pos - p) > 0.0005 && !grT) grT = setTimeout(grain, Math.max(0, EVERY - (performance.now() - grAt))); },
    ready: wake,
    // o trecho ou os fades mudaram: vale na hora, sem parar
    region: function (r) {
      const o = P.r; if (o && o.a === r.a && o.b === r.b && o.fi === r.fi && o.fo === r.fo) return;
      const p = pos(); P.r = r;
      if (P.playing) go(p >= r.a && p < r.b - 0.01 ? p : r.a);
    },
    gain: function (db, vol) { if (db != null) P.db = db; if (vol != null) P.vol = vol; if (P.g) P.g.gain.setTargetAtTime(gain(), ctx.currentTime, 0.008); },
    loop: function (v) { const p = pos(); P.loop = v; if (P.playing && P.src) { P.off = p - P.r.a; P.t0 = ctx.currentTime - lat(); P.src.loop = v; } },
  };
})();
