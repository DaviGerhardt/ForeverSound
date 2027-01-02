// ForeverSound - by revmpt
// Lado do Premiere (ExtendScript, ES3): importa o som, poe na timeline e ajusta o volume do clipe.
// Respostas em texto simples: "OK|..." ou "ERR|mensagem".

var FS_BIN_NAME = "ForeverSound";

function fs_ping() {
    return "OK|" + app.version;
}

function fs_err(msg) { return "ERR|" + msg; }

function fs_norm(p) {
    return String(p).replace(/\//g, "\\").toLowerCase();
}

function fs_getBin() {
    var root = app.project.rootItem;
    for (var i = 0; i < root.children.numItems; i++) {
        var c = root.children[i];
        if (c && c.type === ProjectItemType.BIN && c.name === FS_BIN_NAME) return c;
    }
    return root.createBin(FS_BIN_NAME);
}

function fs_findInBin(bin, path) {
    var target = fs_norm(path);
    for (var i = 0; i < bin.children.numItems; i++) {
        var c = bin.children[i];
        try {
            if (c && c.type === ProjectItemType.CLIP && fs_norm(c.getMediaPath()) === target) return c;
        } catch (e) {}
    }
    return null;
}

function fs_getItem(path) {
    var bin = fs_getBin();
    var item = fs_findInBin(bin, path);
    if (item) return item;
    app.project.importFiles([path], true, bin, false);
    return fs_findInBin(bin, path);
}

// ---------- limpeza do que foi desfeito (Ctrl+Z) ou apagado da timeline ----------

function fs_projectPath() {
    try { return "OK|" + app.project.path; } catch (e) { return fs_err(String(e)); }
}

function fs_findProject(projPath) {
    var target = fs_norm(projPath);
    for (var i = 0; i < app.projects.numProjects; i++) {
        var p = app.projects[i];
        try { if (fs_norm(p.path) === target) return p; } catch (e) {}
    }
    return null;
}

// Marca em "set" todos os arquivos usados em alguma sequencia do projeto.
function fs_collectUsed(proj, set) {
    for (var s = 0; s < proj.sequences.numSequences; s++) {
        var seq = proj.sequences[s];
        var groups = [seq.videoTracks, seq.audioTracks];
        for (var g = 0; g < groups.length; g++) {
            for (var t = 0; t < groups[g].numTracks; t++) {
                var tr = groups[g][t];
                for (var c = 0; c < tr.clips.numItems; c++) {
                    try {
                        var pi = tr.clips[c].projectItem;
                        if (pi) set[fs_norm(pi.getMediaPath())] = true;
                    } catch (e) {}
                }
            }
        }
    }
}

var FS_TRASH_NAME = "_foreversound_remover";

// Pasta ForeverSound na raiz de um projeto (cria se "create").
function fs_binOf(proj, create) {
    var root = proj.rootItem, i;
    for (i = 0; i < root.children.numItems; i++) {
        var c = root.children[i];
        if (c && c.type === ProjectItemType.BIN && c.name === FS_BIN_NAME) return c;
    }
    if (!create) return null;
    var b = root.createBin(FS_BIN_NAME);
    if (b && b.type === ProjectItemType.BIN) return b;
    for (i = 0; i < root.children.numItems; i++) {
        if (root.children[i].name === FS_BIN_NAME && root.children[i].type === ProjectItemType.BIN) return root.children[i];
    }
    return null;
}

// Junta todos os itens de midia do projeto (em qualquer pasta) cujo arquivo esta em "want".
// Cada achado: { item, inFS } (inFS = esta dentro da pasta ForeverSound).
function fs_walk(bin, want, out, inFS, inner) {
    for (var i = 0; i < bin.children.numItems; i++) {
        var c = bin.children[i];
        if (!c) continue;
        try {
            if (c.type === ProjectItemType.BIN) {
                if (c.name === FS_TRASH_NAME) continue;
                fs_walk(c, want, out, inFS || (!inner && c.name === FS_BIN_NAME), true);
            } else {
                var mp = fs_norm(c.getMediaPath());
                if (want[mp]) out.push({ item: c, path: mp, inFS: inFS, up: bin });
            }
        } catch (e) {}
    }
}

function fs_set(list) {
    var s = {};
    for (var i = 0; i < list.length; i++) s[fs_norm(list[i])] = true;
    return s;
}

// Tira do projeto (de qualquer pasta) os itens desses arquivos.
// Devolve um texto curto dizendo o que aconteceu (vai para o registro).
function fs_removeItems(proj, list) {
    var found = [], i;
    fs_walk(proj.rootItem, fs_set(list), found, false);
    if (!found.length) return "nada para tirar do projeto";
    var root = proj.rootItem, trash = root.createBin(FS_TRASH_NAME);
    if (!trash || trash.type !== ProjectItemType.BIN) {
        trash = null;
        for (i = 0; i < root.children.numItems; i++) {
            if (root.children[i].name === FS_TRASH_NAME) { trash = root.children[i]; break; }
        }
    }
    if (!trash) return "nao consegui criar a pasta temporaria";
    var moved = 0, err = "";
    for (i = 0; i < found.length; i++) { try { found[i].item.moveBin(trash); moved++; } catch (e) { err = String(e); } }
    var del = "ok";
    try { trash.deleteBin(); } catch (e2) { del = String(e2); }
    // a pasta ForeverSound ficou vazia? sai do projeto tambem
    var gone = "";
    try {
        var fsBin = fs_binOf(proj, false);
        if (fsBin && moved && fsBin.children.numItems === 0) { fsBin.deleteBin(); gone = ", pasta ForeverSound vazia apagada"; }
    } catch (e3) {}
    return "tirados " + moved + "/" + found.length + (err ? " (" + err + ")" : "") + ", apagar pasta: " + del + gone;
}

// Algum projeto aberto (fora "except") ainda tem esse arquivo?
function fs_inOtherProject(except, file) {
    var want = {}; want[file] = true;
    for (var i = 0; i < app.projects.numProjects; i++) {
        var p = app.projects[i];
        try {
            if (fs_norm(p.path) === fs_norm(except.path)) continue;
            var out = [];
            fs_walk(p.rootItem, want, out, false);
            if (out.length) return true;
        } catch (e) {}
    }
    return false;
}

// ---------- som na timeline ----------
function fs_seq() { var s = app.project ? app.project.activeSequence : null; if (!s) throw new Error("Abra uma sequ\u00eancia primeiro."); return s; }
function fs_msg(e) { return fs_err(e && e.message ? e.message : String(e)); }
function fs_locked(track) { try { return !!track.isLocked(); } catch (e) { return false; } }

// Algum clipe da faixa ocupa o intervalo [a, b)? Faixa com cadeado conta como ocupada.
function fs_busy(track, a, b) {
    if (fs_locked(track)) return true;
    for (var i = 0; i < track.clips.numItems; i++) {
        var c = track.clips[i];
        if (c.start.seconds < b - 0.0001 && c.end.seconds > a + 0.0001) return true;
    }
    return false;
}

function fs_levelProp(clip) {
    for (var i = 0; i < clip.components.numItems; i++) {
        var comp = clip.components[i];
        if (!comp) continue;
        if (comp.displayName === "Volume" || /Volume/i.test(comp.matchName)) {
            for (var j = 0; j < comp.properties.numItems; j++) {
                var p = comp.properties[j];
                if (p.displayName === "Level" || p.displayName === "N\u00edvel" || p.displayName === "Nivel") return p;
            }
            if (comp.properties.numItems > 1) return comp.properties[1];
        }
    }
    return null;
}
// O Nivel do clipe vai ate +15 dB (valor 1); por isso o -15.
function fs_volume(clip, db) {
    var p = fs_levelProp(clip); if (!p) return false;
    p.setValue(Math.min(1, Math.pow(10, (Number(db) - 15) / 20)), true);
    return true;
}

// Clipes de audio da sequencia aberta que usam esse arquivo: chama fn(clipe, faixa)
function fs_eachClip(path, fn) {
    var seq = app.project ? app.project.activeSequence : null, target = fs_norm(path);
    if (!seq) return;
    for (var t = 0; t < seq.audioTracks.numTracks; t++) {
        var tr = seq.audioTracks[t];
        for (var i = 0; i < tr.clips.numItems; i++) {
            var c = tr.clips[i], same = false;
            try { same = !!c.projectItem && fs_norm(c.projectItem.getMediaPath()) === target; } catch (e) {}
            if (same) fn(c, t);
        }
    }
}
function fs_itemsOf(path) {
    var out = [], want = {}; want[fs_norm(path)] = true;
    fs_walk(app.project.rootItem, want, out, false);
    return out;
}

// Foto de antes de arrastar: "clipes;itens"
function fs_clipsOf(path) {
    try {
        var ids = [], its = [], L = fs_itemsOf(path), i;
        fs_eachClip(path, function (c) { ids.push(String(c.nodeId)); });
        for (i = 0; i < L.length; i++) its.push(String(L[i].item.nodeId));
        return "OK|" + ids.join(",") + ";" + its.join(",");
    } catch (e) { return fs_msg(e); }
}

// Depois de soltar: volume so no clipe novo. NADA de pasta aqui: criar pasta ou mover item vira passo no
// historico do Premiere, por cima do som, e o Ctrl+Z precisaria de varios toques. Isso fica para o fs_tidy.
// Resposta: "OK|<faixa ou vazio>|<itens novos>|<1 se o volume entrou>|<pasta onde o item caiu>"
function fs_fixNew(path, before, db) {
    try {
        var halves = String(before).split(";"), old = {}, i, a = (halves[0] || "").split(","), b = (halves[1] || "").split(",");
        for (i = 0; i < a.length; i++) if (a[i]) old["c" + a[i]] = true;
        for (i = 0; i < b.length; i++) if (b[i]) old["i" + b[i]] = true;
        var fresh = [], where = "", vol = "0", isNew = 0;
        fs_eachClip(path, function (c, t) { if (!old["c" + String(c.nodeId)]) fresh.push({ c: c, t: t }); });
        if (fresh.length <= 4) {
            for (i = 0; i < fresh.length; i++) {
                try { if (fs_volume(fresh[i].c, db)) vol = "1"; } catch (e1) {}
                if (!where) where = "A" + (fresh[i].t + 1);
            }
        }
        var L = fs_itemsOf(path), up = "";
        for (i = 0; i < L.length; i++) {
            if (old["i" + String(L[i].item.nodeId)]) continue; // ja estava no projeto: nao sai do lugar
            isNew++;
            if (!L[i].inFS && !up) try { up = String(L[i].up.nodeId); } catch (e2) {}
        }
        return "OK|" + where + "|" + isNew + "|" + vol + "|" + up;
    } catch (e) { return fs_msg(e); }
}

function fs_touches(c, t, tol) { return c.start.seconds <= t + tol && c.end.seconds > t + tol; }

// Inserir na agulha: primeira faixa livre logo abaixo do audio do video que esta ali. Nunca cobre nada.
function fs_insert(path, db, len) {
    try {
        var seq = fs_seq(), i, j, c;
        var item = fs_getItem(path);
        if (!item) return fs_err("N\u00e3o consegui importar o som.");
        len = Number(len) || 1;
        var t = seq.getPlayerPosition().seconds, vids = {}, last = -1, idx = -1, pi;
        for (i = 0; i < seq.videoTracks.numTracks; i++) {
            for (j = 0; j < seq.videoTracks[i].clips.numItems; j++) {
                c = seq.videoTracks[i].clips[j];
                try { if (fs_touches(c, t, 0.001) && c.projectItem) vids[c.projectItem.nodeId] = true; } catch (e1) {}
            }
        }
        for (i = 0; i < seq.audioTracks.numTracks; i++) {
            for (j = 0; j < seq.audioTracks[i].clips.numItems; j++) {
                c = seq.audioTracks[i].clips[j];
                try { pi = c.projectItem; if (pi && vids[pi.nodeId] && fs_touches(c, t, 0.001)) last = i; } catch (e2) {}
            }
        }
        for (i = last + 1; i < seq.audioTracks.numTracks && idx < 0; i++) if (!fs_busy(seq.audioTracks[i], t, t + len)) idx = i;
        if (idx < 0) {
            var n = seq.audioTracks.numTracks;
            try { app.enableQE(); qe.project.getActiveSequence().addTracks(0, 0, 1, 1, n, 0, 0, 0); } catch (e3) {}
            if (seq.audioTracks.numTracks <= n) return fs_err("As faixas de \u00e1udio est\u00e3o ocupadas e n\u00e3o consegui criar outra.");
            idx = seq.audioTracks.numTracks - 1;
        }
        var tr = seq.audioTracks[idx], had = {}, clip = null;
        for (i = 0; i < tr.clips.numItems; i++) had[tr.clips[i].nodeId] = true;
        tr.overwriteClip(item, t);
        for (i = 0; i < tr.clips.numItems; i++) if (!had[tr.clips[i].nodeId] && Math.abs(tr.clips[i].start.seconds - t) < 0.05) clip = tr.clips[i];
        if (!clip) return fs_err("O som n\u00e3o entrou na timeline.");
        fs_volume(clip, db);
        return "OK|A" + (idx + 1);
    } catch (e) { return fs_msg(e); }
}

// ---------- Ctrl+Z com o foco no painel ----------
// Depois de arrastar, o foco continua no painel e o Ctrl+Z nao chega na timeline. O painel recebe a tecla e pede aqui.
// undo/redo/undoStackIndex nao sao documentados pela Adobe: tudo protegido, e sem o indice desfaz so um passo.
function fs_undoIdx() { try { app.enableQE(); var n = Number(qe.project.undoStackIndex()); return isNaN(n) ? -1 : n; } catch (e) { return -1; } }
function fs_undoAt() { return "OK|" + fs_undoIdx(); }
function fs_countClips(path) { var n = 0; fs_eachClip(path, function () { n++; }); return n; }
// path e at: o ultimo som que entrou e o indice logo depois. Se nada mudou desde entao, desfaz ate o som sair (no maximo 5 passos).
// Resposta: "OK|<passos desfeitos>|<indice agora>"
function fs_undo(path, at) {
    try {
        app.enableQE();
        var cur = fs_undoIdx(), ix = cur >= 0, many = ix && path && cur === Number(at), n0 = many ? fs_countClips(path) : 0, k = 0, nx;
        do {
            qe.project.undo(); nx = fs_undoIdx();
            if (ix && nx >= cur) break; // nao andou: acabou o historico
            k++; cur = nx;
        } while (many && n0 > 0 && k < 5 && fs_countClips(path) >= n0);
        return "OK|" + k + "|" + cur;
    } catch (e) { return fs_msg(e); }
}
// times so vale se nada mudou desde o desfazer (indice igual a at)
function fs_redo(times, at) {
    try {
        app.enableQE();
        var cur = fs_undoIdx(), ix = cur >= 0, n = ix && cur === Number(at) ? Math.min(5, Number(times) || 1) : 1, k = 0, nx;
        while (k < n) { qe.project.redo(); nx = fs_undoIdx(); if (ix && nx <= cur) break; k++; cur = nx; }
        return "OK|" + k + "|" + cur;
    } catch (e) { return fs_msg(e); }
}

// ---------- Ctrl+Z: o que ainda esta em uso ----------
// Uma letra por arquivo: U na timeline | P no projeto, fora da timeline | K em outro projeto aberto
//                        A em lugar nenhum | ? projeto fechado
function fs_state(projPath, filesStr) {
    try {
        var files = String(filesStr).split("\n"), out = "", i, proj = fs_findProject(projPath);
        if (!proj) { for (i = 0; i < files.length; i++) out += "?"; return "OK|" + out; }
        var used = {}, found = [], inP = {};
        fs_collectUsed(proj, used);
        fs_walk(proj.rootItem, fs_set(files), found, false);
        for (i = 0; i < found.length; i++) inP[found[i].path] = true;
        for (i = 0; i < files.length; i++) {
            var f = fs_norm(files[i]);
            out += used[f] ? "U" : fs_inOtherProject(proj, f) ? "K" : inP[f] ? "P" : "A";
        }
        return "OK|" + out;
    } catch (e) { return fs_msg(e); }
}

// Tira do projeto os sons que sairam da timeline. Confere tudo de novo antes. N = saiu mesmo | K = ficou
function fs_remove(projPath, filesStr) {
    try {
        var files = String(filesStr).split("\n"), out = "", i, proj = fs_findProject(projPath);
        if (!proj) return fs_err("projeto fechado");
        var used = {}, go = [];
        fs_collectUsed(proj, used);
        for (i = 0; i < files.length; i++) if (!used[fs_norm(files[i])]) go.push(files[i]);
        if (go.length) fs_removeItems(proj, go);
        var left = [], still = {};
        fs_walk(proj.rootItem, fs_set(files), left, false);
        for (i = 0; i < left.length; i++) still[left[i].path] = true;
        for (i = 0; i < files.length; i++) { var f = fs_norm(files[i]); out += used[f] || still[f] || fs_inOtherProject(proj, f) ? "K" : "N"; }
        return "OK|" + out;
    } catch (e) { return fs_msg(e); }
}

// Arrumacao do projeto, so ANTES de um som novo entrar: assim o ultimo passo do historico e sempre o som.
// go = arquivos que sairam da timeline (saem do projeto); loose = "arquivo<TAB>pasta onde caiu", vao para a pasta ForeverSound.
// Se a pessoa ja mudou o item de lugar, ele fica onde ela pos. Resposta: uma letra por arquivo de go (N saiu | K ficou)
function fs_tidy(projPath, go, loose) {
    try {
        if (!app.project || fs_norm(app.project.path) !== fs_norm(projPath)) return fs_err("outro projeto");
        var out = "", i, j, r, L = loose ? String(loose).split("\n") : [], bin = null, rootId = String(app.project.rootItem.nodeId);
        if (go) { r = fs_remove(projPath, go); if (r.indexOf("OK|") !== 0) return r; out = r.substring(3); }
        for (i = 0; i < L.length; i++) {
            var p = L[i].split("\t"), its = fs_itemsOf(p[0]);
            for (j = 0; j < its.length; j++) {
                var up = String(its[j].up.nodeId);
                if (its[j].inFS || (up !== rootId && up !== p[1])) continue;
                try { if (!bin) bin = fs_binOf(app.project, true); if (bin) its[j].item.moveBin(bin); } catch (e1) {}
            }
        }
        return "OK|" + out;
    } catch (e) { return fs_msg(e); }
}

// O arquivo voltou para o lugar (refazer): o Premiere le de novo
function fs_refresh(path) {
    try { var L = fs_itemsOf(path), n = 0; for (var i = 0; i < L.length; i++) { try { L[i].item.refreshMedia(); n++; } catch (e1) {} } return "OK|" + n; } catch (e) { return fs_msg(e); }
}

// ---------- aviso instantaneo: a sequencia mudou (inserir, apagar, Ctrl+Z) ----------
var FS_EVENT = "com.revmpt.foreversound.structure";
var fs_xlib = null; // precisa ficar guardado para o CSXSEvent funcionar

function fs_onStructure() {
    try {
        var ev = new CSXSEvent();
        ev.type = FS_EVENT;
        ev.data = "";
        ev.dispatch();
    } catch (e) {}
}

function fs_bindEvents() {
    try {
        try { if (!fs_xlib) fs_xlib = new ExternalObject("lib:PlugPlugExternalObject"); } catch (e0) {}
        app.bind("onActiveSequenceStructureChanged", fs_onStructure);
        return "OK|1";
    } catch (e) {
        return fs_err(String(e));
    }
}
