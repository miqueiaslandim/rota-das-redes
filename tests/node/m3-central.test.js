// RC.6 · M3 · AD-C (D-04): atendimentos da Central em andamento no arquivo de progresso (bloco opcional "central").
// [N] nova capacidade · [K] contrato anterior mantido. Dados sintéticos (registros gerados pelo próprio motor).
const assert = require('assert'), path = require('path');
global.window = global;
const RAIZ = path.join(__dirname, '..', '..');
const Store = require(path.join(RAIZ, 'js', 'store.js')), Game = require(path.join(RAIZ, 'js', 'gamify.js'));
const SS = require(path.join(RAIZ, 'js', 'sim-session.js'));
let n = 0, f = 0; const t = (name, fn) => { try { fn(); n++; console.log('PASS', name); } catch (e) { f++; console.log('FAIL', name, '::', e && e.message); } };

const blank = () => ({ labs: {}, tickets: {}, qh: {}, trlv: {}, pcapN: 0, noc: {}, desafios: {}, trainer: { answered: 0, correct: 0, streak: 0, best: 0 }, quiz: { best: {} }, placement: null, gm: Game.blankGm() });
const now = () => new Date(Date.UTC(2026, 11, 6, 20));
const S = blank(); S.gm.xp = 120; S.tickets = { t1: true };
const reg = (id, mode) => { const s = SS.create(id, { mode }); s.run('PC', 'ping 203.0.113.10'); return Object.assign(s.toRecord(), { upd: 1700000000000, attemptId: 'sintetico-' + mode }); };
const itens = { 'avaliacao:inc-bgp-parceiro': reg('inc-bgp-parceiro', 'avaliacao'), 'final:inc-bgp-parceiro': Object.assign(reg('inc-bgp-parceiro', 'avaliacao'), { final: 'rdr-nt' }) };

t('[K] sem atendimentos em andamento, o arquivo é igual ao formato anterior (sem campos novos)', () => {
  const o = JSON.parse(Store.exportarComCentral(S, now, {}).texto);
  assert.deepStrictEqual(Object.keys(o).sort(), ['app', 'check', 'data', 'exportedAt', 'schema']);
  assert.strictEqual(Store.exportarComCentral(S, now, null).texto, Store.exportText(S, now));
});
t('[N] ida e volta: o bloco volta inteiro e o progresso não muda', () => {
  const ex = Store.exportarComCentral(S, now, itens); assert.strictEqual(ex.incluidos, 2); assert.strictEqual(ex.fora, 0);
  const pr = Store.parseImport(ex.texto, blank);
  assert.ok(pr.ok); assert.strictEqual(pr.centralInvalida, false);
  assert.deepStrictEqual(pr.central, JSON.parse(JSON.stringify(itens)));
  assert.strictEqual(pr.data.gm.xp, 120); assert.deepStrictEqual(pr.data.tickets, { t1: true });
  assert.ok(!('central' in pr.data), 'o bloco não entra nos dados de progresso');
});
t('[N] bloco adulterado ou de versão desconhecida: recusado inteiro, o progresso continua importável', () => {
  const o = JSON.parse(Store.exportarComCentral(S, now, itens).texto);
  o.central.itens['avaliacao:inc-bgp-parceiro'].clock = 1;
  let pr = Store.parseImport(JSON.stringify(o), blank); assert.ok(pr.ok); assert.strictEqual(pr.central, null); assert.strictEqual(pr.centralInvalida, true);
  const o2 = JSON.parse(Store.exportarComCentral(S, now, itens).texto); o2.central.v = 2; o2.checkCentral = Store.hash(JSON.stringify(o2.central));
  pr = Store.parseImport(JSON.stringify(o2), blank); assert.ok(pr.ok); assert.strictEqual(pr.central, null); assert.strictEqual(pr.centralInvalida, true);
});
t('[K] arquivo sem o bloco (versões anteriores): nada a restaurar, sem aviso', () => {
  const pr = Store.parseImport(Store.exportText(S, now), blank); assert.ok(pr.ok); assert.strictEqual(pr.central, null); assert.strictEqual(pr.centralInvalida, false);
});
t('[N] o arquivo nunca passa de 1 MiB: atendimentos que não cabem saem do arquivo (contados), o progresso fica', () => {
  // o progresso sozinho cabe; os atendimentos em andamento crescem até passar do que sobra do limite
  const grande = blank(); grande.gm.xp = 7;
  const sobra = Store.MAX_IMPORT_BYTES - Store.utf8Bytes(Store.exportText(grande, now));
  const itensGrandes = Object.assign({}, itens); let i = 0;
  while (Store.utf8Bytes(JSON.stringify({ v: 1, itens: itensGrandes })) < sobra + 10) itensGrandes['treino:inc-ospf-filial-' + (i++)] = reg('inc-ospf-filial', 'treino');
  const ex = Store.exportarComCentral(grande, now, itensGrandes);
  assert.strictEqual(ex.incluidos, 0); assert.strictEqual(ex.fora, Object.keys(itensGrandes).length);
  assert.ok(Store.utf8Bytes(ex.texto) <= Store.MAX_IMPORT_BYTES); assert.ok(!('central' in JSON.parse(ex.texto)));
  const cabe = Store.exportarComCentral(grande, now, itens); assert.strictEqual(cabe.incluidos, 2); assert.ok(Store.utf8Bytes(cabe.texto) <= Store.MAX_IMPORT_BYTES);
});
t('[K] versões anteriores (rc.5) continuam recusando o arquivo de esquema 4, com ou sem o bloco', () => {
  const Old = require(path.join(RAIZ, 'tests', 'fixtures', 'stores-antigas', 'rc5', 'store.js'));
  const pr = Old.parseImport(Store.exportarComCentral(S, now, itens).texto, blank);
  assert.ok(!pr.ok && /mais nova/.test(pr.error), JSON.stringify(pr).slice(0, 160));
});
t('[N] os registros exportados continuam válidos para a retomada (checkRecord)', () => {
  const pr = Store.parseImport(Store.exportarComCentral(S, now, itens).texto, blank);
  Object.keys(pr.central).forEach(k => assert.strictEqual(SS.checkRecord(pr.central[k]), null, k));
});

console.log(n + ' passaram, ' + f + ' falharam');
if (f) process.exit(1);
