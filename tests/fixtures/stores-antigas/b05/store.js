/* Rota das Redes — armazenamento do progresso (puro, sem DOM, testável em Node).

   Objetivos, em ordem de prioridade:
   1. Nunca perder progresso por causa deste código.
   2. Nunca sobrescrever dado ilegível sem antes guardar uma cópia. Se a cópia falhar, não grava nada.
   3. Dizer a verdade ao aluno sobre o que aconteceu (bloqueado, cheio, corrompido, versão nova).

   Chaves usadas no localStorage:
     rota-das-redes:v2           envelope atual {app, schema, rev, epoch, savedAt, v1sig, data}
     rota-das-redes:v1           formato antigo. Lido na migração. Continua recebendo um espelho do
                                 progresso (MIRROR_V1) para que um rollback do site não perca o que
                                 foi ganho depois da migração.
     rota-das-redes:backup:<iso> cópias de segurança (texto bruto), no máximo MAX_BACKUPS.
     rota-das-redes:meta         pequenos avisos (data do último download do progresso).
   Fora deste módulo (gravadas por js/view-noc.js):
     rota-das-redes:noc:atendimentos  atendimentos da Central em andamento (registro de ações, para retomar);
                                      apagada junto com o progresso em "Apagar meu progresso"
     rota-das-redes:noc:prefs         preferências da Central (modo, tamanho da letra do terminal); não é progresso

   Conflitos entre abas: antes de gravar, relê o armazenamento. Se outra aba gravou depois do nosso
   último carregamento, o estado dela é mesclado ao nosso (união de itens, maior valor de contadores).
   A mesclagem é idempotente e nunca soma XP, então repetir um evento não duplica pontos. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Store = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var APP = 'rota-das-redes';
  var SCHEMA = 2;
  var KEY_V1 = 'rota-das-redes:v1', KEY_V2 = 'rota-das-redes:v2', BACKUP_PREFIX = 'rota-das-redes:backup:', KEY_META = 'rota-das-redes:meta';
  var MAX_BACKUPS = 3;
  var MAX_IMPORT_BYTES = 1024 * 1024;
  var MAX_KEYS = 5000, MAX_KEY_LEN = 80, MAX_NUM = 1e9;
  var FORBIDDEN = { '__proto__': 1, 'constructor': 1, 'prototype': 1 };

  /* ---------- utilitários ---------- */
  function isObj(x) { return x !== null && typeof x === 'object' && !Array.isArray(x); }
  function hash(s) { // FNV-1a 32 bits: detecta alteração acidental, não é segurança
    var h = 0x811c9dc5;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0; }
    return ('00000000' + h.toString(16)).slice(-8);
  }
  function num(v, def) { v = typeof v === 'number' ? v : (typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : NaN); return isFinite(v) ? Math.max(0, Math.min(MAX_NUM, Math.floor(v))) : def; }
  function okKey(k) { return typeof k === 'string' && k.length > 0 && k.length <= MAX_KEY_LEN && !FORBIDDEN[k]; }
  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function canon(x) { // JSON com chaves em ordem fixa, para comparar sem depender da ordem
    if (Array.isArray(x)) return '[' + x.map(canon).join(',') + ']';
    if (isObj(x)) return '{' + Object.keys(x).sort().map(function (k) { return JSON.stringify(k) + ':' + canon(x[k]); }).join(',') + '}';
    return JSON.stringify(x);
  }
  function errKind(e) {
    var n = e && (e.name || ''), c = e && e.code, m = String((e && e.message) || '');
    if (n === 'QuotaExceededError' || n === 'NS_ERROR_DOM_QUOTA_REACHED' || c === 22 || c === 1014 || /quota/i.test(m)) return 'quota';
    return 'blocked';
  }

  /* ---------- sanitização ----------
     Recebe qualquer coisa (JSON já lido) e devolve um estado válido. Cada campo inválido volta ao
     padrão SOZINHO; o resto do progresso é mantido. 'changes' lista o que foi corrigido. */
  function mapOf(v, valFn, path, changes) {
    var out = {};
    if (v === undefined) return out;
    if (!isObj(v)) { changes.push(path); return out; }
    var ks = Object.keys(v);
    if (ks.length > MAX_KEYS) { changes.push(path + ' (excesso de itens)'); ks = ks.slice(0, MAX_KEYS); }
    ks.forEach(function (k) {
      if (!okKey(k)) { changes.push(path + '.' + String(k).slice(0, 20)); return; }
      var r = valFn(v[k]);
      if (r === undefined) changes.push(path + '.' + k); else out[k] = r;
    });
    return out;
  }
  var asTrue = function (v) { return v ? true : undefined; };
  var asCount = function (v) { var n = num(v, undefined); return n === undefined ? undefined : n; };
  var asBit = function (v) { var n = num(v, undefined); return n === undefined ? undefined : (n ? 1 : 0); };
  /* resultado de um incidente da Central de Operações: melhor nota, se já resolveu/compreendeu e nº de atendimentos encerrados */
  var asNoc = function (v) { if (!isObj(v)) return undefined; return { sc: Math.min(100, num(v.sc, 0)), r: v.r ? 1 : 0, u: v.u ? 1 : 0, n: Math.min(9999, num(v.n, 0)), a: Math.min(100, num(v.a, 0)), an: Math.min(9999, num(v.an, 0)) }; };
  var asDay = function (v) { return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : ''; };

  function sanitize(raw, blank, aliases) {
    var changes = [], base = blank();
    function cnt(v, path) { if (v === undefined) return 0; var n = num(v, undefined); if (n === undefined) { changes.push(path); return 0; } return n; }
    if (!isObj(raw)) return { data: base, changes: ['(raiz)'] };
    var d = {};
    // campos desconhecidos passam intactos (compatibilidade dentro do mesmo esquema)
    Object.keys(raw).forEach(function (k) { if (okKey(k) && !(k in base)) d[k] = raw[k]; });
    d.labs = mapOf(raw.labs, asTrue, 'labs', changes);
    d.tickets = mapOf(raw.tickets, asTrue, 'tickets', changes);
    d.qh = mapOf(raw.qh, asBit, 'qh', changes);
    d.trlv = mapOf(raw.trlv, asCount, 'trlv', changes);
    d.pcapN = cnt(raw.pcapN, 'pcapN');
    if ('noc' in base) d.noc = mapOf(raw.noc, asNoc, 'noc', changes);
    var t = isObj(raw.trainer) ? raw.trainer : (raw.trainer === undefined ? {} : (changes.push('trainer'), {}));
    d.trainer = {};
    ['answered', 'correct', 'streak', 'best'].forEach(function (k) { d.trainer[k] = cnt(t[k], 'trainer.' + k); });
    var q = isObj(raw.quiz) ? raw.quiz : (raw.quiz === undefined ? {} : (changes.push('quiz'), {}));
    d.quiz = { best: mapOf(q.best, asCount, 'quiz.best', changes) };
    if (raw.placement === null || raw.placement === undefined) d.placement = null;
    else if (isObj(raw.placement) && isObj(raw.placement.pct)) {
      var pp = {}; [1, 2, 3].forEach(function (k) { pp[k] = Math.min(100, num(raw.placement.pct[k], 0)); });
      d.placement = { pct: pp };
    } else { changes.push('placement'); d.placement = null; }
    var g = isObj(raw.gm) ? raw.gm : (raw.gm === undefined ? {} : (changes.push('gm'), {})), gb = base.gm || {};
    d.gm = {};
    Object.keys(gb).forEach(function (k) {
      var def = gb[k], v = g[k];
      if (v === undefined) { d.gm[k] = def; return; }
      if (k === 'badges' || k === 'once') { d.gm[k] = mapOf(v, function (x) { return x ? (k === 'once' ? 1 : (typeof x === 'string' ? x.slice(0, 40) : true)) : undefined; }, 'gm.' + k, changes); }
      else if (k === 'lastDay') d.gm[k] = asDay(v) || (v === '' ? '' : (changes.push('gm.lastDay'), ''));
      else if (k === 'sound') d.gm[k] = v === true;
      else if (typeof def === 'number') d.gm[k] = cnt(v, 'gm.' + k);
      else d.gm[k] = def;
    });
    if (aliases) applyAliases(d, aliases);
    return { data: d, changes: changes };
  }
  /* conteúdo renomeado: aliases = { 'id-antigo': 'id-novo' }. Registros de ids removidos ficam
     guardados (são inertes): nada é apagado só porque o conteúdo mudou. */
  function applyAliases(d, aliases) {
    ['labs', 'tickets', 'qh'].forEach(function (f) {
      Object.keys(aliases).forEach(function (old) {
        if (!(old in d[f]) || old === aliases[old]) return;
        var nw = aliases[old];
        d[f][nw] = f === 'qh' ? Math.max(d[f][nw] || 0, d[f][old]) : (d[f][nw] || d[f][old]);
        delete d[f][old];
      });
    });
  }

  /* ---------- mesclagem (idempotente, comutativa, nunca soma) ---------- */
  function mergeInto(t, s, authoritative) {
    var skip = {}; (authoritative || []).forEach(function (k) { skip[k] = 1; });
    var u = function (f) { if (skip[f]) return; Object.keys(s[f] || {}).forEach(function (k) { t[f][k] = true; }); };
    var mx = function (f) { if (skip[f]) return; Object.keys(s[f] || {}).forEach(function (k) { t[f][k] = Math.max(t[f][k] || 0, s[f][k] || 0); }); };
    u('labs'); u('tickets'); mx('qh'); mx('trlv');
    if (!skip.pcapN) t.pcapN = Math.max(t.pcapN || 0, s.pcapN || 0);
    if (!skip.noc && isObj(s.noc)) { t.noc = isObj(t.noc) ? t.noc : {}; Object.keys(s.noc).forEach(function (k) { var a = t.noc[k] || {}, b = s.noc[k] || {}, m = {}; ['sc', 'r', 'u', 'n', 'a', 'an'].forEach(function (f) { m[f] = Math.max(a[f] || 0, b[f] || 0); }); t.noc[k] = m; }); }
    if (!skip.trainer) ['answered', 'correct', 'streak', 'best'].forEach(function (k) { t.trainer[k] = Math.max(t.trainer[k] || 0, (s.trainer || {})[k] || 0); });
    if (!skip.quiz) { t.quiz = t.quiz || { best: {} }; Object.keys((s.quiz || {}).best || {}).forEach(function (k) { t.quiz.best[k] = Math.max(t.quiz.best[k] || 0, s.quiz.best[k] || 0); }); }
    if (!skip.placement && !t.placement && s.placement) t.placement = s.placement;
    if (!skip.gm && s.gm) {
      var a = t.gm, b = s.gm;
      Object.keys(b).forEach(function (k) {
        if (k === 'badges' || k === 'once') { Object.keys(b[k] || {}).forEach(function (x) { if (!a[k][x]) a[k][x] = b[k][x]; }); }
        else if (k === 'lastDay') { if ((b.lastDay || '') > (a.lastDay || '')) { a.lastDay = b.lastDay; a.dayStreak = b.dayStreak; } else if (b.lastDay === a.lastDay) a.dayStreak = Math.max(a.dayStreak || 0, b.dayStreak || 0); }
        else if (k === 'dayStreak' || k === 'sound') { /* tratado com lastDay / preferência local */ }
        else if (typeof b[k] === 'number') a[k] = Math.max(a[k] || 0, b[k]);
      });
    }
    return t;
  }
  function replaceContents(target, src) {
    Object.keys(target).forEach(function (k) { delete target[k]; });
    var c = clone(src); Object.keys(c).forEach(function (k) { target[k] = c[k]; });
    return target;
  }

  /* ---------- contagens para resumos ---------- */
  function summary(d) {
    return { labs: Object.keys(d.labs || {}).length, tickets: Object.keys(d.tickets || {}).length,
      respondidas: Object.keys(d.qh || {}).length, acertadas: Object.keys(d.qh || {}).filter(function (k) { return d.qh[k] === 1; }).length,
      xp: (d.gm && d.gm.xp) || 0, capturas: d.pcapN || 0, incidentes: Object.keys(d.noc || {}).filter(function (k) { return d.noc[k] && d.noc[k].r; }).length };
  }

  /* ---------- exportação e importação ---------- */
  function exportText(data, now) {
    var body = JSON.stringify(data);
    return JSON.stringify({ app: APP, schema: SCHEMA, exportedAt: (now ? now() : new Date()).toISOString(), check: hash(body), data: data }, null, 1);
  }
  function parseImport(text, blank, aliases) {
    if (typeof text !== 'string') return { ok: false, error: 'Arquivo vazio ou ilegível.' };
    if (text.length > MAX_IMPORT_BYTES) return { ok: false, error: 'Arquivo grande demais (limite de 1 MB). Este não parece um arquivo de progresso.' };
    var o;
    try { o = JSON.parse(text); } catch (e) { return { ok: false, error: 'O arquivo não é um JSON válido.' }; }
    if (!isObj(o) || o.app !== APP) return { ok: false, error: 'Este arquivo não é um progresso do Rota das Redes.' };
    if (typeof o.schema !== 'number' || Math.floor(o.schema) !== o.schema || o.schema < 1) return { ok: false, error: 'Versão do arquivo ausente ou inválida.' };
    if (o.schema > SCHEMA) return { ok: false, error: 'Este arquivo foi gerado por uma versão mais nova do site (esquema ' + o.schema + '). Atualize a página e tente de novo.' };
    if (!isObj(o.data)) return { ok: false, error: 'O arquivo não traz dados de progresso.' };
    if (o.check !== undefined && o.check !== hash(JSON.stringify(o.data))) return { ok: false, error: 'O arquivo foi alterado ou está corrompido (verificação falhou).' };
    var s = sanitize(o.data, blank, aliases);
    return { ok: true, data: s.data, changes: s.changes, summary: summary(s.data), exportedAt: typeof o.exportedAt === 'string' ? o.exportedAt.slice(0, 30) : '' };
  }

  /* ---------- a loja ---------- */
  function create(opts) {
    var ls = opts.storage, blank = opts.blank, aliases = opts.aliases || null, mirror = opts.mirrorV1 !== false;
    var now = opts.now || function () { return new Date(); };
    var rand = opts.rand || function () { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36); };
    var L = { rev: 0, epoch: 'genesis', mode: 'rw', reason: null, persisted: true, mirrorOk: true, lastError: null, backupKey: null, onExternal: null, loaded: false };

    function get(k) { return ls.getItem(k); }
    function put(k, v) { ls.setItem(k, v); }
    function del(k) { ls.removeItem(k); }

    function backupKeys() {
      var ks = [];
      try { for (var i = 0; i < ls.length; i++) { var k = ls.key(i); if (k && k.indexOf(BACKUP_PREFIX) === 0) ks.push(k); } } catch (e) { return ks; }
      return ks.sort();
    }
    function pruneBackups(keep) { var ks = backupKeys(); while (ks.length > keep) { try { del(ks.shift()); } catch (e) { break; } } }
    /* devolve a chave da cópia ou null se NÃO conseguiu guardar. Quem chama deve parar se for null. */
    function backup(rawText, why) {
      var key = BACKUP_PREFIX + now().toISOString() + (why ? '|' + why : '');
      try { put(key, rawText); }
      catch (e1) {
        if (errKind(e1) !== 'quota') return null;
        try { pruneBackups(1); put(key, rawText); } catch (e2) { return null; }
      }
      try { pruneBackups(MAX_BACKUPS); } catch (e3) { /* não crítico */ }
      return key;
    }
    function setStatus(mode, reason) { L.mode = mode; L.reason = reason; L.persisted = mode === 'rw'; }
    function parseEnvelope(txt) {
      var o; try { o = JSON.parse(txt); } catch (e) { return { bad: true }; }
      if (!isObj(o) || o.app !== APP || typeof o.schema !== 'number' || !isObj(o.data)) return { bad: true };
      return { env: o };
    }
    function v1Legacy(txt) { var o; try { o = JSON.parse(txt); } catch (e) { return null; } return isObj(o) ? o : null; }
    function envelope(S, v1sig) { return { app: APP, schema: SCHEMA, rev: L.rev, epoch: L.epoch, savedAt: now().toISOString(), v1sig: v1sig || null, data: S }; }

    /* ---------- load ---------- */
    function load() {
      var state = blank(), raw2, raw1;
      L.epoch = L.epoch || 'genesis'; L.loaded = true; // 'genesis': todas as abas de uma instalação nova compartilham a mesma época; só um "apagar" cria outra
      try { raw2 = get(KEY_V2); raw1 = get(KEY_V1); }
      catch (e) { setStatus('memory', 'blocked'); L.lastError = errKind(e); return { state: state, status: status() }; }
      var env = null, fromV1 = null, v1Valid = null, mirrorKnown = false;
      if (raw1 !== null && raw1 !== undefined) { v1Valid = v1Legacy(raw1); }

      if (raw2 !== null && raw2 !== undefined) {
        var pe = parseEnvelope(raw2);
        if (pe.bad) {
          var bk = backup(raw2, 'v2-ilegivel');
          if (!bk) { setStatus('ro', 'corrupt-no-backup'); fromV1 = v1Valid; }
          else { L.backupKey = bk; setStatus('rw', 'corrupt-backed-up'); fromV1 = v1Valid; /* recupera do espelho v1, se houver */ }
          if (fromV1) { var rs = sanitize(fromV1, blank, aliases); state = rs.data; }
          L.mirrorOk = v1Valid !== null || raw1 === null || raw1 === undefined;
        } else if (pe.env.schema > SCHEMA) {
          setStatus('ro', 'future-schema'); state = sanitize(pe.env.data, blank, aliases).data;
          L.rev = num(pe.env.rev, 0); L.epoch = pe.env.epoch || L.epoch; return { state: state, status: status() };
        } else {
          env = pe.env; L.rev = num(env.rev, 0); L.epoch = typeof env.epoch === 'string' && env.epoch ? env.epoch : L.epoch;
          var sv = sanitize(env.data, blank, aliases); state = sv.data;
          if (sv.changes.length) {
            var bk2 = backup(raw2, 'corrigido');
            if (!bk2) { setStatus('ro', 'sanitize-no-backup'); }
            else { L.backupKey = bk2; setStatus('rw', 'sanitized'); L.lastError = sv.changes.slice(0, 8).join(', '); }
          }
          if (raw1 !== null && raw1 !== undefined && !v1Valid) { if (!backup(raw1, 'v1-ilegivel')) L.mirrorOk = false; }
          // o espelho v1 foi alterado por outra versão do site (rollback)? mescla sem perder nada
          if (mirror && v1Valid && env.v1sig && hash(raw1) !== env.v1sig) { mergeInto(state, sanitize(v1Valid, blank, aliases).data); }
        }
      } else if (raw1 !== null && raw1 !== undefined) {
        // migração v1 -> v2. O v1 original fica intacto até a primeira gravação do espelho.
        if (!v1Valid) {
          var bk3 = backup(raw1, 'v1-ilegivel');
          if (!bk3) setStatus('ro', 'corrupt-no-backup'); else { L.backupKey = bk3; setStatus('rw', 'corrupt-backed-up'); }
          L.mirrorOk = false; // nunca escrever por cima do v1 ilegível
        } else {
          var s1 = sanitize(v1Valid, blank, aliases); state = s1.data;
          // o espelho vai reescrever o v1 já saneado: guarda o original se algo mudou
          if (s1.changes.length || canon(v1Valid) !== canon(s1.data)) {
            var bk4 = backup(raw1, 'v1-original');
            if (!bk4) setStatus('ro', 'sanitize-no-backup'); else { L.backupKey = bk4; if (s1.changes.length) { setStatus('rw', 'sanitized'); L.lastError = s1.changes.slice(0, 8).join(', '); } }
          }
        }
      }
      return { state: state, status: status() };
    }

    /* ---------- save ---------- */
    function save(S, o) {
      o = o || {};
      if (L.mode !== 'rw') return status();
      var changedByOthers = false;
      if (!o.force) try {
        var cur = get(KEY_V2);
        if (cur !== null && cur !== undefined) {
          var pe = parseEnvelope(cur);
          if (pe.bad) { var b = backup(cur, 'v2-ilegivel-durante-uso'); if (!b) { setStatus('ro', 'corrupt-no-backup'); return status(); } L.backupKey = b; }
          else if (pe.env.schema > SCHEMA) { setStatus('ro', 'future-schema'); return status(); }
          else if (pe.env.epoch !== L.epoch) {
            // outra aba apagou o progresso (ou outro navegador restaurou): adota o estado dela
            var adopted = sanitize(pe.env.data, blank, aliases).data; replaceContents(S, adopted);
            L.epoch = pe.env.epoch; L.rev = num(pe.env.rev, 0); changedByOthers = true; L.reason = 'changed-elsewhere';
            return status(true);
          } else if (num(pe.env.rev, 0) !== L.rev) {
            mergeInto(S, sanitize(pe.env.data, blank, aliases).data, o.authoritative); L.rev = num(pe.env.rev, 0); changedByOthers = true;
          }
        }
      } catch (e) { setStatus('memory', errKind(e)); L.lastError = errKind(e); return status(); }

      var data = JSON.stringify(S), v1sig = null, v1text = null;
      if (mirror && L.mirrorOk) { v1text = data; v1sig = hash(v1text); }
      var rev = L.rev + 1;
      var envText = JSON.stringify({ app: APP, schema: SCHEMA, rev: rev, epoch: L.epoch, savedAt: now().toISOString(), v1sig: v1sig, data: JSON.parse(data) });
      try { put(KEY_V2, envText); }
      catch (e1) {
        var kind = errKind(e1), done = false;
        if (kind === 'quota') { try { pruneBackups(1); put(KEY_V2, envText); done = true; } catch (e2) { /* segue */ } }
        if (!done) { L.persisted = false; L.reason = kind; L.lastError = kind; L.mode = 'rw'; return status(changedByOthers); } // tenta de novo no próximo save
      }
      L.rev = rev; L.persisted = true; if (L.reason === 'blocked' || L.reason === 'quota') L.reason = null;
      if (v1text !== null) { try { put(KEY_V1, v1text); } catch (e3) { L.mirrorFailed = true; /* espelho é opcional */ } }
      return status(changedByOthers);
    }

    /* apagar tudo, por vontade explícita. Antes guarda uma cópia; se não conseguir, NÃO apaga. */
    function reset(S) {
      if (L.mode === 'memory') { replaceContents(S, blank()); return { ok: true, status: status() }; }
      if (L.mode !== 'rw') return { ok: false, error: 'O progresso está em modo somente leitura; não foi apagado.', status: status() };
      try {
        var cur = get(KEY_V2);
        var txt = cur !== null && cur !== undefined ? cur : get(KEY_V1);
        if (txt !== null && txt !== undefined) {
          var bk = backup(txt, 'antes-de-apagar');
          if (!bk) return { ok: false, error: 'Não consegui guardar uma cópia de segurança, então não apaguei nada. Baixe seu progresso antes.', status: status() };
          L.backupKey = bk;
        }
      } catch (e) { return { ok: false, error: 'O navegador bloqueou o armazenamento.', status: status() }; }
      replaceContents(S, blank()); L.epoch = 'reset-' + rand(); L.rev = 0;
      var st = save(S, { force: true });
      return { ok: true, status: st };
    }

    /* aplica um progresso importado. mode: 'merge' (maior valor de cada item) ou 'replace' */
    function applyImport(S, parsed, mode) {
      if (!parsed || !parsed.ok) return { ok: false, error: 'Importação inválida.' };
      if (L.mode === 'ro') return { ok: false, error: 'O progresso atual está protegido em modo somente leitura. Atualize a página.' };
      var before = null; try { before = JSON.stringify(S); } catch (e) { /* ignora */ }
      if (L.mode === 'rw' && before) { if (!backup(JSON.stringify(envelope(JSON.parse(before))), 'antes-de-importar')) return { ok: false, error: 'Não consegui guardar uma cópia do progresso atual, então não importei. Baixe-o antes.' }; }
      if (mode === 'replace') replaceContents(S, parsed.data); else mergeInto(S, parsed.data);
      var st = save(S, mode === 'replace' ? { authoritative: ['labs', 'tickets', 'qh', 'trlv', 'pcapN', 'noc', 'trainer', 'quiz', 'placement', 'gm'] } : undefined);
      return { ok: true, status: st };
    }

    function status(changed) {
      return { mode: L.mode, persisted: L.persisted && L.mode === 'rw', reason: L.reason, rev: L.rev, backupKey: L.backupKey, detail: L.lastError, changedByOthers: !!changed, message: message() };
    }
    function message() {
      if (L.mode === 'memory') return 'Este navegador bloqueou o armazenamento. O progresso vale só enquanto a página estiver aberta. Baixe uma cópia do progresso antes de fechar.';
      if (L.mode === 'ro') {
        if (L.reason === 'future-schema') return 'Seu progresso foi salvo por uma versão mais nova do site. Para não danificá-lo, esta página abriu em modo somente leitura. Atualize a página (Ctrl+F5).';
        return 'Encontrei dados de progresso inválidos ou ilegíveis e não consegui guardar uma cópia de segurança. Para não perder nada, não vou gravar por cima. Libere espaço no navegador e recarregue, ou baixe o que está na tela.';
      }
      if (!L.persisted && L.reason === 'quota') return 'O armazenamento do navegador está cheio. O progresso novo ainda não foi salvo. Libere espaço ou baixe uma cópia do progresso.';
      if (!L.persisted) return 'Não consegui salvar agora. Vou tentar de novo na próxima ação. Baixe uma cópia do progresso se isso continuar.';
      if (L.reason === 'corrupt-backed-up') return 'Os dados de progresso estavam ilegíveis. Guardei uma cópia do original e recomecei com o que deu para recuperar. A cópia está em Sobre, em Meu progresso.';
      if (L.reason === 'sanitized') return 'Alguns itens do progresso estavam inválidos e foram corrigidos. Guardei uma cópia do original em Sobre, em Meu progresso.';
      if (L.reason === 'changed-elsewhere') return 'O progresso foi alterado em outra aba. Esta página foi atualizada com ele.';
      return '';
    }

    /* eventos de outra aba */
    function onStorage(ev) {
      if (!ev || ev.key !== KEY_V2 || L.mode === 'memory' || ev.newValue === null) return false;
      var pe = parseEnvelope(ev.newValue);
      if (pe.bad || pe.env.schema > SCHEMA) return false;
      return { env: pe.env };
    }
    function absorb(S, env) { // chamado pela aplicação quando outra aba gravou
      if (!env) return false;
      if (env.epoch !== L.epoch) { replaceContents(S, sanitize(env.data, blank, aliases).data); L.epoch = env.epoch; L.rev = num(env.rev, 0); return true; }
      if (num(env.rev, 0) <= L.rev) return false;
      mergeInto(S, sanitize(env.data, blank, aliases).data); L.rev = num(env.rev, 0); return true;
    }

    function listBackups() {
      return backupKeys().map(function (k) { var v = ''; try { v = get(k) || ''; } catch (e) { /* */ } var m = k.slice(BACKUP_PREFIX.length).split('|'); return { key: k, when: m[0], why: m[1] || '', bytes: v.length }; });
    }
    function readBackup(key) { try { return key.indexOf(BACKUP_PREFIX) === 0 ? get(key) : null; } catch (e) { return null; } }
    function meta() { try { var m = JSON.parse(get(KEY_META) || '{}'); return isObj(m) ? m : {}; } catch (e) { return {}; } }
    function setMeta(k, v) { try { var m = meta(); m[k] = v; put(KEY_META, JSON.stringify(m)); } catch (e) { /* opcional */ } }

    return { load: load, save: save, reset: reset, applyImport: applyImport, status: status, exportText: function (S) { return exportText(S, now); },
      parseImport: function (t) { return parseImport(t, blank, aliases); }, onStorage: onStorage, absorb: absorb,
      listBackups: listBackups, readBackup: readBackup, meta: meta, setMeta: setMeta, summary: summary, _L: L };
  }

  return { create: create, sanitize: sanitize, mergeInto: mergeInto, parseImport: parseImport, exportText: exportText, hash: hash, summary: summary,
    KEY_V1: KEY_V1, KEY_V2: KEY_V2, BACKUP_PREFIX: BACKUP_PREFIX, SCHEMA: SCHEMA, MAX_IMPORT_BYTES: MAX_IMPORT_BYTES, MAX_BACKUPS: MAX_BACKUPS };
});
