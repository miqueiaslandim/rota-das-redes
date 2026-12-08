// RC.6 · M1 · caracterização: o catálogo histórico da revisão r1 (banco v1.2, 13436c4) continua íntegro.
// Falha se qualquer enunciado, alternativa, gabarito (opts[0]), explicação, identificador, competência, corte ou tamanho
// da forma mudar, ou se a ordem histórica das alternativas (RDR.ordemOpcoes) deixar de ser reconstruída igual.
// Passa na baseline 4fd1ccd. Uma futura revisão r2 NÃO pode ser feita editando a r1: ela precisa de arquivo próprio.
const assert = require('assert'), fs = require('fs'), path = require('path'), crypto = require('crypto');
global.window = global;
const RAIZ = path.join(__dirname, '..', '..'), FX = path.join(RAIZ, 'tests', 'fixtures', 'catalogo-r1');
const D = require(path.join(RAIZ, 'js', 'data-desafios.js')), R = require(path.join(RAIZ, 'js', 'rdr.js'));
const cat = JSON.parse(fs.readFileSync(path.join(FX, 'catalogo-r1.json'), 'utf8'));
const ordem = JSON.parse(fs.readFileSync(path.join(FX, 'ordem-opcoes-r1.json'), 'utf8'));
const man = JSON.parse(fs.readFileSync(path.join(FX, 'manifesto.json'), 'utf8'));
let n = 0, f = 0; const t = (name, fn) => { try { fn(); n++; console.log('PASS', name); } catch (e) { f++; console.log('FAIL', name, '::', e && e.message); } };
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
function canon(x) {
  if (Array.isArray(x)) return '[' + x.map(canon).join(',') + ']';
  if (x && typeof x === 'object') return '{' + Object.keys(x).sort().map(k => JSON.stringify(k) + ':' + canon(x[k])).join(',') + '}';
  return JSON.stringify(x);
}

t('manifesto: os arquivos congelados conferem com os hashes registrados', () => {
  assert.strictEqual(sha(canon(cat)), man.sha256Catalogo, 'catalogo-r1.json alterado');
  assert.strictEqual(sha(canon(ordem)), man.sha256Ordem, 'ordem-opcoes-r1.json alterado');
  assert.strictEqual(man.total, 75); assert.strictEqual(cat.revisao, 'r1'); assert.strictEqual(cat.criterios, '1.2');
});
t('js/data-desafios.js é byte a byte o arquivo da r1 (5f035b98…, igual ao de 13436c4)', () => {
  assert.strictEqual(sha(fs.readFileSync(path.join(RAIZ, 'js', 'data-desafios.js'))), man.sha256Arquivo);
  assert.strictEqual(man.sha256Arquivo, '5f035b98065fedbb6913367644c8d1d49a449194e6eee0a653a04467f65c2507');
});
t('banco carregado = catálogo r1 (75 itens; enunciados, alternativas, gabaritos, explicações, IDs, cortes)', () => {
  const recs = Object.keys(D).sort();
  assert.deepStrictEqual(recs, Object.keys(cat.reconhecimentos).sort());
  recs.forEach(rec => {
    const a = D[rec], b = cat.reconhecimentos[rec];
    assert.strictEqual(a.perguntas, b.perguntas, rec + ' perguntas'); assert.strictEqual(a.minimo, b.minimo, rec + ' mínimo');
    assert.strictEqual(canon(a.competencias), canon(b.competencias), rec + ' competências');
    assert.strictEqual(canon(a.banco), canon(b.banco), rec + ' banco');
  });
  const ids = []; recs.forEach(rec => D[rec].banco.forEach(q => ids.push(q.id)));
  assert.strictEqual(ids.length, 75); assert.strictEqual(new Set(ids).size, 75, 'IDs duplicados');
  recs.forEach(rec => D[rec].banco.forEach(q => assert.strictEqual(sha(canon(Object.assign({ rec }, q))), man.itens[q.id], 'item alterado: ' + q.id)));
});
t('contrato do gabarito: 4 alternativas por item; opts[0] é a correta (convenção documentada no banco)', () => {
  const src = fs.readFileSync(path.join(RAIZ, 'js', 'data-desafios.js'), 'utf8');
  assert.ok(src.includes('opts[0] é a alternativa correta'), 'convenção do índice zero não está mais documentada no banco');
  Object.keys(D).forEach(rec => D[rec].banco.forEach(q => { assert.strictEqual(q.opts.length, 4, q.id); assert.strictEqual(new Set(q.opts).size, 4, q.id + ' alternativas repetidas'); }));
});
t('ordem histórica das alternativas: ordemOpcoes reconstrói os vetores congelados (5 tentativas × 75 itens)', () => {
  let k = 0;
  Object.keys(ordem).forEach(tid => Object.keys(ordem[tid]).forEach(qid => { k++; assert.deepStrictEqual(R.ordemOpcoes(tid, qid, 4), ordem[tid][qid], tid + '/' + qid); }));
  assert.strictEqual(k, 375);
});
t('ordem histórica: posição exibida da correta é reconstruível e a correção usa o índice canônico, não a posição', () => {
  const rec = 'rdr-nf', cfg = D[rec], ids = cfg.banco.map(q => q.id), tid = 'dsf-r1-vetor-a';
  const resp = ids.map(qid => ordem[tid][qid][ordem[tid][qid].indexOf(0)]); // clicar, em cada questão, na posição onde a correta apareceu
  const c = R.corrigir(R.get(rec), { v: '1.2', ids, resp, ini: 1, fim: 2 }, cfg);
  assert.ok(c && c.acertos === 20 && c.aprovado, JSON.stringify(c));
  const pos = ids.map(qid => ordem[tid][qid].indexOf(0)); assert.ok(pos.some(p => p !== 0), 'a ordem exibida deveria variar');
});

/* cenário r1 da Central (tentativas finais do RDR-NT): os três incidentes definidos em js/sim-incidents.js desde 6f79215 */
t('cenário r1: js/sim-incidents.js igual ao da baseline (1045c525…, inalterado desde 6f79215)', () => {
  assert.strictEqual(sha(fs.readFileSync(path.join(RAIZ, 'js', 'sim-incidents.js'))), '1045c5257c0ca1d6bafdb5347bec82cc7204dc112d7b3396387cf7798f905f9f',
    'a definição dos incidentes mudou: uma mudança de cenário exige revisão nova (REVISAO_CENARIO), não edição da r1');
});
t('cenário r1: a lista de incidentes do RDR (INCIDENTES_R1) é a do simulador', () => {
  if (!R.INCIDENTES_R1) { console.log('  (baseline sem INCIDENTES_R1: verificação não aplicável)'); return; }
  const I = require(path.join(RAIZ, 'js', 'sim-incidents.js'));
  assert.deepStrictEqual(I.list.map(d => d.id).slice().sort(), R.INCIDENTES_R1.slice().sort());
});

console.log('\n' + n + ' passaram, ' + f + ' falharam');
process.exit(f ? 1 : 0);
