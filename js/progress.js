/* Rota das Redes — progresso automático das estações.
   Nada é marcado à mão: o percentual de cada estação vem do que a pessoa fez de fato
   (acertos no quiz, subnetting treinado, laboratórios, tickets e capturas analisadas). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Progress = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var MASTER = 80;          /* a partir de 80% a estação conta como dominada */
  var QMAX = 6;             /* acertar 6 perguntas diferentes do tópico enche a parte do quiz */
  var WEIGHT = { q: 3, trainer: 2, labs: 2, tk: 2, pcap: 1 };
  // Perguntas introduzidas depois da beta 0.5.0-rc.2, com os demais critérios preservados.
  var RC2_ADDITIONS = ['q124', 'q230'];

  function poolOf(sk, quiz) {
    if (!sk || !sk.q) return [];
    return quiz.filter(function (q) { return sk.q.indexOf(q.topic) >= 0 && (!sk.lv || sk.lv.indexOf(q.lv) >= 0); });
  }
  function count(map, ids) { return ids.filter(function (id) { return map && map[id]; }).length; }

  function quizPart(S, pool) {
    var need = Math.min(QMAX, pool.length);
    var got = pool.filter(function (q) { return S.qh && S.qh[q.id] === 1; }).length;
    return { k: 'q', label: 'Perguntas do quiz', unit: 'acertos', got: Math.min(got, need), need: need, w: WEIGHT.q };
  }

  function percent(parts) {
    var tw = 0, sum = 0;
    parts.forEach(function (p) { tw += p.w; sum += p.w * (p.got / p.need); });
    return tw ? Math.round(100 * sum / tw) : 0;
  }

  function station(S, st, quiz) {
    var sk = st.skills || {}, parts = [];
    var pool = poolOf(sk, quiz);
    if (pool.length) parts.push(quizPart(S, pool));
    if (sk.trainer) {
      var tg = sk.trainer.lv.reduce(function (a, l) { return a + ((S.trlv && S.trlv[l]) || 0); }, 0);
      parts.push({ k: 'trainer', label: 'Subnetting treinado', unit: 'acertos', got: Math.min(tg, sk.trainer.n), need: sk.trainer.n, w: WEIGHT.trainer });
    }
    if (sk.labs && sk.labs.length) parts.push({ k: 'labs', label: 'Laboratórios', unit: 'feitos', got: count(S.labs, sk.labs), need: sk.labs.length, w: WEIGHT.labs });
    if (sk.tk && sk.tk.length) parts.push({ k: 'tk', label: 'Tickets de troubleshooting', unit: 'resolvidos', got: count(S.tickets, sk.tk), need: sk.tk.length, w: WEIGHT.tk });
    if (sk.pcap) parts.push({ k: 'pcap', label: 'Captura analisada', unit: 'feita', got: (S.pcapN || 0) > 0 ? 1 : 0, need: 1, w: WEIGHT.pcap });
    var pct = percent(parts), priorPct = null;
    var priorPool = pool.filter(function (q) { return RC2_ADDITIONS.indexOf(q.id) < 0; });
    if (Math.min(QMAX, priorPool.length) !== Math.min(QMAX, pool.length)) {
      var priorParts = parts.slice(1);
      if (priorPool.length) priorParts.unshift(quizPart(S, priorPool));
      priorPct = percent(priorParts);
    }
    // A chave da recompensa comprova o registro de domínio, sem atribuir uma data ou versão que não foi armazenada.
    var masteryRecorded = !!(S.gm && S.gm.once && S.gm.once['station:' + st.id]);
    return { pct: pct, done: pct >= MASTER, parts: parts, priorPct: priorPct, masteryRecorded: masteryRecorded };
  }
  function line(S, ln, quiz) {
    var all = ln.stations.map(function (s) { return station(S, s, quiz); });
    var pct = all.length ? Math.round(all.reduce(function (a, r) { return a + r.pct; }, 0) / all.length) : 0;
    return { pct: pct, done: all.filter(function (r) { return r.done; }).length, total: all.length,
      masteredEarlier: all.filter(function (r) { return r.masteryRecorded && !r.done; }).length };
  }
  return { MASTER: MASTER, QMAX: QMAX, WEIGHT: WEIGHT, poolOf: poolOf, station: station, line: line };
}));
