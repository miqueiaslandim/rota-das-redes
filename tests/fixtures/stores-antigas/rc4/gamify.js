/* Rota das Redes — regras de gamificação (puras, sem DOM, testáveis em node).
   XP, níveis, medalhas, sequência de dias e frases de reação. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Game = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var RANKS = [
    { min: 0, name: 'Aprendiz de cabo' },
    { min: 100, name: 'Técnico de patch' },
    { min: 250, name: 'Operador de NOC' },
    { min: 500, name: 'Analista de redes' },
    { min: 900, name: 'Engenheiro de redes' },
    { min: 1500, name: 'Engenheiro sênior' },
    { min: 2500, name: 'Arquiteto de redes' },
    { min: 4000, name: 'Mestre da rota' }
  ];

  function rank(xp) {
    xp = Math.max(0, Math.floor(xp || 0));
    var i = 0;
    for (var k = 0; k < RANKS.length; k++) if (xp >= RANKS[k].min) i = k;
    var cur = RANKS[i], nxt = RANKS[i + 1] || null;
    return {
      index: i, level: i + 1, name: cur.name, min: cur.min, next: nxt ? nxt.min : null, nextName: nxt ? nxt.name : null,
      pct: nxt ? Math.floor(100 * (xp - cur.min) / (nxt.min - cur.min)) : 100, toNext: nxt ? nxt.min - xp : 0
    };
  }

  /* pontos por evento. Sempre números inteiros e positivos. */
  function xpFor(ev, d) {
    d = d || {};
    var s = Math.max(1, d.streak || 1);
    switch (ev) {
      case 'quiz-correct': return 10 + Math.min(s - 1, 5) * 2 + (d.redeem ? 10 : 0);
      case 'quiz-wrong': return 2;
      case 'trainer-correct': return 6 + Math.min(s - 1, 9);
      case 'trainer-wrong': return 1;
      case 'ticket': return 25;
      case 'lab': return 40;
      case 'station': return 30;
      case 'pcap': return 30;
      case 'quiz-finish': {
        var p = d.pct || 0, n = d.count || 0;
        if (n < 5) return 0;
        if (p === 100) return 40;
        if (p >= 90) return 25;
        if (p >= 70) return 10;
        return 0;
      }
      default: return 0;
    }
  }

  function stars(p) { return p >= 90 ? 3 : p >= 70 ? 2 : p >= 50 ? 1 : 0; }

  var PRAISE = {
    1: ['Pacote entregue!', 'Link up, line protocol up!', 'Rota instalada na tabela!', 'Handshake completo!', 'Convergiu!'],
    2: ['{n} seguidas. Sem perda de pacote!', 'Dois a zero: {n} seguidas!', 'Tráfego fluindo: {n} acertos em sequência.'],
    4: ['{n} seguidas! Está em linha reta.', 'Tudo verde: {n} acertos sem tropeçar.', 'Roteando bem: {n} em sequência!'],
    7: ['Backbone! {n} seguidas, sem um timeout.', 'Latência zero no cérebro: {n} em sequência!', 'Nível NOC: {n} acertos seguidos!']
  };
  var CONSOLE = [
    'Não foi dessa vez. O link caiu, mas a explicação abaixo mostra o porquê.',
    'Quase! Leia o motivo e a próxima você pega.',
    'Erro faz parte: todo engenheiro já derrubou um link na vida. Veja a causa abaixo.',
    'Ainda não. Esse é exatamente o tipo de detalhe que cai em prova e em produção.'
  ];
  function pick(a, rng) { return a[Math.floor((rng || Math.random)() * a.length) % a.length]; }
  function praise(streak, rng) {
    var s = Math.max(1, streak || 1), key = s >= 7 ? 7 : s >= 4 ? 4 : s >= 2 ? 2 : 1;
    return pick(PRAISE[key], rng).replace('{n}', String(s));
  }
  function consolation(rng) { return pick(CONSOLE, rng); }

  /* ---------- estado ---------- */
  function blankGm() { return { xp: 0, xpEvents: {}, badges: {}, once: {}, bestQuizStreak: 0, redeemed: 0, perfect: 0, pcaps: 0, days: 0, lastDay: '', dayStreak: 0, bestDayStreak: 0, sound: false }; }
  function ensure(S) { S.gm = Object.assign(blankGm(), S.gm || {}); return S.gm; }

  /* concede XP uma única vez por chave (evita ganhar marcando e desmarcando) */
  function onceKey(gm, key) { if (gm.once[key]) return false; gm.once[key] = 1; return true; }

  function xpEventTotal(events) {
    return Object.keys(events).reduce(function (total, key) { return total + events[key]; }, 0);
  }

  // Recompensas únicas usam a chave do conteúdo. Eventos repetíveis usam um subtotal por aba.
  // Os degraus de XP de um chamado são cumulativos e compartilham uma entrada.
  function creditXp(gm, amount, key, stream) {
    if (key && !onceKey(gm, key)) return false;
    var events = gm.xpEvents || (gm.xpEvents = {}), step = /^noc:([a-z0-9-]+):v2:t(5|55)$/.exec(key || '');
    gm.xp += amount;
    if (step) {
      events['noc:' + step[1] + ':merito'] = Math.min(gm.xp, Number(step[2]));
    } else if (amount > 0) {
      if (key) events[key] = amount;
      else events[stream] = (events[stream] || 0) + amount;
    }
    return true;
  }

  function legacyCredit(once, key, amount) {
    var noc = /^(noc:[a-z0-9-]+:)merito$/.exec(key);
    if (!noc) return once[key] ? amount : 0;
    var p = noc[1];
    var old = (once[p + 'atendido'] ? 10 : 0) + (once[p + 'resolvido'] ? 20 : 0) + (once[p + 'compreendeu'] ? 20 : 0);
    var step = once[p + 'v2:t55'] ? 55 : once[p + 'v2:t5'] ? 5 : 0;
    return Math.min(amount, Math.max(old, step));
  }

  function untrackedXp(gm, merged) {
    var own = gm.xpEvents || {}, previous = gm.once || {};
    var total = gm.xp - xpEventTotal(own);
    Object.keys(merged).forEach(function (key) {
      if (!own[key]) total -= legacyCredit(previous, key, merged[key]);
    });
    return Math.max(0, total);
  }

  function mergeXp(target, source) {
    var events = Object.assign({}, target.xpEvents);
    Object.keys(source.xpEvents || {}).forEach(function (key) { events[key] = Math.max(events[key] || 0, source.xpEvents[key]); });
    target.xp = Math.min(1e9, Math.max(untrackedXp(target, events), untrackedXp(source, events)) + xpEventTotal(events));
    target.xpEvents = events;
  }

  function dayDiff(a, b) {
    var pa = a.split('-').map(Number), pb = b.split('-').map(Number);
    return Math.round((Date.UTC(pb[0], pb[1] - 1, pb[2]) - Date.UTC(pa[0], pa[1] - 1, pa[2])) / 86400000);
  }
  function dayKey(date) {
    var d = date || new Date(), m = d.getMonth() + 1, dd = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (dd < 10 ? '0' : '') + dd;
  }
  /* registra um dia de estudo. Retorna true se o dia é novo. */
  function touchDay(gm, key) {
    if (gm.lastDay === key) return false;
    var gap = gm.lastDay ? dayDiff(gm.lastDay, key) : null;
    gm.dayStreak = gap === 1 ? gm.dayStreak + 1 : 1;
    gm.bestDayStreak = Math.max(gm.bestDayStreak, gm.dayStreak);
    gm.days++; gm.lastDay = key;
    return true;
  }

  /* ---------- medalhas ---------- */
  var BADGES = [
    { id: 'first', name: 'Primeiro acerto', desc: 'Acerte uma pergunta do quiz ou do treino.', check: function (S) { return S.trainer.correct > 0 || S.gm.bestQuizStreak >= 1; } },
    { id: 'streak5', name: 'Sequência de 5', desc: 'Acerte 5 perguntas seguidas em um quiz.', check: function (S) { return S.gm.bestQuizStreak >= 5; } },
    { id: 'streak10', name: 'Sequência de 10', desc: 'Acerte 10 perguntas seguidas em um quiz.', check: function (S) { return S.gm.bestQuizStreak >= 10; } },
    { id: 'perfect', name: 'Quiz perfeito', desc: 'Faça 100% em um quiz de 5 ou mais perguntas.', check: function (S) { return S.gm.perfect >= 1; } },
    { id: 'redeem', name: 'Redenção', desc: 'Acerte uma pergunta que você tinha errado antes.', check: function (S) { return S.gm.redeemed >= 1; } },
    { id: 'drill50', name: 'Treino de ferro', desc: 'Responda 50 exercícios de subnetting.', check: function (S) { return S.trainer.answered >= 50; } },
    { id: 'drill-streak', name: 'Mão boa', desc: 'Acerte 10 exercícios de subnetting seguidos.', check: function (S) { return S.trainer.best >= 10; } },
    { id: 'ticket1', name: 'Primeiro chamado', desc: 'Resolva um ticket de troubleshooting.', check: function (S) { return Object.keys(S.tickets).length >= 1; } },
    { id: 'tickets', name: 'Plantão completo', desc: 'Resolva todos os tickets.', check: function (S, x) { return x.ticketsTotal > 0 && Object.keys(S.tickets).length >= x.ticketsTotal; } },
    { id: 'lab1', name: 'Mão na massa', desc: 'Conclua um laboratório.', check: function (S) { return Object.keys(S.labs).length >= 1; } },
    { id: 'labs5', name: 'Rato de laboratório', desc: 'Conclua 5 laboratórios.', check: function (S) { return Object.keys(S.labs).length >= 5; } },
    { id: 'station1', name: 'Primeira estação', desc: 'Conclua uma estação da trilha.', check: function (S, x) { return x.stationsDone >= 1; } },
    { id: 'line1', name: 'Linha completa', desc: 'Conclua todas as estações de uma linha.', check: function (S, x) { return x.linesDone >= 1; } },
    { id: 'pcap', name: 'Caçador de pacotes', desc: 'Analise uma captura .pcap.', check: function (S) { return S.gm.pcaps >= 1; } },
    { id: 'days3', name: 'Constância', desc: 'Estude 3 dias seguidos.', check: function (S) { return S.gm.bestDayStreak >= 3; } },
    { id: 'days7', name: 'Semana de NOC', desc: 'Estude 7 dias seguidos.', check: function (S) { return S.gm.bestDayStreak >= 7; } }
  ];
  /* confere as medalhas e devolve as que acabaram de ser conquistadas */
  function newBadges(S, extra) {
    ensure(S); extra = extra || {};
    var out = [];
    BADGES.forEach(function (b) {
      if (!S.gm.badges[b.id] && b.check(S, extra)) { S.gm.badges[b.id] = 1; out.push(b); }
    });
    return out;
  }

  return { RANKS: RANKS, BADGES: BADGES, rank: rank, xpFor: xpFor, stars: stars, praise: praise, consolation: consolation, blankGm: blankGm, ensure: ensure, onceKey: onceKey,
    creditXp: creditXp, mergeXp: mergeXp, xpEventTotal: xpEventTotal, touchDay: touchDay, dayKey: dayKey, dayDiff: dayDiff, newBadges: newBadges };
});
