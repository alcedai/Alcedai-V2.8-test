/* Alcedai : moteur de recherche v4-portable. Aucun appel réseau pendant la recherche, aucune donnée envoyée.
   Usage : const m = await AlcedaiEngine.load(urlDuModele); m.repondre("ma phrase") -> {niveau, demarches, p} */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.AlcedaiEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  function strip(s) { return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  function toks(s) { return (strip(s).match(/[a-z0-9]+/g) || []).filter(function (t) { return t.length >= 2; }); }
  function mkVec(v) {
    var idx = Object.create(null);
    for (var i = 0; i < v.terms.length; i++) idx[v.terms[i]] = i;
    return { idx: idx, idf: v.idf, n: v.terms.length };
  }
  // retourne une liste [indice, valeur] normalisée L2 (TF sublinéaire × IDF)
  function tfidf(vec, grams) {
    var tf = Object.create(null);
    for (var i = 0; i < grams.length; i++) { var j = vec.idx[grams[i]]; if (j !== undefined) tf[j] = (tf[j] || 0) + 1; }
    var out = [], norm = 0;
    for (var k in tf) { var v = (1 + Math.log(tf[k])) * vec.idf[k]; out.push([+k, v]); norm += v * v; }
    norm = Math.sqrt(norm) || 1;
    for (var m = 0; m < out.length; m++) out[m][1] /= norm;
    return out;
  }
  function wordGrams(text) {
    var w = text.split(' ').filter(Boolean), g = [];
    for (var i = 0; i < w.length; i++) { g.push(w[i]); if (i + 1 < w.length) g.push(w[i] + ' ' + w[i + 1]); }
    return g;
  }
  function charWb(text, nmin, nmax) { // même algorithme que scikit-learn (char_wb)
    var g = [], words = text.split(' ').filter(Boolean);
    for (var a = 0; a < words.length; a++) {
      var w = ' ' + words[a] + ' ', L = w.length;
      for (var n = nmin; n <= nmax; n++) {
        var off = 0; g.push(w.substr(off, n));
        while (off + n < L) { off++; g.push(w.substr(off, n)); }
        if (off === 0) break;
      }
    }
    return g;
  }
  function Engine(M) {
    this.M = M;
    this.rules = M.rules.map(function (p) { return new RegExp(p); });
    this.wm = mkVec(M.word_multi); this.cm = mkVec(M.char_multi);
    this.wb = mkVec(M.word_bin); this.cb = mkVec(M.char_bin);
    var raw = atob(M.multi.w), n = raw.length, W = new Int8Array(n);
    for (var i = 0; i < n; i++) { var c = raw.charCodeAt(i); W[i] = c > 127 ? c - 256 : c; }
    this.W = W; this.nf = n / M.classes.length;
  }
  Engine.prototype.horsSujetRegle = function (q) {
    var t = strip(q);
    for (var i = 0; i < this.rules.length; i++) if (this.rules[i].test(t)) return true;
    return false;
  };
  Engine.prototype.probs = function (q) {
    var M = this.M, text = toks(q).join(' ');
    var A = tfidf(this.wm, wordGrams(text)), nw = M.multi.nw;
    var B = tfidf(this.cm, charWb(text, 4, 5));
    var K = M.classes.length, logits = new Array(K), mx = -1e9;
    for (var c = 0; c < K; c++) {
      var s = M.multi.b[c], base = c * this.nf, sc = M.multi.scale[c], acc = 0;
      for (var i = 0; i < A.length; i++) acc += A[i][1] * this.W[base + A[i][0]];
      for (var j = 0; j < B.length; j++) acc += B[j][1] * this.W[base + nw + B[j][0]];
      logits[c] = s + acc * sc; if (logits[c] > mx) mx = logits[c];
    }
    var sum = 0, pr = new Array(K);
    for (var d = 0; d < K; d++) { pr[d] = Math.exp(logits[d] - mx); sum += pr[d]; }
    for (var e = 0; e < K; e++) pr[e] /= sum;
    var A2 = tfidf(this.wb, wordGrams(text)), B2 = tfidf(this.cb, charWb(text, 4, 5)), nwb = M.word_bin.terms.length;
    var z = M.bin.b;
    for (var x = 0; x < A2.length; x++) z += A2[x][1] * M.bin.w[A2[x][0]];
    for (var y = 0; y < B2.length; y++) z += B2[y][1] * M.bin.w[nwb + B2[y][0]];
    return { pr: pr, p: 1 / (1 + Math.exp(-z)) };
  };
  Engine.prototype.repondre = function (q) {
    var S = this.M.seuils;
    if (!q || !q.trim() || this.horsSujetRegle(q)) return { niveau: 'aucun', demarches: [], p: 0 };
    var r = this.probs(q), idx = r.pr.map(function (v, i) { return i; }).sort(function (a, b) { return r.pr[b] - r.pr[a]; }).slice(0, 3);
    var dem = idx.map(function (i) { return this.M.classes[i]; }, this);
    var niv = r.p < S.aucun ? 'aucun' : ((r.p >= S.clair && r.pr[idx[0]] >= S.top) ? 'clair' : 'incertain');
    return { niveau: niv, demarches: niv === 'aucun' ? [] : dem, p: Math.round(r.p * 100) / 100 };
  };
  return {
    fromModel: function (M) { return new Engine(M); },
    load: function (url) { return fetch(url).then(function (r) { return r.json(); }).then(function (M) { return new Engine(M); }); }
  };
});
