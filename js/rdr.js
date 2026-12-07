/* Rota das Redes — reconhecimentos educacionais RDR (0.6).
   Quatro reconhecimentos locais: RDR-NF, RDR-NP, RDR-AN e RDR-NT. Cada um tem critérios públicos e versionados,
   calculados a partir do que a pessoa fez nesta plataforma (quiz, estações, treino, laboratórios, tickets,
   Central de Operações). XP sozinho nunca basta.

   O que isto NÃO é: certificação, credencial verificável, prova de identidade ou equivalência com qualquer
   certificação de fabricante. O cálculo roda no navegador, com dados que a própria pessoa controla e pode alterar.
   Por isso nada aqui é guardado como "conquistado": a elegibilidade é recalculada toda vez a partir das atividades.

   UMD: no navegador vira window.RDR; no Node, module.exports (testes). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.RDR = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* v1.2 (decisão do mantenedor, 05/12/2026): os critérios da v1.1 viram pré-requisitos de preparação e o
     reconhecimento passa a exigir aprovação num desafio final, numa única tentativa. Histórico em HISTORICO. */
  var VERSAO_CRITERIOS = '1.2', VIGENCIA = '2026-12-05';
  /* Revisões (rc.6). A versão dos critérios (VERSAO_CRITERIOS) é a regra de aprovação; a revisão do banco é o conteúdo das
     questões contra o qual uma tentativa é corrigida; a revisão do cenário é a definição dos incidentes da Central em que
     uma tentativa final foi feita. São coisas diferentes: um banco corrigido não muda o corte de 80%.
     r1 = banco v1.2 introduzido em 13436c4 (js/data-desafios.js, congelado em tests/fixtures/catalogo-r1) e os três incidentes
     da Central desde 6f79215. Toda tentativa já gravada foi feita contra a r1 (docs/v0.6/remediation/rc6, EV-03 e EV-05).
     r2 = r1 com os 14 itens da errata PED-01 aprovados em D-03 (js/data-desafios-r2.js; catálogo em tests/fixtures/catalogo-r2).
     REVISAO_BANCO (r1) é o que as funções puras usam para uma tentativa sem o campo rb. Na aplicação, a fronteira de
     persistência (opcoesStore, store.js) decide antes: sem rb, só dados legados (esquema ≤ 3, espelho v1 ou cópia ≤ 3)
     consistentes com o banco r1 recebem rb = 'r1'; os demais ficam com rb = null (revisão indeterminada: guardados, sem
     nota). REVISAO_ATIVA é a das tentativas novas. Uma tentativa é sempre corrigida e retomada pela revisão em que foi iniciada (D-02). */
  var REVISAO_BANCO = 'r1', REVISAO_ATIVA = 'r2', REVISAO_CENARIO = 'r1';
  var REVISOES_BANCO = {
    r1: { vigencia: '2026-12-05', origem: '13436c4', sha256Catalogo: 'f10673fd6c900bb559b7e2b435d0aa36c95a4a4a5d9858d8f18a8995ebf33ec4' },
    r2: { vigencia: '2026-12-06', origem: 'r1 + errata PED-01 (D-03)', sha256Catalogo: '6dc16a448e683b167e12747aaf128d18443cb9b7725fc10de02f5d0c0c7cf59c' } };
  var INCIDENTES_R1 = ['inc-ospf-filial', 'inc-vlan-andar2', 'inc-bgp-parceiro'];
  var HISTORICO = [
    { versao: '1.1', vigencia: '2026-12-03', resumo: 'Critérios acumulativos de prática; na Central, evidência de uma única tentativa.' },
    { versao: '1.2', vigencia: '2026-12-05', resumo: 'Os critérios da 1.1 viram pré-requisitos e o reconhecimento exige aprovação no desafio final.' }];
  var AVISO = 'Reconhecimento educacional local da Rota das Redes. Não é certificação, não tem verificação independente ' +
    'e não equivale a nenhuma certificação da Cisco ou de outro fabricante. O progresso fica só neste navegador.';

  /* tipos de critério:
     quiz        {nivel, pct}      perguntas do nível com acerto registrado (última resposta certa) ≥ pct% do total
     estacoes    {linha, min}      estações da linha dominadas (≥ 80% no cálculo de progresso da trilha)
     treino      {min}             acertos no treino de subnetting
     labs        {linha, min}      laboratórios da linha concluídos (participação: a conclusão é por pergunta de verificação)
     tickets     {nivel?, min}     tickets de troubleshooting resolvidos (do nível, se indicado)
     central     {ids?, min}       correção, compreensão e validação na mesma tentativa da Central
     cegas       {nota, min}       avaliações às cegas na Central com nota ≥ nota */
  var CATALOGO = [
    { id: 'rdr-nf', sigla: 'RDR-NF', nome: 'Network Foundations', cor: '#12875A', corEscura: '#3DD598', trilha: 'fundamentos', status: 'disponivel',
      resumo: 'Fundamentos de redes: modelo de camadas, endereçamento IPv4 e subnetting, switching e roteamento básicos.',
      desafio: { tipo: 'questoes' },
      criterios: [
        { id: 'quiz', tipo: 'quiz', nivel: 1, pct: 80, texto: 'Acertar pelo menos 80% das perguntas do quiz de Fundamentos' },
        { id: 'estacoes', tipo: 'estacoes', linha: 'L1', min: 6, texto: 'Dominar pelo menos 6 das 8 estações da trilha Fundamentos' },
        { id: 'treino', tipo: 'treino', min: 25, texto: 'Acertar pelo menos 25 exercícios no treino de subnetting' },
        { id: 'labs', tipo: 'labs', linha: 'L1', min: 1, texto: 'Concluir pelo menos 1 laboratório da trilha Fundamentos' }] },
    { id: 'rdr-np', sigla: 'RDR-NP', nome: 'Network Practitioner', cor: '#1F63D6', corEscura: '#6EA3FF', trilha: 'ccna', status: 'disponivel',
      resumo: 'Prática de nível associado: VLANs, STP, OSPF, ACL, NAT, IPv6 e troubleshooting do dia a dia.',
      desafio: { tipo: 'questoes' },
      criterios: [
        { id: 'quiz', tipo: 'quiz', nivel: 2, pct: 75, texto: 'Acertar pelo menos 75% das perguntas do quiz de nível CCNA' },
        { id: 'estacoes', tipo: 'estacoes', linha: 'L2', min: 8, texto: 'Dominar pelo menos 8 das 10 estações da trilha CCNA' },
        { id: 'labs', tipo: 'labs', linha: 'L2', min: 3, texto: 'Concluir pelo menos 3 laboratórios da trilha CCNA' },
        { id: 'tickets', tipo: 'tickets', nivel: 2, min: 2, texto: 'Resolver pelo menos 2 tickets de troubleshooting de nível CCNA' },
        { id: 'central', tipo: 'central', min: 1, texto: 'Corrigir, demonstrar a causa e validar a solução de pelo menos 1 incidente na mesma tentativa na Central' }] },
    { id: 'rdr-an', sigla: 'RDR-AN', nome: 'Advanced Networking', cor: '#B45309', corEscura: '#FFB46B', trilha: 'ccnp', status: 'disponivel',
      resumo: 'Redes corporativas de nível profissional: OSPF e BGP em profundidade, arquitetura e operação. Cobertura parcial: não inclui o conteúdo de exames de concentração nem o nível especialista.',
      desafio: { tipo: 'questoes' },
      criterios: [
        { id: 'quiz', tipo: 'quiz', nivel: 3, pct: 70, texto: 'Acertar pelo menos 70% das perguntas do quiz de nível CCNP' },
        { id: 'estacoes', tipo: 'estacoes', linha: 'L3', min: 7, texto: 'Dominar pelo menos 7 das 10 estações da trilha CCNP Enterprise' },
        { id: 'central', tipo: 'central', ids: ['inc-ospf-filial', 'inc-bgp-parceiro'], min: 2, texto: 'Corrigir, demonstrar a causa e validar a solução dos incidentes OSPF e BGP, em uma tentativa completa por incidente' }] },
    { id: 'rdr-nt', sigla: 'RDR-NT', nome: 'Network Troubleshooting', cor: '#6D3FC0', corEscura: '#B79CFF', trilha: null, status: 'disponivel',
      resumo: 'Método de troubleshooting: evidência, hipótese, correção e validação em tickets e incidentes simulados.',
      desafio: { tipo: 'central', nota: 80 },
      criterios: [
        { id: 'central', tipo: 'central', min: 'todos', texto: 'Corrigir, demonstrar a causa e validar a solução de todos os incidentes, em uma tentativa completa por incidente' },
        { id: 'cegas', tipo: 'cegas', nota: 70, min: 1, texto: 'Tirar 70 ou mais em pelo menos 1 avaliação às cegas na Central' },
        { id: 'tickets', tipo: 'tickets', min: 8, texto: 'Resolver pelo menos 8 tickets de troubleshooting (qualquer nível)' }] }
  ];

  function get(id) { for (var i = 0; i < CATALOGO.length; i++) if (CATALOGO[i].id === id) return CATALOGO[i]; return null; }
  function num(v) { return typeof v === 'number' && isFinite(v) && v > 0 ? Math.floor(v) : 0; }

  function hasAttempt(record, test) {
    var attempts = (record && record.attempts) || {};
    return Object.keys(attempts).some(function (id) { var a = attempts[id]; return a && test(a); });
  }

  /* ctx: { S, QUIZ, LINES, TICKETS, INCIDENTES (ids), estacaoDominada(st) } */
  function medir(c, ctx) {
    var S = ctx.S || {}, qh = S.qh || {}, noc = S.noc || {};
    var linha = c.linha ? (ctx.LINES || []).filter(function (l) { return l.id === c.linha; })[0] : null;
    if (c.tipo === 'quiz') {
      var qs = (ctx.QUIZ || []).filter(function (q) { return q.lv === c.nivel; });
      return { atual: qs.filter(function (q) { return qh[q.id] === 1; }).length, meta: Math.ceil(qs.length * c.pct / 100), unidade: 'perguntas', de: qs.length };
    }
    if (c.tipo === 'estacoes') {
      var st = linha ? linha.stations : [];
      return { atual: st.filter(function (x) { return !!ctx.estacaoDominada(x); }).length, meta: c.min, unidade: 'estações', de: st.length };
    }
    if (c.tipo === 'treino') return { atual: num(S.trainer && S.trainer.correct), meta: c.min, unidade: 'acertos' };
    if (c.tipo === 'labs') {
      var ids = []; (linha ? linha.stations : []).forEach(function (x) { (x.labs || []).forEach(function (l) { if (ids.indexOf(l) < 0) ids.push(l); }); });
      return { atual: ids.filter(function (l) { return !!(S.labs || {})[l]; }).length, meta: c.min, unidade: 'laboratórios', de: ids.length };
    }
    if (c.tipo === 'tickets') {
      var tk = (ctx.TICKETS || []).filter(function (t) { return !c.nivel || t.lv === c.nivel; });
      return { atual: tk.filter(function (t) { return !!(S.tickets || {})[t.id]; }).length, meta: c.min, unidade: 'tickets', de: tk.length };
    }
    if (c.tipo === 'central') {
      var alvo = c.ids || ctx.INCIDENTES || [], feito = alvo.filter(function (id) {
        return hasAttempt(noc[id], function (a) {
          return a.outcome === 'resolvido' && a.restored === true && a.rootCorrected === true &&
            a.understood === true && a.validated === true;
        });
      }).length;
      return { atual: feito, meta: c.min === 'todos' ? alvo.length : c.min, unidade: 'incidentes', de: alvo.length };
    }
    if (c.tipo === 'cegas') {
      var ok = (ctx.INCIDENTES || []).filter(function (id) {
        return hasAttempt(noc[id], function (a) { return a.mode === 'avaliacao' && a.blind === true && num(a.score) >= c.nota; });
      }).length;
      return { atual: ok, meta: c.min, unidade: 'avaliações' };
    }
    return { atual: 0, meta: 1, unidade: '' };
  }

  /* ---------- desafio final (v1.2) ----------
     Tentativas guardadas em S.desafios[rec].tentativas (questões) ou como tentativa da Central marcada final:'rdr-nt'.
     A nota e a aprovação são sempre recalculadas aqui, a partir das questões e respostas guardadas; nenhuma flag
     de aprovação é aceita. Uma tentativa só conta inteira e encerrada; acertos de tentativas diferentes não se somam. */
  function desafiosDe(ctx) { return (ctx && ctx.DESAFIOS) || (typeof RDR_DESAFIOS !== 'undefined' ? RDR_DESAFIOS : null); } // eslint-disable-line no-undef
  function bancoDe(rec, ctx) { var D = desafiosDe(ctx); return (D && D[rec.id]) || null; }
  /* r2: derivada da r1 carregada pelas correções de js/data-desafios-r2.js (no Node, carregado sob demanda) */
  function fonteR2() {
    if (typeof RDR_REVISAO_R2 !== 'undefined') return RDR_REVISAO_R2; // eslint-disable-line no-undef
    if (typeof module === 'object' && module.exports && typeof require === 'function') { try { return require('./data-desafios-r2.js'); } catch (e) { return null; } }
    return null;
  }
  var cacheR2 = { de: null, banco: null };
  function bancosR2(ctx) {
    var D = desafiosDe(ctx), f = fonteR2(); if (!D || !f) return null;
    if (cacheR2.de !== D) cacheR2 = { de: D, banco: f.derivar(D) };
    return cacheR2.banco;
  }
  function itensDe(cfg) { var m = {}; (cfg ? cfg.banco : []).forEach(function (q) { m[q.id] = q; }); return m; }
  var own = function (o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); };
  /* Banco de uma revisão. ctx.REVISOES = { r1: { 'rdr-nf': cfg, ... }, ... } permite montar revisões (testes usam revisões
     fictícias); sem ele, a r1 é o banco carregado e a r2 é derivada dele (js/data-desafios-r2.js). Sem revisão (undefined) = r1 (formato
     anterior à rc.6); null = indeterminada (sem banco). A revisão ativa (para tentativas novas) é a r2. */
  function revisaoAtiva(ctx) { return (ctx && ctx.REVISAO_ATIVA) || REVISAO_ATIVA; }
  function bancoRevisao(rec, ctx, rb) {
    if (typeof rec === 'string') rec = get(rec);
    var rev = rb === undefined ? REVISAO_BANCO : rb; if (!rec || rev === null) return null;
    if (ctx && ctx.REVISOES) { var b = own(ctx.REVISOES, rev) ? ctx.REVISOES[rev] : null; return own(b, rec.id) ? b[rec.id] : null; }
    if (rev === REVISAO_BANCO) return bancoDe(rec, ctx);
    if (rev === 'r2') { var b2 = bancosR2(ctx); return own(b2, rec.id) ? b2[rec.id] : null; }
    return null;
  }
  /* corrige uma tentativa encerrada; null quando incompleta, de outra versão ou inconsistente com o banco */
  function corrigir(rec, t, cfg, revCfg) {
    if (!cfg || !t || t.v !== VERSAO_CRITERIOS || t.fim === undefined || !Array.isArray(t.ids) || !Array.isArray(t.resp)) return null;
    /* cfg é o banco da revisão revCfg (padrão r1). Tentativa de outra revisão, indeterminada (null) ou desconhecida não é
       corrigida contra ele. Sem o campo, a tentativa é do formato anterior à rc.6, sempre feito contra a r1. */
    if (t.rb !== undefined && t.rb !== (revCfg || REVISAO_BANCO)) return null;
    if (t.ids.length !== cfg.perguntas || t.resp.length !== t.ids.length) return null;
    var it = itensDe(cfg), vistos = {}, por = {}, acertos = 0;
    for (var i = 0; i < t.ids.length; i++) {
      var q = it[t.ids[i]]; if (!q || vistos[q.id]) return null; vistos[q.id] = 1;
      var r = t.resp[i]; if (!Number.isInteger(r) || r < -1 || r >= q.opts.length) return null;
      var c = por[q.comp] = por[q.comp] || { acertos: 0, total: 0 }; c.total++;
      if (r === 0) { acertos++; c.acertos++; }
    }
    var total = t.ids.length;
    Object.keys(por).forEach(function (k) { var info = cfg.competencias[k] || {}; por[k].nome = info.nome || k; por[k].ref = info.ref || null; });
    return { acertos: acertos, total: total, nota: Math.floor(acertos * 100 / total), aprovado: acertos * 100 >= cfg.minimo * total, porCompetencia: por };
  }
  function aprovadaUma(a) {
    return !!a && a.final === 'rdr-nt' && (a.rc === undefined || a.rc === REVISAO_CENARIO) && a.mode === 'avaliacao' && Number.isInteger(a.score) && a.score >= 80 && a.outcome === 'resolvido' &&
      a.restored === true && a.rootCorrected === true && a.understood === true && a.validated === true;
  }
  /* tentativa da Central em conflito (cópias divergentes em a.cf): só aprova se todas as cópias aprovam */
  function aprovadaCentral(a) { return aprovadaUma(a) && (!Array.isArray(a.cf) || a.cf.every(aprovadaUma)); }
  /* Corrige uma tentativa pela revisão de cada cópia. Em conflito (t.cf), só há aprovação se TODAS as cópias aprovam; a nota
     informada é a da cópia com menos acertos; qualquer cópia não interpretável impede a correção. */
  function corrigirTentativa(rec, t, ctx) {
    var copias = [t].concat(Array.isArray(t.cf) ? t.cf : []), rs = [];
    for (var i = 0; i < copias.length; i++) {
      var c = copias[i], rv = c.rb === undefined ? REVISAO_BANCO : c.rb, r = corrigir(rec, c, bancoRevisao(rec, ctx, c.rb), rv);
      if (!r) return null; rs.push(r);
    }
    if (rs.length === 1) return rs[0];
    var menor = rs.reduce(function (a, b) { return b.acertos < a.acertos ? b : a; });
    return Object.assign({}, menor, { aprovado: rs.every(function (r) { return r.aprovado; }), conflito: rs.length });
  }
  function desafio(rec, ctx) {
    if (typeof rec === 'string') rec = get(rec);
    var S = (ctx && ctx.S) || {};
    if (rec.desafio.tipo === 'central') {
      var lista = [];
      Object.keys(S.noc || {}).forEach(function (inc) {
        var at = (S.noc[inc] && S.noc[inc].attempts) || {};
        Object.keys(at).forEach(function (id) { var a = at[id]; if (a && a.final === 'rdr-nt') lista.push({ id: id, incidente: inc, a: a, aprovado: aprovadaCentral(a) }); });
      });
      lista.sort(function (x, y) { return x.a.closedAt - y.a.closedAt; });
      return { tipo: 'central', minimo: rec.desafio.nota, disponivel: true, tentativas: lista, aberta: null,
        aprovada: lista.filter(function (x) { return x.aprovado; })[0] || null, ultima: lista[lista.length - 1] || null };
    }
    var cfg = bancoDe(rec, ctx);
    if (!cfg) return { tipo: 'questoes', disponivel: false, tentativas: [], aberta: null, aprovada: null, ultima: null };
    var raw = ((S.desafios || {})[rec.id] || {}).tentativas || {}, enc = [], aberta = null;
    Object.keys(raw).forEach(function (id) {
      var t = raw[id];
      if (!t || t.v !== VERSAO_CRITERIOS) return;
      if (t.fim === undefined) {
        /* retomável só com o banco da própria revisão disponível e sem conflito entre provas diferentes (cf) */
        if ((Array.isArray(t.cf) && t.cf.length) || !bancoRevisao(rec, ctx, t.rb)) return;
        if (!aberta || t.ini > aberta.t.ini) aberta = { id: id, t: t }; return;
      }
      var c = corrigirTentativa(rec, t, ctx); if (c) enc.push({ id: id, t: t, r: c });
    });
    enc.sort(function (x, y) { return x.t.fim - y.t.fim; });
    return { tipo: 'questoes', disponivel: true, minimo: cfg.minimo, perguntas: cfg.perguntas, tentativas: enc, aberta: aberta,
      aprovada: enc.filter(function (x) { return x.r.aprovado; })[0] || null, ultima: enc[enc.length - 1] || null };
  }
  /* nova tentativa: todas as questões do banco (o tamanho do banco é o da prova), em ordem embaralhada */
  function novaTentativa(rec, ctx, embaralhar, agora) {
    if (typeof rec === 'string') rec = get(rec);
    var rv = revisaoAtiva(ctx), cfg = bancoRevisao(rec, ctx, rv); if (!cfg || rec.desafio.tipo !== 'questoes') return null;
    var ids = embaralhar(cfg.banco.map(function (q) { return q.id; })).slice(0, cfg.perguntas);
    return { v: VERSAO_CRITERIOS, rb: rv, ids: ids, resp: ids.map(function () { return -1; }), at: ids.map(function () { return 0; }), ini: agora };
  }
  /* ordem das alternativas: determinística por tentativa e questão (recarregar não muda a ordem) */
  function ordemOpcoes(tid, qid, n) {
    var h = 2166136261, s = String(tid) + '|' + String(qid);
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    var o = []; for (var k = 0; k < (n || 4); k++) o.push(k);
    for (var j = o.length - 1; j > 0; j--) { h = (Math.imul(h ^ (h >>> 15), 2246822519) + 3266489917) >>> 0; var x = h % (j + 1), tmp = o[j]; o[j] = o[x]; o[x] = tmp; }
    return o;
  }

  /* Opções que a aplicação passa ao Store (js/store.js) para o saneamento:
     - revisao.tentativa(rec, t): associa à r1 uma tentativa SEM revisão vinda de dados anteriores ao esquema 4, só quando
       ela é consistente com o banco r1 (critérios v1.2, banco do reconhecimento, todas as questões dele, sem repetição,
       respostas dentro das alternativas). Caso contrário devolve null (revisão indeterminada: guardada, não corrigida).
     - revisao.central(inc, a): associa à r1 a tentativa final legada de um incidente do cenário r1.
     - protegeTentativa(rec, t): a retenção não descarta a primeira tentativa aprovada (recorrigida pela própria revisão).
     - protegeCentral(inc, a): categorias de evidência da Central que a retenção preserva (uma de cada, a de maior nota).
     ctx.DESAFIOS = banco ativo, que é a r1 enquanto não houver outra revisão (garantido por tests/node/catalogo-r1.test.js). */
  function opcoesStore(ctx) {
    var D = (ctx && ctx.DESAFIOS) || (typeof RDR_DESAFIOS !== 'undefined' ? RDR_DESAFIOS : null); // eslint-disable-line no-undef
    var rctx = { DESAFIOS: D, REVISOES: ctx && ctx.REVISOES };
    /* a associação de legados é sempre contra a r1 (o banco em que eles foram feitos) */
    function banco(rec) { var r = get(rec); return r ? bancoRevisao(r, rctx, REVISAO_BANCO) : null; }
    return {
      revisao: {
        tentativa: function (rec, t) {
          var cfg = banco(rec); if (!cfg || !t || t.v !== VERSAO_CRITERIOS || t.ids.length !== cfg.perguntas || t.ids.length !== cfg.banco.length) return null;
          var it = itensDe(cfg), vistos = {};
          for (var i = 0; i < t.ids.length; i++) {
            var q = it[t.ids[i]]; if (!q || vistos[q.id]) return null; vistos[q.id] = 1;
            if (t.resp[i] >= q.opts.length) return null;
          }
          return REVISAO_BANCO;
        },
        central: function (inc, a) { return a && a.final === 'rdr-nt' && INCIDENTES_R1.indexOf(inc) >= 0 ? REVISAO_CENARIO : null; }
      },
      protegeTentativa: function (rec, t) { var r = get(rec); if (!r) return false; var c = corrigirTentativa(r, t, rctx); return !!(c && c.aprovado); },
      protegeCentral: function (inc, a) {
        var cats = [];
        if (aprovadaCentral(a)) cats.push('final-aprovada');
        if (a.outcome === 'resolvido' && a.restored && a.rootCorrected && a.understood && a.validated) cats.push('completa');
        if (a.mode === 'avaliacao' && a.blind) cats.push('cegas');
        return cats;
      }
    };
  }

  /* resultado de um reconhecimento: pré-requisitos medidos, desafio final e estado (v1.2) */
  function avaliar(rec, ctx) {
    if (typeof rec === 'string') rec = get(rec);
    if (!rec) return null;
    var lista = rec.criterios.map(function (c) { var m = medir(c, ctx); return { id: c.id, texto: c.texto, atual: m.atual, meta: m.meta, de: m.de, unidade: m.unidade, ok: m.meta > 0 && m.atual >= m.meta }; });
    var cumpridos = lista.filter(function (c) { return c.ok; }).length, pre = cumpridos === lista.length;
    var pct = Math.round(lista.reduce(function (a, c) { return a + Math.min(1, c.meta ? c.atual / c.meta : 0); }, 0) / lista.length * 100);
    var d = desafio(rec, ctx), aprovado = !!d.aprovada;
    /* estados: preparacao → disponivel (pré-requisitos cumpridos) → iniciado → nao-aprovado | aprovado → obtido */
    var estado = pre && aprovado ? 'obtido' : aprovado ? 'aprovado' : d.aberta ? 'iniciado' : d.ultima ? 'nao-aprovado' : pre ? 'disponivel' : 'preparacao';
    return { id: rec.id, sigla: rec.sigla, nome: rec.nome, versao: VERSAO_CRITERIOS, criterios: lista, cumpridos: cumpridos, total: lista.length,
      pct: pct, preRequisitos: pre, desafio: d, estado: estado, elegivel: rec.status === 'disponivel' && pre && aprovado && d.disponivel !== false };
  }

  /* texto para compartilhar: sem nome, sem dados pessoais, com o aviso de que não há verificação */
  function textoCompartilhar(rec, url) {
    if (typeof rec === 'string') rec = get(rec);
    var t = 'Cumpri os critérios do reconhecimento ' + rec.sigla + ' (' + rec.nome + ') da Rota das Redes, uma plataforma gratuita e aberta de estudos de redes em português. ' +
      'É um reconhecimento educacional local, sem verificação independente; não é certificação.';
    if (url) t += ' Critérios públicos: ' + url;
    return t;
  }

  /* nome de arquivo sem dados pessoais */
  function nomeArquivo(rec, ext) { return 'rota-das-redes-' + (typeof rec === 'string' ? rec : rec.id) + '.' + (ext || 'png'); }

  /* nome opcional: só texto simples, curto, sem caracteres de controle. Nunca é guardado. */
  function limparNome(v) { return String(v == null ? '' : v).replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200F\u2028-\u202E\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60); }

  /* ---------- selo em PNG (canvas). O nome, se informado, só é desenhado: nunca é guardado. ---------- */
  function desenharSelo(canvas, rec, opts) {
    if (typeof rec === 'string') rec = get(rec);
    opts = opts || {};
    var W = 1080, H = 1080, c = canvas.getContext('2d'), nome = limparNome(opts.nome), fonte = opts.fonte || 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
    canvas.width = W; canvas.height = H;
    c.fillStyle = '#F4F6F9'; c.fillRect(0, 0, W, H);
    /* trilho com quatro estações (identidade da Rota das Redes) */
    c.fillStyle = '#0F1B2A'; c.fillRect(140, 112, 800, 10);
    ['#12875A', '#1F63D6', '#D9610A', '#B5235F'].forEach(function (cor, i) { c.beginPath(); c.arc(160 + i * 253, 117, 22, 0, Math.PI * 2); c.fillStyle = cor; c.fill(); c.lineWidth = 6; c.strokeStyle = '#F4F6F9'; c.stroke(); });
    /* medalhão hexagonal */
    var cx = W / 2, cy = 462, R = 288, larg = 2 * (R - 22) * Math.cos(Math.PI / 6) - 70; /* largura útil dentro do contorno */
    function hexa(r) { c.beginPath(); for (var k = 0; k < 6; k++) { var a = Math.PI / 6 + k * Math.PI / 3, x = cx + r * Math.cos(a), y = cy + r * Math.sin(a); if (k) c.lineTo(x, y); else c.moveTo(x, y); } c.closePath(); }
    hexa(R); c.fillStyle = rec.cor; c.fill();
    hexa(R - 22); c.lineWidth = 6; c.strokeStyle = 'rgba(255,255,255,0.85)'; c.stroke();
    c.fillStyle = '#FFFFFF'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '700 38px ' + fonte; c.fillText('ROTA DAS REDES', cx, cy - 128, larg);
    c.font = '800 112px ' + fonte; c.fillText(rec.sigla, cx, cy - 8, larg);
    c.font = '600 42px ' + fonte; c.fillText(rec.nome, cx, cy + 100, larg);
    c.fillStyle = '#0F1B2A';
    c.font = '700 42px ' + fonte; c.fillText('Reconhecimento educacional local', cx, 800);
    var y = 860;
    if (nome) { c.font = '600 40px ' + fonte; c.fillText(nome, cx, y, W - 160); y += 56; }
    c.fillStyle = '#3E4C5E'; c.font = '400 30px ' + fonte;
    c.fillText('Gerado neste navegador em ' + (opts.data || '') + ' · critérios v' + VERSAO_CRITERIOS, cx, y, W - 160);
    c.font = '400 26px ' + fonte;
    c.fillText('Sem verificação independente. Não é certificação nem equivale a certificação de fabricante.', cx, H - 60, W - 80);
    return canvas;
  }

  /* ---------- PDF mínimo (uma página A4 paisagem com a imagem do selo e linhas de texto) ----------
     Desligado por padrão: só aparece quando a configuração do ambiente tiver pdf: true. Texto em Helvetica
     (WinAnsi, cobre os acentos do português). Sem fontes nem recursos externos. */
  function pdfTexto(t) {
    var out = [];
    String(t).split('').forEach(function (ch) {
      var cp = ch.charCodeAt(0);
      if (ch === '(' || ch === ')' || ch === '\\') out.push(92, cp);
      else if (cp >= 32 && cp <= 126) out.push(cp);
      else if (cp >= 160 && cp <= 255) out.push(cp);
      else if (cp === 8212 || cp === 8211) out.push(45);
      else if (cp === 183) out.push(183);
      else out.push(63);
    });
    return out;
  }
  function pdfCom(jpeg, iw, ih, linhas) {
    var parts = [], offs = [], len = 0;
    function add(x) { var b = typeof x === 'string' ? Array.prototype.map.call(x, function (ch) { return ch.charCodeAt(0) & 255; }) : x; parts.push(b); len += b.length; }
    function obj(n, body) { offs[n] = len; add(n + ' 0 obj\n'); body(); add('\nendobj\n'); }
    var PW = 842, PH = 595, img = 380, ix = 40, iy = (PH - img) / 2;
    var cont = [], cl = 0; function c(x) { var b = typeof x === 'string' ? x.split('').map(function (ch) { return ch.charCodeAt(0); }) : x; cont.push(b); cl += b.length; }
    c('q ' + img + ' 0 0 ' + img + ' ' + ix + ' ' + iy + ' cm /Im1 Do Q\n');
    var ty = PH - 120;
    linhas.forEach(function (l, i) { c('BT /F1 ' + (i === 0 ? 22 : 13) + ' Tf ' + (ix + img + 30) + ' ' + ty + ' Td ('); c(pdfTexto(l)); c(') Tj ET\n'); ty -= i === 0 ? 36 : 22; });
    add('%PDF-1.4\n'); add([37, 226, 227, 207, 211, 10]);
    obj(1, function () { add('<< /Type /Catalog /Pages 2 0 R >>'); });
    obj(2, function () { add('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'); });
    obj(3, function () { add('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + PW + ' ' + PH + '] /Resources << /Font << /F1 5 0 R >> /XObject << /Im1 6 0 R >> >> /Contents 4 0 R >>'); });
    obj(4, function () { add('<< /Length ' + cl + ' >>\nstream\n'); cont.forEach(add); add('endstream'); });
    obj(5, function () { add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'); });
    obj(6, function () { add('<< /Type /XObject /Subtype /Image /Width ' + iw + ' /Height ' + ih + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpeg.length + ' >>\nstream\n'); add(Array.prototype.slice.call(jpeg)); add('\nendstream'); });
    var xref = len, pad = function (n) { return ('0000000000' + n).slice(-10); };
    add('xref\n0 7\n0000000000 65535 f \n'); for (var i = 1; i <= 6; i++) add(pad(offs[i]) + ' 00000 n \n');
    add('trailer\n<< /Size 7 /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
    var out = new Uint8Array(len), p = 0; parts.forEach(function (b) { for (var k = 0; k < b.length; k++) out[p++] = b[k]; }); return out;
  }

  return { CATALOGO: CATALOGO, VERSAO_CRITERIOS: VERSAO_CRITERIOS, VIGENCIA: VIGENCIA, HISTORICO: HISTORICO, AVISO: AVISO, get: get, avaliar: avaliar, medir: medir,
    desafio: desafio, corrigir: corrigir, novaTentativa: novaTentativa, ordemOpcoes: ordemOpcoes, aprovadaCentral: aprovadaCentral,
    opcoesStore: opcoesStore, bancoRevisao: bancoRevisao, corrigirTentativa: corrigirTentativa, revisaoAtiva: revisaoAtiva, REVISAO_BANCO: REVISAO_BANCO, REVISAO_ATIVA: REVISAO_ATIVA, REVISOES_BANCO: REVISOES_BANCO, REVISAO_CENARIO: REVISAO_CENARIO, INCIDENTES_R1: INCIDENTES_R1,
    textoCompartilhar: textoCompartilhar, nomeArquivo: nomeArquivo, limparNome: limparNome, desenharSelo: desenharSelo, pdfCom: pdfCom, pdfTexto: pdfTexto };
});
