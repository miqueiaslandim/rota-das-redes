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

   Antes de gravar, relê o armazenamento. Revisões na mesma geração mesclam progresso.
   Substituir ou apagar abre outra geração: a aba anterior passa a ler o novo estado. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./gamify.js'));
  else root.Store = factory(root.Game);
})(typeof self !== 'undefined' ? self : this, function (Game) {
  'use strict';

  var APP = 'rota-das-redes';
  /* Esquema 3 (0.6.0-rc.5): mesmo envelope e chaves do 2, com desafios finais RDR e a marca final da Central.
     Versões anteriores (beta 0.5, rc.2, rc.3, rc.4) conhecem só o 2 e, ao ver o 3, entram em modo somente leitura
     em vez de gravar por cima e apagar o que não conhecem. A leitura de dados do esquema 2 continua igual.
     Esquema 4 (0.6.0-rc.6): mesmo envelope e chaves. Cada tentativa de desafio guarda a revisão do banco (rb) e a
     tentativa final da Central guarda a revisão do cenário (rc). A rc.5 remonta as tentativas campo a campo e
     descartaria esses campos ao gravar; por isso ela também precisa abrir os dados do esquema 4 em somente leitura.
     Na primeira gravação do esquema 4 sobre dados mais antigos, o texto bruto anterior fica numa cópia "antes-de-migrar";
     se a cópia não puder ser guardada, nada é gravado (somente leitura). */
  var SCHEMA = 4;
  var KEY_V1 = 'rota-das-redes:v1', KEY_V2 = 'rota-das-redes:v2', BACKUP_PREFIX = 'rota-das-redes:backup:', KEY_META = 'rota-das-redes:meta';
  var EPOCH_V1 = 'rotaDasRedesGeracao';
  var MAX_BACKUPS = 3;
  /* Contrato do arquivo de progresso: até 1 MiB em bytes UTF-8 (o tamanho real do arquivo), não em caracteres JavaScript. */
  var MAX_IMPORT_BYTES = 1024 * 1024;
  /* Retenção do histórico da Central por incidente (rc.6): as tentativas mais recentes, mais as evidências que valem
     para reconhecimentos (protegeCentral). As removidas entram no resumo agregado, que continua igual. Junto com os
     demais limites, mantém todo estado gravável pela aplicação dentro do contrato de exportação e importação. */
  var MAX_NOC_TENTATIVAS = 500;
  var REV_RE = /^r\d{1,3}$/;
  var MAX_KEYS = 5000, MAX_KEY_LEN = 80, MAX_NUM = 1e9;
  var FORBIDDEN = { '__proto__': 1, 'constructor': 1, 'prototype': 1 };

  /* ---------- utilitários ---------- */
  function isObj(x) { return x !== null && typeof x === 'object' && !Array.isArray(x); }
  function hash(s) { // FNV-1a 32 bits: detecta alteração acidental, não é segurança
    var h = 0x811c9dc5;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0; }
    return ('00000000' + h.toString(16)).slice(-8);
  }
  /* tamanho em bytes UTF-8 de um texto (pares substitutos contam 4 bytes; substituto isolado, 3, como o U+FFFD) */
  function utf8Bytes(s) {
    var n = 0;
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c < 0x80) n += 1; else if (c < 0x800) n += 2;
      else if (c >= 0xd800 && c <= 0xdbff && i + 1 < s.length && (s.charCodeAt(i + 1) & 0xfc00) === 0xdc00) { n += 4; i++; }
      else n += 3;
    }
    return n;
  }
  function num(v, def) { v = typeof v === 'number' ? v : (typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : NaN); return isFinite(v) ? Math.max(0, Math.min(MAX_NUM, Math.floor(v))) : def; }
  function okKey(k) { return typeof k === 'string' && k.length > 0 && k.length <= MAX_KEY_LEN && !FORBIDDEN[k]; }
  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function canon(x) { // JSON com chaves em ordem fixa, para comparar sem depender da ordem
    if (Array.isArray(x)) return '[' + x.map(canon).join(',') + ']';
    if (isObj(x)) return '{' + Object.keys(x).sort().map(function (k) { return JSON.stringify(k) + ':' + canon(x[k]); }).join(',') + '}';
    return JSON.stringify(x);
  }
  /* cópia sem os campos de revisão associados na leitura (para comparar com o dado bruto de origem) */
  function semRevisao(d) {
    var c = clone(d);
    Object.keys(c.desafios || {}).forEach(function (r) { var ts = (c.desafios[r] && c.desafios[r].tentativas) || {}; Object.keys(ts).forEach(function (id) { delete ts[id].rb; }); });
    Object.keys(c.noc || {}).forEach(function (i) { var at = (c.noc[i] && c.noc[i].attempts) || {}; Object.keys(at).forEach(function (id) { delete at[id].rc; }); });
    return c;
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
      var r = valFn(v[k], k);
      if (r === undefined) changes.push(path + '.' + k); else out[k] = r;
    });
    return out;
  }
  var asTrue = function (v) { return v ? true : undefined; };
  var asCount = function (v) { var n = num(v, undefined); return n === undefined ? undefined : n; };
  var asBit = function (v) { var n = num(v, undefined); return n === undefined ? undefined : (n ? 1 : 0); };
  function nocSummary(v) {
    var out = { sc: Math.min(100, num(v.sc, 0)), r: v.r ? 1 : 0, u: v.u ? 1 : 0, n: num(v.n, 0),
      a: Math.min(100, num(v.a, 0)), an: num(v.an, 0) };
    if (Number.isInteger(v.rv) && v.rv >= 1 && v.rv <= 99) out.rv = v.rv;
    return out;
  }

  function bestNocScore(out, score, rubric) {
    if (score < out.sc || (score === out.sc && (out.rv || 0) >= (rubric || 0))) return;
    out.sc = score;
    if (rubric) out.rv = rubric; else delete out.rv;
  }

  /* pol: política de revisão injetada pela aplicação (rc.6): { legado, central(inc, a), tentativa(rec, t), changes }.
     legado = os dados vêm de um esquema anterior ao 4 (envelope, espelho v1 ou backup). Sem política, os campos de
     revisão só são validados e nada é atribuído (comportamento da rc.5, usado por testes que não montam a aplicação). */
  function asAttempt(v, inc, pol, sub) {
    if (!isObj(v) || !Number.isInteger(v.score) || v.score < 0 || v.score > 100 ||
        !Number.isInteger(v.rubric) || v.rubric < 1 || v.rubric > 99 ||
        !Number.isSafeInteger(v.closedAt) || v.closedAt < 0 || v.closedAt > 8640000000000000 ||
        (v.mode !== 'treino' && v.mode !== 'avaliacao') ||
        ['resolvido', 'parcial', 'nao-resolvido'].indexOf(v.outcome) < 0) return undefined;
    var a = { score: v.score, rubric: v.rubric, mode: v.mode, blind: v.mode === 'avaliacao' && v.blind === true,
      restored: v.restored === true, rootCorrected: v.rootCorrected === true, understood: v.understood === true,
      validated: v.validated === true, closedAt: v.closedAt, outcome: v.outcome };
    /* tentativa iniciada como desafio final do RDR-NT (critérios v1.2), só em modo avaliação */
    if (v.final === 'rdr-nt' && v.mode === 'avaliacao') {
      a.final = 'rdr-nt';
      /* rc: revisão do cenário e da rubrica em que a tentativa final foi feita; null = indeterminada (não conta) */
      if (v.rc !== undefined) {
        if (v.rc !== null && !(typeof v.rc === 'string' && REV_RE.test(v.rc))) return undefined;
        a.rc = v.rc;
      } else if (pol && typeof pol.central === 'function') {
        if (pol.legado) a.rc = pol.central(inc, a) || null;
        else { a.rc = null; if (pol.changes) pol.changes.push('noc.revisao'); }
      }
    }
    /* cf: cópias divergentes da mesma tentativa da Central (conflito), preservadas como evidência */
    if (v.cf !== undefined) {
      if (sub || !Array.isArray(v.cf) || v.cf.length < 1 || v.cf.length > MAX_CF) return undefined;
      var cf = [];
      for (var c = 0; c < v.cf.length; c++) { var x = asAttempt(v.cf[c], inc, pol, true); if (!x) return undefined; cf.push(x); }
      a.cf = cf;
    }
    return a;
  }

  /* Retenção do histórico de um incidente: as MAX_NOC_TENTATIVAS mais recentes (por closedAt) e, de cada categoria de
     evidência indicada por protege(inc, a) (ex.: final aprovada, tentativa completa, avaliação às cegas), a de maior nota
     (empate: a mais antiga). As retiradas entram no resumo agregado (legacy), então n, an, sc, a, r e u não mudam.
     A ordenação por id só desempata registros de mesmo instante para tornar a retenção determinística. */
  function reterNoc(inc, legacy, attempts, protege, changes) {
    var ids = Object.keys(attempts);
    if (ids.length <= MAX_NOC_TENTATIVAS) return;
    changes.push('noc.limite');
    var ord = ids.slice().sort(function (x, y) { return attempts[y].closedAt - attempts[x].closedAt || (x < y ? -1 : 1); });
    var keep = {}; ord.slice(0, MAX_NOC_TENTATIVAS).forEach(function (id) { keep[id] = 1; });
    if (typeof protege === 'function') {
      var melhor = {};
      ids.forEach(function (id) {
        var a = attempts[id], cats = protege(inc, a) || [];
        cats.forEach(function (c) {
          var m = melhor[c], am = m && attempts[m];
          if (!m || a.score > am.score || (a.score === am.score && (a.closedAt < am.closedAt || (a.closedAt === am.closedAt && id < m)))) melhor[c] = id;
        });
      });
      Object.keys(melhor).forEach(function (c) { keep[melhor[c]] = 1; });
    }
    ids.forEach(function (id) {
      if (keep[id]) return;
      var a = attempts[id];
      bestNocScore(legacy, a.score, a.rubric);
      if (a.restored) legacy.r = 1;
      if (a.understood) legacy.u = 1;
      legacy.n++;
      if (a.mode === 'avaliacao') legacy.an++;
      if (a.blind) legacy.a = Math.max(legacy.a, a.score);
      delete attempts[id];
    });
  }

  function summarizeNoc(legacy, attempts) {
    var out = nocSummary(legacy);
    Object.keys(attempts).forEach(function (id) {
      var a = attempts[id];
      bestNocScore(out, a.score, a.rubric);
      if (a.restored) out.r = 1;
      if (a.understood) out.u = 1;
      out.n++;
      if (a.mode === 'avaliacao') out.an++;
      if (a.blind) out.a = Math.max(out.a, a.score);
    });
    if (Object.keys(attempts).length) {
      out.attempts = attempts;
      if (legacy.n || legacy.an || legacy.sc || legacy.a || legacy.r || legacy.u || legacy.rv) out.legacy = legacy;
    }
    return out;
  }

  /* reter: só o saneamento (leitura, importação) aplica a retenção, com a política de proteção da aplicação.
     mergeInto e recordNocAttempt nunca retêm: sem a política, poderiam descartar uma evidência protegida. */
  function asNoc(v, changes, inc, opts, reter) {
    if (!isObj(v)) return undefined;
    changes = changes || [];
    var attempts = {}, raw = v.attempts, pol = opts && opts.revisao ? { legado: !!opts.legado, central: opts.revisao.central, changes: changes } : null;
    /* sem o corte de mapOf (que descartaria registros sem critério): a retenção abaixo é quem limita, com proteção */
    if (raw !== undefined && !isObj(raw)) changes.push('noc.attempts');
    else if (raw) Object.keys(raw).forEach(function (k) {
      if (!okKey(k)) { changes.push('noc.attempts.' + String(k).slice(0, 20)); return; }
      var a = asAttempt(raw[k], inc, pol);
      if (a === undefined) changes.push('noc.attempts.' + k); else attempts[k] = a;
    });
    if (!Object.keys(attempts).length) return nocSummary(isObj(v.legacy) ? v.legacy : v);
    var legacy = nocSummary(v.legacy || {});
    if (reter) reterNoc(inc, legacy, attempts, opts && opts.protegeCentral, changes);
    return summarizeNoc(legacy, attempts);
  }

  function mergeNoc(a, b) {
    var la = nocSummary(a.legacy || (a.attempts ? {} : a));
    var lb = nocSummary(b.legacy || (b.attempts ? {} : b));
    bestNocScore(la, lb.sc, lb.rv);
    ['r', 'u', 'n', 'a', 'an'].forEach(function (k) { la[k] = Math.max(la[k], lb[k]); });
    var attempts = Object.assign({}, a.attempts);
    Object.keys(b.attempts || {}).forEach(function (id) {
      var first = attempts[id], next = b.attempts[id];
      attempts[id] = first ? mergeAttempt(first, next) : next;
    });
    return summarizeNoc(la, attempts);
  }

  /* ---------- conflitos entre cópias da mesma tentativa (rc.6, adendo E) ----------
     Uma tentativa tem um id único; duas cópias diferentes dela (abas sem Web Locks, backups de origens diferentes) não têm
     precedência demonstrável por horário ou por índice. Regra: o conflito é preservado e marcado (cf = demais cópias, até
     MAX_CF), e o resultado educacional não é escolhido por desempate: rdr.js só aprova uma tentativa em conflito se TODAS as
     cópias aprovam. A ordem das cópias abaixo serve só para o armazenamento ser determinístico e a combinação comutativa. */
  function semCf(t) { var c = clone(t); delete c.cf; return c; }
  function distintas(lista) { var vistos = {}, out = []; lista.forEach(function (t) { var k = canon(t); if (!vistos[k]) { vistos[k] = 1; out.push(t); } }); return out; }
  function copiasDe(x, y) { return distintas([semCf(x)].concat(x.cf || []).concat([semCf(y)]).concat(y.cf || [])); }
  function emConflito(lista, ordem) {
    lista = lista.slice().sort(ordem);
    var p = clone(lista[0]); p.cf = lista.slice(1, 1 + MAX_CF).map(clone);
    return p;
  }
  /* devolve a própria entrada quando o resultado não muda nada (preserva a referência usada pela aplicação) */
  function mesma(r, x, y) { var k = canon(r); return k === canon(x) ? x : k === canon(y) ? y : r; }
  function ordemAttempt(a, b) { if (a.closedAt !== b.closedAt) return a.closedAt - b.closedAt; var ca = canon(a), cb = canon(b); return ca < cb ? -1 : ca > cb ? 1 : 0; }
  function mergeAttempt(x, y) {
    var copias = copiasDe(x, y);
    return mesma(copias.length === 1 ? copias[0] : emConflito(copias, ordemAttempt), x, y);
  }

  /* ---------- desafio final RDR (critérios v1.2) ----------
     desafios = { 'rdr-nf': { tentativas: { <id>: { v, ids:[...], resp:[...], ini, fim? } } } }
     Só o necessário para recalcular o resultado: quais questões, quais respostas (índice na ordem canônica,
     -1 = sem resposta), início e fim. A nota e a aprovação NUNCA são guardadas: rdr.js recalcula. */
  var MAX_TENTATIVAS = 50, MAX_QUESTOES = 60, MAX_CF = 3;
  /* rb: revisão do banco de questões em que a tentativa foi feita (rc.6). null = indeterminada: a tentativa fica guardada,
     mas não é corrigida nem retomada. A associação de registros antigos (sem rb) à r1 é decidida pela aplicação
     (pol.tentativa), só para dados de esquema anterior ao 4 e consistentes com o banco r1. */
  function asTentativa(v, rec, pol, sub) {
    if (!isObj(v) || typeof v.v !== 'string' || !/^\d\.\d{1,2}$/.test(v.v) || !Array.isArray(v.ids) || !Array.isArray(v.resp) ||
        v.ids.length < 1 || v.ids.length > MAX_QUESTOES || v.resp.length !== v.ids.length ||
        !Number.isSafeInteger(v.ini) || v.ini < 0 || v.ini > 8640000000000000) return undefined;
    if (!v.ids.every(function (x) { return typeof x === 'string' && /^d[a-z]{2}\d{2}$/.test(x); })) return undefined;
    if (!v.resp.every(function (x) { return Number.isInteger(x) && x >= -1 && x <= 3; })) return undefined;
    /* at[i]: quando a resposta i foi gravada (ms; 0 = nunca). Resolve conflitos entre abas por questão.
       Tentativas anteriores à rc.5 não têm o campo e ficam com zeros. */
    var at = v.at === undefined ? v.ids.map(function () { return 0; }) : v.at;
    if (!Array.isArray(at) || at.length !== v.ids.length || !at.every(function (x) { return Number.isSafeInteger(x) && x >= 0 && x <= 8640000000000000; })) return undefined;
    var t = { v: v.v, ids: v.ids.slice(), resp: v.resp.slice(), at: at.slice(), ini: v.ini };
    if (v.fim !== undefined) {
      if (!Number.isSafeInteger(v.fim) || v.fim < v.ini || v.fim > 8640000000000000) return undefined;
      t.fim = v.fim;
    }
    if (v.rb !== undefined) {
      if (v.rb !== null && !(typeof v.rb === 'string' && REV_RE.test(v.rb))) return undefined;
      t.rb = v.rb;
    } else if (pol && typeof pol.tentativa === 'function') {
      if (pol.legado) t.rb = pol.tentativa(rec, t) || null;
      else { t.rb = null; if (pol.changes) pol.changes.push('desafios.revisao'); }
    }
    /* cq: questões de uma tentativa aberta em conflito ([i, at, respostas divergentes em ordem crescente]); só em aberta */
    if (v.cq !== undefined) {
      if (t.fim !== undefined || !Array.isArray(v.cq) || v.cq.length > t.ids.length) return undefined;
      var cq = [];
      for (var k = 0; k < v.cq.length; k++) {
        var e = v.cq[k];
        if (!Array.isArray(e) || e.length < 4 || e.length > 6 || !Number.isInteger(e[0]) || e[0] < 0 || e[0] >= t.ids.length ||
            !Number.isSafeInteger(e[1]) || e[1] < 0 || e[1] !== t.at[e[0]] || t.resp[e[0]] !== -1) return undefined;
        for (var j = 2; j < e.length; j++) if (!Number.isInteger(e[j]) || e[j] < 0 || e[j] > 3 || (j > 2 && e[j] <= e[j - 1])) return undefined;
        cq.push(e.slice());
      }
      if (cq.length) t.cq = cq;
    }
    /* cf: outras cópias divergentes da mesma tentativa (conflito), preservadas como evidência; no máximo MAX_CF */
    if (v.cf !== undefined) {
      if (sub || !Array.isArray(v.cf) || v.cf.length < 1 || v.cf.length > MAX_CF) return undefined;
      var cf = [];
      for (var c = 0; c < v.cf.length; c++) { var x = asTentativa(v.cf[c], rec, pol, true); if (!x) return undefined; cf.push(x); }
      t.cf = cf;
    }
    return t;
  }
  function asDesafio(v, changes, rec, opts) {
    if (!isObj(v)) { changes.push('desafios'); return undefined; }
    var out = {}, raw = isObj(v.tentativas) ? v.tentativas : {}, protege = opts && opts.protegeTentativa;
    var pol = opts && opts.revisao ? { legado: !!opts.legado, tentativa: opts.revisao.tentativa, changes: changes } : null;
    Object.keys(raw).forEach(function (id) {
      if (!/^[a-z0-9-]{8,40}$/.test(id)) { changes.push('desafios.tentativa'); return; }
      var t = asTentativa(raw[id], rec, pol); if (t) out[id] = t; else changes.push('desafios.tentativa');
    });
    var ids = Object.keys(out).sort(function (a, b) { return out[b].ini - out[a].ini || (a < b ? -1 : 1); });
    if (ids.length > MAX_TENTATIVAS) {
      changes.push('desafios.limite');
      var keep = ids.slice(0, MAX_TENTATIVAS);
      /* O limite não apaga a aprovação que vale para o reconhecimento: a primeira tentativa encerrada que,
         recorrigida pelas regras atuais (protege), está aprovada. Fica guardada inteira (questões e respostas),
         nunca como uma marca de aprovação. No máximo uma por reconhecimento: MAX_TENTATIVAS + 1. */
      if (typeof protege === 'function') {
        var prim = ids.filter(function (id) { return out[id].fim !== undefined && protege(rec, out[id]); })
          .sort(function (a, b) { return out[a].fim - out[b].fim || (a < b ? -1 : 1); })[0];
        if (prim && keep.indexOf(prim) < 0) keep.push(prim);
      }
      ids.forEach(function (id) { if (keep.indexOf(id) < 0) delete out[id]; });
    }
    return { tentativas: out };
  }
  /* Mesma tentativa em várias cópias (abas, backups) — rc.6, adendo E:
     - encerrada vence aberta: depois da entrega, nenhuma cópia (nem uma edição posterior) altera as respostas;
     - encerradas com as mesmas respostas e o mesmo fim são a mesma entrega (os horários at se combinam pelo máximo);
       encerradas diferentes ficam em CONFLITO (cf), sem escolher uma por horário, índice ou texto;
     - abertas da mesma prova (critérios, revisão, início e questões iguais) combinam questão a questão: vale a resposta
       gravada por último (at); no mesmo instante com respostas diferentes, a questão volta a "sem resposta" e o conjunto
       divergente fica em cq até a pessoa responder de novo;
     - abertas de provas diferentes com o mesmo id não se misturam: CONFLITO (a tentativa deixa de ser retomável).
     A combinação é comutativa, associativa e idempotente. */
  function idProva(t) { return [t.v, t.rb === undefined ? '' : String(t.rb), t.ini, t.ids.join(',')].join('|'); }
  function idEntrega(t) { return canon({ p: idProva(t), resp: t.resp, fim: t.fim }); }
  function ordemTentativa(a, b) {
    var fa = a.fim === undefined ? Infinity : a.fim, fb = b.fim === undefined ? Infinity : b.fim;
    if (fa !== fb) return fa < fb ? -1 : 1;
    if (a.ini !== b.ini) return a.ini < b.ini ? -1 : 1;
    var ca = canon(a), cb = canon(b); return ca < cb ? -1 : ca > cb ? 1 : 0;
  }
  function respostasEm(t, i, at) {
    if (((t.at && t.at[i]) || 0) !== at) return [];
    if (t.resp[i] >= 0) return [t.resp[i]];
    var e = (t.cq || []).filter(function (x) { return x[0] === i && x[1] === at; })[0];
    return e ? e.slice(2) : [];
  }
  function combinaAbertas(lista) {
    var b = lista[0], r = { v: b.v, ids: b.ids.slice(), resp: [], at: [], ini: b.ini }, cq = [];
    if (b.rb !== undefined) r.rb = b.rb;
    for (var i = 0; i < b.ids.length; i++) {
      var m = Math.max.apply(null, lista.map(function (t) { return (t.at && t.at[i]) || 0; })), set = {};
      lista.forEach(function (t) { respostasEm(t, i, m).forEach(function (x) { set[x] = 1; }); });
      var rs = Object.keys(set).map(Number).sort(function (p, q) { return p - q; });
      r.at.push(m);
      if (rs.length === 1) r.resp.push(rs[0]);
      else { r.resp.push(-1); if (rs.length > 1) cq.push([i, m].concat(rs)); } /* também com at = 0 (cópias legadas sem horário) */
    }
    if (cq.length) r.cq = cq;
    return r;
  }
  function mergeTentativa(x, y) {
    var copias = copiasDe(x, y), enc = copias.filter(function (t) { return t.fim !== undefined; }), r;
    if (enc.length) {
      var porEntrega = {}, ordem = [];
      enc.forEach(function (t) { var k = idEntrega(t); if (!porEntrega[k]) { porEntrega[k] = []; ordem.push(k); } porEntrega[k].push(t); });
      var uma = ordem.map(function (k) {
        var g = porEntrega[k], base = clone(g[0]);
        base.at = base.ids.map(function (_, i) { return Math.max.apply(null, g.map(function (t) { return (t.at && t.at[i]) || 0; })); });
        delete base.cq; return base;
      });
      r = uma.length === 1 ? uma[0] : emConflito(uma, ordemTentativa);
    } else {
      var grupos = {}, ks = [];
      copias.forEach(function (t) { var k = idProva(t); if (!grupos[k]) { grupos[k] = []; ks.push(k); } grupos[k].push(t); });
      var lista = ks.map(function (k) { return combinaAbertas(grupos[k]); });
      r = lista.length === 1 ? lista[0] : emConflito(lista, ordemTentativa);
    }
    return mesma(r, x, y);
  }
  /* CON-02 (rc.6): duas abas podem iniciar o mesmo desafio ao mesmo tempo mesmo com Web Locks, porque a gravação de uma
     aba pode ainda não estar visível no localStorage da outra quando ela obtém a trava. Ao combinar, abertas concorrentes
     SEM NENHUMA resposta convergem para uma só: se existe aberta com resposta, as vazias saem; se todas estão vazias, fica a
     iniciada primeiro (ini; empate pelo id). Só competem abertas da mesma prova retomável (mesma versão de critérios v e
     mesma revisão de banco rb definida): abertas de revisão indeterminada ou de outra versão nunca são afetadas nem afetam.
     Nunca sai resposta, entrega ou tentativa em conflito (cf). A regra é comutativa
     e idempotente; a única dependência de ordem é uma aberta vazia já descartada, que não volta se a escolhida for
     encerrada depois (sem nenhuma resposta envolvida). */
  function vazia(t) { return t.resp.every(function (x) { return x === -1; }) && !(t.cq && t.cq.length); }
  function mergeDesafio(a, b) {
    var t = Object.assign({}, (a && a.tentativas) || {});
    Object.keys((b && b.tentativas) || {}).forEach(function (id) { t[id] = t[id] ? mergeTentativa(t[id], b.tentativas[id]) : b.tentativas[id]; });
    var grupos = {};
    Object.keys(t).forEach(function (id) {
      var x = t[id]; if (x.fim !== undefined || (x.cf && x.cf.length) || typeof x.rb !== 'string') return;
      (grupos[x.v + '|' + x.rb] = grupos[x.v + '|' + x.rb] || []).push(id);
    });
    Object.keys(grupos).forEach(function (g) {
      var ab = grupos[g]; if (ab.length < 2) return;
      var vz = ab.filter(function (id) { return vazia(t[id]); });
      var fica = vz.length === ab.length ? vz.slice().sort(function (x, y) { return t[x].ini - t[y].ini || (x < y ? -1 : 1); })[0] : null;
      vz.forEach(function (id) { if (id !== fica) delete t[id]; });
    });
    return { tentativas: t };
  }

  function recordNocAttempt(summary, id, attempt) {
    if (!okKey(id) || !asAttempt(attempt)) return summary;
    return mergeNoc(asNoc(summary || {}), { attempts: { [id]: asAttempt(attempt) } });
  }

  var asDay = function (v) { return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : ''; };

  function sanitize(raw, blank, aliases, opts) {
    var changes = [], base = blank();
    function cnt(v, path) { if (v === undefined) return 0; var n = num(v, undefined); if (n === undefined) { changes.push(path); return 0; } return n; }
    if (!isObj(raw)) return { data: base, changes: ['(raiz)'] };
    var d = {};
    // campos desconhecidos passam intactos (compatibilidade dentro do mesmo esquema)
    Object.keys(raw).forEach(function (k) { if (k !== EPOCH_V1 && okKey(k) && !(k in base)) d[k] = raw[k]; });
    d.labs = mapOf(raw.labs, asTrue, 'labs', changes);
    d.tickets = mapOf(raw.tickets, asTrue, 'tickets', changes);
    d.qh = mapOf(raw.qh, asBit, 'qh', changes);
    d.trlv = mapOf(raw.trlv, asCount, 'trlv', changes);
    d.pcapN = cnt(raw.pcapN, 'pcapN');
    if ('noc' in base) d.noc = mapOf(raw.noc, function (v, inc) { return asNoc(v, changes, inc, opts, true); }, 'noc', changes);
    if ('desafios' in base) d.desafios = mapOf(raw.desafios, function (v, rec) { return asDesafio(v, changes, rec, opts); }, 'desafios', changes);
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
      else if (k === 'xpEvents') d.gm[k] = mapOf(v, function (x) { return Number.isInteger(x) && x > 0 && x <= MAX_NUM ? x : undefined; }, 'gm.xpEvents', changes);
      else if (k === 'lastDay') d.gm[k] = asDay(v) || (v === '' ? '' : (changes.push('gm.lastDay'), ''));
      else if (k === 'sound') d.gm[k] = v === true;
      else if (typeof def === 'number') d.gm[k] = cnt(v, 'gm.' + k);
      else d.gm[k] = def;
    });
    if (d.gm.xpEvents && Game.xpEventTotal(d.gm.xpEvents) > d.gm.xp) {
      changes.push('gm.xpEvents (subtotal acima do total)');
      d.gm.xpEvents = {};
    }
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
    if (!skip.noc && isObj(s.noc)) {
      t.noc = isObj(t.noc) ? t.noc : {};
      Object.keys(s.noc).forEach(function (id) {
        if (okKey(id)) t.noc[id] = mergeNoc(asNoc(t.noc[id] || {}), asNoc(s.noc[id]) || {});
      });
    }
    if (!skip.desafios && isObj(s.desafios)) {
      t.desafios = isObj(t.desafios) ? t.desafios : {};
      Object.keys(s.desafios).forEach(function (id) {
        if (okKey(id)) t.desafios[id] = mergeDesafio(t.desafios[id], s.desafios[id]);
      });
    }
    if (!skip.trainer) ['answered', 'correct', 'streak', 'best'].forEach(function (k) { t.trainer[k] = Math.max(t.trainer[k] || 0, (s.trainer || {})[k] || 0); });
    if (!skip.quiz) { t.quiz = t.quiz || { best: {} }; Object.keys((s.quiz || {}).best || {}).forEach(function (k) { t.quiz.best[k] = Math.max(t.quiz.best[k] || 0, s.quiz.best[k] || 0); }); }
    if (!skip.placement && !t.placement && s.placement) t.placement = s.placement;
    if (!skip.gm && s.gm) {
      var a = t.gm, b = s.gm;
      Game.mergeXp(a, b);
      Object.keys(b).forEach(function (k) {
        if (k === 'badges' || k === 'once') { Object.keys(b[k] || {}).forEach(function (x) { if (!a[k][x]) a[k][x] = b[k][x]; }); }
        else if (k === 'lastDay') { if ((b.lastDay || '') > (a.lastDay || '')) { a.lastDay = b.lastDay; a.dayStreak = b.dayStreak; } else if (b.lastDay === a.lastDay) a.dayStreak = Math.max(a.dayStreak || 0, b.dayStreak || 0); }
        else if (k === 'dayStreak' || k === 'sound' || k === 'xp' || k === 'xpEvents') { /* tratados separadamente */ }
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
  /* central (AD-C, rc.6): bloco OPCIONAL com os atendimentos da Central em andamento ({ v: 1, itens }), fora de "data" e com
     verificação própria (checkCentral; detecta corrupção, não é controle de segurança). O progresso não depende dele. */
  function exportText(data, now, central) {
    var body = JSON.stringify(data), o = { app: APP, schema: SCHEMA, exportedAt: (now ? now() : new Date()).toISOString(), check: hash(body), data: data };
    if (central) { o.central = central; o.checkCentral = hash(JSON.stringify(central)); }
    return JSON.stringify(o, null, 1);
  }
  /* o arquivo nunca passa do contrato de importação: se os atendimentos em andamento não couberem, saem do arquivo (com aviso) */
  function exportarComCentral(data, now, itens) {
    var n = itens ? Object.keys(itens).length : 0, t0 = exportText(data, now);
    if (!n) return { texto: t0, incluidos: 0, fora: 0 };
    var t1 = exportText(data, now, { v: 1, itens: itens });
    return utf8Bytes(t1) <= MAX_IMPORT_BYTES ? { texto: t1, incluidos: n, fora: 0 } : { texto: t0, incluidos: 0, fora: n };
  }
  function parseImport(text, blank, aliases, opts) {
    if (typeof text !== 'string') return { ok: false, error: 'Arquivo vazio ou ilegível.' };
    if (utf8Bytes(text) > MAX_IMPORT_BYTES) return { ok: false, error: 'Arquivo grande demais (limite de 1 MB). Este não parece um arquivo de progresso.' };
    var o;
    try { o = JSON.parse(text); } catch (e) { return { ok: false, error: 'O arquivo não é um JSON válido.' }; }
    if (!isObj(o) || o.app !== APP) return { ok: false, error: 'Este arquivo não é um progresso do Rota das Redes.' };
    if (typeof o.schema !== 'number' || Math.floor(o.schema) !== o.schema || o.schema < 1) return { ok: false, error: 'Versão do arquivo ausente ou inválida.' };
    if (o.schema > SCHEMA) return { ok: false, error: 'Este arquivo foi gerado por uma versão mais nova do site (esquema ' + o.schema + '). Atualize a página e tente de novo.' };
    if (!isObj(o.data)) return { ok: false, error: 'O arquivo não traz dados de progresso.' };
    if (o.check !== undefined && o.check !== hash(JSON.stringify(o.data))) return { ok: false, error: 'O arquivo foi alterado ou está corrompido (verificação falhou).' };
    var s = sanitize(o.data, blank, aliases, Object.assign({}, opts, { legado: o.schema < SCHEMA }));
    /* AD-C: o bloco da Central é aceito inteiro ou recusado inteiro (verificação); a validação de cada registro é da Central */
    var central = null, centralInvalida = false;
    if (o.central !== undefined) {
      if (isObj(o.central) && o.central.v === 1 && isObj(o.central.itens) && o.checkCentral === hash(JSON.stringify(o.central))) central = o.central.itens;
      else centralInvalida = true;
    }
    return { ok: true, data: s.data, changes: s.changes, summary: summary(s.data), exportedAt: typeof o.exportedAt === 'string' ? o.exportedAt.slice(0, 30) : '',
      central: central, centralInvalida: centralInvalida };
  }

  /* ---------- a loja ---------- */
  function create(opts) {
    var ls = opts.storage, blank = opts.blank, aliases = opts.aliases || null, mirror = opts.mirrorV1 !== false;
    var sopts = { protegeTentativa: opts.protegeTentativa || null, revisao: opts.revisao || null, protegeCentral: opts.protegeCentral || null };
    /* saneia dados lidos; legado = vieram de um esquema anterior ao 4 (associação de revisão permitida) */
    function san(data, legado) { return sanitize(data, blank, aliases, Object.assign({}, sopts, { legado: !!legado })); }
    var now = opts.now || function () { return new Date(); };
    var rand = opts.rand || function () { return Math.random().toString(36).slice(2, 10) + Date.now().toString(36); };
    var L = { rev: 0, wid: null, epoch: 'genesis', mode: 'rw', reason: null, persisted: true, mirrorOk: true, lastError: null, backupKey: null, onExternal: null, loaded: false, protegidas: {}, podarDepois: false };

    function get(k) { return ls.getItem(k); }
    function put(k, v) { ls.setItem(k, v); }
    function del(k) { ls.removeItem(k); }

    function backupKeys() {
      var ks = [];
      try { for (var i = 0; i < ls.length; i++) { var k = ls.key(i); if (k && k.indexOf(BACKUP_PREFIX) === 0) ks.push(k); } } catch (e) { return ks; }
      return ks.sort();
    }
    /* Rotação normal (D-16, adendo F): mantém as MAX_BACKUPS cópias mais novas e nunca apaga as protegidas, isto é, as que
       garantem a operação recém-concluída ou ainda pendente. Só é chamada depois de uma gravação bem-sucedida (commit). */
    function pruneBackups(keep) {
      var ks = backupKeys(), sobra = ks.length - keep;
      for (var i = 0; i < ks.length && sobra > 0; i++) {
        if (L.protegidas[ks[i]]) continue;
        try { del(ks[i]); sobra--; } catch (e) { break; }
      }
    }
    function rotacionar() { pruneBackups(MAX_BACKUPS); L.protegidas = {}; L.podarDepois = false; }
    /* Cópia de segurança (D-16). Nunca apaga cópias para conseguir espaço: sem espaço, devolve null e quem chama para.
       A cópia só vale se, relida, for idêntica ao texto. Uma cópia idêntica já guardada é reaproveitada (recarregar sem
       gravar não acumula cópias). A cópia fica protegida até a próxima rotação. Quando a cópia protege uma sobrescrita
       ainda pendente (corrigido, v1-original, v2-ilegivel, migração, antes de apagar/importar), a rotação espera a gravação
       bem-sucedida; quando não há sobrescrita associada (semSobrescrita: o v1 ilegível nunca é reescrito), a rotação ocorre
       logo depois da criação confirmada, sem apagar cópias protegidas. Devolve a chave ou null. */
    function backup(rawText, why, semSobrescrita) {
      var ks = backupKeys(), key, lida;
      for (var i = ks.length - 1; i >= 0; i--) {
        var v = null; try { v = get(ks[i]); } catch (e) { v = null; }
        if (v === rawText) { L.protegidas[ks[i]] = 1; return ks[i]; }
      }
      key = BACKUP_PREFIX + now().toISOString() + (why ? '|' + why : '');
      try { put(key, rawText); lida = get(key); } catch (e1) { lida = null; }
      if (lida !== rawText) { try { del(key); } catch (e2) { /* nada a desfazer */ } return null; }
      L.protegidas[key] = 1;
      if (semSobrescrita) pruneBackups(MAX_BACKUPS); else L.podarDepois = true;
      return key;
    }
    /* Antes da primeira gravação do esquema 4 sobre dados mais antigos (envelope de esquema < 4 ou só o v1 legado), guarda o
       texto bruto anterior numa cópia "antes-de-migrar", sem descartar as cópias existentes. Uma cópia idêntica já
       guardada é reaproveitada (não acumula a cada tentativa). Devolve false se não conseguiu: quem chama não grava. */
    function copiaAntesDeMigrar(cur) {
      var raw = null;
      if (cur.env && cur.env.schema < SCHEMA) raw = cur.raw;
      /* só o v1 que o espelho vai reescrever; um v1 ilegível nunca é sobrescrito (mirrorOk = false) e já tem a própria cópia */
      else if (!cur.raw && L.rev === 0 && mirror && L.mirrorOk) { try { raw = get(KEY_V1); } catch (e) { raw = null; } }
      if (raw === null || raw === undefined) return true;
      var h = hash(raw) + ':' + raw.length;
      if (L.copiaMigracao === h) return true;
      /* uma cópia com o mesmo conteúdo, de qualquer motivo, já preserva o texto bruto */
      var ks = backupKeys();
      for (var i = 0; i < ks.length; i++) {
        var v = null; try { v = get(ks[i]); } catch (e) { v = null; }
        if (v === raw) { L.copiaMigracao = h; return true; }
      }
      var k = backup(raw, 'antes-de-migrar');
      if (!k) return false;
      L.copiaMigracao = h; L.backupKey = k;
      return true;
    }
    function setStatus(mode, reason) { L.mode = mode; L.reason = reason; L.persisted = mode === 'rw'; }
    function parseEnvelope(txt) {
      var o; try { o = JSON.parse(txt); } catch (e) { return { bad: true }; }
      if (!isObj(o) || o.app !== APP || !Number.isInteger(o.schema) || o.schema < 1 || !isObj(o.data)) return { bad: true };
      return { env: o };
    }
    function v1Legacy(txt) { var o; try { o = JSON.parse(txt); } catch (e) { return null; } return isObj(o) ? o : null; }
    function epochOf(env) { return typeof env.epoch === 'string' && env.epoch ? env.epoch : 'genesis'; }
    /* wid: identificador de cada gravação. Sem Web Locks, duas abas podem gravar a mesma rev; o wid diferente
       denuncia a sobrescrita, e a próxima leitura combina em vez de ignorar (rc.5). */
    function envelope(S, epoch, rev, v1sig, wid) {
      return { app: APP, schema: SCHEMA, rev: rev, epoch: epoch, wid: wid || null, savedAt: now().toISOString(), v1sig: v1sig || null, data: S };
    }
    function widOf(env) { return typeof env.wid === 'string' && env.wid ? env.wid : null; }

    /* ---------- load ---------- */
    function load() {
      var state = blank(), raw2, raw1;
      L.epoch = L.epoch || 'genesis'; L.loaded = true; // 'genesis': todas as abas de uma instalação nova compartilham a mesma época; só um "apagar" cria outra
      try { raw2 = get(KEY_V2); raw1 = get(KEY_V1); }
      catch (e) { setStatus('memory', 'blocked'); L.lastError = errKind(e); return { state: state, status: status() }; }
      var env = null, fromV1 = null, v1Valid = null;
      if (raw1 !== null && raw1 !== undefined) { v1Valid = v1Legacy(raw1); }

      if (raw2 !== null && raw2 !== undefined) {
        var pe = parseEnvelope(raw2);
        if (pe.bad) {
          var bk = backup(raw2, 'v2-ilegivel');
          if (!bk) { setStatus('ro', 'corrupt-no-backup'); fromV1 = v1Valid; }
          else { L.backupKey = bk; setStatus('rw', 'corrupt-backed-up'); fromV1 = v1Valid; /* recupera do espelho v1, se houver */ }
          if (fromV1) { var rs = san(fromV1, true); state = rs.data; }
          L.mirrorOk = v1Valid !== null || raw1 === null || raw1 === undefined;
        } else if (pe.env.schema > SCHEMA) {
          setStatus('ro', 'future-schema'); state = san(pe.env.data, false).data;
          L.rev = num(pe.env.rev, 0); L.epoch = epochOf(pe.env); return { state: state, status: status() };
        } else {
          env = pe.env; L.rev = num(env.rev, 0); L.epoch = epochOf(env); L.wid = widOf(env);
          var sv = san(env.data, env.schema < SCHEMA); state = sv.data;
          if (sv.changes.length) {
            var bk2 = backup(raw2, 'corrigido');
            if (!bk2) { setStatus('ro', 'sanitize-no-backup'); }
            else { L.backupKey = bk2; setStatus('rw', 'sanitized'); L.lastError = sv.changes.slice(0, 8).join(', '); }
          }
          if (raw1 !== null && raw1 !== undefined && !v1Valid) { if (!backup(raw1, 'v1-ilegivel')) L.mirrorOk = false; }
          // Só aceita escritas de rollback da mesma geração. Um espelho anterior não desfaz a substituição.
          var compatibleMirror = !L.epoch.startsWith('rdr-') || (v1Valid && v1Valid[EPOCH_V1] === L.epoch);
          if (mirror && v1Valid && env.v1sig && hash(raw1) !== env.v1sig && compatibleMirror) {
            mergeInto(state, san(v1Valid, true).data);
          }
          L.mirrorFailed = !!(mirror && env.v1sig && (!raw1 || !compatibleMirror));
        }
      } else if (raw1 !== null && raw1 !== undefined) {
        // migração v1 -> v2. O v1 original fica intacto até a primeira gravação do espelho.
        if (!v1Valid) {
          var bk3 = backup(raw1, 'v1-ilegivel', true);
          if (!bk3) setStatus('ro', 'corrupt-no-backup'); else { L.backupKey = bk3; setStatus('rw', 'corrupt-backed-up'); }
          L.mirrorOk = false; // nunca escrever por cima do v1 ilegível
        } else {
          var s1 = san(v1Valid, true); state = s1.data;
          // o espelho vai reescrever o v1 já saneado: guarda o original se algo mudou (a revisão associada não conta:
          // a cópia bruta da migração é feita na primeira gravação, em copiaAntesDeMigrar)
          if (s1.changes.length || canon(v1Valid) !== canon(semRevisao(s1.data))) {
            var bk4 = backup(raw1, 'v1-original');
            if (!bk4) setStatus('ro', 'sanitize-no-backup'); else { L.backupKey = bk4; if (s1.changes.length) { setStatus('rw', 'sanitized'); L.lastError = s1.changes.slice(0, 8).join(', '); } }
          }
        }
      }
      return { state: state, status: status() };
    }

    /* A gravação do envelope é o ponto de confirmação. A cópia v1 pode falhar separadamente. */
    function commit(S, epoch, rev) {
      var v1text = null, envText;
      try {
        if (mirror && L.mirrorOk) {
          v1text = JSON.stringify(epoch.startsWith('rdr-') ? Object.assign({}, S, { [EPOCH_V1]: epoch }) : S);
        }
        var wid = 'w' + rand();
        envText = JSON.stringify(envelope(S, epoch, rev, v1text && hash(v1text), wid));
        put(KEY_V2, envText); /* D-16: sob quota, falha e preserva o envelope anterior e TODAS as cópias */
      } catch (e2) { L.persisted = false; L.reason = L.lastError = errKind(e2); return false; }
      L.epoch = epoch; L.rev = rev; L.wid = wid; L.persisted = true; L.lastError = null;
      /* o estado foi gravado; se ele não couber mais num arquivo de progresso importável, avisa (não descarta nada) */
      try { L.excedeLimite = utf8Bytes(exportText(S, now)) > MAX_IMPORT_BYTES; } catch (e) { L.excedeLimite = false; }
      if (L.reason === 'blocked' || L.reason === 'quota' || L.reason === 'changed-elsewhere') L.reason = null;
      L.mirrorFailed = !!(mirror && !L.mirrorOk);
      if (v1text !== null) { try { put(KEY_V1, v1text); } catch (e3) { L.mirrorFailed = true; } }
      return true;
    }

    function current() {
      var raw = get(KEY_V2);
      return raw == null ? {} : Object.assign({ raw: raw }, parseEnvelope(raw));
    }
    function generation() {
      try {
        var cur = current();
        if (cur.env && cur.env.schema <= SCHEMA) return epochOf(cur.env);
        if (!cur.raw && L.rev === 0 && L.mode === 'rw') return 'genesis';
      } catch (e) { /* indisponível */ }
      return null;
    }

    function save(S, o) {
      o = o || {};
      if (L.mode !== 'rw') return status();
      var cur;
      try { cur = current(); }
      catch (e) { L.persisted = false; L.reason = L.lastError = errKind(e); return status(); }
      if (!cur.raw && L.rev > 0) { setStatus('ro', 'storage-cleared'); return status(); }
      if (cur.bad) {
        var b = backup(cur.raw, 'v2-ilegivel-durante-uso');
        if (!b) { setStatus('ro', 'corrupt-no-backup'); return status(); }
        L.backupKey = b;
      }
      var env = cur.env, rev = L.rev, changed = false;
      if (env) {
        if (env.schema > SCHEMA) { setStatus('ro', 'future-schema'); return status(); }
        if (epochOf(env) !== L.epoch) { absorb(S, env); return status(true); }
        rev = num(env.rev, 0);
        if (rev !== L.rev || widOf(env) !== L.wid) { mergeInto(S, san(env.data, env.schema < SCHEMA).data, o.authoritative); changed = true; }
      }
      if (!copiaAntesDeMigrar(cur)) { setStatus('ro', 'migracao-sem-copia'); return status(changed); }
      if (commit(S, L.epoch, rev + 1) && L.podarDepois) rotacionar();
      return status(changed);
    }

    function replaceProgress(S, data, mode, expectedEpoch) {
      function failed(error) { return { ok: false, error: error, status: status() }; }
      if (L.mode !== 'rw') return failed(message() || 'O progresso não pôde ser gravado.');
      var cur, before = clone(S), rev = L.rev, epoch = L.epoch;
      try { cur = current(); }
      catch (e) { return failed('O navegador bloqueou o armazenamento. O progresso anterior foi mantido.'); }
      if (!cur.raw && L.rev > 0) { setStatus('ro', 'storage-cleared'); return failed(message()); }
      if (cur.env) {
        if (cur.env.schema > SCHEMA) { setStatus('ro', 'future-schema'); return failed(message()); }
        if (absorbGeneration(cur.env, S)) return failed('O progresso mudou em outra aba. Revise os dados antes de confirmar novamente.');
        rev = num(cur.env.rev, 0);
        if (rev !== L.rev || widOf(cur.env) !== L.wid) mergeInto(before, san(cur.env.data, cur.env.schema < SCHEMA).data);
      }
      if (expectedEpoch != null && expectedEpoch !== epoch) return failed('O progresso mudou em outra aba. Revise os dados antes de confirmar novamente.');
      if (cur.bad && !backup(cur.raw, 'v2-ilegivel-durante-uso')) return failed('Não consegui guardar o original ilegível. O progresso anterior foi mantido.');
      if (!copiaAntesDeMigrar(cur)) return failed('Não consegui guardar uma cópia do progresso no formato anterior. O progresso anterior foi mantido.');
      var key = backup(JSON.stringify(envelope(before, epoch, rev)), mode === 'reset' ? 'antes-de-apagar' : 'antes-de-importar');
      if (!key) return failed('Não consegui guardar uma cópia do progresso atual. O progresso anterior foi mantido.');

      var next = mode === 'merge' ? mergeInto(clone(before), data) : data;
      /* contrato: o resultado precisa caber num arquivo de progresso importável (1 MiB em UTF-8) */
      if (utf8Bytes(exportText(next, now)) > MAX_IMPORT_BYTES) {
        return failed('O resultado ficaria maior que o limite de 1 MB do arquivo de progresso, e não poderia ser restaurado depois. Nada foi alterado.');
      }
      var nextEpoch = mode === 'merge' ? epoch : 'rdr-' + rand();
      if (!commit(next, nextEpoch, mode === 'merge' ? rev + 1 : 1)) {
        return failed('Não consegui gravar a alteração. O progresso anterior foi mantido.');
      }
      replaceContents(S, next);
      L.backupKey = key;
      rotacionar(); /* rotação normal só depois da cópia confirmada e da gravação concluída; a cópia desta operação fica */
      return { ok: true, status: status() };
    }

    function reset(S, expectedEpoch) { return replaceProgress(S, blank(), 'reset', expectedEpoch); }

    function applyImport(S, parsed, mode, expectedEpoch) {
      if (!parsed || !parsed.ok || (mode !== 'merge' && mode !== 'replace')) return { ok: false, error: 'Importação inválida.', status: status() };
      return replaceProgress(S, parsed.data, mode, expectedEpoch);
    }

    function status(changed) {
      return { mode: L.mode, persisted: L.persisted && L.mode === 'rw', reason: L.reason, rev: L.rev, epoch: L.epoch, mirrorFailed: !!L.mirrorFailed, backupKey: L.backupKey, detail: L.lastError, excedeLimite: !!L.excedeLimite, changedByOthers: !!changed, message: message() };
    }
    function message() {
      if (L.mode === 'memory') return 'Este navegador bloqueou o armazenamento. O progresso vale só enquanto a página estiver aberta. Baixe uma cópia do progresso antes de fechar.';
      if (L.mode === 'ro') {
        if (L.reason === 'future-schema') return 'Seu progresso foi salvo por uma versão mais nova do site. Para não danificá-lo, esta página abriu em modo somente leitura. Atualize a página (Ctrl+F5).';
        if (L.reason === 'storage-cleared') return 'O armazenamento foi limpo em outra aba. Recarregue a página antes de salvar novamente.';
        if (L.reason === 'migracao-sem-copia') return 'Seu progresso está no formato de uma versão anterior. Antes de convertê-lo, preciso guardar uma cópia do original, e não consegui (o armazenamento pode estar cheio). Para não arriscar nada, esta página não vai gravar. Baixe uma cópia do progresso, libere espaço e recarregue.';
        return 'Encontrei dados de progresso inválidos ou ilegíveis e não consegui guardar uma cópia de segurança. Para não perder nada, não vou gravar por cima. Libere espaço no navegador e recarregue, ou baixe o que está na tela.';
      }
      if (!L.persisted && L.reason === 'quota') return 'O armazenamento do navegador está cheio. O progresso novo ainda não foi salvo. Libere espaço ou baixe uma cópia do progresso.';
      if (!L.persisted) return 'Não consegui salvar agora. Vou tentar de novo na próxima ação. Baixe uma cópia do progresso se isso continuar.';
      var mirrorWarning = L.mirrorFailed ? ' A cópia para versões antigas não foi atualizada. Baixe o progresso antes de voltar para uma versão anterior.' : '';
      if (L.reason === 'corrupt-backed-up') return 'Os dados de progresso estavam ilegíveis. Guardei uma cópia do original e recomecei com o que deu para recuperar. A cópia está em Meu progresso.' + mirrorWarning;
      if (L.reason === 'sanitized' && /limite/.test(L.lastError || '') && !/revisao|tentativa\b|attempts\./.test(L.lastError || ''))
        return 'O histórico passou do limite guardado neste navegador. Os registros mais antigos foram resumidos, e as evidências que valem para reconhecimentos foram mantidas. Guardei uma cópia do original em Meu progresso.' + mirrorWarning;
      if (L.reason === 'sanitized') return 'Alguns itens do progresso estavam inválidos e foram corrigidos. Guardei uma cópia do original em Meu progresso.' + mirrorWarning;
      if (L.excedeLimite) return 'Seu progresso está salvo neste navegador, mas ficou maior que o limite de 1 MB do arquivo de progresso: um arquivo baixado agora não poderia ser restaurado. Nada foi apagado.' + mirrorWarning;
      if (L.mirrorFailed) return 'O progresso atual foi salvo.' + mirrorWarning;
      if (L.reason === 'changed-elsewhere') return 'O progresso foi alterado em outra aba. Esta página foi atualizada com ele.';
      return '';
    }

    /* eventos de outra aba */
    function onStorage(ev) {
      if (!ev || (ev.key !== KEY_V2 && ev.key !== null) || L.mode === 'memory') return false;
      // Eventos já na fila podem descrever uma revisão antiga. Consulte a versão efetiva.
      try {
        var cur = current();
        if (cur.env) return cur;
        if (!cur.raw && L.rev > 0) { setStatus('ro', 'storage-cleared'); return {}; }
      } catch (e) { /* progresso local permanece disponível */ }
      return false;
    }
    function absorbGeneration(env, S) {
      var epoch = epochOf(env);
      if (epoch === L.epoch) return false;
      replaceContents(S, san(env.data, env.schema < SCHEMA).data);
      L.epoch = epoch; L.rev = num(env.rev, 0); L.wid = widOf(env); L.persisted = true; L.lastError = null; L.reason = 'changed-elsewhere';
      return true;
    }
    function absorb(S, env) { // chamado pela aplicação quando outra aba gravou
      if (!env) return true;
      if (env.schema > SCHEMA) { setStatus('ro', 'future-schema'); return true; }
      if (absorbGeneration(env, S)) return true;
      var r = num(env.rev, 0);
      if (r < L.rev || (r === L.rev && widOf(env) === L.wid)) return false;
      mergeInto(S, san(env.data, env.schema < SCHEMA).data); L.rev = r; L.wid = widOf(env); return true;
    }

    function listBackups() {
      return backupKeys().map(function (k) { var v = ''; try { v = get(k) || ''; } catch (e) { /* */ } var m = k.slice(BACKUP_PREFIX.length).split('|'); return { key: k, when: m[0], why: m[1] || '', bytes: utf8Bytes(v) }; });
    }
    function readBackup(key) { try { return key.indexOf(BACKUP_PREFIX) === 0 ? get(key) : null; } catch (e) { return null; } }
    function meta() { try { var m = JSON.parse(get(KEY_META) || '{}'); return isObj(m) ? m : {}; } catch (e) { return {}; } }
    function setMeta(k, v) { try { var m = meta(); m[k] = v; put(KEY_META, JSON.stringify(m)); } catch (e) { /* opcional */ } }

    return { load: load, save: save, reset: reset, applyImport: applyImport, status: status, generation: generation, exportText: function (S) { return exportText(S, now); },
      parseImport: function (t) { return parseImport(t, blank, aliases, sopts); }, onStorage: onStorage, absorb: absorb,
      exportarComCentral: function (S, itens) { return exportarComCentral(S, now, itens); },
      listBackups: listBackups, readBackup: readBackup, meta: meta, setMeta: setMeta, summary: summary, _L: L };
  }

  return { create: create, sanitize: sanitize, mergeInto: mergeInto, recordNocAttempt: recordNocAttempt, parseImport: parseImport, exportText: exportText, exportarComCentral: exportarComCentral, hash: hash, summary: summary,
    utf8Bytes: utf8Bytes, KEY_V1: KEY_V1, KEY_V2: KEY_V2, BACKUP_PREFIX: BACKUP_PREFIX, SCHEMA: SCHEMA, MAX_IMPORT_BYTES: MAX_IMPORT_BYTES, MAX_BACKUPS: MAX_BACKUPS,
    MAX_NOC_TENTATIVAS: MAX_NOC_TENTATIVAS };
});
