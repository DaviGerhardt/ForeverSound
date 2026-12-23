// ForeverSound - by revmpt
// Le as paginas do MyInstants: em alta no Brasil, recentes, categorias e busca.
(function () {
  'use strict';
  const FS = window.FS;
  const BASE = 'https://www.myinstants.com';
  const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

  const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
  function decode(s) {
    return String(s).replace(/&(#x?[0-9a-f]+|\w+);/gi, function (m, e) {
      if (e.charAt(0) === '#') {
        const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
        try { return String.fromCodePoint(n); } catch (x) { return ''; }
      }
      return NAMED[e.toLowerCase()] || m;
    });
  }

  // -> [{ id, n: nome, c: cor, u: endereco do MP3 }]
  function parse(html) {
    const out = [], seen = {};
    String(html).split(/<div class="instant">/).slice(1).forEach(function (b) {
      const play = /onclick="play\('([^']+)',\s*'loader-(\d+)'/.exec(b);
      const name = /class="instant-link[^"]*"[^>]*>([\s\S]*?)<\/a>/.exec(b);
      if (!play || !name || seen[play[2]]) return;
      const col = /background-color:\s*(#[0-9a-f]{3,6})/i.exec(b);
      let c = col ? col[1] : '#FF0000';
      if (c.length === 4) c = '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3];
      if (c.length !== 7) c = '#FF0000';
      let u;
      try { u = new URL(decode(play[1]), BASE); } catch (e) { return; }
      if (u.protocol !== 'https:') return;
      seen[play[2]] = true;
      out.push({ id: play[2], n: decode(name[1].replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim() || 'Som', c: c, u: u.toString() });
    });
    return out;
  }

  function url(q, page) {
    const p = page > 1 ? page : 0;
    if (q.kind === 'search') return BASE + '/pt/search/?name=' + encodeURIComponent(q.text) + (p ? '&page=' + p : '');
    if (q.kind === 'recent') return BASE + '/pt/recent/' + (p ? '?page=' + p : '');
    if (q.kind === 'cat') return BASE + '/pt/categories/' + encodeURIComponent(q.text) + '/br/' + (p ? '?page=' + p : '');
    return BASE + '/pt/index/br/' + (p ? '?page=' + p : '');
  }

  const mem = new Map(); // respostas dos ultimos 5 minutos
  const TTL = 5 * 60 * 1000;
  // resolve com { items, end }. fresh: ignora o que esta guardado
  function list(q, page, fresh) {
    const link = url(q, page || 1), hit = mem.get(link);
    if (hit && !fresh && Date.now() - hit.t < TTL) return hit.p;
    const p = FS.request(link, { headers: { 'User-Agent': UA, 'Accept': 'text/html', 'Accept-Language': 'pt-BR,pt;q=0.9', 'Accept-Encoding': 'gzip' }, timeout: 15000 }).then(function (r) {
      if (r.status === 404) return { items: [], end: true };
      if (r.status !== 200) throw new Error('o site respondeu ' + r.status);
      const html = r.body.toString('utf8'), items = parse(html);
      if (!items.length && (page || 1) === 1 && !/id="instants_container"|instants result-page|search/i.test(html)) throw new Error('o site mudou de formato');
      return { items: items, end: !items.length };
    });
    mem.set(link, { t: Date.now(), p: p });
    if (mem.size > 80) mem.delete(mem.keys().next().value);
    p.catch(function () { mem.delete(link); });
    return p;
  }

  FS.site = { list, parse, UA, CATS: [
    ['Memes', 'memes', '#ffd249'], ['Efeitos sonoros', 'sound effects', '#7d9bff'], ['Virais', 'viral', '#ff5c5c'], ['Reações', 'reactions', '#ff8fd0'],
    ['Jogos', 'games', '#5fd38d'], ['TikTok', 'tiktok trends', '#36d8ea'], ['Áudios de WhatsApp', 'whatsapp audios', '#61d66f'], ['Música', 'music', '#a98bff'],
    ['Filmes', 'movies', '#ff9d4d'], ['Televisão', 'television', '#6f8cff'], ['Anime e mangá', 'anime & manga', '#ff7a9c'], ['Esportes', 'sports', '#c4e04a'],
    ['Pegadinhas', 'pranks', '#f0b24a'], ['Política', 'politics', '#9aa3b5'],
  ] };
})();
