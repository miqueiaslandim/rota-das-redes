// Gerador de prompts da Fixação Ativa com IA (js/fixacao.js): todas as combinações de opções,
// validação de campos vazios e inválidos, coerência entre sessão de estudo e de avaliação.
const assert = require('assert');
const F = require(__dirname + '/../../js/fixacao.js');
let n = 0, f = 0; const t = (name, fn) => { try { fn(); n++; console.log('PASS', name); } catch (e) { f++; console.log('FAIL', name, e && e.message); } };

const BASE = { tipo: 'estudo', perfil: 'Estudante de redes, sem experiência profissional', cert: '', objetivo: 'Passar no CCNA',
  assuntos: 'VLANs e trunks\nSTP e RSTP\nOSPF em área única', qtd: 10, dif: 'progressiva', foco: 'combinacao', canal: 'voz' };
const op = (o) => Object.assign({}, BASE, o || {});

const DIF_TXT = { basica: 'nível básico', intermediaria: 'nível intermediário', avancada: 'nível avançado', progressiva: 'Aumente a dificuldade aos poucos', adaptativa: 'Ajuste a dificuldade conforme minhas respostas' };
const FOCO_TXT = { teoria: 'perguntas abertas sobre conceitos', pratica: 'configuração, comandos de verificação', troubleshooting: 'cenários de troubleshooting', comparacao: 'comparações entre tecnologias', combinacao: 'cenários práticos, troubleshooting, interpretação de protocolos e comparação' };
const RELATORIO = ['Pontos fortes demonstrados.', 'Assuntos efetivamente avaliados.', 'Conceitos compreendidos.', 'Conceitos parcialmente compreendidos.', 'Erros técnicos identificados.', 'Assuntos ainda não avaliados.', 'Prioridades de revisão.', 'Sugestões de exercícios e laboratórios.', 'Recomendações para uma próxima sessão.'];
/* o que uma sessão de avaliação NÃO pode pedir antes do fim */
const PROIBIDO_AVAL = ['Classifique meu raciocínio', 'ofereça uma pequena pista', 'Explique objetivamente os pontos', 'retome com perguntas diferentes', 'Não revele a resposta antes da minha tentativa', 'Depois de cada resposta:\n- Classifique', 'Ao final, apresente'];

let combos = 0;
t('todas as combinações geram um prompt coerente (2 tipos × 5 quantidades × 5 dificuldades × 5 focos × 2 canais)', () => {
  ['estudo', 'avaliacao'].forEach(tipo => F.QTDS.forEach(qtd => Object.keys(F.DIFS).forEach(dif => Object.keys(F.FOCOS).forEach(foco => ['voz', 'texto'].forEach(canal => {
    const tag = [tipo, qtd, dif, foco, canal].join('/');
    const r = F.gerar(op({ tipo, qtd, dif, foco, canal }));
    assert.ok(r.ok, tag + ' falhou: ' + JSON.stringify(r.erros));
    const x = r.texto;
    assert.ok(x.includes('Faça ' + qtd + ' perguntas principais.'), tag + ' sem a quantidade');
    assert.ok(x.includes('Se ' + qtd + ' perguntas não bastarem'), tag + ' sem aviso de cobertura');
    assert.ok(x.includes('diga quais assuntos não foram avaliados'), tag + ' sem pedir os não avaliados');
    ['VLANs e trunks', 'STP e RSTP', 'OSPF em área única'].forEach(a => assert.ok(x.includes('- ' + a + '.'), tag + ' sem o assunto ' + a));
    assert.ok(x.includes(DIF_TXT[dif]), tag + ' sem a dificuldade');
    assert.ok(x.includes(FOCO_TXT[foco]), tag + ' sem o foco');
    RELATORIO.forEach(item => assert.ok(x.includes('- ' + item), tag + ' sem o item final ' + item));
    assert.ok(x.includes('Faça somente uma pergunta por vez e aguarde minha resposta.'), tag);
    assert.ok(x.includes('Não invente referências') && x.includes('competência profissional comprovada') && x.includes('documentação oficial e RFCs'), tag + ' sem os limites do feedback');
    if (canal === 'voz') { assert.ok(x.includes('modo de voz') && !x.includes('por texto'), tag + ' canal'); }
    else { assert.ok(x.includes('respondendo por texto') && !x.includes('modo de voz'), tag + ' canal'); }
    if (tipo === 'avaliacao') {
      PROIBIDO_AVAL.forEach(p => assert.ok(!x.includes(p), tag + ' avaliação contém instrução de estudo: ' + p));
      ['Não diga se acertei ou errei, não corrija, não dê pistas e não revele respostas.', 'pergunta complementar neutra, sem sugerir a resposta certa', 'Somente ao final da sessão, apresente:', 'A correção de cada pergunta', 'Não elogie nem comente meu desempenho até o final.']
        .forEach(p => assert.ok(x.includes(p), tag + ' avaliação sem: ' + p));
      assert.ok(x.startsWith('Atue como avaliador'), tag);
      assert.ok(x.indexOf('A correção de cada pergunta') > x.indexOf('Somente ao final'), tag + ' correção antes do fim');
      if (dif === 'adaptativa') assert.ok(x.includes('sem comentar meu desempenho'), tag + ' adaptativa sem neutralidade');
    } else {
      ['Classifique meu raciocínio como correto, parcialmente correto ou incorreto.', 'ofereça uma pequena pista', 'Não concorde automaticamente comigo.', 'retome com perguntas diferentes', 'Considere respostas alternativas tecnicamente válidas.', 'Ao final, apresente:', 'Não revele a resposta antes da minha tentativa.']
        .forEach(p => assert.ok(x.includes(p), tag + ' estudo sem: ' + p));
      assert.ok(!x.includes('Durante a avaliação') && !x.includes('Somente ao final'), tag + ' estudo com instrução de avaliação');
      assert.ok(x.startsWith('Atue como meu mentor'), tag);
    }
    assert.ok(!/undefined|null|NaN|\[object/.test(x), tag + ' texto com valor vazio');
    assert.ok(!/ {2}|[ \t]$/m.test(x), tag + ' espaços sobrando');
    assert.ok(!/\.\./.test(x), tag + ' ponto duplicado');
    assert.ok(x.endsWith('Comece pela primeira pergunta.'), tag + ' final');
    combos++;
  })))));
  assert.strictEqual(combos, 500);
});

t('sem certificação: o prompt não inventa certificação e calibra pelo perfil', () => {
  const x = F.gerar(op({ cert: '' })).texto;
  assert.ok(x.includes('Não informei certificações: calibre o nível pelo meu perfil e pelo meu objetivo.'));
  assert.ok(!x.includes('Certificações:'));
  const y = F.gerar(op({ cert: 'CCNA' })).texto;
  assert.ok(y.includes('Certificações: CCNA.') && !y.includes('Não informei certificações'));
});

t('campos obrigatórios vazios ou só com espaços são recusados, um erro por campo', () => {
  const r = F.gerar(op({ perfil: '   ', objetivo: '\n\t', assuntos: ' \n \n' }));
  assert.ok(!r.ok && r.texto === '');
  assert.deepStrictEqual(r.erros.map(e => e.campo).sort(), ['assuntos', 'objetivo', 'perfil']);
  r.erros.forEach(e => assert.ok(e.msg.length > 15));
});

t('opções fora da lista são recusadas', () => {
  [['qtd', 7], ['qtd', 'dez'], ['qtd', 0], ['dif', 'extrema'], ['foco', ''], ['tipo', 'prova'], ['canal', 'video']].forEach(([k, v]) => {
    const r = F.gerar(op({ [k]: v }));
    assert.ok(!r.ok && r.erros.some(e => e.campo === k), k + '=' + v);
  });
  assert.ok(F.gerar(op({ qtd: '12' })).ok, 'quantidade como texto vinda do <select>');
});

t('limites de tamanho', () => {
  assert.ok(!F.gerar(op({ perfil: 'x'.repeat(201) })).ok);
  assert.ok(F.gerar(op({ perfil: 'x'.repeat(200) })).ok);
  assert.ok(!F.gerar(op({ cert: 'x'.repeat(121) })).ok);
  assert.ok(!F.gerar(op({ objetivo: 'x'.repeat(201) })).ok);
  assert.ok(!F.gerar(op({ assuntos: Array.from({ length: 31 }, (_, i) => 'Assunto ' + i).join('\n') })).ok);
  assert.ok(F.gerar(op({ assuntos: Array.from({ length: 30 }, (_, i) => 'Assunto ' + i).join('\n'), qtd: 20 })).ok);
  assert.ok(!F.gerar(op({ assuntos: 'x'.repeat(121) })).ok);
});

t('caracteres de controle e de direção de texto são removidos', () => {
  const r = F.gerar(op({ perfil: 'Analista\u0007 de‮ redes​', objetivo: 'ENCOR\u0000', assuntos: 'BGP⁦\nOSPF' }));
  assert.ok(r.ok);
  assert.ok(!/[\u0000-\u0008\u000b-\u001f\u007f​-‏‪-‮⁦-⁩]/.test(r.texto));
  assert.ok(r.texto.includes('Meu perfil: Analista de redes.'));
});

t('lista de assuntos: marcadores, numeração, repetidos, CRLF e uma linha só com vírgulas', () => {
  assert.deepStrictEqual(F.listaAssuntos('- VLAN\n* STP\n• OSPF\n1. BGP\n2) EIGRP\nvlan\n\n'), ['VLAN', 'STP', 'OSPF', 'BGP', 'EIGRP']);
  assert.deepStrictEqual(F.listaAssuntos('VLAN, STP; OSPF'), ['VLAN', 'STP', 'OSPF']);
  assert.deepStrictEqual(F.listaAssuntos('QoS\r\nIPv6'), ['QoS', 'IPv6']);
  assert.deepStrictEqual(F.listaAssuntos('802.1Q e trunks'), ['802.1Q e trunks']);
  assert.deepStrictEqual(F.listaAssuntos('OSPF, área única\nBGP'), ['OSPF, área única', 'BGP'], 'vírgula dentro de uma linha não divide quando há várias linhas');
});

t('aviso de cobertura só quando há mais assuntos que perguntas', () => {
  const muitos = Array.from({ length: 12 }, (_, i) => 'Assunto ' + i).join('\n');
  const r = F.gerar(op({ assuntos: muitos, qtd: 10 }));
  assert.ok(r.ok && r.avisos.some(a => a.campo === 'qtd' && /12 assuntos para 10 perguntas/.test(a.msg)));
  assert.ok(!F.gerar(op({ assuntos: muitos, qtd: 12 })).avisos.some(a => a.campo === 'qtd'));
});

t('aviso quando parece haver IP ou e-mail (dado real de empresa)', () => {
  assert.ok(F.gerar(op({ assuntos: 'OSPF entre 10.20.30.1 e 10.20.30.2' })).avisos.some(a => a.campo === 'dados'));
  assert.ok(F.gerar(op({ perfil: 'analista, fulano@empresa.com' })).avisos.some(a => a.campo === 'dados'));
  assert.ok(!F.gerar(op({ assuntos: 'OSPFv3\n802.1Q\nIPv4 /24' })).avisos.some(a => a.campo === 'dados'));
});

t('determinístico e sem alterar a entrada', () => {
  const o = op({ tipo: 'avaliacao' }), copia = JSON.stringify(o);
  assert.strictEqual(F.gerar(o).texto, F.gerar(o).texto);
  assert.strictEqual(JSON.stringify(o), copia);
});

t('com as escolhas do autor, o prompt gerado cobre todas as instruções do exemplo dele', () => {
  const r = F.gerar({ tipo: 'estudo', perfil: 'Analista de redes pleno em uma multinacional', cert: 'CCNA', objetivo: 'CCNP Enterprise, exame ENCOR',
    assuntos: 'Arquiteturas de processamento centralizado e distribuído\nSSO\nSDM\nRSTP\nMST\nEIGRP\nOSPFv3\nBGP\nMulticast', qtd: 12, dif: 'progressiva', foco: 'combinacao', canal: 'voz' });
  assert.ok(r.ok && !r.avisos.length);
  const ex = F.EXEMPLO_AUTOR;
  ['Faça 12 perguntas principais', 'Faça somente uma pergunta por vez e aguarde minha resposta.', 'Não revele a resposta antes da minha tentativa.',
    'Priorize perguntas abertas, cenários práticos, troubleshooting, interpretação de protocolos e comparação entre tecnologias.',
    '- Classifique meu raciocínio como correto, parcialmente correto ou incorreto.', '- Explique objetivamente os pontos corretos e incorretos.',
    '- Identifique informações importantes que deixei de mencionar.', '- Considere respostas alternativas tecnicamente válidas.',
    '- Faça uma pergunta complementar quando necessário.', 'Não concorde automaticamente comigo.',
    'Quando uma resposta depender de fabricante, plataforma, versão ou contexto, esclareça essa condição.', 'modo de voz', 'Comece pela primeira pergunta.']
    .forEach(p => { assert.ok(ex.includes(p), 'exemplo sem: ' + p); assert.ok(r.texto.includes(p), 'gerado sem: ' + p); });
  RELATORIO.forEach(item => { assert.ok(ex.includes('- ' + item)); assert.ok(r.texto.includes('- ' + item)); });
  ['SSO', 'SDM', 'RSTP', 'MST', 'EIGRP', 'OSPFv3', 'BGP', 'Multicast'].forEach(a => assert.ok(r.texto.includes('- ' + a + '.')));
});

t('o exemplo do autor não leva dado de empresa (nome, IP, e-mail)', () => {
  assert.ok(!/\b\d{1,3}(\.\d{1,3}){3}\b/.test(F.EXEMPLO_AUTOR));
  assert.ok(!/@/.test(F.EXEMPLO_AUTOR));
  assert.ok(F.EXEMPLO_AUTOR.includes('em uma multinacional'));
});

console.log(n + ' verificações, ' + f + ' falhas (' + combos + ' combinações)');
process.exit(f ? 1 : 0);
