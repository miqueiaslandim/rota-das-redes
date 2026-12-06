// 0.6.0-rc.5: integridade das avaliações RDR (retenção, concorrência entre abas, versões antigas na mesma origem, RDR-NT).
// Achados reproduzidos na rc.4 (700dd20) com versões reais: docs/v0.6/remediation/rc5/. Estes testes falham na rc.4 e passam na rc.5.
const assert = require('assert');
global.window = global;
['data-quiz', 'data-trilha', 'data-plano', 'data-labs'].forEach(f => require(__dirname + '/../../js/' + f + '.js'));
const R = require(__dirname + '/../../js/rdr.js'), D = require(__dirname + '/../../js/data-desafios.js');
const Store = require(__dirname + '/../../js/store.js'), Game = require(__dirname + '/../../js/gamify.js');
const ANTIGAS = ['b05', 'rc2', 'rc3', 'rc4'].map(v => [v, require(__dirname + '/../fixtures/stores-antigas/' + v + '/store.js')]);
let n = 0, f = 0; const t = (name, fn) => { try { fn(); n++; console.log('PASS', name); } catch (e) { f++; console.log('FAIL', name, '::', e && e.message); } };

class LS { constructor() { this.m = new Map(); } get length() { return this.m.size; } key(i) { return [...this.m.keys()][i] ?? null; }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; } setItem(k, v) { this.m.set(k, String(v)); } removeItem(k) { this.m.delete(k); } }
const blank = () => ({ labs: {}, tickets: {}, qh: {}, trlv: {}, pcapN: 0, noc: {}, desafios: {}, trainer: { answered: 0, correct: 0, streak: 0, best: 0 }, quiz: { best: {} }, placement: null, gm: Game.blankGm() });
const protege = (rec, tt) => { const c = R.corrigir(R.get(rec), tt, D[rec]); return !!(c && c.aprovado); };
let clock = Date.UTC(2026, 11, 5, 12); const now = () => new Date(clock++);
let rnd = 0; const rand = () => 'g' + (++rnd).toString(36).padStart(6, '0');
const mk = (ls, extra) => Store.create(Object.assign({ storage: ls, blank, now, rand, protegeTentativa: protege }, extra || {}));
const ids = rec => D[rec].banco.map(q => q.id).slice(0, D[rec].perguntas);
const tent = (rec, acertos, ini, fim, extra) => Object.assign({ v: '1.2', ids: ids(rec), resp: ids(rec).map((_, i) => i < acertos ? 0 : 1), at: ids(rec).map(() => 0), ini, fim }, extra || {});
const box = (S, rec) => (S.desafios[rec] = S.desafios[rec] || { tentativas: {} }).tentativas;
const aprovadas = (S, rec) => R.desafio(rec, { S, DESAFIOS: D }).aprovada;
const minimo = rec => Math.ceil(D[rec].perguntas * 0.8);

/* ---------------- retenção ---------------- */
['rdr-nf', 'rdr-np', 'rdr-an'].forEach(rec => {
  t(rec + ': aprovação preservada após a 51ª e a 80ª tentativa reprovada (saneamento e recarga)', () => {
    const ls = new LS(), st = mk(ls), S = st.load().state;
    box(S, rec)['aprovada-0001'] = tent(rec, minimo(rec), 1000, 2000);
    for (let i = 0; i < 79; i++) box(S, rec)['reprov-' + String(i).padStart(4, '0')] = tent(rec, 2, 3000 + i, 4000 + i);
    st.save(S);
    const S2 = mk(ls).load().state, ts = Object.keys(S2.desafios[rec].tentativas);
    assert.ok(ts.includes('aprovada-0001'), 'a aprovação sumiu');
    assert.strictEqual(ts.length, 51, 'limite: 50 recentes + a aprovação protegida');
    assert.ok(aprovadas(S2, rec) && aprovadas(S2, rec).id === 'aprovada-0001');
  });
});
t('retenção: com várias aprovações antigas, fica a primeira (por fim, desempate por id); histórico limitado', () => {
  const S = blank(); box(S, 'rdr-nf');
  box(S, 'rdr-nf')['b-aprovada'] = tent('rdr-nf', 20, 100, 500); box(S, 'rdr-nf')['a-aprovada'] = tent('rdr-nf', 18, 101, 500); box(S, 'rdr-nf')['c-aprovada'] = tent('rdr-nf', 20, 102, 400);
  for (let i = 0; i < 60; i++) box(S, 'rdr-nf')['reprov-' + String(i).padStart(4, '0')] = tent('rdr-nf', 1, 1000 + i, 2000 + i);
  const r = Store.sanitize(S, blank, null, { protegeTentativa: protege }), ks = Object.keys(r.data.desafios['rdr-nf'].tentativas);
  assert.strictEqual(ks.length, 51); assert.ok(ks.includes('c-aprovada') && !ks.includes('a-aprovada') && !ks.includes('b-aprovada'), ks.filter(k => k.includes('aprov')));
  const r2 = Store.sanitize(r.data, blank, null, { protegeTentativa: protege });
  assert.deepStrictEqual(Object.keys(r2.data.desafios['rdr-nf'].tentativas).sort(), ks.sort(), 'ordem determinística e estável');
});
t('retenção: aberta, abandonada (encerrada sem respostas) e "aprovação" forjada não são protegidas', () => {
  const S = blank(); const b = box(S, 'rdr-nf');
  b['aberta-antiga'] = tent('rdr-nf', 20, 10, undefined); delete b['aberta-antiga'].fim;
  b['forjada-antiga'] = Object.assign(tent('rdr-nf', 3, 11, 12), { aprovado: true, nota: 100 });
  b['abandonada-01'] = Object.assign(tent('rdr-nf', 0, 13, 14), { resp: ids('rdr-nf').map(() => -1) });
  for (let i = 0; i < 50; i++) b['reprov-' + String(i).padStart(4, '0')] = tent('rdr-nf', 1, 1000 + i, 2000 + i);
  const ks = Object.keys(Store.sanitize(S, blank, null, { protegeTentativa: protege }).data.desafios['rdr-nf'].tentativas);
  assert.strictEqual(ks.length, 50); assert.ok(!ks.some(k => /aberta|forjada|abandonada/.test(k)));
});
t('retenção: exportar e importar (substituir e combinar) mantém a aprovação; o arquivo não guarda nota nem flag', () => {
  const ls = new LS(), st = mk(ls), S = st.load().state;
  box(S, 'rdr-np')['aprovada-0001'] = tent('rdr-np', 25, 1, 2);
  for (let i = 0; i < 55; i++) box(S, 'rdr-np')['reprov-' + String(i).padStart(4, '0')] = tent('rdr-np', 1, 100 + i, 200 + i);
  const txt = Store.exportText(S, now), parsed = st.parseImport(txt);
  assert.ok(parsed.ok && parsed.data.desafios['rdr-np'].tentativas['aprovada-0001'] && !/"aprovado"|"nota"/.test(txt));
  const ls2 = new LS(), st2 = mk(ls2), S2 = st2.load().state; assert.ok(st2.applyImport(S2, parsed, 'replace').ok); assert.ok(aprovadas(mk(ls2).load().state, 'rdr-np'));
  const ls3 = new LS(), st3 = mk(ls3), S3 = st3.load().state; box(S3, 'rdr-np')['local-0001'] = tent('rdr-np', 3, 5000, 6000); st3.save(S3);
  assert.ok(st3.applyImport(S3, parsed, 'merge').ok); assert.ok(aprovadas(mk(ls3).load().state, 'rdr-np'));
});
t('retenção não impede apagar nem substituir por um backup sem a aprovação (nada ressurge)', () => {
  const ls = new LS(), st = mk(ls), S = st.load().state;
  box(S, 'rdr-nf')['aprovada-0001'] = tent('rdr-nf', 20, 1, 2); st.save(S);
  assert.ok(st.reset(S).ok); assert.ok(!aprovadas(mk(ls).load().state, 'rdr-nf'), 'reset');
  const S2 = mk(ls).load().state; box(S2, 'rdr-nf')['aprovada-0002'] = tent('rdr-nf', 20, 3, 4); const st2 = mk(ls); st2.load(); st2.save(S2);
  const semAprov = st2.parseImport(Store.exportText(blank(), now));
  assert.ok(st2.applyImport(S2, semAprov, 'replace').ok); assert.ok(!aprovadas(mk(ls).load().state, 'rdr-nf'), 'substituição');
  const st3 = mk(ls), S3 = st3.load().state; st3.save(S3); assert.ok(!aprovadas(mk(ls).load().state, 'rdr-nf'), 'aba nova depois da substituição');
});

/* ---------------- concorrência entre abas ---------------- */
function duasAbas() {
  const ls = new LS(), A = mk(ls), SA = A.load().state;
  const tt = tent('rdr-nf', 0, 100, undefined); delete tt.fim; tt.resp = tt.resp.map(() => -1); box(SA, 'rdr-nf')['tentativa-1'] = tt; A.save(SA);
  const B = mk(ls), SB = B.load().state; return { ls, A, SA, B, SB };
}
const resposta = (S, i, r, at) => { const x = S.desafios['rdr-nf'].tentativas['tentativa-1']; x.resp[i] = r; x.at[i] = at; };
const salvo = ls => JSON.parse(ls.getItem(Store.KEY_V2)).data.desafios['rdr-nf'].tentativas['tentativa-1'];
t('abas: respostas a questões diferentes, cada aba com estado desatualizado, são todas preservadas', () => {
  const { ls, A, SA, B, SB } = duasAbas();
  resposta(SA, 0, 0, 10); A.save(SA); resposta(SB, 1, 2, 11); B.save(SB);
  assert.deepStrictEqual(salvo(ls).resp.slice(0, 2), [0, 2]);
});
t('abas: troca legítima de resposta não é desfeita por uma aba com a resposta antiga (vale a gravada por último)', () => {
  const { ls, A, SA, B, SB } = duasAbas();
  resposta(SA, 0, 0, 10); A.save(SA); B.absorb(SB, JSON.parse(ls.getItem(Store.KEY_V2)));
  resposta(SA, 0, 3, 20); A.save(SA);               // A troca a resposta
  resposta(SB, 1, 1, 21); B.save(SB);               // B, ainda com a resposta antiga de Q1, grava outra coisa
  assert.deepStrictEqual(salvo(ls).resp.slice(0, 2), [3, 1]);
  B.absorb(SB, JSON.parse(ls.getItem(Store.KEY_V2))); assert.strictEqual(SB.desafios['rdr-nf'].tentativas['tentativa-1'].resp[0], 3, 'a aba B passa a ver a resposta nova');
});
t('abas: mesma questão nas duas abas: vence a mais recente; empate é determinístico (comutativo)', () => {
  const { ls, A, SA, B, SB } = duasAbas();
  resposta(SA, 4, 2, 50); resposta(SB, 4, 1, 40); A.save(SA); B.save(SB); assert.strictEqual(salvo(ls).resp[4], 2);
  const x = tent('rdr-nf', 0, 1, undefined), y = tent('rdr-nf', 0, 1, undefined); delete x.fim; delete y.fim;
  x.resp[3] = 1; y.resp[3] = 2; const a = blank(), b2 = blank(); box(a, 'rdr-nf')['tentativa-x'] = x; box(b2, 'rdr-nf')['tentativa-x'] = y;
  const ab = Store.mergeInto(JSON.parse(JSON.stringify(a)), b2).desafios['rdr-nf'].tentativas['tentativa-x'], ba = Store.mergeInto(JSON.parse(JSON.stringify(b2)), a).desafios['rdr-nf'].tentativas['tentativa-x'];
  assert.deepStrictEqual(ab, ba);
});
t('abas: tentativa encerrada não é alterada por aba desatualizada; entrega única', () => {
  const { ls, A, SA, B, SB } = duasAbas();
  resposta(SA, 0, 0, 10); SA.desafios['rdr-nf'].tentativas['tentativa-1'].fim = 500; A.save(SA);
  resposta(SB, 0, 2, 999); resposta(SB, 1, 2, 999); B.save(SB);
  const s = salvo(ls); assert.strictEqual(s.fim, 500); assert.deepStrictEqual(s.resp.slice(0, 2), [0, -1]);
  /* uma terceira aba, carregada antes do encerramento, também entrega (com outras respostas): vale a primeira conclusão */
  const { ls: l2, A: A2, SA: SA2 } = duasAbas(); const C = mk(l2), SC = C.load().state;
  resposta(SA2, 0, 0, 10); SA2.desafios['rdr-nf'].tentativas['tentativa-1'].fim = 500; A2.save(SA2);
  resposta(SC, 0, 2, 30); SC.desafios['rdr-nf'].tentativas['tentativa-1'].fim = 900; C.save(SC);
  const s2 = salvo(l2); assert.strictEqual(s2.fim, 500, 'a primeira conclusão prevalece'); assert.strictEqual(s2.resp[0], 0);
});
t('abas: reset numa aba descarta a tentativa; a aba antiga não a recria', () => {
  const { ls, A, SA, B, SB } = duasAbas();
  assert.ok(A.reset(SA).ok); resposta(SB, 0, 0, 10); const st = B.save(SB);
  assert.ok(st.changedByOthers); assert.ok(!(JSON.parse(ls.getItem(Store.KEY_V2)).data.desafios['rdr-nf']));
});
t('abas: tentativas diferentes nunca se misturam; cópias inconsistentes não se combinam', () => {
  const x = tent('rdr-nf', 0, 1, undefined), y = tent('rdr-nf', 0, 1, undefined); delete x.fim; delete y.fim;
  y.ids = y.ids.slice().reverse(); x.resp[0] = 0; x.at[0] = 5; y.resp[1] = 2; y.at[1] = 9;
  const a = blank(), b2 = blank(); box(a, 'rdr-nf')['tentativa-x'] = x; box(b2, 'rdr-nf')['tentativa-x'] = y;
  const m = Store.mergeInto(a, b2).desafios['rdr-nf'].tentativas['tentativa-x'];
  /* rc.6 (aprovação 7.3, adendo E): sem escolha silenciosa. A principal é uma das cópias intacta, a outra fica preservada
     em cf (conflito explícito) e nada se mistura. Antes: o resultado tinha de ser x ou y, descartando a outra. */
  const principal = Object.assign({}, m); delete principal.cf;
  const sx = JSON.stringify(x), sy = JSON.stringify(y), sp = JSON.stringify(principal);
  assert.ok(sp === sx || sp === sy, 'a principal precisa ser uma das cópias, sem mistura');
  assert.ok(Array.isArray(m.cf) && m.cf.length === 1 && JSON.stringify(m.cf[0]) === (sp === sx ? sy : sx), 'a outra cópia precisa ficar preservada em cf');
});
t('sem Web Locks: gravação simultânea com a mesma rev é detectada (wid) e as duas respostas ficam', () => {
  const { ls, A, SA, B, SB } = duasAbas();
  const antes = ls.getItem(Store.KEY_V2);                 // o que as duas abas leram
  resposta(SA, 0, 0, 10); A.save(SA);                      // A grava rev N+1
  const deA = ls.getItem(Store.KEY_V2); ls.setItem(Store.KEY_V2, antes);
  resposta(SB, 1, 2, 11); B.save(SB);                      // B leu antes de A gravar e grava a mesma rev N+1 por cima
  assert.strictEqual(JSON.parse(ls.getItem(Store.KEY_V2)).rev, JSON.parse(deA).rev, 'cenário: mesma rev');
  assert.notStrictEqual(JSON.parse(ls.getItem(Store.KEY_V2)).wid, JSON.parse(deA).wid);
  assert.ok(A.absorb(SA, JSON.parse(ls.getItem(Store.KEY_V2))), 'a aba A precisa perceber a sobrescrita');
  A.save(SA); assert.deepStrictEqual(salvo(ls).resp.slice(0, 2), [0, 2]);
});
t('saneamento: marcas de tempo inválidas descartam a tentativa; ausentes (rc.4) viram zeros', () => {
  const ok1 = tent('rdr-nf', 20, 1, 2); delete ok1.at;
  const ruim = Object.assign(tent('rdr-nf', 20, 1, 2), { at: [1, 'x'] });
  const r = Store.sanitize({ desafios: { 'rdr-nf': { tentativas: { 'sem-at-0001': ok1, 'at-ruim-001': ruim } } } }, blank, null, {});
  assert.deepStrictEqual(Object.keys(r.data.desafios['rdr-nf'].tentativas), ['sem-at-0001']);
  assert.ok(r.data.desafios['rdr-nf'].tentativas['sem-at-0001'].at.every(x => x === 0));
});

/* ---------------- versões antigas na mesma origem ---------------- */
function estadoNovo() {
  const ls = new LS(), st = mk(ls), S = st.load().state; S.gm.xp = 500; S.labs.lab1 = true;
  box(S, 'rdr-nf')['aprovada-0001'] = tent('rdr-nf', 20, 1, 2);
  S.noc['inc-x'] = { attempts: { fin: { score: 85, rubric: 2, mode: 'avaliacao', blind: false, restored: true, rootCorrected: true, understood: true, validated: true, closedAt: 3, outcome: 'resolvido', final: 'rdr-nt' } } };
  st.save(S); return { ls, st, S };
}
ANTIGAS.forEach(([v, Old]) => {
  const old = ls => Old.create({ storage: ls, blank, now, rand });
  t(v + ': aberta depois da versão nova, fica somente leitura e não grava', () => {
    const { ls } = estadoNovo(), antes = ls.getItem(Store.KEY_V2), o = old(ls), r = o.load();
    assert.strictEqual(r.status.mode, 'ro'); assert.strictEqual(r.status.reason, 'future-schema');
    r.state.gm.xp += 10; r.state.labs.lab9 = true; o.save(r.state); assert.strictEqual(ls.getItem(Store.KEY_V2), antes);
    assert.strictEqual(o.applyImport(r.state, o.parseImport(Old.exportText(blank(), now)), 'replace').ok, false);
  });
  t(v + ': aberta antes (esquema 2) e gravando depois da versão nova: não apaga desafios, marca final nem XP', () => {
    const ls = new LS(), st = mk(ls); st.load();              // instalação existente
    const o = old(ls), So = o.load().state; o.save(So);       // aba antiga já aberta, ainda no esquema 2
    const novo = mk(ls), S = novo.load().state; S.gm.xp = 500; box(S, 'rdr-nf')['aprovada-0001'] = tent('rdr-nf', 20, 1, 2);
    S.noc['inc-x'] = { attempts: { fin: { score: 85, rubric: 2, mode: 'avaliacao', blind: false, restored: true, rootCorrected: true, understood: true, validated: true, closedAt: 3, outcome: 'resolvido', final: 'rdr-nt' } } };
    novo.save(S); const antes = ls.getItem(Store.KEY_V2);
    So.gm.xp += 30; So.labs.lab7 = true; const r = o.save(So);
    assert.strictEqual(ls.getItem(Store.KEY_V2), antes, 'a versão antiga gravou por cima');
    assert.strictEqual(r.mode, 'ro');
    const S2 = mk(ls).load().state; assert.ok(aprovadas(S2, 'rdr-nf')); assert.strictEqual(S2.noc['inc-x'].attempts.fin.final, 'rdr-nt'); assert.strictEqual(S2.gm.xp, 500);
  });
  t(v + ': backup exportado pela versão nova é recusado pela antiga (sem importação parcial)', () => {
    const { S } = estadoNovo(), o = old(new LS()); o.load();
    assert.strictEqual(o.parseImport(Store.exportText(S, now)).ok, false);
  });
});
t('b05: "apagar" numa aba da 0.5 aberta antes grava sem checar o esquema (exclusão voluntária); a cópia permite recuperar', () => {
  const Old = ANTIGAS[0][1], ls = new LS(); mk(ls).load();
  const o = Old.create({ storage: ls, blank, now, rand }), So = o.load().state;
  const { } = {}; const novo = mk(ls), S = novo.load().state; box(S, 'rdr-nf')['aprovada-0001'] = tent('rdr-nf', 20, 1, 2); novo.save(S);
  assert.ok(o.reset(So).ok);                                // limitação documentada da 0.5 (save com force)
  const k = [...ls.m.keys()].find(x => x.includes('antes-de-apagar')); assert.ok(k, 'sem cópia');
  const rec = mk(ls), Sr = rec.load().state, p = rec.parseImport(ls.getItem(k));
  assert.ok(p.ok && rec.applyImport(Sr, p, 'replace').ok); assert.ok(aprovadas(mk(ls).load().state, 'rdr-nf'), 'recuperação pela cópia');
});

/* ---------------- RDR-NT ---------------- */
t('RDR-NT: a marca final sobrevive a recarga, combinação, exportação e importação; nada é fabricado', () => {
  const { ls, st, S } = estadoNovo();
  const S2 = mk(ls).load().state; assert.strictEqual(S2.noc['inc-x'].attempts.fin.final, 'rdr-nt');
  const p = st.parseImport(Store.exportText(S, now)); assert.strictEqual(p.data.noc['inc-x'].attempts.fin.final, 'rdr-nt');
  const sem = blank(); sem.noc['inc-x'] = { attempts: { fin: Object.assign({}, S.noc['inc-x'].attempts.fin, { final: undefined }) } };
  const m = Store.mergeInto(JSON.parse(JSON.stringify(sem)), JSON.parse(JSON.stringify(S2)));
  assert.ok(m.noc['inc-x'].attempts.fin, 'combinação manteve a tentativa');
  const velha = Store.sanitize({ noc: { 'inc-y': { attempts: { a: { score: 99, rubric: 2, mode: 'avaliacao', restored: true, rootCorrected: true, understood: true, validated: true, closedAt: 1, outcome: 'resolvido' } } } } }, blank, null, {});
  assert.strictEqual(velha.data.noc['inc-y'].attempts.a.final, undefined, 'não atribui a marca retroativamente');
});
console.log(n + '/' + (n + f)); process.exit(f ? 1 : 0);
