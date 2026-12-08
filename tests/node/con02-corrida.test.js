// RC.6 · CON-02 · dois inícios simultâneos do mesmo desafio, com Web Locks (revisão independente de 06/12/2026).
// Causa observada no Chromium (sonda instrumentada): a aba B obtém a trava DEPOIS de A gravar, mas o localStorage de B
// ainda não refletiu essa gravação; B lê o envelope anterior, não vê a tentativa de A e grava a sua por cima.
// Este teste reproduz essa intercalação de forma determinística (vista "congelada" de B durante a sua seção crítica)
// e segue os passos que o app executa (absorbProgress, decisão na trava, save; evento storage; desafioFaltando → save).
// [R] falha no checkpoint 4d3d1fb · [N] regra nova da convergência · [K] garantia que já valia e precisa continuar valendo. Dados sintéticos.
const assert = require('assert'), path = require('path');
global.window = global;
const RAIZ = path.join(__dirname, '..', '..');
const D = require(path.join(RAIZ, 'js', 'data-desafios.js')), R = require(path.join(RAIZ, 'js', 'rdr.js'));
const Store = require(path.join(RAIZ, 'js', 'store.js')), Game = require(path.join(RAIZ, 'js', 'gamify.js'));
let n = 0, f = 0; const t = (name, fn) => { try { fn(); n++; console.log('PASS', name); } catch (e) { f++; console.log('FAIL', name, '::', e && e.message); } };

/* um armazenamento compartilhado; cada aba o vê por uma "vista" que pode ficar congelada (propagação atrasada) */
class LS {
  constructor() { this.m = new Map(); }
  get length() { return this.m.size; } key(i) { return [...this.m.keys()][i] ?? null; }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; } setItem(k, v) { this.m.set(k, String(v)); } removeItem(k) { this.m.delete(k); }
}
function vista(ls) {
  let foto = null, congelada = false;
  return {
    get length() { return ls.length; }, key: i => ls.key(i), setItem: (k, v) => ls.setItem(k, v), removeItem: k => ls.removeItem(k),
    getItem: k => (congelada && k === Store.KEY_V2 ? foto : ls.getItem(k)),
    congelar() { foto = ls.getItem(Store.KEY_V2); congelada = true; }, descongelar() { congelada = false; }
  };
}
const blank = () => ({ labs: {}, tickets: {}, qh: {}, trlv: {}, pcapN: 0, noc: {}, desafios: {}, trainer: { answered: 0, correct: 0, streak: 0, best: 0 }, quiz: { best: {} }, placement: null, gm: Game.blankGm() });
let clock = Date.UTC(2026, 11, 6, 18); const now = () => new Date(clock += 1000); let rnd = 0; const rand = () => 'c' + (++rnd).toString(36);
const mk = st => Store.create(Object.assign({ storage: st, blank, now, rand }, R.opcoesStore({ DESAFIOS: D })));
const REC = 'rdr-nf', ids = D[REC].banco.map(q => q.id);
const nova = (ini, ordem) => { const q = ordem ? ids.slice().reverse() : ids.slice(); return { v: '1.2', rb: 'r1', ids: q, resp: q.map(() => -1), at: q.map(() => 0), ini }; };
const abertasDe = S => Object.keys(((S.desafios || {})[REC] || {}).tentativas || {}).filter(id => S.desafios[REC].tentativas[id].fim === undefined).sort();
const abertasGravadas = ls => abertasDe(JSON.parse(ls.getItem(Store.KEY_V2)).data);

/* uma aba do app: estado em memória + store, com os mesmos passos do app.js */
function aba(ls) {
  const v = vista(ls), st = mk(v), S = st.load().state;
  return {
    v, st, S,
    absorver() { const e = st.onStorage({ key: Store.KEY_V2 }); return !!(e && st.absorb(S, e.env)); },
    /* clique em "Iniciar o desafio final": dentro da trava, absorve e só cria se não houver aberta (app.js, CON-02 do M2) */
    iniciar(id, tentativa) {
      this.absorver();
      if (abertasDe(S).length) return { retomada: abertasDe(S)[0] };
      S.desafios[REC] = S.desafios[REC] || { tentativas: {} }; S.desafios[REC].tentativas[id] = tentativa;
      const s = st.save(S); assert.ok(s.persisted, 'gravação do início'); return { criada: id };
    },
    /* evento storage de outra aba: absorve; se o armazenamento não tem o que esta aba registrou, grava de novo (desafioFaltando) */
    evento() {
      if (!this.absorver()) return;
      const ed = (JSON.parse(ls.getItem(Store.KEY_V2)).data.desafios || {})[REC] || { tentativas: {} };
      const falta = abertasDe(S).some(id => !ed.tentativas[id]);
      if (falta) { this.absorver(); assert.ok(st.save(S).persisted, 'regravação'); }
    }
  };
}
/* estado inicial gravado (as duas abas já carregaram o mesmo envelope) */
function inicio() {
  const ls = new LS(), base = mk(ls), S0 = base.load().state; S0.gm.xp = 40; assert.ok(base.save(S0).persisted);
  return { ls, A: aba(ls), B: aba(ls) };
}
/* A obtém a trava primeiro e grava; B obtém a trava depois, mas com a vista ainda anterior à gravação de A */
function corrida(iniA, iniB) {
  const { ls, A, B } = inicio();
  B.v.congelar();
  const ra = A.iniciar('dsf-aba-a-0001', nova(iniA, false));
  const rb = B.iniciar('dsf-aba-b-0001', nova(iniB, true));
  B.v.descongelar();
  return { ls, A, B, ra, rb };
}

t('[K] pré-condição: a intercalação reproduz a leitura desatualizada (B cria a sua tentativa sem ver a de A)', () => {
  const { ra, rb } = corrida(1000, 1001);
  assert.deepStrictEqual(ra, { criada: 'dsf-aba-a-0001' }); assert.deepStrictEqual(rb, { criada: 'dsf-aba-b-0001' });
});

for (const [rotulo, iniA, iniB, venc] of [['A iniciou antes', 1000, 1001, 'dsf-aba-a-0001'], ['B iniciou antes', 1001, 1000, 'dsf-aba-b-0001'], ['mesmo instante (desempate pelo id)', 1000, 1000, 'dsf-aba-a-0001']]) {
  t('[R] CON-02 (' + rotulo + '): depois da propagação, uma única tentativa aberta gravada e a mesma nas duas abas', () => {
    const { ls, A, B } = corrida(iniA, iniB);
    A.evento(); B.evento(); A.evento(); B.evento();             // eventos storage em sequência até estabilizar
    assert.deepStrictEqual(abertasGravadas(ls), [venc], 'gravadas: ' + abertasGravadas(ls));
    assert.deepStrictEqual(abertasDe(A.S), [venc], 'aba A: ' + abertasDe(A.S));
    assert.deepStrictEqual(abertasDe(B.S), [venc], 'aba B: ' + abertasDe(B.S));
    assert.strictEqual(R.avaliar(REC, { S: A.S, DESAFIOS: D }).desafio.aberta.id, venc);
    assert.strictEqual(R.avaliar(REC, { S: B.S, DESAFIOS: D }).desafio.aberta.id, venc);
  });
}

t('[R] CON-02: a ordem de chegada dos eventos não muda o resultado (B recebe antes de A)', () => {
  const { ls, A, B } = corrida(1000, 1001);
  B.evento(); A.evento(); B.evento(); A.evento();
  assert.deepStrictEqual(abertasGravadas(ls), ['dsf-aba-a-0001']);
  assert.deepStrictEqual(abertasDe(A.S), abertasDe(B.S));
});

t('[R] CON-02: recarregar as duas abas mantém uma única tentativa aberta (estado gravado)', () => {
  const { ls, A, B } = corrida(1000, 1001);
  A.evento(); B.evento(); A.evento(); B.evento();
  const A2 = aba(ls), B2 = aba(ls);
  assert.deepStrictEqual(abertasDe(A2.S), ['dsf-aba-a-0001']); assert.deepStrictEqual(abertasDe(B2.S), ['dsf-aba-a-0001']);
});

/* ---- garantias que precisam continuar valendo: a convergência nunca descarta respostas nem entregas ---- */
const mesclar = (x, y) => { const a = JSON.parse(JSON.stringify(x)), b = JSON.parse(JSON.stringify(y)); Store.mergeInto(a, b); return a; };
const comTent = ts => Object.assign(blank(), { desafios: { [REC]: { tentativas: ts } } });

t('[N] aberta COM resposta nunca é descartada; só a aberta vazia concorrente sai', () => {
  const resp = nova(1001, true); resp.resp[0] = 2; resp.at[0] = 5;
  const r = mesclar(comTent({ 'dsf-vazia-00001': nova(1000, false) }), comTent({ 'dsf-respondida1': resp }));
  assert.deepStrictEqual(abertasDe(r), ['dsf-respondida1']);
  assert.deepStrictEqual(r.desafios[REC].tentativas['dsf-respondida1'].resp, resp.resp);
});
t('[K] duas abertas com respostas (sem Web Locks, por exemplo) são mantidas: nenhuma resposta é descartada', () => {
  const x = nova(1000, false), y = nova(1001, true); x.resp[0] = 1; x.at[0] = 3; y.resp[1] = 2; y.at[1] = 4;
  const r = mesclar(comTent({ 'dsf-respondida1': x }), comTent({ 'dsf-respondida2': y }));
  assert.deepStrictEqual(abertasDe(r), ['dsf-respondida1', 'dsf-respondida2']);
});
t('[K] tentativas encerradas e tentativas em conflito (cf) não são afetadas', () => {
  const enc = nova(10, false); enc.resp = enc.resp.map(() => 0); enc.at = enc.at.map(() => 1); enc.fim = 20;
  const cf = nova(30, false); cf.cf = [nova(30, true)];
  const r = mesclar(comTent({ 'dsf-encerrada-01': enc, 'dsf-conflito-001': cf }), comTent({ 'dsf-vazia-00001': nova(1000, false) }));
  assert.deepStrictEqual(Object.keys(r.desafios[REC].tentativas).sort(), ['dsf-conflito-001', 'dsf-encerrada-01', 'dsf-vazia-00001']);
});
t('[K] abertas não retomáveis (revisão indeterminada ou outra versão de critérios) não competem: a nova tentativa vazia fica', () => {
  const ind = nova(10, false); ind.rb = null; const v11 = nova(20, true); v11.v = '1.1';
  const r = mesclar(comTent({ 'dsf-indetermin1': ind, 'dsf-versao-1-1a': v11 }), comTent({ 'dsf-nova-000001': nova(1000, false) }));
  assert.deepStrictEqual(abertasDe(r), ['dsf-indetermin1', 'dsf-nova-000001', 'dsf-versao-1-1a']);
});
t('[K] a combinação continua comutativa, associativa e idempotente com abertas vazias concorrentes', () => {
  const a = comTent({ 'dsf-aba-a-0001': nova(1000, false) }), b = comTent({ 'dsf-aba-b-0001': nova(1001, true) });
  const c = nova(1002, false); c.resp[2] = 1; c.at[2] = 9; const cc = comTent({ 'dsf-aba-c-0001': c });
  const canon = v => Array.isArray(v) ? '[' + v.map(canon).join(',') + ']' : v && typeof v === 'object' ? '{' + Object.keys(v).sort().map(x => JSON.stringify(x) + ':' + canon(v[x])).join(',') + '}' : JSON.stringify(v);
  const k = s => canon(s.desafios);
  assert.strictEqual(k(mesclar(a, b)), k(mesclar(b, a)));
  assert.strictEqual(k(mesclar(mesclar(a, b), cc)), k(mesclar(a, mesclar(b, cc))));
  assert.strictEqual(k(mesclar(mesclar(a, b), b)), k(mesclar(a, b)));
});

console.log(n + ' passaram, ' + f + ' falharam');
if (f) process.exit(1);
