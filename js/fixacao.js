/* Rota das Redes — gerador de prompts do método Fixação Ativa com IA.
   Só monta texto: roda inteiro no navegador, não chama nenhuma API, não guarda nada e não envia nada.
   A pessoa copia o prompt e cola na ferramenta de IA que quiser.

   Sessão de ESTUDO: feedback depois de cada resposta, pistas e retomada dos pontos fracos (para aprender).
   Sessão de AVALIAÇÃO: nenhuma correção, pista ou resposta até o fim; feedback só no final (para medir). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Fixacao = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var QTDS = [5, 10, 12, 15, 20];
  var TIPOS = { estudo: 'Estudo: feedback a cada resposta', avaliacao: 'Avaliação: feedback só no final' };
  var CANAIS = { voz: 'Voz', texto: 'Texto' };
  var DIFS = {
    basica: 'Básica', intermediaria: 'Intermediária', avancada: 'Avançada', progressiva: 'Progressiva', adaptativa: 'Adaptativa'
  };
  var FOCOS = {
    teoria: 'Teoria', pratica: 'Prática', troubleshooting: 'Troubleshooting', comparacao: 'Comparação entre tecnologias', combinacao: 'Combinação de tudo'
  };
  var LIM = { perfil: 200, cert: 120, objetivo: 200, assunto: 120, assuntos: 30 };
  var PADRAO = { tipo: 'estudo', perfil: '', cert: '', objetivo: '', assuntos: '', qtd: 10, dif: 'progressiva', foco: 'combinacao', canal: 'voz' };

  /* texto de uma linha: sem caracteres de controle, espaços simples, sem bordas */
  function linha(s) {
    return String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  /* termina com pontuação, para o prompt não emendar frases */
  function frase(s) { return /[.!?…]$/.test(s) ? s : s + '.'; }

  /* assuntos: um por linha; se veio tudo numa linha, aceita vírgula ou ponto e vírgula. Tira marcadores e repetidos. */
  function listaAssuntos(txt) {
    var bruto = String(txt == null ? '' : txt).replace(/\r\n?/g, '\n');
    var partes = bruto.split('\n');
    if (partes.filter(function (p) { return linha(p); }).length === 1) partes = bruto.split(/[;,\n]/);
    var vistos = {}, out = [];
    partes.forEach(function (p) {
      var t = linha(p).replace(/^([-*•·–—]+|\d{1,2}[.)])\s*/, '').replace(/[.;,]+$/, '').trim();
      if (!t) return;
      var k = t.toLowerCase();
      if (vistos[k]) return;
      vistos[k] = 1; out.push(t);
    });
    return out;
  }

  function normalizar(op) {
    op = op || {};
    var n = Number(op.qtd);
    return {
      tipo: op.tipo, perfil: linha(op.perfil), cert: linha(op.cert), objetivo: linha(op.objetivo),
      assuntos: listaAssuntos(op.assuntos), qtd: n, dif: op.dif, foco: op.foco, canal: op.canal
    };
  }

  var RE_IPV4 = /\b(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}\b/;
  var RE_EMAIL = /[^\s@]+@[^\s@]+\.[a-z]{2,}/i;

  /* erros impedem gerar; avisos só informam */
  function validar(op) {
    var o = normalizar(op), erros = [], avisos = [];
    function erro(campo, msg) { erros.push({ campo: campo, msg: msg }); }
    if (!TIPOS[o.tipo]) erro('tipo', 'Escolha o tipo de sessão.');
    if (!o.perfil) erro('perfil', 'Descreva seu perfil ou nível. Exemplo: estudante, sem experiência profissional em redes.');
    else if (o.perfil.length > LIM.perfil) erro('perfil', 'Perfil longo demais: use até ' + LIM.perfil + ' caracteres.');
    if (o.cert.length > LIM.cert) erro('cert', 'Certificações: use até ' + LIM.cert + ' caracteres.');
    if (!o.objetivo) erro('objetivo', 'Diga qual é o seu objetivo. Exemplo: passar no CCNA ou entender roteamento para o trabalho.');
    else if (o.objetivo.length > LIM.objetivo) erro('objetivo', 'Objetivo longo demais: use até ' + LIM.objetivo + ' caracteres.');
    if (!o.assuntos.length) erro('assuntos', 'Liste pelo menos um assunto que você já estudou, um por linha.');
    else if (o.assuntos.length > LIM.assuntos) erro('assuntos', 'Muitos assuntos para uma sessão: use até ' + LIM.assuntos + '. Divida em mais de uma sessão.');
    else if (o.assuntos.some(function (a) { return a.length > LIM.assunto; })) erro('assuntos', 'Cada assunto deve ter até ' + LIM.assunto + ' caracteres. Resuma o assunto mais longo.');
    if (QTDS.indexOf(o.qtd) < 0) erro('qtd', 'Escolha 5, 10, 12, 15 ou 20 perguntas.');
    if (!DIFS[o.dif]) erro('dif', 'Escolha a dificuldade.');
    if (!FOCOS[o.foco]) erro('foco', 'Escolha o foco.');
    if (!CANAIS[o.canal]) erro('canal', 'Escolha voz ou texto.');
    if (QTDS.indexOf(o.qtd) >= 0 && o.assuntos.length > o.qtd) {
      avisos.push({ campo: 'qtd', msg: 'São ' + o.assuntos.length + ' assuntos para ' + o.qtd + ' perguntas: alguns podem ficar de fora. O prompt pede que a IA diga, no final, quais não foram avaliados.' });
    }
    var tudo = [o.perfil, o.cert, o.objetivo].concat(o.assuntos).join(' ');
    if (RE_IPV4.test(tudo) || RE_EMAIL.test(tudo)) {
      avisos.push({ campo: 'dados', msg: 'Parece haver um endereço IP ou e-mail no texto. Não informe dados reais da empresa: use exemplos fictícios.' });
    }
    return { ok: !erros.length, erros: erros, avisos: avisos, op: o };
  }

  function textoDif(dif, aval) {
    return {
      basica: 'Mantenha as perguntas em nível básico: conceitos fundamentais e como cada tecnologia funciona.',
      intermediaria: 'Use nível intermediário: funcionamento dos protocolos, configuração e interpretação de saídas.',
      avancada: 'Use nível avançado: detalhes de funcionamento, interação entre protocolos, casos-limite e decisões de projeto.',
      progressiva: 'Aumente a dificuldade aos poucos, de forma compatível com meu nível de conhecimento.',
      adaptativa: aval ? 'Ajuste a dificuldade conforme minhas respostas, sem comentar meu desempenho.'
        : 'Ajuste a dificuldade conforme minhas respostas: aprofunde quando eu for bem e simplifique quando eu tiver dificuldade.'
    }[dif];
  }
  var TEXTO_FOCO = {
    teoria: 'Priorize perguntas abertas sobre conceitos: como e por que cada tecnologia funciona.',
    pratica: 'Priorize perguntas abertas e práticas: configuração, comandos de verificação e interpretação de saídas.',
    troubleshooting: 'Priorize cenários de troubleshooting: sintomas, hipóteses, comandos para isolar a causa e a correção.',
    comparacao: 'Priorize comparações entre tecnologias: diferenças, vantagens, limitações e quando usar cada uma.',
    combinacao: 'Priorize perguntas abertas, cenários práticos, troubleshooting, interpretação de protocolos e comparação entre tecnologias.'
  };
  var RELATORIO = ['Pontos fortes demonstrados.', 'Assuntos efetivamente avaliados.', 'Conceitos compreendidos.', 'Conceitos parcialmente compreendidos.',
    'Erros técnicos identificados.', 'Assuntos ainda não avaliados.', 'Prioridades de revisão.', 'Sugestões de exercícios e laboratórios.', 'Recomendações para uma próxima sessão.'];

  /* devolve { ok, erros, avisos, texto } */
  function gerar(op) {
    var v = validar(op);
    if (!v.ok) return { ok: false, erros: v.erros, avisos: v.avisos, texto: '' };
    var o = v.op, aval = o.tipo === 'avaliacao', N = o.qtd, L = [];
    L.push(aval ? 'Atue como avaliador técnico especializado em redes de computadores.' : 'Atue como meu mentor técnico especializado em redes de computadores.');
    L.push('');
    L.push('Meu perfil: ' + frase(o.perfil));
    L.push(o.cert ? 'Certificações: ' + frase(o.cert) : 'Não informei certificações: calibre o nível pelo meu perfil e pelo meu objetivo.');
    L.push('Meu objetivo: ' + frase(o.objetivo));
    L.push('');
    L.push('Até o momento, estudei:');
    o.assuntos.forEach(function (a) { L.push('- ' + a + '.'); });
    L.push('');
    L.push(aval
      ? 'Quero fazer uma sessão de AVALIAÇÃO no método Fixação Ativa: responder sem consultar material e sem receber correções durante a sessão, para medir o que realmente compreendi desses assuntos.'
      : 'Quero fazer uma sessão de ESTUDO no método Fixação Ativa: lembrar sem consultar material, explicar com minhas palavras e receber feedback, para descobrir se realmente compreendi esses assuntos.');
    L.push('');
    L.push('Faça ' + N + ' perguntas principais. ' + textoDif(o.dif, aval));
    L.push(TEXTO_FOCO[o.foco]);
    L.push(aval ? 'Faça somente uma pergunta por vez e aguarde minha resposta.'
      : 'Faça somente uma pergunta por vez e aguarde minha resposta. Não revele a resposta antes da minha tentativa.');
    L.push('Se ' + N + ' perguntas não bastarem para cobrir todos os assuntos, distribua-as pelos mais importantes para o meu objetivo. No final, diga quais assuntos não foram avaliados.');
    L.push('');
    if (aval) {
      L.push('Durante a avaliação:');
      L.push('- Não diga se acertei ou errei, não corrija, não dê pistas e não revele respostas.');
      L.push('- Depois de cada resposta, apenas confirme que registrou e passe para a próxima pergunta.');
      L.push('- Se precisar entender melhor meu raciocínio, faça no máximo uma pergunta complementar neutra, sem sugerir a resposta certa.');
      L.push('- Se eu disser que não sei, registre e siga para a próxima pergunta.');
      L.push('- Não elogie nem comente meu desempenho até o final.');
      L.push('');
      L.push('As perguntas complementares não entram na conta das ' + N + ' principais.');
      L.push('Deixe claro no enunciado quando a resposta depender de fabricante, plataforma, versão ou contexto.');
      L.push('Se uma sigla que eu usar for ambígua, peça esclarecimento sem indicar qual seria a resposta certa.');
      L.push('');
      L.push('Somente ao final da sessão, apresente:');
      L.push('- A correção de cada pergunta: a resposta esperada, o que acertei e o que errei ou deixei de mencionar, considerando respostas alternativas tecnicamente válidas.');
    } else {
      L.push('Depois de cada resposta:');
      L.push('- Classifique meu raciocínio como correto, parcialmente correto ou incorreto.');
      L.push('- Explique objetivamente os pontos corretos e incorretos.');
      L.push('- Identifique informações importantes que deixei de mencionar.');
      L.push('- Considere respostas alternativas tecnicamente válidas.');
      L.push('- Faça uma pergunta complementar quando necessário.');
      L.push('');
      L.push('Não concorde automaticamente comigo.');
      L.push('Se eu não souber responder, ofereça uma pequena pista ou permita uma nova tentativa antes da explicação completa.');
      L.push('Quando uma resposta depender de fabricante, plataforma, versão ou contexto, esclareça essa condição.');
      L.push('Se uma sigla for ambígua, peça esclarecimento.');
      L.push('Mais adiante na sessão, retome com perguntas diferentes os conceitos em que eu tiver dificuldade.');
      L.push('As perguntas complementares não entram na conta das ' + N + ' principais, mas evite prolongar demais a sessão.');
      L.push('');
      L.push('Ao final, apresente:');
    }
    RELATORIO.forEach(function (r) { L.push('- ' + r); });
    L.push('');
    L.push('Baseie o feedback exclusivamente no meu desempenho nesta sessão. Não invente referências e não afirme que tenho competência profissional comprovada com base nestas respostas. Sinalize incertezas e, sempre que possível, apoie-se em documentação oficial e RFCs.');
    L.push('');
    L.push(o.canal === 'voz'
      ? 'Estou usando o modo de voz: mantenha perguntas e explicações naturais, objetivas e adequadas a uma conversa. Evite tabelas, listas longas e blocos de código; se precisar citar um comando, diga-o por extenso.'
      : 'Estou respondendo por texto: mantenha as mensagens objetivas e use comandos ou trechos de saída curtos quando ajudarem.');
    L.push('');
    L.push('Comece pela primeira pergunta.');
    return { ok: true, erros: [], avisos: v.avisos, texto: L.join('\n') };
  }

  /* o prompt que o autor usa nos estudos dele (exemplo para copiar e adaptar) */
  var EXEMPLO_AUTOR = [
    'Atue como meu mentor técnico especializado em redes de computadores.',
    '',
    'Sou analista de redes pleno em uma multinacional, possuo certificação CCNA e atualmente estudo para o CCNP Enterprise, especificamente para o exame ENCOR.',
    '',
    'Até o momento, estudei:',
    '',
    '- Arquiteturas de processamento centralizado e distribuído.',
    '- SSO.',
    '- SDM.',
    '- RSTP.',
    '- MST.',
    '- EIGRP.',
    '- OSPFv3.',
    '- BGP.',
    '- Multicast.',
    '',
    'Quero realizar uma sessão de Fixação Ativa para identificar se realmente compreendi os conteúdos estudados.',
    '',
    'Faça 12 perguntas principais, com dificuldade progressiva e compatível com meu nível de conhecimento.',
    '',
    'Faça somente uma pergunta por vez e aguarde minha resposta.',
    '',
    'Não revele a resposta antes da minha tentativa.',
    '',
    'Priorize perguntas abertas, cenários práticos, troubleshooting, interpretação de protocolos e comparação entre tecnologias.',
    '',
    'Após cada resposta:',
    '',
    '- Classifique meu raciocínio como correto, parcialmente correto ou incorreto.',
    '- Explique objetivamente os pontos corretos e incorretos.',
    '- Identifique informações importantes que deixei de mencionar.',
    '- Considere respostas alternativas tecnicamente válidas.',
    '- Faça uma pergunta complementar quando necessário.',
    '',
    'Não concorde automaticamente comigo.',
    '',
    'Caso eu não saiba responder, ofereça uma pequena pista ou permita uma nova tentativa antes da explicação completa.',
    '',
    'Quando uma resposta depender de fabricante, plataforma, versão ou contexto, esclareça essa condição.',
    '',
    'Caso uma sigla seja ambígua, solicite esclarecimento.',
    '',
    'Retome posteriormente os conceitos em que apresentei dificuldades, utilizando perguntas diferentes.',
    '',
    'As perguntas complementares não precisam ser contabilizadas entre as 12 principais, mas evite prolongar excessivamente a sessão.',
    '',
    'Ao final, apresente:',
    '',
    '- Pontos fortes demonstrados.',
    '- Assuntos efetivamente avaliados.',
    '- Conceitos compreendidos.',
    '- Conceitos parcialmente compreendidos.',
    '- Erros técnicos identificados.',
    '- Assuntos ainda não avaliados.',
    '- Prioridades de revisão.',
    '- Sugestões de exercícios e laboratórios.',
    '- Recomendações para uma próxima sessão.',
    '',
    'Baseie o feedback exclusivamente no desempenho demonstrado durante a sessão.',
    '',
    'Não invente referências ou atribua competência profissional comprovada apenas com base nas minhas respostas.',
    '',
    'Sinalize incertezas e utilize documentação oficial e RFCs quando possível.',
    '',
    'Como estou utilizando o modo de voz, mantenha perguntas e explicações naturais, objetivas e adequadas a uma conversa.',
    '',
    'Comece pela primeira pergunta.'
  ].join('\n');

  return { QTDS: QTDS, TIPOS: TIPOS, CANAIS: CANAIS, DIFS: DIFS, FOCOS: FOCOS, LIM: LIM, PADRAO: PADRAO,
    listaAssuntos: listaAssuntos, normalizar: normalizar, validar: validar, gerar: gerar, EXEMPLO_AUTOR: EXEMPLO_AUTOR };
}));
