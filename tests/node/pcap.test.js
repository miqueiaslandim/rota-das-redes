const assert = require('assert'), fs = require('fs');
const P = require(__dirname + '/../../js/pcap.js');
const load = f => P.analyze(new Uint8Array(fs.readFileSync(__dirname + '/../fixtures/pcap-basic/' + f)));
const ids = R => R.findings.map(f => f.id.split('-')[0]);
const has = (R, id) => ids(R).includes(id);
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok -', name); };

t('captura limpa: nenhum achado acima de info (sem falso positivo)', () => {
  const R = load('clean.pcap');
  assert.strictEqual(R.packets, 96);
  assert.deepStrictEqual(R.findings.filter(f => f.sev !== 'info'), []);
  assert.strictEqual(R.tcp.flows, 3); assert.strictEqual(R.tcp.retrans, 0);
  assert.strictEqual(R.dns.queries, 1); assert.strictEqual(R.dns.responses, 1);
  assert.ok(R.tcp.rttMedianMs > 0.5 && R.tcp.rttMedianMs < 2, 'RTT do handshake ~1 ms, veio ' + R.tcp.rttMedianMs);
});
t('todos os formatos de contêiner dão o mesmo resultado', () => {
  const base = load('clean.pcap');
  ['clean-be.pcap', 'clean-nano.pcap', 'clean.pcapng', 'clean-be.pcapng', 'clean-nano.pcapng', 'clean-spb.pcapng'].forEach(f => {
    const R = load(f);
    assert.ok(!R.error, f);
    assert.strictEqual(R.packets, base.packets, f);
    assert.strictEqual(R.bytes, base.bytes, f);
    assert.deepStrictEqual(R.categories, base.categories, f);
    if (f !== 'clean-spb.pcapng') assert.ok(Math.abs(R.duration - base.duration) < 1e-4, f + ' duração ' + R.duration);
  });
});
t('formato e tempo de pcap e pcapng', () => {
  assert.strictEqual(load('clean.pcap').format, 'pcap'); assert.strictEqual(load('clean.pcapng').format, 'pcapng');
  assert.ok(Math.abs(load('clean.pcap').start - 1700000000) < 1e-3);
  assert.ok(Math.abs(load('clean-nano.pcapng').start - 1700000000) < 1e-3);
});
t('retransmissões TCP', () => {
  const R = load('retrans.pcap');
  assert.ok(has(R, 'retrans')); assert.ok(R.tcp.retrans >= 15, 'retrans=' + R.tcp.retrans);
  assert.strictEqual(R.findings.find(f => f.id === 'retrans').sev, 'alta');
});
t('varredura de portas, de hosts e conexões recusadas', () => {
  const R = load('scan.pcap');
  const ps = R.findings.find(f => f.id === 'portscan-10.0.0.66'); assert.ok(ps);
  assert.ok(ps.evidence.some(e => e.includes('Portas distintas: 60')));
  assert.ok(has(R, 'sweep')); assert.ok(R.findings.find(f => f.id === 'sweep-10.0.0.77').evidence.some(e => e.includes('40')));
  assert.ok(has(R, 'refused'));
});
t('SYN flood', () => { const R = load('synflood.pcap'); assert.ok(has(R, 'synflood')); assert.strictEqual(R.findings.find(f => f.id.startsWith('synflood')).sev, 'alta'); });
t('ARP: IP duplicado, DAD e sem resposta', () => {
  const R = load('arp.pcap');
  const c = R.findings.find(f => f.id === 'ipconflict'); assert.ok(c); assert.ok(c.evidence[0].startsWith('10.0.0.1'));
  assert.ok(has(R, 'dad')); assert.ok(has(R, 'arpnoreply'));
});
t('loop de camada 2 e tempestade de broadcast', () => { const R = load('loop.pcap'); assert.ok(has(R, 'loop')); assert.ok(has(R, 'bstorm')); assert.strictEqual(R.peakBcast, 600); });
t('DNS: túnel, NXDOMAIN e sem resposta', () => { const R = load('dns.pcap'); ['dnstunnel', 'nxdomain', 'dnsnoreply'].forEach(i => assert.ok(has(R, i), i)); assert.strictEqual(R.dns.nxdomain, 25); });
t('DHCP: dois servidores, discover sem offer, NAK', () => { const R = load('dhcp.pcap'); ['rogue', 'dhcp'].forEach(() => 0); assert.ok(R.findings.some(f => f.id === 'rogue-dhcp')); assert.ok(R.findings.some(f => f.id === 'dhcp-noreply')); assert.ok(R.findings.some(f => f.id === 'dhcp-nak')); });
t('STP: mudanças de topologia e duas raízes', () => { const R = load('stp.pcap'); assert.ok(has(R, 'stptc')); assert.ok(has(R, 'stproots')); });
t('ICMP: PMTUD, TTL, redirect, sweep', () => { const R = load('icmp.pcap'); ['pmtud', 'unreach', 'ttlex', 'redirect', 'pingsweep'].forEach(i => assert.ok(has(R, i), i)); });
t('VLAN 802.1Q e Telnet em texto claro', () => { const R = load('vlan.pcap'); assert.deepStrictEqual(R.vlans, [20]); assert.ok(has(R, 'plain')); });
t('enlaces IP bruto e Linux cooked', () => { assert.strictEqual(load('rawip.pcap').categories[0].name, 'UDP'); assert.strictEqual(load('sll.pcap').categories[0].name, 'TCP'); assert.strictEqual(load('sll.pcap').tcp.syn, 5); });
t('IPv6 RA de duas origens', () => { assert.ok(has(load('ra.pcap'), 'rogue')); });
t('arquivos truncados são lidos até onde der e avisam', () => {
  ['truncated.pcap', 'truncated.pcapng'].forEach(f => { const R = load(f); assert.strictEqual(R.packets, 95, f); assert.ok(R.truncatedFile, f); assert.ok(has(R, 'filecut'), f); });
});
t('arquivos inválidos geram erro claro, sem exceção', () => {
  ['garbage.pcap', 'tiny.pcap'].forEach(f => { const R = load(f); assert.ok(R.error && R.error.length > 10, f); });
  assert.ok(P.analyze(new Uint8Array(0)).error);
  assert.ok(P.analyze(new Uint8Array(100).fill(0xa5)).error);
});
t('captura válida sem pacotes', () => { const R = load('empty-valid.pcap'); assert.strictEqual(R.packets, 0); assert.ok(has(R, 'empty')); });
t('robustez: bytes aleatórios após cabeçalho válido não derrubam o analisador', () => {
  const hdr = Buffer.from(fs.readFileSync(__dirname + '/../fixtures/pcap-basic/empty-valid.pcap'));
  let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let k = 0; k < 200; k++) {
    const body = Buffer.alloc(16 + 80); for (let i = 0; i < body.length; i++) body[i] = Math.floor(rnd() * 256);
    body.writeUInt32LE(80, 8); body.writeUInt32LE(80, 12);
    const R = P.analyze(new Uint8Array(Buffer.concat([hdr, body])));
    assert.ok(R.packets === 1 || R.error, 'k=' + k);
  }
  // mutações de uma captura real
  const src = fs.readFileSync(__dirname + '/../fixtures/pcap-basic/clean.pcap');
  for (let k = 0; k < 300; k++) {
    const b = Buffer.from(src); for (let j = 0; j < 20; j++) b[24 + Math.floor(rnd() * (b.length - 24))] = Math.floor(rnd() * 256);
    P.analyze(new Uint8Array(b));
  }
});
t('relatório em texto menciona autoria e aviso', () => { const s = P.toText(load('scan.pcap'), 'scan.pcap'); assert.ok(s.includes('Miqueias Landim') && s.includes('heurísticas') && s.includes('Filtro no Wireshark')); });
console.log('\n' + n + ' grupos de teste do PCAP passaram.');
