/* Rota das Redes — aplicação. Sem frameworks: DOM direto, estado em memória, progresso em localStorage (opcional). */
(function () {
  'use strict';

  /* menu principal agrupado (0.6). Cada grupo: [id, rótulo, telas]. As rotas antigas (#treinar, #labs, #noc, #comandos,
     #pcap, #metodo, #sobre, #trilha) continuam abrindo as mesmas telas; o grupo só decide qual botão fica marcado. */
  var NAV = [['inicio', 'Início', ['inicio']], ['trilha', 'Trilhas', ['trilha']], ['pratica', 'Prática', ['treinar', 'labs', 'noc']],
    ['ferramentas', 'Ferramentas', ['ferramentas', 'comandos', 'pcap']], ['recursos', 'Recursos', ['recursos']], ['metodo', 'Métodos', ['metodo']],
    ['progresso', 'Progresso', ['progresso', 'conquistas']], ['sobre', 'Sobre', ['sobre']]];
  var SUBNAV = { treinar: 'Quiz e treino', labs: 'Laboratórios', noc: 'Central de Operações', ferramentas: 'Calculadoras', comandos: 'Comandos', pcap: 'Analisador PCAP', progresso: 'Meu progresso', conquistas: 'Conquistas' };
  /* trilhas independentes: rota #trilha/<slug> → linha de conteúdo */
  var TRACKS = [
    { slug: 'fundamentos', line: 'L1', nome: 'Fundamentos de Redes', cert: 'Base para qualquer certificação', cobertura: 'disponivel',
      notaCobertura: 'Conteúdo de base completo nesta trilha: oito estações com quiz, treino de subnetting e laboratórios.' },
    { slug: 'ccna', line: 'L2', nome: 'CCNA', cert: 'Cisco CCNA (exame 200-301)', cobertura: 'disponivel',
      notaCobertura: 'Conteúdo de apoio organizado pelos tópicos oficiais publicados pela Cisco. Não substitui o blueprint: confira sempre a versão vigente.' },
    { slug: 'ccnp', line: 'L3', nome: 'CCNP Enterprise', cert: 'Cisco CCNP Enterprise: exame núcleo ENCOR (350-401) e um exame de concentração',
      cobertura: 'parcial', notaCobertura: 'O ENCOR (núcleo) está coberto pelas estações desta trilha. Os exames de concentração, como o ENARSI (300-410), ainda não têm conteúdo próprio aqui: estão planejados.',
      planejado: [['ENARSI 300-410', 'Concentração de roteamento avançado e serviços. Ainda não coberta pela plataforma; alguns temas aparecem no ENCOR e na Central de Operações.']] },
    { slug: 'ccie', line: 'L4', nome: 'CCIE Enterprise Infrastructure', cert: 'Cisco CCIE Enterprise Infrastructure: exame de qualificação e laboratório prático',
      cobertura: 'parcial', notaCobertura: 'Orientação de estudo, quiz avançado e referências oficiais. A plataforma não reproduz o laboratório da prova nem cobre todo o blueprint.' }
  ];
  function trackOf(slug) { return TRACKS.filter(function (t) { return t.slug === slug; })[0] || null; }
  function trackOfLine(id) { return TRACKS.filter(function (t) { return t.line === id; })[0] || null; }
  function trackRouteOfStation(stId) { var l = LINES.filter(function (x) { return x.stations.some(function (s) { return s.id === stId; }); })[0], t = l && trackOfLine(l.id); return t ? 'trilha/' + t.slug : 'trilha'; }
  var SUBS = [['subnet', 'Subnetting'], ['calc', 'Calculadora'], ['vlsm', 'VLSM'], ['ipv6', 'IPv6'], ['quiz', 'Quiz'], ['tickets', 'Tickets']];
  var LVNAME = { 1: 'Fundamentos', 2: 'CCNA', 3: 'CCNP', 4: 'CCIE' };
  var LVINFO = { 1: 'Para quem está começando: o que é rede, endereços, switch, roteador e o básico do dia a dia.',
    2: 'Nível CCNA: VLAN, STP, OSPF, ACL, NAT, IPv6 e o troubleshooting do associado.',
    3: 'Nível CCNP (ENCOR): arquitetura, VXLAN, OSPF e BGP em profundidade, QoS, segurança e automação.',
    4: 'Nível CCIE: BGP e IGPs avançados, MPLS L3VPN, EVPN, SD-WAN, multicast, Segment Routing e depuração de provas.' };
  /* ferramentas de cada nível da aba Treinar */
  var LVTOOLS = { 1: ['subnet', 'calc', 'quiz', 'tickets'], 2: ['subnet', 'calc', 'vlsm', 'ipv6', 'quiz', 'tickets'], 3: ['quiz', 'tickets'], 4: ['quiz', 'tickets'] };
  var SUBNAME = { subnet: 'Subnetting', calc: 'Calculadora', vlsm: 'VLSM', ipv6: 'IPv6', quiz: 'Quiz', tickets: 'Tickets' };
  var TRLEVELS = { 1: [1, 2], 2: [2, 3] };
  var AUTHOR = window.AUTHOR || { name: 'Miqueias Landim', url: 'https://www.linkedin.com/in/miqueias-landim-507817291' };
  /* versão do site: aparece em Sobre e nos relatos de erro, para saber qual versão a pessoa usava */
  /* 0.6: versão, canal, formulário e repositório vêm de js/config.js, gerado por ambiente no empacotamento.
     O código não decide nada pelo endereço da página. Sem config (cópia antiga), vale o comportamento anterior. */
  var CFG = window.RR_CONFIG || {};
  var VERSAO_PADRAO = '0.6.0-rc.6';
  var VERSAO = typeof CFG.versao === 'string' && /^\d+\.\d+\.\d+(-[a-z0-9.]+)?$/.test(CFG.versao) ? CFG.versao : VERSAO_PADRAO;
  /* canal: "beta" mostra o selo discreto no topo e a seção "Versão beta" em Sobre; a produção não */
  var CANAL = typeof CFG.beta === 'boolean' ? (CFG.beta ? 'beta' : 'oficial') : (/-(rc|beta)\b/.test(VERSAO) ? 'beta' : 'oficial');
  /* formulário oficial de opinião da beta (Google Forms, 8 perguntas). Vazio: o botão não aparece (nenhum link quebrado) */
  var FORMULARIO_BETA = typeof CFG.formulario === 'string' && /^https:\/\/[^\s'"<>]+$/.test(CFG.formulario) ? CFG.formulario : '';
  var REPO = typeof CFG.repositorio === 'string' && /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/.test(CFG.repositorio) ? CFG.repositorio : 'https://github.com/miqueiaslandim/rota-das-redes';
  var LINES = window.LINES, RES = window.RES, QUIZ = window.QUIZ, TICKETS = window.TICKETS, LABS = window.LABS, CMDS = window.CMDS;

  /* ---------- utilidades ---------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v === null || v === undefined || v === false) return;
        if (k === 'class') el.className = v;
        else if (k === 'style' && typeof v === 'string') el.style.cssText = v;
        else if (k.slice(0, 2) === 'on' && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
        else el.setAttribute(k, v === true ? '' : v);
      });
    }
    for (var i = 2; i < arguments.length; i++) append(el, arguments[i]);
    return el;
  }
  function append(el, c) {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { append(el, x); }); return; }
    el.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function pct(a, b) { return b ? Math.round(100 * a / b) : 0; }
  function btn(label, onClick, cls) { return h('button', { type: 'button', class: 'btn ' + (cls || ''), onClick: onClick }, label); }

  /* A ativação por setas é imediata: todos os painéis são montados localmente. */
  function pageTabs(prefix, label, options, active, change, content, cls) {
    var panelId = prefix + '-painel';
    function select(option) {
      if (option[0] !== active) {
        change(option[0]);
        render(true);
        document.getElementById(prefix + '-aba-' + option[0]).focus();
      }
    }
    return [
      h('div', { class: 'seg' + (cls ? ' ' + cls : ''), role: 'tablist', 'aria-label': label }, options.map(function (option, i) {
        var selected = option[0] === active;
        return h('button', { type: 'button', id: prefix + '-aba-' + option[0], role: 'tab', class: 'seg-btn' + (selected ? ' on' : ''),
          'aria-selected': String(selected), 'aria-controls': panelId, tabindex: selected ? '0' : '-1',
          onClick: function () { select(option); },
          onKeydown: function (event) {
            var n = options.length, next;
            switch (event.key) {
              case 'ArrowRight': next = (i + 1) % n; break;
              case 'ArrowLeft': next = (i + n - 1) % n; break;
              case 'Home': next = 0; break;
              case 'End': next = n - 1; break;
              default: return;
            }
            event.preventDefault();
            if (next === i) return;
            select(options[next]);
          } }, option[1]);
      })),
      h('div', { role: 'tabpanel', id: panelId, 'aria-labelledby': prefix + '-aba-' + active, tabindex: '0' }, content)
    ];
  }

  /* ---------- armazenamento do progresso (js/store.js) ----------
     Todo acesso passa pelo Store: valida o que lê, guarda cópia antes de corrigir dado ruim,
     nunca grava por cima de dado ilegível sem cópia e junta o que outras abas gravaram. */
  function blank() { return { labs: {}, tickets: {}, qh: {}, trlv: {}, pcapN: 0, noc: {}, desafios: {}, trainer: { answered: 0, correct: 0, streak: 0, best: 0 }, quiz: { best: {} }, placement: null, gm: Game.blankGm() }; }
  var ID_ALIASES = {}; // { 'id-antigo': 'id-novo' } quando um lab, ticket ou pergunta for renomeado
  function safeStorage() {
    try { return window.localStorage; } catch (e) {
      var fail = function () { throw e; };
      return { getItem: fail, setItem: fail, removeItem: fail, key: fail, length: 0 };
    }
  }
  /* Saneamento com a política de revisão e de retenção do RDR (rdr.js, opcoesStore): a retenção nunca descarta a primeira
     tentativa aprovada nem as evidências da Central que valem para reconhecimentos; registros antigos sem revisão só são
     associados à r1 quando consistentes com o banco r1; registros novos sem revisão ficam com revisão indeterminada. */
  var store = Store.create(Object.assign({ storage: safeStorage(), blank: blank, aliases: ID_ALIASES },
    window.RDR ? RDR.opcoesStore({ DESAFIOS: window.RDR_DESAFIOS || null }) : {}));
  var loaded = store.load(), S = loaded.state, pstatus = loaded.status;
  Game.ensure(S);
  /* TEC-01: saldo de XP efetivamente gravado neste navegador (o cabeçalho mostra este; o que ainda não foi gravado aparece
     à parte como pendente). Em modo só memória nada é gravado. */
  var xpGravado = pstatus.mode === 'memory' ? 0 : S.gm.xp;
  function xpDoEnvelope(env) { var x = env && env.data && env.data.gm && env.data.gm.xp; return typeof x === 'number' && isFinite(x) && x >= 0 ? Math.floor(x) : null; }
  var holdingProgressLock = false, progressMutationPending = false, progressRefreshTimer;
  function refreshProgress() {
    clearTimeout(progressRefreshTimer);
    progressRefreshTimer = setTimeout(function () {
      // O quiz em curso usa a própria tentativa. Atualizar o saldo não precisa recriar suas opções.
      if (ui.tab === 'treinar' && ui.sub === 'quiz' && ui.quiz.phase === 'run') renderXp();
      else render(true);
    }, 250);
  }
  // Serializa leitura, mesclagem e gravação entre abas da mesma origem.
  function withProgressLock(action) {
    function run() {
      holdingProgressLock = true;
      try { return action(); } finally { holdingProgressLock = false; }
    }
    if (navigator.locks && typeof navigator.locks.request === 'function') {
      return navigator.locks.request('rota-das-redes:progresso', run);
    }
    return Promise.resolve().then(run);
  }
  function save(opts) {
    function write() {
      var before = pstatus;
      pstatus = store.save(S, opts);
      if (pstatus.persisted && xpGravado !== S.gm.xp) { xpGravado = S.gm.xp; renderXp(); }
      if (pstatus.changedByOthers || pstatus.persisted !== before.persisted || pstatus.mirrorFailed !== before.mirrorFailed) refreshProgress();
      return pstatus;
    }
    if (holdingProgressLock) return write();
    return withProgressLock(write).catch(function () {
      toast('Não consegui confirmar a gravação. Baixe uma cópia antes de fechar.');
    });
  }
  var persistAsked = false;
  function askPersist() { // pedido educado; o navegador pode negar e, mesmo concedido, limpar os dados do site apaga o progresso
    if (persistAsked || S.gm.xp <= 0) return; persistAsked = true;
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {}); } catch (e) { /* opcional */ }
  }
  function absorbProgress(ev) {
    var e = store.onStorage(ev);
    var g0 = store.status().epoch;
    if (e && store.absorb(S, e.env)) {
      pstatus = store.status(); Game.ensure(S);
      /* outra aba gravou: o saldo gravado é o do envelope lido (ou, numa geração nova, o estado inteiro que veio dela) */
      var xe = xpDoEnvelope(e.env); xpGravado = pstatus.epoch !== g0 ? S.gm.xp : (xe === null ? xpGravado : Math.max(xpGravado, xe));
      return true;
    }
    return false;
  }
  /* Sem Web Locks não há exclusão mútua entre abas: duas gravações simultâneas podem fazer a segunda sobrescrever a
     primeira (reproduzido: 4 de 30 rodadas no Chromium perderam uma resposta do desafio). Quando a gravação da outra
     aba chega aqui, a combinação por questão já recoloca no estado desta aba o que ela registrou; se o armazenamento
     não tem esse registro (resposta mais recente ou entrega), esta aba grava de novo. Converge porque a combinação é
     idempotente; não cobre a aba que foi fechada antes de receber o evento. */
  function desafioFaltando() {
    var cur; try { cur = store.onStorage({ key: Store.KEY_V2 }); } catch (e) { return false; }
    var env = cur && cur.env; if (!env || !env.data) return false;
    var ed = env.data.desafios || {}, falta = false;
    Object.keys(S.desafios || {}).forEach(function (rec) {
      var ts = (S.desafios[rec] && S.desafios[rec].tentativas) || {}, es = (ed[rec] && ed[rec].tentativas) || {};
      Object.keys(ts).forEach(function (id) {
        var t = ts[id], e = es[id];
        if (!e || (t.fim !== undefined && e.fim === undefined)) { falta = true; return; }
        if (t.fim === undefined && e.fim === undefined && t.at) t.at.forEach(function (x, i) { if (x > ((e.at && e.at[i]) || 0)) falta = true; });
      });
    });
    return falta;
  }
  window.addEventListener('storage', function (ev) {
    if (!absorbProgress(ev)) return;
    /* CON-02 (M5): se a tentativa do desafio em tela deixou de existir (unificada com a de outra aba), redesenha nesta
       mesma tarefa. Com o redesenho adiado, as alternativas da tentativa descartada ficavam clicáveis por 250 ms. */
    var dzv = ui.desafio;
    if (dzv && !tentativaDe(dzv.rec, dzv.id)) { clearTimeout(progressRefreshTimer); render(true); }
    else refreshProgress();
    if (desafioFaltando()) withProgressLock(function () { absorbProgress({ key: Store.KEY_V2 }); save(); });
  });

  /* ---------- recompensas: XP, avisos, confete, som ---------- */
  var actx = null;
  function sfx(kind) {
    if (!S.gm.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      var notes = { ok: [660, 880], no: [300], level: [523, 659, 784, 1046], win: [523, 659, 784] }[kind] || [], t = actx.currentTime;
      notes.forEach(function (f, i) {
        var o = actx.createOscillator(), g = actx.createGain(), st = t + i * 0.09;
        o.type = 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, st); g.gain.exponentialRampToValueAtTime(0.12, st + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, st + 0.18);
        o.connect(g); g.connect(actx.destination); o.start(st); o.stop(st + 0.2);
      });
    } catch (e) { /* sem áudio: segue sem som */ }
  }
  function toast(msg, kind) {
    var box = document.getElementById('toasts'); if (!box) return;
    var t = h('div', { class: 'toast' + (kind ? ' toast-' + kind : '') }, msg);
    box.append(t);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(function () { t.classList.add('out'); }, 2800);
    setTimeout(function () { t.remove(); }, 3200);
  }
  function confetti(n) {
    try { if (window.RRTema ? window.RRTema.movimentoReduzido() : window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return; } catch (e) { /* segue */ }
    var colors = ['var(--l1)', 'var(--l2)', 'var(--l3)', 'var(--l4)', 'var(--focus)'], box = h('div', { class: 'confetti', 'aria-hidden': 'true' });
    for (var i = 0; i < (n || 36); i++) {
      var c = h('i'); c.style.setProperty('--x', Math.round(Math.random() * 100) + '%'); c.style.setProperty('--d', (Math.random() * 0.5).toFixed(2) + 's');
      c.style.setProperty('--r', Math.round(200 + Math.random() * 500) + 'deg'); c.style.setProperty('--c', colors[i % colors.length]); box.append(c);
    }
    document.body.append(box); setTimeout(function () { box.remove(); }, 2800);
  }
  function allStations() { return LINES.reduce(function (a, l) { return a.concat(l.stations); }, []); }
  /* progresso automático: calculado do que a pessoa fez, nunca marcado à mão */
  function prog(st) { return Progress.station(S, st, QUIZ); }
  function stationDone(st) { return prog(st).done; }
  function lineLevel(st) { return { f: 1, c: 2, e: 3, x: 4 }[st.id.charAt(0)] || 1; }
  /* chamada depois de cada acerto: concede o XP da estação na primeira vez que ela passa de 80% */
  function syncStations() {
    allStations().forEach(function (st) {
      if (!stationDone(st) || S.gm.once['station:' + st.id]) return;
      var r = award(30, 'station:' + st.id, true);
      if (r) r.registered.then(function (kept) { if (kept) { toast('Estação dominada: ' + st.title + ' (+30 XP)', 'badge'); sfx('win'); confetti(30); } });
    });
  }
  function extra() {
    return { ticketsTotal: TICKETS.length, stationsDone: allStations().filter(stationDone).length,
      linesDone: LINES.filter(function (l) { return l.stations.every(stationDone); }).length };
  }
  var xpStream = 'sessao:' + (window.crypto && typeof window.crypto.randomUUID === 'function'
    ? window.crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
  /* O XP só é anunciado depois da gravação na mesma geração do progresso (QG-07). Se outra aba apagou ou
     substituiu o progresso antes desta gravação, a gravação absorve a outra geração e a atividade desta aba é
     descartada; então a aba avisa em vez de anunciar um XP que não existe. Regras, valores e ledger não mudam. */
  var avisoDescarte = null;
  function avisarDescartado() {
    var g = store.status().epoch; if (avisoDescarte === g) return; avisoDescarte = g;
    toast('O progresso foi apagado ou substituído em outra aba. Esta atividade não foi registrada.');
  }
  function xpLabel(reg, n) { return reg === 'descartado' ? 'XP não registrado' : reg === 'pendente' ? 'registrando XP…' : reg === 'naosalvo' ? 'XP ainda não salvo' : '+' + n + ' XP'; }
  /* atualiza só a etiqueta de XP já desenhada (sem recriar a tela, para não perder o foco) */
  function xpConfirmado(res, alvo, id, quandoDescartado) {
    alvo.reg = res && res.registered ? 'pendente' : 'ok';
    if (!res || !res.registered) return;
    res.registered.then(function (kept) {
      alvo.reg = kept === false ? 'descartado' : kept === true ? 'ok' : 'naosalvo';
      if (kept === false && quandoDescartado) quandoDescartado();
      var el = document.getElementById(id);
      if (el && el.__alvo === alvo) { el.textContent = xpLabel(alvo.reg, alvo.xp); el.classList.toggle('void', kept !== true); }
    });
  }
  function xpPill(alvo, id) {
    var el = h('span', { class: 'xpgain' + (alvo.reg === 'descartado' || alvo.reg === 'naosalvo' ? ' void' : ''), id: id }, xpLabel(alvo.reg, alvo.xp));
    el.__alvo = alvo; return el;
  }
  /* A chave identifica o crédito único. Eventos repetíveis acumulam no subtotal desta página. */
  function award(n, key, quiet, deferSave) {
    var before = Game.rank(S.gm.xp).level, geracao = store.status().epoch; /* geração desta aba, não a do armazenamento */
    if (!Game.creditXp(S.gm, n, key, xpStream)) return null;
    Game.touchDay(S.gm, Game.dayKey());
    var rk = Game.rank(S.gm.xp), nb = Game.newBadges(S, extra());
    var res = { xp: n, badges: nb, levelUp: rk.level > before ? rk : null };
    if (deferSave) return res;
    var gravado = save(); renderXp(); askPersist();
    /* registered: true (gravado nesta geração), false (descartado por mudança de geração), null (sem confirmação; save() já avisou) */
    res.registered = Promise.resolve(gravado).then(function (st) {
      if (store.status().epoch !== geracao) { res.discarded = true; avisarDescartado(); return false; }
      if (!st || !st.persisted) return null; /* TEC-01: sem gravação confirmada, nada de "+N XP" */
      if (!quiet && n > 0) toast('+' + n + ' XP', '');
      if (res.levelUp) { toast('Novo nível: ' + rk.name + '!', 'level'); sfx('level'); confetti(44); }
      nb.forEach(function (b) { toast('Medalha: ' + b.name, 'badge'); });
      return true;
    });
    return res;
  }
  /* Aparência: tema (sistema, claro, escuro, alto contraste) e animações. Montado uma vez; não depende da aba. */
  function renderAparencia() {
    var box = document.getElementById('aparencia'), T = window.RRTema; if (!box || !T || box.firstChild) return;
    var NOMES = { sistema: 'Seguir o aparelho', claro: 'Claro', escuro: 'Escuro', contraste: 'Alto contraste' };
    var NS = 'http://www.w3.org/2000/svg', ic = document.createElementNS(NS, 'svg'), c1 = document.createElementNS(NS, 'circle'), p1 = document.createElementNS(NS, 'path');
    ic.setAttribute('viewBox', '0 0 16 16'); ic.setAttribute('aria-hidden', 'true');
    c1.setAttribute('cx', '8'); c1.setAttribute('cy', '8'); c1.setAttribute('r', '6.5'); c1.setAttribute('fill', 'none'); c1.setAttribute('stroke', 'currentColor'); c1.setAttribute('stroke-width', '1.5');
    p1.setAttribute('d', 'M8 1.5A6.5 6.5 0 0 1 8 14.5Z'); p1.setAttribute('fill', 'currentColor'); ic.append(c1, p1);
    var mov = h('input', { type: 'checkbox', id: 'ap-mov' }); mov.checked = T.movimento() === 'reduzir';
    mov.addEventListener('change', function () { T.definirMovimento(mov.checked ? 'reduzir' : 'sistema'); });
    var det = h('details', { class: 'aparencia' },
      h('summary', { 'aria-label': 'Aparência: tema e animações' }, ic, h('span', null, 'Tema')),
      h('div', { class: 'ap-pop' },
        h('fieldset', null, h('legend', null, 'Tema'), T.TEMAS.map(function (k) {
          var r = h('input', { type: 'radio', name: 'ap-tema', id: 'ap-' + k, value: k }); r.checked = T.tema() === k;
          r.addEventListener('change', function () { T.definirTema(k); });
          return h('label', { class: 'check', for: 'ap-' + k }, r, h('span', null, NOMES[k]));
        })),
        h('label', { class: 'check', for: 'ap-mov' }, mov, h('span', null, 'Reduzir animações')),
        h('p', { class: 'muted' }, 'Fica salvo só neste navegador. "Seguir o aparelho" usa o modo claro ou escuro do sistema.')));
    det.addEventListener('keydown', function (e) { if (e.key === 'Escape' && det.open) { e.preventDefault(); det.open = false; det.querySelector('summary').focus(); } });
    det.addEventListener('focusout', function (e) { if (det.open && e.relatedTarget && !det.contains(e.relatedTarget)) det.open = false; });
    document.addEventListener('click', function (e) { if (det.open && !det.contains(e.target)) det.open = false; });
    box.append(det);
  }
  function renderXp() {
    var box = document.getElementById('xp'); if (!box) return;
    var rk = Game.rank(S.gm.xp), g = S.gm;
    /* sem aria-label: o nome acessível é o próprio texto visível (WCAG 2.5.3, rótulo no nome) mais o destino */
    var b = h('button', { type: 'button', class: 'xp-in', title: 'Nível ' + rk.level + ': abrir conquistas', onClick: function () { go('conquistas'); } },
      h('span', { class: 'xp-lv' }, 'Nv ' + rk.level), h('span', { class: 'xp-name' }, rk.name),
      h('span', { class: 'xp-bar' }, h('i', { style: 'width:' + rk.pct + '%' })),
      h('span', { class: 'xp-n' }, xpGravado + ' XP'),
      g.xp > xpGravado ? h('span', { class: 'xp-pend', title: 'XP ganho nesta página que ainda não foi salvo no navegador' }, '+' + (g.xp - xpGravado) + ' não salvo') : null,
      g.dayStreak >= 2 ? h('span', { class: 'xp-day', title: 'Dias seguidos estudando' }, g.dayStreak + ' dias') : null,
      h('span', { class: 'sr-only' }, '. Abrir conquistas'));
    box.replaceChildren(b);
  }
  function starSvg(on) {
    var NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'polygon');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); if (on) s.setAttribute('class', 'on');
    p.setAttribute('points', '12,2 15,8.6 22,9.4 16.8,14.3 18.2,21.3 12,17.8 5.8,21.3 7.2,14.3 2,9.4 9,8.6'); s.appendChild(p); return s;
  }
  function conquistas() {
    var g = S.gm, rk = Game.rank(g.xp), got = Game.BADGES.filter(function (b) { return g.badges[b.id]; }).length;
    var snd = h('input', { type: 'checkbox', id: 'snd', checked: !!g.sound });
    snd.addEventListener('change', function () { g.sound = snd.checked; save(); if (g.sound) sfx('ok'); });
    return h('section', { class: 'conq card', id: 'conq', 'aria-label': 'Suas conquistas' },
      h('h2', null, 'Suas conquistas'),
      h('div', { class: 'rankline' },
        h('p', null, h('b', null, 'Nível ' + rk.level + ' · ' + rk.name), ' · ' + g.xp + ' XP'),
        h('div', { class: 'bar' }, h('i', { style: 'width:' + rk.pct + '%' })),
        h('span', { class: 'muted' }, rk.next ? 'Faltam ' + rk.toNext + ' XP para ' + rk.nextName + '.' : 'Você chegou ao nível máximo.')),
      h('div', { class: 'stats' },
        h('div', null, h('b', null, got + '/' + Game.BADGES.length), h('span', null, 'medalhas')),
        h('div', null, h('b', null, g.days), h('span', null, 'dias de estudo')),
        h('div', null, h('b', null, g.dayStreak), h('span', null, 'dias seguidos')),
        h('div', null, h('b', null, g.bestQuizStreak), h('span', null, 'maior sequência no quiz'))),
      h('div', { class: 'badges' }, Game.BADGES.map(function (b) {
        var on = !!g.badges[b.id];
        return h('div', { class: 'bd' + (on ? ' on' : ''), title: b.desc }, h('i', { 'aria-hidden': 'true' }, on ? '✓' : '·'), h('b', null, b.name), h('span', null, (on ? 'Conquistada. ' : 'Falta: ') + b.desc));
      })),
      h('label', { class: 'check', for: 'snd', style: '--c:var(--l1)' }, snd, h('span', null, 'Sons de recompensa (desligado por padrão)')),
      h('p', { class: 'muted', style: 'font-size:0.88rem' }, 'XP e medalhas são um jogo para dar ritmo ao estudo, não uma medida de competência. Quem mede é o laboratório e a prova.'));
  }

  /* ---------- copiar ---------- */
  function doCopy(text, b, label) {
    var done = function (ok) { b.textContent = ok ? 'Copiado' : 'Selecione e copie'; setTimeout(function () { b.textContent = label; }, 1600); };
    var fallback = function () {
      try {
        var ta = h('textarea', { 'aria-hidden': 'true' });
        ta.style.cssText = 'position:fixed;left:-999px;top:0'; ta.value = text; document.body.append(ta); ta.select();
        var ok = document.execCommand('copy'); ta.remove(); done(ok);
      } catch (e) { done(false); }
    };
    try { navigator.clipboard.writeText(text).then(function () { done(true); }, fallback); } catch (e) { fallback(); }
  }
  function copyBtn(text, label) {
    label = label || 'Copiar';
    var b = h('button', { type: 'button', class: 'copy' }, label);
    b.addEventListener('click', function () { doCopy(text, b, label); });
    return b;
  }
  function codeBlock(text) { return h('div', { class: 'codewrap' }, h('pre', { class: 'code', tabindex: '0' }, text), copyBtn(text)); }

  /* ---------- estado de interface ---------- */
  var ui = {
    tab: 'inicio', arg: '', lastIn: {}, ftool: 'calc', sub: 'subnet', tl: 1, open: null, lab: null, labLv: 0, cmdQ: '', cmdCat: 'Todos',
    trainer: { level: 1, q: null, done: false, ok: null, val: '' },
    calcVal: '192.168.10.130/26', calcSplit: 0,
    vlsm: { base: '10.20.0.0/22', rows: [{ name: 'Usuários', hosts: 250 }, { name: 'Servidores', hosts: 120 }, { name: 'Wi-Fi convidados', hosts: 60 }, { name: 'Link WAN A', hosts: 2 }, { name: 'Link WAN B', hosts: 2 }] },
    v6a: '2001:0db8:0000:0000:0000:ff00:0042:8329', v6mac: '00:1A:2B:3C:4D:5E', v6p: '2001:db8:abcd:1234:5678:9abc:def0:1234', v6len: 48,
    quiz: { phase: 'setup', level: 0, count: 10, topic: '' },
    ticket: null, ticketPick: {}, ticketOrder: {}, tmsg: {}, labPick: {}, labOrder: {}, scrollTo: null
  };

  /* ---------- navegação ---------- */
  /* rota = #tela ou #tela/argumento. Só letras minúsculas, dígitos e hífen; qualquer outra coisa cai no Início.
     O argumento nunca vai para o DOM como HTML e só é usado como chave de busca em listas fixas. */
  var ROUTE_RE = /^([a-z]{2,20})(?:\/([a-z0-9-]{1,40}))?$/;
  function parseRoute() {
    var k = (location.hash || '').replace(/^#/, '');
    try { k = decodeURIComponent(k); } catch (e) { k = ''; }
    var m = ROUTE_RE.exec(k.toLowerCase());
    if (!m || !Object.prototype.hasOwnProperty.call(VIEWS, m[1])) return { tab: 'inicio', arg: '' };
    return { tab: m[1], arg: m[2] || '' };
  }
  function parseHash() { return parseRoute().tab; }
  function go(route, sub) {
    if (sub) ui.sub = sub;
    if ((location.hash || '').replace(/^#/, '') === route) { render(true); }
    else { location.hash = '#' + route; }
  }
  /* última atividade: só a rota (ex.: "noc", "trilha/ccna") e a hora, para o botão Continuar do Início. Nada pessoal. */
  var LAST_KEY = 'rota-das-redes:ultima';
  function lastActivity() {
    try { var o = JSON.parse(localStorage.getItem(LAST_KEY) || 'null'); if (o && typeof o.r === 'string' && ROUTE_RE.test(o.r) && typeof o.t === 'number' && isFinite(o.t)) return o; } catch (e) { /* sem armazenamento */ }
    return null;
  }
  function noteActivity() {
    if (ui.tab === 'inicio' || ui.tab === 'sobre') return;
    try { localStorage.setItem(LAST_KEY, JSON.stringify({ r: ui.tab + (ui.arg ? '/' + ui.arg : ''), t: Date.now() })); } catch (e) { /* sem armazenamento: o Início só não mostra Continuar */ }
  }
  window.addEventListener('hashchange', function () { var r = parseRoute(); ui.tab = r.tab; ui.arg = r.arg; noteActivity(); render(false, true); });
  $('.skip').addEventListener('click', function (event) {
    event.preventDefault();
    $('#app').focus({ preventScroll: true });
    window.scrollTo(0, 0);
  });
  /* a página é montada pelo script: ao recarregar, começa do topo (a rolagem antiga caía no meio de outro conteúdo) */
  try { if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; } catch (e) { /* navegador antigo */ }

  function groupOf(tab) { return NAV.filter(function (g) { return g[2].indexOf(tab) >= 0; })[0] || NAV[0]; }
  function renderNav() {
    var nav = $('#tabs'), cg = groupOf(ui.tab);
    ui.lastIn[cg[0]] = ui.tab;
    if (!nav.firstChild) {
      nav.append.apply(nav, NAV.map(function (g) {
        return h('button', { type: 'button', class: 'tab', onClick: function () { go(ui.lastIn[g[0]] || g[2][0]); } }, g[1]);
      }));
      nav.addEventListener('focusin', function (event) { revealNav(nav, event.target); });
      nav.addEventListener('scroll', function () { navEdges(nav); }, { passive: true });
      window.addEventListener('resize', function () { navEdges(nav); });
    }
    NAV.forEach(function (g, i) {
      var button = nav.children[i];
      if (g === cg) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
    /* em telas estreitas a barra de abas rola na horizontal: mostra a aba atual e indica que há mais abas (borda esmaecida) */
    revealNav(nav, nav.contains(document.activeElement) ? document.activeElement : nav.querySelector('[aria-current]'));
    navEdges(nav);
  }
  function revealNav(nav, button) {
    if (button && nav.scrollWidth > nav.clientWidth) {
      var nr = nav.getBoundingClientRect(), cr = button.getBoundingClientRect();
      var pad = 40; /* fora da borda esmaecida */
      if (cr.left < nr.left + pad && nav.scrollLeft > 0) nav.scrollLeft -= nr.left + pad - cr.left; else if (cr.right > nr.right - pad) nav.scrollLeft += cr.right - (nr.right - pad);
    }
  }
  function navEdges(nav) { var max = nav.scrollWidth - nav.clientWidth; nav.classList.toggle('more-l', max > 2 && nav.scrollLeft > 2); nav.classList.toggle('more-r', max > 2 && nav.scrollLeft < max - 2); }
  function updateTableScroll(box) {
    if (box.scrollWidth > box.clientWidth) {
      box.setAttribute('role', 'region');
      box.setAttribute('aria-label', box.dataset.scrollLabel);
      box.tabIndex = 0;
    } else {
      box.removeAttribute('role');
      box.removeAttribute('aria-label');
      box.removeAttribute('tabindex');
    }
  }
  var tableSizes = window.ResizeObserver ? new ResizeObserver(function (entries) {
    entries.forEach(function (entry) { updateTableScroll(entry.target.closest('[data-scroll-label]')); });
  }) : null;
  function watchTableScroll() {
    if (tableSizes) tableSizes.disconnect();
    document.querySelectorAll('[data-scroll-label]').forEach(function (box) {
      updateTableScroll(box);
      if (tableSizes) { tableSizes.observe(box); tableSizes.observe(box.firstElementChild); }
    });
  }
  if (!tableSizes) window.addEventListener('resize', watchTableScroll);

  function render(keepScroll, routeChanged) {
    var y = window.scrollY, app = $('#app'), focused = document.activeElement;
    var subnavFocus = focused && focused.matches('.subnav .subtab') ? focused.id : '';
    var contentFocus = routeChanged && app.contains(focused);
    var view;
    try { view = VIEWS[ui.tab](); }
    catch (err) { // uma tela com defeito não pode deixar o site em branco
      if (window.console) console.error('Falha ao montar a aba', ui.tab, err);
      view = h('div', { class: 'page' }, h('div', { class: 'card' }, h('h2', null, 'Esta tela não carregou'),
        h('p', null, 'Algo deu errado ao montar esta aba. Seu progresso não foi apagado. Você pode recarregar a página ou abrir outra aba.'),
        h('p', { class: 'muted' }, String(err && err.message || err)), btn('Recarregar', function () { location.reload(); }, 'primary')));
    }
    var grp = groupOf(ui.tab);
    if (grp[2].length > 1) view.prepend(h('nav', { class: 'subnav', 'aria-label': grp[1] }, grp[2].map(function (t) {
      return h('a', { href: '#' + t, id: 'subnav-' + t, class: 'subtab', 'aria-current': ui.tab === t ? 'page' : null }, SUBNAV[t]);
    })));
    app.replaceChildren(view);
    watchTableScroll();
    renderNav(); renderXp(); betaTag(); renderAparencia();
    if (keepScroll) window.scrollTo(0, y); else window.scrollTo(0, 0);
    var nextFocus = subnavFocus && document.getElementById(subnavFocus);
    if (nextFocus || contentFocus) (nextFocus || app).focus({ preventScroll: true });
    if (ui.scrollTo) { var tg = document.getElementById(ui.scrollTo); ui.scrollTo = null; if (tg) tg.scrollIntoView({ block: 'start' }); }
  }

  /* ========================================================================
     TRILHA
     ======================================================================== */
  /* ========================================================================
     INÍCIO: responde "por onde começar?" sem despejar tudo de uma vez
     ======================================================================== */
  function anyProgress() { return S.gm.xp > 0 || Object.keys(S.qh || {}).length > 0 || Object.keys(S.labs || {}).length > 0 || Object.keys(S.noc || {}).length > 0; }
  function nextStationOf(line) { return line.stations.filter(function (st) { return !stationDone(st); })[0] || null; }
  /* trilha principal: a que tem mais progresso; sem progresso, nenhuma */
  function mainTrack() {
    var best = null, bp = 0;
    LINES.forEach(function (l) { var lp = Progress.line(S, l, QUIZ); if (lp.pct > bp) { bp = lp.pct; best = l; } });
    return best;
  }
  function routeLabel(r) {
    var parts = r.split('/'), t = parts[0], a = parts[1];
    if (t === 'trilha' && a && trackOf(a)) return 'Trilha ' + trackOf(a).nome;
    var g = groupOf(t); return SUBNAV[t] || (g && g[1]) || 'Rota das Redes';
  }
  function viewInicio() {
    var page = h('div', { class: 'page home' });
    var last = lastActivity(), main = mainTrack(), nxt = main ? nextStationOf(main) : null, cont = anyProgress() && (last || nxt);
    /* lado direito do topo: quem já começou vê "continue de onde parou"; quem chega agora vê um guia de escolha */
    var side = cont ? h('section', { class: 'card home-continue', 'aria-labelledby': 'h-cont' },
        h('h2', { id: 'h-cont', class: 'h-sm' }, 'Continue de onde parou'),
        last ? h('p', null, h('b', null, 'Última atividade: '), routeLabel(last.r), ' ', h('a', { class: 'btn small', href: '#' + last.r }, 'Continuar')) : null,
        nxt ? h('p', null, h('b', null, 'Próxima atividade sugerida: '), nxt.title + ' (' + trackOfLine(main.id).nome + ') ',
          btn('Abrir estação', function () { ui.open = nxt.id; ui.scrollTo = 'sh-' + nxt.id; go(trackRouteOfStation(nxt.id)); }, 'small primary')) : null,
        h('p', { class: 'muted small' }, h('a', { href: '#progresso' }, 'Ver meu progresso completo')))
      : h('section', { class: 'card home-start', 'aria-labelledby': 'h-start' },
        h('h2', { id: 'h-start', class: 'h-sm' }, 'Por onde começar?'),
        h('ul', { class: 'home-guide' },
          h('li', null, h('span', null, 'Nunca estudou redes?'), h('a', { href: '#trilha/fundamentos' }, 'Fundamentos de Redes')),
          h('li', null, h('span', null, 'Estudando para o CCNA?'), h('a', { href: '#trilha/ccna' }, 'CCNA')),
          h('li', null, h('span', null, 'Já tem CCNA ou experiência equivalente?'), h('a', { href: '#trilha/ccnp' }, 'CCNP Enterprise')),
          h('li', null, h('span', null, 'Mirando o nível especialista?'), h('a', { href: '#trilha/ccie' }, 'CCIE Enterprise Infrastructure'))),
        h('p', { class: 'muted small' }, 'Na dúvida, o teste de nivelamento sugere um ponto de partida.'));
    page.append(h('section', { class: 'hero' },
      h('div', null,
        h('p', { class: 'eyebrow' }, 'Gratuito · em português · sem cadastro'),
        h('h1', null, 'Estude redes no seu ritmo.'),
        h('p', { class: 'lead' }, 'Quatro trilhas independentes, dos fundamentos ao nível especialista, com treino de subnetting, quiz, laboratórios com diagramas, tickets de troubleshooting e uma Central de Operações para atender incidentes numa rede simulada. Seu progresso fica salvo neste navegador.'),
        h('p', { class: 'byline' }, 'Uma iniciativa e ideia de ', h('a', { href: AUTHOR.url, target: '_blank', rel: 'noopener noreferrer' }, AUTHOR.name), ', profissional de redes, para ajudar a comunidade brasileira a crescer.'),
        h('div', { class: 'row cta' }, btn('Fazer o teste de nivelamento', startPlacement, 'primary'), btn('Treinar subnetting', function () { go('treinar', 'subnet'); }))),
      side));
    page.append(h('section', { 'aria-labelledby': 'h-trilhas' },
      h('h2', { id: 'h-trilhas', class: 'h-sm' }, 'Escolha sua trilha'),
      h('div', { class: 'home-tracks' }, TRACKS.map(function (t) {
        var l = LINES.filter(function (x) { return x.id === t.line; })[0], lp = Progress.line(S, l, QUIZ);
        var a = h('a', { class: 'home-track', href: '#trilha/' + t.slug },
          h('span', { class: 'ht-badge', 'aria-hidden': 'true' }, l.id.slice(1)),
          h('span', { class: 'ht-name' }, t.nome), h('span', { class: 'ht-who' }, l.short + ' · ' + l.tagline),
          h('span', { class: 'ht-meta' }, lp.pct + '% · ' + lp.done + '/' + lp.total + ' estações' + (t.cobertura === 'parcial' ? ' · cobertura parcial' : '')));
        a.style.setProperty('--c', l.color);
        return a;
      }))));
    page.append(h('section', { 'aria-labelledby': 'h-atalhos' },
      h('h2', { id: 'h-atalhos', class: 'h-sm' }, 'Atalhos'),
      h('ul', { class: 'home-links' },
        h('li', null, h('a', { href: '#noc' }, h('b', null, 'Central de Operações'), h('span', null, 'Atenda incidentes numa rede simulada.'))),
        h('li', null, h('a', { href: '#metodo' }, h('b', null, 'Métodos de estudo'), h('span', null, 'Bundinha na Cadeira e Fixação Ativa com IA.'))),
        h('li', null, h('a', { href: '#ferramentas' }, h('b', null, 'Ferramentas'), h('span', null, 'Calculadoras IPv4, VLSM e IPv6, comandos e PCAP.'))),
        h('li', null, h('a', { href: '#progresso' }, h('b', null, 'Meu progresso'), h('span', null, 'Nível, medalhas, trilhas e backup.'))))));
    var sn = storeNotice(); if (sn) page.append(sn);
    return page;
  }

  /* ========================================================================
     TRILHAS: visão geral (#trilha) e uma página por trilha (#trilha/<slug>)
     ======================================================================== */
  function viewTrilha() {
    var t = trackOf(ui.arg);
    if (t) return trackPage(t);
    var all = allStations();
    var done = all.filter(stationDone).length;
    var page = h('div', { class: 'page' });
    var overall = Math.round(all.reduce(function (a, st) { return a + prog(st).pct; }, 0) / all.length);
    var nextSt = all.filter(function (st) { return !stationDone(st); })[0];

    var prog_ = h('div', { class: 'card prog' },
      h('div', { class: 'prog-big' }, h('strong', null, overall + '%'), h('span', { class: 'muted' }, 'do caminho · ' + done + '/' + all.length + ' estações dominadas')),
      h('div', { class: 'bar big', role: 'progressbar', 'aria-label': 'Progresso total', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(overall) }, h('i', { style: 'width:' + overall + '%' })),
      LINES.map(function (l) {
        var lp = Progress.line(S, l, QUIZ), b = h('div', { class: 'bar' }, h('i', { style: 'width:' + lp.pct + '%' })), tr = trackOfLine(l.id);
        var row = h('a', { class: 'prog-line', href: '#trilha/' + tr.slug },
          h('span', null, tr.nome), h('span', { class: 'n' }, lp.pct + '%'), b);
        row.style.setProperty('--c', l.color);
        return row;
      }),
      nextSt ? h('p', { class: 'nextup' }, h('b', null, 'Próximo passo: '), nextSt.title, ' ', btn('Abrir', function () { ui.open = nextSt.id; ui.scrollTo = 'sh-' + nextSt.id; go(trackRouteOfStation(nextSt.id)); }, 'small primary')) : null,
      storeNotice()
    );
    page.append(h('section', { class: 'hero' },
      h('div', null,
        h('p', { class: 'eyebrow' }, 'Quatro trilhas independentes'),
        h('h1', null, 'Trilhas de estudo.'),
        h('p', { class: 'lead' }, 'Dos fundamentos ao nível especialista, cada trilha com seus objetivos, estações, quiz, laboratórios e recursos. Um mesmo conteúdo pode servir a mais de uma trilha: o progresso conta uma vez só.'),
        h('div', { class: 'row cta' }, btn('Fazer o teste de nivelamento', startPlacement, 'primary'), btn('Treinar subnetting', function () { go('treinar', 'subnet'); }))
      ), prog_));
    page.append(h('div', { class: 'tracks' }, TRACKS.map(function (tr) {
      var l = LINES.filter(function (x) { return x.id === tr.line; })[0], lp = Progress.line(S, l, QUIZ);
      var c = h('a', { class: 'track-card', href: '#trilha/' + tr.slug },
        h('span', { class: 'badge', 'aria-hidden': 'true' }, l.id.slice(1)),
        h('span', { class: 'tc-body' }, h('b', null, tr.nome), h('span', { class: 'muted' }, tr.cert), h('span', null, l.tagline),
          h('span', { class: 'tc-meta' }, lp.pct + '% · ' + lp.done + '/' + lp.total + ' estações dominadas · ' + (tr.cobertura === 'parcial' ? 'cobertura parcial' : 'disponível'))));
      c.style.setProperty('--c', l.color);
      return c;
    })));
    page.append(h('section', { class: 'status', 'aria-label': 'Situação das provas' },
      statusItem('var(--l2)', 'CCNA 200-301', 'A versão 1.1 segue vigente. A v2.0 estreia em 03/02/2027, com tópicos publicados em 20/05/2026.'),
      statusItem('var(--l3)', 'ENCOR 350-401', 'A versão 1.2 vale desde 19/03/2026: sem wireless, com Automação e IA como sexto domínio.'),
      statusItem('var(--l1)', 'Como usar', 'Estude pelo curso indicado em cada estação. A barra sobe sozinha conforme você acerta quiz, treino, laboratório e tickets. Com 80% a estação conta como dominada.')));
    return page;
  }
  function trackPage(t) {
    var l = LINES.filter(function (x) { return x.id === t.line; })[0], lv = { L1: 1, L2: 2, L3: 3, L4: 4 }[l.id];
    var lp = Progress.line(S, l, QUIZ), nxt = nextStationOf(l);
    var qs = QUIZ.filter(function (q) { return q.lv === lv; }), qok = qs.filter(function (q) { return S.qh[q.id] === 1; }).length;
    var labIds = []; l.stations.forEach(function (st) { (st.labs || []).forEach(function (id) { if (labIds.indexOf(id) < 0) labIds.push(id); }); });
    var labs = labIds.map(function (id) { return LABS.filter(function (x) { return x.id === id; })[0]; }).filter(Boolean);
    var resKeys = []; l.stations.forEach(function (st) { (st.res || []).forEach(function (k) { if (RES[k] && resKeys.indexOf(k) < 0) resKeys.push(k); }); });
    var page = h('div', { class: 'page track' });
    var head = h('header', { class: 'track-head' },
      h('a', { class: 'muted small', href: '#trilha' }, '← Todas as trilhas'),
      h('p', { class: 'eyebrow' }, l.short + ' · ' + t.cert),
      h('h1', { class: 'page-title' }, t.nome),
      h('p', { class: 'lead' }, l.tagline));
    head.style.setProperty('--c', l.color);
    page.append(head);
    page.append(h('div', { class: 'track-grid' },
      h('section', { class: 'card', 'aria-labelledby': 'tk-sobre' },
        h('h2', { id: 'tk-sobre', class: 'h-sm' }, 'Para quem é'), h('p', null, l.who),
        h('h3', { class: 'h-xs' }, 'Antes de começar'), h('p', null, l.note),
        t.slug !== 'fundamentos' ? h('p', null, h('a', { href: '#recursos/provas' }, 'Guia de provas Cisco: códigos, estrutura, preços oficiais e agendamento')) : null,
        h('h3', { class: 'h-xs' }, 'Cobertura'), h('p', null, h('span', { class: 'tagc ' + (t.cobertura === 'parcial' ? 'warn' : 'good') }, t.cobertura === 'parcial' ? 'Parcial' : 'Disponível'), ' ', t.notaCobertura),
        (t.planejado || []).map(function (x) { return h('p', null, h('span', { class: 'tagc' }, 'Planejado'), ' ', h('b', null, x[0] + ': '), x[1]); }),
        h('p', { class: 'muted small' }, 'Material de apoio independente, sem vínculo com a Cisco.')),
      h('section', { class: 'card', 'aria-labelledby': 'tk-prog' },
        h('h2', { id: 'tk-prog', class: 'h-sm' }, 'Seu progresso nesta trilha'),
        h('div', { class: 'prog-big' }, h('strong', null, lp.pct + '%'), h('span', { class: 'muted' }, lp.done + '/' + lp.total + ' estações dominadas')),
        h('div', { class: 'bar', role: 'progressbar', 'aria-label': 'Progresso da trilha ' + t.nome, 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(lp.pct) }, h('i', { style: 'width:' + lp.pct + '%' })),
        h('p', null, h('b', null, 'Quiz do nível: '), qok + ' de ' + qs.length + ' perguntas acertadas ao menos uma vez. ',
          btn('Fazer quiz do nível', function () { ui.tl = lv; ui.sub = 'quiz'; ui.quiz = { phase: 'setup', level: lv, count: 10, topic: '' }; go('treinar', 'quiz'); }, 'small')),
        nxt ? h('p', { class: 'nextup' }, h('b', null, 'Próxima atividade: '), nxt.title, ' ', btn('Abrir', function () { ui.open = nxt.id; ui.scrollTo = 'sh-' + nxt.id; render(true); }, 'small primary'))
          : h('p', { class: 'nextup' }, h('b', null, 'Todas as estações dominadas.'), ' Confirme com o quiz do nível e siga para a próxima trilha.'))));
    var sec = lineSection(l); page.append(sec);
    if (labs.length) page.append(h('section', { class: 'track-more', 'aria-labelledby': 'tk-labs' },
      h('h2', { id: 'tk-labs', class: 'h-sm' }, 'Laboratórios desta trilha'),
      h('ul', { class: 'links' }, labs.map(function (lab) { return h('li', null, h('a', { href: '#labs', onClick: function (e) { e.preventDefault(); ui.lab = lab.id; ui._scrollLab = null; ui.labLv = 0; go('labs'); } }, lab.title), h('span', { class: 'muted' }, ' · ' + (S.labs[lab.id] ? 'feito' : 'a fazer'))); }))));
    if (resKeys.length) page.append(h('section', { class: 'track-more', 'aria-labelledby': 'tk-res' },
      h('h2', { id: 'tk-res', class: 'h-sm' }, 'Referências desta trilha'),
      h('ul', { class: 'links' }, resKeys.map(function (k) { return h('li', null, extLink(RES[k])); })),
      h('p', { class: 'muted small' }, 'Cursos gratuitos organizados por nível estão em ', h('a', { href: '#recursos' }, 'Recursos'), '.')));
    return page;
  }
  function statusItem(color, title, text) { var d = h('div', null, h('b', null, title), text); d.style.setProperty('--c', color); return d; }

  function extLink(r, txt) { return h('a', { href: r.u, target: '_blank', rel: 'noopener noreferrer' }, txt || r.t); }

  /* O link leva à comunidade Café com Redes; o grupo de CCIE é um grupo dentro dela (pede-se a entrada lá). */
  function groupCta(hd) {
    var r = RES.ccieGrupo;
    return h('aside', { class: 'group-cta', 'aria-label': 'Grupo de estudos de CCIE' },
      h('div', null,
        h(hd || 'h3', null, 'Quer estudar CCIE em grupo?'),
        h('p', null, 'O grupo de estudos de CCIE fica dentro da comunidade Café com Redes, no WhatsApp. Entre na comunidade pelo link e, em "Grupos em que você pode entrar", toque em CCIE e envie o pedido. O administrador só libera quem está estudando de verdade: a solicitação é feita ao tentar entrar no grupo e depende da aprovação dele.')),
      h('a', { class: 'btn primary', href: r.u, target: '_blank', rel: 'noopener noreferrer' }, 'Entrar na comunidade Café com Redes'));
  }

  function spineCard(line) {
    var sp = window.SPINE && window.SPINE[line.id]; if (!sp) return null;
    return h('div', { class: 'spine card' },
      h('p', { class: 'eyebrow' }, sp.by),
      h('h3', null, sp.title),
      h('p', null, sp.text),
      h('ol', { class: 'spine-steps' }, sp.steps.map(function (x) { return h('li', null, h('b', null, x[0]), h('span', null, x[1])); })),
      h('div', { class: 'row' },
        h('a', { class: 'btn primary small', href: sp.link[1], target: '_blank', rel: 'noopener noreferrer' }, sp.link[0]),
        sp.link2 ? h('a', { class: 'btn small', href: sp.link2[1], target: '_blank', rel: 'noopener noreferrer' }, sp.link2[0]) : null),
      h('p', { class: 'muted spine-foot' }, sp.foot),
      sp.group ? groupCta() : null);
  }

  function lineSection(line) {
    var lp = Progress.line(S, line, QUIZ);
    var sec = h('section', { class: 'line', id: 'line-' + line.id },
      h('header', { class: 'line-head' },
        h('span', { class: 'badge', 'aria-hidden': 'true' }, line.id.slice(1)),
        h('div', null, h('h2', null, 'Linha ' + line.id.slice(1) + ' · ' + line.name), h('p', { class: 'tag' }, line.tagline)),
        h('span', { class: 'count', title: lp.done + ' de ' + lp.total + ' estações dominadas' }, lp.pct + '%')),
      h('p', { class: 'who' }, line.who),
      h('p', { class: 'note' }, line.note),
      spineCard(line),
      h('div', { class: 'stations' }, line.stations.map(function (st) { return stationEl(st); })));
    sec.style.setProperty('--c', line.color);
    return sec;
  }

  function stationEl(st) {
    var pr = prog(st), open = ui.open === st.id;
    var dot = h('span', { class: 'dot' + (pr.done ? ' done' : '') });
    dot.style.setProperty('--p', pr.pct + '%');
    var head = h('button', { type: 'button', class: 'st-head', id: 'sh-' + st.id, 'aria-expanded': String(open), 'aria-controls': 'p-' + st.id, onClick: function () { ui.open = open ? null : st.id; render(true); var e = document.getElementById('sh-' + st.id); if (e) e.focus(); } },
      h('span', { class: 'st-title' }, st.title), h('span', { class: 'st-blurb' }, st.blurb),
      h('span', { class: 'st-meta' }, pr.pct + '% · ' + (pr.done ? 'dominada' : 'em andamento') + ' · ~' + st.hours + ' h (estimativa)'),
      pr.masteryRecorded && !pr.done ? h('span', { class: 'st-meta' }, 'Domínio registrado anteriormente') : null,
      h('span', { class: 'st-bar', 'aria-hidden': 'true' }, h('i', { style: 'width:' + pr.pct + '%' })));
    return h('article', { class: 'station' }, h('div', { class: 'rail' }, dot), h('div', { class: 'st-body' }, head, open ? stationPanel(st, pr) : null));
  }

  /* abre um quiz só com as perguntas do tópico da estação, começando pelas ainda não acertadas */
  function startStationQuiz(st) {
    var pool = Progress.poolOf(st.skills || {}, QUIZ);
    if (!pool.length) return;
    var todo = shuffle(pool.filter(function (q) { return S.qh[q.id] !== 1; })), okd = shuffle(pool.filter(function (q) { return S.qh[q.id] === 1; }));
    var list = todo.concat(okd).slice(0, Math.max(5, Math.min(pool.length, 8)));
    ui.tl = lineLevel(st); ui.sub = 'quiz';
    ui.quiz = newRun('normal', ui.tl, shuffle(list).map(prep));
    ui.quiz.station = st.id; ui.quiz.before = prog(st).pct;
    go('treinar', 'quiz');
  }

  var PART_HINT = {
    q: 'Responda o quiz do tópico. Acertar perguntas diferentes enche esta parte.',
    trainer: 'Treine subnetting na aba Treinar. Cada acerto conta.',
    labs: 'Faça o laboratório e responda à pergunta de verificação no fim dele.',
    tk: 'Resolva o ticket de troubleshooting.',
    pcap: 'Analise uma captura na aba PCAP. A captura de exemplo também vale.'
  };

  function stationPanel(st, pr) {
    var pg = h('div', { class: 'sprog' },
      h('div', { class: 'sprog-top' }, h('b', null, 'Seu progresso: ' + pr.pct + '%'), h('span', { class: 'muted' }, pr.done ? 'Estação dominada (80% ou mais).' : 'Chega a 80% e a estação conta como dominada.')),
      pr.priorPct !== null && pr.priorPct !== pr.pct
        ? h('p', { class: 'muted small' }, 'Com as atividades registradas e a meta de quiz da beta 0.5.0-rc.2: ' + pr.priorPct + '%. As perguntas novas contam na meta atual.')
        : null,
      h('div', { class: 'bar', role: 'progressbar', 'aria-label': 'Progresso da estação', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(pr.pct) }, h('i', { style: 'width:' + pr.pct + '%' })),
      h('ul', { class: 'parts' }, pr.parts.map(function (p) {
        return h('li', { class: p.got >= p.need ? 'full' : '' }, h('span', { class: 'pn' }, p.label), h('span', { class: 'pv' }, p.got + '/' + p.need + ' ' + p.unit), p.got >= p.need ? null : h('span', { class: 'ph muted' }, PART_HINT[p.k]));
      })));
    var study = h('div', { class: 'study' }, h('h3', null, 'Estude por aqui'),
      st.exam ? h('p', { class: 'examtag' }, h('span', { class: 'chip' }, 'Cobre na prova'), ' ', st.exam) : null,
      h('ul', { class: 'links stl' }, (st.study || []).map(function (x) { var r = RES[x[0]]; return r ? h('li', null, extLink(r), h('span', { class: 'muted' }, x[1])) : null; })));
    var acts = h('div', { class: 'row' },
      Progress.poolOf(st.skills || {}, QUIZ).length ? btn('Praticar este tópico', function () { startStationQuiz(st); }, 'primary small') : null,
      (st.labs || []).map(function (id) {
        var lab = LABS.filter(function (l) { return l.id === id; })[0];
        return lab ? btn('Abrir: ' + lab.title, function () { ui.lab = id; ui._scrollLab = null; ui.labLv = 0; go('labs'); }, 'small') : null;
      }),
      (st.go || []).map(function (g) { return btn(g[2], function () { go(g[0], g[1] || undefined); }, 'small'); }));
    var side = h('div', { class: 'side' },
      h('div', null, h('h3', null, 'O que você deve saber explicar'), h('ul', { class: 'goals' }, st.items.map(function (t) { return h('li', null, t); }))),
      h('div', null, h('h3', null, 'Mão na massa'), h('p', null, st.lab)),
      h('div', null, h('h3', null, 'Armadilha comum'), h('p', null, st.pitfalls)),
      (st.res && st.res.length) ? h('div', null, h('h3', null, 'Para aprofundar (opcional)'),
        h('ul', { class: 'links' }, st.res.map(function (k) { var r = RES[k]; return r ? h('li', null, extLink(r)) : null; }))) : null);
    return h('div', { class: 'st-panel', id: 'p-' + st.id }, pg, study, acts, side);
  }

  /* ========================================================================
     TREINAR (contêiner)
     ======================================================================== */
  function viewTreinar() {
    /* um atalho de outra tela (ex.: trilha) pode pedir uma ferramenta que pertence a outro nível */
    if (LVTOOLS[ui.tl].indexOf(ui.sub) < 0) {
      var want = [1, 2, 3, 4].filter(function (l) { return LVTOOLS[l].indexOf(ui.sub) >= 0; })[0];
      if (ui.sub === 'quiz' || ui.sub === 'tickets') want = ui.tl;
      if (want) ui.tl = want; else ui.sub = LVTOOLS[ui.tl][0];
    }
    if (TRLEVELS[ui.tl] && TRLEVELS[ui.tl].indexOf(ui.trainer.level) < 0) { ui.trainer.level = TRLEVELS[ui.tl][0]; ui.trainer.q = null; }
    var page = h('div', { class: 'page' },
      h('h1', { class: 'page-title' }, 'Treinar'),
      h('p', { class: 'lead small' }, 'Escolha o seu nível. Cada nível tem as ferramentas e as perguntas que cabem nele.'));
    page.append(h('div', { class: 'seg lvl', role: 'group', 'aria-label': 'Nível de treino' },
      [1, 2, 3, 4].map(function (l) {
        return h('button', { type: 'button', class: 'seg-btn' + (ui.tl === l ? ' on' : ''), 'aria-pressed': String(ui.tl === l), onClick: function () {
          ui.tl = l; if (LVTOOLS[l].indexOf(ui.sub) < 0) ui.sub = LVTOOLS[l][0];
          ui.quiz = { phase: 'setup', level: l, count: ui.quiz.count || 10, topic: '' }; ui.ticket = null; render(true); } }, LVNAME[l]);
      })));
    page.append(h('p', { class: 'muted lvinfo' }, LVINFO[ui.tl]));
    if (ui.tl === 4) page.append(groupCta('h2'));
    var tool = { subnet: toolSubnet, calc: toolCalc, vlsm: toolVlsm, ipv6: toolIpv6, quiz: toolQuiz, tickets: toolTickets }[ui.sub] || toolSubnet;
    var options = LVTOOLS[ui.tl].map(function (k) { return [k, SUBNAME[k]]; });
    page.append.apply(page, pageTabs('treinar', 'Ferramentas de treino de ' + LVNAME[ui.tl], options, ui.sub, function (k) { ui.sub = k; }, tool()));
    return page;
  }

  /* ---------- treino de subnetting ---------- */
  function newQ() { var T = ui.trainer; T.q = Trainer.make(T.level); T.done = false; T.ok = null; T.val = ''; }
  function submitAnswer(val) {
    var T = ui.trainer;
    if (T.done) return;
    if (!String(val).trim()) { var f = document.getElementById('ans'); if (f) f.focus(); return; }
    T.val = val; T.ok = Trainer.check(T.q, val); T.done = true;
    S.trainer.answered++;
    if (T.ok) { S.trainer.correct++; S.trainer.streak++; S.trainer.best = Math.max(S.trainer.best, S.trainer.streak); S.trlv[T.level] = (S.trlv[T.level] || 0) + 1; } else S.trainer.streak = 0;
    var gain = Game.xpFor(T.ok ? 'trainer-correct' : 'trainer-wrong', { streak: S.trainer.streak });
    T.gain = gain; T.msg = T.ok ? Game.praise(S.trainer.streak) : Game.consolation();
    save(); var res = award(gain, null, true); T.xpInfo = { xp: gain }; xpConfirmado(res, T.xpInfo, 'trainer-xp'); syncStations(); sfx(T.ok ? 'ok' : 'no'); render(true);
    var nx = document.getElementById('next-q'); if (nx) nx.focus();
  }
  function toolSubnet() {
    var T = ui.trainer; if (!T.q) newQ();
    var q = T.q, wrap = h('div', { class: 'stack' });
    wrap.append(h('div', { class: 'seg', role: 'group', 'aria-label': 'Nível' },
      [[1, 'Nível 1 · Fundamentos'], [2, 'Nível 2 · Rede e hosts'], [3, 'Nível 3 · VLSM e sumarização']].filter(function (l) { return TRLEVELS[ui.tl].indexOf(l[0]) >= 0; }).map(function (l) {
        return h('button', { type: 'button', class: 'seg-btn' + (T.level === l[0] ? ' on' : ''), 'aria-pressed': String(T.level === l[0]), onClick: function () { T.level = l[0]; newQ(); render(true); } }, l[1]);
      })));
    var st = S.trainer;
    wrap.append(h('div', { class: 'stats' },
      h('div', null, h('b', null, st.correct + '/' + st.answered), h('span', null, 'acertos')),
      h('div', null, h('b', null, pct(st.correct, st.answered) + '%'), h('span', null, 'aproveitamento')),
      h('div', null, h('b', null, st.streak), h('span', null, 'sequência')),
      h('div', null, h('b', null, st.best), h('span', null, 'melhor sequência'))));

    var card = h('form', { class: 'card stack', novalidate: 'novalidate' }, h('p', { class: 'qprompt', id: 'qp' }, q.prompt));
    card.addEventListener('submit', function (e) { e.preventDefault(); if (T.done) { newQ(); render(true); var f = document.getElementById('ans'); if (f) f.focus(); } else if (q.kind !== 'yesno') submitAnswer($('#ans').value); });
    if (q.kind === 'yesno') {
      card.append(h('div', { class: 'ans-row' }, ['Sim', 'Não'].map(function (t) {
        return h('button', { type: 'button', class: 'btn', disabled: T.done, onClick: function () { submitAnswer(t); } }, t);
      })));
    } else {
      var inp = h('input', { id: 'ans', class: 'field', type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', placeholder: q.placeholder || '', 'aria-labelledby': 'qp', disabled: T.done });
      inp.value = T.val;
      card.append(h('div', { class: 'ans-row' }, inp, T.done ? null : h('button', { type: 'submit', class: 'btn primary' }, 'Verificar')));
    }
    if (T.done) {
      card.append(h('div', { class: 'fb ' + (T.ok ? 'ok' : 'no'), role: 'status' },
        h('strong', null, T.ok ? 'Correto.' : 'Ainda não. A resposta é ' + q.answer + '.'),
        h('p', { class: 'cons' }, T.msg),
        h('div', { class: 'reward' + (T.ok ? '' : ' no') }, xpPill(T.xpInfo || { xp: T.gain }, 'trainer-xp'), T.ok && S.trainer.streak >= 2 ? h('span', { class: 'chip streak' }, S.trainer.streak + ' seguidas') : null),
        h('pre', { class: 'explain' }, q.explain)));
      card.append(h('div', { class: 'row' }, h('button', { type: 'submit', class: 'btn primary', id: 'next-q' }, 'Próxima pergunta')));
    }
    wrap.append(card);
    wrap.append(h('div', { class: 'row' }, btn('Zerar placar', function () { S.trainer = { answered: 0, correct: 0, streak: 0, best: 0 }; save({ authoritative: ['trainer'] }); render(true); }, 'small'),
      h('span', { class: 'muted', style: 'font-size:0.85rem' }, 'Dica: no nível 2, escreva o binário no papel. No 3, comece pelo maior bloco.')));
    return wrap;
  }

  /* ---------- calculadora ---------- */
  function bitsHtml(n, prefix) {
    var s = Net.bin(n).split('.'), out = h('span', { class: 'bits' }), idx = 0;
    s.forEach(function (oct, oi) {
      var o = h('span', { class: 'oct' });
      oct.split('').forEach(function (ch) { o.append(h('span', { class: idx < prefix ? 'n' : 'h' }, ch)); idx++; });
      if (oi < 3) o.append('.');
      out.append(o);
    });
    return out;
  }
  function calcResult(text) {
    var p = Net.parseCidr(text);
    if (p.error) return h('p', { class: 'err', role: 'alert' }, p.error);
    var d = Net.describe(p.ip, p.prefix), ip = Net.intToIp;
    var rows = [
      ['Endereço informado', ip(d.ip) + '/' + d.prefix], ['Endereço de rede', ip(d.network)], ['Máscara', ip(d.mask)], ['Wildcard', ip(d.wildcard)],
      ['Broadcast', d.prefix >= 31 ? 'não há (' + (d.prefix === 31 ? 'enlace ponto a ponto, RFC 3021' : 'um único endereço') + ')' : ip(d.broadcast)],
      ['Primeiro atribuível', ip(d.first)], ['Último atribuível', ip(d.last)],
      ['Endereços no bloco', d.total.toLocaleString('pt-BR')], ['Atribuíveis a hosts', d.hosts.toLocaleString('pt-BR') + (d.prefix <= 30 ? ' (sem rede e broadcast)' : '')], ['Tipo', d.kind]
    ];
    if (d.prefix >= 31) rows.push(['Observação', d.prefix === 31 ? '/31 serve para enlace ponto a ponto (RFC 3021): os dois endereços são atribuíveis às interfaces.' : '/32 identifica um único endereço (loopback, rota de host).']);
    var tbl = h('div', { class: 'tbl-wrap', tabindex: '0', role: 'region', 'aria-label': 'Tabela: use as setas para rolar' }, h('table', { class: 'tbl' }, h('tbody', null, rows.map(function (r) { return h('tr', null, h('th', { scope: 'row' }, r[0]), h('td', { class: 'mono' }, r[1])); }))));
    var bits = h('div', { class: 'card' },
      h('div', { class: 'bits-row' }, h('b', null, 'IP'), bitsHtml(d.ip, d.prefix)),
      h('div', { class: 'bits-row' }, h('b', null, 'Máscara'), bitsHtml(d.mask, d.prefix)),
      h('div', { class: 'bits-row' }, h('b', null, 'Rede'), bitsHtml(d.network, d.prefix)),
      h('p', { class: 'legend' }, h('span', { class: 'n' }, 'Azul'), ' = bits de rede (' + d.prefix + '). Cinza = bits de host (' + (32 - d.prefix) + '). A rede é o resultado do AND entre IP e máscara.'));
    var frag = h('div', { class: 'stack' }, tbl, bits);
    // dividir em sub-redes
    var opts = [];
    for (var q = d.prefix + 1; q <= Math.min(30, d.prefix + 8); q++) opts.push(q);
    if (opts.length) {
      var sel = h('select', { id: 'split', class: 'field', style: 'max-width:200px' }, h('option', { value: '0' }, 'Não dividir'),
        opts.map(function (q) { return h('option', { value: String(q), selected: ui.calcSplit === q }, 'Dividir em /' + q); }));
      var list = h('div');
      var draw = function () {
        var q = +sel.value; ui.calcSplit = q; list.replaceChildren();
        if (!q) return;
        var count = Math.pow(2, q - d.prefix), size = Math.pow(2, 32 - q), shown = Math.min(count, 64), rws = [];
        for (var i = 0; i < shown; i++) { var s = d.network + i * size, x = Net.describe(s, q); rws.push(h('tr', null, h('td', null, String(i + 1)), h('td', { class: 'mono' }, ip(x.network) + '/' + q), h('td', { class: 'mono' }, q >= 31 ? ip(x.first) + ' a ' + ip(x.last) : ip(x.first) + ' a ' + ip(x.last)), h('td', { class: 'mono' }, ip(x.broadcast)))); }
        list.append(h('p', { class: 'muted', style: 'margin:6px 0' }, count + ' sub-redes /' + q + ' de ' + size + ' endereços cada' + (count > shown ? ' (mostrando as primeiras ' + shown + ')' : '') + '.'),
          h('div', { class: 'tbl-wrap', tabindex: '0', role: 'region', 'aria-label': 'Tabela: use as setas para rolar' }, h('table', { class: 'tbl' }, h('thead', null, h('tr', null, h('th', null, '#'), h('th', null, 'Rede'), h('th', null, 'Faixa'), h('th', null, 'Broadcast'))), h('tbody', null, rws))));
      };
      sel.addEventListener('change', draw);
      frag.append(h('div', { class: 'stack' }, h('label', { class: 'lbl', for: 'split' }, 'Dividir esta rede'), sel, list));
      draw();
    }
    return frag;
  }
  function toolCalc() {
    var out = h('div', { 'aria-live': 'polite' });
    var inp = h('input', { id: 'calc-in', class: 'field', type: 'text', autocomplete: 'off', spellcheck: 'false', 'aria-describedby': 'calc-hint', value: ui.calcVal });
    var upd = function () { ui.calcVal = inp.value; ui.calcSplit = 0; out.replaceChildren(calcResult(inp.value)); };
    inp.addEventListener('input', upd);
    var ex = ['192.168.10.130/26', '10.0.0.0/8', '172.16.5.9 255.255.240.0', '203.0.113.77/30'];
    var wrap = h('div', { class: 'stack' },
      h('div', null, h('label', { class: 'lbl', for: 'calc-in' }, 'Endereço com prefixo ou máscara'), inp,
        h('p', { class: 'muted', id: 'calc-hint', style: 'font-size:0.85rem;margin-top:6px' }, 'Aceita 192.168.1.10/26 ou 192.168.1.10 255.255.255.192.')),
      h('div', { class: 'chips' }, ex.map(function (e) { return h('button', { type: 'button', class: 'chipbtn', onClick: function () { inp.value = e; upd(); } }, e); })),
      out);
    out.append(calcResult(ui.calcVal));
    return wrap;
  }

  /* ---------- VLSM ---------- */
  function vlsmCompute() {
    var v = ui.vlsm;
    var reqs = v.rows.map(function (r, i) { return { name: (r.name || '').trim() || 'Sub-rede ' + (i + 1), hosts: Number(r.hosts) }; });
    return Net.vlsm(v.base, reqs);
  }
  function vlsmResult() {
    var res = vlsmCompute(), ip = Net.intToIp;
    if (res.error) return h('p', { class: 'err', role: 'alert' }, res.error);
    var text = 'Plano VLSM a partir de ' + ip(res.base.network) + '/' + res.base.prefix + '\n' + res.allocations.map(function (a) { return a.name + ': ' + ip(a.network) + '/' + a.prefix + '  (hosts ' + ip(a.first) + ' a ' + ip(a.last) + ', broadcast ' + ip(a.broadcast) + ')'; }).join('\n');
    var tbl = h('div', { class: 'tbl-wrap', tabindex: '0', role: 'region', 'aria-label': 'Tabela: use as setas para rolar' }, h('table', { class: 'tbl' },
      h('thead', null, h('tr', null, ['Sub-rede', 'Pedidos', 'Rede', 'Máscara', 'Faixa utilizável', 'Broadcast', 'Úteis'].map(function (t) { return h('th', null, t); }))),
      h('tbody', null, res.allocations.map(function (a) {
        return h('tr', null, h('td', null, a.name), h('td', null, String(a.requested)), h('td', { class: 'mono' }, ip(a.network) + '/' + a.prefix), h('td', { class: 'mono' }, ip(a.mask)), h('td', { class: 'mono' }, ip(a.first) + ' a ' + ip(a.last)), h('td', { class: 'mono' }, ip(a.broadcast)), h('td', null, String(a.usable)));
      }))));
    var free = res.freeCount ? 'Livre a partir de ' + ip(res.freeStart) + ' (' + res.freeCount.toLocaleString('pt-BR') + ' endereços).' : 'Não sobrou espaço na rede base.';
    return h('div', { class: 'stack' }, tbl, h('div', { class: 'row' }, h('span', { class: 'muted' }, free), copyBtn(text, 'Copiar plano')),
      h('p', { class: 'muted', style: 'font-size:0.88rem' }, 'Os blocos são alocados do maior para o menor, sempre alinhados ao seu tamanho. Links ponto a ponto podem usar /31 (RFC 3021), que economiza endereços.'));
  }
  function toolVlsm() {
    var v = ui.vlsm, out = h('div', { 'aria-live': 'polite' }), rowsBox = h('div', { class: 'stack' });
    var upd = function () { out.replaceChildren(vlsmResult()); };
    var drawRows = function () {
      rowsBox.replaceChildren(h('div', { class: 'vrow-h' }, h('span', null, 'Nome'), h('span', null, 'Hosts'), h('span')));
      v.rows.forEach(function (r, i) {
        var n = h('input', { class: 'field', type: 'text', 'aria-label': 'Nome da sub-rede ' + (i + 1), value: r.name });
        var hs = h('input', { class: 'field', type: 'number', min: '1', step: '1', inputmode: 'numeric', 'aria-label': 'Hosts da sub-rede ' + (i + 1), value: String(r.hosts) });
        n.addEventListener('input', function () { r.name = n.value; upd(); });
        hs.addEventListener('input', function () { r.hosts = hs.value; upd(); });
        rowsBox.append(h('div', { class: 'vrow' }, n, hs, h('button', { type: 'button', class: 'x', 'aria-label': 'Remover sub-rede ' + (i + 1), onClick: function () { v.rows.splice(i, 1); drawRows(); upd(); } }, '×')));
      });
    };
    var base = h('input', { id: 'vbase', class: 'field', type: 'text', autocomplete: 'off', spellcheck: 'false', value: v.base });
    base.addEventListener('input', function () { v.base = base.value; upd(); });
    var wrap = h('div', { class: 'stack' },
      h('div', null, h('label', { class: 'lbl', for: 'vbase' }, 'Rede base'), base),
      rowsBox,
      h('div', { class: 'row' }, btn('Adicionar sub-rede', function () { v.rows.push({ name: '', hosts: 10 }); drawRows(); upd(); var xs = rowsBox.querySelectorAll('.vrow'); var last = xs[xs.length - 1]; if (last) last.querySelector('input').focus(); }, 'small')),
      out);
    drawRows(); upd();
    return wrap;
  }

  /* ---------- IPv6 ---------- */
  /* aceita "endereço/prefixo" nos campos de IPv6 (é como a maioria das pessoas escreve) */
  function v6Split(v) { var m = /^\s*([^\/\s]*)\s*(?:\/\s*(\d{1,3}))?\s*$/.exec(v || ''); return m ? { addr: m[1], len: m[2] === undefined ? null : +m[2] } : { addr: v, len: null }; }
  function toolIpv6() {
    var wrap = h('div', { class: 'grid2' });
    // 1) abreviar / expandir
    var o1 = h('div', { 'aria-live': 'polite' }), i1 = h('input', { id: 'v6a', class: 'field', type: 'text', spellcheck: 'false', autocomplete: 'off', value: ui.v6a });
    var u1 = function () {
      ui.v6a = i1.value; var sp = v6Split(i1.value), g = Net.v6Parse(sp.addr), pl = sp.len === null ? '' : '/' + sp.len;
      if (g && sp.len !== null && sp.len > 128) { o1.replaceChildren(h('p', { class: 'err' }, 'O prefixo IPv6 vai de /0 a /128.')); return; }
      o1.replaceChildren(g ? h('div', { class: 'stack' }, h('div', null, h('b', null, 'Abreviado'), h('p', { class: 'mono' }, Net.v6Compress(g) + pl)), h('div', null, h('b', null, 'Expandido'), h('p', { class: 'mono', style: 'word-break:break-all' }, Net.v6Expand(g) + pl)))
        : h('p', { class: 'err' }, 'Endereço IPv6 inválido. Use grupos de 1 a 4 dígitos hexadecimais e no máximo um "::".'));
    };
    i1.addEventListener('input', u1);
    wrap.append(h('div', { class: 'card stack' }, h('h3', null, 'Abreviar e expandir'), h('label', { class: 'lbl', for: 'v6a' }, 'Endereço IPv6'), i1, o1,
      h('p', { class: 'muted', style: 'font-size:0.85rem' }, 'Regras: tire zeros à esquerda de cada grupo e troque a maior sequência de grupos zerados por "::" (uma única vez).')));
    u1();
    // 2) EUI-64
    var o2 = h('div', { 'aria-live': 'polite' }), i2 = h('input', { id: 'v6m', class: 'field', type: 'text', spellcheck: 'false', autocomplete: 'off', value: ui.v6mac });
    var u2 = function () {
      ui.v6mac = i2.value; var e = Net.eui64(i2.value);
      o2.replaceChildren(e ? h('div', { class: 'stack' }, h('div', null, h('b', null, 'Link-local gerado'), h('p', { class: 'mono' }, e.linkLocal)), h('p', { class: 'muted', style: 'font-size:0.88rem' }, 'Passos: divida o MAC ao meio, insira ff:fe no meio e inverta o 7º bit do primeiro byte (U/L), ' + e.flippedBit + '.'))
        : h('p', { class: 'err' }, 'MAC inválido. Use 12 dígitos hexadecimais, como 00:1A:2B:3C:4D:5E ou 001A.2B3C.4D5E.'));
    };
    i2.addEventListener('input', u2);
    wrap.append(h('div', { class: 'card stack' }, h('h3', null, 'EUI-64 a partir do MAC'), h('label', { class: 'lbl', for: 'v6m' }, 'Endereço MAC'), i2, o2));
    u2();
    // 3) prefixo
    var o3 = h('div', { 'aria-live': 'polite' }), i3 = h('input', { id: 'v6p', class: 'field', type: 'text', spellcheck: 'false', autocomplete: 'off', value: ui.v6p });
    var sl = h('select', { id: 'v6l', class: 'field', style: 'max-width:160px' }, [32, 48, 56, 64].map(function (l) { return h('option', { value: String(l), selected: ui.v6len === l }, '/' + l); }));
    var u3 = function () {
      var sp = v6Split(i3.value);
      if (sp.len !== null) { if ([32, 48, 56, 64].indexOf(sp.len) < 0) { o3.replaceChildren(h('p', { class: 'err' }, 'Aqui o tamanho do prefixo vem do seletor (/32, /48, /56 ou /64). Apague o "/' + sp.len + '" ou escolha um desses tamanhos.')); return; } sl.value = String(sp.len); }
      ui.v6p = i3.value; ui.v6len = +sl.value; var g = Net.v6Parse(sp.addr), len = +sl.value;
      if (!g) { o3.replaceChildren(h('p', { class: 'err' }, 'Endereço IPv6 inválido. Use grupos de 1 a 4 dígitos hexadecimais e no máximo um "::".')); return; }
      var n = Net.v6Network(g, len), subs = len < 64 ? (BigInt(2) ** BigInt(64 - len)).toLocaleString('pt-BR') : '1';
      o3.replaceChildren(h('div', { class: 'stack' }, h('div', null, h('b', null, 'Prefixo de rede'), h('p', { class: 'mono' }, Net.v6Compress(n) + '/' + len)),
        h('div', null, h('b', null, 'Sub-redes /64 dentro dele'), h('p', null, subs))));
    };
    i3.addEventListener('input', u3); sl.addEventListener('change', u3);
    wrap.append(h('div', { class: 'card stack' }, h('h3', null, 'Prefixo de rede'), h('label', { class: 'lbl', for: 'v6p' }, 'Endereço'), i3, h('label', { class: 'lbl', for: 'v6l' }, 'Tamanho do prefixo'), sl, o3));
    u3();
    return wrap;
  }

  /* ---------- quiz ---------- */
  function prep(q) { return { q: q, order: shuffle([0, 1, 2, 3]) }; }
  function newRun(mode, level, list, redeemMode) {
    return { phase: 'run', mode: mode, level: level, count: list.length, list: list, i: 0, picked: null, answers: [], streak: 0, xp: 0, last: null, badges: [], fin: 0, redeemMode: !!redeemMode };
  }
  function startQuiz(level, count, topic) {
    var pool = QUIZ.filter(function (q) { return (!level || q.lv === level) && (!topic || q.topic === topic); });
    var list = shuffle(pool).slice(0, Math.min(count, pool.length)).map(prep);
    ui.quiz = newRun('normal', level, list);
    render(true);
  }
  function startPlacement() {
    var list = [];
    [1, 2, 3].forEach(function (lv) { list = list.concat(shuffle(QUIZ.filter(function (q) { return q.lv === lv; })).slice(0, 4)); });
    ui.quiz = newRun('placement', 0, list.map(prep));
    go('treinar', 'quiz');
  }
  function toolQuiz() {
    var Q = ui.quiz;
    if (Q.phase === 'run') return quizRun();
    if (Q.phase === 'done') return quizDone();
    var wrap = h('div', { class: 'stack' }), lv = ui.tl, ct = Q.count;
    Q.level = lv;
    var lvQs = QUIZ.filter(function (q) { return q.lv === lv; }), topics = [], tcount = {};
    lvQs.forEach(function (q) { if (!tcount[q.topic]) { tcount[q.topic] = 0; topics.push(q.topic); } tcount[q.topic]++; });
    if (Q.topic && !tcount[Q.topic]) Q.topic = '';
    var pool = lvQs.filter(function (q) { return !Q.topic || q.topic === Q.topic; }).length;
    wrap.append(h('div', { class: 'card stack' },
      h('h2', { class: 'h-sm' }, 'Montar um quiz'),
      h('p', null, h('span', { class: 'chip l' + lv }, LVNAME[lv]), ' ', 'Perguntas só deste nível. Troque o nível no topo da página.'),
      h('div', null, h('p', { class: 'lbl' }, 'Assunto'),
        h('div', { class: 'seg', role: 'group', 'aria-label': 'Assunto do quiz' }, [['', 'Todos']].concat(topics.map(function (t) { return [t, t + ' (' + tcount[t] + ')']; })).map(function (l) {
          return h('button', { type: 'button', class: 'seg-btn' + ((Q.topic || '') === l[0] ? ' on' : ''), 'aria-pressed': String((Q.topic || '') === l[0]), onClick: function () { Q.topic = l[0]; render(true); } }, l[1]);
        }))),
      h('div', null, h('p', { class: 'lbl' }, 'Quantidade'),
        h('div', { class: 'seg', role: 'group', 'aria-label': 'Quantidade de perguntas' }, [5, 10, 20].map(function (n) {
          return h('button', { type: 'button', class: 'seg-btn' + (ct === n ? ' on' : ''), 'aria-pressed': String(ct === n), onClick: function () { Q.count = n; render(true); } }, String(n));
        }))),
      h('p', { class: 'muted', style: 'font-size:0.9rem' }, 'Banco com ' + pool + ' perguntas neste filtro' + (Q.topic ? ' (' + Q.topic + ')' : '') + '. Cada resposta vem com a explicação do raciocínio.' + (S.quiz.best[lv] !== undefined ? ' Seu melhor resultado neste nível: ' + S.quiz.best[lv] + '%.' : '')),
      h('div', { class: 'row' }, btn('Começar', function () { startQuiz(lv, ct, Q.topic); }, 'primary'), btn('Teste de nivelamento (12 perguntas)', startPlacement))));
    if (S.placement) wrap.append(h('p', { class: 'muted' }, 'Último nivelamento: Fundamentos ' + S.placement.pct[1] + '%, CCNA ' + S.placement.pct[2] + '%, CCNP ' + S.placement.pct[3] + '%.'));
    return wrap;
  }
  function quizRun() {
    var Q = ui.quiz, cur = Q.list[Q.i], q = cur.q, answered = Q.picked !== null;
    var wrap = h('div', { class: 'stack' });
    wrap.append(h('div', { class: 'row' }, h('strong', null, 'Pergunta ' + (Q.i + 1) + ' de ' + Q.count), h('span', { class: 'chip l' + q.lv }, LVNAME[q.lv] + ' · ' + q.topic),
      Q.mode === 'placement' ? h('span', { class: 'chip' }, 'Nivelamento') : null));
    wrap.append(h('div', { class: 'qbar', role: 'progressbar', 'aria-label': 'Progresso do quiz', 'aria-valuemin': '0', 'aria-valuemax': String(Q.count), 'aria-valuenow': String(Q.i + (answered ? 1 : 0)) }, h('i', { style: 'width:' + pct(Q.i + (answered ? 1 : 0), Q.count) + '%' })));
    var card = h('div', { class: 'card stack' }, h('p', { class: 'qprompt', id: 'qq' }, q.q), q.code ? h('pre', { class: 'code', tabindex: '0' }, q.code) : null);
    var opts = h('div', { class: 'opts', role: 'group', 'aria-labelledby': 'qq' });
    cur.order.forEach(function (oi, pos) {
      var cls = 'opt';
      if (answered) { if (oi === 0) cls += ' right'; else if (Q.picked === oi) cls += ' wrong'; }
      opts.append(h('button', { type: 'button', class: cls, disabled: answered, onClick: function () { pickAnswer(oi); } }, h('span', { class: 'k' }, 'ABCD'[pos]), h('span', null, q.opts[oi])));
    });
    card.append(opts);
    if (answered) {
      var ok = Q.picked === 0, L = Q.last || { xp: 0, msg: '' };
      if (ok) card.classList.add('celebrate');
      card.append(h('div', { class: 'fb ' + (ok ? 'ok' : 'no'), role: 'status' }, h('strong', null, ok ? 'Correto.' : 'Resposta correta: ' + q.opts[0]),
        h('p', { class: 'cons' }, L.msg),
        h('div', { class: 'reward' + (ok ? '' : ' no') }, xpPill(L, 'quiz-xp'),
          ok && Q.streak >= 2 ? h('span', { class: 'chip streak' }, Q.streak + ' seguidas') : null,
          L.redeem ? h('span', { class: 'chip streak' }, 'Redenção! +10') : null),
        q.why));
      card.append(h('div', { class: 'row' }, h('button', { type: 'button', id: 'next-q', class: 'btn primary', onClick: nextQuiz }, Q.i + 1 >= Q.count ? 'Ver resultado' : 'Próxima')));
    }
    wrap.append(card);
    wrap.append(h('div', { class: 'row' }, btn('Encerrar quiz', function () { ui.quiz = { phase: 'setup', level: ui.tl, count: Math.max(5, Q.count), topic: '' }; render(true); }, 'small')));
    return wrap;
  }
  function pickAnswer(oi) {
    var Q = ui.quiz; if (Q.picked !== null) return;
    var ok = oi === 0;
    Q.picked = oi; Q.answers.push({ q: Q.list[Q.i].q, ok: ok });
    S.qh[Q.list[Q.i].q.id] = ok ? 1 : 0;
    if (ok) { Q.streak++; S.gm.bestQuizStreak = Math.max(S.gm.bestQuizStreak, Q.streak); } else Q.streak = 0;
    var red = ok && Q.redeemMode;
    if (red) S.gm.redeemed++;
    var xp = Game.xpFor(ok ? 'quiz-correct' : 'quiz-wrong', { streak: Q.streak, redeem: red });
    Q.xp += xp; Q.last = { ok: ok, xp: xp, redeem: red, msg: ok ? Game.praise(Q.streak) : Game.consolation() };
    var res = award(xp, null, true);
    xpConfirmado(res, Q.last, 'quiz-xp', function () { Q.xp -= xp; });
    if (res) res.badges.forEach(function (b) { Q.badges.push(b.name); });
    syncStations();
    sfx(ok ? 'ok' : 'no');
    render(true); var nx = document.getElementById('next-q'); if (nx) nx.focus();
  }
  function nextQuiz() {
    var Q = ui.quiz;
    if (Q.i + 1 >= Q.count) {
      Q.phase = 'done';
      var right = Q.answers.filter(function (a) { return a.ok; }).length, p = pct(right, Q.count);
      if (Q.mode === 'placement') {
        var by = { 1: [0, 0], 2: [0, 0], 3: [0, 0] };
        Q.answers.forEach(function (a) { by[a.q.lv][1]++; if (a.ok) by[a.q.lv][0]++; });
        S.placement = { pct: { 1: pct(by[1][0], by[1][1]), 2: pct(by[2][0], by[2][1]), 3: pct(by[3][0], by[3][1]) } };
      } else { var key = Q.level; S.quiz.best[key] = Math.max(S.quiz.best[key] || 0, p); }
      Q.fin = Game.xpFor('quiz-finish', { pct: p, count: Q.count });
      if (p === 100 && Q.count >= 5) S.gm.perfect++;
      save();
      var fr = award(Q.fin, null, true);
      if (fr) fr.registered.then(function (kept) { if (kept === false) { Q.fin = 0; if (ui.quiz === Q && Q.phase === 'done') render(true); } });
      if (fr) fr.badges.forEach(function (b) { Q.badges.push(b.name); });
      if (p >= 70) { confetti(p === 100 ? 70 : 38); sfx('win'); }
    } else { Q.i++; Q.picked = null; }
    render(true); window.scrollTo(0, 0);
  }
  function quizDone() {
    var Q = ui.quiz, right = Q.answers.filter(function (a) { return a.ok; }).length, p = pct(right, Q.count);
    var wrap = h('div', { class: 'stack' });
    var nst = Game.stars(p), rk = Game.rank(S.gm.xp), tot = (Q.xp || 0) + (Q.fin || 0), starRow = h('div', { class: 'stars', role: 'img', 'aria-label': nst + ' de 3 estrelas' });
    for (var si = 0; si < 3; si++) starRow.append(starSvg(si < nst));
    var verdict = p >= 90 ? 'Excelente! Isso é nível de prova.' : p >= 70 ? 'Muito bom. Falta pouco para dominar.' : p >= 50 ? 'Bom começo. Os erros abaixo são o seu mapa de estudo.' : 'Esse resultado mostra por onde começar, e isso vale ouro. Revise os erros abaixo e tente de novo.';
    wrap.append(h('div', { class: 'card stack result' + (p >= 70 ? ' celebrate' : '') },
      starRow,
      h('div', { class: 'row' }, h('span', { class: 'score' }, right + '/' + Q.count), h('span', { class: 'muted' }, p + '% de acerto')),
      h('p', { class: 'verdict' }, verdict),
      h('p', { class: 'xpsum' }, 'XP desta rodada: ', h('b', null, '+' + tot), Q.fin ? ' (inclui bônus de conclusão de +' + Q.fin + ')' : ''),
      h('div', { class: 'rankline' },
        h('p', null, h('b', null, 'Nível ' + rk.level + ' · ' + rk.name), ' · ' + S.gm.xp + ' XP'),
        h('div', { class: 'bar' }, h('i', { style: 'width:' + rk.pct + '%' })),
        h('span', { class: 'muted' }, rk.next ? 'Faltam ' + rk.toNext + ' XP para ' + rk.nextName + '.' : 'Nível máximo.')),
      Q.badges.length ? h('div', { class: 'newbd' }, Q.badges.map(function (n) { return h('span', { class: 'chip streak' }, 'Medalha: ' + n); })) : null));
    if (Q.mode === 'placement') {
      var pc = S.placement.pct, line, color, why;
      if (pc[1] < 60) { line = 'Comece pela Linha 1 (Fundamentos).'; color = 'var(--l1)'; why = 'Fundamentos abaixo de 60%. Subnetting e switching básico primeiro.'; }
      else if (pc[2] < 60) { line = 'Vá para a Linha 2 (CCNA).'; color = 'var(--l2)'; why = 'Os fundamentos estão bons. O CCNA é o próximo degrau.'; }
      else if (pc[3] < 60) { line = 'Vá para a Linha 3 (ENCOR).'; color = 'var(--l3)'; why = 'Você vai bem no CCNA. Foque nos domínios do ENCOR.'; }
      else { line = 'Use a Linha 3 como revisão e avance para a Linha 4.'; color = 'var(--l4)'; why = 'Bom desempenho nos três níveis.'; }
      var rec = h('div', { class: 'rec' }, h('strong', null, line), h('p', null, why + ' Fundamentos ' + pc[1] + '%, CCNA ' + pc[2] + '%, CCNP ' + pc[3] + '%. Com 4 perguntas por nível é uma estimativa, não um diagnóstico.'));
      rec.style.setProperty('--c', color);
      wrap.append(rec);
    }
    var wrong = Q.answers.filter(function (a) { return !a.ok; });
    if (wrong.length) {
      wrap.append(h('h3', null, 'Para revisar (' + wrong.length + ')'));
      wrap.append(h('ul', { class: 'wlist' }, wrong.map(function (a) {
        return h('li', null, h('div', { class: 'card stack' }, h('span', { class: 'chip l' + a.q.lv }, LVNAME[a.q.lv] + ' · ' + a.q.topic), h('p', { class: 'qprompt', style: 'font-size:1.02rem' }, a.q.q),
          a.q.code ? h('pre', { class: 'code', tabindex: '0' }, a.q.code) : null, h('p', null, h('strong', null, 'Resposta: '), a.q.opts[0]), h('p', { class: 'muted' }, a.q.why)));
      })));
    } else wrap.append(h('p', null, 'Sem erros. Aumente o nível ou passe para os tickets de troubleshooting.'));
    if (Q.station) {
      var stObj = allStations().filter(function (x) { return x.id === Q.station; })[0], now = stObj ? prog(stObj).pct : 0;
      wrap.append(h('div', { class: 'rec', style: '--c:var(--l1)' }, h('strong', null, 'Estação: ' + (stObj ? stObj.title : '')),
        h('p', null, 'Progresso da estação: ' + (Q.before || 0) + '% antes, ' + now + '% agora.' + (now >= 80 ? ' Dominada!' : ' Com 80% ela conta como dominada.')),
        btn('Voltar à estação', function () { ui.open = Q.station; ui.scrollTo = 'sh-' + Q.station; ui.quiz = { phase: 'setup', level: ui.tl, count: 10, topic: '' }; go(trackRouteOfStation(Q.station)); }, 'small')));
    }
    wrap.append(h('div', { class: 'row' },
      wrong.length ? btn('Refazer só as erradas (bônus de redenção)', function () {
        var list = shuffle(wrong.map(function (a) { return a.q; })).map(prep);
        ui.quiz = newRun('normal', Q.level, list, true); render(true); window.scrollTo(0, 0);
      }, 'primary') : null,
      btn('Novo quiz', function () { ui.quiz = { phase: 'setup', level: ui.tl, count: 10, topic: '' }; render(true); }),
      Q.mode === 'placement' ? btn('Ir para a trilha', function () { go('trilha'); }) : null));
    return wrap;
  }

  /* ---------- tickets de troubleshooting ---------- */
  function toolTickets() {
    var wrap = h('div', { class: 'stack' }, h('p', { class: 'lead small' }, 'Leia a evidência como faria no equipamento: do contador para a hipótese. Só então escolha a causa. Cada ticket traz a correção.'));
    var list = h('div', { class: 'cards' }), mine = TICKETS.filter(function (t) { return t.lv === ui.tl; });
    mine.forEach(function (t) {
      var open = ui.ticket === t.id, solved = !!S.tickets[t.id];
      var head = h('button', { type: 'button', class: 'acc-h', 'aria-expanded': String(open), onClick: function () { ui.ticket = open ? null : t.id; render(true); } },
        h('strong', null, t.title), h('span', { class: 'chip l' + t.lv }, LVNAME[t.lv]), solved ? h('span', { class: 'chip done' }, 'Resolvido') : null);
      var box = h('div', { class: 'acc' }, head);
      if (open) box.append(ticketBody(t));
      list.append(box);
    });
    wrap.append(list);
    wrap.append(h('p', { class: 'muted' }, 'Resolvidos em ' + LVNAME[ui.tl] + ': ' + mine.filter(function (t) { return S.tickets[t.id]; }).length + ' de ' + mine.length + '. No total: ' + TICKETS.filter(function (t) { return S.tickets[t.id]; }).length + ' de ' + TICKETS.length + '.'));
    return wrap;
  }
  function ticketBody(t) {
    if (!ui.ticketOrder[t.id]) ui.ticketOrder[t.id] = shuffle([0, 1, 2, 3]);
    var order = ui.ticketOrder[t.id], picked = ui.ticketPick[t.id], answered = picked !== undefined;
    var body = h('div', { class: 'acc-b' }, h('p', null, h('strong', null, 'Sintoma. '), t.symptom), h('pre', { class: 'code', tabindex: '0' }, t.evidence), h('p', { class: 'qprompt', id: 'tq-' + t.id, style: 'font-size:1.05rem' }, t.q));
    var opts = h('div', { class: 'opts', role: 'group', 'aria-labelledby': 'tq-' + t.id });
    order.forEach(function (oi, pos) {
      var cls = 'opt'; if (answered) { if (oi === 0) cls += ' right'; else if (picked === oi) cls += ' wrong'; }
      opts.append(h('button', { type: 'button', class: cls, disabled: answered, onClick: function () { ui.ticketPick[t.id] = oi; ui.tmsg[t.id] = oi === 0 ? Game.praise(1) : Game.consolation(); if (oi === 0) { var firstSolve = !S.tickets[t.id]; S.tickets[t.id] = true; save(); if (firstSolve) { award(25, 'ticket:' + t.id); sfx('win'); } syncStations(); } else sfx('no'); render(true); } }, h('span', { class: 'k' }, 'ABCD'[pos]), h('span', null, t.opts[oi])));
    });
    body.append(opts);
    if (answered) {
      body.append(h('div', { class: 'fb ' + (picked === 0 ? 'ok' : 'no'), role: 'status' }, h('strong', null, picked === 0 ? 'Correto.' : 'Não era essa. A causa: ' + t.opts[0]), h('p', { class: 'cons' }, ui.tmsg[t.id] || ''), t.why));
      body.append(h('div', null, h('p', { class: 'lbl' }, 'Correção'), codeBlock(t.fix)));
      body.append(h('div', { class: 'row' }, btn('Tentar de novo', function () { delete ui.ticketPick[t.id]; ui.ticketOrder[t.id] = shuffle([0, 1, 2, 3]); render(true); }, 'small')));
    }
    return body;
  }

  /* ========================================================================
     LABS
     ======================================================================== */
  function viewLabs() {
    var page = h('div', { class: 'page' }, h('h1', { class: 'page-title' }, 'Laboratórios guiados'),
      h('p', { class: 'lead small' }, 'Cada lab traz topologia, configuração para copiar, verificação com o resultado esperado e um desafio de quebrar e consertar. Rode no Cisco Modeling Labs Free (até 5 nós, sem licença) ou no Packet Tracer, gratuito pela Networking Academy. Ajuste os nomes das interfaces ao seu simulador.'));
    page.append(h('div', { class: 'row' },
      h('a', { class: 'btn small', href: RES.cml.u, target: '_blank', rel: 'noopener noreferrer' }, 'Baixar o CML-Free'),
      h('a', { class: 'btn small', href: RES.netacad.u, target: '_blank', rel: 'noopener noreferrer' }, 'Packet Tracer na NetAcad')));
    page.append(h('div', { class: 'seg', role: 'group', 'aria-label': 'Filtrar por nível' }, [[0, 'Todos'], [1, 'Fundamentos'], [2, 'CCNA'], [3, 'CCNP']].map(function (l) {
      return h('button', { type: 'button', class: 'seg-btn' + (ui.labLv === l[0] ? ' on' : ''), 'aria-pressed': String(ui.labLv === l[0]), onClick: function () { ui.labLv = l[0]; render(true); } }, l[1]);
    })));
    var list = h('div', { class: 'cards' });
    LABS.filter(function (l) { return !ui.labLv || l.lv === ui.labLv; }).forEach(function (lab, idx) {
      var open = ui.lab === lab.id, done = !!S.labs[lab.id];
      var head = h('button', { type: 'button', class: 'acc-h', id: 'lh-' + lab.id, 'aria-expanded': String(open), onClick: function () { ui.lab = open ? null : lab.id; render(true); } },
        h('strong', null, lab.title), h('span', { class: 'chip l' + lab.lv }, LVNAME[lab.lv]), done ? h('span', { class: 'chip done' }, 'Concluído') : null, h('span', { class: 'sp' }, '~' + lab.mins + ' min'));
      var box = h('div', { class: 'acc', id: 'lab-' + lab.id }, head);
      if (open) box.append(labBody(lab));
      list.append(box);
    });
    page.append(list);
    if (ui.lab) setTimeout(function () { var e = document.getElementById('lab-' + ui.lab); if (e && ui._scrollLab !== ui.lab) { ui._scrollLab = ui.lab; e.scrollIntoView({ block: 'start' }); } }, 0);
    return page;
  }
  function topoFig(lab) {
    var T = window.TOPOS && window.TOPOS[lab.id], fig;
    var ascii = h('pre', { class: 'code', tabindex: '0' }, lab.topo);
    if (!T) return h('div', null, h('p', { class: 'lbl' }, 'Topologia'), ascii);
    fig = h('figure', { class: 'topofig' },
      h('p', { class: 'lbl' }, 'Topologia'),
      h('div', { class: 'topowrap', tabindex: '0', role: 'region', 'aria-label': 'Diagrama da topologia: use as setas para rolar' }, Topo.render(document, T)),
      h('figcaption', null, T.desc, ' ', h('span', { class: 'muted' }, 'No celular, deslize o diagrama para o lado.')),
      h('details', null, h('summary', null, 'Versão em texto (ASCII)'), ascii));
    return fig;
  }
  /* pergunta de verificação: acertar marca o laboratório como feito e sobe o progresso da trilha */
  function labCheck(lab) {
    var c = lab.check, box = h('div', { class: 'labcheck card stack', id: 'lc-' + lab.id });
    if (!c) return box;
    var done = !!S.labs[lab.id], pick = ui.labPick[lab.id];
    box.append(h('h2', null, 'Verificação do laboratório'));
    if (done && pick === undefined) {
      box.append(h('p', { class: 'fb ok', role: 'status' }, h('strong', null, 'Laboratório concluído.'), ' Você já acertou a pergunta de verificação. Pode refazer quando quiser.'));
      box.append(btn('Ver a pergunta de novo', function () { ui.labPick[lab.id] = null; render(true); }, 'small'));
      return box;
    }
    if (!ui.labOrder[lab.id]) ui.labOrder[lab.id] = shuffle([0, 1, 2, 3]);
    var answered = pick !== undefined && pick !== null;
    box.append(h('p', { class: 'muted', style: 'font-size:0.9rem' }, 'Depois de rodar o lab, responda. Acertar marca o laboratório como feito e aumenta o progresso da estação.'));
    box.append(h('p', { class: 'qprompt', id: 'lq-' + lab.id, style: 'font-size:1.05rem' }, c.q));
    var opts = h('div', { class: 'opts', role: 'group', 'aria-labelledby': 'lq-' + lab.id });
    ui.labOrder[lab.id].forEach(function (oi, pos) {
      var cls = 'opt'; if (answered) { if (oi === 0) cls += ' right'; else if (pick === oi) cls += ' wrong'; }
      opts.append(h('button', { type: 'button', class: cls, disabled: answered, onClick: function () {
        ui.labPick[lab.id] = oi;
        if (oi === 0) { var first = !S.labs[lab.id]; S.labs[lab.id] = true; save(); if (first) { award(40, 'lab:' + lab.id); sfx('win'); } syncStations(); } else sfx('no');
        render(true); var f = document.getElementById('lc-' + lab.id); if (f) f.scrollIntoView({ block: 'nearest' }); } },
      h('span', { class: 'k' }, 'ABCD'[pos]), h('span', null, c.opts[oi])));
    });
    box.append(opts);
    if (answered) {
      box.append(h('div', { class: 'fb ' + (pick === 0 ? 'ok' : 'no'), role: 'status' }, h('strong', null, pick === 0 ? 'Correto. Laboratório concluído.' : 'Ainda não. Resposta: ' + c.opts[0]), h('p', null, c.why)));
      box.append(h('div', { class: 'row' }, btn('Responder de novo', function () { ui.labPick[lab.id] = null; ui.labOrder[lab.id] = shuffle([0, 1, 2, 3]); render(true); }, 'small')));
    }
    return box;
  }
  function labBody(lab) {
    var b = h('div', { class: 'acc-b' },
      h('p', null, h('strong', null, 'Objetivo. '), lab.goal),
      h('p', { class: 'muted', style: 'font-size:0.9rem' }, 'Ferramenta: ' + lab.tool + ' · Estação da trilha: ' + lab.stations),
      topoFig(lab));
    lab.steps.forEach(function (s, i) {
      b.append(h('div', { class: 'step' }, h('h2', null, (i + 1) + '. ' + s.h, h('span', null, s.dev)), codeBlock(s.cfg), s.note ? h('p', { class: 'callout' }, s.note) : null));
    });
    b.append(h('div', null, h('p', { class: 'lbl' }, 'Verificação'),
      h('div', { class: 'tbl-wrap', tabindex: '0', role: 'region', 'aria-label': 'Tabela: use as setas para rolar' }, h('table', { class: 'tbl' }, h('thead', null, h('tr', null, h('th', null, 'Comando ou teste'), h('th', null, 'O que você deve ver'))),
        h('tbody', null, lab.verify.map(function (v) { return h('tr', null, h('td', { class: 'mono' }, v.cmd), h('td', null, v.expect)); }))))));
    b.append(h('div', { class: 'callout' }, h('strong', null, 'Desafio: quebre e conserte. '), lab.challenge));
    b.append(labCheck(lab));
    return b;
  }

  /* ========================================================================
     COMANDOS
     ======================================================================== */
  function viewComandos() {
    var cats = ['Todos'].concat(CMDS.map(function (c) { return c[0]; }).filter(function (v, i, a) { return a.indexOf(v) === i; }));
    var list = h('div', { class: 'stack', 'aria-live': 'polite' }), count = h('p', { class: 'muted' });
    var draw = function () {
      var q = ui.cmdQ.trim().toLowerCase();
      var items = CMDS.filter(function (c) { return (ui.cmdCat === 'Todos' || c[0] === ui.cmdCat) && (!q || (c[1] + ' ' + c[2]).toLowerCase().indexOf(q) !== -1); });
      count.textContent = items.length + ' comando' + (items.length === 1 ? '' : 's');
      list.replaceChildren.apply(list, items.length ? items.map(function (c) { return h('div', { class: 'cmd' }, h('code', null, c[1]), h('p', null, c[2]), copyBtn(c[1])); }) : [h('p', { class: 'muted' }, 'Nada encontrado. Tente outra palavra, como "ospf", "vlan" ou "nat".')]);
    };
    var inp = h('input', { id: 'cq', class: 'field', type: 'search', placeholder: 'Buscar: ospf, vlan, nat, mtu…', autocomplete: 'off', value: ui.cmdQ });
    inp.addEventListener('input', function () { ui.cmdQ = inp.value; draw(); });
    var chips = h('div', { class: 'chips' });
    var drawChips = function () {
      chips.replaceChildren.apply(chips, cats.map(function (c) { return h('button', { type: 'button', class: 'chipbtn', 'aria-pressed': String(ui.cmdCat === c), onClick: function () { ui.cmdCat = c; drawChips(); draw(); } }, c); }));
    };
    drawChips(); draw();
    return h('div', { class: 'page' }, h('h1', { class: 'page-title' }, 'Cartão de comandos'),
      h('p', { class: 'lead small' }, 'Comandos de IOS e IOS XE para consulta rápida. Os de verificação (show) são seguros. Use debug com cuidado e finalize com undebug all.'),
      h('div', null, h('label', { class: 'lbl', for: 'cq' }, 'Buscar'), inp), chips, count, list);
  }

  /* ========================================================================
     SOBRE
     ======================================================================== */
  /* ---------- Meu progresso: avisos, baixar, restaurar, cópias ---------- */
  function storeNotice() {
    var m = pstatus && pstatus.message, bad = pstatus && (!pstatus.persisted || pstatus.reason || pstatus.mirrorFailed);
    var nodes = [];
    if (m && bad) nodes.push(h('p', { class: 'muted', id: 'store-notice', role: 'status', style: 'font-size:0.85rem' }, m + ' ',
      pstatus.mode === 'ro' || !pstatus.persisted ? btn('Baixar progresso', downloadProgress, 'small') : null));
    var last = store.meta().lastExport, old = !last || (Date.now() - Date.parse(last)) > 30 * 86400000;
    if (S.gm.xp >= 100 && old && pstatus.mode !== 'memory' && !(m && bad))
      nodes.push(h('p', { class: 'muted', id: 'export-nudge', style: 'font-size:0.85rem' }, 'Seu progresso fica só neste navegador. Baixe uma cópia de vez em quando. ', btn('Baixar progresso', downloadProgress, 'small')));
    return nodes.length ? h('div', null, nodes) : null;
  }
  function saveFile(name, text) {
    var blob = new Blob([text], { type: 'application/json' }), u = URL.createObjectURL(blob), a = h('a', { href: u, download: name });
    document.body.append(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 2000);
  }
  function downloadProgress() {
    /* AD-C (D-04): os atendimentos da Central em andamento vão no mesmo arquivo, quando cabem no limite de 1 MB */
    var noc = window.RR_VIEWS && window.RR_VIEWS.noc, itens = noc && noc.rascunhosParaExportar ? noc.rascunhosParaExportar(store.generation()) : null;
    var ex = store.exportarComCentral(S, itens);
    saveFile('rota-das-redes-progresso-' + Game.dayKey() + '.json', ex.texto);
    store.setMeta('lastExport', new Date().toISOString());
    toast('Progresso baixado. Guarde o arquivo em um lugar seguro.');
    if (ex.fora) toast('Os atendimentos da Central em andamento não couberam no limite de 1 MB do arquivo e ficaram só neste navegador.');
  }
  function resumo(sm) { return sm.xp + ' XP · ' + sm.labs + ' labs · ' + sm.tickets + ' tickets · ' + sm.acertadas + ' perguntas acertadas · ' + sm.capturas + ' capturas · ' + (sm.incidentes || 0) + ' incidentes resolvidos'; }
  function meuProgresso() {
    var box = h('div', { class: 'card', id: 'meu-progresso' }), prev = h('div', { id: 'pg-preview' });
    var sm = Store.summary(S);
    box.append(h('p', null, h('b', null, 'Agora: '), resumo(sm)),
      h('p', { class: 'muted' }, pstatus.mode === 'rw' && pstatus.persisted ? 'Salvo neste navegador. Limpar os dados do navegador ou trocar de aparelho apaga o progresso, por isso vale baixar uma cópia de vez em quando.' : (pstatus.message || 'Não estou conseguindo salvar neste navegador.')),
      /* AD-G: sem Web Locks não há exclusão mútua entre abas; o resto continua funcionando, com o limite dito claramente */
      !(navigator.locks && typeof navigator.locks.request === 'function') ? h('p', { class: 'muted', id: 'pg-sem-locks' }, 'Este navegador não coordena gravações entre abas (Web Locks indisponível). O progresso continua sendo salvo, mas duas abas gravando ao mesmo tempo podem se sobrepor: faça os desafios finais em uma aba por vez.') : null,
      h('div', { class: 'row' }, btn('Baixar meu progresso', downloadProgress, 'small primary'),
        h('label', { class: 'btn small', for: 'pg-import-file' }, 'Restaurar de arquivo'),
        h('input', { type: 'file', id: 'pg-import-file', accept: '.json,application/json', style: 'position:absolute;left:-9999px', 'aria-label': 'Restaurar progresso de um arquivo',
          onChange: function (ev) {
            var f = ev.target.files && ev.target.files[0]; ev.target.value = ''; prev.replaceChildren(); if (!f) return;
            if (f.size > Store.MAX_IMPORT_BYTES) { prev.append(h('p', { class: 'fb no', role: 'alert' }, 'Arquivo grande demais para ser um progresso (limite de 1 MB).')); return; }
            f.text().then(function (txt) {
              var pr = store.parseImport(txt);
              if (!pr.ok) { prev.replaceChildren(h('p', { class: 'fb no', role: 'alert' }, pr.error)); return; }
              prev.replaceChildren(h('div', { class: 'card', style: 'margin-top:10px' },
                h('p', null, h('b', null, 'No arquivo' + (pr.exportedAt ? ' (' + pr.exportedAt.slice(0, 10) + ')' : '') + ': '), resumo(pr.summary)),
                h('p', null, h('b', null, 'Agora neste navegador: '), resumo(Store.summary(S))),
                pr.changes.length ? h('p', { class: 'muted' }, 'Alguns itens do arquivo eram inválidos e foram ignorados (' + pr.changes.length + ').') : null,
                pr.central ? h('p', { class: 'muted' }, 'O arquivo traz ' + Object.keys(pr.central).length + ' atendimentos em andamento da Central. Depois de restaurar, eles podem ser retomados; não contam como concluídos nem dão XP. Ao combinar, um atendimento já em andamento neste navegador no mesmo chamado é mantido.') : null,
                pr.centralInvalida ? h('p', { class: 'muted' }, 'Os atendimentos em andamento do arquivo não foram aceitos (a verificação falhou). O progresso pode ser restaurado normalmente.') : null,
                h('p', { class: 'muted' }, 'Combinar reúne o progresso e as recompensas registradas. Substituir torna o arquivo a referência para todas as abas e encerra a retomada de atendimentos da geração anterior. Uma cópia do progresso é guardada antes da gravação.'),
                h('div', { class: 'row' },
                  h('button', { type: 'button', id: 'pg-merge', class: 'btn small primary', onClick: function () { doImport(pr, 'merge'); } }, 'Combinar'),
                  h('button', { type: 'button', id: 'pg-replace', class: 'btn small', onClick: function () { doImport(pr, 'replace'); } }, 'Substituir'),
                  h('button', { type: 'button', class: 'btn small', onClick: function () { prev.replaceChildren(); } }, 'Cancelar'))));
            }, function () { prev.replaceChildren(h('p', { class: 'fb no', role: 'alert' }, 'Não consegui ler o arquivo.')); });
          } })), prev);
    /* D-12 (E7): errata do banco, para quem tem tentativas da revisão 1, e limites entre endereços e versões. Depois do
       saneamento, toda tentativa legada consistente já tem rb = 'r1'; o caso sem o campo só existe fora da aplicação. */
    var temR1 = Object.keys(S.desafios || {}).some(function (rec) { var ts = (S.desafios[rec] && S.desafios[rec].tentativas) || {};
      return Object.keys(ts).some(function (id) { return ts[id] && (ts[id].rb === undefined || ts[id].rb === 'r1'); }); });
    if (temR1) box.append(h('p', { class: 'muted', id: 'pg-errata' }, 'Errata: o banco do desafio final passou à revisão 2, com 14 questões corrigidas ou esclarecidas. As tentativas feitas antes continuam com a nota e a correção da revisão 1; tentativas novas usam a revisão 2.'));
    box.append(h('p', { class: 'muted', id: 'pg-origens' }, 'O progresso fica guardado por endereço do site: em outro endereço (por exemplo, a beta antiga ou o domínio oficial) ele começa vazio, e nada é copiado sozinho. Para levar o progresso, baixe o arquivo aqui e use “Restaurar de arquivo” no outro endereço. Versões anteriores do site mostram este progresso sem gravar; na beta 0.5, apagar o progresso ainda apaga, mas fica uma cópia “antes-de-apagar” para restaurar.'));
    var bks = store.listBackups();
    box.append(h('p', { class: 'muted', id: 'pg-rascunhos' }, 'O arquivo baixado inclui os atendimentos da Central em andamento quando cabem no limite de 1 MB. Arquivos baixados antes desta versão e as cópias de segurança abaixo não incluem atendimentos em andamento.'));
    if (bks.length) box.append(h('p', { class: 'muted' }, 'Cópias de segurança neste navegador (as 3 mais recentes):'), h('ul', { id: 'pg-backups' }, bks.map(function (b) {
      return h('li', null, b.when.replace('T', ' ').slice(0, 19) + ' UTC · ' + (b.why || 'cópia') + ' · ' + b.bytes + ' bytes ', btn('Baixar', function () { saveFile('rota-das-redes-copia-' + b.when.slice(0, 19).replace(/[:T]/g, '-') + '.txt', store.readBackup(b.key) || ''); }, 'small'));
    })));
    return box;
  }
  function doImport(pr, mode) {
    changeProgress(function (epoch) { return store.applyImport(S, pr, mode, epoch); }, function (status) {
      toast(mode === 'merge' ? 'Progresso combinado.' : 'Progresso restaurado.');
      var noc = window.RR_VIEWS && window.RR_VIEWS.noc;
      if (pr.central && noc && noc.restaurarRascunhos) {
        var rr = noc.restaurarRascunhos(pr.central, status.epoch, mode);
        if (rr.erro) toast('Os atendimentos em andamento do arquivo não puderam ser gravados neste navegador.');
        else if (rr.restaurados || rr.mantidos || rr.invalidos) toast('Atendimentos em andamento: ' + rr.restaurados + ' restaurados' + (rr.mantidos ? ', ' + rr.mantidos + ' mantidos como estavam neste navegador' : '') + (rr.invalidos ? ', ' + rr.invalidos + ' inválidos ignorados' : '') + '.');
      }
    });
  }
  function changeProgress(action, onSuccess, epoch) {
    if (progressMutationPending) return;
    progressMutationPending = true;
    epoch = epoch || pstatus.epoch;
    return withProgressLock(function () {
      var result = action(epoch);
      pstatus = result.status;
      if (result.ok && pstatus.persisted) xpGravado = S.gm.xp;
      if (result.ok) onSuccess(result.status);
      else toast(result.error);
      Game.ensure(S);
      render(true);
    }).catch(function () {
      toast('Não consegui confirmar a alteração do progresso. Confira o estado antes de tentar de novo.');
    }).finally(function () { progressMutationPending = false; });
  }

  /* ---------- beta: selo discreto e seção de opinião/relato (nada é enviado sem a pessoa agir) ---------- */
  function betaTag() {
    if (CANAL !== 'beta' || document.querySelector('.beta-tag')) return;
    var brand = document.querySelector('.topbar .brand'); if (!brand) return;
    /* o selo identifica o ambiente pela configuração (nunca pelo endereço): DEV no repositório, BETA na beta.
       A produção não tem selo. A propriedade beta continua controlando a seção de opinião e o formulário. */
    var dev = CFG.ambiente === 'desenvolvimento', nomeAmb = dev ? 'Dev: ambiente de desenvolvimento' : 'Versão beta'; /* o nome acessível contém o texto visível (WCAG 2.5.3) */
    brand.after(h('a', { class: 'beta-tag', href: '#sobre', title: nomeAmb + ' ' + VERSAO + ': dar opinião ou relatar um erro', 'aria-label': nomeAmb + ' ' + VERSAO + '. Dar opinião ou relatar um erro',
      onClick: function (e) { e.preventDefault(); ui.scrollTo = 'beta'; go('sobre'); } }, dev ? 'dev' : 'beta'));
  }
  function dadosTecnicos() {
    return 'Rota das Redes ' + VERSAO + ' (' + CANAL + ') · aba: ' + ui.tab + ' · tela: ' + window.innerWidth + 'x' + window.innerHeight + ' · navegador: ' + navigator.userAgent;
  }
  function betaSection() {
    var corpo = ['**O que aconteceu**', '', '', '**O que eu esperava**', '', '', '**Passos para repetir** (aba, chamado, comandos)', '', '',
      '**Dados técnicos** (gerados pela página; revise antes de enviar)', '- ' + dadosTecnicos()].join('\n');
    var issue = REPO + '/issues/new?title=' + encodeURIComponent('[Beta] ') + '&body=' + encodeURIComponent(corpo);
    return h('section', { class: 'card beta-box', id: 'beta', 'aria-labelledby': 'beta-h' },
      h('h2', { id: 'beta-h' }, 'Versão beta ' + VERSAO),
      h('p', null, 'Esta é uma versão de teste, aberta à comunidade antes de virar a versão oficial. Pode ter erros. O endereço da beta é separado do site oficial: o progresso de um não aparece no outro (para levar, use Baixar e Restaurar em ', h('a', { href: '#progresso' }, 'Meu progresso'), ').'),
      h('p', null, 'Sua opinião ajuda a decidir o que fica e o que muda.' + (FORMULARIO_BETA ? ' O formulário tem 8 perguntas, leva uns 3 minutos e não pede identificação.' : '')),
      h('p', { class: 'beta-actions' },
        FORMULARIO_BETA ? h('a', { class: 'btn primary', href: FORMULARIO_BETA, target: '_blank', rel: 'noopener noreferrer' }, 'Dar minha opinião') : null,
        h('a', { class: 'btn', href: issue, target: '_blank', rel: 'noopener noreferrer' }, 'Relatar um erro no GitHub'),
        (function () { var c = h('button', { type: 'button', class: 'btn' }, 'Copiar dados técnicos'); c.addEventListener('click', function () { doCopy(dadosTecnicos(), c, 'Copiar dados técnicos'); }); return c; })()),
      h('p', { class: 'muted' }, 'Sem conta no GitHub? ' + (FORMULARIO_BETA ? 'Use o formulário (há um campo para erros) ou mande' : 'Mande') + ' no grupo onde você recebeu o link, colando os dados técnicos copiados. Na Central de Operações, o botão "Reportar problema" monta o relato com o contexto do chamado. Nada é enviado automaticamente.'));
  }
  function viewSobre() {
    var link = function (r) { return h('li', null, h('a', { href: r.u, target: '_blank', rel: 'noopener noreferrer' }, r.t)); };
    return h('div', { class: 'page' }, h('div', { class: 'prose' },
      h('h1', { class: 'page-title' }, 'Sobre a Rota das Redes'),
      h('p', { class: 'lead' }, 'Um mapa de estudos de redes, gratuito e em português, para quem quer sair do zero e chegar ao nível de especialista sem pagar por isso.'),
      CANAL === 'beta' ? betaSection() : null,
      h('h2', null, 'Quem teve a ideia'),
      h('p', null, 'A Rota das Redes é uma iniciativa e ideia de ', h('a', { href: AUTHOR.url, target: '_blank', rel: 'noopener noreferrer' }, AUTHOR.name), ', ' + (AUTHOR.role || 'profissional de redes') + '. A motivação é simples: ajudar a comunidade brasileira de redes a estudar de forma efetiva, do iniciante ao avançado, sem pagar por isso.'),
      h('p', null, 'O projeto foi construído com a ajuda do Claude, da Anthropic. A ideia, a direção e a curadoria do que entra aqui são do Miqueias.'),
      h('p', null, h('a', { class: 'btn small', href: AUTHOR.url, target: '_blank', rel: 'noopener noreferrer' }, 'Conversar no LinkedIn'), ' ', h('span', { class: 'muted' }, 'Tem um curso, canal ou ferramenta que deveria estar aqui? Sugira por lá.')),
      h('h2', null, 'Como usar'),
      h('ol', null, h('li', null, 'Faça o teste de nivelamento (na aba Treinar, em Quiz) para saber por qual linha começar.'),
        h('li', null, 'Abra a estação, estude pelo curso indicado e use o botão Praticar este tópico. O progresso sobe sozinho: quiz, treino, laboratório e tickets contam, e com 80% a estação está dominada.'),
        h('li', null, 'Os laboratórios terminam com uma pergunta de verificação. Acertar marca o lab como feito. Reveja os erros do quiz.'),
        h('li', null, 'Quando uma linha estiver completa, confirme com o quiz do nível e passe para a próxima.')),
      h('h2', null, 'De onde vêm os tópicos'),
      h('p', null, 'As linhas 2 e 3 seguem os blocos de exame publicados pela Cisco. Confirme sempre a versão vigente antes de agendar uma prova.'),
      h('ul', null, link(RES.ccna), link(RES.encor), link(RES.lnet)),
      h('h2', { id: 'privacidade' }, 'Seus dados'),
      h('p', null, 'Seu conhecimento é seu. Seu progresso é seu. Seus dados também. O Rota das Redes existe para compartilhar conhecimento, não para coletar informações sobre quem aprende.'),
      h('ul', null,
        h('li', null, 'Progresso, XP, medalhas, quiz, laboratórios, atendimentos da Central e preferências ficam guardados só neste navegador (armazenamento local). Não há conta, cadastro nem servidor do projeto recebendo esses dados.'),
        h('li', null, 'Para levar o progresso a outro navegador ou endereço, use Baixar e Restaurar em ', h('a', { href: '#progresso' }, 'Meu progresso'), '. O arquivo inclui progresso, resultados concluídos e, quando cabem no limite de 1 MB, os atendimentos da Central em andamento. Preferências de aparência ficam no navegador de origem.'),
        h('li', null, 'Apagar o progresso reinicia as atividades e guarda uma cópia de segurança local quando havia dados salvos. Preferências e cópias de recuperação podem permanecer. Para remover todos os dados locais do site, feche as abas e use as configurações do navegador. Arquivos que você baixou ficam sob seu controle.'),
        h('li', null, 'O analisador PCAP, o gerador de prompts e os comentários técnicos são processados no seu navegador. Você escolhe o que copiar ou compartilhar em outro serviço.'),
        h('li', null, 'O site é hospedado por terceiros (Cloudflare Pages ou GitHub Pages). Como em qualquer site, carregar as páginas gera requisições HTTP normais, e a hospedagem pode processar dados técnicos de acesso, como endereço IP e navegador, conforme as políticas dela.'),
        h('li', null, 'O projeto não usa analytics, publicidade nem telemetria própria. Os testes automáticos conferem a ausência de envios nos fluxos que exercitam; isso não é prova formal de que nenhum dado possa sair em qualquer situação.'),
        h('li', null, 'O formulário de opinião e o relato de erros no GitHub são externos e voluntários: o que você escrever lá chega ao mantenedor e segue as regras dessas plataformas. Links externos têm políticas próprias.'),
        h('li', null, 'Não informe dados pessoais nem dados de empresa (nomes, IPs, configurações, clientes) em comentários, prompts, formulários ou relatos.')),
      h('h2', null, 'Compromissos do projeto'),
      h('ul', null, h('li', null, 'Gratuito e sem cadastro. O progresso fica só no seu navegador.'),
        h('li', null, 'Sem "dumps" de prova. As perguntas são originais e servem para treinar raciocínio, não para decorar respostas.'),
        h('li', null, 'Estimativas de horas e o nivelamento são guias, não promessas de resultado.'),
        h('li', null, 'A Linha 4 é orientação geral de estudo. O blueprint oficial do laboratório CCIE é a fonte de verdade e muda com o tempo.')),
      h('h2', null, 'Encontrou um erro?'),
      h('p', null, 'Redes é uma área em que um detalhe errado vira incidente. Se achar uma imprecisão em pergunta, laboratório ou comando, avise pelo canal onde você encontrou este projeto ou abra uma ', h('a', { href: 'https://github.com/miqueiaslandim/rota-das-redes/issues', target: '_blank', rel: 'noopener noreferrer' }, 'issue no GitHub'), '. Na Central de Operações, o botão "Reportar problema" monta o texto com o contexto do chamado para você revisar; nada é enviado automaticamente. Correções são bem-vindas e entram na próxima revisão.'),
      h('p', { class: 'muted', id: 'versao' }, 'Versão do site: ' + VERSAO + (CANAL === 'beta' ? ' (beta)' : '') + '. Última revisão do conteúdo: 02/12/2026.')));
  }

  function resetProgressBtn() {
    return btn('Apagar meu progresso neste navegador', function () {
        if (!window.__confirmReset) { window.__confirmReset = pstatus.epoch; this.textContent = 'Clique de novo para confirmar'; var b = this; setTimeout(function () { window.__confirmReset = null; b.textContent = 'Apagar meu progresso neste navegador'; }, 4000); return; }
        var selectedEpoch = window.__confirmReset;
        window.__confirmReset = null;
        changeProgress(function (epoch) { return store.reset(S, epoch); }, function (status) {
          var noc = window.RR_VIEWS && window.RR_VIEWS.noc;
          var removed = !noc || !noc.clearSaved || noc.clearSaved(status.epoch);
          ui.open = null;
          toast('Progresso redefinido. Uma cópia de recuperação ficou em Meu progresso.');
          if (removed === false) toast('O navegador não removeu os registros anteriores da Central. Eles não podem ser retomados nesta geração.');
        }, selectedEpoch);
      }, 'small');
  }

  /* ========================================================================
     MEU PROGRESSO: nível, trilhas, medalhas e backup num lugar só
     ======================================================================== */
  function viewProgresso() {
    var page = h('div', { class: 'page' }, h('h1', { class: 'page-title' }, 'Meu progresso'),
      h('p', { class: 'lead small' }, 'Tudo aqui vem do que você fez neste navegador. Participação, conclusão e desempenho são coisas diferentes: XP e medalhas medem atividade; o quiz, os laboratórios e a Central mostram o que você já pratica.'));
    var sn = storeNotice(); if (sn) page.append(sn);
    page.append(h('section', { class: 'card', 'aria-labelledby': 'pg-trilhas' }, h('h2', { id: 'pg-trilhas', class: 'h-sm' }, 'Trilhas'),
      h('div', { class: 'pg-lines' }, TRACKS.map(function (t) {
        var l = LINES.filter(function (x) { return x.id === t.line; })[0], lp = Progress.line(S, l, QUIZ);
        var row = h('a', { class: 'prog-line', href: '#trilha/' + t.slug }, h('span', null, t.nome),
          h('span', { class: 'n' }, lp.pct + '% · ' + lp.done + '/' + lp.total), h('div', { class: 'bar' }, h('i', { style: 'width:' + lp.pct + '%' })),
          lp.masteredEarlier ? h('span', { class: 'muted small' },
            lp.masteredEarlier === 1 ? '1 estação com domínio registrado anteriormente' : lp.masteredEarlier + ' estações com domínio registrado anteriormente') : null);
        row.style.setProperty('--c', l.color); return row;
      }))));
    /* por atividade: o que foi feito e o que conta, sem inventar métricas */
    var lv = [1, 2, 3, 4].map(function (n) { var qs = QUIZ.filter(function (q) { return q.lv === n; }); return [LVNAME[n], qs.filter(function (q) { return S.qh[q.id] === 1; }).length, qs.length]; });
    var incs = incidentes(), noc = S.noc || {};
    var labsFeitos = LABS.filter(function (x) { return S.labs[x.id]; }).length, tkFeitos = TICKETS.filter(function (t) { return S.tickets[t.id]; }).length;
    page.append(h('section', { class: 'card', 'aria-labelledby': 'pg-ativ' }, h('h2', { id: 'pg-ativ', class: 'h-sm' }, 'Por atividade'),
      h('div', { class: 'table-wrap', 'data-scroll-label': 'Tabela de progresso por atividade' }, h('table', { class: 'pg-table' },
        h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Atividade'), h('th', { scope: 'col' }, 'Feito'), h('th', { scope: 'col' }, 'O que conta'))),
        h('tbody', null,
          lv.map(function (x) { return h('tr', null, h('th', { scope: 'row' }, 'Quiz · ' + x[0]), h('td', null, x[1] + ' de ' + x[2]), h('td', null, 'perguntas com a última resposta certa')); }),
          h('tr', null, h('th', { scope: 'row' }, 'Treino de subnetting'), h('td', null, S.trainer.correct + ' de ' + S.trainer.answered), h('td', null, 'acertos de respondidos')),
          h('tr', null, h('th', { scope: 'row' }, 'Laboratórios'), h('td', null, labsFeitos + ' de ' + LABS.length), h('td', null, 'concluídos pela pergunta de verificação (participação)')),
          h('tr', null, h('th', { scope: 'row' }, 'Tickets'), h('td', null, tkFeitos + ' de ' + TICKETS.length), h('td', null, 'resolvidos')),
          incs.map(function (d) {
            var r = noc[d.id];
            return h('tr', null, h('th', { scope: 'row' }, 'Central · ' + d.chamado.id),
              h('td', null, r && r.n ? r.n + ' · melhor nota ' + r.sc + (r.a ? ' · às cegas ' + r.a : '') : 'não atendido'),
              h('td', null, r && r.rv ? 'Rubrica ' + r.rv : r && r.n ? 'Rubrica da nota indisponível' : 'atendimentos registrados'));
          }),
          h('tr', null, h('th', { scope: 'row' }, 'Capturas PCAP'), h('td', null, String(S.pcapN || 0)), h('td', null, 'analisadas neste navegador')))))));
    var history = incs.filter(function (d) { return noc[d.id] && noc[d.id].n; });
    if (history.length) page.append(h('section', { class: 'card', 'aria-labelledby': 'pg-noc' },
      h('h2', { id: 'pg-noc', class: 'h-sm' }, 'Histórico de atendimentos'),
      h('p', { class: 'muted small' }, 'Rubrica atual: ' + RR.SimSession.RUBRICA + '. As notas registradas conservam a rubrica disponível na ocasião.'),
      history.map(function (d) {
        var r = noc[d.id], attempts = Object.values(r.attempts || {}).sort(function (a, b) { return b.closedAt - a.closedAt; });
        var legacy = r.legacy || (attempts.length ? null : r);
        return h('details', null, h('summary', null, d.chamado.id + ' · ' + r.n + (r.n === 1 ? ' tentativa' : ' tentativas')),
          legacy && legacy.n ? h('p', { class: 'muted small' }, legacy.n + ' atendimentos no histórico agregado. Melhor nota ' + legacy.sc + (legacy.rv ? ' · Rubrica ' + legacy.rv : ' · rubrica indisponível') + '.') : null,
          attempts.length ? h('ul', null, attempts.map(function (a) {
            return h('li', null, new Date(a.closedAt).toLocaleString('pt-BR') + ' · ' + a.score + '/100 · Rubrica ' + a.rubric + ' · ' + RR.SimSession.STATUS[a.outcome]);
          })) : null);
      })));
    var rdr = window.RDR ? RDR.CATALOGO.map(function (r) { return RDR.avaliar(r, rdrCtx()); }) : [];
    page.append(h('section', { class: 'card', 'aria-labelledby': 'pg-conq' }, h('h2', { id: 'pg-conq', class: 'h-sm' }, 'Conquistas'),
      h('p', null, 'Nível ' + Game.rank(S.gm.xp).level + ' · ' + S.gm.xp + ' XP · ' + Game.BADGES.filter(function (b) { return S.gm.badges[b.id]; }).length + ' de ' + Game.BADGES.length + ' medalhas · reconhecimentos RDR obtidos (critérios v' + (window.RDR ? RDR.VERSAO_CRITERIOS : '') + '): ' + rdr.filter(function (x) { return x.elegivel; }).length + ' de ' + rdr.length + '.'),
      h('a', { class: 'btn small', href: '#conquistas' }, 'Abrir conquistas')));
    page.append(h('section', { 'aria-labelledby': 'pg-backup' }, h('h2', { id: 'pg-backup', class: 'h-sm' }, 'Backup e restauração'), meuProgresso(), resetProgressBtn()));
    return page;
  }

  /* ========================================================================
     CONQUISTAS: reconhecimentos RDR (critérios públicos e versionados) e medalhas
     ======================================================================== */
  function incidentes() { return (window.RR && RR.SimIncidents && RR.SimIncidents.list) || []; }
  function rdrCtx() {
    return { S: S, QUIZ: QUIZ, LINES: LINES, TICKETS: TICKETS, INCIDENTES: incidentes().map(function (d) { return d.id; }),
      DESAFIOS: window.RDR_DESAFIOS || null, estacaoDominada: function (st) { return stationDone(st); } };
  }
  function cfg() { return window.RR_CONFIG || {}; }
  function urlCriterios(id) { var u = cfg().urlPublica; return /^https:\/\/[^\s]+$/.test(u || '') ? u.replace(/\/+$/, '') + '/#conquistas/' + id : ''; }
  function rdrEmblema(rec, small) {
    var e = h('span', { class: 'rdr-emb' + (small ? ' sm' : ''), 'aria-hidden': 'true' }, h('b', null, rec.sigla.replace('RDR-', '')), h('i', null, 'RDR'));
    e.style.setProperty('--c', rec.cor); e.style.setProperty('--cd', rec.corEscura); return e;
  }
  function viewConquistas() {
    if (window.RDR && RDR.get(ui.arg)) return rdrPage(RDR.get(ui.arg));
    var page = h('div', { class: 'page' }, h('h1', { class: 'page-title' }, 'Conquistas'),
      h('p', { class: 'lead small' }, 'Reconhecimentos RDR têm critérios públicos, calculados a partir do que você praticou. Medalhas e XP são o jogo que dá ritmo ao estudo. Nenhum deles é certificação.'));
    if (window.RDR) {
      page.append(h('section', { 'aria-labelledby': 'cq-rdr' }, h('h2', { id: 'cq-rdr', class: 'h-sm' }, 'Reconhecimentos RDR'),
        h('div', { class: 'rdr-grid' }, RDR.CATALOGO.map(function (rec) {
          var a = RDR.avaliar(rec, rdrCtx());
          var card = h('a', { class: 'rdr-card', href: '#conquistas/' + rec.id },
            rdrEmblema(rec, true),
            h('span', { class: 'rdr-txt' }, h('b', null, rec.sigla + ' · ' + rec.nome), h('span', { class: 'muted' }, rec.resumo),
              h('span', { class: 'rdr-st' }, h('span', { class: 'tagc' + (a.elegivel ? ' good' : '') }, rdrEstadoCurto(a)),
                h('span', { class: 'bar', role: 'progressbar', 'aria-label': 'Preparação para o ' + rec.sigla + ' (pré-requisitos)', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(a.pct) }, h('i', { style: 'width:' + a.pct + '%' })))));
          card.style.setProperty('--c', rec.cor); return card;
        })),
        h('p', { class: 'muted small' }, RDR.AVISO)));
    }
    page.append(conquistas());
    return page;
  }
  function rdrPage(rec) {
    var a = RDR.avaliar(rec, rdrCtx()), tr = rec.trilha ? trackOf(rec.trilha) : null, usaCentral = rec.criterios.some(function (c) { return c.tipo === 'central' || c.tipo === 'cegas'; });
    var page = h('div', { class: 'page' });
    /* CON-02: a tentativa que esta aba acabou de iniciar foi unificada com a que outra aba iniciou no mesmo instante
       (store.mergeDesafio, mesma geração): segue a mesma prova, com o aviso já usado na retomada. */
    var dz = ui.desafio;
    if (dz && dz.rec === rec.id && dz.ger && dz.ger === store.status().epoch && a.desafio.aberta && a.desafio.aberta.id !== dz.id && !tentativaDe(rec.id, dz.id)) {
      var ta = a.desafio.aberta.t, pa = ta.resp.indexOf(-1);
      /* o aviso pendente (por exemplo, a recusa de uma resposta dada na tentativa descartada) continua visível */
      ui.desafio = { rec: rec.id, id: a.desafio.aberta.id, i: pa < 0 ? ta.ids.length - 1 : pa, msg: dz.msg || '', focus: 'dq', ger: dz.ger };
      toast('Já havia uma tentativa em andamento (aberta em outra aba). Continuando a mesma prova.');
    }
    page.append(h('header', { class: 'rdr-head' }, rdrEmblema(rec),
      h('div', null, h('a', { class: 'muted small', href: '#conquistas' }, '← Todas as conquistas'),
        h('p', { class: 'eyebrow' }, 'Reconhecimento educacional · critérios v' + RDR.VERSAO_CRITERIOS + ', vigentes desde ' + RDR.VIGENCIA.split('-').reverse().join('/')),
        h('h1', { class: 'page-title' }, rec.sigla + ' · ' + rec.nome), h('p', { class: 'lead small' }, rec.resumo))));
    if (ui.desafio && ui.desafio.rec === rec.id && a.desafio.aberta && a.desafio.aberta.id === ui.desafio.id) { page.append(desafioRun(rec, a)); return page; }
    /* a tentativa sumiu (apagada ou substituída em outra aba) ou foi encerrada: mostra o aviso pendente na página */
    var aviso = ui.desafio && ui.desafio.rec === rec.id ? ui.desafio.msg : ''; if (ui.desafio && ui.desafio.rec === rec.id) ui.desafio = null;
    if (aviso) page.append(h('p', { class: 'fb no', role: 'alert' }, aviso));
    page.append(desafioBox(rec, a));
    page.append(h('section', { class: 'card', 'aria-labelledby': 'rdr-crit' }, h('h2', { id: 'rdr-crit', class: 'h-sm' }, 'Pré-requisitos de preparação'),
      h('p', { class: 'muted small' }, 'São os critérios da versão 1.1. Cumpri-los libera o desafio final; sozinhos, não dão o reconhecimento.'),
      h('ul', { class: 'rdr-crit' }, a.criterios.map(function (c) {
        return h('li', { class: c.ok ? 'ok' : '' }, h('span', { class: 'tagc ' + (c.ok ? 'good' : '') }, c.ok ? 'Cumprido' : 'Pendente'), ' ', c.texto,
          h('span', { class: 'muted' }, ' · neste navegador: ' + c.atual + ' de ' + c.meta + (c.unidade ? ' ' + c.unidade : '')));
      })),
      tr ? h('p', null, 'Onde praticar: ', h('a', { href: '#trilha/' + tr.slug }, 'trilha ' + tr.nome), usaCentral ? [' e ', h('a', { href: '#noc' }, 'Central de Operações')] : null, '.')
        : h('p', null, 'Onde praticar: ', h('a', { href: '#noc' }, 'Central de Operações'), ', ', h('a', { href: '#treinar' }, 'tickets'), ' e ', h('a', { href: '#pcap' }, 'analisador PCAP'), '.'),
      h('p', { class: 'muted small' }, 'Os critérios são públicos e podem mudar em versões futuras; a versão fica registrada. XP sozinho nunca basta.'),
      h('p', { class: 'muted small' }, 'Histórico: ' + RDR.HISTORICO.map(function (x) { return 'v' + x.versao + ' (desde ' + x.vigencia.split('-').reverse().join('/') + '): ' + x.resumo; }).join(' '))));
    page.append(h('section', { class: 'card rdr-aviso', 'aria-labelledby': 'rdr-av' }, h('h2', { id: 'rdr-av', class: 'h-sm' }, 'O que este reconhecimento é, e o que não é'),
      h('p', null, RDR.AVISO),
      h('p', { class: 'muted small' }, 'Os critérios atuais da Central exigem evidência de uma única tentativa. Totais anteriores continuam no histórico, mas não informam o que aconteceu em cada tentativa. Selos já baixados mantêm a versão indicada no arquivo.'),
      h('p', { class: 'muted small' }, 'Quem tem acesso ao navegador pode alterar o progresso guardado nele, inclusive ler as respostas no código ou editar um backup. Por isso o selo é um registro pessoal de estudo, não um comprovante para terceiros. Não há supervisão nem verificação de identidade.'),
      h('p', { class: 'muted small' }, 'Selos baixados antes de 05/12/2026 indicam a versão 1.1 e continuam como estão; este site não altera arquivos que você já baixou. O progresso antigo não registrava a data de obtenção, então ela não é exibida.')));
    page.append(a.elegivel ? rdrGerar(rec) : h('section', { class: 'card', 'aria-labelledby': 'rdr-pend' }, h('h2', { id: 'rdr-pend', class: 'h-sm' }, 'Selo'),
      h('p', null, 'O selo fica disponível quando os pré-requisitos estiverem cumpridos e o desafio final aprovado, neste navegador. ' +
        (a.preRequisitos ? 'Pré-requisitos cumpridos.' : (a.total - a.cumpridos === 1 ? 'Falta 1 pré-requisito.' : 'Faltam ' + (a.total - a.cumpridos) + ' pré-requisitos.')) + (a.desafio.aprovada ? ' Desafio final aprovado.' : ' Desafio final ainda não aprovado.'))));
    return page;
  }

  /* ---------- desafio final RDR (critérios v1.2) ----------
     Questões: as do banco do reconhecimento (js/data-desafios.js), sem dicas nem gabarito durante a tentativa, sem XP.
     Cada resposta é gravada na tentativa (recarregar retoma a mesma prova); a correção é recalculada por rdr.js.
     RDR-NT: atendimento na Central iniciado como desafio final, em modo avaliação. */
  var ESTADOS = { preparacao: 'Em preparação', disponivel: 'Desafio final disponível', iniciado: 'Desafio final iniciado',
    'nao-aprovado': 'Desafio final não aprovado', aprovado: 'Desafio final aprovado', obtido: 'Reconhecimento obtido' };
  function rdrEstadoCurto(a) { return a.estado === 'preparacao' ? 'Preparação: ' + a.cumpridos + ' de ' + a.total + ' pré-requisitos' : ESTADOS[a.estado]; }
  function novoIdTentativa() {
    return 'dsf-' + (window.crypto && window.crypto.randomUUID ? window.crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
  }
  function stTitulo(id) { var t = ''; LINES.forEach(function (l) { l.stations.forEach(function (s) { if (s.id === id) t = s.title; }); }); return t || id; }
  /* grava uma mudança no desafio dentro da trava, sobre o estado já absorvido das outras abas, e só confirma
     se a gravação ficou na mesma geração. mudar() devolve { desfazer } ou { erro }. */
  function tentativaDe(recId, id) { var b = (S.desafios || {})[recId]; return (b && b.tentativas && b.tentativas[id]) || null; }
  function gravarDesafio(mudar, ok, falhou) {
    var geracao = store.status().epoch;
    withProgressLock(function () {
      absorbProgress({ key: Store.KEY_V2 });
      if (store.status().epoch !== geracao) return { erro: 'O progresso foi apagado ou substituído em outra aba. Esta ação não foi registrada.' };
      var m = mudar(); if (!m || m.erro) return { erro: (m && m.erro) || 'A tentativa não está mais disponível.' };
      if (m.semMudanca) return { ok: true, valor: m.valor };
      var st = save();
      if (!st || !st.persisted || store.status().epoch !== geracao) { if (m.desfazer) m.desfazer(); return { erro: 'Não consegui gravar no navegador. Nada foi registrado; tente de novo.' }; }
      return { ok: true };
    }).then(function (r) { r = r || { erro: 'Não consegui confirmar a gravação.' }; if (r.ok) ok(r.valor); else falhou(r.erro); render(true); },
      function () { falhou('Não consegui confirmar a gravação.'); render(true); });
  }
  function desafioBox(rec, a) {
    var d = a.desafio, sec = h('section', { class: 'card', id: 'rdr-desafio', 'aria-labelledby': 'rdr-df' }, h('h2', { id: 'rdr-df', class: 'h-sm' }, 'Desafio final'));
    sec.append(h('p', null, h('span', { class: 'tagc' + (a.estado === 'obtido' ? ' good' : '') }, ESTADOS[a.estado]), ' ',
      a.estado === 'preparacao' ? 'Cumpra os pré-requisitos abaixo para liberar o desafio. Você pode estudar e praticar tudo normalmente.' :
      a.estado === 'aprovado' ? 'Os pré-requisitos atuais não estão todos cumpridos neste navegador; o reconhecimento volta a valer quando estiverem.' : ''));
    if (rec.desafio.tipo === 'central') {
      sec.append(h('ul', null,
        h('li', null, 'Formato: um atendimento na Central de Operações iniciado por aqui como desafio final, em modo avaliação (sem dicas nem guia), com um dos incidentes existentes.'),
        h('li', null, 'Aprovação na mesma tentativa: nota 80 ou mais, serviço restaurado, causa raiz corrigida, compreensão demonstrada e validação concluída. Nota alta sem correção ou sem validação não aprova.'),
        h('li', null, 'Avaliações feitas antes não contam como desafio final. Tentativas: livres e gratuitas, sem cronômetro e sem XP (o desafio final não dá nem tira XP).'),
        h('li', null, 'Limitação: os três incidentes são os mesmos da prática. Quem já os atendeu não faz a avaliação às cegas, então o desafio mede a execução do método completo, não a resolução de um problema inédito.')));
      if (a.preRequisitos || d.aprovada) sec.append(h('div', { class: 'row' }, btn('Iniciar o desafio final na Central', function () { ui.nocFinal = 'rdr-nt'; go('noc'); }, 'primary')));
      if (d.tentativas.length) sec.append(h('p', { class: 'lbl' }, 'Tentativas registradas'), h('ul', { class: 'rdr-hist' }, d.tentativas.map(function (x) {
        return h('li', null, new Date(x.a.closedAt).toLocaleString('pt-BR') + ' · ' + x.a.score + '/100 · ' + (x.aprovado ? 'aprovada' : 'não aprovada'));
      })));
      return sec;
    }
    if (!d.disponivel) { sec.append(h('p', null, 'O banco de questões deste desafio não carregou. Recarregue a página.')); return sec; }
    var cfg = window.RDR_DESAFIOS[rec.id];
    sec.append(h('ul', null,
      h('li', null, 'Formato: ' + d.perguntas + ' questões objetivas, contextualizadas, do conteúdo das trilhas. Sem dicas e sem gabarito durante a tentativa.'),
      h('li', null, 'Aprovação: ' + d.minimo + '% ou mais (' + Math.ceil(d.perguntas * d.minimo / 100) + ' de ' + d.perguntas + ') numa única tentativa. Acertos de tentativas diferentes não se somam.'),
      h('li', null, 'Tentativas livres e gratuitas, sem cronômetro e sem XP. Sair ou recarregar a página mantém a mesma prova; encerrar antes do fim corrige o que foi respondido.'),
      h('li', null, 'Depois da entrega você vê a nota, o resultado por competência e o que revisar. As respostas de cada questão não são mostradas, para que uma nova tentativa continue medindo o que você sabe.'),
      h('li', null, 'Limitação: as questões são fixas e ficam no próprio site; o resultado vale como registro pessoal de estudo.')));
    sec.append(h('p', { class: 'lbl' }, 'Conteúdos avaliados'), h('ul', null, Object.keys(cfg.competencias).map(function (k) {
      var c = cfg.competencias[k]; return h('li', null, c.nome + ' · ', h('a', { href: '#' + trackRouteOfStation(c.ref) }, stTitulo(c.ref)));
    })));
    var row = h('div', { class: 'row' });
    if (d.aberta) {
      var resp = d.aberta.t.resp.filter(function (x) { return x >= 0; }).length;
      var prox = d.aberta.t.resp.indexOf(-1);
      row.append(btn('Continuar a tentativa (' + resp + ' de ' + d.aberta.t.ids.length + ' respondidas)', function () { ui.desafio = { rec: rec.id, id: d.aberta.id, i: prox < 0 ? d.aberta.t.ids.length - 1 : prox, msg: '', focus: 'dq' }; ui.scrollTo = 'rdr-run'; render(true); }, 'primary'));
    } else if (a.preRequisitos) {
      row.append(btn(d.tentativas.length ? 'Fazer uma nova tentativa' : 'Iniciar o desafio final', function () {
        var nt = RDR.novaTentativa(rec, rdrCtx(), shuffle, Date.now()), id = novoIdTentativa();
        gravarDesafio(function () {
          /* CON-02: decide sobre o estado canônico, dentro da trava. Se outra aba já abriu uma tentativa, continua essa
             (mesma prova e mesma ordem nas duas abas) em vez de criar uma segunda; os pré-requisitos são revalidados. */
          var atual = RDR.avaliar(rec, rdrCtx());
          if (atual.desafio.aberta) return { semMudanca: true, valor: { id: atual.desafio.aberta.id, retomada: true } };
          if (!atual.preRequisitos) return { erro: 'Os pré-requisitos mudaram (o progresso foi alterado em outra aba). Nenhuma tentativa foi iniciada.' };
          S.desafios = S.desafios || {}; var box = S.desafios[rec.id] = S.desafios[rec.id] || { tentativas: {} }; box.tentativas = box.tentativas || {};
          box.tentativas[id] = nt; return { desfazer: function () { delete box.tentativas[id]; } };
        }, function (v) {
          var alvo = v && v.retomada ? v.id : id, t0 = tentativaDe(rec.id, alvo), prox = t0 ? t0.resp.indexOf(-1) : 0;
          if (v && v.retomada) toast('Já havia uma tentativa em andamento (aberta em outra aba). Continuando a mesma prova.');
          ui.desafio = { rec: rec.id, id: alvo, i: prox < 0 ? (t0 ? t0.ids.length - 1 : 0) : prox, msg: '', focus: 'dq', ger: store.status().epoch }; ui.scrollTo = 'rdr-run';
        }, function (m) { toast(m); });
      }, 'primary'));
    }
    if (row.childNodes.length) sec.append(row);
    if (d.ultima) sec.append(desafioResultado(rec, d.ultima, cfg));
    if (ui.focoResultado) { ui.focoResultado = false; setTimeout(function () { var el = document.getElementById('rdr-resultado'); if (el) el.focus(); }, 0); }
    if (d.tentativas.length) sec.append(h('p', { class: 'lbl' }, 'Tentativas encerradas'), h('ul', { class: 'rdr-hist' }, d.tentativas.map(function (x) {
      return h('li', null, new Date(x.t.fim).toLocaleString('pt-BR') + ' · ' + x.r.acertos + ' de ' + x.r.total + ' (' + x.r.nota + '%) · ' + (x.r.aprovado ? 'aprovada' : 'não aprovada') +
        ' · corrigida pela revisão ' + revNum(x.t.rb) + ' do banco' +
        (x.r.conflito ? ' · em conflito: ' + x.r.conflito + ' cópias diferentes desta tentativa foram encontradas (abas ou arquivos); ela só conta como aprovada se todas aprovam' : ''));
    })));
    return sec;
  }
  /* D-02: rótulo discreto da revisão do banco. Só tentativas corrigíveis chegam aqui (r1 ou r2; as de revisão
     indeterminada, rb = null, não são listadas nem retomadas). */
  function revNum(rb) { return String(rb || RDR.REVISAO_BANCO).replace(/^r/, ''); }
  function desafioResultado(rec, x, cfg) {
    var r = x.r, fortes = [], revisar = [];
    Object.keys(r.porCompetencia).forEach(function (k) { var c = r.porCompetencia[k]; (c.acertos * 100 >= 80 * c.total ? fortes : revisar).push(c); });
    var item = function (c) { return h('li', null, c.nome + ': ' + c.acertos + ' de ' + c.total, c.ref ? ' · ' : null, c.ref ? h('a', { href: '#' + trackRouteOfStation(c.ref) }, 'revisar ' + stTitulo(c.ref)) : null); };
    return h('div', { class: 'stack rdr-res', id: 'rdr-resultado', tabindex: '-1' },
      h('p', null, h('b', null, 'Última tentativa: ' + r.acertos + ' de ' + r.total + ' (' + r.nota + '%) · ' + (r.aprovado ? 'aprovada' : 'não aprovada')),
        r.aprovado ? ' Você demonstrou o conhecimento avaliado neste desafio.' : ' A aprovação pede ' + cfg.minimo + '%. Revise os pontos abaixo e tente de novo quando quiser.'),
      fortes.length ? [h('p', { class: 'lbl' }, 'Pontos fortes'), h('ul', null, fortes.map(item))] : null,
      revisar.length ? [h('p', { class: 'lbl' }, 'Pontos para revisar'), h('ul', null, revisar.map(item))] : null);
  }
  function desafioRun(rec, a) {
    var D = ui.desafio, t = a.desafio.aberta.t, cfg = RDR.bancoRevisao(rec, rdrCtx(), t.rb), itens = {}; /* banco da revisão da tentativa */
    cfg.banco.forEach(function (q) { itens[q.id] = q; });
    var i = Math.max(0, Math.min(D.i, t.ids.length - 1)), q = itens[t.ids[i]], ordem = RDR.ordemOpcoes(D.id, q.id, q.opts.length), atual = t.resp[i];
    var respondidas = t.resp.filter(function (x) { return x >= 0; }).length, ultima = i === t.ids.length - 1;
    var wrap = h('div', { class: 'stack', id: 'rdr-run' });
    var emConflito = (t.cq || []).some(function (e) { return e[0] === i; });
    wrap.append(h('p', { class: 'eyebrow' }, rec.sigla + ' · desafio final · critérios v' + RDR.VERSAO_CRITERIOS + ' · banco ' + (t.rb || RDR.REVISAO_BANCO)),
      (t.rb || RDR.REVISAO_BANCO) !== RDR.revisaoAtiva(rdrCtx()) ? h('p', { class: 'muted', id: 'rdr-rev-aviso' }, 'Esta tentativa começou na revisão ' + revNum(t.rb) + ' do banco de questões e continua nela até o fim. Tentativas novas usam a revisão ' + revNum(RDR.revisaoAtiva(rdrCtx())) + '.') : null,
      h('div', { class: 'row' }, h('strong', null, 'Questão ' + (i + 1) + ' de ' + t.ids.length), h('span', { class: 'muted' }, respondidas + ' respondidas')),
      h('div', { class: 'qbar', role: 'progressbar', 'aria-label': 'Progresso no desafio', 'aria-valuemin': '0', 'aria-valuemax': String(t.ids.length), 'aria-valuenow': String(respondidas) }, h('i', { style: 'width:' + Math.round(respondidas * 100 / t.ids.length) + '%' })));
    var card = h('div', { class: 'card stack' }, h('p', { class: 'qprompt', id: 'dq', tabindex: '-1' }, q.q), q.code ? h('pre', { class: 'code', tabindex: '0' }, q.code) : null);
    var opts = h('div', { class: 'opts', role: 'group', 'aria-labelledby': 'dq' });
    if (D.focus) { var alvo = D.focus; D.focus = null; setTimeout(function () { var el = document.getElementById(alvo); if (el) el.focus({ preventScroll: true }); }, 0); }
    ordem.forEach(function (oi, pos) {
      opts.append(h('button', { type: 'button', id: 'dq-o' + pos, class: 'opt' + (atual === oi ? ' sel' : ''), 'aria-pressed': String(atual === oi), disabled: !!D.busy, onClick: function () {
        if (D.busy) return; D.busy = true;
        gravarDesafio(function () {
          var tt = tentativaDe(rec.id, D.id); if (!tt || tt.fim !== undefined || tt.ids[i] !== q.id) return { erro: 'Esta tentativa foi encerrada ou mudou em outra aba. A resposta não foi registrada.' };
          /* at[i]: horário desta resposta; numa troca entre abas, vale a gravada por último (store.mergeTentativa) */
          var ant = tt.resp[i], antAt = tt.at ? tt.at[i] : 0; if (!tt.at) tt.at = tt.ids.map(function () { return 0; });
          tt.resp[i] = oi; tt.at[i] = Math.max(Date.now(), (antAt || 0) + 1);
          return { desfazer: function () { tt.resp[i] = ant; tt.at[i] = antAt || 0; } };
        }, function () { D.busy = false; D.msg = ''; D.confirmar = false; D.focus = 'dq-o' + pos; }, function (m) { D.busy = false; D.msg = m; });
      } }, h('span', { class: 'k' }, 'ABCD'[pos]), h('span', null, q.opts[oi])));
    });
    card.append(opts);
    if (emConflito) card.append(h('p', { class: 'fb no', role: 'status' }, 'Esta questão recebeu respostas diferentes em duas abas no mesmo instante. Nenhuma das duas foi considerada: responda de novo.'));
    if (D.msg) card.append(h('p', { class: 'fb no', role: 'alert' }, D.msg));
    var nav = h('div', { class: 'row' });
    if (i > 0) nav.append(btn('Anterior', function () { D.i = i - 1; D.msg = ''; D.focus = 'dq'; ui.scrollTo = 'rdr-run'; render(true); }, 'small'));
    if (!ultima) nav.append(h('button', { type: 'button', id: 'dq-next', class: 'btn primary', onClick: function () { D.i = i + 1; D.msg = ''; D.focus = 'dq'; ui.scrollTo = 'rdr-run'; render(true); } }, 'Próxima'));
    var faltam = t.ids.length - respondidas;
    nav.append(h('button', { type: 'button', id: 'dq-entregar', class: 'btn' + (ultima ? ' primary' : ''), disabled: !!D.busy, onClick: function () {
      if (D.busy || t.fim !== undefined) return;
      if (faltam && !D.confirmar) { D.confirmar = true; D.msg = 'Ainda há ' + faltam + ' sem resposta; elas contam como erradas. Clique de novo em Entregar para confirmar.'; render(true); return; }
      D.busy = true;
      gravarDesafio(function () {
        var tt = tentativaDe(rec.id, D.id); if (!tt || tt.fim !== undefined) return { erro: 'Esta tentativa já foi encerrada.' };
        tt.fim = Math.max(Date.now(), tt.ini); return { desfazer: function () { delete tt.fim; } };
      }, function () { ui.desafio = null; ui.scrollTo = 'rdr-resultado'; ui.focoResultado = true; },
        function (m) { D.busy = false; D.msg = m; });
    } }, 'Entregar o desafio'));
    card.append(nav);
    wrap.append(card, h('div', { class: 'row' }, btn('Sair e continuar depois', function () { ui.desafio = null; render(true); }, 'small')),
      h('p', { class: 'muted small' }, 'Sem dicas, sem gabarito e sem XP durante o desafio. Recarregar ou sair mantém a mesma prova.'));
    return wrap;
  }
  /* geração local do selo: nome opcional, só em memória enquanto a página está aberta; nada é enviado nem guardado */
  function rdrGerar(rec) {
    var nome = h('input', { type: 'text', id: 'rdr-nome', class: 'field', maxlength: '60', autocomplete: 'off', spellcheck: 'false', 'aria-describedby': 'rdr-nome-ajuda' });
    var status = h('p', { class: 'muted small', role: 'status' });
    var data = new Date().toLocaleDateString('pt-BR');
    /* CON-03: a tela pode estar desatualizada (reset ou substituição em outra aba antes do redesenho). Cada emissão relê o
       progresso gravado e confere a geração e a elegibilidade no momento da ação. Um selo já baixado não é afetado. */
    var geracaoTela = store.status().epoch;
    function aindaElegivel() {
      absorbProgress({ key: Store.KEY_V2 });
      var okAgora = store.status().epoch === geracaoTela && RDR.avaliar(rec, rdrCtx()).elegivel;
      if (!okAgora) { status.textContent = 'O progresso mudou (por exemplo, em outra aba) e o reconhecimento não está disponível neste navegador agora. Nada foi gerado.'; refreshProgress(); }
      return okAgora;
    }
    function canvas() { var cv = document.createElement('canvas'); RDR.desenharSelo(cv, rec, { nome: nome.value, data: data, fonte: '"Archivo", system-ui, sans-serif' }); return cv; }
    function baixar(blob, arq) {
      var u = URL.createObjectURL(blob), a = h('a', { href: u, download: arq }); document.body.append(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
    }
    var bPng = btn('Baixar selo (PNG)', function () {
      if (!aindaElegivel()) return;
      var cv = canvas();
      if (!cv.toBlob) { status.textContent = 'Este navegador não gera imagens.'; return; }
      cv.toBlob(function (b) {
        if (!aindaElegivel()) return; /* revalida no ponto assíncrono que materializa o arquivo */
        if (b) { baixar(b, RDR.nomeArquivo(rec, 'png')); status.textContent = 'Selo gerado neste navegador.'; } else status.textContent = 'Não foi possível gerar a imagem.';
      }, 'image/png');
    }, 'primary');
    var bPdf = cfg().pdf === true ? btn('Baixar documento (PDF)', function () {
      if (!aindaElegivel()) return;
      var cv = canvas(), jpg = atob(cv.toDataURL('image/jpeg', 0.92).split(',')[1]), bytes = new Uint8Array(jpg.length);
      for (var i = 0; i < jpg.length; i++) bytes[i] = jpg.charCodeAt(i);
      var n = RDR.limparNome(nome.value);
      var linhas = [rec.sigla + ' · ' + rec.nome, 'Rota das Redes · reconhecimento educacional local'].concat(n ? [n] : []).concat(['Gerado neste navegador em ' + data + ' · critérios v' + RDR.VERSAO_CRITERIOS, 'Sem verificação independente. Não é certificação.']);
      baixar(new Blob([RDR.pdfCom(bytes, cv.width, cv.height, linhas)], { type: 'application/pdf' }), RDR.nomeArquivo(rec, 'pdf'));
    }) : null;
    var txt = RDR.textoCompartilhar(rec, urlCriterios(rec.id));
    var bCopia = h('button', { type: 'button', class: 'copy' }, 'Copiar texto para compartilhar');
    bCopia.addEventListener('click', function () { if (aindaElegivel()) doCopy(txt, bCopia, 'Copiar texto para compartilhar'); });
    return h('section', { class: 'card', 'aria-labelledby': 'rdr-gerar' }, h('h2', { id: 'rdr-gerar', class: 'h-sm' }, 'Seu selo'),
      h('p', null, 'Todos os critérios estão cumpridos neste navegador. Você pode baixar o selo e copiar um texto para compartilhar.'),
      h('label', { class: 'lbl', for: 'rdr-nome' }, 'Nome no selo (opcional)'), nome,
      h('p', { class: 'muted small', id: 'rdr-nome-ajuda' }, 'O nome só é desenhado na imagem: não fica salvo no navegador, não vai para o nome do arquivo e não é enviado a lugar nenhum.'),
      h('div', { class: 'row' }, bPng, bPdf, bCopia),
      h('details', null, h('summary', null, 'Ver o texto'), h('p', null, txt)),
      status);
  }

  /* ========================================================================
     FERRAMENTAS: calculadoras fora do treino por nível (as mesmas da aba Treinar)
     ======================================================================== */
  function viewFerramentas() {
    var tools = [['calc', 'Calculadora IPv4', toolCalc], ['vlsm', 'VLSM', toolVlsm], ['ipv6', 'IPv6', toolIpv6]];
    if (!tools.some(function (t) { return t[0] === ui.ftool; })) ui.ftool = 'calc';
    var page = h('div', { class: 'page' }, h('h1', { class: 'page-title' }, 'Ferramentas'),
      h('p', { class: 'lead small' }, 'Calculadoras que rodam no seu navegador. Comandos de referência e o analisador de capturas estão nas abas acima.'));
    var current = tools.find(function (t) { return t[0] === ui.ftool; });
    page.append.apply(page, pageTabs('calc', 'Calculadoras', tools, ui.ftool, function (k) { ui.ftool = k; }, current[2]()));
    return page;
  }

  function viewCtx() {
    return { h: h, btn: btn, copyBtn: copyBtn, copy: doCopy, codeBlock: codeBlock, pct: pct, go: go, award: award, toast: toast, confetti: confetti, sfx: sfx, save: save,
      generation: store.generation, withProgressLock: withProgressLock, refreshSavedProgress: function () { absorbProgress({ key: Store.KEY_V2 }); },
      /* NT-03: mesma regra do botão da página do RDR-NT (pré-requisitos cumpridos ou final já aprovado), no progresso atual */
      finalPermitido: function () { var a = window.RDR && RDR.avaliar('rdr-nt', rdrCtx()); return !!a && (a.preRequisitos || !!a.desafio.aprovada); },
      state: function () { return S; }, sync: syncStations, ui: ui, rerender: function (k) { render(k === undefined ? true : k); }, pageTabs: pageTabs, AUTHOR: AUTHOR, VERSAO: VERSAO };
  }
  function extView(name) { return function () { var v = window.RR_VIEWS && window.RR_VIEWS[name]; return v ? v(viewCtx()) : h('div', { class: 'page' }, h('p', null, 'Esta seção não carregou. Recarregue a página.')); }; }
  var VIEWS = { inicio: viewInicio, trilha: viewTrilha, treinar: viewTreinar, labs: viewLabs, noc: extView('noc'), recursos: extView('recursos'), ferramentas: viewFerramentas,
    comandos: viewComandos, pcap: extView('pcap'), metodo: extView('metodo'), progresso: viewProgresso, conquistas: viewConquistas, sobre: viewSobre };

  (function () { var r = parseRoute(); ui.tab = r.tab; ui.arg = r.arg; noteActivity(); })();
  render(false);
})();
