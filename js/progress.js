/* Rota das Redes — progresso automático das estações.
   Nada é marcado à mão: o percentual de cada estação vem do que a pessoa fez de fato
   (acertos no quiz, subnetting treinado, laboratórios, tickets e capturas analisadas). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./gamify.js'));
  else root.Progress = factory(root.Game);
}(typeof self !== 'undefined' ? self : this, function (Game) {
  'use strict';
  var MASTER = 80;          /* a partir de 80% a estação conta como dominada */
  var QMAX = 6;             /* acertar 6 perguntas diferentes do tópico enche a parte do quiz */
  var WEIGHT = { q: 3, trainer: 2, labs: 2, tk: 2, pcap: 1 };
  var KEY = 'rota-das-redes:v1';
  var FORMAT = 'rota-das-redes-progress';
  var MAX_BACKUP_LENGTH = 1024 * 1024;

  function blankState() {
    return { labs: {}, tickets: {}, qh: {}, trlv: {}, pcapN: 0,
      trainer: { answered: 0, correct: 0, streak: 0, best: 0 },
      quiz: { best: {} }, placement: null, gm: Game.blankGm() };
  }

  function own(value, key) { return Object.prototype.hasOwnProperty.call(value, key); }

  function invalid(field) {
    throw new Error('Campo inválido no progresso (' + field + ').');
  }

  function record(value, field) {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) invalid(field);
    var prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) invalid(field);
    return value;
  }

  /* Campos de outras revisões ficam disponíveis para rollback, se forem JSON seguro e limitado. */
  function copyData(value, depth, budget) {
    if (depth > 12 || --budget.left < 0) invalid('limite de dados');
    if (value === null || typeof value === 'boolean' || Number.isFinite(value)) return value;
    if (typeof value === 'string' && value.length <= 8192) return value;
    if (Array.isArray(value)) return value.map(function (entry) { return copyData(entry, depth + 1, budget); });
    record(value, 'estrutura');
    var copy = {};
    Object.keys(value).forEach(function (key) {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype' || key.length > 128) invalid('chave');
      copy[key] = copyData(value[key], depth + 1, budget);
    });
    return copy;
  }

  function nonnegative(value, field, maximum) {
    if (!Number.isSafeInteger(value) || value < 0 || value > (maximum === undefined ? 1000000000 : maximum)) invalid(field);
  }

  function values(map, field, validate) {
    record(map, field);
    Object.keys(map).forEach(function (key) { validate(map[key], field, key); });
  }

  function completedMap(map, field) {
    values(map, field, function (value, name, key) {
      if (value === false || value === 0) delete map[key];
      else if (value !== true && value !== 1) invalid(name);
    });
  }

  function normalizeState(data) {
    var defaults = blankState();
    var input = copyData(record(data, 'progresso'), 0, { left: 10000 });
    var state = Object.assign({}, defaults, input);
    completedMap(state.labs, 'laboratórios');
    completedMap(state.tickets, 'tickets');
    values(state.qh, 'histórico do quiz', function (value, field) { nonnegative(value, field, 1); });
    values(state.trlv, 'níveis de subnetting', function (value, field) { nonnegative(value, field); });
    nonnegative(state.pcapN, 'capturas analisadas');

    state.trainer = Object.assign({}, defaults.trainer, record(state.trainer, 'treino'));
    Object.keys(defaults.trainer).forEach(function (key) { nonnegative(state.trainer[key], 'treino.' + key); });
    if (state.trainer.correct > state.trainer.answered || state.trainer.best > state.trainer.correct || state.trainer.streak > state.trainer.best) invalid('placar de treino');
    state.quiz = Object.assign({}, defaults.quiz, record(state.quiz, 'quiz'));
    values(state.quiz.best, 'placar do quiz', percentValue);
    if (state.placement !== null) {
      record(state.placement, 'nivelamento');
      var scores = record(state.placement.pct, 'resultado do nivelamento');
      [1, 2, 3].forEach(function (level) { percentValue(scores[level], 'resultado do nivelamento'); });
    }

    state.gm = Object.assign({}, defaults.gm, record(state.gm, 'conquistas'));
    Object.keys(defaults.gm).forEach(function (key) {
      if (typeof defaults.gm[key] === 'number') nonnegative(state.gm[key], 'conquistas.' + key);
    });
    completedMap(state.gm.badges, 'medalhas');
    completedMap(state.gm.once, 'XP por atividade');
    if (typeof state.gm.sound !== 'boolean') invalid('som');
    if (state.gm.lastDay !== '') {
      var day = state.gm.lastDay;
      if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) invalid('data de estudo');
      var date = new Date(day + 'T00:00:00Z');
      if (!Number.isFinite(date.valueOf()) || date.toISOString().slice(0, 10) !== day) invalid('data de estudo');
    }
    return state;
  }

  function percentValue(value, field) { nonnegative(value, field, 100); }

  function backupLimit(raw) { return raw.length <= MAX_BACKUP_LENGTH && new TextEncoder().encode(raw).length <= MAX_BACKUP_LENGTH; }

  function parseJSON(raw) {
    if (typeof raw !== 'string' || !backupLimit(raw)) throw new Error('O arquivo de progresso excede o limite de 1 MiB.');
    try { return JSON.parse(raw); }
    catch (error) { throw new Error('O arquivo de progresso precisa conter JSON válido.'); }
  }

  function backupJSON(state) {
    var raw = JSON.stringify({ format: FORMAT, version: 1, state: state });
    if (!backupLimit(raw)) throw new Error('Os dados de progresso excedem o limite de 1 MiB.');
    return raw;
  }

  function exportBackup(state) { return backupJSON(normalizeState(state)); }

  function readBackup(raw) {
    var payload = record(parseJSON(raw), 'arquivo');
    if (own(payload, 'format')) {
      if (payload.format !== FORMAT || payload.version !== 1) throw new Error('Formato ou versão de backup incompatível.');
      return normalizeState(payload.state);
    }
    if (!Object.keys(blankState()).some(function (key) { return own(payload, key); })) {
      throw new Error('O arquivo não contém dados de progresso da Rota das Redes.');
    }
    return normalizeState(payload);
  }

  /* A chave mantém o formato v1 para preservar leitura pela versão original. */
  function openStore(getStorage) {
    var observed, blocked = false, checkpoint;
    var store = {
      state: blankState(), status: 'unavailable',
      get raw() { return observed; },
      reload: reload, refresh: refresh, save: save, replace: replace
    };

    function adopt(raw) {
      observed = raw;
      try {
        store.state = raw === null ? blankState() : normalizeState(parseJSON(raw));
        checkpoint = JSON.stringify(store.state);
        blocked = false;
        store.status = 'ready';
      } catch (error) {
        /* Uma leitura inválida não descarta o progresso já presente em memória. */
        blocked = true;
        store.status = 'corrupt';
      }
      return store.state;
    }

    function reload() {
      try { return adopt(getStorage().getItem(KEY)); }
      catch (error) { store.status = 'unavailable'; return store.state; }
    }

    function refresh(state) {
      store.state = state;
      try {
        var current = getStorage().getItem(KEY);
        if (current === observed) return state;
        if (JSON.stringify(state) !== checkpoint) {
          store.status = 'conflict';
          return state;
        }
        return adopt(current);
      } catch (error) {
        store.status = 'unavailable';
        return state;
      }
    }

    function write(state, replaceExisting) {
      var normalized, raw;
      try {
        normalized = normalizeState(state);
        backupJSON(normalized);
        raw = JSON.stringify(normalized);
      } catch (error) {
        store.status = 'invalid';
        return false;
      }
      try {
        var storage = getStorage(), current = storage.getItem(KEY);
        if (current !== observed && !(observed === undefined && current === null)) {
          store.status = 'conflict';
          return false;
        }
        if (blocked && !replaceExisting) {
          store.status = 'corrupt';
          return false;
        }
        if (raw !== current) storage.setItem(KEY, raw);
        if (storage.getItem(KEY) !== raw) {
          store.status = 'conflict';
          return false;
        }
        observed = raw;
        blocked = false;
        store.state = replaceExisting ? normalized : state;
        checkpoint = JSON.stringify(store.state);
        store.status = 'ready';
        return true;
      } catch (error) {
        store.status = 'unavailable';
        return false;
      }
    }

    function save(state) {
      store.state = state;
      return write(state, false);
    }

    function replace(state) { return write(state, true); }

    reload();
    if (checkpoint === undefined) checkpoint = JSON.stringify(store.state);
    return store;
  }

  function poolOf(sk, quiz) {
    if (!sk || !sk.q) return [];
    return quiz.filter(function (q) { return sk.q.indexOf(q.topic) >= 0 && (!sk.lv || sk.lv.indexOf(q.lv) >= 0); });
  }
  function count(map, ids) { return ids.filter(function (id) { return map && map[id]; }).length; }

  /* devolve { pct, done, parts:[{k,label,got,need,w}] } para uma estação */
  function station(S, st, quiz) {
    var sk = st.skills || {}, parts = [];
    var pool = poolOf(sk, quiz);
    if (pool.length) {
      var need = Math.min(QMAX, pool.length), got = pool.filter(function (q) { return S.qh && S.qh[q.id] === 1; }).length;
      parts.push({ k: 'q', label: 'Perguntas do quiz', unit: 'acertos', got: Math.min(got, need), need: need, w: WEIGHT.q });
    }
    if (sk.trainer) {
      var tg = sk.trainer.lv.reduce(function (a, l) { return a + ((S.trlv && S.trlv[l]) || 0); }, 0);
      parts.push({ k: 'trainer', label: 'Subnetting treinado', unit: 'acertos', got: Math.min(tg, sk.trainer.n), need: sk.trainer.n, w: WEIGHT.trainer });
    }
    if (sk.labs && sk.labs.length) parts.push({ k: 'labs', label: 'Laboratórios', unit: 'feitos', got: count(S.labs, sk.labs), need: sk.labs.length, w: WEIGHT.labs });
    if (sk.tk && sk.tk.length) parts.push({ k: 'tk', label: 'Tickets de troubleshooting', unit: 'resolvidos', got: count(S.tickets, sk.tk), need: sk.tk.length, w: WEIGHT.tk });
    if (sk.pcap) parts.push({ k: 'pcap', label: 'Captura analisada', unit: 'feita', got: (S.pcapN || 0) > 0 ? 1 : 0, need: 1, w: WEIGHT.pcap });
    var tw = 0, sum = 0;
    parts.forEach(function (p) { tw += p.w; sum += p.w * (p.got / p.need); });
    var pct = tw ? Math.round(100 * sum / tw) : 0;
    return { pct: pct, done: pct >= MASTER, parts: parts };
  }
  function line(S, ln, quiz) {
    var all = ln.stations.map(function (s) { return station(S, s, quiz); });
    var pct = all.length ? Math.round(all.reduce(function (a, r) { return a + r.pct; }, 0) / all.length) : 0;
    return { pct: pct, done: all.filter(function (r) { return r.done; }).length, total: all.length };
  }
  return { MASTER: MASTER, QMAX: QMAX, WEIGHT: WEIGHT, poolOf: poolOf, station: station, line: line,
    KEY: KEY, MAX_BACKUP_LENGTH: MAX_BACKUP_LENGTH, blankState: blankState,
    exportBackup: exportBackup, readBackup: readBackup, openStore: openStore };
}));
