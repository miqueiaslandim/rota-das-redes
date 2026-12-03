/* Regressões para histórico local e critérios de atividades da Central. */
'use strict';
const assert = require('node:assert/strict');
const Store = require('../../js/store.js');
const RDR = require('../../js/rdr.js');
const incident = 'inc-ospf-filial';
const blank = () => ({ labs: {}, tickets: {}, qh: {}, trlv: {}, pcapN: 0, noc: {},
  trainer: { answered: 0, correct: 0, streak: 0, best: 0 }, quiz: { best: {} }, placement: null,
  gm: { xp: 0, once: {}, badges: {} } });
const attempt = (fields = {}) => ({score: 85, rubric: 3, mode: 'treino', blind: false, restored: true,
  rootCorrected: true, understood: true, validated: true, closedAt: 1796250000000, outcome: 'resolvido', ...fields});
const resolved = attempt({understood: false});
const understood = attempt({restored: false, rootCorrected: false, validated: false, outcome: 'nao-resolvido'});
const key = 'treino-a';
function put(state, id, result) {
  const data = {sc: result.score, r: Number(result.restored), u: Number(result.understood), n: 1,
    a: result.blind ? result.score : 0, an: Number(result.mode === 'avaliacao'), rv: result.rubric, attempts: {[id]: result}};
  state.noc[incident] = data;
  return state;
}
const criterion = RDR.get('rdr-np').criterios.find(c => c.tipo === 'central');
const credit = S => RDR.medir(criterion, {S, INCIDENTES: [incident]}).atual;
const mem = new Map();
const storage = {get length() { return mem.size; }, key(i) { return [...mem.keys()][i]; },
  getItem(k) { return mem.get(k) ?? null; }, setItem(k, v) { mem.set(k, String(v)); }, removeItem(k) { mem.delete(k); }};
let failed = 0, total = 0;
function test(title, run) {
  total++;
  try { run(); console.log('PASS', title); }
  catch (error) { failed++; console.log('FAIL', title, error.message); }
}
test('FUNC-01: associação de nota e rubrica na carga, no backup e na importação', () => {
  const st = Store.create({storage, blank});
  const S = put(st.load().state, key, attempt());
  assert.equal(st.save(S).persisted, true);
  const fromDisk = Store.create({storage, blank}).load().state;
  const fromBackup = Store.parseImport(st.exportText(S), blank);
  assert.ok(fromBackup.ok, fromBackup.error);
  for (const state of [fromDisk, fromBackup.data]) {
    assert.equal(state.noc[incident].rv, 3);
    assert.deepEqual(state.noc[incident].attempts[key], attempt());
  }
});
test('FUNC-01: legado sem rubrica preserva nota sem ganhar proveniência no empate', () => {
  const legacy = blank(); legacy.noc[incident] = { sc: 95, r: 1, u: 1, n: 4 };
  const latest = put(blank(), key, attempt({score: 93}));
  const merged = Store.mergeInto(legacy, latest);
  assert.equal(merged.noc[incident].sc, 95);
  assert.equal(merged.noc[incident].rv, undefined);
  assert.equal(merged.noc[incident].n, 5);
  assert.equal(merged.noc[incident].attempts[key].score, 93);
});
test('FUNC-01: o melhor resultado leva sua rubrica e tentativa duplicada não altera o histórico', () => {
  const two = put(blank(), key, attempt({score: 92, rubric: 2}));
  const three = put(blank(), 'treino-b', attempt({score: 89}));
  const merged = Store.mergeInto(two, three);
  Store.mergeInto(merged, three);
  assert.equal(merged.noc[incident].sc, 92);
  assert.equal(merged.noc[incident].rv, 2);
  assert.equal(merged.noc[incident].n, 2);
  assert.equal(merged.noc[incident].attempts[key].rubric, 2);
  assert.equal(merged.noc[incident].attempts['treino-b'].rubric, 3);
});
test('FUNC-02: tentativas complementares e registros legados não comprovam uma prática completa', () => {
  const s = Store.mergeInto(put(blank(), key, resolved), put(blank(), 'treino-b', understood));
  assert.equal(s.noc[incident].r, 1);
  assert.equal(s.noc[incident].u, 1);
  assert.equal(credit(s), 0);
  const legacy = blank(); legacy.noc[incident] = {r: 1, u: 1, n: 2};
  assert.equal(credit(legacy), 0);
  Store.mergeInto(s, put(blank(), 'treino-c', attempt({validated: false})));
  assert.equal(credit(s), 0);
  Store.mergeInto(s, put(blank(), 'treino-d', attempt()));
  assert.equal(credit(s), 1);
});
test('PRIV-03: contadores PCAP legados ou repetidos não são evidência de competência em RDR-NT', () => {
  assert.ok(!RDR.get('rdr-nt').criterios.some(c => c.tipo === 'pcap'));
  const state = blank(); state.pcapN = 20; state.gm.pcaps = 20; state.gm.xp = 3000;
  const ctx = {S: state, INCIDENTES: [incident]};
  assert.equal(RDR.avaliar('rdr-nt', ctx).cumpridos, 0);
});
console.log(`${total - failed}/${total}`);
process.exitCode = failed ? 1 : 0;
