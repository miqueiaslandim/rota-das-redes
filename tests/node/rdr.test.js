// Reconhecimentos RDR (js/rdr.js): critérios públicos e versionados, elegibilidade recalculada das atividades,
// texto sem dados pessoais, PDF mínimo válido (desligado por padrão) e nenhuma alegação enganosa.
const assert = require('assert');
global.window = global;
['data-quiz', 'data-trilha', 'data-plano', 'data-labs'].forEach(f => require(__dirname + '/../../js/' + f + '.js'));
const P = require(__dirname + '/../../js/progress.js'), R = require(__dirname + '/../../js/rdr.js'), I = require(__dirname + '/../../js/sim-incidents.js');
let n = 0, f = 0; const t = (name, fn) => { try { fn(); n++; console.log('PASS', name); } catch (e) { f++; console.log('FAIL', name, e && e.message); } };
const blank = () => ({ labs: {}, tickets: {}, qh: {}, trlv: {}, pcapN: 0, noc: {}, trainer: { answered: 0, correct: 0, streak: 0, best: 0 }, quiz: { best: {} }, gm: { xp: 0, badges: {}, once: {}, pcaps: 0 } });
const ctx = S => ({ S, QUIZ: window.QUIZ, LINES: window.LINES, TICKETS: window.TICKETS, INCIDENTES: I.list.map(d => d.id), estacaoDominada: st => P.station(S, st, window.QUIZ).done });

t('catálogo: quatro reconhecimentos com siglas e cores próprias, critérios versionados', () => {
  assert.deepStrictEqual(R.CATALOGO.map(r => r.sigla), ['RDR-NF', 'RDR-NP', 'RDR-AN', 'RDR-NT']);
  assert.ok(/^\d+\.\d+$/.test(R.VERSAO_CRITERIOS)); assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(R.VIGENCIA));
  R.CATALOGO.forEach(r => { assert.ok(r.criterios.length >= 3, r.id); assert.ok(/^#[0-9A-F]{6}$/i.test(r.cor)); r.criterios.forEach(c => assert.ok(c.texto && c.tipo, r.id + ' ' + c.id)); });
});
t('nenhum texto usa "Certified" nem sugere equivalência ou vínculo com a Cisco', () => {
  /* só os textos que alguém lê (ids técnicos como inc-bgp-parceiro ficam de fora) */
  const txt = R.CATALOGO.map(r => [r.sigla, r.nome, r.resumo].concat(r.criterios.map(c => c.texto)).join(' ')).join(' ') + R.AVISO + R.textoCompartilhar('rdr-nf', '');
  assert.ok(!/certified/i.test(txt)); assert.ok(!/equivale a (o )?CCN|equivalente ao CC|parceir|oficial da Cisco/i.test(txt));
  assert.ok(/não é certificação/i.test(R.AVISO) && /não equivale/i.test(R.AVISO));
});
t('estado vazio: nada cumprido, nada elegível', () => { R.CATALOGO.forEach(r => { const a = R.avaliar(r, ctx(blank())); assert.strictEqual(a.cumpridos, 0); assert.ok(!a.elegivel); assert.strictEqual(a.pct, 0); }); });
t('XP e medalhas sozinhos nunca cumprem critério', () => {
  const S = blank(); S.gm.xp = 10 ** 7; S.gm.badges = { first: 1, perfect: 1 }; Object.keys(S.gm.badges);
  R.CATALOGO.forEach(r => assert.strictEqual(R.avaliar(r, ctx(S)).cumpridos, 0, r.id));
});
t('RDR-NF: pré-requisitos só com quiz, estações, treino e laboratório; v1.2 exige também o desafio final', () => {
  const S = blank(); window.QUIZ.filter(q => q.lv === 1).forEach(q => S.qh[q.id] = 1);
  let a = R.avaliar('rdr-nf', ctx(S)); assert.ok(!a.elegivel);
  S.trlv = { 1: 30, 2: 30 }; S.trainer.correct = 25; S.pcapN = 1; window.TICKETS.filter(x => x.lv === 1).forEach(x => S.tickets[x.id] = true);
  a = R.avaliar('rdr-nf', ctx(S)); assert.ok(!a.elegivel, 'falta laboratório');
  S.labs.lab1 = true; a = R.avaliar('rdr-nf', ctx(S)); assert.ok(a.preRequisitos, JSON.stringify(a.criterios));
  assert.ok(!a.elegivel && a.estado === 'disponivel', 'v1.2: pré-requisitos sem o desafio final não dão o reconhecimento');
  S.qh[window.QUIZ.filter(q => q.lv === 1)[0].id] = 0; S.qh[window.QUIZ.filter(q => q.lv === 1)[1].id] = 0; S.qh[window.QUIZ.filter(q => q.lv === 1)[2].id] = 0; S.qh[window.QUIZ.filter(q => q.lv === 1)[3].id] = 0; S.qh[window.QUIZ.filter(q => q.lv === 1)[4].id] = 0;
  assert.ok(!R.avaliar('rdr-nf', ctx(S)).preRequisitos, 'errar de novo tira o critério: a elegibilidade é recalculada');
});
t('RDR-NT exige tentativa completa por incidente, avaliação às cegas e tickets', () => {
  const S = blank();
  const full = { outcome: 'resolvido', restored: true, rootCorrected: true, understood: true, validated: true };
  I.list.forEach(d => S.noc[d.id] = { sc: 90, r: 1, u: 1, n: 1 });
  const central = () => R.avaliar('rdr-nt', ctx(S)).criterios.find(c => c.id === 'central').ok;
  assert.equal(central(), false, 'agregados antigos não provam a tentativa');
  I.list.forEach(d => S.noc[d.id].attempts = { a: { ...full } });
  assert.equal(central(), true);
  assert.ok(!R.avaliar('rdr-nt', ctx(S)).elegivel);
  const r = S.noc[I.list[0].id];
  r.attempts.a.understood = false;
  r.attempts.b = { ...full, outcome: 'parcial', restored: false };
  assert.equal(central(), false, 'duas tentativas incompletas não contam');
  r.attempts.a.understood = true;
  Object.assign(S.noc[I.list[1].id].attempts.a, { mode: 'avaliacao', blind: true, score: 70 });
  window.TICKETS.slice(0, 8).forEach(x => S.tickets[x.id] = true);
  assert.ok(R.avaliar('rdr-nt', ctx(S)).preRequisitos, 'PCAP não é evidência de competência');
  assert.ok(!R.avaliar('rdr-nt', ctx(S)).elegivel, 'v1.2: sem o desafio final na Central, não há reconhecimento');
  S.noc['inc-inexistente'] = { attempts: { a: { mode: 'avaliacao', blind: true, score: 100 } } };
  S.noc[I.list[1].id].attempts.a.score = 69;
  assert.ok(!R.avaliar('rdr-nt', ctx(S)).preRequisitos, 'incidente desconhecido não conta');
});
t('valores estranhos no armazenamento não quebram nem contam', () => {
  const S = blank(); S.trainer.correct = 'muitos'; S.pcapN = -5; S.noc = { 'inc-ospf-filial': null }; S.labs = { lab1: 0 };
  R.CATALOGO.forEach(r => { const a = R.avaliar(r, ctx(S)); assert.ok(a.criterios.every(c => c.atual >= 0)); });
  assert.strictEqual(R.avaliar('nao-existe', ctx(S)), null);
});
t('texto de compartilhamento: sem nome, com aviso; URL só quando informada', () => {
  const a = R.textoCompartilhar('rdr-np', ''), b = R.textoCompartilhar('rdr-np', 'https://exemplo.invalid/#conquistas/rdr-np');
  assert.ok(/sem verificação independente/.test(a) && /não é certificação/.test(a) && !/http/.test(a)); assert.ok(b.endsWith('https://exemplo.invalid/#conquistas/rdr-np'));
  assert.strictEqual(R.nomeArquivo('rdr-np', 'png'), 'rota-das-redes-rdr-np.png');
});
t('nome opcional: só texto curto, sem controle nem inversão de direção', () => {
  assert.strictEqual(R.limparNome('  Ana‮\u0007   Souza '), 'Ana Souza'); assert.strictEqual(R.limparNome('x'.repeat(200)).length, 60);
  assert.strictEqual(R.limparNome(null), ''); assert.strictEqual(R.limparNome('<img src=x onerror=alert(1)>'), '<img src=x onerror=alert(1)>', 'é desenhado como texto, nunca interpretado');
});
t('PDF mínimo: cabeçalho, tabela xref com deslocamentos corretos e texto escapado', () => {
  const pdf = Buffer.from(R.pdfCom(new Uint8Array([255, 216, 255, 217]), 1, 1, ['RDR-NF · Network Foundations', 'Ação (teste) \\ barra'])).toString('latin1');
  assert.ok(pdf.startsWith('%PDF-1.4')); assert.ok(pdf.trimEnd().endsWith('%%EOF'));
  const sx = +pdf.match(/startxref\n(\d+)/)[1]; assert.ok(pdf.slice(sx).startsWith('xref'));
  [...pdf.slice(sx).matchAll(/(\d{10}) 00000 n/g)].forEach((m, i) => assert.ok(pdf.slice(+m[1]).startsWith((i + 1) + ' 0 obj'), 'objeto ' + (i + 1)));
  assert.ok(pdf.includes('(A\xe7\xe3o \\(teste\\) \\\\ barra) Tj'), 'acentos em WinAnsi e parênteses/barra escapados');
  const stream = pdf.match(/\/Length (\d+) >>\nstream\n/); assert.ok(stream);
});
console.log(n + '/' + (n + f)); process.exit(f ? 1 : 0);
