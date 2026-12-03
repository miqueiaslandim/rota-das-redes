/* Rota das Redes — aba Recursos: cursos gratuitos, canais e ferramentas. */
(function () {
  'use strict';
  window.RR_VIEWS = window.RR_VIEWS || {};

  window.RR_VIEWS.recursos = function (ctx) {
    var h = ctx.h, ui = ctx.ui;
    ui.rec = ui.rec || { sub: 'cursos', filter: 'todos' };
    var R = ui.rec, D = window.RECURSOS_DATA, A = ctx.AUTHOR;

    function ext(label, url) { return h('a', { href: url, target: '_blank', rel: 'noopener noreferrer' }, label); }
    function proofDate(c) { return c.ok ? 'Conferido em ' + (c.conferido || D) : 'Orientação geral, não reconferida'; }
    function proof(ok) { return h('span', { class: 'tagc proof', title: ok ? 'Conferido em página oficial ou do próprio recurso' : 'Orientação geral de mercado. Não reconferido nesta revisão' }, ok ? 'Conferido em ' + D : 'Orientação geral'); }

    var page = h('div', { class: 'page' },
      h('h1', { class: 'page-title' }, 'Recursos'),
      h('p', { class: 'lead small' }, 'Cursos gratuitos, canais em português e inglês, simuladores e ferramentas que um engenheiro de redes usa de verdade. Só entra o que foi conferido, e o que não foi aparece marcado como orientação geral.'));
    /* 0.6: #recursos/<sub> abre direto uma subaba (ex.: #recursos/provas); depois, as abas mudam normalmente */
    var SUBS = [['cursos', 'Cursos gratuitos'], ['provas', 'Provas Cisco'], ['canais', 'Canais e podcasts'], ['ferramentas', 'Simuladores e ferramentas'], ['ccie', 'CCIE Enterprise (oficial Cisco)']];
    if (ui.arg !== R.argUsado) { R.argUsado = ui.arg; if (SUBS.some(function (x) { return x[0] === ui.arg; })) R.sub = ui.arg; }
    page.append(h('div', { class: 'seg', role: 'tablist', 'aria-label': 'Tipo de recurso' }, SUBS.map(function (s) {
      return h('button', { type: 'button', role: 'tab', class: 'seg-btn' + (R.sub === s[0] ? ' on' : ''), 'aria-selected': String(R.sub === s[0]), onClick: function () { R.sub = s[0]; ctx.rerender(); } }, s[1]);
    })));

    /* ---------------- cursos ---------------- */
    function viewCursos() {
      var box = h('div', { class: 'stack' });
      box.append(h('div', { class: 'explain-box' },
        h('p', null, h('b', null, 'Voucher'), ' é um código que paga a prova de certificação, toda ou em parte. ', h('b', null, 'Certificado de conclusão'), ' só mostra que você terminou o curso: não é uma certificação.'),
        h('p', { class: 'muted' }, 'Ofertas, turmas e percentuais mudam. Cada curso diz quando a fonte foi conferida. "Não confirmado" quer dizer que não achei a informação em fonte oficial: não é sim nem não. Os níveis indicam o momento de estudo, não equivalência com certificações. Antes de se programar, confirme no site oficial.')));
      /* 0.6: três filtros combináveis (nível, certificado, voucher). "Não confirmado" é um valor próprio, nunca vira sim ou não. */
      R.f = R.f || { nivel: '', cert: '', voucher: '' };
      function grupo(campo, rotulo, todos, opcoes) {
        return h('div', { class: 'fgroup', role: 'group', 'aria-label': rotulo },
          h('span', { class: 'flabel', 'aria-hidden': 'true' }, rotulo),
          h('div', { class: 'chips' }, [['', todos]].concat(opcoes).map(function (o) {
            return h('button', { type: 'button', class: 'chipbtn', 'aria-pressed': String(R.f[campo] === o[0]), onClick: function () { R.f[campo] = o[0]; ctx.rerender(); } }, o[1]);
          })));
      }
      box.append(h('div', { class: 'filters' },
        grupo('nivel', 'Nível', 'Todos os níveis', window.CURSO_NIVEIS),
        grupo('cert', 'Certificado de conclusão', 'Qualquer certificado', window.CURSO_CERT),
        grupo('voucher', 'Voucher de prova', 'Qualquer voucher', window.CURSO_VOUCHER)));
      var list = window.filtrarCursos(window.CURSOS, R.f);
      var ativos = ['nivel', 'cert', 'voucher'].filter(function (k) { return R.f[k]; }).length;
      box.append(h('p', { class: 'muted fcount', role: 'status' }, list.length + ' de ' + window.CURSOS.length + ' cursos',
        ativos ? ' · ' : null, ativos ? h('button', { type: 'button', class: 'linkbtn', onClick: function () { R.f = { nivel: '', cert: '', voucher: '' }; ctx.rerender(); } }, 'Limpar filtros') : null));
      var grid = h('div', { class: 'rgrid' });
      box.append(h('h2', { class: 'sr-only' }, 'Cursos gratuitos')); /* ordem dos títulos para leitores de tela (h1 → h2 → h3) */
      list.forEach(function (c) {
        var vTag = c.voucher === 'integral' ? h('span', { class: 'tagc good' }, 'Voucher integral') : c.voucher === 'desconto' ? h('span', { class: 'tagc good' }, 'Desconto em prova') : c.voucher === 'nao' ? h('span', { class: 'tagc' }, 'Sem voucher') : h('span', { class: 'tagc warn' }, 'Voucher não confirmado');
        var cTag = c.certStatus === 'com' ? h('span', { class: 'tagc' }, 'Com certificado') : c.certStatus === 'sem' ? h('span', { class: 'tagc' }, 'Sem certificado') : h('span', { class: 'tagc warn' }, 'Certificado não confirmado');
        var nomes = (c.niveis || []).map(function (n) { var x = window.CURSO_NIVEIS.filter(function (y) { return y[0] === n; })[0]; return x ? x[1] : n; });
        grid.append(h('article', { class: 'rcard' },
          h('div', null, h('h3', null, c.name), h('p', { class: 'by' }, c.by)),
          h('div', { class: 'rtags' }, h('span', { class: 'tagc good' }, c.cost), cTag, vTag),
          h('p', { class: 'muted small' }, h('b', null, 'Nível: '), nomes.join(', ')),
          h('p', null, c.desc),
          h('p', null, h('b', null, 'Certificado: '), c.cert),
          h('p', null, h('b', null, 'Voucher: '), c.voucherTxt),
          c.note ? h('p', { class: 'callout' }, c.note) : null,
          h('ul', { class: 'links' }, c.links.map(function (l) { return h('li', null, ext(l[0], l[1])); })),
          h('p', { class: 'muted small rsrc' }, proofDate(c), c.fonte ? [' · Fonte: ', ext(c.fonte[0], c.fonte[1])] : null)));
      });
      if (!list.length) grid.append(h('p', { class: 'muted' }, R.f.voucher === 'integral' ? 'Nenhum curso conferido oferece voucher integral hoje. Quando um aparecer com fonte oficial, ele entra aqui.' : 'Nenhum curso com essa combinação de filtros.'));
      box.append(grid);
      box.append(h('p', { class: 'muted', style: 'font-size:0.9rem' }, 'Conhece um curso gratuito que deveria estar aqui? Mande para ', ext(A.name + ' no LinkedIn', A.url), '. Eu confiro a fonte antes de incluir.'));
      return box;
    }

    /* ---------------- canais ---------------- */
    function chan(c) {
      return h('article', { class: 'rcard' },
        h('h3', null, c.name),
        h('div', { class: 'rtags' }, c.tag ? h('span', { class: 'tagc' }, c.tag) : null, proof(c.ok)),
        h('p', null, c.desc),
        c.note ? h('p', { class: 'callout' }, c.note) : null,
        c.url ? h('p', null, ext('Abrir', c.url)) : h('p', { class: 'muted' }, 'Sem link direto: procure o título no seu aplicativo.'));
    }
    function viewCanais() {
      var C = window.CANAIS, box = h('div', { class: 'stack' });
      box.append(h('div', { class: 'explain-box' }, h('p', null, 'Canais mudam de ritmo e de foco. Olhe a data dos vídeos antes de seguir um curso inteiro, principalmente para CCNA e ENCOR, que tiveram atualizações de blueprint.')));
      box.append(h('h2', { class: 'sub' }, 'Em português'));
      box.append(h('div', { class: 'rgrid' }, C.br.map(chan)));
      box.append(h('p', { class: 'muted' }, C.brMore.text + ' ', ext(C.brMore.label, C.brMore.url)));
      box.append(h('h2', { class: 'sub' }, 'Em inglês'));
      box.append(h('div', { class: 'rgrid' }, C.en.map(chan)));
      box.append(h('h2', { class: 'sub' }, 'Podcasts'));
      box.append(h('div', { class: 'rgrid' }, C.pod.map(chan)));
      box.append(h('p', { class: 'muted', style: 'font-size:0.9rem' }, 'Falta algum canal brasileiro bom de redes? A comunidade é pequena e precisa de mais gente ensinando. Indique pelo ', ext('LinkedIn de ' + A.name, A.url), '.'));
      return box;
    }

    /* ---------------- ferramentas ---------------- */
    function viewFerramentas() {
      var F = window.FERRAMENTAS, box = h('div', { class: 'stack' });
      box.append(h('h2', { class: 'sub' }, 'Simuladores e emuladores'));
      box.append(h('div', { class: 'explain-box' },
        h('p', null, h('b', null, 'Simulador'), ' imita o comportamento do equipamento por software próprio: é leve, mas tem limites de comando. ', h('b', null, 'Emulador'), ' roda a imagem real do sistema do equipamento: é fiel, pede mais máquina e exige imagem com licença.'),
        h('p', null, h('b', null, 'Como escolher: '), 'comece no Packet Tracer para os fundamentos. Para CCNA e ENCOR, o CML-Free dá imagens oficiais e licenciadas. EVE-NG, GNS3 e PNETLab são flexíveis, mas as imagens são sua responsabilidade. Para automação, DevNet Sandbox e containerlab.'),
        h('p', { class: 'muted' }, 'Não indico onde baixar imagens de equipamentos. Elas têm licença, e pacotes de origem duvidosa são risco jurídico e de segurança.')));
      box.append(h('div', { class: 'rgrid' }, F.labs.map(function (t) {
        return h('article', { class: 'rcard' },
          h('div', null, h('h3', null, t.name)),
          h('div', { class: 'rtags' }, h('span', { class: 'tagc' }, t.kind), h('span', { class: 'tagc good' }, t.cost), proof(t.ok)),
          h('p', null, t.desc), h('p', { class: 'callout' }, h('b', null, 'Limite: '), t.limit), h('p', null, ext('Site oficial', t.url)));
      })));
      box.append(h('h2', { class: 'sub' }, 'Ferramentas do engenheiro de redes'));
      box.append(h('div', { class: 'rgrid' }, F.tools.map(function (t) {
        return h('article', { class: 'rcard' },
          h('div', { class: 'rtags' }, proof(t.ok)), h('h3', null, t.name),
          h('p', null, h('b', null, 'O que faz: '), t.does), h('p', null, h('b', null, 'Quando usar: '), t.when), h('p', null, ext('Site oficial', t.url)));
      })));
      box.append(h('div', { class: 'explain-box' },
        h('p', null, h('b', null, F.samples.name)), h('p', null, F.samples.note),
        h('p', null, ext('Abrir a página de capturas de exemplo', F.samples.url), ' · ', h('a', { href: '#pcap', onClick: function (e) { e.preventDefault(); ctx.go('pcap'); } }, 'Analisar uma captura aqui'))));
      return box;
    }

    /* ---------------- CCIE: só fontes oficiais da Cisco e da Cisco Press ---------------- */
    /* ---------------- guia de provas Cisco (só páginas oficiais, com data) ---------------- */
    function viewProvas() {
      var P = window.PROVAS_CISCO, box = h('div', { class: 'stack' });
      if (!P) return h('p', { class: 'muted' }, 'O guia de provas não carregou. Recarregue a página.');
      box.append(h('h2', { class: 'h-sm' }, 'Guia de provas Cisco'),
        h('div', { class: 'explain-box' },
          h('p', null, 'Códigos, estrutura, preços e agendamento de CCNA, CCNP Enterprise e CCIE Enterprise Infrastructure, conforme as páginas oficiais da Cisco ', h('b', null, 'conferidas em ' + P.conferido), '.'),
          h('p', { class: 'muted' }, 'Preços em dólares americanos, mais impostos, como a Cisco publica. Não convertemos para reais: o valor final depende de câmbio, impostos, país e forma de pagamento. Material independente, sem vínculo com a Cisco: confirme tudo na página oficial antes de pagar ou agendar.')));
      P.certificacoes.forEach(function (c) {
        box.append(h('article', { class: 'card prova', 'aria-labelledby': 'pv-' + c.id },
          h('h3', { id: 'pv-' + c.id }, c.nome, ' ', h('span', { class: 'tagc' }, c.nivel)),
          h('p', null, h('b', null, 'Estrutura: '), c.estrutura),
          h('div', { class: 'table-wrap' }, h('table', { class: 'pg-table' },
            h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Exame'), h('th', { scope: 'col' }, 'Papel'), h('th', { scope: 'col' }, 'Duração e idiomas'), h('th', { scope: 'col' }, 'Preço oficial'))),
            h('tbody', null, c.exames.map(function (e) {
              return h('tr', null, h('th', { scope: 'row' }, h('code', { class: 'inline' }, e.codigo), ' ', e.nome), h('td', null, e.papel), h('td', null, e.duracao + ' · ' + e.idiomas + (e.validade ? ' · ' + e.validade : '')), h('td', null, e.preco));
            })))),
          h('ul', null, c.notas.map(function (n) { return h('li', null, n); })),
          h('ul', { class: 'links' }, c.links.map(function (l) { return h('li', null, ext(l[0], l[1])); }).concat(c.trilha ? [h('li', null, h('a', { href: '#trilha/' + c.trilha }, 'Estudar pela trilha ' + c.nome + ' aqui na Rota das Redes'))] : []))));
      });
      box.append(h('section', { class: 'card', 'aria-labelledby': 'pv-geral' }, h('h3', { id: 'pv-geral' }, 'Como funciona o agendamento'),
        h('dl', { class: 'pv-dl' }, P.geral.map(function (g) { return [h('dt', null, g[0]), h('dd', null, g[1])]; })),
        h('ul', { class: 'links' }, P.links.map(function (l) { return h('li', null, ext(l[0], l[1])); }))));
      return box;
    }

    function viewCcie() {
      var RES = window.RES, box = h('div', { class: 'stack' });
      var card = function (k, tag, desc, extra) {
        var r = RES[k];
        return h('article', { class: 'rcard' },
          h('div', { class: 'rtags' }, h('span', { class: 'tagc' }, tag), h('span', { class: 'tagc proof' }, 'Conferido em ' + D)),
          h('h3', null, r.t), h('p', null, desc), extra || null, h('p', null, ext('Abrir', r.u)));
      };
      box.append(h('div', { class: 'explain-box' },
        h('p', null, h('b', null, 'CCIE Enterprise Infrastructure.'), ' Segundo a Cisco, a certificação exige o exame core ENCOR 350-401 e o laboratório prático v1.1, de 8 horas. Esta aba reúne só fontes oficiais da Cisco e da Cisco Press, para você estudar pelo que a própria Cisco usa.'),
        h('p', { class: 'muted' }, 'Preços, regras de nota e versões do laboratório mudam. Confirme sempre na página oficial antes de agendar.')));
      box.append(h('h2', { class: 'sub' }, 'Regras do jogo (documentos oficiais)'));
      box.append(h('div', { class: 'rgrid' },
        card('ccieHome', 'Cisco', 'Visão geral da certificação, requisitos e caminho oficial.'),
        card('ccieExames', 'Cisco', 'Exames exigidos, formato e treinamento oficial.'),
        card('ccieTopicos', 'Blueprint', 'A lista de tudo que pode ser cobrado no laboratório. Imprima e marque o que você já executa sem consultar.'),
        card('ccieEquip', 'Blueprint', 'Plataformas e versões de software nas quais você pode ser cobrado. Treine em ambiente parecido.'),
        card('ccieMatriz', 'Blueprint', 'Planilha oficial da Cisco com os tópicos do exame e materiais de estudo relacionados.')));
      box.append(h('h2', { class: 'sub' }, 'Treino em laboratório'));
      box.append(h('div', { class: 'rgrid' },
        card('ciePratica', 'Laboratório', 'Sessões de prática de 4 horas em ambiente hospedado pela Cisco.'),
        card('cieGraded', 'Laboratório', 'Simulado com nota: módulos Design (3 h) e Deploy, Operate, Optimize (5 h). Exige a prova escrita aprovada.'),
        card('dcloud', 'Laboratório', 'Demonstrações e laboratórios hospedados pela Cisco, úteis para ver tecnologias novas funcionando.')));
      box.append(h('h2', { class: 'sub' }, 'Leitura e sessões técnicas'));
      box.append(h('div', { class: 'rgrid' },
        card('ccieFoundation', 'Cisco Press', 'Livro de preparação para o laboratório. Use o índice para estudar por tema, como BGP, OSPF e EIGRP.'),
        card('encorNac', 'Gratuito', 'Curso ENCOR da Networking Academy: base do exame escrito, que também é o pré-requisito do laboratório. O livro da Cisco Press é pago e opcional.'),
        card('ciscoLive', 'Cisco Live', 'Sessões técnicas gravadas, de MPLS L3VPN a Segment Routing e EVPN. Os arquivos em PDF costumam ter mais detalhes que o vídeo.')));
      box.append(h('div', { class: 'group-cta card' },
        h('div', null, h('h3', null, 'Estudar CCIE em grupo'), h('p', null, 'O grupo de estudos de CCIE fica dentro da comunidade Café com Redes, no WhatsApp. Entre na comunidade pelo link e, em \"Grupos em que você pode entrar\", toque em CCIE e envie o pedido. O administrador só libera quem está estudando de verdade: a solicitação é feita ao tentar entrar no grupo e depende da aprovação dele.')),
        h('a', { class: 'btn primary', href: window.RES.ccieGrupo.u, target: '_blank', rel: 'noopener noreferrer' }, 'Entrar na comunidade Café com Redes')));
      return box;
    }

    page.append(R.sub === 'ccie' ? viewCcie() : R.sub === 'provas' ? viewProvas() : R.sub === 'canais' ? viewCanais() : R.sub === 'ferramentas' ? viewFerramentas() : viewCursos());
    return page;
  };
})();
