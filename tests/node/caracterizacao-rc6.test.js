// RC.6 · M1 · caracterização: notas, aprovações, tentativa aberta e marca final do RDR-NT das fixtures históricas
// (gravadas pelo código real de b05, rc4 e rc5 em tests/fixtures/rc6/) continuam iguais ao resultado calculado pela
// baseline 4fd1ccd, em cada tipo de operação: carga (migração), recarga, Merge, Replace, Reset e recuperação por cópia.
// Passa na baseline. Não força falha artificial: é o comportamento que a RC.6 precisa preservar.
const assert = require('assert'), fs = require('fs'), path = require('path');
global.window = global;
const RAIZ = path.join(__dirname, '..', '..');
const D = require(path.join(RAIZ, 'js', 'data-desafios.js')), R = require(path.join(RAIZ, 'js', 'rdr.js'));
const Store = require(path.join(RAIZ, 'js', 'store.js')), Game = require(path.join(RAIZ, 'js', 'gamify.js'));
let n = 0, f = 0; const t = (name, fn) => { try { fn(); n++; console.log('PASS', name); } catch (e) { f++; console.log('FAIL', name, '::', e && e.message); } };
class LS { constructor() { this.m = new Map(); } get length() { return this.m.size; } key(i) { return [...this.m.keys()][i] ?? null; }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; } setItem(k, v) { this.m.set(k, String(v)); } removeItem(k) { this.m.delete(k); } }
const blank = () => ({ labs: {}, tickets: {}, qh: {}, trlv: {}, pcapN: 0, noc: {}, desafios: {}, trainer: { answered: 0, correct: 0, streak: 0, best: 0 }, quiz: { best: {} }, placement: null, gm: Game.blankGm() });
/* opções do Store como a aplicação as monta (js/app.js). Na baseline: só a proteção da retenção. */
function opcoesApp() {
  if (typeof R.opcoesStore === 'function') return R.opcoesStore({ DESAFIOS: D });
  return { protegeTentativa: (rec, tt) => { const c = R.corrigir(R.get(rec), tt, D[rec]); return !!(c && c.aprovado); } };
}
let clock = Date.UTC(2026, 11, 6, 12); const now = () => new Date(clock++); let rnd = 0; const rand = () => 'c' + (++rnd).toString(36);
const mk = ls => Store.create(Object.assign({ storage: ls, blank, now, rand }, opcoesApp()));
function avalia(S) {
  const out = { xp: S.gm.xp, desafios: {} };
  ['rdr-nf', 'rdr-np', 'rdr-an', 'rdr-nt'].forEach(rec => {
    const d = R.desafio(rec, { S, DESAFIOS: D });
    out.desafios[rec] = {
      encerradas: (d.tentativas || []).map(x => x.r ? { id: x.id, acertos: x.r.acertos, total: x.r.total, nota: x.r.nota, aprovado: x.r.aprovado } : { id: x.id, incidente: x.incidente, aprovado: x.aprovado }),
      aberta: d.aberta ? { id: d.aberta.id, resp: d.aberta.t.resp } : null,
      aprovada: d.aprovada ? d.aprovada.id : null
    };
  });
  return out;
}
const FX = ['schema2-b05', 'schema2-rc4', 'schema3-rc5'].map(nome => JSON.parse(fs.readFileSync(path.join(RAIZ, 'tests', 'fixtures', 'rc6', nome + '.json'), 'utf8')));
const lsDe = fx => { const ls = new LS(); Object.entries(fx.chaves).forEach(([k, v]) => ls.setItem(k, v)); return ls; };
const exportado = fx => JSON.stringify({ app: 'rota-das-redes', schema: fx.schema, exportedAt: '2026-12-05T00:00:00.000Z', data: JSON.parse(fx.chaves['rota-das-redes:v2']).data });

FX.forEach(fx => {
  t(fx.nome + ': carga (migração na leitura) preserva notas, aprovações, aberta e marca final', () => {
    const S = mk(lsDe(fx)).load().state;
    assert.deepStrictEqual(avalia(S), fx.esperadoBaseline);
  });
  t(fx.nome + ': gravação e recarga preservam o mesmo resultado', () => {
    const ls = lsDe(fx), st = mk(ls), S = st.load().state; const s1 = st.save(S); assert.ok(s1.persisted, 'gravação não confirmada');
    assert.deepStrictEqual(avalia(mk(ls).load().state), fx.esperadoBaseline);
  });
  t(fx.nome + ': Merge do backup num navegador vazio e repetido (idempotente) reproduz o resultado', () => {
    const ls = new LS(), st = mk(ls), S = st.load().state, p = st.parseImport(exportado(fx));
    assert.ok(p.ok, p.error);
    assert.ok(st.applyImport(S, p, 'merge').ok); assert.ok(st.applyImport(S, st.parseImport(exportado(fx)), 'merge').ok);
    assert.deepStrictEqual(avalia(mk(ls).load().state).desafios, fx.esperadoBaseline.desafios);
  });
  t(fx.nome + ': Replace voluntário por um arquivo vazio remove as tentativas e guarda a cópia antes-de-importar', () => {
    const ls = lsDe(fx), st = mk(ls), S = st.load().state;
    const vazio = JSON.stringify({ app: 'rota-das-redes', schema: 2, exportedAt: '2026-12-05T00:00:00.000Z', data: blank() });
    const r = st.applyImport(S, st.parseImport(vazio), 'replace'); assert.ok(r.ok, r.error);
    const a = avalia(mk(ls).load().state);
    Object.values(a.desafios).forEach(d => { assert.strictEqual(d.aprovada, null); assert.strictEqual(d.encerradas.length, 0); });
    assert.ok(st.listBackups().some(b => b.why === 'antes-de-importar'), 'sem cópia antes-de-importar');
  });
  t(fx.nome + ': Reset autorizado apaga, guarda antes-de-apagar e a recuperação pela cópia devolve o resultado', () => {
    const ls = lsDe(fx), st = mk(ls), S = st.load().state;
    assert.ok(st.reset(S).ok);
    const S2 = mk(ls).load().state; Object.values(avalia(S2).desafios).forEach(d => assert.strictEqual(d.aprovada, null));
    const bk = st.listBackups().find(b => b.why === 'antes-de-apagar'); assert.ok(bk, 'sem cópia antes-de-apagar');
    const env = JSON.parse(st.readBackup(bk.key)), st2 = mk(ls), S3 = st2.load().state;
    const p = st2.parseImport(JSON.stringify({ app: 'rota-das-redes', schema: env.schema, exportedAt: '2026-12-06T00:00:00.000Z', data: env.data }));
    assert.ok(p.ok, p.error); assert.ok(st2.applyImport(S3, p, 'replace').ok);
    assert.deepStrictEqual(avalia(mk(ls).load().state).desafios, fx.esperadoBaseline.desafios);
  });
});

console.log('\n' + n + ' passaram, ' + f + ' falharam');
process.exit(f ? 1 : 0);
