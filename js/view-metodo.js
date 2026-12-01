/* Aba Método: dois métodos complementares.
   - Bundinha na Cadeira: hábito, constância e aquisição de conhecimento. Tom bem-humorado, conteúdo prático.
   - Fixação Ativa com IA: recuperação, explicação, feedback e revisão, com uma IA fazendo as perguntas.
   As técnicas de base (prática de recuperação, autoexplicação, feedback, espaçamento) têm pesquisa por trás;
   a adaptação com IA é prática do autor, sem estudo próprio, e a página diz isso. O gerador (js/fixacao.js)
   roda só no navegador: não chama API, não guarda e não envia nada. */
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
  function bundinha(ctx) {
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

    return h('div', { class: 'prose' },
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
      h('p', { class: 'muted' }, 'Não existe método que dispense o esforço. O que existe é gastar o esforço no que mais rende. As técnicas acima (lembrar sem consultar, revisar em intervalos, praticar de verdade) são as que a pesquisa sobre aprendizagem mais sustenta.'));
  }

  /* ===================== Fixação Ativa com IA ===================== */
  var F = (typeof window !== 'undefined' && window.Fixacao) || null;
  var ABA = 'bundinha';                     /* método aberto; vale até recarregar a página */
  var G = F ? Object.assign({}, F.PADRAO) : {};  /* campos do gerador: só na memória desta aba do navegador */
  var SAIDA = { texto: '', avisos: [] };
  var IAS = [['ChatGPT', 'https://chatgpt.com/'], ['Gemini', 'https://gemini.google.com/'], ['Claude', 'https://claude.ai/']];
  var REFS = [
    ['Roediger, H. L., & Karpicke, J. D. (2006). Test-enhanced learning: taking memory tests improves long-term retention. Psychological Science, 17(3), 249–255.', 'https://doi.org/10.1111/j.1467-9280.2006.01693.x',
      'Fazer testes de memória reteve mais que reestudar depois de 2 dias e de 1 semana, embora reestudar desse mais confiança.'],
    ['Karpicke, J. D., Butler, A. C., & Roediger, H. L. (2009). Metacognitive strategies in student learning: do students practise retrieval when they study on their own? Memory, 17(4), 471–479.', 'https://doi.org/10.1080/09658210802647009',
      'Reler é a estratégia que os estudantes mais citam; poucos praticam a recuperação por conta própria.'],
    ['Karpicke, J. D., & Blunt, J. R. (2011). Retrieval practice produces more learning than elaborative studying with concept mapping. Science, 331(6018), 772–775.', 'https://doi.org/10.1126/science.1199327',
      'A vantagem da recuperação apareceu também em perguntas de compreensão e inferência.'],
    ['Chi, M. T. H., de Leeuw, N., Chiu, M.-H., & LaVancher, C. (1994). Eliciting self-explanations improves understanding. Cognitive Science, 18(3), 439–477.', 'https://dblp.org/rec/journals/cogsci/ChiLCL94',
      'Estudantes estimulados a explicar o conteúdo para si mesmos compreenderam melhor.'],
    ['Hattie, J., & Timperley, H. (2007). The power of feedback. Review of Educational Research, 77(1), 81–112.', 'https://doi.org/10.3102/003465430298487',
      'O feedback está entre as maiores influências na aprendizagem, mas o efeito depende do tipo e da forma como é dado.'],
    ['Cepeda, N. J., Pashler, H., Vul, E., Wixted, J. T., & Rohrer, D. (2006). Distributed practice in verbal recall tasks: a review and quantitative synthesis. Psychological Bulletin, 132(3), 354–380.', 'https://doi.org/10.1037/0033-2909.132.3.354',
      'Espaçar as revisões melhora a retenção; o intervalo ideal cresce com o tempo pelo qual você precisa lembrar.'],
    ['Dunlosky, J., Rawson, K. A., Marsh, E. J., Nathan, M. J., & Willingham, D. T. (2013). Improving students’ learning with effective learning techniques. Psychological Science in the Public Interest, 14(1), 4–58.', 'https://doi.org/10.1177/1529100612453266',
      'Testes de prática e prática distribuída tiveram a maior nota de utilidade; autoexplicação, nota moderada; reler e grifar, nota baixa.']
  ];

  function ext(h, href, txt, label) { return h('a', { href: href, target: '_blank', rel: 'noopener noreferrer', 'aria-label': label || null }, txt); }

  function gerador(ctx) {
    var h = ctx.h, campos = {}, erroEl = {};
    function erroP(id) { var p = h('p', { class: 'fx-erro', id: id + '-erro', hidden: true }); erroEl[id] = p; return p; }
    function texto(id, chave, rotulo, dica, multi) {
      var attrs = { id: 'fx-' + id, class: 'field fx-in', autocomplete: 'off', spellcheck: 'false',
        'aria-describedby': (dica ? 'fx-' + id + '-dica ' : '') + 'fx-' + id + '-erro' };
      if (multi) attrs.rows = 6; else attrs.type = 'text';
      var el = h(multi ? 'textarea' : 'input', attrs);
      el.value = G[chave] || '';
      el.addEventListener('input', function () { G[chave] = el.value; marcar(id, null); });
      campos[id] = el;
      return h('div', { class: 'fx-campo' }, h('label', { class: 'lbl', for: 'fx-' + id }, rotulo),
        dica ? h('p', { class: 'fx-dica', id: 'fx-' + id + '-dica' }, dica) : null, el, erroP('fx-' + id));
    }
    function grupo(id, chave, rotulo, opcoes) {
      var itens = Object.keys(opcoes).map(function (v) {
        var r = h('input', { type: 'radio', name: 'fx-' + id, value: v });
        r.checked = G[chave] === v;
        r.addEventListener('change', function () { if (r.checked) { G[chave] = v; marcar(id, null); } });
        return h('label', { class: 'fx-radio' }, r, h('span', null, opcoes[v]));
      });
      var fs = h('fieldset', { class: 'fx-grupo', id: 'fx-' + id, 'aria-describedby': 'fx-' + id + '-erro' }, h('legend', null, rotulo), itens, erroP('fx-' + id));
      campos[id] = fs;
      return fs;
    }
    function escolha(id, chave, rotulo, opcoes) {
      var el = h('select', { id: 'fx-' + id, class: 'field fx-in', 'aria-describedby': 'fx-' + id + '-erro' },
        opcoes.map(function (o) { return h('option', { value: String(o[0]) }, o[1]); }));
      el.value = String(G[chave]);
      el.addEventListener('change', function () { G[chave] = chave === 'qtd' ? Number(el.value) : el.value; marcar(id, null); });
      campos[id] = el;
      return h('div', { class: 'fx-campo' }, h('label', { class: 'lbl', for: 'fx-' + id }, rotulo), el, erroP('fx-' + id));
    }
    function marcar(id, msg) {
      var p = erroEl['fx-' + id], c = campos[id];
      if (!p || !c) return;
      p.textContent = msg || ''; p.hidden = !msg;
      if (msg) c.setAttribute('aria-invalid', 'true'); else c.removeAttribute('aria-invalid');
    }

    var status = h('p', { class: 'fx-status', role: 'status', 'aria-live': 'polite' });
    var avisos = h('div', { class: 'fx-avisos' });
    var saidaTa = h('textarea', { id: 'fx-prompt', class: 'fx-prompt', rows: 16, spellcheck: 'false', 'aria-describedby': 'fx-prompt-dica' });
    saidaTa.value = SAIDA.texto;
    saidaTa.addEventListener('input', function () { SAIDA.texto = saidaTa.value; bCopiar.disabled = !saidaTa.value.trim(); });
    var bCopiar = h('button', { type: 'button', class: 'btn primary' }, 'Copiar prompt');
    bCopiar.addEventListener('click', function () { if (saidaTa.value.trim()) ctx.copy(saidaTa.value, bCopiar, 'Copiar prompt'); });
    bCopiar.disabled = !SAIDA.texto;
    var saida = h('div', { class: 'fx-saida', hidden: !SAIDA.texto },
      h('label', { class: 'lbl', for: 'fx-prompt' }, 'Seu prompt'),
      h('p', { class: 'fx-dica', id: 'fx-prompt-dica' }, 'Pode editar antes de copiar. Gerar de novo substitui o texto.'),
      saidaTa,
      h('div', { class: 'row' }, bCopiar,
        h('span', { class: 'muted fx-ias' }, 'Abrir: ', IAS.map(function (ia, i) {
          return [i ? ' · ' : '', ext(h, ia[1], ia[0], 'Abrir ' + ia[0] + ' em nova aba')];
        }))),
      h('p', { class: 'note' }, 'Os links só abrem o site da ferramenta. Copie o prompt e cole lá: nada sai desta página sozinho.'));

    function mostrarAvisos(lista) {
      avisos.replaceChildren.apply(avisos, (lista || []).map(function (a) { return h('p', { class: 'callout fx-aviso' }, a.msg); }));
    }
    mostrarAvisos(SAIDA.avisos);

    function gerar() {
      Object.keys(campos).forEach(function (id) { marcar(id, null); });
      var r = F.gerar(G);
      SAIDA.avisos = r.avisos; mostrarAvisos(r.avisos);
      if (!r.ok) {
        r.erros.forEach(function (e) { marcar(e.campo, e.msg); });
        status.textContent = r.erros.length === 1 ? 'Falta corrigir 1 campo.' : 'Falta corrigir ' + r.erros.length + ' campos.';
        var primeiro = campos[r.erros[0].campo];
        if (primeiro) { var alvo = primeiro.tagName === 'FIELDSET' ? primeiro.querySelector('input') : primeiro; alvo.focus(); }
        return;
      }
      SAIDA.texto = r.texto; saidaTa.value = r.texto; saida.hidden = false; bCopiar.disabled = false;
      status.textContent = 'Prompt gerado. Revise, edite se quiser e copie.';
      try { saida.scrollIntoView({ block: 'start' }); } catch (e) { /* navegador antigo */ }
    }

    var form = h('form', { class: 'card fx-form', novalidate: true, 'aria-label': 'Gerador de prompt de Fixação Ativa' },
      grupo('tipo', 'tipo', 'Tipo de sessão', F.TIPOS),
      texto('perfil', 'perfil', 'Seu perfil ou nível', 'Ex.: estudante sem experiência profissional; técnico de suporte; analista de redes júnior.'),
      texto('cert', 'cert', 'Certificações (opcional)', 'Ex.: CCNA. Pode deixar em branco.'),
      texto('objetivo', 'objetivo', 'Objetivo de estudo', 'Ex.: passar no CCNA; entender roteamento para o trabalho.'),
      texto('assuntos', 'assuntos', 'Assuntos que você já estudou', 'Um por linha. Ex.: VLANs e trunks, STP e RSTP, OSPF em área única.', true),
      h('div', { class: 'fx-linha' },
        escolha('qtd', 'qtd', 'Perguntas', F.QTDS.map(function (n) { return [n, String(n)]; })),
        escolha('dif', 'dif', 'Dificuldade', Object.keys(F.DIFS).map(function (k) { return [k, F.DIFS[k]]; })),
        escolha('foco', 'foco', 'Foco', Object.keys(F.FOCOS).map(function (k) { return [k, F.FOCOS[k]]; }))),
      grupo('canal', 'canal', 'Interação', F.CANAIS),
      h('div', { class: 'row' }, h('button', { type: 'submit', class: 'btn primary' }, 'Gerar prompt')),
      status, avisos);
    form.addEventListener('submit', function (e) { e.preventDefault(); gerar(); });
    return h('div', { class: 'fx-gerador' }, form, saida);
  }

  function fixacao(ctx) {
    var h = ctx.h, A = ctx.AUTHOR || { name: 'O autor' };
    if (!F) return h('div', { class: 'prose' }, h('p', null, 'O gerador não carregou. Recarregue a página.'));
    var ciclo = [
      ['Estudar', 'Trilha, vídeo, livro, laboratório. É a parte do Bundinha na Cadeira.'],
      ['Recuperar sem consultar', 'Feche tudo antes da sessão. Nada de abrir a resposta "só para conferir".'],
      ['Explicar com as próprias palavras', 'Responda como explicaria a um colega. Definição decorada não conta.'],
      ['Receber feedback', 'A IA aponta o que está certo, o que está errado e o que faltou.'],
      ['Identificar as dificuldades', 'Anote no caderno de erros o que ficou parcial ou errado.'],
      ['Revisar os pontos fracos', 'Volte à fonte: documentação, livro, laboratório. Não fique só com a explicação da IA.'],
      ['Fazer outra sessão depois', 'Dias depois, com perguntas diferentes, começando pelos pontos fracos.'],
      ['Aplicar em situações diferentes', 'Laboratórios, tickets de troubleshooting e a Central de Operações.']
    ];
    var niveis = [
      ['Reconhecer', 'Você vê "BPDU" e pensa: já vi isso. Dá sensação de domínio, mas não sustenta uma resposta.'],
      ['Memorizar', 'Você repete a definição: BPDU é a mensagem do spanning tree. Ajuda, mas ainda não explica nada.'],
      ['Compreender', 'Você explica com suas palavras por que o RSTP converge mais rápido que o STP clássico: em enlaces ponto a ponto, negocia com o vizinho (proposal e agreement) em vez de esperar os temporizadores.'],
      ['Aplicar', 'Num cenário novo, com a raiz eleita no switch errado, você descobre o motivo pela saída do show spanning-tree e corrige a prioridade.']
    ];
    return h('div', { class: 'prose' },
      h('h1', { class: 'page-title' }, 'Método Fixação Ativa com IA'),
      h('p', { class: 'metodo-grande' }, 'Você realmente aprendeu ou apenas reconhece o conteúdo?'),
      h('p', { class: 'lead' }, 'Depois de estudar, feche o material e deixe uma IA fazer perguntas, uma por vez, como um professor particular. Você responde com as suas palavras, por voz ou por texto, recebe feedback e descobre o que achava que sabia. Funciona com Gemini, ChatGPT, Claude ou outra ferramenta de IA.'),

      h('h2', null, 'De onde vem a ideia'),
      h('p', null, 'Nada aqui foi inventado agora. Tentar lembrar sem consultar (prática de recuperação, ou active recall) fixa mais do que reler. Explicar com as próprias palavras expõe lacunas. O feedback corrige o erro antes que ele se firme. Espaçar as revisões combate o esquecimento. São técnicas estudadas há décadas, com as referências no fim da página.'),
      h('p', null, 'O que este método acrescenta é só a adaptação: usar uma IA como examinador no estudo de redes. Essa adaptação não foi testada em pesquisa e não é infalível. Ela vem da prática de quem criou o Rota das Redes.'),

      h('h2', null, 'Como o autor usa'),
      h('p', null, A.name + ' é analista de redes pleno numa multinacional, tem CCNA e estuda para o CCNP Enterprise (exame ENCOR). Depois de estudar um bloco de assuntos, ele abre uma conversa por voz com o Gemini como se fosse uma aula particular: conta o contexto profissional, o nível, as certificações, o objetivo e o que já estudou, e pede uma pergunta por vez, avaliação do raciocínio, correção dos erros, aprofundamento quando preciso e um feedback geral no final. Foi assim que ele encontrou conceitos que achava dominar e ainda não dominava.'),
      h('details', { class: 'fx-det' }, h('summary', null, 'Ver o prompt que ele usa'), ctx.codeBlock(F.EXEMPLO_AUTOR)),

      h('h2', null, 'Reconhecer não é saber'),
      h('ul', { class: 'fx-niveis' }, niveis.map(function (n) { return h('li', null, h('b', null, n[0] + ': '), n[1]); })),
      h('p', null, 'Reler cria familiaridade, e familiaridade se confunde com aprendizado. A sessão com a IA cobra os dois últimos níveis.'),

      h('h2', null, 'O ciclo'),
      h('ol', { class: 'fx-ciclo' }, ciclo.map(function (c) { return h('li', null, h('b', null, c[0] + '. '), c[1]); })),

      h('h2', null, 'Estudo ou avaliação?'),
      h('ul', null,
        h('li', null, h('b', null, 'Sessão de estudo: '), 'feedback depois de cada resposta, pistas quando você travar e retomada dos pontos fracos. Serve para aprender.'),
        h('li', null, h('b', null, 'Sessão de avaliação: '), 'a IA não corrige, não dá pistas e não revela respostas; tudo vem no final. Serve para medir onde você está, antes de uma prova ou depois de uma revisão.')),

      h('h2', null, 'Antes de começar'),
      h('ul', { class: 'fx-cuidados' },
        h('li', null, 'A IA erra, às vezes com toda a confiança. Confira o que importa na documentação oficial, nas RFCs e no laboratório.'),
        h('li', null, 'Não conte dados da empresa: nomes, IPs, topologias, configurações, clientes. Use exemplos fictícios. A conversa fica guardada no serviço de IA que você usar, conforme as regras dele.'),
        h('li', null, 'O método complementa teoria, laboratório e prática. Não substitui nenhum deles.'),
        h('li', null, 'Uma sessão mostra como você respondeu naquele dia. Não comprova competência profissional.'),
        h('li', null, 'Por voz, use um lugar reservado. Nunca enquanto dirige ou faz algo que exija atenção.')),

      h('h2', { id: 'fx-gerador-h' }, 'Monte o seu prompt'),
      h('p', null, 'Preencha, gere e copie. O texto é montado aqui, no seu navegador: nada do que você digita é enviado nem guardado. Depois, cole o prompt na ferramenta de IA que preferir.'),
      gerador(ctx),

      h('h2', null, 'Dois métodos, um caminho'),
      h('p', null, h('b', null, 'Bundinha na Cadeira'), ' traz disciplina, constância e aquisição de conhecimento. ', h('b', null, 'Fixação Ativa com IA'), ' cobra recuperação, compreensão, avaliação e consolidação. Um completa o outro.'),
      h('p', { class: 'fx-lema' }, 'Sente para estudar. Pratique para compreender. Explique para descobrir se aprendeu. Revise para não esquecer.'),

      h('details', { class: 'fx-det fx-refs' }, h('summary', null, 'Referências'),
        h('ol', null, REFS.map(function (r) { return h('li', null, r[0] + ' ', ext(h, r[1], r[1].replace('https://', '')), h('br'), h('span', { class: 'muted' }, r[2])); })),
        h('p', { class: 'note' }, 'Esses estudos avaliaram as técnicas, não o uso de IA. Nenhum deles testou o método com IA por voz.')));
  }

  window.RR_VIEWS.metodo = function (ctx) {
    var h = ctx.h;
    var METODOS = [['bundinha', 'Bundinha na Cadeira'], ['fixacao', 'Fixação Ativa com IA']];
    var abas = h('div', { class: 'seg metodo-abas', role: 'tablist', 'aria-label': 'Métodos de estudo' }, METODOS.map(function (m) {
      return h('button', { type: 'button', role: 'tab', id: 'metodo-aba-' + m[0], class: 'seg-btn' + (ABA === m[0] ? ' on' : ''), 'aria-selected': String(ABA === m[0]), 'aria-controls': 'metodo-painel',
        onClick: function () { if (ABA !== m[0]) { ABA = m[0]; ctx.rerender(true); } } }, m[1]);
    }));
    return h('div', { class: 'page' }, abas,
      h('div', { role: 'tabpanel', id: 'metodo-painel', 'aria-labelledby': 'metodo-aba-' + ABA }, ABA === 'fixacao' ? fixacao(ctx) : bundinha(ctx)));
  };
})();
