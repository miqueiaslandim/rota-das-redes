/* Rota das Redes — aba Central: Central de Operações de Redes (simulada).
   Fila de chamados → atendimento (chamado, alertas, topologia, terminal, logs, evidências, hipóteses, correção, validação, fechamento) → avaliação.
   Atendimentos em andamento ficam salvos neste navegador (registro de ações, ver sim-session.js) e podem ser retomados.
   Só o resultado final de cada atendimento vai para o progresso (store.js). Nada é enviado para fora. */
(function () {
  'use strict';
  var W = window; W.RR_VIEWS = W.RR_VIEWS || {};
  var Sim = W.RR && W.RR.Sim, INC = W.RR && W.RR.SimIncidents, SESS = W.RR && W.RR.SimSession;
  var NS = 'http://www.w3.org/2000/svg';
  var SKEY = 'rota-das-redes:noc:atendimentos', PKEY = 'rota-das-redes:noc:prefs', IDLE_MS = 30 * 60 * 1000, TW = 640, TH = 430;
  var REPO = 'https://github.com/miqueiaslandim/rota-das-redes';
  var TAB = Math.random().toString(36).slice(2, 10), attemptSequence = 0;
  function newAttemptId() { return Date.now() + '-' + TAB + '-' + (++attemptSequence); }
  function savedAttemptId(rec) {
    if (/^[a-zA-Z0-9-]{1,80}$/.test(rec.attemptId || '')) return rec.attemptId;
    return /^[a-z0-9]{1,12}$/.test(rec.tab || '') && Number.isSafeInteger(rec.upd)
      ? 'legado-' + rec.tab + '-' + rec.upd : newAttemptId();
  }

  /* estado do módulo: sobrevive à troca de abas */
  var M = { mode: 'treino', sess: null, dev: null, panel: 'evid', layer: { addr: false, proto: false }, outs: {}, hist: {}, hevOpen: {}, timer: null, confirm: null, report: null, xp: [],
    logFilter: { dev: '', q: '' }, zoom: { k: 1, x: 0, y: 0 }, max: null, warn: [], saveErr: null, savedAt: 0, lastAct: Date.now(), ticks: 0, saveTimer: null, refresh: null, setMax: null };

  /* ---------- armazenamento local (atendimentos em andamento e preferências de tela) ---------- */
  function store() { try { return W.localStorage; } catch (e) { return null; } }
  function readJSON(k) { try { var ls = store(), raw = ls && ls.getItem(k); return raw ? JSON.parse(raw) : null; } catch (e) { return null; } }
  function writeJSON(k, v) { try { var ls = store(); if (!ls) return 'indisponivel'; var t = JSON.stringify(v); if (t.length > 2000000) return 'grande'; ls.setItem(k, t); return null; } catch (e) { return 'falha'; } }
  var P = (function () { var p = readJSON(PKEY) || {}; return { font: Math.min(20, Math.max(11, +p.font || 13)), h: p.h > 150 && p.h < 3000 ? +p.h : null, guia: p.guia !== false, mode: p.mode === 'avaliacao' ? 'avaliacao' : 'treino' }; })();
  M.mode = P.mode;
  function savePrefs() { writeJSON(PKEY, P); }
  /* NT-01 (rc.6): o rascunho do desafio final tem endereço próprio ("final:<id>"); antes ele usava o mesmo do atendimento
     comum em avaliação ("avaliacao:<id>") e iniciar o final apagava o rascunho comum sem perguntar. */
  function keyOf(mode, id, final) { return final === 'rdr-nt' ? 'final:' + id : mode + ':' + id; }
  var KEY_RE = /^(treino|avaliacao|final):[a-z0-9-]{1,60}$/;
  /* rascunho final gravado no endereço antigo (versões anteriores): passa para o endereço próprio. Se já existir um no
     endereço novo (duas versões abertas ao mesmo tempo), fica o mais recente. */
  function migrarFinais(o) {
    Object.keys(o.items).forEach(function (k) {
      var rec = o.items[k], m = /^avaliacao:(.+)$/.exec(k);
      if (!m || !rec || rec.final !== 'rdr-nt') return;
      var nk = 'final:' + m[1], cur = o.items[nk];
      if (!cur || (rec.upd || 0) > (cur.upd || 0)) o.items[nk] = rec;
      delete o.items[k];
    });
    return o;
  }
  function generation() { return M.generation ? M.generation() : null; }
  function sameGeneration(record, epoch) {
    return epoch !== null && (record.epoch === epoch || (!record.epoch && epoch.indexOf('rdr-') !== 0));
  }
  function loadAll(epoch) {
    var o = readJSON(SKEY);
    if (o && o.v === 1 && o.items && typeof o.items === 'object' && sameGeneration(o, epoch)) return migrarFinais(o);
    return { v: 1, epoch: epoch, items: {} };
  }
  function listSaved() { var all = loadAll(generation()).items, out = {}; Object.keys(all).forEach(function (k) { if (KEY_RE.test(k) && !SESS.checkRecord(all[k])) out[k] = all[k]; }); return out; }
  function forget(mode, id, epoch, attemptId, final) {
    var all = loadAll(epoch), k = keyOf(mode, id, final), candidate = all.items[k];
    if (candidate && (!attemptId || attemptId === savedAttemptId(candidate))) {
      delete all.items[k]; writeJSON(SKEY, all);
    }
  }
  function persist() {
    var s = M.sess, epoch = M.epoch;
    if (!s || s.closed) return;
    M.withLock(function () {
      if (M.sess !== s || s.closed) return;
      if (epoch === null || generation() !== epoch) { M.saveErr = 'geracao'; showSave(); return; }
      var all = loadAll(epoch), k = keyOf(s.mode, s.def.id, M.final), cur = all.items[k];
      /* Preserva a tentativa gravada em outra aba depois de abrir esta. */
      if (cur && cur.tab && cur.tab !== TAB && cur.upd > M.savedAt) { M.saveErr = 'outra-aba'; showSave(); return; }
      var rec = s.toRecord(); rec.upd = Date.now(); rec.tab = TAB; rec.attemptId = M.attemptId; rec.ui = { dev: M.dev, panel: M.panel }; if (M.final) rec.final = M.final;
      all.epoch = epoch; all.items[k] = rec; M.saveErr = writeJSON(SKEY, all); if (!M.saveErr) M.savedAt = rec.upd; showSave();
    }).catch(function () { if (M.sess === s) { M.saveErr = 'falha'; showSave(); } });
  }
  function schedule() { clearTimeout(M.saveTimer); M.saveTimer = setTimeout(persist, 400); }
  function showSave() { var el = document.getElementById('noc-save'); if (!el) return; el.textContent = !M.saveErr ? 'Salvo neste navegador' : M.saveErr === 'outra-aba' ? 'Não salvo: este atendimento está aberto em outra aba' : M.saveErr === 'geracao' ? 'Não salvo: o armazenamento mudou ou está indisponível' : 'Não foi possível salvar neste navegador'; el.className = 'noc-save' + (M.saveErr ? ' bad' : ''); }
  function flush() { if (M.sess && !M.sess.closed) { clearTimeout(M.saveTimer); persist(); } }
  W.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', function () { if (document.hidden) flush(); });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && M.max && M.setMax && !document.querySelector('dialog[open]')) { ev.preventDefault(); M.setMax(null, true); } });

  function svg(tag, attrs, kids) { var e = document.createElementNS(NS, tag); Object.keys(attrs || {}).forEach(function (k) { if (attrs[k] !== null && attrs[k] !== undefined) e.setAttribute(k, attrs[k]); }); (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); }); return e; }
  function clockOf(lab) { return Sim.stamp(lab, lab.clock).replace(/^\w+\s+\d+\s+/, '').replace(/\.\d+$/, ''); }
  function sevClass(sev) { return sev === 'critico' ? 'bad' : sev === 'aviso' ? 'warn' : 'good'; }
  function sevText(sev) { return sev === 'critico' ? 'Crítico' : sev === 'aviso' ? 'Aviso' : 'OK'; }
  function ago(ms) { var m = Math.round((Date.now() - ms) / 60000); return m < 1 ? 'agora há pouco' : m < 60 ? 'há ' + m + ' min' : m < 1440 ? 'há ' + Math.round(m / 60) + ' h' : 'há ' + Math.round(m / 1440) + ' dia(s)'; }
  var KIND = { router: 'roteador', l3switch: 'switch multicamada', switch: 'switch', host: 'estação' };
  var IC = W.Icones;
  var SEM_ARMAZENAMENTO = 'O desafio final do RDR-NT não pode ser iniciado agora: o armazenamento deste navegador está indisponível, e a tentativa não poderia ser registrada.';
  var SEM_PRE = 'O desafio final do RDR-NT não está disponível: os pré-requisitos não estão cumpridos no progresso atual (ele pode ter sido apagado ou substituído em outra aba).';
  var PRIV = /^(conf|configure|debug|undebug|clear|write|copy|reload|sh(o|ow)?\s+(run|running|start|startup))/i;

  W.RR_VIEWS.noc = function (ctx) {
    var h = ctx.h, btn = ctx.btn, S = ctx.state();
    M.generation = ctx.generation; M.withLock = ctx.withProgressLock;
    if (!Sim || !INC || !SESS) return h('div', { class: 'page' }, h('p', null, 'A Central de Operações não carregou. Recarregue a página.'));
    if (M.sess && M.sess.closed && M.report) return reportView();
    return M.sess ? workspace() : lobby();

    function isBlind(id) { var noc = S.noc || {}; return !(noc[id] && noc[id].n > 0) && !listSaved()[keyOf('treino', id)]; }
    function feedbackBtn(label) { return btn(label || 'Reportar erro ou sugerir melhoria', function () { feedbackDialog(); }, 'small'); }

    /* ====================== fila de chamados ====================== */
    function lobby() {
      /* desafio final do RDR-NT (critérios v1.2): iniciado pela página do reconhecimento; só em modo avaliação */
      var finalRdr = ctx.ui.nocFinal === 'rdr-nt';
      /* NT-03: a escolha do incidente final só aparece com os pré-requisitos (ou o final já aprovado) no progresso atual */
      if (finalRdr && !ctx.finalPermitido()) { ctx.ui.nocFinal = null; finalRdr = false; ctx.toast(SEM_PRE); }
      if (finalRdr) M.mode = 'avaliacao';
      var noc = S.noc || {}, saved = listSaved(), aval = M.mode === 'avaliacao';
      var modeBtns = h('div', { class: 'row noc-mode', role: 'group', 'aria-label': 'Modo de atendimento' }, [['treino', 'Treino'], ['avaliacao', 'Avaliação às cegas']].map(function (m) {
        return h('button', { type: 'button', class: 'chip', 'aria-pressed': M.mode === m[0] ? 'true' : 'false', onClick: function () { M.mode = m[0]; P.mode = m[0]; savePrefs(); ctx.rerender(false); } }, m[1]);
      }));
      var rows = INC.list.map(function (d) {
        var r = noc[d.id], k = finalRdr ? keyOf('avaliacao', d.id, 'rdr-nt') : keyOf(M.mode, d.id), rec = saved[k], st;
        if (aval) st = r && r.an ? 'Avaliado ' + r.an + 'x' + (r.a ? ' · melhor nota às cegas ' + r.a : '') : 'Não avaliado';
        else if (r) {
          var attempts = Object.values(r.attempts || {});
          var complete = attempts.some(function (a) { return a.outcome === 'resolvido' && a.understood && a.validated; });
          st = (complete ? 'Resolvido e compreendido' : r.r ? 'Serviço restaurado em atendimento anterior' : 'Atendido, sem resolver') + ' · melhor nota ' + r.sc;
        } else st = rec ? 'Em andamento' : 'Novo';
        var actions = finalRdr ? (rec ? [btn('Continuar o desafio final', function () { resume(k); }, 'primary small'),
              confirmBtn('rec-' + k, 'Recomeçar o desafio final', 'Confirmar: descartar e recomeçar', function () { open(d.id, 'avaliacao', 'rdr-nt'); })]
            : [btn('Atender como desafio final', function () { open(d.id, 'avaliacao', 'rdr-nt'); }, 'primary small')])
          : rec ? [btn('Continuar', function () { resume(k); }, 'primary small'), confirmBtn('rec-' + k, 'Recomeçar', 'Confirmar: descartar e recomeçar', function () { open(d.id, M.mode); })]
          : [btn(r ? 'Atender de novo' : 'Atender', function () { open(d.id, M.mode); }, 'primary small')];
        return h('li', { class: 'noc-q' },
          h('div', { class: 'noc-q-main' },
            h('p', { class: 'noc-q-id' }, aval ? d.chamado.id : d.chamado.id + ' · ' + d.area + ' · ' + d.nivel),
            h('h3', { class: 'h-sm' }, d.titulo),
            h('p', { class: 'muted' }, d.empresa + '. ' + d.impacto),
            rec ? h('p', { class: 'noc-small noc-inprog' }, 'Em andamento · salvo ' + ago(rec.upd || Date.now()) + ' · ' + rec.acts.length + ' ações registradas') : null,
            aval && !rec && !isBlind(d.id) ? h('p', { class: 'noc-small muted' }, 'Você já atendeu este chamado no treino: a avaliação não será às cegas.') : null),
          h('div', { class: 'noc-q-side' },
            h('span', { class: 'tagc ' + (/S2/.test(d.severidade.nivel) ? 'warn' : '') }, d.severidade.nivel),
            h('span', { class: 'tagc' + (r && (aval ? r.a : r.r) ? ' good' : '') }, st), actions));
      });
      return h('div', { class: 'page' },
        h('div', null, h('h1', { class: 'page-title' }, 'Central de Operações'),
          h('p', { class: 'lvinfo' }, 'Atenda chamados em uma rede simulada: investigue com o terminal, registre evidências e hipóteses, corrija, valide e documente. A causa não é revelada: você descobre.')),
        finalRdr ? h('section', { class: 'card', id: 'noc-final', 'aria-labelledby': 'noc-final-h' }, h('h2', { id: 'noc-final-h', class: 'h-sm' }, 'Desafio final RDR-NT'),
          h('p', null, 'Escolha um incidente. O atendimento será em modo avaliação (sem dicas nem guia) e ficará registrado como desafio final. Aprovação na mesma tentativa: nota 80 ou mais, serviço restaurado, causa raiz corrigida, compreensão e validação. O desafio final não dá XP: a recompensa é a elegibilidade ao RDR-NT. Um atendimento comum em andamento no mesmo chamado continua guardado.'),
          h('div', { class: 'row' }, btn('Cancelar o desafio final', function () { ctx.ui.nocFinal = null; ctx.rerender(false); }, 'small'))) : null,
        finalRdr ? null : h('section', { class: 'card noc-modes', 'aria-labelledby': 'noc-modo' }, h('h2', { id: 'noc-modo', class: 'h-sm' }, 'Modo'), modeBtns,
          h('p', { class: 'muted' }, aval
            ? 'Avaliação às cegas: sem área nem protocolo do chamado, sem dicas e sem validação assistida. As hipóteses vêm de um catálogo geral e o diagnóstico é feito escolhendo o equipamento e a tecnologia. Mudanças feitas e desfeitas por tentativa e erro custam pontos, como custariam em produção.'
            : 'Treino: a área do chamado aparece, há dicas, uma lista de hipóteses do próprio chamado e um botão que confere a resolução. Bom para aprender o método.')),
        h('section', { 'aria-labelledby': 'noc-fila' }, h('h2', { id: 'noc-fila' }, 'Fila de chamados'), h('ul', { class: 'noc-queue' }, rows)),
        h('section', { class: 'card', 'aria-labelledby': 'noc-como' }, h('h2', { id: 'noc-como', class: 'h-sm' }, 'Como você é avaliado'),
          h('ul', null,
            h('li', null, 'Cinco critérios (100 pontos): causa raiz 25 (hipóteses e diagnóstico), evidências 20, correção 30, validação 15 (teste fim a fim, protocolo, configuração salva e resultado declarado coerente) e documentação 10 (o comentário técnico completo).'),
            h('li', null, 'A nota vem do estado da rede simulada e do que você registrou, sem inteligência artificial e sem palavras-chave: o mesmo atendimento tem sempre a mesma nota. Nada é revelado antes de encerrar.'),
            h('li', null, 'Comandos de investigação nunca tiram pontos. Mudanças desnecessárias, contornos e tentativa e erro custam (no modo avaliação).'),
            h('li', null, 'O relatório separa "resolveu" de "compreendeu": restaurar o serviço por tentativa e erro não é o mesmo que entender a causa.'),
            h('li', null, 'XP é só um complemento, uma vez por chamado: +5 por atendimento válido (investigação, evidência registrada e comentário) e +50 pela resolução correta, compreendida e validada. Repetir ou recarregar não dá XP de novo.')),
          h('p', { class: 'muted noc-small' }, 'Atendimentos em andamento ficam salvos só neste navegador e podem ser retomados. Apagar o progresso (em Meu progresso) apaga também esses atendimentos.')),
        h('div', { class: 'row' }, feedbackBtn()),
        limitsBox());
    }
    function limitsBox() {
      return h('details', { class: 'card noc-limits' }, h('summary', null, h('b', null, 'Limites da simulação (leia antes)')),
        h('ul', null, INC.SIM_LIMITES.map(function (x) { return h('li', null, x); })),
        h('p', { class: 'muted' }, 'Plataforma de referência: Cisco IOS 15.x (IOSv / vIOS-L2). Endereços públicos de documentação (RFC 5737) e ASNs privados (RFC 6996). Empresas e chamados são fictícios.'));
    }
    function reset0() { stop(); M.dev = null; M.outs = {}; M.hist = {}; M.hevOpen = {}; M.panel = 'evid'; M.report = null; M.xp = []; M.confirm = null; M.logFilter = { dev: '', q: '' }; M.zoom = { k: 1, x: 0, y: 0 }; M.max = null; M.warn = []; M.saveErr = null; M.closedAt = null; M.historySaved = false; M.historyError = null; M.savedAt = 0; M.lastAct = Date.now(); M.layer = { addr: false, proto: false }; }
    function attach(s) { s.onChange = function () { M.lastAct = Date.now(); schedule(); }; }
    /* NT-03: iniciar ou retomar o final revalida, dentro da trava e sobre o progresso já absorvido das outras abas, os
       pré-requisitos e a geração; a geração conferida é a que o atendimento usa para gravar. */
    function comFinalPermitido(fn) {
      M.withLock(function () { ctx.refreshSavedProgress(); return ctx.finalPermitido() ? { epoch: generation() } : null; }).then(function (ok) {
        if (ok && ok.epoch !== null) { fn(ok.epoch); return; }
        /* sem geração válida (armazenamento indisponível), o final não poderia ser registrado: a causa é dita como é */
        ctx.ui.nocFinal = null; ctx.toast(ok ? SEM_ARMAZENAMENTO : SEM_PRE); ctx.rerender(false);
      }, function () { ctx.toast('Não consegui confirmar os pré-requisitos do desafio final. Tente de novo.'); });
    }
    function open(id, mode, final, epochFinal) {
      if (final === 'rdr-nt' && epochFinal === undefined) { comFinalPermitido(function (ep) { open(id, mode, final, ep); }); return; }
      ctx.ui.nocFinal = null;
      reset0(); var aval = mode === 'avaliacao';
      M.final = aval && final === 'rdr-nt' ? 'rdr-nt' : null;
      M.epoch = M.final ? epochFinal : generation(); M.attemptId = newAttemptId();
      M.sess = SESS.create(id, { mode: mode, blind: aval && isBlind(id) }); attach(M.sess);
      M.savedAt = Date.now();
      persist(); ctx.rerender(false);
    }
    function resume(k, epochFinal) {
      if (/^final:/.test(k) && epochFinal === undefined) { comFinalPermitido(function (ep) { resume(k, ep); }); return; }
      ctx.ui.nocFinal = null;
      var epoch = epochFinal !== undefined ? epochFinal : generation(), rec = loadAll(epoch).items[k], r = SESS.restore(rec);
      if (r.error) { ctx.toast('Não foi possível retomar o atendimento (' + r.error + '). Use Recomeçar para abrir outra tentativa.'); ctx.rerender(false); return; }
      reset0(); M.epoch = epoch; M.attemptId = savedAttemptId(rec); M.final = /^final:/.test(k) && rec.final === 'rdr-nt' && rec.mode === 'avaliacao' ? 'rdr-nt' : null;
      M.sess = r.sess; attach(M.sess); M.warn = r.warn; M.savedAt = rec.upd || 0;
      var ui = rec.ui || {}; if (ui.dev && M.sess.lab.devices[ui.dev]) M.dev = ui.dev; if (/^(evid|hip|logs|mud|dicas|fech)$/.test(ui.panel || '')) M.panel = ui.panel;
      if (M.sess.mode === 'avaliacao' && M.panel === 'dicas') M.panel = 'evid';
      ctx.rerender(false);
    }
    function confirmBtn(key, label, confirmLabel, fn, cls) {
      var b = h('button', { type: 'button', class: 'btn ' + (cls || 'small') }, M.confirm === key ? confirmLabel : label);
      b.addEventListener('click', function () { if (M.confirm !== key) { M.confirm = key; b.textContent = confirmLabel; setTimeout(function () { if (M.confirm === key) { M.confirm = null; b.textContent = label; } }, 4000); return; } M.confirm = null; fn(); });
      return b;
    }

    /* ====================== atendimento ====================== */
    function workspace() {
      var s = M.sess, d = s.def, lab = s.lab, aval = s.mode === 'avaliacao', N = INC.neutral(d);
      if (aval) M.layer.proto = false;
      if (!M.dev) M.dev = (d.sondas && d.sondas[0] && d.sondas[0].from) || d.devices[0].id;
      var root = h('div', { class: 'page noc-wide' });
      root.addEventListener('pointerdown', function () { M.lastAct = Date.now(); }, true);
      root.addEventListener('keydown', function () { M.lastAct = Date.now(); }, true);
      var clock = h('span', { class: 'noc-clock', 'aria-label': 'Relógio simulado' }, clockOf(lab));
      var paused = h('span', { class: 'noc-small muted' });
      var head = h('header', { class: 'noc-head' },
        h('div', null,
          btn('← Fila de chamados', function () { flush(); stop(); M.sess = null; M.max = null; ctx.rerender(false); }, 'small'),
          h('p', { class: 'noc-q-id' }, d.chamado.id + ' · ' + (aval ? 'modo avaliação' + (s.blind ? ' (às cegas)' : ' (não às cegas)') : d.area) + ' · aberto ' + d.chamado.aberto + ' · relógio ', clock, ' ', paused),
          h('h1', { class: 'noc-title' }, d.titulo)),
        h('div', { class: 'noc-head-side' }, h('span', { class: 'tagc warn' }, d.severidade.nivel), h('span', { id: 'noc-save', class: 'noc-save', role: 'status' }), feedbackBtn('Reportar problema')));
      var warnBox = M.warn.length ? h('div', { class: 'card noc-warn', role: 'status' }, h('p', null, h('b', null, 'Atendimento retomado. '),
        M.warn.indexOf('versao') >= 0 ? 'A simulação foi atualizada desde que você começou; o atendimento foi reproduzido na versão atual e alguns resultados podem ser diferentes. Se algo parecer estranho, use "Reiniciar cenário".' : 'A reprodução do que você fez não bateu exatamente com o que foi salvo. Confira as saídas; se algo parecer estranho, use "Reiniciar cenário".')) : null;
      /* chamado */
      var ticket = h('section', { class: 'card noc-ticket', 'aria-labelledby': 'noc-tk' },
        h('h2', { id: 'noc-tk', class: 'h-sm' }, 'Chamado ' + d.chamado.id),
        h('p', null, aval ? N.descricao : d.chamado.descricao),
        h('p', { class: 'muted' }, h('b', null, 'Impacto: '), d.impacto, ' ', h('b', null, 'Severidade: '), d.severidade.nivel + ' — ' + d.severidade.motivo),
        h('details', null, h('summary', null, 'Contexto da empresa'), h('p', null, d.empresa + '. ' + (aval ? N.contexto : d.contexto)), h('p', { class: 'muted' }, 'Solicitante: ' + d.chamado.solicitante + ' · Canal: ' + d.chamado.canal)));
      var guide = h('details', { class: 'card noc-guide' }, h('summary', null, h('b', null, 'Como trabalhar neste atendimento')),
        h('ol', null,
          h('li', null, 'Delimite o problema: quem é afetado, desde quando e o que mudou (chamado e monitoramento).'),
          h('li', null, 'Reproduza o sintoma a partir de quem reclama: o terminal já abre nesse equipamento. Use ping e traceroute.'),
          h('li', null, 'Siga o caminho por camadas: interfaces, VLANs, rotas, vizinhanças e logs. Compare as duas pontas de cada enlace suspeito.'),
          h('li', null, 'Fixe como evidência as saídas que sustentam ou descartam uma hipótese e marque as hipóteses no caderno.'),
          h('li', null, 'Corrija só o que a evidência justifica. Depois confirme você mesmo (protocolo e teste fim a fim) e salve com write memory.'),
          h('li', null, 'Registre causa, ação, validação e prevenção e encerre o atendimento.')),
        h('p', { class: 'muted noc-small' }, 'Terminal do roteador/switch: enable entra no modo privilegiado; configure terminal entra na configuração; end volta. Abreviações valem (sh ip int br). ? lista as opções no ponto atual, Tab completa, ↑ repete. O terminal pode ser ampliado e a topologia tem zoom.'));
      if (P.guia && !Object.keys(S.noc || {}).length) guide.setAttribute('open', '');
      guide.addEventListener('toggle', function () { P.guia = guide.open; savePrefs(); });
      var alertsBox = h('ul', { class: 'noc-alerts', 'aria-live': 'polite' });
      var alerts = h('section', { class: 'card', 'aria-labelledby': 'noc-al' }, h('h2', { id: 'noc-al', class: 'h-sm' }, 'Monitoramento'), alertsBox);
      /* topologia */
      var topoBox = h('div', { class: 'noc-topo' });
      var layers = h('div', { class: 'row noc-layers', role: 'group', 'aria-label': 'Camadas da topologia' }, layerBtn('addr', 'Endereços e VLANs'), aval ? null : layerBtn('proto', 'Vizinhanças OSPF/BGP'));
      var topoMaxBtn = h('button', { type: 'button', class: 'chip', 'aria-pressed': 'false', onClick: function () { setMax(M.max === 'topo' ? null : 'topo', true); } }, 'Expandir');
      var zoomBar = h('div', { class: 'row noc-zoom', role: 'group', 'aria-label': 'Zoom da topologia' },
        h('button', { type: 'button', class: 'chip', 'aria-label': 'Diminuir zoom da topologia', onClick: function () { zoomBy(1 / 1.4); } }, '−'),
        h('button', { type: 'button', class: 'chip', 'aria-label': 'Aumentar zoom da topologia', onClick: function () { zoomBy(1.4); } }, '+'),
        h('button', { type: 'button', class: 'chip', 'aria-label': 'Ajustar a topologia à área', onClick: function () { M.zoom = { k: 1, x: 0, y: 0 }; applyZoom(); } }, 'Ajustar'), topoMaxBtn);
      var topo = h('section', { class: 'card noc-topo-card', 'aria-labelledby': 'noc-tp' },
        h('div', { class: 'row noc-cardhead' }, h('h2', { id: 'noc-tp', class: 'h-sm' }, 'Topologia'), layers, zoomBar), topoBox,
        h('p', { class: 'muted noc-small' }, 'Clique (ou Enter) em um equipamento para abrir o terminal dele. Linha contínua: enlace ativo; tracejada: inativo. Os ícones mostram só o tipo do equipamento. Com zoom, arraste para mover; Ctrl + roda do mouse também dá zoom.'));
      /* terminal */
      var term = terminal();
      /* caderno */
      var nb = notebook();
      root.append(head);
      if (warnBox) root.append(warnBox);
      /* bancada: topologia e terminal lado a lado no computador; no celular, um de cada vez, sem perder o estado */
      if (M.pane !== 'topo') M.pane = 'term';
      var paneBtns = {};
      var paneBar = h('div', { class: 'seg noc-panes', role: 'group', 'aria-label': 'Mostrar na tela' }, [['topo', 'Topologia'], ['term', 'Terminal']].map(function (o) {
        return (paneBtns[o[0]] = h('button', { type: 'button', class: 'seg-btn' + (M.pane === o[0] ? ' on' : ''), 'aria-pressed': M.pane === o[0] ? 'true' : 'false', 'aria-controls': o[0] === 'topo' ? 'noc-pane-topo' : 'noc-pane-term', onClick: function () { setPane(o[0], true); } }, o[1]));
      }));
      topo.id = 'noc-pane-topo'; term.el.id = 'noc-pane-term';
      var bench = h('div', { class: 'noc-bench', 'data-pane': M.pane }, paneBar, topo, term.el);
      function setPane(k, focus) {
        M.pane = k; bench.setAttribute('data-pane', k);
        Object.keys(paneBtns).forEach(function (x) { paneBtns[x].classList.toggle('on', x === k); paneBtns[x].setAttribute('aria-pressed', x === k ? 'true' : 'false'); });
        if (focus && k === 'term') term.focus();
      }
      function narrow() { return W.matchMedia ? W.matchMedia('(max-width: 899px)').matches : false; }
      root.append(h('div', { class: 'noc-top' }, ticket, h('div', { class: 'noc-col' }, alerts, guide)), bench, nb.el);
      function layerBtn(k, label) { return h('button', { type: 'button', class: 'chip', 'aria-pressed': M.layer[k] ? 'true' : 'false', onClick: function () { M.layer[k] = !M.layer[k]; this.setAttribute('aria-pressed', M.layer[k] ? 'true' : 'false'); drawTopo(); } }, label); }
      function refreshLive() { clock.textContent = clockOf(s.lab); drawAlerts(); drawTopo(); term.drainAll(); nb.live(); }
      var sigA = '', sigT = '';
      function drawAlerts() {
        var list = s.alerts(), sg = JSON.stringify(list); if (sg === sigA) return; sigA = sg; alertsBox.replaceChildren.apply(alertsBox, list.map(function (a) { return h('li', { class: 'noc-al ' + sevClass(a.sev) }, h('span', { class: 'tagc ' + sevClass(a.sev) }, sevText(a.sev)), ' ', a.text); }));
      }
      function drawTopo() {
        var sg = JSON.stringify([s.lab.links.map(function (l) { return [l.up, s.lab.D.ifs[l.a.dev][l.a.name].line, s.lab.D.ifs[l.b.dev][l.b.name].line]; }), M.layer, M.dev, M.layer.proto ? s.overlay() : 0, M.layer.addr ? Object.keys(s.lab.devices).map(function (k) { return JSON.stringify(s.lab.devices[k].cfg.ifaces); }) : 0]);
        if (sg === sigT) return; sigT = sg; var hadFocus = document.activeElement && topoBox.contains(document.activeElement) ? document.activeElement.getAttribute('data-dev') : null;
        topoBox.replaceChildren(topology(s, M, aval ? N.role : null, function (id) { if (M.dragged) { M.dragged = false; return; } term.select(id); sigT = ''; drawTopo(); if (narrow()) setPane('term', true); }));
        if (hadFocus) { var n = topoBox.querySelector('[data-dev="' + hadFocus + '"]'); if (n) n.focus(); }
      }
      /* zoom e arraste da topologia */
      function clampZoom() { var z = M.zoom, w = TW / z.k, hh = TH / z.k; z.x = Math.max(0, Math.min(TW - w, z.x)); z.y = Math.max(0, Math.min(TH - hh, z.y)); }
      function applyZoom() { clampZoom(); var g = topoBox.querySelector('svg'); if (!g) return; var z = M.zoom; g.setAttribute('viewBox', z.x + ' ' + z.y + ' ' + TW / z.k + ' ' + TH / z.k); topoBox.classList.toggle('zoomed', z.k > 1); }
      function zoomBy(f, px, py) {
        var z = M.zoom, k1 = Math.max(1, Math.min(4, z.k * f)), w0 = TW / z.k, h0 = TH / z.k; if (px === undefined) { px = z.x + w0 / 2; py = z.y + h0 / 2; }
        var r = (TW / k1) / w0; z.x = px - (px - z.x) * r; z.y = py - (py - z.y) * r; z.k = k1; applyZoom();
      }
      var drag = null;
      topoBox.addEventListener('pointerdown', function (ev) { if (M.zoom.k <= 1 || ev.button > 0) return; var g = topoBox.querySelector('svg'); drag = { x: ev.clientX, y: ev.clientY, zx: M.zoom.x, zy: M.zoom.y, sc: (TW / M.zoom.k) / g.clientWidth, moved: false, id: ev.pointerId }; });
      topoBox.addEventListener('pointermove', function (ev) {
        if (!drag) return; var dx = ev.clientX - drag.x, dy = ev.clientY - drag.y; if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 5) return;
        if (!drag.moved) { drag.moved = true; try { topoBox.setPointerCapture(drag.id); } catch (e) { /* nada */ } }
        M.zoom.x = drag.zx - dx * drag.sc; M.zoom.y = drag.zy - dy * drag.sc; applyZoom();
      });
      function endDrag() { if (drag && drag.moved) { M.dragged = true; setTimeout(function () { M.dragged = false; }, 50); } drag = null; }
      topoBox.addEventListener('pointerup', endDrag); topoBox.addEventListener('pointercancel', endDrag);
      topoBox.addEventListener('wheel', function (ev) {
        if (!(ev.ctrlKey || ev.metaKey || M.max === 'topo')) return; ev.preventDefault();
        var g = topoBox.querySelector('svg'), b = g.getBoundingClientRect(), z = M.zoom, px = z.x + (ev.clientX - b.left) / b.width * (TW / z.k), py = z.y + (ev.clientY - b.top) / b.height * (TH / z.k);
        zoomBy(ev.deltaY < 0 ? 1.2 : 1 / 1.2, px, py);
      }, { passive: false });
      /* ampliar terminal ou topologia (Esc restaura) */
      function setMax(which, focus) {
        M.max = which || null;
        term.el.classList.toggle('noc-max', M.max === 'term'); topo.classList.toggle('noc-max', M.max === 'topo');
        term.maxBtn.setAttribute('aria-pressed', M.max === 'term' ? 'true' : 'false'); term.maxBtn.textContent = M.max === 'term' ? 'Restaurar (Esc)' : 'Expandir';
        topoMaxBtn.setAttribute('aria-pressed', M.max === 'topo' ? 'true' : 'false'); topoMaxBtn.textContent = M.max === 'topo' ? 'Restaurar (Esc)' : 'Expandir';
        if (focus) { if (M.max === 'term' || (!M.max && focus === 'term')) term.focus(); else if (M.max === 'topo') topoMaxBtn.focus(); }
      }
      M.setMax = function (w, f) { setMax(w, f); };
      term.setMaxHook(function () { setMax(M.max === 'term' ? null : 'term', true); });
      drawAlerts(); drawTopo(); applyZoom(); setMax(M.max); showSave();
      start(function () {
        if (!document.body.contains(root)) { stop(); flush(); return; }
        if (Date.now() - M.lastAct > IDLE_MS) { paused.textContent = '(relógio pausado por inatividade)'; return; }
        paused.textContent = ''; s.tick(1); refreshLive(); if (++M.ticks % 15 === 0) persist();
      });
      M.refresh = refreshLive;
      return root;
    }

    /* ---------- terminal ---------- */
    function terminal() {
      var s = M.sess, d = s.def, aval = s.mode === 'avaliacao', N = INC.neutral(d), maxHook = null;
      var chips = h('div', { class: 'noc-devs', role: 'group', 'aria-label': 'Equipamento do terminal' });
      var screen = h('div', { class: 'term-screen' });
      if (P.h) screen.style.height = P.h + 'px';
      var promptEl = h('span', { class: 'term-prompt', 'aria-hidden': 'true' });
      var input = h('input', { type: 'text', class: 'term-in', id: 'noc-cmd', maxlength: '300', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-describedby': 'noc-cmd-help' });
      var label = h('label', { for: 'noc-cmd', class: 'sr-only' });
      var tools = h('div', { class: 'row noc-tools' });
      var maxBtn = h('button', { type: 'button', class: 'chip', 'aria-pressed': 'false', onClick: function () { if (maxHook) maxHook(); } }, 'Expandir');
      var view = h('div', { class: 'row noc-tview', role: 'group', 'aria-label': 'Tamanho do terminal' },
        h('button', { type: 'button', class: 'chip', 'aria-label': 'Diminuir a letra do terminal', onClick: function () { font(-1); } }, 'A−'),
        h('button', { type: 'button', class: 'chip', 'aria-label': 'Aumentar a letra do terminal', onClick: function () { font(1); } }, 'A+'), maxBtn);
      var el = h('section', { class: 'card noc-term', 'aria-labelledby': 'noc-tm', style: '--term-font:' + P.font + 'px' },
        h('div', { class: 'row noc-cardhead' }, h('h2', { id: 'noc-tm', class: 'h-sm' }, 'Terminal'), view),
        chips, screen,
        h('form', { class: 'term-line', onSubmit: function (ev) { ev.preventDefault(); exec(input.value); } }, label, promptEl, input),
        h('p', { id: 'noc-cmd-help', class: 'muted noc-small' }, 'Enter executa · ? ajuda no ponto atual · Tab completa · ↑/↓ histórico · Ctrl+Z sai do modo de configuração. Arraste o canto inferior da tela para mudar a altura. Plataforma simulada: ', h('span', { class: 'noc-plat' })),
        tools);
      function font(dlt) { P.font = Math.min(20, Math.max(11, P.font + dlt)); el.style.setProperty('--term-font', P.font + 'px'); savePrefs(); }
      /* altura escolhida pela alça de redimensionamento fica lembrada */
      if (W.ResizeObserver) { var rzT = null, lastH = null; new W.ResizeObserver(function () { if (M.max === 'term') return; var hh = Math.round(screen.getBoundingClientRect().height); if (lastH === null) { lastH = hh; return; } if (Math.abs(hh - lastH) < 4) return; lastH = hh; clearTimeout(rzT); rzT = setTimeout(function () { P.h = hh; savePrefs(); }, 300); }).observe(screen); }
      /* colar várias linhas (um bloco de configuração, por exemplo) executa linha a linha, como num console real;
         a última linha sem quebra fica digitada esperando Enter */
      input.addEventListener('paste', function (ev) {
        var cd = ev.clipboardData || W.clipboardData, t = cd && (cd.getData('text/plain') || cd.getData('text'));
        if (!t || !/[\r\n]/.test(t)) return;
        ev.preventDefault();
        var a = input.selectionStart == null ? input.value.length : input.selectionStart, z = input.selectionEnd == null ? a : input.selectionEnd;
        var lines = (input.value.slice(0, a) + t + input.value.slice(z)).split(/\r\n|\r|\n/), rest = lines.pop();
        if (lines.length > 60) { ctx.toast('Colagem limitada às primeiras 60 linhas.'); lines = lines.slice(0, 60); rest = ''; }
        lines.forEach(function (l) { exec(l); });
        input.value = rest; input.focus();
      });
      input.addEventListener('keydown', function (ev) {
        var c = s.cli(M.dev), hs = M.hist[M.dev] = M.hist[M.dev] || { i: -1 };
        if (ev.key === '?' && s.lab.devices[M.dev].kind !== 'host') { ev.preventDefault(); var v = input.value; exec(v + '?', true); input.value = v; return; }
        if (ev.key === 'Tab') { if (!input.value.trim()) return; ev.preventDefault(); input.value = c.complete(input.value); return; }
        if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') {
          ev.preventDefault(); var H = c.history; if (!H.length) return;
          if (hs.i < 0) hs.i = H.length; hs.i = Math.max(0, Math.min(H.length, hs.i + (ev.key === 'ArrowUp' ? -1 : 1))); input.value = H[hs.i] || ''; return;
        }
        if ((ev.ctrlKey || ev.metaKey) && (ev.key === 'z' || ev.key === 'Z')) { ev.preventDefault(); exec('end'); }
      });
      function block(e) {
        var blk = h('div', { class: 'tblock' + (e.error ? ' err' : '') }, h('pre', { class: 'tcmd' }, e.prompt + e.line + (e.out ? '\n' + e.out : '')));
        if (!e.help && !e.error && (e.out || '').trim() && !e.changed) blk.append(pinBtn(e));
        (e.async || []).forEach(function (l) { blk.append(h('pre', { class: 'tasync' }, l)); });
        return blk;
      }
      function outFor(dev) {
        if (!M.outs[dev]) {
          var lab = s.lab, dv = lab.devices[dev], o = h('div', { class: 'term-out', role: 'log', 'aria-label': 'Saída do terminal de ' + dv.cfg.hostname, tabindex: '0' });
          o.append(h('pre', { class: 'tsys' }, 'Conectado a ' + dv.cfg.hostname + ' (' + (dv.kind === 'host' ? 'terminal Linux simplificado' : 'console simulado, estilo Cisco IOS') + '). Digite ' + (dv.kind === 'host' ? '"help"' : '"?"') + ' para ajuda.'));
          /* atendimento retomado: refaz a tela a partir do registro */
          var past = s.log.filter(function (e) { return e.kind === 'cmd' && e.dev === dev; }).slice(-150);
          if (past.length) { o.append(h('pre', { class: 'tsys' }, '— histórico deste atendimento —')); past.forEach(function (e) { o.append(block(e)); }); }
          s.cli(dev); M.outs[dev] = o;
        }
        return M.outs[dev];
      }
      function select(dev, focus) {
        M.dev = dev; var dv = s.lab.devices[dev], def = d.devices.filter(function (x) { return x.id === dev; })[0];
        chips.replaceChildren.apply(chips, d.devices.map(function (x) { return h('button', { type: 'button', class: 'chip', 'aria-pressed': x.id === dev ? 'true' : 'false', onClick: function () { select(x.id, true); } }, s.lab.devices[x.id].cfg.hostname); }));
        var o = outFor(dev); screen.replaceChildren(o); drainOne(dev);
        promptEl.textContent = s.cli(dev).prompt(); label.textContent = 'Comando em ' + dv.cfg.hostname;
        el.querySelector('.noc-plat').textContent = def.platform + ' — ' + (aval ? N.role(dev) : def.role) + '.';
        o.scrollTop = o.scrollHeight; tools.replaceChildren.apply(tools, toolsButtons()); if (focus) input.focus({ preventScroll: true });
        var tp = document.querySelector('.noc-topo'); if (tp) { tp.querySelectorAll('.tn').forEach(function (g) { g.classList.toggle('sel', g.getAttribute('data-dev') === dev); }); }
        schedule();
      }
      function drainOne(dev) { var lines = s.drain(dev); if (!lines.length) return; var o = outFor(dev), atEnd = o.scrollHeight - o.scrollTop - o.clientHeight < 40; lines.forEach(function (l) { o.append(h('pre', { class: 'tasync' }, l)); }); trim(o); if (atEnd) o.scrollTop = o.scrollHeight; }
      function trim(o) { while (o.children.length > 400) o.firstChild.remove(); }
      function exec(line, isHelp) {
        var dev = M.dev, wasUser = /[^#]$/.test(s.cli(dev).prompt()), e = s.run(dev, line), o = outFor(dev);
        if (!e) return;
        var blk = block(e);
        /* ajuda para quem está começando (só no treino; não faz parte do IOS) */
        if (!aval && e.error) {
          var t = line.trim(), host = s.lab.devices[dev].kind === 'host';
          if (host && /^(sh|show|en|enable|conf|configure)\b/i.test(t)) blk.append(h('pre', { class: 'thint' }, 'Central: este é um terminal Linux. Para comandos de rede, escolha um roteador ou switch na barra acima ou na topologia.'));
          else if (!host && wasUser && PRIV.test(t)) blk.append(h('pre', { class: 'thint' }, 'Central: este comando exige o modo privilegiado. Digite enable e tente de novo.'));
        }
        o.append(blk); trim(o); o.scrollTop = o.scrollHeight;
        if (!isHelp) input.value = '';
        M.hist[dev] = { i: -1 };
        promptEl.textContent = s.cli(dev).prompt();
        if (e.changed) { tools.replaceChildren.apply(tools, toolsButtons()); }
        if (M.refresh) M.refresh();
      }
      function pinBtn(e) {
        var pinned = s.pins.some(function (p) { return p.src === 'cmd' && p.n === e.n; });
        var b = h('button', { type: 'button', class: 'pin', 'aria-label': (pinned ? 'Fixada: ' : 'Fixar evidência: ') + e.line + ' em ' + s.devLabel(e.dev), disabled: pinned ? true : null }, pinned ? 'Fixada ✓' : 'Fixar evidência');
        b.addEventListener('click', function () { if (s.pin(e.n)) { b.textContent = 'Fixada ✓'; b.disabled = true; b.setAttribute('aria-label', 'Fixada: ' + e.line + ' em ' + s.devLabel(e.dev)); ctx.toast('Evidência registrada no caderno.'); if (M.refresh) M.refresh(); } });
        return b;
      }
      function toolsButtons() {
        var canUndo = s.undoStack.length > 0;
        return [
          btn('Aguardar 10 s', function () { s.wait(10); M.refresh(); input.focus(); }, 'small'),
          h('button', { type: 'button', class: 'btn small', disabled: canUndo ? null : true, onClick: function () { var u = s.undo(); if (u) { ctx.toast('Desfeito: ' + u.line + ' (' + s.devLabel(u.dev) + ')'); tools.replaceChildren.apply(tools, toolsButtons()); M.refresh(); } } }, 'Desfazer última alteração'),
          confirmBtn('revert', 'Reverter todas as alterações', 'Confirmar: reverter tudo', function () { s.revertAll(); ctx.toast('Configurações voltaram ao início do chamado. Suas anotações foram mantidas.'); tools.replaceChildren.apply(tools, toolsButtons()); M.refresh(); }),
          confirmBtn('reset', 'Reiniciar cenário', 'Confirmar: reiniciar do zero', function () { M.sess.reset(); M.attemptId = newAttemptId(); M.outs = {}; M.hist = {}; M.dev = null; M.warn = []; persist(); ctx.toast('Cenário reiniciado.'); ctx.rerender(false); })
        ];
      }
      select(M.dev, false);
      return { el: el, maxBtn: maxBtn, setMaxHook: function (f) { maxHook = f; }, focus: function () { input.focus({ preventScroll: true }); },
        select: function (id) { select(id, true); }, drainAll: function () { drainOne(M.dev); promptEl.textContent = s.cli(M.dev).prompt(); } };
    }

    /* ---------- caderno: evidências, hipóteses, logs, mudanças, dicas, fechamento ---------- */
    function notebook() {
      var s = M.sess, d = s.def, aval = s.mode === 'avaliacao';
      var TABS_ = [['evid', 'Evidências'], ['hip', 'Hipóteses'], ['logs', 'Logs'], ['mud', 'Mudanças']].concat(aval ? [] : [['dicas', 'Dicas']]).concat([['fech', 'Diagnóstico e fechamento']]);
      var tabsEl = h('div', { class: 'seg noc-tabs', role: 'tablist', 'aria-label': 'Caderno do atendimento' }), body = h('div', { class: 'noc-panel', role: 'tabpanel', id: 'noc-panel', tabindex: '0' });
      var el = h('section', { class: 'card noc-nb', 'aria-label': 'Caderno do atendimento' }, tabsEl, body);
      var lastLogs = -1;
      function count(k) { return k === 'evid' ? ' (' + s.pins.length + ')' : k === 'hip' ? ' (' + Object.keys(s.hyps).length + ')' : k === 'mud' ? ' (' + s.netDeltas().length + ')' : k === 'dicas' ? ' (' + s.hintsUsed + '/' + d.dicas.length + ')' : ''; }
      var sigTabs = '';
      function drawTabs(force) {
        var sg = M.panel + TABS_.map(function (t) { return count(t[0]); }).join(); if (!force && sg === sigTabs) return; sigTabs = sg;
        tabsEl.replaceChildren.apply(tabsEl, TABS_.map(function (t) {
          return h('button', { type: 'button', role: 'tab', id: 'noc-tab-' + t[0], 'aria-selected': M.panel === t[0] ? 'true' : 'false', 'aria-controls': 'noc-panel', tabindex: M.panel === t[0] ? '0' : '-1', class: 'seg-btn' + (M.panel === t[0] ? ' on' : ''),
            onClick: function () { M.panel = t[0]; draw(); schedule(); }, onKeydown: function (ev) { var i = TABS_.findIndex(function (x) { return x[0] === M.panel; }); if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') { ev.preventDefault(); M.panel = TABS_[(i + (ev.key === 'ArrowRight' ? 1 : TABS_.length - 1)) % TABS_.length][0]; draw(); var b = document.getElementById('noc-tab-' + M.panel); if (b) b.focus(); } } }, t[1] + count(t[0]));
        }));
        body.setAttribute('aria-labelledby', 'noc-tab-' + M.panel);
      }
      /* o corpo do caderno só é refeito pelo relógio quando algo que ele mostra mudou; refazer à toa fechava o que a pessoa tinha aberto */
      var sigBody = '';
      function bodySig() { return M.panel + '|' + s.pins.length + '|' + s.netDeltas().length + '|' + s.changes.length; }
      function draw(focusId) { drawTabs(true); body.replaceChildren(panel()); sigBody = bodySig(); lastLogs = s.lab.logs.length; if (focusId) { var f = document.getElementById(focusId); if (f) f.focus(); } }
      function panel() {
        if (M.panel === 'evid') return evidPanel();
        if (M.panel === 'hip') return hipPanel();
        if (M.panel === 'logs') return logsPanel();
        if (M.panel === 'mud') return mudPanel();
        if (M.panel === 'dicas' && !aval) return dicasPanel();
        return fechPanel();
      }
      function evidPanel() {
        if (!s.pins.length) return h('p', { class: 'muted' }, 'Nenhuma evidência ainda. No terminal, use "Fixar evidência" nas saídas que sustentam ou descartam uma hipótese; na aba Logs, fixe linhas do syslog.');
        return h('ol', { class: 'noc-pins' }, s.pins.map(function (p) {
          var note = h('textarea', { class: 'field noc-note', rows: '2', maxlength: '500', 'aria-label': 'Anotação sobre a evidência ' + p.line, placeholder: 'O que esta evidência mostra? (opcional)' }); note.value = p.note || '';
          note.addEventListener('change', function () { s.notePin(p.id, note.value); });
          var lines = p.text.split('\n'), short = lines.length > 14 ? lines.slice(0, 14).join('\n') + '\n…' : p.text;
          return h('li', { class: 'noc-pin' },
            h('div', { class: 'row', style: 'justify-content:space-between' }, h('b', null, s.devLabel(p.dev) + ' — ' + p.line), btn('Remover', function () { s.unpin(p.id); draw(); }, 'small')),
            h('pre', { class: 'code noc-pre', tabindex: '0', 'aria-label': 'Saída fixada: ' + p.line }, short), note);
        }));
      }
      function hipPanel() {
        var states = [['', '—'], ['analise', 'Em análise'], ['descartada', 'Descartada'], ['confirmada', 'Confirmada']];
        return h('div', { class: 'stack' },
          h('p', { class: 'muted' }, aval
            ? 'Catálogo geral de hipóteses (o mesmo em todos os chamados). Marque o que investigou, descartou e confirmou e associe evidências. Descartar sem evidência não pontua; confirmar uma hipótese errada tira pontos.'
            : 'Marque o que você está investigando, o que descartou e o que confirmou. Associe evidências: uma hipótese confirmada ou descartada sem evidência vale menos.'),
          h('ul', { class: 'noc-hyps' }, s.hypOptions().map(function (hp) {
            var cur = s.hyps[hp.id], sel = h('select', { class: 'field noc-sel', id: 'hs-' + hp.id, 'aria-label': 'Situação da hipótese: ' + hp.txt });
            states.forEach(function (o) { var op = h('option', { value: o[0] }, o[1]); if ((cur ? cur.state : '') === o[0]) op.selected = true; sel.append(op); });
            sel.addEventListener('change', function () { s.setHyp(hp.id, sel.value || null); draw('hs-' + hp.id); });
            var evBox = cur ? h('details', { class: 'noc-hev', open: M.hevOpen[hp.id] ? true : null, onToggle: function () { M.hevOpen[hp.id] = evBox.open; } }, h('summary', null, 'Evidências associadas (' + cur.ev.length + ')'),
              s.pins.length ? h('div', { class: 'stack' }, s.pins.map(function (p) {
                var cb = h('input', { type: 'checkbox', id: 'hv-' + hp.id + '-' + p.id, checked: cur.ev.indexOf(p.id) >= 0 ? true : null });
                cb.addEventListener('change', function () { var ev = s.hyps[hp.id].ev.filter(function (x) { return x !== p.id; }); if (cb.checked) ev.push(p.id); s.setHyp(hp.id, s.hyps[hp.id].state, ev); drawTabs(); cbSummary(); });
                return h('label', { class: 'check', for: 'hv-' + hp.id + '-' + p.id }, cb, h('span', null, s.devLabel(p.dev) + ' — ' + p.line));
              })) : h('p', { class: 'muted' }, 'Fixe evidências no terminal ou nos logs para associá-las.')) : null;
            function cbSummary() { if (evBox) evBox.querySelector('summary').textContent = 'Evidências associadas (' + s.hyps[hp.id].ev.length + ')'; }
            return h('li', { class: 'noc-hyp' + (cur ? ' st-' + cur.state : '') }, h('p', null, hp.txt), h('div', { class: 'row' }, sel), evBox);
          })));
      }
      function logsPanel() {
        var lab = s.lab, devSel = h('select', { class: 'field noc-sel', 'aria-label': 'Filtrar por equipamento' }), q = h('input', { class: 'field', type: 'search', maxlength: '120', placeholder: 'Filtrar texto (ex.: OSPF, %LINK)', 'aria-label': 'Filtrar texto dos logs' });
        devSel.append(h('option', { value: '' }, 'Todos os equipamentos')); lab.order.forEach(function (id) { if (lab.devices[id].kind === 'host') return; var op = h('option', { value: id }, lab.devices[id].cfg.hostname); if (M.logFilter.dev === id) op.selected = true; devSel.append(op); });
        q.value = M.logFilter.q;
        var list = h('ol', { class: 'noc-logs', 'aria-label': 'Linhas do syslog central' });
        function fill() {
          var re = null, qq = M.logFilter.q; try { re = qq ? new RegExp(qq, 'i') : null; } catch (e) { re = null; }
          var L = lab.logs.filter(function (l) { return l.tag !== 'debug' && l.t <= lab.clock && (!M.logFilter.dev || l.dev === M.logFilter.dev) && (!qq || (re ? re.test(l.text) : l.text.toLowerCase().indexOf(qq.toLowerCase()) >= 0)); }).sort(function (a, b) { return a.t - b.t || a.n - b.n; }).slice(-150);
          if (!L.length) { list.replaceChildren(h('li', { class: 'muted' }, 'Nenhuma linha com esse filtro.')); return; }
          list.replaceChildren.apply(list, L.map(function (l) {
            var pinned = s.pins.some(function (p) { return p.src === 'log' && p.n === l.n; });
            var b = h('button', { type: 'button', class: 'pin', disabled: pinned ? true : null, 'aria-label': (pinned ? 'Fixada: ' : 'Fixar: ') + 'linha de log de ' + lab.devices[l.dev].cfg.hostname + ': ' + l.text }, pinned ? 'Fixada ✓' : 'Fixar');
            b.addEventListener('click', function () { if (s.pinLog(l.n)) { b.textContent = 'Fixada ✓'; b.disabled = true; b.setAttribute('aria-label', 'Fixada: linha de log de ' + lab.devices[l.dev].cfg.hostname + ': ' + l.text); drawTabs(); } });
            return h('li', null, h('code', null, Sim.stamp(lab, l.t).replace(/\.\d+$/, '') + ' ' + lab.devices[l.dev].cfg.hostname + ' ' + l.text), b);
          }));
          var sc = function () { list.scrollTop = list.scrollHeight; }; sc(); setTimeout(sc, 0); /* a lista pode ainda não estar no documento */
        }
        M.logFill = fill; devSel.addEventListener('change', function () { M.logFilter.dev = devSel.value; fill(); });
        q.addEventListener('input', function () { M.logFilter.q = q.value; fill(); });
        fill();
        return h('div', { class: 'stack' }, h('p', { class: 'muted' }, 'Syslog central (como um coletor de logs): mostra o que os equipamentos registraram, inclusive antes de você chegar. As mesmas linhas aparecem em "show logging" de cada equipamento.'),
          h('div', { class: 'row' }, devSel, q), list);
      }
      function mudPanel() {
        var net = s.netDeltas(), hist = s.changes.slice().reverse();
        return h('div', { class: 'stack' },
          h('p', { class: 'muted' }, 'O que está diferente da configuração do início do chamado (é isto que conta na avaliação). Desfazer, reverter e reiniciar ficam abaixo do terminal.' + (aval ? ' No modo avaliação, mudanças desfeitas também contam: em produção, cada tentativa tem risco.' : '')),
          net.length ? h('ul', null, net.map(function (x) { return h('li', null, h('code', { class: 'inline' }, SESS.describeDelta(x, s.devLabel(x.dev)))); })) : h('p', null, 'Nenhuma alteração em relação ao início.'),
          hist.length ? h('details', null, h('summary', null, 'Histórico de comandos de mudança (' + hist.length + ')'), h('ol', null, hist.map(function (c) { return h('li', null, c.kind === 'change' ? s.devLabel(c.dev) + ': ' + c.line : c.kind === 'undo' ? 'Desfeito: ' + c.line : 'Reverteu todas as alterações'); }))) : null,
          s.validations.length ? h('p', { class: 'muted' }, 'Validações feitas: ' + s.validations.length + '.') : null);
      }
      function dicasPanel() {
        var shown = d.dicas.slice(0, s.hintsUsed);
        return h('div', { class: 'stack' },
          h('p', { class: 'muted' }, 'Cada dica custa um pouco da nota de causa raiz (até 5 pontos no total). Elas orientam o raciocínio; nenhuma entrega a resposta.'),
          shown.length ? h('ol', null, shown.map(function (x) { return h('li', null, x); })) : null,
          s.hintsUsed < d.dicas.length ? btn(s.hintsUsed ? 'Pedir outra dica' : 'Pedir uma dica', function () { s.hint(); draw(); }, 'small') : h('p', null, 'Você já viu todas as dicas.'));
      }
      function fechPanel() {
        var valBox = h('div', { class: 'noc-val', 'aria-live': 'polite' }), diag;
        if (aval) {
          var de = s.diagEval, devSel = h('select', { class: 'field noc-sel', id: 'dgv-dev' }), catSel = h('select', { class: 'field noc-sel', id: 'dgv-cat' }), txt = h('textarea', { class: 'field noc-doc', id: 'dgv-txt', rows: '3', maxlength: '1000' });
          devSel.append(h('option', { value: '' }, 'Escolha…')); s.lab.order.forEach(function (id) { var op = h('option', { value: id }, s.lab.devices[id].cfg.hostname); if (de.dev === id) op.selected = true; devSel.append(op); });
          catSel.append(h('option', { value: '' }, 'Escolha…')); INC.CATEGORIAS.forEach(function (c) { var op = h('option', { value: c[0] }, c[1]); if (de.cat === c[0]) op.selected = true; catSel.append(op); });
          txt.value = de.txt || '';
          devSel.addEventListener('change', function () { s.setDiagEval({ dev: devSel.value }); }); catSel.addEventListener('change', function () { s.setDiagEval({ cat: catSel.value }); }); txt.addEventListener('input', function () { s.setDiagEval({ txt: txt.value }); });
          diag = h('fieldset', { class: 'noc-diag' }, h('legend', null, 'Diagnóstico: qual é a causa raiz?'),
            h('div', null, h('label', { class: 'lbl', for: 'dgv-dev' }, 'Em qual equipamento está a causa?'), devSel),
            h('div', null, h('label', { class: 'lbl', for: 'dgv-cat' }, 'Tecnologia ou camada'), catSel),
            h('div', null, h('label', { class: 'lbl', for: 'dgv-txt' }, 'O que estava errado e por que causava o sintoma (registro: a nota vem das duas escolhas acima)'), txt));
        } else {
          diag = h('fieldset', { class: 'noc-diag' }, h('legend', null, 'Diagnóstico: qual é a causa raiz?'), d.diagnosticos.map(function (x) {
            var r = h('input', { type: 'radio', name: 'noc-diag', id: 'dg-' + x.id, value: x.id, checked: s.diag === x.id ? true : null });
            r.addEventListener('change', function () { s.setDiag(x.id); });
            return h('label', { class: 'check', for: 'dg-' + x.id }, r, h('span', null, x.txt));
          }));
        }
        /* 0.6: um comentário técnico único, com quatro rótulos-guia, e o resultado declarado; nada é obrigatório para encerrar */
        var com = h('textarea', { class: 'field noc-doc noc-com', id: 'noc-comentario', rows: '9', maxlength: '4000', 'aria-describedby': 'noc-com-ajuda' });
        com.value = s.commentText() || SESS.MODELO_COMENTARIO;
        com.addEventListener('input', function () { s.setComment(com.value); });
        var stBox = h('fieldset', { class: 'noc-diag noc-status' }, h('legend', null, 'Resultado do atendimento'),
          [['resolvido', 'Resolvido', 'o serviço voltou e a causa foi corrigida'], ['parcial', 'Parcialmente resolvido', 'o serviço voltou por um contorno, ou falta algo'], ['nao-resolvido', 'Não resolvido', 'o serviço continua com problema'], ['inconclusivo', 'Inconclusivo', 'não deu para confirmar']].map(function (o) {
            var r = h('input', { type: 'radio', name: 'noc-status', id: 'st-' + o[0], value: o[0], checked: s.status === o[0] ? true : null });
            r.addEventListener('change', function () { s.setStatus(o[0]); });
            return h('label', { class: 'check', for: 'st-' + o[0] }, r, h('span', null, h('b', null, o[1]), ' — ' + o[2]));
          }));
        var doc = h('div', { class: 'stack' }, h('h3', { class: 'h-sm' }, 'Comentário técnico'),
          h('label', { class: 'lbl', for: 'noc-comentario' }, 'Escreva como num chamado real: problema, causa raiz, ações e resultado'), com,
          h('p', { class: 'muted noc-small', id: 'noc-com-ajuda' }, 'Use os quatro rótulos (Problema, Causa raiz, Ações, Resultado). A avaliação mede se cada parte está presente e completa; quem diz se a causa está certa são o diagnóstico, as evidências e o estado da rede, não palavras do texto.'),
          stBox);
        function validar() {
          var v = s.validate(); if (M.refresh) M.refresh();
          valBox.replaceChildren(h('p', null, h('b', null, v.resolvido ? 'Serviço restaurado e nada que funcionava foi quebrado.' : v.servicoOk ? 'O serviço voltou, mas algo que funcionava foi afetado.' : 'O serviço ainda não foi restaurado.')),
            h('ul', null, v.servico.concat(v.protecao).map(function (c) { return h('li', { class: c.ok ? 'ok' : 'bad' }, (c.ok ? '✓ ' : '✗ ') + c.label); })),
            h('p', { class: 'muted' }, 'A validação considera a rede depois de convergir. Ela não diz se a causa raiz foi corrigida: isso aparece no relatório final.'));
        }
        var closeB = confirmBtn('close', 'Encerrar atendimento e ver avaliação', 'Confirmar: encerrar (a resolução será revelada)', function () { closeIncident(); }, 'primary');
        return h('div', { class: 'stack' }, diag, doc,
          h('div', { class: 'row' }, aval ? null : btn('Validar resolução', validar, 'small'), closeB),
          valBox,
          h('p', { class: 'muted noc-small' }, aval
            ? 'Modo avaliação: não há validação assistida. Antes de encerrar, confirme você mesmo o serviço a partir de quem tinha o problema, confira o protocolo envolvido e salve a configuração (write memory).'
            : 'Antes de encerrar: confirme o serviço a partir de quem tinha o problema, confira o protocolo envolvido e salve a configuração (write memory).'));
      }
      draw();
      return { el: el, live: function () { drawTabs(); var sb = bodySig();
        if (sb !== sigBody) { var keep = document.activeElement && body.contains(document.activeElement) && /TEXTAREA|INPUT|SELECT/.test(document.activeElement.tagName); sigBody = sb; if (!keep && (M.panel === 'evid' || M.panel === 'mud' || M.panel === 'hip')) { body.replaceChildren(panel()); return; } } if (M.panel === 'logs' && s.lab.logs.length !== lastLogs && M.logFill) { var ul = body.querySelector('.noc-logs'); if (ul && document.activeElement && ul.contains(document.activeElement)) return; lastLogs = s.lab.logs.length; M.logFill(); } } };
    }

    function closeIncident() {
      var s = M.sess;
      if (!s || M.closing || M.historySaved) return;
      var id = s.def.id, r = s.close(), epoch = M.epoch, attemptId = M.attemptId;
      stop(); clearTimeout(M.saveTimer);
      if (!M.closedAt) M.closedAt = Date.now();
      var closedAt = M.closedAt;
      M.closing = true; M.report = r; M.max = null;
      ctx.withProgressLock(function () {
        if (M.sess !== s) return;
        M.historyError = null;
        ctx.refreshSavedProgress();
        if (epoch === null || generation() !== epoch) { M.historyError = 'geracao'; return; }
        if (M.final && !ctx.finalPermitido()) { M.historyError = 'pre'; return; } /* NT-03 */
        var noc = S.noc = S.noc || {}, old = noc[id], oldGm = Sim.clone(S.gm);
        var existing = old && old.attempts && old.attempts[attemptId];
        if (existing) {
          M.historySaved = true;
          M.historyError = 'duplicado';
          return;
        }
        noc[id] = W.Store.recordNocAttempt(old, attemptId, { score: r.total, rubric: r.rubrica, mode: r.modo,
          blind: r.asCegas, restored: r.resolvido, rootCorrected: r.raizCorrigida, understood: r.compreendeu,
          validated: SESS.validated(r), closedAt: closedAt, outcome: r.status.real, final: M.final || undefined,
          rc: M.final && W.RDR ? W.RDR.REVISAO_CENARIO : undefined }); /* rc.6: revisão do cenário da tentativa final */
        /* NT-02 (DC-01): o desafio final RDR-NT não dá XP algum, por nenhum caminho; o crédito da Central fica intacto */
        var xp = M.final ? [] : SESS.xpFor(r, S.gm.once || {}).filter(function (x) { return ctx.award(x[0], x[1], true, true) !== null; });
        var saved = ctx.save();
        if (!saved || !saved.persisted || generation() !== epoch) {
          if (generation() === epoch && S.noc === noc) {
            if (old) noc[id] = old; else delete noc[id];
            S.gm = oldGm;
          }
          M.historyError = 'falha';
          return;
        }
        M.historySaved = true; M.xp = xp;
        forget(s.mode, id, epoch, attemptId, M.final);
      }).catch(function () {
        if (M.sess === s) M.historyError = 'falha';
      }).finally(function () {
        M.closing = false;
        if (M.sess === s) ctx.rerender(false);
      });
    }

    /* resultado declarado x estado real, e partes do comentário */
    function resultadoBox(r) {
      var ST = SESS.STATUS, q = (r.comentario && r.comentario.qualidade) || {}, nomes = { problema: 'Problema', causa: 'Causa raiz', acoes: 'Ações', resultado: 'Resultado' };
      return h('section', { class: 'card', 'aria-labelledby': 'rp-st' }, h('h2', { id: 'rp-st', class: 'h-sm' }, 'Resultado e comentário'),
        h('p', null, h('b', null, 'Você declarou: '), r.status.declarado ? ST[r.status.declarado] : 'nada', ' · ', h('b', null, 'Estado real: '), ST[r.status.real],
          r.status.coerente === false ? h('span', { class: 'tagc warn' }, 'Diferente do declarado') : r.status.coerente ? h('span', { class: 'tagc good' }, 'Coerente') : null),
        h('ul', { class: 'noc-evlist' }, SESS.SECOES.map(function (x) { var v = q[x[0]]; return h('li', null, h('span', { class: 'tagc ' + (v === 'ok' ? 'good' : 'warn') }, v === 'ok' ? 'Completa' : v === 'repetido' ? 'Repetida' : 'Faltando ou curta'), ' ', nomes[x[0]]); })),
        h('p', { class: 'muted noc-small' }, 'Rubrica ' + r.rubrica + ': causa raiz 25, evidências 20, correção 30, validação 15, documentação 10. A nota sai do estado da rede simulada e do que você registrou; é a mesma para o mesmo atendimento.'));
    }

    /* ====================== relatório ====================== */
    function reportView() {
      var s = M.sess, d = s.def, r = M.report;
      var CL = { fix: ['Correção', 'good'], fixalt: ['Correção alternativa', 'good'], workaround: ['Contorno', 'warn'], hygiene: ['Higiene (não relacionada)', ''], unnecessary: ['Desnecessária', 'warn'], harmful: ['Prejudicial', 'bad'], effective: ['Efetiva, não prevista', ''] };
      var modo = r.modo === 'avaliacao' ? 'Modo avaliação' + (r.asCegas ? ' (às cegas)' : ' (não às cegas: você já tinha atendido este chamado)') : 'Modo treino';
      return h('div', { class: 'page' },
        h('div', null, btn('← Fila de chamados', function () { M.sess = null; M.report = null; ctx.rerender(false); }, 'small'),
          h('p', { class: 'noc-q-id' }, d.chamado.id + ' · ' + d.area + ' · ' + modo), h('h1', { class: 'page-title' }, 'Avaliação do atendimento'), h('p', { class: 'lvinfo' }, d.titulo),
          M.final ? h('p', { class: 'tagc', id: 'noc-final-res' }, M.historySaved ? 'Registrado como desafio final do RDR-NT. ' : 'Desafio final do RDR-NT: aguardando o registro. ', h('a', { href: '#conquistas/rdr-nt' }, 'Ver o resultado no reconhecimento')) : null),
        h('section', { class: 'card noc-score', 'aria-label': 'Resultado' },
          h('div', { class: 'noc-total' }, h('strong', null, String(r.total)), h('span', null, 'de 100')),
          h('div', null, h('p', { class: 'h-sm' }, r.quadrante),
            h('p', { class: 'muted' }, (r.resolvido ? 'Serviço restaurado' : 'Serviço não restaurado') + ' · ' + (r.raizCorrigida ? 'causa raiz corrigida' : 'causa raiz ainda presente') + ' · ' + r.numeros.comandos + ' comandos (' + r.numeros.investigacao + ' de investigação) · ' + r.numeros.mudancas + ' mudanças · ' + (r.modo === 'avaliacao' ? '' : r.numeros.dicas + ' dicas · ') + Math.round(r.numeros.tempo / 60) + ' min simulados'),
            h('p', { class: 'muted noc-small' }, M.final ? 'O desafio final não dá XP: a recompensa é a elegibilidade ao RDR-NT, pelos critérios vigentes.' : M.xp.length ? 'XP ganho: ' + M.xp.map(function (x) { return '+' + x[0] + ' (' + x[2] + ')'; }).join(', ') + '.' : 'Nenhum XP novo neste atendimento. Por chamado: +5 por atendimento válido (investigação, evidência registrada e comentário) e +50 pela resolução correta, compreendida e validada, uma vez só; você recebe apenas o que ainda não tinha ganhado.'))),
        M.historyError ? h('div', { class: 'card', role: 'status' },
          h('p', null, M.historyError === 'geracao' ? 'Esta avaliação ficou apenas nesta tela. O progresso disponível mudou desde que o atendimento foi aberto.'
            : M.historyError === 'duplicado' ? 'Outra aba já registrou esta tentativa. O histórico mantém aquele resultado.'
            : M.historyError === 'pre' ? 'Os pré-requisitos do RDR-NT não estão cumpridos no progresso atual (ele pode ter sido apagado ou substituído em outra aba). Esta tentativa não foi registrada como desafio final.'
            : 'A avaliação e o XP ainda não foram salvos neste navegador.'),
          M.historyError === 'falha' ? btn('Tentar salvar avaliação', closeIncident, 'small') : null) : null,
        resultadoBox(r),
        h('section', { class: 'card', 'aria-labelledby': 'rp-dims' }, h('h2', { id: 'rp-dims', class: 'h-sm' }, 'Por critério'),
          h('table', { class: 'noc-table' }, h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Critério'), h('th', { scope: 'col' }, 'Pontos'), h('th', { scope: 'col' }, 'Observações'))),
            h('tbody', null, r.dims.map(function (x) { return h('tr', null, h('th', { scope: 'row' }, x.label), h('td', null, x.pts + ' / ' + x.max), h('td', null, x.notas.filter(Boolean).join(' '))); })))),
        h('section', { class: 'card', 'aria-labelledby': 'rp-ev' }, h('h2', { id: 'rp-ev', class: 'h-sm' }, 'Evidências do incidente'),
          h('ul', { class: 'noc-evlist' }, r.evidencias.map(function (e) { return h('li', null, h('span', { class: 'tagc ' + (e.fixada ? 'good' : e.observada ? 'warn' : '') }, e.fixada ? 'Registrada' : e.observada ? 'Vista, não registrada' : 'Não encontrada'), ' ', e.label, e.chave ? h('span', { class: 'muted' }, ' (chave)') : null); }))),
        h('section', { class: 'card', 'aria-labelledby': 'rp-hy' }, h('h2', { id: 'rp-hy', class: 'h-sm' }, 'Hipóteses e diagnóstico'),
          h('ul', null, r.hipoteses.filter(function (x) { return x.state || x.certa; }).map(function (x) { return h('li', null, h('b', null, (x.certa ? 'Correta: ' : x.rel === false ? 'Não se aplica: ' : 'Incorreta: ')), x.txt, ' — ', x.avaliacao || 'não considerada'); })),
          h('p', null, h('b', null, 'Seu diagnóstico: '), r.diagnostico.escolhido || 'nenhum'), h('p', null, h('b', null, 'Causa raiz: '), r.diagnostico.correto)),
        h('section', { class: 'card', 'aria-labelledby': 'rp-mu' }, h('h2', { id: 'rp-mu', class: 'h-sm' }, 'Suas mudanças'),
          r.mudancas.length ? h('ul', { class: 'noc-evlist' }, r.mudancas.map(function (m) { var c = CL[m.cls] || ['?', '']; return h('li', null, h('span', { class: 'tagc ' + c[1] }, c[0]), ' ', h('code', { class: 'inline' }, m.desc), h('br'), h('span', { class: 'muted' }, m.label)); })) : h('p', null, 'Nenhuma alteração ficou na configuração.'),
          r.impactos.length ? h('div', null, h('h3', { class: 'h-sm' }, 'Interrupções causadas durante o atendimento'), h('ul', null, r.impactos.map(function (x) { return h('li', null, h('code', { class: 'inline' }, x.dev + ': ' + x.line), ' → ' + x.falhas.join('; ')); }))) : null),
        h('section', { class: 'card', 'aria-labelledby': 'rp-res' }, h('h2', { id: 'rp-res', class: 'h-sm' }, 'Resolução comentada'),
          h('ol', { class: 'noc-res' }, r.resolucao.map(function (x) { return h('li', null, x); })),
          h('h3', { class: 'h-sm' }, 'Referências'), h('ul', null, d.referencias.concat(['ref-rfc5737']).map(function (k) { var x = INC.REFERENCIAS[k]; return h('li', null, h('a', { href: x.u, target: '_blank', rel: 'noopener noreferrer' }, x.t)); }))),
        h('div', { class: 'row' }, btn('Atender este chamado de novo', function () { open(d.id, s.mode); }, 'primary'), btn('Voltar à fila', function () { M.sess = null; M.report = null; ctx.rerender(false); }), feedbackBtn('Reportar erro nesta avaliação')),
        limitsBox());
    }

    /* ====================== relato de erro / sugestão (sem telemetria) ====================== */
    function feedbackDialog() {
      var TIPOS = [['tecnico', 'Erro técnico na simulação (saída ou comportamento diferente do equipamento real)'], ['conteudo', 'Erro de conteúdo (chamado, resolução, avaliação)'], ['uso', 'Dificuldade de uso'], ['sugestao', 'Sugestão de melhoria']];
      var tipo = M.sess ? 'tecnico' : 'sugestao';
      var desc = h('textarea', { class: 'field noc-doc', id: 'fb-desc', rows: '4', maxlength: '3000' });
      var cbCtx = h('input', { type: 'checkbox', id: 'fb-ctx' }), cbNav = h('input', { type: 'checkbox', id: 'fb-nav' });
      var prev = h('textarea', { class: 'field noc-pre', id: 'fb-prev', rows: '9', readonly: true });
      var link = h('a', { class: 'btn primary small', href: REPO + '/issues/new', target: '_blank', rel: 'noopener noreferrer' }, 'Abrir nova issue no GitHub');
      var radios = h('fieldset', { class: 'noc-diag' }, h('legend', null, 'Tipo'), TIPOS.map(function (t) {
        var r = h('input', { type: 'radio', name: 'fb-tipo', id: 'fb-' + t[0], value: t[0], checked: t[0] === tipo ? true : null }); r.addEventListener('change', function () { tipo = t[0]; upd(); });
        return h('label', { class: 'check', for: 'fb-' + t[0] }, r, h('span', null, t[1]));
      }));
      function text() {
        var tt = TIPOS.filter(function (x) { return x[0] === tipo; })[0][1].replace(/ \(.*\)$/, ''), L = ['**Tipo:** ' + tt, '', '**Descrição**', desc.value.trim() || '(escreva aqui o que aconteceu ou a sugestão)'];
        if (M.sess && cbCtx.checked) {
          var s = M.sess, cmds = s.log.filter(function (e) { return e.kind === 'cmd' && e.dev === M.dev; }).slice(-5);
          L.push('', '**Contexto** (gerado pela Central; revise antes de enviar)', '- Chamado: ' + s.def.chamado.id + ' (' + s.def.id + '), modo ' + s.mode, '- Versão do site: ' + (ctx.VERSAO || '?') + ' · simulação ' + SESS.ENGINE, '- Equipamento selecionado: ' + s.devLabel(M.dev));
          if (cmds.length) L.push('- Últimos comandos neste equipamento:', '```', cmds.map(function (e) { return e.prompt + e.line + (e.out ? '\n' + e.out : ''); }).join('\n'), '```');
        } else L.push('', '- Versão do site: ' + (ctx.VERSAO || '?') + ' · simulação ' + SESS.ENGINE);
        if (cbNav.checked) L.push('- Navegador: ' + (navigator.userAgent || '?') + ' · tela ' + W.innerWidth + '×' + W.innerHeight);
        return L.join('\n');
      }
      function upd() { prev.value = text(); }
      desc.addEventListener('input', upd); cbCtx.addEventListener('change', upd); cbNav.addEventListener('change', upd);
      var dlg = h('dialog', { class: 'noc-dialog', 'aria-labelledby': 'fb-title' },
        h('h2', { id: 'fb-title', class: 'h-sm' }, 'Reportar erro ou sugerir melhoria'),
        h('p', { class: 'muted noc-small' }, 'Revise e copie o rascunho. Cole apenas o que deseja compartilhar em uma nova issue no GitHub (é preciso ter conta) ou no canal de sua escolha. Evite dados pessoais ou da sua empresa.'),
        radios,
        h('div', null, h('label', { class: 'lbl', for: 'fb-desc' }, 'Descreva o que aconteceu (ou a sugestão). Para erro técnico: o que você esperava, segundo o equipamento real ou a documentação?'), desc),
        M.sess ? h('label', { class: 'check', for: 'fb-ctx' }, cbCtx, h('span', null, 'Incluir o chamado, o modo e os últimos 5 comandos (com saídas) do equipamento selecionado. Suas anotações e o registro do incidente não são incluídos.')) : null,
        h('label', { class: 'check', for: 'fb-nav' }, cbNav, h('span', null, 'Incluir navegador e tamanho da tela')),
        h('div', null, h('label', { class: 'lbl', for: 'fb-prev' }, 'Texto exato que será usado'), prev),
        h('div', { class: 'row' }, link, btn('Copiar texto', function () {
          var t = prev.value, done = function () { ctx.toast('Texto copiado.'); };
          try { navigator.clipboard.writeText(t).then(done, function () { prev.select(); try { document.execCommand('copy'); done(); } catch (e) { ctx.toast('Selecione o texto e copie manualmente.'); } }); } catch (e) { prev.select(); }
        }, 'small'), btn('Fechar', function () { dlg.close(); }, 'small')));
      dlg.addEventListener('close', function () { dlg.remove(); });
      document.body.appendChild(dlg); upd();
      if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
      desc.focus();
    }
  };

  /* AD-C (D-04): atendimentos em andamento no arquivo de progresso, pelo mecanismo de exportação existente.
     Exportar: os registros válidos da geração atual. Restaurar: só os torna retomáveis; nunca encerra, corrige, aprova ou
     credita nada (isso só acontece ao encerrar, pelas regras normais e, no final, com os pré-requisitos revalidados).
     Substituir: os atendimentos passam a ser os do arquivo (os da geração anterior já não são retomáveis).
     Combinar: entra só o que não existe neste navegador; o atendimento local do mesmo endereço é mantido. */
  W.RR_VIEWS.noc.rascunhosParaExportar = function (epoch) {
    if (epoch === null || epoch === undefined) return {};
    var all = loadAll(epoch).items, out = {};
    Object.keys(all).forEach(function (k) { if (KEY_RE.test(k) && !SESS.checkRecord(all[k])) out[k] = all[k]; });
    return out;
  };
  function rascunhoValido(k, rec) {
    var m = /^(treino|avaliacao|final):([a-z0-9-]{1,60})$/.exec(k);
    if (!m || !rec || typeof rec !== 'object' || SESS.checkRecord(rec) || rec.id !== m[2]) return false;
    if (m[1] === 'final') return rec.mode === 'avaliacao' && rec.final === 'rdr-nt';
    return rec.mode === m[1] && rec.final === undefined;
  }
  W.RR_VIEWS.noc.restaurarRascunhos = function (itens, epoch, modo) {
    var res = { restaurados: 0, mantidos: 0, invalidos: 0, erro: null };
    if (!itens || typeof itens !== 'object' || epoch === null || epoch === undefined) return res;
    var all = modo === 'merge' ? loadAll(epoch) : { v: 1, epoch: epoch, items: {} };
    migrarFinais({ items: itens });
    Object.keys(itens).forEach(function (k) {
      var rec = itens[k];
      if (!rascunhoValido(k, rec)) { res.invalidos++; return; }
      if (all.items[k]) { res.mantidos++; return; }
      rec = Sim.clone(rec); delete rec.tab; all.items[k] = rec; res.restaurados++;
    });
    all.epoch = epoch;
    if (res.restaurados || modo !== 'merge') { res.erro = writeJSON(SKEY, all); if (res.erro) res.restaurados = 0; }
    return res;
  };

  /* apagar progresso (aba Trilha) também apaga atendimentos em andamento */
  W.RR_VIEWS.noc.clearSaved = function (epoch) {
    stop(); clearTimeout(M.saveTimer); M.sess = null; M.report = null;
    if (epoch === null) return false;
    try {
      var ls = store();
      if (!ls) return false;
      var old = readJSON(SKEY);
      if (!old || !sameGeneration(old, epoch)) ls.removeItem(SKEY);
      return true;
    } catch (e) { return false; }
  };

  /* ---------- relógio da página (1 s simulado por segundo real; pausa sem interação) ---------- */
  function start(fn) { stop(); M.timer = setInterval(function () { if (document.hidden) return; try { fn(); } catch (e) { stop(); if (W.console) console.error(e); } }, 1000); }
  function stop() { if (M.timer) { clearInterval(M.timer); M.timer = null; } }

  /* ---------- topologia em SVG, derivada do estado ---------- */
  function topology(s, st, roleFn, onPick) {
    var lab = s.lab, d = s.def, Wd = TW, Hd = TH, P = {}, z = st.zoom || { k: 1, x: 0, y: 0 };
    d.devices.forEach(function (x) { P[x.id] = { x: 50 + x.pos.x / 100 * (Wd - 100), y: 34 + x.pos.y / 100 * (Hd - 84) }; });
    var g = svg('svg', { viewBox: z.x + ' ' + z.y + ' ' + Wd / z.k + ' ' + Hd / z.k, class: 'noc-svg', role: 'group', 'aria-label': 'Topologia do incidente ' + d.chamado.id });
    g.appendChild(svg('title', {}, ['Topologia: ' + d.devices.map(function (x) { return lab.devices[x.id].cfg.hostname; }).join(', ')]));
    lab.links.forEach(function (l) {
      var A = P[l.a.dev], B = P[l.b.dev], sa = lab.D.ifs[l.a.dev][l.a.name], sb = lab.D.ifs[l.b.dev][l.b.name], up = l.up && sa.proto === 'up' && sb.proto === 'up';
      var admin = sa.admin || sb.admin;
      g.appendChild(svg('line', { x1: A.x, y1: A.y, x2: B.x, y2: B.y, class: 'tl ' + (up ? 'up' : admin ? 'admin' : 'down') }, [svg('title', {}, [lab.devices[l.a.dev].cfg.hostname + ' ' + l.a.name + ' ↔ ' + lab.devices[l.b.dev].cfg.hostname + ' ' + l.b.name + ': ' + (up ? 'ativo' : admin ? 'desligado administrativamente' : 'inativo')])]));
      if (st.layer.addr) { /* sub-rede do enlace, uma vez, no meio da linha */
        var ia = lab.devices[l.a.dev].cfg.ifaces[l.a.name], ib = lab.devices[l.b.dev].cfg.ifaces[l.b.name], ipx = (ia.ip && lab.devices[l.a.dev].kind !== 'host') ? ia.ip : ib.ip && lab.devices[l.b.dev].kind !== 'host' ? ib.ip : null;
        if (ipx) { var ln = Sim.lenOfMask(ipx.m), mx0 = (A.x + B.x) / 2, my0 = (A.y + B.y) / 2, vert = Math.abs(B.x - A.x) < Math.abs(B.y - A.y);
          g.appendChild(svg('text', { x: mx0 + (vert ? 8 : 0), y: my0 + (vert ? 4 : 22), class: 'tif tnet', 'text-anchor': vert ? 'start' : 'middle' }, [Sim.n2ip(Sim.netNum(ipx.a, ln)) + '/' + ln])); }
      }
      var LX = B.x - A.x, LY = B.y - A.y, LL = Math.sqrt(LX * LX + LY * LY) || 1, nx = -LY / LL, ny = LX / LL; if (ny > 0) { nx = -nx; ny = -ny; } /* normal apontando para cima */
      [[l.a, A, B, 1], [l.b, B, A, -1]].forEach(function (t) {
        /* rótulo de cada ponta, perto do seu equipamento */
        var e = t[0], p = t[1], q = t[2], ux = (q.x - p.x) / LL, uy = (q.y - p.y) / LL, horiz = Math.abs(ux) > 0.6;
        var dist = horiz ? 31 : (uy > 0.6 ? Math.min(66, LL * 0.45) : Math.min(52, LL * 0.4)), off = 9;
        var x = p.x + ux * dist + nx * off, y = p.y + uy * dist + ny * off + 2, ifc = lab.devices[e.dev].cfg.ifaces[e.name];
        var anchor = horiz ? (ux > 0 ? 'start' : 'end') : nx > 0.35 ? 'start' : nx < -0.35 ? 'end' : 'middle';
        var txt = Sim.shortIf(e.name); if (st.layer.addr) { if (ifc.ip) txt += ' .' + ifc.ip.a.split('.')[3]; else if (ifc.sw && lab.devices[e.dev].kind !== 'host' && lab.devices[e.dev].kind !== 'router') { var m = lab.D.opMode(e.dev, e.name); txt += m === 'trunk' ? ' tronco' : ' v' + ifc.sw.access; } }
        if (lab.devices[e.dev].kind === 'host') { if (!st.layer.addr || !ifc.ip) return; x = p.x; y = p.y + 55; anchor = 'middle'; txt = ifc.ip.a; }
        g.appendChild(svg('text', { x: x, y: y, class: 'tif', 'text-anchor': anchor }, [txt]));
      });
    });
    if (st.layer.proto) {
      var per = {};
      s.overlay().forEach(function (o) {
        var A = P[o.a], B = P[o.b]; if (!A || !B) return; var pk = [o.a, o.b].sort().join('|'), k = per[pk] = (per[pk] || 0) + 1;
        var mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2 - 10 - k * 22, path = 'M' + A.x + ',' + A.y + ' Q' + mx + ',' + (2 * my - (A.y + B.y) / 2) + ' ' + B.x + ',' + B.y;
        g.appendChild(svg('path', { d: path, class: 'tadj ' + (o.ok ? 'ok' : 'bad') }));
        g.appendChild(svg('text', { x: mx, y: my - 4, class: 'tadjl ' + (o.ok ? 'ok' : 'bad'), 'text-anchor': 'middle' }, [o.proto + ': ' + o.state]));
      });
    }
    d.devices.forEach(function (x) {
      var p = P[x.id], dv = lab.devices[x.id], name = dv.cfg.hostname, sel = st.dev === x.id, role = roleFn ? roleFn(x.id) : x.role;
      /* ícone do catálogo (js/icones.js): mostra só o tipo do equipamento, nunca o estado da falha */
      var tipo = IC.tipoDoEquipamento(x), icon = IC.desenhar(document, tipo, { transform: 'translate(' + p.x + ',' + p.y + ')', 'aria-hidden': 'true' });
      var halo = svg('circle', { cx: p.x, cy: p.y, r: 29, class: 'thalo' });
      var node = svg('g', { class: 'tn' + (sel ? ' sel' : ''), 'data-dev': x.id, 'data-icon': tipo, role: 'button', tabindex: '0', 'aria-pressed': sel ? 'true' : 'false', 'aria-label': name + ', ' + KIND[x.kind] + ' — ' + role + '. Abrir terminal.' },
        [halo, icon, svg('text', { x: p.x, y: p.y + 40, class: 'tlabel', 'text-anchor': 'middle' }, [name])]);
      node.addEventListener('click', function () { onPick(x.id); });
      node.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); onPick(x.id); } });
      g.appendChild(node);
    });
    return g;
  }
})();
