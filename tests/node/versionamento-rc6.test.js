// RC.6 · M2 · versionamento das avaliações (INT-03), retenção por revisão (INT-02), conflitos (AD-E1, adendo E) e
// resíduos de CON-01 (backups datados e legados, importações repetidas). [R] falha na baseline 4fd1ccd · [N] nova capacidade.
// A revisão r2 usada aqui é FICTÍCIA e existe só neste teste (aprovação 6.1): não é conteúdo educacional e não é distribuída.
const assert = require('assert'), path = require('path');
global.window = global;
const RAIZ = path.join(__dirname, '..', '..');
const D = require(path.join(RAIZ, 'js', 'data-desafios.js')), R = require(path.join(RAIZ, 'js', 'rdr.js'));
const Store = require(path.join(RAIZ, 'js', 'store.js')), Game = require(path.join(RAIZ, 'js', 'gamify.js'));
let n = 0, f = 0; const t = (name, fn) => { try { fn(); n++; console.log('PASS', name); } catch (e) { f++; console.log('FAIL', name, '::', e && e.message); } };
class LS { constructor() { this.m = new Map(); } get length() { return this.m.size; } key(i) { return [...this.m.keys()][i] ?? null; }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; } setItem(k, v) { this.m.set(k, String(v)); } removeItem(k) { this.m.delete(k); } }
const blank = () => ({ labs: {}, tickets: {}, qh: {}, trlv: {}, pcapN: 0, noc: {}, desafios: {}, trainer: { answered: 0, correct: 0, streak: 0, best: 0 }, quiz: { best: {} }, placement: null, gm: Game.blankGm() });
const clone = x => JSON.parse(JSON.stringify(x));
const temRev = typeof R.bancoRevisao === 'function';
const APP = extra => temRev ? R.opcoesStore(Object.assign({ DESAFIOS: D }, extra || {}))
  : { protegeTentativa: (rec, tt) => { const c = R.corrigir(R.get(rec), tt, D[rec]); return !!(c && c.aprovado); } };
let clock = Date.UTC(2026, 11, 6, 15); const now = () => new Date(clock++); let rnd = 0; const rand = () => 'v' + (++rnd).toString(36);
const ids = (rec, B) => (B || D)[rec].banco.map(q => q.id);
const tent = (rec, acertos, ini, fim, extra, B) => { const x = Object.assign({ v: '1.2', rb: 'r1', ids: ids(rec, B), resp: ids(rec, B).map((_, i) => i < acertos ? 0 : 1), at: ids(rec, B).map(() => 0), ini }, extra || {}); if (fim !== undefined) x.fim = fim; return x; };
const merge = (x, y) => { const a = blank(), b = blank(); a.desafios['rdr-nf'] = { tentativas: { 'dsf-mesma-000001': clone(x) } }; b.desafios['rdr-nf'] = { tentativas: { 'dsf-mesma-000001': clone(y) } };
  return Store.mergeInto(a, b).desafios['rdr-nf'].tentativas['dsf-mesma-000001']; };

/* revisão r2 FICTÍCIA: troca dnf15 por um item novo e inverte as alternativas 0 e 1 de dnf18 */
const D2 = clone(D);
(() => { const b = D2['rdr-nf'].banco, i = b.findIndex(q => q.id === 'dnf15'); b[i] = { id: 'dnf21', comp: b[i].comp, dif: 1, ref: b[i].ref, q: 'Questão fictícia de teste (r2)', opts: ['certa', 'b', 'c', 'd'], why: 'fictícia' };
  const j = b.findIndex(q => q.id === 'dnf18'); b[j].opts = [b[j].opts[1], b[j].opts[0], b[j].opts[2], b[j].opts[3]]; })();
const REV = { r1: D, r2: D2 };
const ctx2 = S => ({ S, DESAFIOS: D2, REVISOES: REV, REVISAO_ATIVA: 'r2' });

/* ---------------- INT-03 ---------------- */
t('[N] INT-03: tentativa r1 continua aprovada quando o banco ativo passa a ser uma revisão que removeu uma questão dela', () => {
  assert.ok(temRev, 'sem registro de revisões');
  const S = blank(); S.desafios['rdr-nf'] = { tentativas: { 'dsf-r1-aprovada-01': tent('rdr-nf', 20, 1, 2) } };
  assert.strictEqual(R.corrigir(R.get('rdr-nf'), S.desafios['rdr-nf'].tentativas['dsf-r1-aprovada-01'], D2['rdr-nf'], 'r2'), null, 'contra o banco errado ela nem é corrigível');
  const d = R.desafio('rdr-nf', ctx2(S)); assert.strictEqual(d.aprovada && d.aprovada.id, 'dsf-r1-aprovada-01'); assert.strictEqual(d.tentativas[0].r.nota, 100);
});
t('[N] INT-03: mesma nota da r1 antes e depois de existir a r2 (nenhuma recorreção automática)', () => {
  const S = blank(); S.desafios['rdr-nf'] = { tentativas: { 'dsf-r1-15-000001': tent('rdr-nf', 15, 1, 2), 'dsf-r1-16-000001': tent('rdr-nf', 16, 3, 4) } };
  const antes = R.desafio('rdr-nf', { S, DESAFIOS: D }).tentativas.map(x => [x.id, x.r.nota, x.r.aprovado]);
  const depois = R.desafio('rdr-nf', ctx2(S)).tentativas.map(x => [x.id, x.r.nota, x.r.aprovado]);
  assert.deepStrictEqual(depois, antes);
});
t('[N] INT-03: tentativa nova usa a revisão ativa e é corrigida pelo próprio banco; r1 e r2 convivem', () => {
  const S = blank(), nt = R.novaTentativa('rdr-nf', ctx2(S), a => a.slice(), 10);
  assert.strictEqual(nt.rb, 'r2'); assert.ok(nt.ids.includes('dnf21') && !nt.ids.includes('dnf15'));
  nt.resp = nt.ids.map(() => 0); nt.fim = 11; S.desafios['rdr-nf'] = { tentativas: { 'dsf-r2-nova-0001': nt, 'dsf-r1-velha-001': tent('rdr-nf', 10, 1, 2) } };
  const d = R.desafio('rdr-nf', ctx2(S));
  assert.deepStrictEqual(d.tentativas.map(x => [x.id, x.r.nota]), [['dsf-r1-velha-001', 50], ['dsf-r2-nova-0001', 100]]);
});
t('[N] INT-03: tentativa r1 aberta continua retomável com o banco r1 e a ordem histórica (sem reinterpretar a resposta)', () => {
  const S = blank(), a = tent('rdr-nf', 0, 5, undefined); a.resp = a.resp.map(() => -1); a.resp[a.ids.indexOf('dnf18')] = 0; S.desafios['rdr-nf'] = { tentativas: { 'dsf-r1-aberta-01': a } };
  const d = R.desafio('rdr-nf', ctx2(S)); assert.strictEqual(d.aberta && d.aberta.id, 'dsf-r1-aberta-01');
  const b1 = R.bancoRevisao('rdr-nf', ctx2(S), d.aberta.t.rb), q = b1.banco.find(x => x.id === 'dnf18');
  assert.strictEqual(q.opts[0], D['rdr-nf'].banco.find(x => x.id === 'dnf18').opts[0], 'a resposta 0 designa o texto da r1');
  assert.notStrictEqual(q.opts[0], D2['rdr-nf'].banco.find(x => x.id === 'dnf18').opts[0]);
  assert.deepStrictEqual(R.ordemOpcoes('dsf-r1-aberta-01', 'dnf18', q.opts.length), R.ordemOpcoes('dsf-r1-aberta-01', 'dnf18', 4));
});
t('[N] INT-03: revisão desconhecida ou indeterminada não é corrigida nem retomada; cópias de revisões diferentes não se misturam', () => {
  const S = blank(); S.desafios['rdr-nf'] = { tentativas: { 'dsf-r9-0000001': tent('rdr-nf', 20, 1, 2, { rb: 'r9' }), 'dsf-null-000001': tent('rdr-nf', 20, 3, 4, { rb: null }) } };
  assert.strictEqual(R.desafio('rdr-nf', ctx2(S)).tentativas.length, 0);
  const m = merge(tent('rdr-nf', 0, 7, undefined), tent('rdr-nf', 0, 7, undefined, { rb: 'r2', ids: ids('rdr-nf', D2) }, D2));
  assert.ok(Array.isArray(m.cf) && m.cf.length === 1, 'r1 e r2 com o mesmo id ficam em conflito, sem mistura');
});

/* ---------------- INT-02 por revisão ---------------- */
t('[N] INT-02: a retenção protege a primeira aprovação r1 mesmo com o banco ativo r2 e 60 reprovações r2 depois', () => {
  const S = blank(), tt = {}; tt['dsf-r1-aprovada-01'] = tent('rdr-nf', 16, 1, 2);
  for (let i = 0; i < 60; i++) tt['dsf-r2-rep-' + String(i).padStart(5, '0')] = tent('rdr-nf', 1, 100 + i, 200 + i, { rb: 'r2', ids: ids('rdr-nf', D2) }, D2);
  S.desafios['rdr-nf'] = { tentativas: tt };
  const d = Store.sanitize(S, blank, null, Object.assign(APP({ DESAFIOS: D2, REVISOES: REV }), { legado: false })).data.desafios['rdr-nf'].tentativas;
  assert.ok('dsf-r1-aprovada-01' in d, 'a aprovação r1 foi descartada'); assert.strictEqual(Object.keys(d).length, 51);
});
t('[N] INT-02: retenção, Merge, exportação, importação e recarga preservam a aprovação (aprovação 7.2)', () => {
  const ls = new LS(), st = Store.create(Object.assign({ storage: ls, blank, now, rand }, APP())), S = st.load().state;
  S.desafios['rdr-nf'] = { tentativas: { 'dsf-aprovada-00001': tent('rdr-nf', 18, 1, 2) } };
  for (let i = 0; i < 70; i++) S.desafios['rdr-nf'].tentativas['dsf-rep-' + String(i).padStart(8, '0')] = tent('rdr-nf', 3, 100 + i, 200 + i);
  assert.ok(st.save(S).persisted);
  const txt = st.exportText(S), p = st.parseImport(txt); assert.ok(p.ok);
  const ls2 = new LS(), st2 = Store.create(Object.assign({ storage: ls2, blank, now, rand }, APP())), S2 = st2.load().state;
  assert.ok(st2.applyImport(S2, p, 'merge').ok); assert.ok(st2.applyImport(S2, st2.parseImport(txt), 'merge').ok);
  const S3 = Store.create(Object.assign({ storage: ls2, blank, now, rand }, APP())).load().state;
  assert.strictEqual(R.desafio('rdr-nf', { S: S3, DESAFIOS: D }).aprovada.id, 'dsf-aprovada-00001');
  assert.ok(Object.keys(S3.desafios['rdr-nf'].tentativas).length <= 51, 'histórico limitado');
});

/* ---------------- AD-E1 · conflitos ---------------- */
t('[R] AD-E1: mesmo instante, respostas diferentes: nada de "maior índice"; a questão volta a sem resposta e o conflito fica em cq', () => {
  const x = tent('rdr-nf', 0, 7, undefined), y = tent('rdr-nf', 0, 7, undefined); x.resp = x.resp.map(() => -1); y.resp = y.resp.map(() => -1);
  x.resp[0] = 0; x.at[0] = 50; y.resp[0] = 2; y.at[0] = 50; x.resp[1] = 1; x.at[1] = 60;
  const m = merge(x, y);
  assert.strictEqual(m.resp[0], -1, 'escolheu a resposta ' + m.resp[0]); assert.deepStrictEqual(m.cq, [[0, 50, 0, 2]]); assert.strictEqual(m.resp[1], 1);
  assert.deepStrictEqual(merge(y, x), m, 'comutativa'); assert.deepStrictEqual(merge(m, x), m, 'idempotente'); assert.deepStrictEqual(merge(m, merge(m, y)), m);
  const r = clone(m); r.resp[0] = 2; r.at[0] = 70; delete r.cq;
  const m2 = merge(m, r); assert.strictEqual(m2.resp[0], 2); assert.ok(!m2.cq, 'responder de novo resolve o conflito');
  const sane = Store.sanitize({ desafios: { 'rdr-nf': { tentativas: { 'dsf-mesma-000001': m } } } }, blank).data.desafios['rdr-nf'].tentativas['dsf-mesma-000001'];
  assert.deepStrictEqual(sane.cq, m.cq, 'o conflito sobrevive ao saneamento');
});
t('[N] AD-E1: cópias legadas abertas (sem horários) com respostas diferentes registram o conflito em cq, sem perder a evidência', () => {
  const x = tent('rdr-nf', 0, 7, undefined), y = tent('rdr-nf', 0, 7, undefined); x.resp = x.resp.map(() => -1); y.resp = y.resp.map(() => -1);
  x.resp[3] = 1; y.resp[3] = 3; delete x.at; delete y.at;
  const m = merge(x, y); assert.strictEqual(m.resp[3], -1); assert.deepStrictEqual(m.cq, [[3, 0, 1, 3]]);
  assert.deepStrictEqual(merge(y, x), m); assert.deepStrictEqual(merge(m, y), m);
  const sane = Store.sanitize({ desafios: { 'rdr-nf': { tentativas: { 'dsf-mesma-000001': m } } } }, blank).data.desafios['rdr-nf'].tentativas['dsf-mesma-000001'];
  assert.deepStrictEqual(sane.cq, m.cq);
});
t('[R] AD-E1: duas entregas divergentes da mesma tentativa: conflito explícito; só aprova se todas as cópias aprovam', () => {
  const ok16 = tent('rdr-nf', 16, 1, 9), so15 = tent('rdr-nf', 15, 1, 9);  // mesmo fim: na baseline, o desempate textual escolhia a aprovada
  const m = merge(ok16, so15), S = blank(); S.desafios['rdr-nf'] = { tentativas: { 'dsf-mesma-000001': m } };
  assert.ok(Array.isArray(m.cf) && m.cf.length === 1, 'sem conflito marcado');
  const d = R.desafio('rdr-nf', { S, DESAFIOS: D }); assert.strictEqual(d.aprovada, null, 'aprovou uma tentativa em conflito');
  assert.strictEqual(d.tentativas[0].r.conflito, 2); assert.strictEqual(d.tentativas[0].r.acertos, 15);
  const m2 = merge(ok16, tent('rdr-nf', 20, 1, 9)); S.desafios['rdr-nf'].tentativas['dsf-mesma-000001'] = m2;
  assert.strictEqual(R.desafio('rdr-nf', { S, DESAFIOS: D }).aprovada.id, 'dsf-mesma-000001', 'todas as cópias aprovam: aprovada');
});
t('[R] AD-E1: entregas com fins diferentes também ficam em conflito (horário não é prova de precedência)', () => {
  const m = merge(tent('rdr-nf', 20, 1, 5), tent('rdr-nf', 2, 1, 9));
  assert.ok(Array.isArray(m.cf) && m.cf.length === 1);
});
t('[N] AD-E1: cópias da MESMA entrega que só diferem nos horários de resposta não são conflito', () => {
  const a = tent('rdr-nf', 16, 1, 9), b = tent('rdr-nf', 16, 1, 9); b.at = b.at.map(() => 3);
  const m = merge(a, b); assert.ok(!m.cf); assert.ok(m.at.every(x => x === 3));
});
t('[N] AD-E1: encerrada vence aberta, inclusive edição posterior à entrega; conflito limitado a 3 cópias extras', () => {
  const fech = tent('rdr-nf', 16, 1, 9), ab = tent('rdr-nf', 0, 1, undefined); ab.at = ab.at.map(() => 99); ab.resp = ab.resp.map(() => 2);
  assert.deepStrictEqual(merge(ab, fech), fech);
  let m = tent('rdr-nf', 1, 1, 10); for (let k = 2; k <= 8; k++) m = merge(m, tent('rdr-nf', k, 1, 10 + k));
  assert.ok(m.cf.length <= 3, 'cf=' + m.cf.length);
});
t('[N] AD-E1: outras aprovações não afetadas pelo conflito continuam valendo', () => {
  const S = blank(); S.desafios['rdr-nf'] = { tentativas: { 'dsf-conflito-0001': merge(tent('rdr-nf', 16, 1, 9), tent('rdr-nf', 2, 1, 9)), 'dsf-limpa-aprov01': tent('rdr-nf', 17, 20, 30) } };
  assert.strictEqual(R.desafio('rdr-nf', { S, DESAFIOS: D }).aprovada.id, 'dsf-limpa-aprov01');
});
t('[R] AD-E1 (Central): duas cópias divergentes da tentativa final: conflito; só aprova se todas aprovam', () => {
  const A = { score: 85, rubric: 3, mode: 'avaliacao', blind: false, restored: true, rootCorrected: true, understood: true, validated: true, closedAt: 500, outcome: 'resolvido', final: 'rdr-nt' };
  const B = Object.assign({}, A, { score: 70, closedAt: 500 });
  const a = blank(), b = blank(); a.noc['inc-ospf-filial'] = { attempts: { fin: A } }; b.noc['inc-ospf-filial'] = { attempts: { fin: B } };
  const m = Store.mergeInto(a, b).noc['inc-ospf-filial'].attempts.fin;
  assert.ok(Array.isArray(m.cf) && m.cf.length === 1, 'sem conflito marcado');
  assert.ok(!R.aprovadaCentral(m), 'aprovou uma final em conflito');
  const s = Store.sanitize({ noc: { 'inc-ospf-filial': { attempts: { fin: m } } } }, blank).data.noc['inc-ospf-filial'].attempts.fin;
  assert.deepStrictEqual(s.cf, m.cf, 'o conflito sobrevive ao saneamento');
});
t('[N] AD-E1: campos de conflito malformados são descartados no saneamento (sem enfraquecer a validação)', () => {
  const ruim = [
    Object.assign(tent('rdr-nf', 16, 1, 9), { cf: 'x' }), Object.assign(tent('rdr-nf', 16, 1, 9), { cf: [tent('rdr-nf', 1, 1, 9), tent('rdr-nf', 2, 1, 9), tent('rdr-nf', 3, 1, 9), tent('rdr-nf', 4, 1, 9)] }),
    Object.assign(tent('rdr-nf', 16, 1, 9), { cq: [[0, 5, 0, 2]] }), Object.assign(tent('rdr-nf', 0, 1, undefined), { cq: [[0, 5, 2, 0]] })];
  ruim.forEach((x, k) => { const tt = {}; tt['dsf-ruim-00000' + k] = x; const r = Store.sanitize({ desafios: { 'rdr-nf': { tentativas: tt } } }, blank); assert.ok(!('dsf-ruim-00000' + k in r.data.desafios['rdr-nf'].tentativas), 'aceitou o caso ' + k); });
});

/* ---------------- CON-01 resíduos: backups datados e legados ---------------- */
t('[N] CON-01: backup antigo (antes de trocar a resposta) combinado depois não desfaz a troca, em qualquer ordem e repetido', () => {
  const ls = new LS(), st = Store.create(Object.assign({ storage: ls, blank, now, rand }, APP())), S = st.load().state;
  const a = tent('rdr-nf', 0, 5, undefined); a.resp = a.resp.map(() => -1); a.resp[0] = 0; a.at[0] = 100; S.desafios['rdr-nf'] = { tentativas: { 'dsf-aberta-00001': a } }; st.save(S);
  const antigo = st.exportText(S);
  S.desafios['rdr-nf'].tentativas['dsf-aberta-00001'].resp[0] = 1; S.desafios['rdr-nf'].tentativas['dsf-aberta-00001'].at[0] = 200; st.save(S);
  for (let k = 0; k < 3; k++) assert.ok(st.applyImport(S, st.parseImport(antigo), 'merge').ok);
  assert.strictEqual(Store.create(Object.assign({ storage: ls, blank, now, rand }, APP())).load().state.desafios['rdr-nf'].tentativas['dsf-aberta-00001'].resp[0], 1);
});
t('[N] CON-01: backup de antes da entrega não reabre a tentativa; backup do formato legado (sem at) também não', () => {
  const ls = new LS(), st = Store.create(Object.assign({ storage: ls, blank, now, rand }, APP())), S = st.load().state;
  S.desafios['rdr-nf'] = { tentativas: { 'dsf-entrega-00001': tent('rdr-nf', 15, 5, undefined) } }; st.save(S); const aberto = st.exportText(S);
  const legado = JSON.stringify({ app: 'rota-das-redes', schema: 2, exportedAt: '2026-12-01T00:00:00.000Z', data: (() => { const d = blank(); const x = tent('rdr-nf', 18, 5, undefined); delete x.at; delete x.rb; d.desafios['rdr-nf'] = { tentativas: { 'dsf-entrega-00001': x } }; return d; })() });
  S.desafios['rdr-nf'].tentativas['dsf-entrega-00001'].fim = 9; st.save(S);
  [aberto, legado, aberto].forEach(txt => assert.ok(st.applyImport(S, st.parseImport(txt), 'merge').ok));
  const x = Store.create(Object.assign({ storage: ls, blank, now, rand }, APP())).load().state.desafios['rdr-nf'].tentativas['dsf-entrega-00001'];
  assert.strictEqual(x.fim, 9); assert.ok(!x.cf, 'aberta não gera conflito com a entrega');
  assert.strictEqual(R.desafio('rdr-nf', { S: { desafios: { 'rdr-nf': { tentativas: { e: x } } } }, DESAFIOS: D }).tentativas[0].r.acertos, 15, 'a entrega registrada (15) não muda');
});
t('[N] CON-01: Replace voluntário substitui mesmo com tentativas mais recentes (exclusão legítima não é impedida)', () => {
  const ls = new LS(), st = Store.create(Object.assign({ storage: ls, blank, now, rand }, APP())), S = st.load().state;
  S.desafios['rdr-nf'] = { tentativas: { 'dsf-aprovada-00001': tent('rdr-nf', 20, 5, 6) } }; st.save(S);
  const vazio = JSON.stringify({ app: 'rota-das-redes', schema: 4, exportedAt: '2026-12-06T00:00:00.000Z', data: blank() });
  assert.ok(st.applyImport(S, st.parseImport(vazio), 'replace').ok);
  assert.strictEqual(R.desafio('rdr-nf', { S: Store.create(Object.assign({ storage: ls, blank, now, rand }, APP())).load().state, DESAFIOS: D }).aprovada, null);
});

console.log('\n' + n + ' passaram, ' + f + ' falharam');
process.exit(f ? 1 : 0);
