import assert from 'node:assert/strict';
import test from 'node:test';
import NocEngine from '../js/noc-engine.js';
import scenarios from '../js/noc-scenarios.js';

function open(id) {
  return NocEngine.create(scenarios.find(scenario => scenario.id === id));
}

function run(session, ...commands) {
  let latest;
  for (const command of commands) {
    latest = session.execute(command);
    assert.equal(latest.ok, true, `${command}: ${latest.output}`);
  }
  return latest;
}

test('catálogo tem topologias e comandos de referência válidos', () => {
  assert.equal(scenarios.length, 3);
  assert.equal(new Set(scenarios.map(scenario => scenario.id)).size, 3);
  for (const scenario of scenarios) {
    const session = NocEngine.create(scenario);
    const initial = session.snapshot();
    assert.equal(initial.phase, 'open');
    assert.equal(initial.assessment, null);
    assert.equal(initial.canReveal, false);
    assert.ok(scenario.devices.find(device => device.id === scenario.defaultDevice && device.terminal));
    assert.ok(scenario.hypotheses.some(item => item.id === scenario.correctHypothesis));
    for (const link of scenario.links) {
      assert.ok(scenario.devices.some(device => device.id === link.from));
      assert.ok(scenario.devices.some(device => device.id === link.to));
      assert.ok(['up', 'affected'].includes(initial.linkStates[`${link.from}:${link.to}`]));
    }
    for (const item of [...scenario.diagnostics, ...scenario.validation]) {
      assert.equal(session.selectDevice(item.device).ok, true);
      assert.equal(session.execute(item.command).ok, true);
    }
    for (const id of scenario.assessmentEvidence.ids) assert.ok(session.snapshot().evidence.some(item => item.id === id));
  }
});

test('OSPF mantém o enlace up/up, exige ambos os timers e instala a rota após FULL', () => {
  const session = open('ospf-timers');
  assert.match(run(session, 'show ip interface brief').output, /10\.12\.0\.1.*up\s+up/);
  assert.match(run(session, 'ping 10.12.0.2').output, /100 percent/);
  assert.match(run(session, 'ping 198.51.100.10').output, /0 percent/);
  assert.doesNotMatch(run(session, 'show ip ospf neighbor').output, /FULL/);
  assert.match(run(session, 'show ip ospf interface g0/0').output, /Hello 5, Dead 20/);
  session.selectDevice('R-SP');
  assert.match(run(session, 'show ip ospf interface g0/0').output, /Hello 10, Dead 40/);
  session.selectDevice('R-CPS');
  run(session, ' configure   TERMINAL ', 'interface GigabitEthernet0/0', 'ip ospf hello-interval 10');
  assert.equal(session.snapshot().phase, 'open');
  assert.match(run(session, 'do show ip ospf interface g0/0').output, /Hello 10, Dead 20/);
  assert.equal(session.execute('ip ospf dead-interval 0').ok, false);
  run(session, 'ip ospf dead-interval 40', 'end');
  assert.equal(session.snapshot().linkStates['R-CPS:R-SP'], 'up');
  assert.equal(session.snapshot().phase, 'corrected');
  assert.match(run(session, 'show ip ospf neighbor').output, /FULL\/DR/);
  assert.equal(session.snapshot().phase, 'corrected');
  assert.match(run(session, 'show ip route').output, /O 198\.51\.100\.10\/32.*via 10\.12\.0\.2/);
  assert.match(run(session, 'ping 198.51.100.10').output, /100 percent/);
  assert.equal(session.snapshot().phase, 'verified');
  assert.match(run(session, 'show logging').output, /LOADING to FULL/);
});

test('VLAN permite ping local durante a falha e cobra preservação do tráfego existente', () => {
  const session = open('vlan-trunk');
  assert.equal(session.selectDevice('PDV-A').ok, false);
  assert.match(run(session, 'ping 192.0.2.10').output, /100 percent/);
  assert.match(run(session, 'ping 192.0.2.3').output, /0 percent/);
  assert.match(run(session, 'show vlan brief').output, /20\s+PDV\s+active\s+Gi1\/0\/1/);
  assert.match(run(session, 'show interfaces trunk').output, /Gi1\/0\/24\s+10\n/);
  session.selectDevice('SW-B');
  assert.match(run(session, 'show interfaces trunk').output, /Gi1\/0\/24\s+10,20/);
  session.selectDevice('SW-A');
  run(session, 'conf t', 'interface gi1/0/24');
  assert.equal(session.execute('switchport trunk allowed vlan add 30').ok, false);
  run(session, 'switchport trunk allowed vlan 20', 'end');
  assert.match(run(session, 'ping 192.0.2.3').output, /100 percent/);
  assert.equal(session.snapshot().phase, 'open');
  assert.equal(session.snapshot().linkStates['SW-A:SW-B'], 'affected');
  run(session, 'conf t', 'interface gi1/0/24', 'switchport trunk allowed vlan add 10', 'end');
  assert.match(run(session, 'show interfaces trunk').output, /Gi1\/0\/24\s+10,20/);
  assert.match(run(session, 'ping 192.0.2.3').output, /100 percent/);
  assert.equal(session.snapshot().phase, 'verified');
});

test('BGP mantém as sessões e propaga NEXT_HOP alcançável somente para o núcleo', () => {
  const session = open('bgp-next-hop');
  const summary = run(session, 'show ip bgp summary').output;
  assert.match(run(session, 'show ip route 203.0.113.1').output, /\[20\/0\] via 192\.0\.2\.1/);
  session.selectDevice('CORE-1');
  assert.match(run(session, 'show ip bgp 203.0.113.0/24').output, /192\.0\.2\.1 \(inaccessible\)/);
  assert.match(run(session, 'show ip route 192.0.2.1').output, /Network not in table/);
  assert.match(run(session, 'show ip route 203.0.113.1').output, /Network not in table/);
  assert.match(run(session, 'ping 203.0.113.1').output, /0 percent/);
  run(session, 'conf t');
  assert.equal(session.execute('router bgp 65010').ok, false);
  session.selectDevice('EDGE-1');
  run(session, 'conf t', 'router bgp 65010', 'neighbor 10.0.12.2 next-hop-self', 'end');
  assert.equal(run(session, 'show ip bgp summary').output, summary);
  assert.match(run(session, 'show ip bgp 203.0.113.0/24').output, /192\.0\.2\.1 from 192\.0\.2\.1/);
  session.selectDevice('CORE-1');
  assert.match(run(session, 'show ip bgp 203.0.113.0/24').output, /10\.0\.12\.1 from 10\.0\.12\.1/);
  assert.match(run(session, 'show ip route 203.0.113.1').output, /\[200\/0\] via 10\.0\.12\.1/);
  assert.match(run(session, 'ping 203.0.113.1').output, /100 percent/);
  assert.equal(session.snapshot().phase, 'verified');
  session.selectDevice('ISP-1');
  assert.match(run(session, 'show ip route 10.0.12.2').output, /S 10\.0\.12\.0\/30.*192\.0\.2\.2/);
  assert.match(run(session, 'ping 10.0.12.1').output, /100 percent/);
  assert.match(run(session, 'ping 10.0.12.2').output, /0 percent/);
});

test('validações anteriores à correção, em outro dispositivo ou desfeitas não contam', () => {
  const session = open('vlan-trunk');
  run(session, 'show interfaces trunk', 'ping 192.0.2.3', 'conf t', 'interface gi1/0/24', 'switchport trunk allowed vlan add 20', 'end');
  assert.equal(session.snapshot().phase, 'corrected');
  session.selectDevice('SW-B');
  run(session, 'show interfaces trunk', 'ping 192.0.2.2');
  assert.equal(session.snapshot().phase, 'corrected');
  session.selectDevice('SW-A');
  run(session, 'show interfaces trunk', 'ping 192.0.2.3');
  assert.equal(session.snapshot().phase, 'verified');
  assert.equal(session.undo().ok, true);
  assert.equal(session.snapshot().phase, 'open');
  assert.equal(session.undo().ok, false);
  run(session, 'conf t', 'interface gi1/0/24', 'switchport trunk allowed vlan add 20', 'end');
  assert.equal(session.snapshot().phase, 'corrected');
});

test('comandos repetidos não duplicam evidência e sessões não compartilham alterações', () => {
  const first = open('vlan-trunk');
  const second = open('vlan-trunk');
  run(first, 'show interfaces trunk', 'show interfaces trunk');
  assert.equal(first.snapshot().evidence.length, 1);
  assert.equal(second.snapshot().evidence.length, 0);
  const snapshot = first.snapshot();
  snapshot.evidence[0].observation = 'alterada';
  snapshot.linkStates['SW-A:SW-B'] = 'up';
  assert.notEqual(first.snapshot().evidence[0].observation, 'alterada');
  assert.equal(first.snapshot().linkStates['SW-A:SW-B'], 'affected');
  run(first, 'conf t', 'interface gi1/0/24', 'switchport trunk allowed vlan add 20', 'switchport trunk allowed vlan add 20', 'end');
  assert.equal(first.snapshot().phase, 'corrected');
  assert.equal(second.snapshot().phase, 'open');
  assert.equal(first.undo().ok, true);
  assert.equal(first.snapshot().phase, 'open');
  assert.equal(first.snapshot().canUndo, false);
});

test('resolver exige investigação ou verificação e identifica tentativa assistida', () => {
  const session = open('ospf-timers');
  assert.equal(session.reveal().ok, false);
  assert.equal(session.selectHypothesis('inexistente').ok, false);
  run(session, 'show ip ospf neighbor', 'show ip ospf interface g0/0');
  assert.equal(session.reveal().ok, false);
  session.selectHypothesis('area');
  assert.equal(session.snapshot().canReveal, true);
  assert.equal(session.reveal().ok, true);
  assert.match(session.snapshot().assessment.resolution, /Hello 5 s e Dead 20 s/);
  assert.equal(session.snapshot().assessment.assisted, true);
  assert.equal(session.snapshot().assessment.criteria[0].passed, false);
  assert.equal(session.snapshot().assessment.criteria[1].passed, false);
  run(session, 'conf t', 'interface g0/0', 'ip ospf hello-interval 10', 'ip ospf dead-interval 40', 'end', 'show ip ospf neighbor', 'ping 198.51.100.10');
  assert.equal(session.snapshot().phase, 'verified');
  session.reveal();
  assert.equal(session.snapshot().assessment.assisted, true);
});

test('avalia evidências preexistentes, hipótese, reparo, validação e registro sem misturar sessões', () => {
  const session = open('bgp-next-hop');
  session.selectDevice('CORE-1');
  run(session, 'show ip bgp 203.0.113.0/24', 'show ip route 192.0.2.1');
  session.selectHypothesis('unreachable-next-hop');
  session.setNotes('CORE recebeu o prefixo com next-hop sem rota. Mudei a borda e confirmei instalação e resposta ICMP.');
  session.selectDevice('EDGE-1');
  run(session, 'conf t', 'router bgp 65010', 'neighbor 10.0.12.2 next-hop-self', 'end');
  run(session, 'show ip bgp summary');
  assert.equal(session.snapshot().evidence.length, 2);
  session.selectDevice('CORE-1');
  run(session, 'show ip route 203.0.113.1', 'ping 203.0.113.1');
  const result = session.snapshot().assessment;
  assert.equal(result.score, 5);
  assert.equal(result.max, 5);
  assert.equal(result.assisted, false);
  session.reset();
  assert.deepEqual(session.snapshot(), open('bgp-next-hop').snapshot());
});

test('terminal recusa entradas inválidas e mantém modos IOS de consulta e configuração', () => {
  const session = open('ospf-timers');
  assert.equal(session.execute(null).ok, false);
  assert.equal(session.execute('show ip route\nconfigure terminal').ok, false);
  assert.equal(session.execute('a'.repeat(251)).ok, false);
  assert.equal(session.execute('ip ospf hello-interval 10').ok, false);
  assert.equal(run(session, 'conf t').prompt, 'R-CPS(config)#');
  assert.equal(session.execute('host cn1').ok, false);
  assert.equal(session.execute('interface g0/9').ok, false);
  assert.equal(run(session, 'interface g0/0').prompt, 'R-CPS(config-if)#');
  assert.match(run(session, '?').output, /ip ospf hello-interval/);
  assert.equal(run(session, 'exit').prompt, 'R-CPS(config)#');
  assert.equal(run(session, 'exit').prompt, 'R-CPS#');
  assert.equal(session.snapshot().phase, 'open');
});
