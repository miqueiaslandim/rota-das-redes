// Testes adversariais (0.6): backup adulterado, poluição de protótipo, XP forjado, registro da Central forjado,
// capturas PCAP malformadas. Só dados sintéticos; nada sai da máquina.
const assert = require('assert');
const Store = require(__dirname + '/../../js/store.js'), Game = require(__dirname + '/../../js/gamify.js');
const SS = require(__dirname + '/../../js/sim-session.js'), Pcap = require(__dirname + '/../../js/pcap.js'), R = require(__dirname + '/../../js/rdr.js');
let n = 0, f = 0; const t = (name, fn) => { try { fn(); n++; console.log('PASS', name); } catch (e) { f++; console.log('FAIL', name, e && e.message); } };
const blank = () => ({ labs: {}, tickets: {}, qh: {}, trlv: {}, pcapN: 0, noc: {}, trainer: { answered: 0, correct: 0, streak: 0, best: 0 }, quiz: { best: {} }, placement: null, gm: Game.blankGm() });
const arquivo = data => JSON.stringify({ app: 'rota-das-redes', schema: 2, data });
const limpo = () => { assert.strictEqual(({}).polluted, undefined); assert.strictEqual(Object.prototype.polluted, undefined); assert.strictEqual(({}).isAdmin, undefined); };

t('backup com __proto__, constructor e prototype em vários níveis não polui nada', () => {
  const txt = '{"app":"rota-das-redes","schema":2,"data":{"__proto__":{"polluted":1},"labs":{"__proto__":{"isAdmin":true},"lab1":true},"noc":{"constructor":{"prototype":{"polluted":1}}},' +
    '"gm":{"xp":10,"once":{"__proto__":1,"ok":1},"badges":{"prototype":"x"}},"qh":{"constructor":1}}}';
  const r = Store.parseImport(txt, blank); assert.ok(r.ok, r.error); limpo();
  assert.ok(!Object.prototype.hasOwnProperty.call(r.data.labs, '__proto__')); assert.strictEqual(r.data.labs.lab1, true);
  assert.ok(!Object.prototype.hasOwnProperty.call(r.data.gm.once, '__proto__'));
});
t('backup com números absurdos, tipos trocados e excesso de chaves é saneado', () => {
  const once = {}; for (let i = 0; i < 9000; i++) once['k' + i] = 1;
  const r = Store.parseImport(arquivo({ gm: { xp: 1e308, once }, trainer: { correct: 'muitos', answered: -50 }, pcapN: Infinity, labs: ['lab1'], qh: { q1: 'sim' } }), blank);
  assert.ok(r.ok); const d = r.data;
  assert.ok(Number.isFinite(d.gm.xp) && d.gm.xp >= 0); assert.strictEqual(d.trainer.correct, 0); assert.strictEqual(d.trainer.answered, 0);
  assert.ok(Object.keys(d.gm.once).length <= 5000); assert.deepStrictEqual(d.labs, {});
});
t('backup grande demais, de outro app, de esquema futuro ou com verificação errada é recusado', () => {
  assert.ok(!Store.parseImport('x'.repeat(1024 * 1024 + 1), blank).ok);
  assert.ok(!Store.parseImport(JSON.stringify({ app: 'outro', schema: 2, data: {} }), blank).ok);
  assert.ok(!Store.parseImport(JSON.stringify({ app: 'rota-das-redes', schema: 99, data: {} }), blank).ok);
  assert.ok(!Store.parseImport(JSON.stringify({ app: 'rota-das-redes', schema: 2, data: { labs: {} }, check: 'adulterado' }), blank).ok);
  assert.ok(!Store.parseImport('{"app":"rota-das-redes","schema":2,"data":', blank).ok);
});
t('limite conhecido: XP forjado num backup é aceito (dado local), mas não cumpre nenhum critério RDR', () => {
  const r = Store.parseImport(arquivo({ gm: { xp: 999999999 } }), blank); assert.ok(r.ok);
  const ctx = { S: r.data, QUIZ: [], LINES: [], TICKETS: [], INCIDENTES: ['inc-ospf-filial'], estacaoDominada: () => false };
  R.CATALOGO.forEach(rec => assert.ok(!R.avaliar(rec, ctx).elegivel, rec.id));
});
t('limite conhecido: resultado da Central forjado no backup conta para RDR (a plataforma não tem como verificar)', () => {
  const r = Store.parseImport(arquivo({ noc: { 'inc-ospf-filial': { sc: 100, r: 1, u: 1, n: 1 } } }), blank); assert.ok(r.ok);
  assert.strictEqual(r.data.noc['inc-ospf-filial'].r, 1); /* registrado no relatório de segurança: reconhecimento local, sem verificação independente */
});
t('registro de atendimento forjado: tipos, ações e tamanhos inválidos são recusados sem executar', () => {
  const bad = [null, 5, { v: 1, id: 'inc-ospf-filial', mode: 'treino', acts: 'x', clock: 0 }, { v: 1, id: '__proto__', mode: 'treino', acts: [], clock: 0 },
    { v: 1, id: 'inc-ospf-filial', mode: 'root', acts: [], clock: 0 }, { v: 1, id: 'inc-ospf-filial', mode: 'treino', acts: [['eval', 0, 'x']], clock: 0 },
    { v: 1, id: 'inc-ospf-filial', mode: 'treino', acts: [['constructor', 0]], clock: 0 }, { v: 1, id: 'inc-ospf-filial', mode: 'treino', acts: new Array(20001).fill(['w', 0, 1]), clock: 0 },
    { v: 2, id: 'inc-ospf-filial', mode: 'treino', acts: [], clock: 0 }, { v: 1, id: 'inc-ospf-filial', mode: 'treino', acts: [], clock: Infinity }];
  bad.forEach((rec, i) => assert.ok(SS.checkRecord(rec), 'aceitou o caso ' + i)); limpo();
  const r = SS.restore({ v: 1, id: 'inc-ospf-filial', mode: 'treino', acts: [['r', 0, 'R9', 'show run'], ['cm', 1, { toString: null }]], clock: 5 }); assert.ok(r.error || r.sess);
});
t('Central: comandos hostis no terminal não quebram a sessão nem poluem protótipos', () => {
  const s = SS.create('inc-ospf-filial');
  ['enable', 'configure terminal', 'interface __proto__', 'hostname constructor', 'interface GigabitEthernet0/0', 'description <img src=x onerror=alert(1)>', 'end',
    'show run | include (a+)+$', 'show run | include [', 'x'.repeat(5000)].forEach(l => s.run('R3', l));
  limpo(); assert.ok(s.report().total >= 0);
});
t('PCAP: 500 entradas aleatórias ou truncadas terminam sem exceção e rápido', () => {
  let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const heads = [[0xd4, 0xc3, 0xb2, 0xa1], [0xa1, 0xb2, 0xc3, 0xd4], [0x0a, 0x0d, 0x0d, 0x0a], [0x4d, 0x3c, 0xb2, 0xa1]];
  const t0 = Date.now();
  for (let i = 0; i < 500; i++) {
    const len = Math.floor(rnd() * 4096), u8 = new Uint8Array(len); for (let k = 0; k < len; k++) u8[k] = Math.floor(rnd() * 256);
    if (len >= 4 && i % 2) u8.set(heads[i % 4], 0);
    const r = Pcap.analyze(u8); assert.ok(r && typeof r === 'object');
  }
  assert.ok(Date.now() - t0 < 20000, 'lento demais: ' + (Date.now() - t0) + ' ms');
});
console.log(n + '/' + (n + f)); process.exit(f ? 1 : 0);
