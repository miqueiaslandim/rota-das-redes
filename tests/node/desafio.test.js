// Desafio final RDR (critérios v1.2): elegibilidade, tentativas, persistência, migração, RDR-NT e qualidade do banco.
const assert = require('assert');
global.window = global;
['data-quiz', 'data-trilha', 'data-plano', 'data-labs'].forEach(f => require(__dirname + '/../../js/' + f + '.js'));
const P = require(__dirname + '/../../js/progress.js'), R = require(__dirname + '/../../js/rdr.js'), I = require(__dirname + '/../../js/sim-incidents.js');
const D = require(__dirname + '/../../js/data-desafios.js'), Store = require(__dirname + '/../../js/store.js'), Game = require(__dirname + '/../../js/gamify.js');
let n = 0, f = 0; const t = (name, fn) => { try { fn(); n++; console.log('PASS', name); } catch (e) { f++; console.log('FAIL', name, e && e.message); } };
const blank = () => ({ labs: {}, tickets: {}, qh: {}, trlv: {}, pcapN: 0, noc: {}, desafios: {}, trainer: { answered: 0, correct: 0, streak: 0, best: 0 }, quiz: { best: {} }, placement: null, gm: Game.blankGm() });
const ctx = S => ({ S, QUIZ: window.QUIZ, LINES: window.LINES, TICKETS: window.TICKETS, INCIDENTES: I.list.map(d => d.id), DESAFIOS: D, estacaoDominada: st => P.station(S, st, window.QUIZ).done });
const sem = a => a.slice();
function preNF(S) { window.QUIZ.filter(q => q.lv === 1).forEach(q => S.qh[q.id] = 1); S.trlv = { 1: 30, 2: 30 }; S.trainer.correct = 25; S.labs.lab1 = true; window.TICKETS.filter(x => x.lv === 1).forEach(x => S.tickets[x.id] = true); }
/* tentativa encerrada com k acertos (os primeiros k respondem 0 = correta) */
function tentativa(rec, k, extra) {
  const cfg = D[rec], ids = cfg.banco.map(q => q.id).slice(0, cfg.perguntas);
  return Object.assign({ v: '1.2', ids, resp: ids.map((_, i) => i < k ? 0 : 1), ini: 1000, fim: 2000 }, extra || {});
}
const put = (S, rec, id, tt) => { S.desafios[rec] = S.desafios[rec] || { tentativas: {} }; S.desafios[rec].tentativas[id] = tt; };

/* ---------- elegibilidade ---------- */
t('XP elevado sem pré-requisitos nem desafio: nenhum reconhecimento', () => {
  const S = blank(); S.gm.xp = 10 ** 7; R.CATALOGO.forEach(r => { const a = R.avaliar(r, ctx(S)); assert.ok(!a.elegivel && a.estado === 'preparacao', r.id); });
});
t('pré-requisitos completos sem desafio: disponível, não obtido', () => {
  const S = blank(); preNF(S); const a = R.avaliar('rdr-nf', ctx(S));
  assert.ok(a.preRequisitos && !a.elegivel && a.estado === 'disponivel');
});
t('desafio aprovado sem pré-requisitos: aprovado, não obtido', () => {
  const S = blank(); put(S, 'rdr-nf', 'tentativa-aaa1', tentativa('rdr-nf', 20)); const a = R.avaliar('rdr-nf', ctx(S));
  assert.ok(!a.preRequisitos && !a.elegivel && a.estado === 'aprovado');
});
t('pré-requisitos e desafio aprovado: reconhecimento obtido', () => {
  const S = blank(); preNF(S); put(S, 'rdr-nf', 'tentativa-aaa1', tentativa('rdr-nf', 18)); const a = R.avaliar('rdr-nf', ctx(S));
  assert.ok(a.elegivel && a.estado === 'obtido' && a.desafio.aprovada.r.nota === 90);
});
t('nota mínima: abaixo reprova, exatamente na mínima e acima aprovam (NF 20, NP 25, AN 30)', () => {
  [['rdr-nf', 15, 16], ['rdr-np', 19, 20], ['rdr-an', 23, 24]].forEach(([rec, abaixo, exato]) => {
    const cfg = D[rec];
    assert.ok(!R.corrigir(R.get(rec), tentativa(rec, abaixo), cfg).aprovado, rec + ' abaixo');
    const e = R.corrigir(R.get(rec), tentativa(rec, exato), cfg); assert.ok(e.aprovado && e.nota === 80, rec + ' exato ' + e.nota);
    assert.ok(R.corrigir(R.get(rec), tentativa(rec, exato + 1), cfg).aprovado, rec + ' acima');
  });
});
t('tentativa de outro reconhecimento, versão incompatível ou inconsistente não conta', () => {
  const S = blank(); preNF(S);
  put(S, 'rdr-nf', 'outra-rec-0001', tentativa('rdr-np', 25).ids.length === 25 ? Object.assign(tentativa('rdr-np', 25)) : null);
  put(S, 'rdr-nf', 'versao-111-01', tentativa('rdr-nf', 20, { v: '1.1' }));
  const dup = tentativa('rdr-nf', 20); dup.ids[1] = dup.ids[0]; put(S, 'rdr-nf', 'duplicada-001', dup);
  const curta = tentativa('rdr-nf', 20); curta.ids = curta.ids.slice(0, 10); curta.resp = curta.resp.slice(0, 10); put(S, 'rdr-nf', 'parcial-0001', curta);
  const fora = tentativa('rdr-nf', 20); fora.resp[0] = 7; put(S, 'rdr-nf', 'resposta-fora', fora);
  const a = R.avaliar('rdr-nf', ctx(S)); assert.ok(!a.elegivel && a.desafio.tentativas.length === 0, JSON.stringify(a.desafio.tentativas.map(x => x.id)));
});
t('banco ausente: desafio indisponível e nada é concedido', () => {
  const S = blank(); preNF(S); put(S, 'rdr-nf', 'tentativa-aaa1', tentativa('rdr-nf', 20));
  const c = ctx(S); c.DESAFIOS = {}; const a = R.avaliar('rdr-nf', c);
  assert.ok(!a.elegivel && a.desafio.disponivel === false);
});
t('flag de aprovação gravada é ignorada: a nota é recalculada das respostas', () => {
  const S = blank(); preNF(S); put(S, 'rdr-nf', 'forjada-0001', Object.assign(tentativa('rdr-nf', 3), { aprovado: true, nota: 100 }));
  assert.ok(!R.avaliar('rdr-nf', ctx(S)).elegivel);
});

/* ---------- tentativas ---------- */
t('aberta (sem fim) não conta; encerrada com o mesmo conteúdo conta', () => {
  const S = blank(); preNF(S); const tt = tentativa('rdr-nf', 20); delete tt.fim; put(S, 'rdr-nf', 'aberta-00001', tt);
  let a = R.avaliar('rdr-nf', ctx(S)); assert.ok(!a.elegivel && a.estado === 'iniciado' && a.desafio.aberta.id === 'aberta-00001');
  tt.fim = 3000; a = R.avaliar('rdr-nf', ctx(S)); assert.ok(a.elegivel);
});
t('acertos de tentativas distintas não se somam', () => {
  const S = blank(); preNF(S); const ids = D['rdr-nf'].banco.map(q => q.id);
  put(S, 'rdr-nf', 'metade-a-001', { v: '1.2', ids, resp: ids.map((_, i) => i < 10 ? 0 : 1), ini: 1, fim: 2 });
  put(S, 'rdr-nf', 'metade-b-001', { v: '1.2', ids, resp: ids.map((_, i) => i >= 10 ? 0 : 1), ini: 3, fim: 4 });
  const a = R.avaliar('rdr-nf', ctx(S)); assert.ok(!a.elegivel && a.estado === 'nao-aprovado' && a.desafio.tentativas.length === 2);
});
t('retentativa após reprovação: a aprovada vale, a reprovada continua no histórico', () => {
  const S = blank(); preNF(S); put(S, 'rdr-nf', 'primeira-001', tentativa('rdr-nf', 10, { fim: 2000 })); put(S, 'rdr-nf', 'segunda-0001', tentativa('rdr-nf', 17, { ini: 3000, fim: 4000 }));
  const a = R.avaliar('rdr-nf', ctx(S)); assert.ok(a.elegivel && a.desafio.tentativas.length === 2 && a.desafio.aprovada.id === 'segunda-0001');
});
t('nova tentativa: todas as questões do banco, sem repetição, respostas vazias; ordem das alternativas estável', () => {
  const nt = R.novaTentativa('rdr-np', ctx(blank()), a => a.slice().reverse(), 123);
  assert.strictEqual(nt.ids.length, 25); assert.strictEqual(new Set(nt.ids).size, 25); assert.ok(nt.resp.every(x => x === -1)); assert.strictEqual(nt.fim, undefined);
  const o1 = R.ordemOpcoes('t-1', 'dnp01'), o2 = R.ordemOpcoes('t-1', 'dnp01'); assert.deepStrictEqual(o1, o2); assert.deepStrictEqual(sem(o1).sort(), [0, 1, 2, 3]);
  assert.strictEqual(R.novaTentativa('rdr-nt', ctx(blank()), sem, 1), null, 'RDR-NT não usa questões');
});
t('o desafio não dá XP: avaliar não altera o progresso', () => {
  const S = blank(); preNF(S); put(S, 'rdr-nf', 'tentativa-aaa1', tentativa('rdr-nf', 20)); const antes = JSON.stringify(S);
  R.avaliar('rdr-nf', ctx(S)); R.desafio('rdr-nf', ctx(S)); assert.strictEqual(JSON.stringify(S), antes);
});

/* ---------- persistência e migração ---------- */
const san = raw => Store.sanitize(raw, blank, null);
t('backup da beta 0.5 e da 0.6 v1.1 (sem desafios): migra sem criar aprovação', () => {
  const r = san({ labs: { lab1: true }, qh: { q101: 1 }, gm: { xp: 250 } }); assert.deepStrictEqual(r.data.desafios, {});
  const S = r.data; R.CATALOGO.forEach(rec => assert.ok(!R.avaliar(rec, ctx(S)).desafio.aprovada, rec.id));
});
t('estado com pré-requisitos antigos completos e sem desafio: disponível, nada fabricado', () => {
  const S0 = blank(); preNF(S0); const S = san(JSON.parse(JSON.stringify(S0))).data; assert.strictEqual(R.avaliar('rdr-nf', ctx(S)).estado, 'disponivel');
});
t('sanitize: tentativas válidas passam; corrompidas, enormes ou com tipos errados são descartadas', () => {
  const ok = tentativa('rdr-nf', 20), raw = { desafios: { 'rdr-nf': { tentativas: { 'valida-00001': ok, 'X!': ok, 'tipo-errado1': { v: 1, ids: 'x' }, 'muitas-ids01': Object.assign({}, ok, { ids: Array(80).fill('dnf01'), resp: Array(80).fill(0) }), 'fim-antes-01': Object.assign({}, ok, { fim: 5 }), 'resp-texto01': Object.assign({}, ok, { resp: ok.resp.map(String) }) } }, 'rdr-xx': 'lixo' } };
  const r = san(raw); assert.deepStrictEqual(Object.keys(r.data.desafios['rdr-nf'].tentativas), ['valida-00001']); assert.ok(r.changes.some(c => /desafios/.test(c)));
  assert.ok(!('aprovado' in r.data.desafios['rdr-nf'].tentativas['valida-00001']));
});
t('sanitize: limite de 50 tentativas por reconhecimento (mantém as mais recentes)', () => {
  const tt = {}; for (let i = 0; i < 60; i++) tt['tent-' + String(i).padStart(4, '0')] = tentativa('rdr-nf', 1, { ini: 1000 + i, fim: 2000 + i });
  const r = san({ desafios: { 'rdr-nf': { tentativas: tt } } }), ks = Object.keys(r.data.desafios['rdr-nf'].tentativas);
  assert.strictEqual(ks.length, 50); assert.ok(ks.includes('tent-0059') && !ks.includes('tent-0000'));
});
t('combinação (merge): une tentativas por id; encerrada vence aberta; não duplica nem soma', () => {
  const a = blank(), b = blank(); const aberta = tentativa('rdr-nf', 5); delete aberta.fim;
  put(a, 'rdr-nf', 'mesma-00001', aberta); put(b, 'rdr-nf', 'mesma-00001', tentativa('rdr-nf', 17, { fim: 5000 })); put(b, 'rdr-nf', 'so-em-b-001', tentativa('rdr-nf', 2));
  Store.mergeInto(a, b); const ts = a.desafios['rdr-nf'].tentativas;
  assert.deepStrictEqual(Object.keys(ts).sort(), ['mesma-00001', 'so-em-b-001']); assert.strictEqual(ts['mesma-00001'].fim, 5000);
  Store.mergeInto(a, b); assert.strictEqual(Object.keys(a.desafios['rdr-nf'].tentativas).length, 2, 'repetir a combinação não duplica');
  const c = blank(); put(c, 'rdr-nf', 'mesma-00001', tentativa('rdr-nf', 20, { fim: 9000 })); Store.mergeInto(a, c);
  assert.strictEqual(a.desafios['rdr-nf'].tentativas['mesma-00001'].fim, 5000, 'a primeira conclusão prevalece');
});
t('substituição (replace) e reset: o estado novo não herda aprovação', () => {
  const S = blank(); preNF(S); put(S, 'rdr-nf', 'tentativa-aaa1', tentativa('rdr-nf', 20));
  const novo = san({ labs: {} }).data; assert.ok(!R.avaliar('rdr-nf', ctx(novo)).desafio.aprovada);
});

/* ---------- RDR-NT (Central) ---------- */
const full = { score: 85, rubric: 2, mode: 'avaliacao', blind: false, outcome: 'resolvido', restored: true, rootCorrected: true, understood: true, validated: true, closedAt: 10, final: 'rdr-nt' };
function preNT(S) { I.list.forEach(d => S.noc[d.id] = { attempts: { ['p-' + d.id]: { ...full, final: undefined, mode: 'treino', score: 90 } } }); S.noc[I.list[0].id].attempts.cega = { ...full, final: undefined, blind: true, score: 75 }; window.TICKETS.slice(0, 8).forEach(x => S.tickets[x.id] = true); }
t('NT: avaliações anteriores não contam como desafio final', () => {
  const S = blank(); preNT(S); const a = R.avaliar('rdr-nt', ctx(S)); assert.ok(a.preRequisitos && !a.elegivel && a.estado === 'disponivel', JSON.stringify(a.criterios));
});
t('NT: nota suficiente sem resolução, sem compreensão ou sem validação não aprova', () => {
  [{ outcome: 'parcial', restored: false }, { rootCorrected: false }, { understood: false }, { validated: false }, { score: 79 }, { mode: 'treino' }].forEach(x => {
    const S = blank(); preNT(S); S.noc[I.list[1].id].attempts.fin = { ...full, ...x };
    assert.ok(!R.avaliar('rdr-nt', ctx(S)).elegivel, JSON.stringify(x));
  });
});
t('NT: evidências de tentativas distintas não se combinam; aprovação completa numa tentativa vale', () => {
  const S = blank(); preNT(S); const at = S.noc[I.list[2].id].attempts;
  at.f1 = { ...full, understood: false }; at.f2 = { ...full, validated: false, closedAt: 20 };
  assert.ok(!R.avaliar('rdr-nt', ctx(S)).elegivel);
  at.f3 = { ...full, closedAt: 30 }; const a = R.avaliar('rdr-nt', ctx(S)); assert.ok(a.elegivel && a.estado === 'obtido' && a.desafio.aprovada.id === 'f3');
});
t('NT: a marca final só sobrevive ao saneamento em modo avaliação', () => {
  const r = san({ noc: { 'inc-ospf-filial': { attempts: { a: { ...full }, b: { ...full, mode: 'treino' } } } } });
  const at = r.data.noc['inc-ospf-filial'].attempts; assert.strictEqual(at.a.final, 'rdr-nt'); assert.strictEqual(at.b.final, undefined);
});

/* ---------- qualidade do banco ---------- */
t('banco: tamanho igual ao da prova, ids únicos, 4 alternativas distintas, competências e referências válidas', () => {
  const estacoes = new Set(window.LINES.flatMap(l => l.stations.map(s => s.id))), todos = new Set();
  Object.entries(D).forEach(([rec, cfg]) => {
    assert.strictEqual(cfg.banco.length, cfg.perguntas, rec); assert.strictEqual(cfg.minimo, 80);
    cfg.banco.forEach(q => {
      assert.ok(/^d[a-z]{2}\d{2}$/.test(q.id) && !todos.has(q.id), q.id); todos.add(q.id);
      assert.strictEqual(q.opts.length, 4, q.id); assert.strictEqual(new Set(q.opts.map(o => o.toLowerCase())).size, 4, q.id);
      assert.ok(cfg.competencias[q.comp] && estacoes.has(q.ref) && estacoes.has(cfg.competencias[q.comp].ref), q.id);
      assert.ok([1, 2, 3].includes(q.dif) && q.why && q.q.length > 20, q.id);
      assert.ok(!/certified|dump/i.test(q.q + q.opts.join(' ')), q.id);
    });
    Object.keys(cfg.competencias).forEach(c => assert.ok(cfg.banco.filter(q => q.comp === c).length >= 2, rec + ' ' + c + ': ao menos 2 questões por competência'));
  });
  assert.ok(!window.QUIZ.some(q => todos.has(q.id)), 'banco separado do quiz de prática');
});
t('banco: sem viés de comprimento da alternativa correta', () => {
  const rank = [0, 0, 0, 0]; let tot = 0;
  Object.values(D).forEach(cfg => cfg.banco.forEach(q => { const L = q.opts.map(o => o.length); rank[L.filter(x => x > L[0]).length]++; tot++; }));
  assert.ok(rank[0] / tot <= 0.35, 'correta é a mais longa em ' + rank[0] + '/' + tot);
  assert.ok(Math.max(...rank) / tot <= 0.6, 'posição de comprimento concentrada: ' + rank.join('/'));
});
t('banco: gabaritos calculáveis conferidos por código (subnetting e sumarização)', () => {
  const ip = s => s.split('.').reduce((a, o) => a * 256 + Number(o), 0), str = n => [24, 16, 8, 0].map(s => Math.floor(n / 2 ** s) % 256).join('.');
  const hosts = p => 2 ** (32 - p) - 2, bc = (a, p) => { const b = 2 ** (32 - p); return str(Math.floor(ip(a) / b) * b + b - 1); };
  const q = id => Object.values(D).flatMap(c => c.banco).find(x => x.id === id);
  assert.strictEqual(q('dnf09').opts[0], String(hosts(27)));
  assert.strictEqual(q('dnf10').opts[0], bc('172.16.5.130', 26));
  assert.ok(hosts(26) >= 50 && hosts(27) < 50 && q('dnf11').opts[0].startsWith('/26, com 4'));
  assert.ok(q('dan05').opts[0].includes(bc('172.16.0.0', 21)) && q('dan05').opts[0].includes('/21'));
  /* VLSM: A /25, B /26, enlace /30 sem sobreposição dentro de 10.10.0.0/24 */
  const blocos = [['10.10.0.0', 25], ['10.10.0.128', 26], ['10.10.0.192', 30]].map(([a, p]) => [ip(a), ip(a) + 2 ** (32 - p) - 1]);
  blocos.forEach((b, i) => blocos.slice(i + 1).forEach(c => assert.ok(b[1] < c[0] || c[1] < b[0])));
  assert.ok(hosts(25) >= 100 && hosts(26) >= 50 && hosts(30) >= 2);
  /* EIGRP: feasible successor = RD < FD do sucessor */
  assert.ok(2560 < 3072 && !(3200 < 3072));
});
console.log(n + '/' + (n + f)); process.exit(f ? 1 : 0);
