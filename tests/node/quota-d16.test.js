// RC.6 · D-16 · política de quota e preservação das cópias (adendo F; aprovação de 06/12/2026).
// [R] falha no checkpoint M2 (c2908f0 / código 59a28f1) · [N] nova capacidade ou garantia · [K] caracterização mantida.
// Verifica o conteúdo efetivamente armazenado (chaves e textos), não só as mensagens. Dados sintéticos.
const assert = require('assert'), path = require('path');
global.window = global;
const RAIZ = path.join(__dirname, '..', '..');
const D = require(path.join(RAIZ, 'js', 'data-desafios.js')), R = require(path.join(RAIZ, 'js', 'rdr.js'));
const Store = require(path.join(RAIZ, 'js', 'store.js')), Game = require(path.join(RAIZ, 'js', 'gamify.js'));
let n = 0, f = 0; const t = (name, fn) => { try { fn(); n++; console.log('PASS', name); } catch (e) { f++; console.log('FAIL', name, '::', e && e.message); } };

/* armazenamento com cota em bytes (UTF-16, como os navegadores costumam contar) e falhas injetáveis */
class LS {
  constructor(cota) { this.m = new Map(); this.cota = cota || Infinity; this.falha = null; this.mudo = null; }
  get length() { return this.m.size; } key(i) { return [...this.m.keys()][i] ?? null; }
  uso() { let s = 0; for (const [k, v] of this.m) s += 2 * (k.length + v.length); return s; }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) {
    v = String(v);
    if (this.falha && this.falha(k)) { const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; }
    if (this.mudo && this.mudo(k)) return;                                   // gravação "aceita" que não fica guardada
    const antes = this.m.has(k) ? 2 * (k.length + this.m.get(k).length) : 0;
    if (this.uso() - antes + 2 * (k.length + v.length) > this.cota) { const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; }
    this.m.set(k, v);
  }
  removeItem(k) { this.m.delete(k); }
}
const blank = () => ({ labs: {}, tickets: {}, qh: {}, trlv: {}, pcapN: 0, noc: {}, desafios: {}, trainer: { answered: 0, correct: 0, streak: 0, best: 0 }, quiz: { best: {} }, placement: null, gm: Game.blankGm() });
const APP = () => typeof R.opcoesStore === 'function' ? R.opcoesStore({ DESAFIOS: D }) : {};
let clock = Date.UTC(2026, 11, 6, 16); const now = () => new Date(clock += 1000); let rnd = 0; const rand = () => 'q' + (++rnd).toString(36);
const mk = ls => Store.create(Object.assign({ storage: ls, blank, now, rand }, APP()));
const BK = Store.BACKUP_PREFIX;
const copias = ls => [...ls.m.keys()].filter(k => k.startsWith(BK)).sort();
const foto = ls => JSON.stringify([...ls.m.entries()].filter(([k]) => k.startsWith(BK)).sort());
const xpGravado = ls => { const v = ls.getItem(Store.KEY_V2); return v ? JSON.parse(v).data.gm.xp : null; };
const ids = rec => D[rec].banco.map(q => q.id);
const tent = (acertos, ini, fim) => ({ v: '1.2', rb: 'r1', ids: ids('rdr-nf'), resp: ids('rdr-nf').map((_, i) => i < acertos ? 0 : 1), at: ids('rdr-nf').map(() => 1), ini, fim });
/* estado gravado com três cópias antigas reais (uma de cada operação) */
function comTresCopias(cota) {
  const ls = new LS(), st = mk(ls), S = st.load().state;
  S.gm.xp = 100; S.desafios['rdr-nf'] = { tentativas: { 'dsf-aprovada-0001': tent(18, 1, 2) } }; assert.ok(st.save(S).persisted);
  ['antes-de-apagar', 'antes-de-importar', 'corrigido'].forEach(w => ls.setItem(BK + new Date(clock += 1000).toISOString() + '|' + w, '{"copia":"' + w + '","pad":"' + 'x'.repeat(2000) + '"}'));
  if (cota) ls.cota = ls.uso() + cota;
  return { ls, st, S };
}

/* ---------------- gravação sob quota ---------------- */
t('[R] quota na gravação: nenhuma cópia é apagada; a gravação falha e o envelope anterior fica intacto', () => {
  const { ls, st, S } = comTresCopias(1500), v2 = ls.getItem(Store.KEY_V2), antes = foto(ls);
  S.gm.xp = 130; S.labs.grande = 'y'.repeat(4000);                           // não cabe sem liberar espaço
  const s = st.save(S);
  assert.strictEqual(foto(ls), antes, 'cópias alteradas: ' + copias(ls).length);
  assert.strictEqual(ls.getItem(Store.KEY_V2), v2, 'envelope anterior alterado');
  assert.ok(!s.persisted && s.reason === 'quota', JSON.stringify(s)); assert.ok(/cheio/.test(s.message), s.message);
  assert.strictEqual(xpGravado(ls), 100, 'XP gravado mudou');
});
t('[R] quota na gravação: o estado em memória continua e, liberado espaço, grava uma vez só (sem duplicar XP, tentativas ou aprovações)', () => {
  const { ls, st, S } = comTresCopias(1500);
  S.gm.xp = 130; S.labs.grande = 'y'.repeat(4000); S.desafios['rdr-nf'].tentativas['dsf-segunda-0002'] = tent(19, 3, 4);
  assert.ok(!st.save(S).persisted);
  assert.ok(!st.save(S).persisted, 'nova tentativa sob quota também falha');
  ls.cota = Infinity;
  const s = st.save(S); assert.ok(s.persisted, JSON.stringify(s));
  const S2 = mk(ls).load().state;
  assert.strictEqual(xpGravado(ls), 130, 'XP duplicado ou perdido');
  assert.deepStrictEqual(Object.keys(S2.desafios['rdr-nf'].tentativas).sort(), ['dsf-aprovada-0001', 'dsf-segunda-0002']);
  assert.strictEqual(R.desafio('rdr-nf', { S: S2, DESAFIOS: D }).aprovada.id, 'dsf-aprovada-0001', 'aprovação mudou');
  assert.strictEqual(copias(ls).length, 3, 'as três cópias antigas precisam continuar');
});

/* ---------------- cópias feitas no carregamento ---------------- */
function comCorrecaoPendente(cota) {
  const r = comTresCopias(); const e = JSON.parse(r.ls.getItem(Store.KEY_V2));
  e.data.labs['chave inválida com espaço e muito longa'.repeat(3)] = true;   // o saneamento corrige → cópia "corrigido" no carregamento
  r.ls.setItem(Store.KEY_V2, JSON.stringify(e)); if (cota) r.ls.cota = r.ls.uso() + cota;
  return r.ls;
}
t('[R] quota na cópia do carregamento: nenhuma cópia existente é apagada; somente leitura com aviso', () => {
  const ls = comCorrecaoPendente(500), antes = foto(ls), v2 = ls.getItem(Store.KEY_V2);
  const r = mk(ls).load();
  assert.strictEqual(foto(ls), antes, 'cópias alteradas: ' + copias(ls).length);
  assert.strictEqual(r.status.mode, 'ro'); assert.strictEqual(r.status.reason, 'sanitize-no-backup');
  assert.strictEqual(ls.getItem(Store.KEY_V2), v2);
});
t('[R] rotação só depois da operação concluída: carregar cria a cópia sem apagar nenhuma; a gravação bem-sucedida faz a rotação', () => {
  const ls = comCorrecaoPendente(), antes = copias(ls), st = mk(ls), S = st.load().state;
  assert.strictEqual(copias(ls).length, 4, 'a rotação apagou uma cópia antes da gravação: ' + copias(ls).length);
  antes.forEach(k => assert.ok(ls.getItem(k) !== null, 'apagou ' + k));
  assert.ok(st.save(S).persisted);
  const depois = copias(ls); assert.strictEqual(depois.length, 3);
  assert.ok(depois[depois.length - 1].endsWith('|corrigido'), 'a cópia nova precisa ficar'); assert.ok(!depois.includes(antes[0]), 'a rotação descarta a mais antiga');
});
t('[N] recarregar sem gravar não acumula cópias idênticas (crescimento limitado)', () => {
  const ls = comCorrecaoPendente();
  for (let i = 0; i < 5; i++) mk(ls).load();
  assert.strictEqual(copias(ls).length, 4, String(copias(ls).length));
});
t('[R] cópia não confirmada (gravação aceita sem ficar guardada) não autoriza Reset', () => {
  const { ls, st, S } = comTresCopias(), v2 = ls.getItem(Store.KEY_V2), antes = foto(ls);
  ls.mudo = k => k.startsWith(BK);
  const r = st.reset(S);
  assert.ok(!r.ok, 'o Reset prosseguiu sem cópia confirmada'); assert.strictEqual(ls.getItem(Store.KEY_V2), v2); assert.strictEqual(foto(ls), antes);
  assert.strictEqual(R.desafio('rdr-nf', { S, DESAFIOS: D }).aprovada.id, 'dsf-aprovada-0001', 'a memória mudou');
});

/* ---------------- Reset e Replace ---------------- */
t('[K] falha da cópia obrigatória antes de Reset ou de Replace: operação recusada; envelope, cópias e memória intactos', () => {
  ['reset', 'replace'].forEach(modo => {
    const { ls, st, S } = comTresCopias(), v2 = ls.getItem(Store.KEY_V2), antes = foto(ls);
    ls.falha = k => k.startsWith(BK);
    const r = modo === 'reset' ? st.reset(S) : st.applyImport(S, st.parseImport(JSON.stringify({ app: 'rota-das-redes', schema: 4, exportedAt: '2026-12-06T00:00:00.000Z', data: blank() })), 'replace');
    assert.ok(!r.ok && /cópia/.test(r.error), modo + ' ' + JSON.stringify(r).slice(0, 160));
    assert.strictEqual(ls.getItem(Store.KEY_V2), v2, modo + ': envelope'); assert.strictEqual(foto(ls), antes, modo + ': cópias');
    assert.strictEqual(S.gm.xp, 100, modo + ': memória');
  });
});
t('[N] quota na gravação do Reset (depois da cópia): recusado; envelope e cópias antigas intactos; a cópia nova fica', () => {
  const { ls, st, S } = comTresCopias(), v2 = ls.getItem(Store.KEY_V2), antes = copias(ls);
  ls.falha = k => k === Store.KEY_V2;
  const r = st.reset(S); assert.ok(!r.ok);
  assert.strictEqual(ls.getItem(Store.KEY_V2), v2); antes.forEach(k => assert.ok(ls.getItem(k) !== null, 'apagou ' + k));
  assert.strictEqual(S.gm.xp, 100);
});
t('[K] rotação normal: Reset bem-sucedido mantém as 3 cópias mais novas, incluindo a "antes-de-apagar"', () => {
  const { ls, st, S } = comTresCopias(), antes = copias(ls);
  assert.ok(st.reset(S).ok); const d = copias(ls);
  assert.strictEqual(d.length, 3); assert.ok(d[2].endsWith('|antes-de-apagar')); assert.ok(!d.includes(antes[0]));
  assert.strictEqual(R.desafio('rdr-nf', { S: mk(ls).load().state, DESAFIOS: D }).aprovada, null, 'o Reset voluntário precisa apagar');
});

/* ---------------- migração ---------------- */
function legado() {
  const ls = new LS(); const S = blank(); S.gm.xp = 70; S.labs.lab1 = true;
  ls.setItem(Store.KEY_V2, JSON.stringify({ app: 'rota-das-redes', schema: 3, rev: 2, epoch: 'genesis', data: S }));
  ['antes-de-apagar', 'antes-de-importar', 'corrigido'].forEach(w => ls.setItem(BK + new Date(clock += 1000).toISOString() + '|' + w, '{"copia":"' + w + '"}'));
  return ls;
}
t('[K] falha da cópia anterior à migração: nada é gravado, nenhuma cópia apagada, somente leitura', () => {
  const ls = legado(), v2 = ls.getItem(Store.KEY_V2), antes = foto(ls), st = mk(ls), S = st.load().state;
  ls.falha = k => k.startsWith(BK); S.gm.xp = 80;
  const s = st.save(S); assert.ok(!s.persisted && s.reason === 'migracao-sem-copia');
  assert.strictEqual(ls.getItem(Store.KEY_V2), v2); assert.strictEqual(foto(ls), antes);
});
t('[R] quota depois da cópia de migração e antes da gravação: envelope anterior e as 4 cópias intactos; depois, migra uma vez e faz a rotação', () => {
  const ls = legado(), v2 = ls.getItem(Store.KEY_V2), st = mk(ls), S = st.load().state;
  ls.cota = ls.uso() + 2 * (v2.length + 80);                                 // cabe a cópia, não cabe o novo envelope
  S.gm.xp = 80; S.labs.extra = 'z'.repeat(600);
  const s = st.save(S); assert.ok(!s.persisted && s.reason === 'quota', JSON.stringify(s));
  assert.strictEqual(ls.getItem(Store.KEY_V2), v2, 'envelope anterior alterado');
  assert.strictEqual(copias(ls).length, 4, 'cópias apagadas para forçar a gravação: ' + copias(ls).length);
  assert.ok(copias(ls).some(k => k.endsWith('|antes-de-migrar')));
  ls.cota = Infinity; assert.ok(st.save(S).persisted);
  assert.strictEqual(JSON.parse(ls.getItem(Store.KEY_V2)).schema, 4); assert.strictEqual(xpGravado(ls), 80);
  const d = copias(ls); assert.strictEqual(d.length, 3); assert.strictEqual(d.filter(k => k.endsWith('|antes-de-migrar')).length, 1);
});

console.log('\n' + n + ' passaram, ' + f + ' falharam');
process.exit(f ? 1 : 0);
