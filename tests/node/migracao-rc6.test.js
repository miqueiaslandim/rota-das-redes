// RC.6 · M1 · migração para o esquema 4, associação de revisão (aprovação 6.2), leitores antigos, capacidade em bytes e
// retenção da Central. Tipos: [N] nova capacidade · [R] regressão de defeito (falha na baseline 4fd1ccd) · [K] compatibilidade.
// Dados sintéticos (tests/fixtures/rc6, gravados pelo código real de b05, rc4 e rc5).
const assert = require('assert'), fs = require('fs'), path = require('path');
global.window = global;
const RAIZ = path.join(__dirname, '..', '..');
['data-quiz', 'data-trilha', 'data-plano', 'data-labs'].forEach(f => require(path.join(RAIZ, 'js', f + '.js')));
const D = require(path.join(RAIZ, 'js', 'data-desafios.js')), R = require(path.join(RAIZ, 'js', 'rdr.js'));
const Store = require(path.join(RAIZ, 'js', 'store.js')), Game = require(path.join(RAIZ, 'js', 'gamify.js'));
const ANT = v => require(path.join(RAIZ, 'tests', 'fixtures', 'stores-antigas', v, 'store.js'));
let n = 0, f = 0; const t = (name, fn) => { try { fn(); n++; console.log('PASS', name); } catch (e) { f++; console.log('FAIL', name, '::', e && e.message); } };

class LS { constructor() { this.m = new Map(); this.falha = null; } get length() { return this.m.size; } key(i) { return [...this.m.keys()][i] ?? null; }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; }
  setItem(k, v) { if (this.falha && this.falha(k)) { const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e; } this.m.set(k, String(v)); }
  removeItem(k) { this.m.delete(k); } }
const blank = () => ({ labs: {}, tickets: {}, qh: {}, trlv: {}, pcapN: 0, noc: {}, desafios: {}, trainer: { answered: 0, correct: 0, streak: 0, best: 0 }, quiz: { best: {} }, placement: null, gm: Game.blankGm() });
let clock = Date.UTC(2026, 11, 6, 13); const now = () => new Date(clock++); let rnd = 0; const rand = () => 'm' + (++rnd).toString(36);
/* opções do Store como a aplicação as monta; na baseline (sem opcoesStore) só a proteção da retenção, para que os testes
   [R] possam ser executados contra ela e demonstrar a falha anterior à correção */
const APP = () => typeof R.opcoesStore === 'function' ? R.opcoesStore({ DESAFIOS: D })
  : { protegeTentativa: (rec, tt) => { const c = R.corrigir(R.get(rec), tt, D[rec]); return !!(c && c.aprovado); } };
const mk = (ls, extra) => Store.create(Object.assign({ storage: ls, blank, now, rand }, APP(), extra || {}));
const FX = nome => JSON.parse(fs.readFileSync(path.join(RAIZ, 'tests', 'fixtures', 'rc6', nome + '.json'), 'utf8'));
const lsDe = fx => { const ls = new LS(); Object.entries(fx.chaves).forEach(([k, v]) => ls.setItem(k, v)); return ls; };
const env = ls => JSON.parse(ls.getItem(Store.KEY_V2));
const backups = ls => [...ls.m.keys()].filter(k => k.startsWith(Store.BACKUP_PREFIX));
const ids = rec => D[rec].banco.map(q => q.id);
const tent = (rec, acertos, ini, fim, extra) => Object.assign({ v: '1.2', rb: 'r1', ids: ids(rec), resp: ids(rec).map((_, i) => i < acertos ? 0 : 1), at: ids(rec).map(() => 0), ini, fim }, extra || {});
const ntA = (score, closedAt, extra) => Object.assign({ score, rubric: 3, mode: 'avaliacao', blind: false, restored: true, rootCorrected: true, understood: true, validated: true, closedAt, outcome: 'resolvido' }, extra || {});
const exportar = (schema, data) => JSON.stringify({ app: 'rota-das-redes', schema, exportedAt: '2026-12-06T00:00:00.000Z', data }, null, 1);

/* ---------------- migração ---------------- */
['schema2-b05', 'schema2-rc4', 'schema3-rc5'].forEach(nome => {
  t('[N] ' + nome + ' → 4: a primeira gravação guarda o texto bruto anterior em "antes-de-migrar" e grava o esquema 4', () => {
    const fx = FX(nome), ls = lsDe(fx), bruto = fx.chaves['rota-das-redes:v2'], st = mk(ls), S = st.load().state;
    assert.strictEqual(backups(ls).length, 0, 'carregar não deve criar cópias');
    const s = st.save(S); assert.ok(s.persisted, JSON.stringify(s));
    assert.strictEqual(env(ls).schema, 4);
    const bk = backups(ls).filter(k => k.endsWith('|antes-de-migrar')); assert.strictEqual(bk.length, 1, String(backups(ls)));
    assert.strictEqual(ls.getItem(bk[0]), bruto, 'a cópia precisa ser o texto bruto, byte a byte');
    st.save(S); assert.strictEqual(backups(ls).filter(k => k.endsWith('|antes-de-migrar')).length, 1, 'não acumula cópias');
  });
});
t('[N] 6.2: legados consistentes com a r1 recebem rb=r1; inconsistentes ficam indeterminados (null), guardados e sem nota', () => {
  const fx = FX('schema3-rc5'), ls = lsDe(fx), st = mk(ls), S = st.load().state; st.save(S);
  const tt = env(ls).data.desafios['rdr-nf'].tentativas;
  assert.strictEqual(tt['dsf-nf-aprov-0002'].rb, 'r1'); assert.strictEqual(tt['dsf-nf-reprov-0001'].rb, 'r1');
  ['dsf-nf-v11-0003', 'dsf-nf-alheia-0004', 'dsf-nf-curta-0005'].forEach(id => assert.ok(id in tt && tt[id].rb === null, id + ' ' + JSON.stringify(tt[id] && tt[id].rb)));
  assert.strictEqual(env(ls).data.desafios['rdr-np'].tentativas['dsf-np-aberta-0001'].rb, 'r1', 'aberta consistente associada');
  const at = env(ls).data.noc['inc-ospf-filial'].attempts;
  assert.strictEqual(at['nt-ospf-final-0002'].rc, 'r1'); assert.ok(!('rc' in at['nt-ospf-aval-0001']), 'só a final recebe rc');
  const d = R.desafio('rdr-nf', { S: mk(ls).load().state, DESAFIOS: D });
  assert.deepStrictEqual(d.tentativas.map(x => x.id).sort(), ['dsf-nf-aprov-0002', 'dsf-nf-reprov-0001'], 'indeterminadas não são corrigidas');
});
t('[N] 6.2: no esquema 4, tentativa sem rb fica indeterminada (não vira r1), com cópia do original e alteração registrada', () => {
  const ls = new LS(), st = mk(ls), S = st.load().state;
  S.desafios['rdr-nf'] = { tentativas: { 'dsf-sem-rev-0001': Object.assign(tent('rdr-nf', 20, 10, 20), { rb: undefined }) } };
  delete S.desafios['rdr-nf'].tentativas['dsf-sem-rev-0001'].rb; st.save(S);
  const st2 = mk(ls), r = st2.load();
  assert.strictEqual(r.state.desafios['rdr-nf'].tentativas['dsf-sem-rev-0001'].rb, null);
  assert.strictEqual(R.desafio('rdr-nf', { S: r.state, DESAFIOS: D }).aprovada, null, 'não pode aprovar');
  assert.strictEqual(r.status.reason, 'sanitized'); assert.ok(backups(ls).some(k => k.endsWith('|corrigido')));
});
t('[N] 6.2: revisão desconhecida é preservada e não corrigida nem retomada; formato inválido de rb é descartado', () => {
  const ls = new LS(), st = mk(ls), S = st.load().state;
  S.desafios['rdr-nf'] = { tentativas: { 'dsf-rev-futura-01': tent('rdr-nf', 20, 10, 20, { rb: 'r7' }), 'dsf-rev-aberta-01': tent('rdr-nf', 0, 30, undefined, { rb: 'r7' }) } };
  delete S.desafios['rdr-nf'].tentativas['dsf-rev-aberta-01'].fim; st.save(S);
  const S2 = mk(ls).load().state, d = R.desafio('rdr-nf', { S: S2, DESAFIOS: D });
  assert.strictEqual(S2.desafios['rdr-nf'].tentativas['dsf-rev-futura-01'].rb, 'r7'); assert.strictEqual(d.aprovada, null); assert.strictEqual(d.aberta, null);
  const r = Store.sanitize({ desafios: { 'rdr-nf': { tentativas: { 'dsf-rev-ruim-001': tent('rdr-nf', 20, 1, 2, { rb: 'x1' }) } } } }, blank, null, APP());
  assert.ok(!('dsf-rev-ruim-001' in r.data.desafios['rdr-nf'].tentativas) && r.changes.includes('desafios.tentativa'));
});
t('[N] 6.2: final da Central sem rc no esquema 4 ou de incidente fora do cenário r1 não aprova', () => {
  const S = blank(); S.noc['inc-ospf-filial'] = { attempts: { 'nt-x-final-0001': ntA(90, 100, { final: 'rdr-nt' }) } };
  const a = Store.sanitize(S, blank, null, Object.assign(APP(), { legado: false })).data.noc['inc-ospf-filial'].attempts['nt-x-final-0001'];
  assert.strictEqual(a.rc, null); assert.ok(!R.aprovadaCentral(a));
  const S2 = blank(); S2.noc['inc-desconhecido'] = { attempts: { 'nt-y-final-0001': ntA(90, 100, { final: 'rdr-nt' }) } };
  const b = Store.sanitize(S2, blank, null, Object.assign(APP(), { legado: true })).data.noc['inc-desconhecido'].attempts['nt-y-final-0001'];
  assert.strictEqual(b.rc, null); assert.ok(!R.aprovadaCentral(b));
  const c = Store.sanitize(S, blank, null, Object.assign(APP(), { legado: true })).data.noc['inc-ospf-filial'].attempts['nt-x-final-0001'];
  assert.strictEqual(c.rc, 'r1'); assert.ok(R.aprovadaCentral(c));
});
t('[N] v1 legado (sem envelope v2): a primeira gravação guarda o v1 bruto em "antes-de-migrar"', () => {
  const ls = new LS(), S0 = blank(); S0.labs.lab1 = true; S0.gm.xp = 70; const bruto = JSON.stringify(S0); ls.setItem(Store.KEY_V1, bruto);
  const st = mk(ls), S = st.load().state; assert.strictEqual(backups(ls).length, 0);
  assert.ok(st.save(S).persisted); const bk = backups(ls).filter(k => k.endsWith('|antes-de-migrar'));
  assert.strictEqual(bk.length, 1); assert.strictEqual(ls.getItem(bk[0]), bruto); assert.strictEqual(env(ls).schema, 4);
});
t('[N] v1 ilegível: só a cópia "v1-ilegivel" do carregamento, sem duplicar como "antes-de-migrar"; o v1 não é sobrescrito', () => {
  const ls = new LS(), ruim = '{"labs":{"lab1":true},"gm":{"xp":900},CORRUPTO'; ls.setItem(Store.KEY_V1, ruim);
  const st = mk(ls), S = st.load().state; S.gm.xp = 10; assert.ok(st.save(S).persisted);
  const bk = backups(ls); assert.strictEqual(bk.length, 1, String(bk)); assert.ok(bk[0].endsWith('|v1-ilegivel'));
  assert.strictEqual(ls.getItem(Store.KEY_V1), ruim, 'o v1 ilegível foi sobrescrito');
});
t('[N] cópia de migração impossível (quota nas cópias): nada é gravado, somente leitura com aviso, estado anterior intacto', () => {
  const fx = FX('schema3-rc5'), ls = lsDe(fx), bruto = fx.chaves['rota-das-redes:v2'], st = mk(ls), S = st.load().state;
  ls.falha = k => k.startsWith(Store.BACKUP_PREFIX); S.gm.xp += 10;
  const s = st.save(S);
  assert.ok(!s.persisted && s.mode === 'ro' && s.reason === 'migracao-sem-copia', JSON.stringify(s)); assert.ok(/cópia do original/.test(s.message));
  assert.strictEqual(ls.getItem(Store.KEY_V2), bruto, 'o envelope anterior não pode mudar'); assert.strictEqual(S.gm.xp, 510, 'o estado em memória continua');
  const r = mk(ls).applyImport(mk(ls).load().state, mk(ls).parseImport(exportar(2, blank())), 'replace');
  assert.ok(!r.ok, 'Replace também não grava sem a cópia'); assert.strictEqual(ls.getItem(Store.KEY_V2), bruto);
});
t('[N] interrupção entre a cópia e a gravação (quota só no envelope): v2 anterior intacto, cópia guardada, retomada sem duplicar', () => {
  const fx = FX('schema2-rc4'), ls = lsDe(fx), bruto = fx.chaves['rota-das-redes:v2'], st = mk(ls), S = st.load().state;
  ls.falha = k => k === Store.KEY_V2;
  const s = st.save(S); assert.ok(!s.persisted && s.reason === 'quota', JSON.stringify(s));
  assert.strictEqual(ls.getItem(Store.KEY_V2), bruto, 'nada de meio-termo no envelope');
  assert.strictEqual(backups(ls).filter(k => k.endsWith('|antes-de-migrar')).length, 1);
  ls.falha = null; assert.ok(st.save(S).persisted); assert.strictEqual(env(ls).schema, 4);
  assert.strictEqual(backups(ls).filter(k => k.endsWith('|antes-de-migrar')).length, 1, 'retomar não duplica a cópia');
  assert.deepStrictEqual(R.desafio('rdr-nf', { S: mk(ls).load().state, DESAFIOS: D }).aprovada.id, 'dsf-nf-aprov-0002');
});
t('[N] recuperação: a cópia "antes-de-migrar" é restaurável pela importação e devolve as mesmas aprovações', () => {
  const fx = FX('schema3-rc5'), ls = lsDe(fx), st = mk(ls), S = st.load().state; st.save(S); st.reset(S);
  const k = backups(ls).find(x => x.endsWith('|antes-de-migrar')), e = JSON.parse(ls.getItem(k));
  const st2 = mk(ls), S2 = st2.load().state, p = st2.parseImport(exportar(e.schema, e.data)); assert.ok(p.ok, p.error);
  assert.ok(st2.applyImport(S2, p, 'replace').ok);
  const S3 = mk(ls).load().state;
  assert.strictEqual(R.desafio('rdr-nf', { S: S3, DESAFIOS: D }).aprovada.id, 'dsf-nf-aprov-0002');
  assert.strictEqual(R.desafio('rdr-nt', { S: S3, DESAFIOS: D }).aprovada.id, 'nt-ospf-final-0002');
});

/* ---------------- leitores antigos (rollback da aplicação) ---------------- */
['rc5', 'rc4', 'rc3', 'rc2', 'b05'].forEach(v => {
  t('[K] ' + v + ' abre dados do esquema 4 em somente leitura e não grava por cima (save comum)', () => {
    const fx = FX('schema3-rc5'), ls = lsDe(fx), st = mk(ls), S = st.load().state; st.save(S); const gravado = ls.getItem(Store.KEY_V2);
    const Old = ANT(v), Game0 = require(path.join(RAIZ, 'tests', 'fixtures', 'stores-antigas', v, 'gamify.js'));
    const b0 = () => ({ labs: {}, tickets: {}, qh: {}, trlv: {}, pcapN: 0, noc: {}, desafios: {}, trainer: { answered: 0, correct: 0, streak: 0, best: 0 }, quiz: { best: {} }, placement: null, gm: Game0.blankGm() });
    const o = Old.create({ storage: ls, blank: b0, now, rand }), r = o.load();
    assert.strictEqual(r.status.mode, 'ro', v + ' ' + JSON.stringify(r.status)); r.state.labs.novo = true; o.save(r.state);
    assert.strictEqual(ls.getItem(Store.KEY_V2), gravado, v + ' gravou por cima');
    const imp = o.parseImport(mk(new LS()).exportText(S)); assert.ok(!imp.ok, v + ' aceitou backup do esquema 4');
  });
});
t('[K] exceção conhecida (D-01): aba da b05 aberta antes da migração apaga com force; a RC.6 recupera pela cópia "antes-de-apagar"', () => {
  const fx = FX('schema2-rc4'), ls = lsDe(fx);
  const Old = ANT('b05'), G0 = require(path.join(RAIZ, 'tests', 'fixtures', 'stores-antigas', 'b05', 'gamify.js'));
  const b0 = () => ({ labs: {}, tickets: {}, qh: {}, trlv: {}, pcapN: 0, noc: {}, trainer: { answered: 0, correct: 0, streak: 0, best: 0 }, quiz: { best: {} }, placement: null, gm: G0.blankGm() });
  const o = Old.create({ storage: ls, blank: b0, now, rand }), So = o.load().state;           // aberta antes, sobre o esquema 2
  const st = mk(ls), S = st.load().state; assert.ok(st.save(S).persisted); assert.strictEqual(env(ls).schema, 4); // a RC.6 migra
  assert.ok(o.reset(So).ok, 'o reset da b05 grava (exceção conhecida, save com force)');
  assert.ok(env(ls).schema < 4, 'a b05 sobrescreveu o envelope');
  const k = backups(ls).find(x => x.includes('antes-de-apagar')); assert.ok(k, 'sem cópia antes-de-apagar');
  const st2 = mk(ls), S2 = st2.load().state, p = st2.parseImport(ls.getItem(k)); assert.ok(p.ok, p.error);
  assert.ok(st2.applyImport(S2, p, 'replace').ok);
  const S3 = mk(ls).load().state;
  assert.strictEqual(R.desafio('rdr-nf', { S: S3, DESAFIOS: D }).aprovada.id, 'dsf-nf-aprov-0002');
  assert.strictEqual(R.desafio('rdr-nt', { S: S3, DESAFIOS: D }).aprovada.id, 'nt-ospf-final-0002');
});

/* ---------------- capacidade em bytes ---------------- */
t('[R] importação mede bytes UTF-8, não caracteres: arquivo de 1,2 MB com 600 mil caracteres é recusado', () => {
  const S = blank(); S.anotacao = 'ç'.repeat(600000); const txt = exportar(3, S);
  assert.ok(txt.length < Store.MAX_IMPORT_BYTES && Buffer.byteLength(txt, 'utf8') > Store.MAX_IMPORT_BYTES, 'pré-condição do teste');
  const p = mk(new LS()).parseImport(txt); assert.ok(!p.ok && /grande demais/.test(p.error), JSON.stringify(p).slice(0, 120));
});
t('[N] utf8Bytes confere com Buffer.byteLength (ASCII, acentos, emoji, substituto isolado)', () => {
  ['abc', 'ação', '😀x', '\ud800a', ''].forEach(s => assert.strictEqual(Store.utf8Bytes(s), Buffer.byteLength(s, 'utf8'), JSON.stringify(s)));
});
function centralGrande(nPorInc) {
  const S = blank(); S.gm.xp = 900;
  ['inc-ospf-filial', 'inc-vlan-andar2', 'inc-bgp-parceiro'].forEach((inc, j) => {
    const at = {};
    at['nt-' + j + '-final-aprov'] = ntA(85, 1000 + j, { final: 'rdr-nt', rc: 'r1' });
    at['nt-' + j + '-cega-0070'] = ntA(70, 1001 + j, { blind: true, outcome: 'parcial', restored: false, rootCorrected: false });
    for (let i = 0; i < nPorInc; i++) at['nt-' + j + '-x' + String(i).padStart(5, '0')] = ntA(40 + (i % 30), 2000 + i, { mode: i % 2 ? 'treino' : 'avaliacao', outcome: 'parcial', restored: i % 3 === 0, understood: false, rootCorrected: false, validated: false });
    S.noc[inc] = { attempts: at };
  });
  return S;
}
t('[R] INT-04: histórico grande da Central continua exportável e reimportável; evidências e agregados preservados', () => {
  const S = centralGrande(1500), ls = new LS(); ls.setItem(Store.KEY_V2, JSON.stringify({ app: 'rota-das-redes', schema: 4, rev: 1, epoch: 'genesis', data: S }));
  const st = mk(ls), r = st.load(); st.save(r.state);
  const txt = st.exportText(r.state), bytes = Buffer.byteLength(txt, 'utf8');
  assert.ok(bytes <= Store.MAX_IMPORT_BYTES, 'exportação com ' + bytes + ' bytes');
  const st2 = mk(new LS()), S2 = st2.load().state, p = st2.parseImport(txt); assert.ok(p.ok, p.error); assert.ok(st2.applyImport(S2, p, 'replace').ok);
  ['inc-ospf-filial', 'inc-vlan-andar2', 'inc-bgp-parceiro'].forEach((inc, j) => {
    const at = S2.noc[inc].attempts; assert.ok(('nt-' + j + '-final-aprov') in at, inc + ' perdeu a final aprovada'); assert.ok(('nt-' + j + '-cega-0070') in at, inc + ' perdeu a avaliação às cegas');
    assert.ok(Object.keys(at).length <= Store.MAX_NOC_TENTATIVAS + 3);
  });
  assert.strictEqual(R.desafio('rdr-nt', { S: S2, DESAFIOS: D }).aprovada.id, 'nt-0-final-aprov');
});
t('[N] retenção da Central: resumo agregado (sc, rv, r, u, n, a, an) idêntico antes e depois', () => {
  const S = centralGrande(900), antes = {}; Object.keys(S.noc).forEach(inc => { const x = Object.assign({}, Store.sanitize({ noc: { [inc]: S.noc[inc] } }, blank).data.noc[inc]); delete x.attempts; delete x.legacy; antes[inc] = x; });
  const d = Store.sanitize(S, blank, null, Object.assign(APP(), { legado: false }));
  assert.ok(d.changes.includes('noc.limite'));
  Object.keys(S.noc).forEach(inc => { const x = Object.assign({}, d.data.noc[inc]); delete x.attempts; delete x.legacy; assert.deepStrictEqual(x, antes[inc], inc); });
});
t('[N] combinação cujo resultado passaria do contrato de bytes é recusada e nada muda', () => {
  const chave = (p, i) => p + String(i).padStart(70, '0');
  const ls = new LS(), st = mk(ls), S = st.load().state;
  for (let i = 0; i < 5000; i++) S.labs[chave('l', i)] = true; for (let i = 0; i < 2000; i++) S.tickets[chave('t', i)] = true;
  assert.ok(st.save(S).persisted); const antes = ls.getItem(Store.KEY_V2);
  const outro = blank(); for (let i = 0; i < 5000; i++) outro.qh[chave('q', i)] = 1; for (let i = 0; i < 2000; i++) outro.trlv[chave('v', i)] = 3;
  const txt = exportar(4, outro); assert.ok(Buffer.byteLength(txt, 'utf8') <= Store.MAX_IMPORT_BYTES, 'o arquivo em si cabe');
  const p = st.parseImport(txt); assert.ok(p.ok, p.error);
  const r = st.applyImport(S, p, 'merge'); assert.ok(!r.ok && /limite de 1 MB/.test(r.error), JSON.stringify(r).slice(0, 160));
  assert.strictEqual(ls.getItem(Store.KEY_V2), antes, 'o armazenamento mudou'); assert.strictEqual(Object.keys(S.qh).length, 0, 'a memória mudou');
});
t('[N] estado gravado acima do contrato: grava, avisa e não apaga nada', () => {
  const ls = new LS(), st = mk(ls), S = st.load().state; S.anotacao = 'a'.repeat(1100000);
  const s = st.save(S); assert.ok(s.persisted && s.excedeLimite && /maior que o limite/.test(s.message), JSON.stringify(s).slice(0, 200));
  assert.strictEqual(JSON.parse(ls.getItem(Store.KEY_V2)).data.anotacao.length, 1100000);
});
t('[N] maior estado orgânico gravável cabe no contrato (conteúdo real, históricos no limite)', () => {
  const S = blank();
  (global.QUIZ || []).forEach(q => { S.qh[q.id] = 1; }); (global.TICKETS || []).forEach(x => { S.tickets[x.id] = true; });
  (global.LABS || []).forEach(x => { S.labs[x.id] = true; });
  (global.LINES || []).forEach(l => l.stations.forEach(s => { S.gm.once['station:' + s.id] = 1; S.trlv[s.id] = 999; }));
  Game.BADGES.forEach(b => { S.gm.badges[b.id] = '2026-12-06'; });
  for (let i = 0; i < 5000; i++) S.gm.xpEvents['sessao:' + '0'.repeat(28) + String(i).padStart(8, '0')] = 1000; S.gm.xp = 5000 * 1000;
  ['rdr-nf', 'rdr-np', 'rdr-an'].forEach(rec => { S.desafios[rec] = { tentativas: {} }; for (let i = 0; i < 51; i++) S.desafios[rec].tentativas['dsf-' + rec + '-' + String(i).padStart(30, '0')] = tent(rec, 10, 1e12 + i, 1e12 + i + 1, { at: ids(rec).map(() => 1e12 + i) }); });
  ['inc-ospf-filial', 'inc-vlan-andar2', 'inc-bgp-parceiro'].forEach(inc => { const at = {}; for (let i = 0; i < Store.MAX_NOC_TENTATIVAS + 3; i++) at['nt-' + inc + '-' + String(i).padStart(30, '0')] = ntA(100, 1e12 + i, { final: 'rdr-nt', rc: 'r1', blind: true }); S.noc[inc] = { attempts: at }; });
  const txt = mk(new LS()).exportText(Store.sanitize(S, blank, null, Object.assign(APP(), { legado: false })).data), bytes = Buffer.byteLength(txt, 'utf8');
  console.log('  medida: maior estado orgânico = ' + bytes + ' bytes (limite ' + Store.MAX_IMPORT_BYTES + ')');
  assert.ok(Object.keys(S.qh).length > 100 && Object.keys(S.gm.once).length > 10, 'conteúdo real não carregou');
  assert.ok(bytes <= Store.MAX_IMPORT_BYTES, bytes + ' bytes');
});

console.log('\n' + n + ' passaram, ' + f + ' falharam');
process.exit(f ? 1 : 0);
