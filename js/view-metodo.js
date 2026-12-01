/* Aba Método: hábito e técnicas de estudo. Tom bem-humorado, conteúdo prático.
   As técnicas (prática de recuperação, espaçamento, prática deliberada) são consenso na pesquisa sobre aprendizagem. */
(function () {
  'use strict';
  window.RR_VIEWS = window.RR_VIEWS || {};
  var FOCO = 25 * 60, PAUSA = 5 * 60;
  var TM = { modo: 'foco', resta: FOCO, fim: null, id: null, ui: null };
  var MODO = { foco: 'Foco: 25 minutos. Celular longe, uma aba só.', pausa: 'Pausa: 5 minutos. Levante, beba água, olhe para longe.' };
  function fmt(sec) { var m = Math.floor(sec / 60), r = sec % 60; return (m < 10 ? '0' : '') + m + ':' + (r < 10 ? '0' : '') + r; }
  function restante() { return TM.fim ? Math.max(0, Math.ceil((TM.fim - Date.now()) / 1000)) : TM.resta; }
  function visivel() { return TM.ui && document.body.contains(TM.ui.tempo); }
  function desenhar(montando) { if (!TM.ui || (!montando && !visivel())) return; TM.ui.tempo.textContent = fmt(restante()); TM.ui.modoTxt.textContent = MODO[TM.modo]; TM.ui.bIni.textContent = TM.fim ? 'Pausar' : 'Iniciar'; }
  function pausar() { if (TM.fim) TM.resta = restante(); TM.fim = null; if (TM.id) { clearInterval(TM.id); TM.id = null; } desenhar(); }
  function iniciar(ctx) {
    TM.fim = Date.now() + TM.resta * 1000; desenhar();
    TM.id = setInterval(function () {
      if (restante() > 0) { desenhar(); return; }
      var fimFoco = TM.modo === 'foco'; pausar();
      TM.modo = fimFoco ? 'pausa' : 'foco'; TM.resta = fimFoco ? PAUSA : FOCO;
      if (visivel()) TM.ui.aviso.textContent = fimFoco ? 'Foco concluído. Hora da pausa.' : 'Pausa concluída. Volte ao foco.';
      ctx.toast(fimFoco ? 'Bloco de foco concluído. Pausa de 5 minutos.' : 'Pausa concluída. Volte ao foco.');
      desenhar();
    }, 250); /* 4 vezes por segundo: a virada do segundo aparece na hora, mesmo se o navegador atrasar ou adiantar o intervalo */
  }
  window.RR_VIEWS.metodo = function (ctx) {
    var h = ctx.h;

    var passos = [
      ['Bundinha na cadeira', 'O método começa aqui e nenhum aplicativo substitui. Escolha um horário fixo e defenda como uma janela de manutenção. Quarenta e cinco minutos por dia valem mais do que cinco horas no domingo, porque o cérebro consolida o que você revisita.'],
      ['Uma estação por vez', 'Abra a Trilha, escolha uma estação e fique nela até passar de 80%. Estudar dez assuntos pela metade dá a sensação de progresso e o resultado de quem não estudou.'],
      ['Tire o material da frente', 'Depois de ler ou assistir, feche tudo e tente explicar de memória, falando ou escrevendo. Se travou, é ali que está a lacuna. Ler de novo parece útil, mas lembrar com esforço é o que fixa. É para isso que serve o botão "Praticar este tópico".'],
      ['Se não configurou, não aprendeu', 'Todo conceito precisa virar comando no equipamento ou no simulador. Faça os laboratórios daqui, digite sem copiar e depois refaça sem olhar o roteiro.'],
      ['Caderno de erros', 'Cada pergunta errada vira uma linha: o que respondi, por que errei, qual é a regra certa. Errar no quiz é barato. Errar na prova ou na produção não é.'],
      ['Revise em intervalos', 'Volte ao mesmo assunto depois de 1 dia, de 1 semana e de 1 mês. Pouco tempo em cada revisão, mas sem pular. Use o quiz da estação como revisão e o caderno de erros como roteiro.'],
      ['Quebre a rede de propósito', 'Nos tickets de troubleshooting e no analisador de PCAP você treina o que mais pesa no trabalho: achar a causa com evidência. Antes de olhar a resposta, escreva a sua hipótese.'],
      ['Explique para alguém', 'Se você consegue explicar OSPF para um colega sem olhar nada, você sabe OSPF. Na comunidade, uma dúvida bem formulada também ensina quem responde.'],
      ['Durma e descanse', 'Sono ruim derruba memória e foco. Um dia de folga por semana não atrasa a trilha: ele ajuda a fixar o que você já estudou.']
    ];

    var semana = [
      ['Segunda', 'Assistir ou ler a parte nova da estação'],
      ['Terça', 'Laboratório do tema, digitando cada comando'],
      ['Quarta', 'Quiz da estação e caderno de erros'],
      ['Quinta', 'Ticket de troubleshooting ou captura para analisar'],
      ['Sexta', 'Revisão: refazer o lab sem o roteiro'],
      ['Sábado', 'Explicar o tema em voz alta ou na comunidade'],
      ['Domingo', 'Folga. Sem culpa']
    ];

    /* temporizador de foco: o estado fica fora da tela (TM) e o tempo é contado pelo relógio do sistema, então ir a outra aba
       do site (para estudar) não zera o bloco, e o navegador desacelerar a página em segundo plano não atrasa a contagem */
    var tempo = h('div', { class: 'metodo-tempo', role: 'timer', 'aria-label': 'Tempo restante' });
    var modoTxt = h('p', { class: 'muted metodo-modo' });
    var aviso = h('p', { class: 'sr-only', role: 'status', 'aria-live': 'polite' }, '');
    var bIni = ctx.btn('Iniciar', function () { if (TM.fim) pausar(); else iniciar(ctx); }, 'primary');
    var bZer = ctx.btn('Reiniciar', function () { pausar(); TM.modo = 'foco'; TM.resta = FOCO; desenhar(true); });
    TM.ui = { tempo: tempo, modoTxt: modoTxt, aviso: aviso, bIni: bIni };
    desenhar(true);

    return h('div', { class: 'page' }, h('div', { class: 'prose' },
      h('h1', { class: 'page-title' }, 'Método de estudo infalível'),
      h('p', { class: 'metodo-grande' }, 'Bundinha na cadeira.'),
      h('p', { class: 'lead' }, 'Pronto, o método está completo. Quase. Sentar é metade do caminho e a outra metade é o que você faz sentado. Estes nove passos resumem o que funciona para estudar redes, da primeira VLAN ao laboratório do CCIE.'),
      h('ol', { class: 'metodo-passos' }, passos.map(function (p) {
        return h('li', null, h('b', null, p[0]), h('span', null, p[1]));
      })),
      h('h2', null, 'Um bloco de foco agora'),
      h('div', { class: 'card metodo-timer' }, tempo, modoTxt, h('div', { class: 'row' }, bIni, bZer), aviso),
      h('h2', null, 'Semana-modelo'),
      h('p', null, 'Cerca de 45 minutos por dia, de segunda a sábado. Ajuste ao seu horário, mas mantenha a ordem: aprender, praticar, testar, quebrar, revisar, explicar.'),
      h('div', { class: 'metodo-semana' }, semana.map(function (d) {
        return h('div', { class: 'card' }, h('b', null, d[0]), h('span', { class: 'muted' }, d[1]));
      })),
      h('h2', null, 'Onde fazer cada coisa aqui'),
      h('ul', null,
        h('li', null, h('b', null, 'Aprender: '), 'aba Trilha, na estação em que você está.'),
        h('li', null, h('b', null, 'Praticar e testar: '), 'abas Labs e Treinar (quiz, subnetting e tickets).'),
        h('li', null, h('b', null, 'Quebrar e investigar: '), 'tickets de troubleshooting e aba PCAP.'),
        h('li', null, h('b', null, 'Consultar: '), 'aba Comandos.')),
      h('p', { class: 'muted' }, 'Não existe método que dispense o esforço. O que existe é gastar o esforço no que mais rende. As técnicas acima (lembrar sem consultar, revisar em intervalos, praticar de verdade) são as que a pesquisa sobre aprendizagem mais sustenta.')));
  };
})();
