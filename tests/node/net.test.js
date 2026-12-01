const assert = require('assert');
const Net = require(__dirname + '/../../js/net.js');
const Trainer = require(__dirname + '/../../js/trainer.js');
let n = 0;
const t = (name, fn) => { fn(); n++; };

t('parse + describe /26', () => {
  const p = Net.parseCidr('192.168.1.130/26');
  const d = Net.describe(p.ip, p.prefix);
  assert.strictEqual(Net.intToIp(d.network), '192.168.1.128');
  assert.strictEqual(Net.intToIp(d.broadcast), '192.168.1.191');
  assert.strictEqual(Net.intToIp(d.first), '192.168.1.129');
  assert.strictEqual(Net.intToIp(d.last), '192.168.1.190');
  assert.strictEqual(d.hosts, 62);
  assert.strictEqual(Net.intToIp(d.mask), '255.255.255.192');
  assert.strictEqual(Net.intToIp(d.wildcard), '0.0.0.63');
});
t('/8 /0 /31 /32 extremos', () => {
  let d = Net.describe(Net.ipToInt('10.1.2.3'), 8);
  assert.strictEqual(Net.intToIp(d.broadcast), '10.255.255.255');
  assert.strictEqual(d.hosts, 16777214);
  d = Net.describe(Net.ipToInt('1.2.3.4'), 0);
  assert.strictEqual(Net.intToIp(d.mask), '0.0.0.0');
  assert.strictEqual(d.total, 4294967296);
  d = Net.describe(Net.ipToInt('10.0.0.1'), 31);
  assert.strictEqual(d.hosts, 2);
  d = Net.describe(Net.ipToInt('10.0.0.1'), 32);
  assert.strictEqual(d.hosts, 1);
  assert.strictEqual(Net.intToIp(Net.prefixToMask(32)), '255.255.255.255');
});
t('máscara decimal e inválidas', () => {
  assert.strictEqual(Net.parseCidr('10.0.0.1 255.255.255.224').prefix, 27);
  assert.ok(Net.parseCidr('10.0.0.1 255.0.255.0').error);
  assert.ok(Net.parseCidr('10.0.0.256/24').error);
  assert.ok(Net.parseCidr('10.0.0.1/33').error);
  assert.ok(Net.parseCidr('10.0.0.1').error);
  assert.ok(Net.parseCidr('abc').error);
  assert.strictEqual(Net.maskToPrefix(0), 0);
});
t('prefixForHosts', () => {
  assert.strictEqual(Net.prefixForHosts(30), 27);
  assert.strictEqual(Net.prefixForHosts(31), 26);
  assert.strictEqual(Net.prefixForHosts(2), 30);
  assert.strictEqual(Net.prefixForHosts(1), 30);
  assert.strictEqual(Net.prefixForHosts(254), 24);
  assert.strictEqual(Net.prefixForHosts(255), 23);
});
t('VLSM clássico', () => {
  const r = Net.vlsm('192.168.10.0/24', [{ name: 'A', hosts: 60 }, { name: 'B', hosts: 100 }, { name: 'C', hosts: 2 }, { name: 'D', hosts: 2 }, { name: 'E', hosts: 28 }]);
  assert.ok(!r.error, r.error);
  const s = r.allocations.map(a => a.name + ' ' + Net.intToIp(a.network) + '/' + a.prefix);
  assert.deepStrictEqual(s, ['B 192.168.10.0/25', 'A 192.168.10.128/26', 'E 192.168.10.192/27', 'C 192.168.10.224/30', 'D 192.168.10.228/30']);
  assert.strictEqual(Net.intToIp(r.freeStart), '192.168.10.232');
  assert.strictEqual(r.freeCount, 24);
});
t('VLSM estoura', () => {
  const r = Net.vlsm('192.168.10.0/24', [{ name: 'A', hosts: 100 }, { name: 'B', hosts: 100 }, { name: 'C', hosts: 100 }]);
  assert.ok(r.error);
  assert.ok(Net.vlsm('10.0.0.0/30', [{ name: 'A', hosts: 5 }]).error);
  assert.ok(Net.vlsm('10.0.0.0/24', [{ name: 'A', hosts: 0 }]).error);
});
t('VLSM base não alinhada vira rede', () => {
  const r = Net.vlsm('10.1.1.77/24', [{ name: 'A', hosts: 10 }]);
  assert.strictEqual(Net.intToIp(r.allocations[0].network), '10.1.1.0');
});
t('IPv6 compress/expand', () => {
  const g = Net.v6Parse('2001:0db8:0000:0000:0000:ff00:0042:8329');
  assert.strictEqual(Net.v6Compress(g), '2001:db8::ff00:42:8329');
  assert.strictEqual(Net.v6Expand(Net.v6Parse('::1')), '0000:0000:0000:0000:0000:0000:0000:0001');
  assert.strictEqual(Net.v6Compress(Net.v6Parse('2001:db8:0:0:1:0:0:1')), '2001:db8::1:0:0:1');
  assert.strictEqual(Net.v6Compress(Net.v6Parse('0:0:0:0:0:0:0:0')), '::');
  assert.strictEqual(Net.v6Compress(Net.v6Parse('2001:db8:0:1:1:1:1:1')), '2001:db8:0:1:1:1:1:1');
  assert.strictEqual(Net.v6Compress(Net.v6Parse('fe80:0:0:0:0:0:0:1')), 'fe80::1');
  assert.strictEqual(Net.v6Compress(Net.v6Parse('1:2:3:4:5:6:7::')), '1:2:3:4:5:6:7:0');
  assert.strictEqual(Net.v6Compress(Net.v6Parse('FE80::')), 'fe80::');
});
t('IPv6 inválidos', () => {
  ['', ':::', '1::2::3', '12345::1', 'g::1', '1:2:3:4:5:6:7', '1:2:3:4:5:6:7:8:9', '1:2:3:4:5:6:7:8::'].forEach(x => assert.strictEqual(Net.v6Parse(x), null, x));
});
t('IPv6 rede /64 e /48', () => {
  const g = Net.v6Parse('2001:db8:abcd:1234:5678:9abc:def0:1234');
  assert.strictEqual(Net.v6Compress(Net.v6Network(g, 64)), '2001:db8:abcd:1234::');
  assert.strictEqual(Net.v6Compress(Net.v6Network(g, 48)), '2001:db8:abcd::');
  assert.strictEqual(Net.v6Compress(Net.v6Network(g, 0)), '::');
  assert.strictEqual(Net.v6Compress(Net.v6Network(g, 128)), '2001:db8:abcd:1234:5678:9abc:def0:1234');
});
t('EUI-64', () => {
  const e = Net.eui64('00:1A:2B:3C:4D:5E');
  assert.strictEqual(e.linkLocal, 'fe80::21a:2bff:fe3c:4d5e');
  // 02:00:12:34:56:78 -> bit U/L vira 0 -> 0000:12ff:fe34:5678
  assert.strictEqual(Net.eui64('0200.1234.5678').linkLocal, 'fe80::12ff:fe34:5678');
  assert.strictEqual(Net.eui64('zz'), null);
  // exemplo conhecido (RFC 4291 apêndice A): 34-56-78-9A-BC-DE -> 3656:78ff:fe9a:bcde
  assert.strictEqual(Net.eui64('34-56-78-9A-BC-DE').linkLocal, 'fe80::3656:78ff:fe9a:bcde');
});
t('classificação', () => {
  assert.ok(Net.kind(Net.ipToInt('172.16.0.1')).startsWith('Privado'));
  assert.ok(Net.kind(Net.ipToInt('172.32.0.1')).startsWith('Público'));
  assert.ok(Net.kind(Net.ipToInt('169.254.1.1')).startsWith('Link-local'));
  assert.ok(Net.kind(Net.ipToInt('224.0.0.5')).startsWith('Multicast'));
});

/* ---- treino: autoconsistência em milhares de sorteios ---- */
function lcg(seed) { let s = seed >>> 0; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); }
t('Trainer: respostas aceitas e explicações presentes', () => {
  const kinds = {};
  for (const level of [1, 2, 3]) {
    const rng = lcg(1234 + level);
    for (let i = 0; i < 3000; i++) {
      const q = Trainer.make(level, rng);
      assert.ok(q.prompt && q.answer && q.explain, 'campos');
      assert.ok(!/NaN|undefined|Infinity/.test(q.prompt + q.answer + q.explain), q.prompt + '|' + q.answer + '|' + q.explain);
      assert.ok(Trainer.check(q, q.answer), 'resposta correta deve passar: ' + q.prompt + ' -> ' + q.answer);
      if (q.kind === 'yesno') { assert.ok(Trainer.check(q, q.answer === 'sim' ? 'Sim' : 'nao')); assert.ok(!Trainer.check(q, q.answer === 'sim' ? 'não' : 'sim')); }
      else assert.ok(!Trainer.check(q, 'xyz'));
      kinds[level + ':' + q.prompt.slice(0, 18)] = 1;
    }
  }
  assert.ok(Object.keys(kinds).length > 15);
});
t('Trainer: casos conhecidos', () => {
  // rede /22 sumarizando 4 redes
  const rng = lcg(7);
  let seen = 0;
  for (let i = 0; i < 4000 && seen < 50; i++) {
    const q = Trainer.make(3, rng);
    if (q.prompt.startsWith('Qual a sumarização')) {
      const m = q.prompt.match(/exatamente: (.*)\?$/)[1].split(', ');
      const first = Net.parseCidr(m[0]);
      const sum = Net.parseCidr(q.answer);
      const d = Net.describe(sum.ip, sum.prefix);
      assert.strictEqual(d.network, sum.ip, 'sumário alinhado: ' + q.answer);
      assert.strictEqual(d.total, m.length * 256, 'tamanho = n blocos');
      assert.strictEqual(d.network, Net.describe(first.ip, 24).network);
      seen++;
    }
  }
  assert.ok(seen >= 20);
  // VLSM: blocos nunca se sobrepõem e respeitam alinhamento
  const rng2 = lcg(99);
  for (let i = 0; i < 2000; i++) {
    const q = Trainer.make(3, rng2);
    if (!q.prompt.startsWith('Rede base')) continue;
    const base = q.prompt.match(/Rede base (\S+)\./)[1];
    const hosts = q.prompt.match(/para ([\d, ]+) hosts/)[1].split(',').map(x => +x.trim());
    const r = Net.vlsm(base, hosts.map(h => ({ name: String(h), hosts: h })));
    assert.ok(!r.error);
    for (let a = 0; a < r.allocations.length; a++) {
      assert.strictEqual(r.allocations[a].network % r.allocations[a].size, 0);
      if (a) assert.ok(r.allocations[a].network >= r.allocations[a - 1].broadcast + 1);
    }
  }
});
console.log('OK —', n, 'grupos de testes passaram');
