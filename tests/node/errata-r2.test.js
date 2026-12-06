// RC.6 · E5 · integração da revisão r2 (errata PED-01, D-03) pelo caminho de produção: banco r1 congelado + js/data-desafios-r2.js.
// Catálogo: só os 14 itens aprovados mudam; o resto é byte a byte a r1; metadados e cortes iguais; hashes registrados.
// Progresso: tentativa nova usa a r2; tentativas r1 (históricas, legadas e abertas) seguem corrigidas e retomadas pela r1;
// exportar, importar, combinar e reter preservam a revisão e as notas. [N] nova capacidade · [K] contrato mantido. Dados sintéticos.
const assert = require('assert'), fs = require('fs'), path = require('path'), crypto = require('crypto');
global.window = global;
const RAIZ = path.join(__dirname, '..', '..');
const D = require(path.join(RAIZ, 'js', 'data-desafios.js')), R = require(path.join(RAIZ, 'js', 'rdr.js'));
const R2 = require(path.join(RAIZ, 'js', 'data-desafios-r2.js'));
const Store = require(path.join(RAIZ, 'js', 'store.js')), Game = require(path.join(RAIZ, 'js', 'gamify.js'));
const FX2 = path.join(RAIZ, 'tests', 'fixtures', 'catalogo-r2'), FX1 = path.join(RAIZ, 'tests', 'fixtures', 'catalogo-r1');
let n = 0, f = 0; const t = (name, fn) => { try { fn(); n++; console.log('PASS', name); } catch (e) { f++; console.log('FAIL', name, '::', e && e.message); } };
const sha = s => crypto.createHash('sha256').update(s).digest('hex');
function canon(x) {
  if (Array.isArray(x)) return '[' + x.map(canon).join(',') + ']';
  if (x && typeof x === 'object') return '{' + Object.keys(x).sort().map(k => JSON.stringify(k) + ':' + canon(x[k])).join(',') + '}';
  return JSON.stringify(x);
}
const APROVADOS = ['dan03', 'dan07', 'dan08', 'dan11', 'dan15', 'dan17', 'dan18', 'dan22', 'dan29', 'dnf15', 'dnf18', 'dnp03', 'dnp18', 'dnp24'];
const B2 = rec => R.bancoRevisao(rec, { DESAFIOS: D }, 'r2'), B1 = rec => R.bancoRevisao(rec, { DESAFIOS: D }, 'r1');
const item = (B, id) => { let x = null; Object.keys(D).forEach(rec => B(rec).banco.forEach(q => { if (q.id === id) x = q; })); return x; };

/* ---------------- catálogo ---------------- */
t('[N] catálogo r2 congelado confere com o hash registrado no rdr.js e com o arquivo das correções', () => {
  const man = JSON.parse(fs.readFileSync(path.join(FX2, 'manifesto.json'), 'utf8')), cat = JSON.parse(fs.readFileSync(path.join(FX2, 'catalogo-r2.json'), 'utf8'));
  assert.strictEqual(sha(canon(cat)), man.sha256Catalogo); assert.strictEqual(R.REVISOES_BANCO.r2.sha256Catalogo, man.sha256Catalogo);
  assert.strictEqual(sha(fs.readFileSync(path.join(RAIZ, 'js', 'data-desafios-r2.js'))), man.sha256Arquivo);
  assert.strictEqual(R.REVISOES_BANCO.r1.sha256Catalogo, JSON.parse(fs.readFileSync(path.join(FX1, 'manifesto.json'), 'utf8')).sha256Catalogo);
  Object.keys(D).forEach(rec => assert.strictEqual(canon(B2(rec).banco), canon(cat.reconhecimentos[rec].banco), rec + ': r2 servida = catálogo congelado'));
});
t('[N] só os 14 itens aprovados em D-03 mudam; os outros 61 são idênticos à r1, na mesma ordem e com os mesmos IDs', () => {
  assert.deepStrictEqual(R2.itens, APROVADOS);
  const mudaram = [];
  Object.keys(D).forEach(rec => {
    const a = B1(rec).banco, b = B2(rec).banco;
    assert.deepStrictEqual(b.map(q => q.id), a.map(q => q.id), rec + ': ids e ordem');
    a.forEach((q, i) => { if (canon(q) !== canon(b[i])) mudaram.push(q.id); });
  });
  assert.deepStrictEqual(mudaram.sort(), APROVADOS); assert.strictEqual(75 - mudaram.length, 61);
});
t('[N] cortes, tamanho das formas, competências e metadados dos itens (comp, dif, ref) iguais aos da r1', () => {
  Object.keys(D).forEach(rec => {
    const a = B1(rec), b = B2(rec);
    assert.strictEqual(b.perguntas, a.perguntas); assert.strictEqual(b.minimo, a.minimo); assert.strictEqual(canon(b.competencias), canon(a.competencias));
    a.banco.forEach((q, i) => ['id', 'comp', 'dif', 'ref'].forEach(k => assert.strictEqual(b.banco[i][k], q[k], q.id + '.' + k)));
  });
});
t('[N] cada item corrigido tem 4 alternativas distintas e explicação', () => {
  APROVADOS.forEach(id => { const q = item(B2, id); assert.strictEqual(q.opts.length, 4, id); assert.strictEqual(new Set(q.opts).size, 4, id); assert.ok(q.why && q.q, id); });
});
t('[N] gabarito mantido onde D-03 manda manter (dnf18, dnp18, dan11, dan15, dan17: alternativas iguais; dan22 e dan29: a correta igual)', () => {
  ['dnf18', 'dnp18', 'dan11', 'dan15', 'dan17'].forEach(id => { assert.deepStrictEqual(item(B2, id).opts, item(B1, id).opts, id); assert.notStrictEqual(item(B2, id).q, item(B1, id).q, id + ': premissa nova'); });
  ['dan22', 'dan29'].forEach(id => assert.strictEqual(item(B2, id).opts[0], item(B1, id).opts[0], id));
  assert.strictEqual(item(B2, 'dan22').opts[0], '24 bytes: 20 do novo cabeçalho IP e 4 do GRE');
});
t('[N] conteúdo exigido por D-03 em cada item ajustado ou pedagógico', () => {
  const c = (id, campo, re) => assert.ok(re.test(item(B2, id)[campo]), id + '.' + campo + ' não atende: ' + re);
  c('dnf15', 'q', /PVST\+/); assert.ok(/bloqueia/.test(item(B2, 'dnf15').opts[0])); c('dnf15', 'why', /CDP[^.]*não é ele que bloqueia/); c('dnf15', 'why', /Sem essa proteção/);
  assert.ok(/ACL estendida/.test(item(B2, 'dnp24').opts[0])); c('dnp24', 'why', /padrão só compara a origem/); c('dnp24', 'q', /Em todas as opções/);
  assert.ok(/Bad Peer AS/.test(item(B2, 'dan07').opts[0])); c('dan07', 'q', /AS 65003/); c('dan07', 'why', /TCP 179; o AS só é conferido depois, no OPEN/);
  c('dnp03', 'why', /RFC 8064/); c('dnp03', 'why', /RFC 7217/); c('dnp03', 'why', /RFC 8981/); assert.ok(!/implementações antigas/.test(item(B2, 'dnp03').why));
  c('dan03', 'why', /bit P/); c('dan03', 'why', /sumarização/); c('dan03', 'why', /stub/);
  c('dan22', 'q', /sem checksum/); c('dan22', 'q', /sem opções|não tem opções/);
  c('dan29', 'q', /\(S,G\)/); c('dan29', 'q', /SPT/); c('dan29', 'q', /G0\/1/); assert.ok(/descartado/.test(item(B2, 'dan29').opts[0]));
  c('dan18', 'q', /FD\) de R1 para este destino é 3072/); c('dan15', 'q', /retirada/); c('dan15', 'q', /continua alcançável/);
  assert.ok(!/\bAS\)/.test(item(B2, 'dan08').opts[0]) && !/ou AS/.test(item(B2, 'dan08').opts[0]), 'dan08: AS fora das causas de Active');
});
t('[K] ordem das alternativas: a mesma função e os mesmos vetores históricos (a revisão não muda a ordem de uma tentativa)', () => {
  const ordem = JSON.parse(fs.readFileSync(path.join(FX1, 'ordem-opcoes-r1.json'), 'utf8'));
  APROVADOS.forEach(id => Object.keys(ordem).forEach(tid => assert.deepStrictEqual(R.ordemOpcoes(tid, id, item(B2, id).opts.length), ordem[tid][id], tid + '/' + id)));
});
t('[K] o banco r1 servido continua o congelado (js/data-desafios.js 5f035b98…)', () => {
  assert.strictEqual(sha(fs.readFileSync(path.join(RAIZ, 'js', 'data-desafios.js'))), '5f035b98065fedbb6913367644c8d1d49a449194e6eee0a653a04467f65c2507');
  Object.keys(D).forEach(rec => assert.strictEqual(B1(rec), D[rec]));
});

/* ---------------- progresso: r1 e r2 convivendo ---------------- */
class LS { constructor() { this.m = new Map(); } get length() { return this.m.size; } key(i) { return [...this.m.keys()][i] ?? null; }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null; } setItem(k, v) { this.m.set(k, String(v)); } removeItem(k) { this.m.delete(k); } }
const blank = () => ({ labs: {}, tickets: {}, qh: {}, trlv: {}, pcapN: 0, noc: {}, desafios: {}, trainer: { answered: 0, correct: 0, streak: 0, best: 0 }, quiz: { best: {} }, placement: null, gm: Game.blankGm() });
let clock = Date.UTC(2026, 11, 6, 21); const now = () => new Date(clock += 1000); let rnd = 0; const rand = () => 'e' + (++rnd).toString(36);
const mk = ls => Store.create(Object.assign({ storage: ls, blank, now, rand }, R.opcoesStore({ DESAFIOS: D })));
const ctx = S => ({ S, DESAFIOS: D });
const REC = 'rdr-an', IDS = D[REC].banco.map(q => q.id);
const tent = (rb, acertos, ini, fim) => { const x = { v: '1.2', ids: IDS.slice(), resp: IDS.map((_, i) => i < acertos ? 0 : 1), at: IDS.map(() => 1), ini }; if (rb !== undefined) x.rb = rb; if (fim !== undefined) x.fim = fim; return x; };
const notas = S => R.desafio(REC, ctx(S)).tentativas.map(x => [x.id, x.r.nota, x.r.aprovado]);

t('[N] tentativa nova: revisão r2, todas as questões do banco r2 (mesmos IDs), sem respostas', () => {
  const nt = R.novaTentativa(REC, ctx(blank()), a => a.slice(), 5);
  assert.strictEqual(nt.rb, 'r2'); assert.strictEqual(R.revisaoAtiva(ctx(blank())), 'r2'); assert.deepStrictEqual(nt.ids, IDS); assert.ok(nt.resp.every(x => x === -1));
});
t('[N] históricas r1 (com e sem o campo rb) mantêm nota e aprovação: corrigidas pela r1, iguais à correção direta pela r1', () => {
  const S = blank(); S.desafios[REC] = { tentativas: { 'dsf-hist-aprov-1': tent('r1', 26, 1, 2), 'dsf-hist-repr-1': tent('r1', 20, 3, 4), 'dsf-hist-legado1': tent(undefined, 25, 5, 6) } };
  notas(S).forEach(([id, nota, ap]) => { const c = R.corrigir(R.get(REC), S.desafios[REC].tentativas[id], D[REC], 'r1'); assert.strictEqual(nota, c.nota, id); assert.strictEqual(ap, c.aprovado, id); });
  assert.deepStrictEqual(notas(S).map(x => x[1]), [86, 66, 83]);
  assert.strictEqual(R.desafio(REC, ctx(S)).aprovada.id, 'dsf-hist-aprov-1');
});
t('[N] tentativa r1 aberta: retomada pela r1 (texto da r1 no item corrigido), corrigida pela r1 ao encerrar', () => {
  const S = blank(), ab = tent('r1', 0, 7); ab.resp = IDS.map(() => -1); S.desafios[REC] = { tentativas: { 'dsf-r1-aberta-01': ab } };
  const d = R.desafio(REC, ctx(S)); assert.strictEqual(d.aberta.id, 'dsf-r1-aberta-01');
  const cfg = R.bancoRevisao(R.get(REC), ctx(S), d.aberta.t.rb), q22 = cfg.banco.find(q => q.id === 'dan22');
  assert.ok(/50 bytes/.test(q22.opts[3]) && !/sem checksum/.test(q22.q), 'retomada mostraria o texto da r2');
  ab.resp = IDS.map(() => 0); ab.fim = 9;
  const c = R.desafio(REC, ctx(S)).tentativas[0]; assert.strictEqual(c.r.nota, 100); assert.strictEqual(c.t.rb, 'r1');
});
t('[N] tentativa r2 encerrada é corrigida pela r2; r1 e r2 convivem e cada uma conta pela própria revisão', () => {
  const S = blank(); S.desafios[REC] = { tentativas: { 'dsf-r1-reprova-1': tent('r1', 20, 1, 2), 'dsf-r2-aprova-01': tent('r2', 27, 3, 4) } };
  assert.deepStrictEqual(notas(S), [['dsf-r1-reprova-1', 66, false], ['dsf-r2-aprova-01', 90, true]]);
  assert.strictEqual(R.corrigirTentativa(R.get(REC), S.desafios[REC].tentativas['dsf-r2-aprova-01'], ctx(S)).nota, R.corrigir(R.get(REC), S.desafios[REC].tentativas['dsf-r2-aprova-01'], B2(REC), 'r2').nota);
  assert.strictEqual(R.corrigir(R.get(REC), S.desafios[REC].tentativas['dsf-r2-aprova-01'], D[REC], 'r1'), null, 'uma tentativa r2 nunca é corrigida pelo banco r1');
});
t('[N] gravar, exportar e importar preservam a revisão, as respostas e as notas das tentativas r1 e r2', () => {
  const ls = new LS(), st = mk(ls), S = st.load().state;
  S.desafios[REC] = { tentativas: { 'dsf-r1-aprov-ex1': tent('r1', 27, 1, 2), 'dsf-r2-repr-ex01': tent('r2', 10, 3, 4) } };
  assert.ok(st.save(S).persisted); const antes = notas(S);
  const pr = st.parseImport(st.exportText(S)); assert.ok(pr.ok);
  const S2 = mk(new LS()).load().state; Object.assign(S2, pr.data);
  assert.deepStrictEqual(notas(S2), antes);
  assert.deepStrictEqual(Object.values(pr.data.desafios[REC].tentativas).map(x => x.rb).sort(), ['r1', 'r2']);
  const S3 = mk(ls).load().state; assert.deepStrictEqual(notas(S3), antes, 'recarregar');
});
t('[N] combinar estados com revisões diferentes: as duas tentativas ficam, cada uma na sua revisão; a aprovação r1 é mantida', () => {
  const a = blank(), b = blank();
  a.desafios[REC] = { tentativas: { 'dsf-r1-aprov-cb1': tent('r1', 27, 1, 2) } };
  b.desafios[REC] = { tentativas: { 'dsf-r2-repr-cb01': tent('r2', 12, 3, 4), 'dsf-r2-aberta-cb': Object.assign(tent('r2', 0, 5), { resp: IDS.map(() => -1) }) } };
  const m = Store.mergeInto(JSON.parse(JSON.stringify(a)), b);
  assert.deepStrictEqual(Object.keys(m.desafios[REC].tentativas).sort(), ['dsf-r1-aprov-cb1', 'dsf-r2-aberta-cb', 'dsf-r2-repr-cb01']);
  const d = R.desafio(REC, ctx(m)); assert.strictEqual(d.aprovada.id, 'dsf-r1-aprov-cb1'); assert.strictEqual(d.aberta.id, 'dsf-r2-aberta-cb');
});
t('[N] retenção: a primeira aprovação r2 é protegida como a r1 (corrigida pela própria revisão)', () => {
  const pol = R.opcoesStore({ DESAFIOS: D });
  assert.strictEqual(pol.protegeTentativa(REC, tent('r2', 27, 1, 2)), true); assert.strictEqual(pol.protegeTentativa(REC, tent('r2', 10, 1, 2)), false);
  assert.strictEqual(pol.protegeTentativa(REC, tent('r1', 27, 1, 2)), true);
});
t('[K] saneamento: tentativa r2 gravada continua r2 ao recarregar (não vira indeterminada)', () => {
  const ls = new LS(), st = mk(ls), S = st.load().state; S.desafios[REC] = { tentativas: { 'dsf-r2-sane-0001': tent('r2', 25, 1, 2) } };
  assert.ok(st.save(S).persisted); const S2 = mk(ls).load().state; assert.strictEqual(S2.desafios[REC].tentativas['dsf-r2-sane-0001'].rb, 'r2');
});

console.log(n + ' passaram, ' + f + ' falharam');
if (f) process.exit(1);
