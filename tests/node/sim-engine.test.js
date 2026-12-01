// Motor de simulação (sim-core) e terminal (sim-cli): unidades, comandos, coerência entre estado e saídas.
const assert = require('assert');
const S = require(__dirname + '/../../js/sim-core.js');
const C = require(__dirname + '/../../js/sim-cli.js');
let n = 0, f = 0; const t = (name, fn) => { try { fn(); n++; console.log('PASS', name); } catch (e) { f++; console.log('FAIL', name, e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e); } };

function lab2(extraR2) {
  const lab = S.createLab({ id: 't', devices: [
    { id: 'R1', kind: 'router', hostname: 'R1', ifaces: ['GigabitEthernet0/0', 'GigabitEthernet0/1', 'Loopback0'] },
    { id: 'R2', kind: 'router', hostname: 'R2', ifaces: ['GigabitEthernet0/0', 'Loopback0'] },
    { id: 'H1', kind: 'host', hostname: 'h1', ifaces: ['Ethernet0'] }], links: [['R1:Gi0/0', 'R2:Gi0/0'], ['R1:Gi0/1', 'H1:Ethernet0']] });
  const e1 = C.applyConfig(lab, 'R1', 'interface Loopback0\n ip address 1.1.1.1 255.255.255.255\ninterface GigabitEthernet0/0\n ip address 10.0.12.1 255.255.255.252\n no shutdown\ninterface GigabitEthernet0/1\n ip address 10.1.1.1 255.255.255.0\n no shutdown\nrouter ospf 1\n network 0.0.0.0 255.255.255.255 area 0');
  const e2 = C.applyConfig(lab, 'R2', 'interface Loopback0\n ip address 2.2.2.2 255.255.255.255\ninterface GigabitEthernet0/0\n ip address 10.0.12.2 255.255.255.252\n no shutdown\n' + (extraR2 || '') + '\nrouter ospf 1\n network 0.0.0.0 255.255.255.255 area 0');
  const h = lab.devices.H1.cfg; h.ifaces.Ethernet0.ip = { a: '10.1.1.10', m: '255.255.255.0' }; h.defaultGw = '10.1.1.1';
  assert.deepStrictEqual(e1.concat(e2), []);
  S.settle(lab); return lab;
}
const term = (lab, id) => { const c = C.create(lab, id); const run = l => c.exec(l); return { c, run }; };

t('IPv4: conversões e máscaras', () => {
  assert.strictEqual(S.n2ip(S.ip2n('192.0.2.130')), '192.0.2.130');
  assert.strictEqual(S.ip2n('256.1.1.1'), null); assert.strictEqual(S.ip2n('1.2.3'), null);
  assert.strictEqual(S.lenOfMask('255.255.255.252'), 30); assert.strictEqual(S.lenOfMask('255.0.255.0'), null);
  assert.strictEqual(S.maskOfLen(25), '255.255.255.128');
  assert.ok(S.inNet('10.1.1.77', S.ip2n('10.1.1.0'), 24)); assert.ok(!S.inNet('10.1.2.1', S.ip2n('10.1.1.0'), 24));
});
t('nomes de interface: abreviações', () => {
  assert.strictEqual(S.canonIf('gi0/0'), 'GigabitEthernet0/0'); assert.strictEqual(S.canonIf('g0/1'), 'GigabitEthernet0/1');
  assert.strictEqual(S.canonIf('fa0/2'), 'FastEthernet0/2'); assert.strictEqual(S.canonIf('lo0'), 'Loopback0'); assert.strictEqual(S.canonIf('vlan20'), 'Vlan20');
  assert.strictEqual(S.shortIf('GigabitEthernet0/2'), 'Gi0/2'); assert.strictEqual(S.canonIf('xyz0/0'), null);
});
t('listas de VLAN', () => { assert.deepStrictEqual(S.vlanList('10,20,30-32'), [10, 20, 30, 31, 32]); assert.strictEqual(S.vlanRanges([10, 30, 31, 32, 20]), '10,20,30-32'); });

t('OSPF converge para FULL e instala rotas O', () => {
  const lab = lab2(); const nb = lab.D.ospf.nbrs.filter(x => x.dev === 'R1');
  assert.strictEqual(nb.length, 1); assert.ok(/FULL/.test(nb[0].state));
  const r = S.ribLookup(lab, 'R1', '2.2.2.2'); assert.strictEqual(r.proto, 'O'); assert.strictEqual(r.nh, '10.0.12.2');
});
t('OSPF: MTU diferente prende em EXSTART (lado menor) / EXCHANGE (lado maior) e não instala rotas', () => {
  const lab = lab2(' ip mtu 1400'); /* aplicado na Gi0/0 de R2 */
  const st = d => lab.D.ospf.nbrs.filter(x => x.dev === d)[0].state;
  assert.ok(/^EXSTART/.test(st('R2')), st('R2')); assert.ok(/^EXCHANGE/.test(st('R1')), st('R1'));
  assert.strictEqual(S.ribLookup(lab, 'R1', '2.2.2.2'), null);
});
t('OSPF: mtu-ignore no lado menor permite FULL (contorno)', () => {
  const lab = lab2(' ip mtu 1400\n ip ospf mtu-ignore'); assert.ok(lab.D.ospf.nbrs.every(x => /FULL/.test(x.state)));
});
t('OSPF: mudar o MTU com a adjacência já FULL não derruba (só no próximo reinício)', () => {
  const lab = lab2(); const { run } = term(lab, 'R2'); run('enable'); run('conf t'); run('int g0/0'); run('ip mtu 1400'); run('end');
  S.advance(lab, 30); assert.ok(lab.D.ospf.nbrs.every(x => /FULL/.test(x.state)), 'continua FULL');
  run('clear ip ospf process'); S.advance(lab, 30);
  assert.ok(/^EXSTART/.test(lab.D.ospf.nbrs.filter(x => x.dev === 'R2')[0].state), 'após reinício prende');
});
t('OSPF: timers diferentes impedem a vizinhança', () => {
  const lab = lab2(' ip ospf hello-interval 5'); assert.strictEqual(lab.D.ospf.nbrs.length, 0); assert.strictEqual(S.ribLookup(lab, 'R1', '2.2.2.2'), null);
});
t('OSPF: área diferente impede a vizinhança', () => {
  const lab = lab2(); const { run } = term(lab, 'R2'); run('en'); run('conf t'); run('router ospf 1'); run('no network 0.0.0.0 255.255.255.255 area 0'); run('network 0.0.0.0 255.255.255.255 area 1'); run('end'); S.advance(lab, 20);
  assert.strictEqual(lab.D.ospf.nbrs.length, 0);
});
t('convergência leva tempo: estados intermediários aparecem', () => {
  const lab = lab2(); const { run } = term(lab, 'R1'); run('en'); run('conf t'); run('int g0/0'); run('shutdown'); run('no shutdown'); run('end');
  const st = lab.D.ospf.nbrs.filter(x => x.dev === 'R1')[0].state; assert.ok(!/FULL/.test(st), 'logo após no shutdown ainda não está FULL: ' + st);
  S.advance(lab, 20); assert.ok(/FULL/.test(lab.D.ospf.nbrs.filter(x => x.dev === 'R1')[0].state));
});
t('logs de transição: shutdown gera LINK/LINEPROTO/OSPF', () => {
  const lab = lab2(); const { run } = term(lab, 'R1'); run('en'); run('conf t'); run('int g0/0'); const r = run('shutdown');
  const txt = r.async.join('\n'); assert.ok(/%LINK-5-CHANGED: Interface GigabitEthernet0\/0, changed state to administratively down/.test(txt), txt);
  assert.ok(/%OSPF-5-ADJCHG: Process 1, Nbr 2\.2\.2\.2 on GigabitEthernet0\/0 from FULL to DOWN/.test(txt), txt);
});

t('CLI: abreviações não ambíguas, ambíguas e inválidas', () => {
  const lab = lab2(); const { c, run } = term(lab, 'R1');
  assert.strictEqual(run('en').error, false); assert.strictEqual(c.prompt(), 'R1#');
  assert.ok(/Neighbor ID/.test(run('sh ip ospf nei').out));
  const amb = run('co'); assert.ok(amb.error && /% Ambiguous command:  "co"/.test(amb.out), amb.out);
  assert.ok(run('s').error, 's continua ambíguo (show, ssh, send, setup)');
  const bad = run('show ip xyz'); assert.ok(bad.error && /Invalid input detected at '\^' marker/.test(bad.out));
  const caret = bad.out.split('\n')[0]; assert.strictEqual(caret.indexOf('^'), 'R1#'.length + 'show ip '.length, 'caret sob o token inválido');
  const inc = run('show ip'); assert.ok(inc.error && /% Incomplete command/.test(inc.out));
});
t('CLI: modo usuário não executa comandos privilegiados', () => {
  const lab = lab2(); const { run } = term(lab, 'R1'); const r = run('configure terminal'); assert.ok(r.error);
  assert.ok(run('show ip interface brief').out.indexOf('GigabitEthernet0/0') >= 0);
});
t('CLI: ajuda contextual com ?', () => {
  const lab = lab2(); const { c, run } = term(lab, 'R1'); run('en');
  const h = c.exec('show ip ospf ?'); assert.ok(h.help && /neighbor/.test(h.out) && /interface/.test(h.out), h.out);
  const h2 = c.exec('sh ip ospf neighbor ?'); assert.ok(/<cr>/.test(h2.out));
  const h3 = c.exec('co?'); assert.ok(/configure/.test(h3.out) && /copy/.test(h3.out), h3.out);
  assert.strictEqual(c.complete('conf'), 'configure ');
});
t('CLI: modos de configuração, prompt, do, end, histórico', () => {
  const lab = lab2(); const { c, run } = term(lab, 'R1'); run('en'); run('conf t'); assert.strictEqual(c.prompt(), 'R1(config)#');
  run('interface gi0/0'); assert.strictEqual(c.prompt(), 'R1(config-if)#');
  assert.ok(/Neighbor ID/.test(run('do show ip ospf neighbor').out));
  run('router ospf 1'); assert.strictEqual(c.prompt(), 'R1(config-router)#');
  run('end'); assert.strictEqual(c.prompt(), 'R1#'); assert.ok(c.history.indexOf('conf t') >= 0);
});
t('CLI: filtros | include / exclude / begin / count (inclusive abreviados)', () => {
  const lab = lab2(); const { run } = term(lab, 'R1'); run('en');
  assert.strictEqual(run('show ip interface brief | i Loopback').out.split('\n').length, 1);
  assert.ok(/Number of lines which match regexp = 3/.test(run('show ip interface brief | count up').out));
  assert.ok(/^Gateway/.test(run('show ip route | begin Gateway').out));
  assert.ok(!/Loopback/.test(run('show ip interface brief | exclude Loopback').out));
});
t('CLI: running-config reflete mudanças (no ip address, description)', () => {
  const lab = lab2(); const { run } = term(lab, 'R1'); run('en'); run('conf t'); run('int g0/1'); run('description LAN teste'); run('end');
  const out = run('show running-config interface GigabitEthernet0/1').out; assert.ok(/description LAN teste/.test(out), out);
  run('conf t'); run('int g0/1'); run('no ip address'); run('end'); assert.ok(/no ip address/.test(run('show run int g0/1').out));
});
t('CLI: rejeita endereço sobreposto e máscara inválida', () => {
  const lab = lab2(); const { run } = term(lab, 'R1'); run('en'); run('conf t'); run('int g0/1');
  assert.ok(/overlaps/.test(run('ip address 10.0.12.9 255.255.255.0').out));
  assert.ok(!/overlaps/.test(run('ip address 10.0.12.5 255.255.255.252').out), '/30 vizinho não sobrepõe');
  assert.ok(run('ip address 10.9.9.9 255.0.255.0').error);
});
t('ping e traceroute seguem a tabela de rotas e conferem a volta', () => {
  const lab = lab2(); const { run } = term(lab, 'R2'); run('en');
  const p = run('ping 10.1.1.10'); assert.ok(/!!!!!/.test(p.out) && p.act.ok, p.out);
  const tr = run('traceroute 10.1.1.10'); assert.ok(/10\.0\.12\.1/.test(tr.out) && tr.act.ok, tr.out);
  const h = term(lab, 'H1'); const hp = h.run('ping 2.2.2.2'); assert.ok(/0% packet loss/.test(hp.out), hp.out);
  run('conf t'); run('int g0/0'); run('shutdown'); run('end');
  const p2 = run('ping 10.1.1.10'); assert.ok(!p2.act.ok && /Success rate is 0 percent/.test(p2.out));
});
t('host Linux: ip addr / ip route / comando desconhecido', () => {
  const lab = lab2(); const h = term(lab, 'H1');
  assert.ok(/inet 10\.1\.1\.10\/24/.test(h.run('ip addr').out)); assert.ok(/default via 10\.1\.1\.1/.test(h.run('ip route').out));
  assert.ok(h.run('nmap 10.0.0.1').error);
});
t('estado ↔ saídas: show ip route e show ip ospf neighbor concordam com o estado derivado', () => {
  const lab = lab2(); const { run } = term(lab, 'R1'); run('en');
  const rt = run('show ip route').out, nb = run('show ip ospf neighbor').out;
  lab.D.rib.R1.filter(r => r.proto === 'O').forEach(r => assert.ok(rt.indexOf(S.n2ip(r.n)) >= 0, 'rota ' + S.n2ip(r.n)));
  lab.D.ospf.nbrs.filter(x => x.dev === 'R1').forEach(x => assert.ok(nb.indexOf(x.rid) >= 0 && nb.indexOf(x.state.split('/')[0]) >= 0));
});
t('determinismo: duas montagens iguais produzem saídas idênticas', () => {
  const a = lab2(), b = lab2(); const ra = term(a, 'R1'), rb = term(b, 'R1');
  ['en', 'show ip route', 'show ip ospf neighbor', 'ping 2.2.2.2', 'show logging'].forEach(l => assert.strictEqual(ra.run(l).out, rb.run(l).out, l));
});
console.log(`${n}/${n + f}`); process.exit(f ? 1 : 0);
