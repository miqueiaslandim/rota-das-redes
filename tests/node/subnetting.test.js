// Revisão técnica de subnetting (0.6): gabaritos do treino recalculados por uma implementação independente,
// redação precisa (endereços atribuíveis x total), /31 (RFC 3021) e /32, e perguntas fixas do quiz.
const assert = require('assert');
global.window = global.window || {};
const Net = require(__dirname + '/../../js/net.js');
global.Net = Net;
const Trainer = require(__dirname + '/../../js/trainer.js');
require(__dirname + '/../../js/data-quiz.js');
let n = 0, f = 0; const t = (name, fn) => { try { fn(); n++; console.log('PASS', name); } catch (e) { f++; console.log('FAIL', name, e && e.message); } };

/* implementação independente, só com aritmética de inteiros */
const toInt = s => s.split('.').reduce((a, o) => a * 256 + Number(o), 0);
const toIp = x => [24, 16, 8, 0].map(s => Math.floor(x / Math.pow(2, s)) % 256).join('.');
const block = p => Math.pow(2, 32 - p);
const netOf = (a, p) => a - (a % block(p));
const bcastOf = (a, p) => netOf(a, p) + block(p) - 1;
const maskOf = p => toIp(Math.pow(2, 32) - block(p));
const assignable = p => p === 32 ? 1 : p === 31 ? 2 : block(p) - 2;
function seeded(s) { return () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; }; }

t('independente: tabela de referência (/0, /24, /26, /30, /31, /32)', () => {
  assert.strictEqual(assignable(24), 254); assert.strictEqual(assignable(26), 62); assert.strictEqual(assignable(30), 2);
  assert.strictEqual(assignable(31), 2); assert.strictEqual(assignable(32), 1); assert.strictEqual(block(0), 4294967296);
});

t('net.describe concorda com a implementação independente em 2000 casos (/0 a /32)', () => {
  const rng = seeded(7);
  for (let i = 0; i < 2000; i++) {
    const a = Math.floor(rng() * 4294967296), p = Math.floor(rng() * 33), d = Net.describe(a, p);
    assert.strictEqual(d.network, netOf(a, p), 'rede ' + toIp(a) + '/' + p);
    assert.strictEqual(d.broadcast, bcastOf(a, p), 'broadcast ' + toIp(a) + '/' + p);
    assert.strictEqual(d.total, block(p));
    assert.strictEqual(d.hosts, assignable(p), 'atribuíveis /' + p);
    if (p <= 30) { assert.strictEqual(d.first, netOf(a, p) + 1); assert.strictEqual(d.last, bcastOf(a, p) - 1); }
    if (p === 31) { assert.strictEqual(d.first, netOf(a, p)); assert.strictEqual(d.last, bcastOf(a, p)); }
    if (p === 32) { assert.strictEqual(d.first, a); assert.strictEqual(d.last, a); }
  }
});

t('treino: todos os gabaritos recalculados (3 níveis, 600 perguntas cada)', () => {
  const rng = seeded(42);
  for (const lv of [1, 2, 3]) for (let i = 0; i < 600; i++) {
    const q = Trainer.make(lv, rng), P = q.prompt;
    let m;
    if ((m = P.match(/^Quantos endereços IPv4 podem ser atribuídos a interfaces de hosts em uma sub-rede \/(\d+) convencional\?$/))) assert.strictEqual(q.answer, String(assignable(+m[1])), P);
    else if ((m = P.match(/^Qual a máscara decimal de \/(\d+)\?$/))) assert.strictEqual(q.answer, maskOf(+m[1]), P);
    else if ((m = P.match(/^Qual o prefixo \(CIDR\) da máscara ([\d.]+)\?$/))) assert.ok(Trainer.check(q, '/' + (32 - Math.log2(Math.pow(2, 32) - toInt(m[1])))), P);
    else if ((m = P.match(/^Quantos endereços IP no total \(contando rede e broadcast\) tem uma rede \/(\d+)\?$/))) assert.strictEqual(q.answer, String(block(+m[1])), P);
    else if ((m = P.match(/^Qual o endereço de REDE de ([\d.]+)\/(\d+)\?$/))) assert.strictEqual(q.answer, toIp(netOf(toInt(m[1]), +m[2])), P);
    else if ((m = P.match(/^Qual o endereço de BROADCAST de ([\d.]+)\/(\d+)\?$/))) assert.strictEqual(q.answer, toIp(bcastOf(toInt(m[1]), +m[2])), P);
    else if ((m = P.match(/^Qual o PRIMEIRO endereço atribuível a um host na sub-rede de ([\d.]+)\/(\d+)\?$/))) assert.strictEqual(q.answer, toIp(netOf(toInt(m[1]), +m[2]) + 1), P);
    else if ((m = P.match(/^Qual o ÚLTIMO endereço atribuível a um host na sub-rede de ([\d.]+)\/(\d+)\?$/))) assert.strictEqual(q.answer, toIp(bcastOf(toInt(m[1]), +m[2]) - 1), P);
    else if ((m = P.match(/^([\d.]+) e ([\d.]+) estão na mesma sub-rede com máscara \/(\d+)\?$/))) assert.strictEqual(q.answer, netOf(toInt(m[1]), +m[3]) === netOf(toInt(m[2]), +m[3]) ? 'sim' : 'não', P);
    else if ((m = P.match(/^Qual o MAIOR prefixo \(menor bloco\) de uma sub-rede convencional com pelo menos (\d+) endereços atribuíveis a hosts\?$/))) {
      const need = +m[1]; let p = 30; while (assignable(p) < need) p--; assert.strictEqual(q.answer, '/' + p, P);
    } else if ((m = P.match(/^Quantas sub-redes \/(\d+) cabem dentro de uma rede \/(\d+)\?$/))) assert.strictEqual(q.answer, String(Math.pow(2, m[1] - m[2])), P);
    else if ((m = P.match(/^Dividindo ([\d.]+)\/24 em sub-redes \/(\d+), qual o endereço de rede da (\d+)ª sub-rede\?/))) assert.strictEqual(q.answer, toIp(toInt(m[1]) + (m[3] - 1) * block(+m[2])), P);
    else if ((m = P.match(/^Qual a sumarização mais específica \(summary route\) que cobre exatamente: (.+)\?$/))) {
      const nets = m[1].split(', ').map(x => toInt(x.split('/')[0])), lo = Math.min(...nets), hi = Math.max(...nets) + 255;
      let p = 24; while (p > 0 && !(netOf(lo, p) === lo && bcastOf(lo, p) >= hi)) p--; assert.strictEqual(q.answer, toIp(lo) + '/' + p, P);
      assert.strictEqual(bcastOf(lo, p), hi, 'cobre exatamente');
    } else if ((m = P.match(/^Qual a wildcard mask equivalente a \/(\d+)\?/))) assert.strictEqual(q.answer, toIp(block(+m[1]) - 1), P);
    else if ((m = P.match(/^Rede base ([\d.]+)\/22\. Aloque/))) {
      const [a, pr] = q.answer.split('/'), x = toInt(a); assert.strictEqual(x % block(+pr), 0, 'bloco alinhado ' + q.answer);
      assert.ok(x >= toInt(m[1]) && x + block(+pr) <= toInt(m[1]) + block(22), 'dentro da base ' + q.answer);
    } else assert.fail('pergunta sem verificação independente: ' + P);
  }
});

t('redação: o treino não usa mais "hosts utilizáveis" ambíguo nem chama /31 de broadcast', () => {
  const rng = seeded(3);
  for (const lv of [1, 2, 3]) for (let i = 0; i < 300; i++) {
    const q = Trainer.make(lv, rng);
    assert.ok(!/hosts utilizáveis/i.test(q.prompt), q.prompt);
    assert.ok(!/hosts utilizáveis = /.test(q.explain || ''), q.explain);
  }
});

t('quiz: q104, q124 (/31) e q230 (/32) com gabarito e explicação corretos', () => {
  const Q = id => window.QUIZ.filter(x => x.id === id)[0];
  assert.strictEqual(Q('q104').opts[0], String(assignable(26)));
  assert.ok(/convencional/.test(Q('q104').q) && /RFC 3021/.test(Q('q104').why));
  assert.strictEqual(Q('q124').opts[0], String(assignable(31)));
  assert.ok(/RFC 3021/.test(Q('q124').q));
  assert.ok(/único endereço/.test(Q('q230').opts[0]) && /0\.0\.0\.0\/0/.test(Q('q230').why));
});

t('quiz: ids únicos e alternativas sem repetição', () => {
  const ids = {}; window.QUIZ.forEach(q => { assert.ok(!ids[q.id], 'id repetido ' + q.id); ids[q.id] = 1; assert.strictEqual(new Set(q.opts).size, q.opts.length, 'alternativas repetidas em ' + q.id); });
});

console.log(n + ' verificações, ' + f + ' falhas');
process.exit(f ? 1 : 0);
