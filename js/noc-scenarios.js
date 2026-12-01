/* Cenários sintéticos com endereços privados ou reservados para documentação. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.NocScenarios = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function observation(output, id, label, text) {
    return { output, evidence: { id, label, observation: text } };
  }

  function output(value) { return { output: value }; }

  function ping(target, reachable) {
    return `Type escape sequence to abort.\nSending 5, 100-byte ICMP Echos to ${target}, timeout is 2 seconds:\n` +
      (reachable ? '!!!!!\nSuccess rate is 100 percent (5/5), round-trip min/avg/max = 1/2/4 ms' : '.....\nSuccess rate is 0 percent (0/5)');
  }

  function interfaceSummary(rows) {
    const header = 'Interface              IP-Address      OK? Method Status                Protocol';
    return [header, ...rows.map(([name, ip]) => `${name.padEnd(23)}${ip.padEnd(16)}YES ${(ip === 'unassigned' ? 'unset' : 'manual').padEnd(7)}up                    up`)].join('\n');
  }

  function interfaceAliases(key, full) { return { [key]: key, [full.toLowerCase()]: key }; }

  const ospfDevices = {
    'R-CPS': { ip: '10.12.0.1', id: '198.51.100.9', pri: 1 },
    'R-SP': { ip: '10.12.0.2', id: '198.51.100.10', pri: 100 }
  };
  const ospfInterface = 'GigabitEthernet0/0';
  const ospfAliases = { ...interfaceAliases('g0/0', ospfInterface), 'gi0/0': 'g0/0' };

  function deriveOspf(config) {
    const corrected = config.hello === 10 && config.dead === 40;
    return {
      corrected,
      deviceStates: { 'R-CPS': corrected ? 'up' : 'affected', 'R-SP': 'up' },
      linkStates: { 'R-CPS:R-SP': corrected ? 'up' : 'affected' }
    };
  }

  function readOspf({ command, device, config, state: { corrected } }) {
    const local = ospfDevices[device];
    const peerId = device === 'R-SP' ? 'R-CPS' : 'R-SP';
    const peer = ospfDevices[peerId];
    const hello = device === 'R-CPS' ? config.hello : 10;
    const dead = device === 'R-CPS' ? config.dead : 40;
    if (command === 'show ip interface brief') return output(interfaceSummary([[ospfInterface, local.ip], ['Loopback0', local.id]]));
    if (command === 'show ip ospf neighbor') {
      const body = corrected ? `\n${peer.id.padEnd(15)}${String(peer.pri).padStart(5)}   FULL/${device === 'R-CPS' ? 'DR ' : 'BDR'}        00:00:37    ${peer.ip.padEnd(15)} ${ospfInterface}` : '';
      return observation('Neighbor ID     Pri   State           Dead Time   Address         Interface' + body,
        'ospf-neighbor-' + device, 'Vizinhança em ' + device,
        corrected ? 'A vizinhança aparece em FULL.' : 'A tabela de vizinhos do OSPF está vazia.');
    }
    if (command === 'show ip ospf interface' || /^show ip ospf interface (?:g0\/0|gi0\/0|gigabitethernet0\/0)$/.test(command)) {
      const text = `${ospfInterface} is up, line protocol is up\n` +
        `  Internet Address ${local.ip}/30, Area 0\n` +
        `  Process ID 10, Router ID ${local.id}, Network Type BROADCAST, Cost: 1\n` +
        `  Transmit Delay is 1 sec, State ${device === 'R-SP' || !corrected ? 'DR' : 'BDR'}, Priority ${local.pri}\n` +
        `  Timer intervals configured, Hello ${hello}, Dead ${dead}, Wait ${dead}, Retransmit 5\n` +
        `  Neighbor Count is ${corrected ? 1 : 0}, Adjacent neighbor count is ${corrected ? 1 : 0}`;
      return observation(text, 'ospf-timers-' + device, 'Parâmetros de ' + device,
        `Interface up/up na área 0, tipo BROADCAST, Hello ${hello} s e Dead ${dead} s.`);
    }
    if (/^show running-config interface (?:g0\/0|gi0\/0|gigabitethernet0\/0)$/.test(command)) {
      return output(`interface ${ospfInterface}\n ip address ${local.ip} 255.255.255.252\n ip ospf 10 area 0\n ip ospf hello-interval ${hello}\n ip ospf dead-interval ${dead}\nend`);
    }
    if (command === 'show ip route' || command === `show ip route ${peer.id}`) {
      if (command !== 'show ip route' && !corrected) return output('% Network not in table');
      const connected = command === 'show ip route' ? `C 10.12.0.0/30 is directly connected, ${ospfInterface}\nC ${local.id}/32 is directly connected, Loopback0` : '';
      const learned = corrected ? `O ${peer.id}/32 [110/2] via ${peer.ip}, 00:00:11, ${ospfInterface}` : '';
      return output([connected, learned].filter(Boolean).join('\n'));
    }
    if (command === 'show logging') {
      const old = `09:41:21: %OSPF-5-ADJCHG: Process 10, Nbr ${peer.id} on ${ospfInterface} from FULL to DOWN, Neighbor Down: Dead timer expired`;
      const latest = `\n09:43:08: %OSPF-5-ADJCHG: Process 10, Nbr ${peer.id} on ${ospfInterface} from LOADING to FULL, Loading Done`;
      return output(old + (corrected ? latest : ''));
    }
    if (command === `ping ${peer.id}`) return output(ping(peer.id, corrected));
    if (command === `ping ${peer.ip}`) return output(ping(peer.ip, true));
    return null;
  }

  function changeOspf({ command, device, mode, context, config }) {
    if (device !== 'R-CPS' || mode !== 'interface' || context !== 'g0/0') return null;
    const match = /^ip ospf (hello|dead)-interval (\d{1,5})$/.exec(command);
    if (!match) return null;
    const seconds = Number(match[2]);
    if (seconds < 1 || seconds > 65535) return { error: '% Intervalo esperado: 1 a 65535 segundos.' };
    return { config: { ...config, [match[1]]: seconds } };
  }

  const ospf = {
    id: 'ospf-timers', ticket: 'INC-101', title: 'ERP indisponível na filial', protocol: 'OSPF', severity: 'P1',
    site: 'Campinas · São Paulo', time: '09:41', alert: 'Perda da adjacência entre a filial e a sede.',
    context: 'Às 09h41, a filial de Campinas deixou de alcançar o ERP da sede depois de uma janela de manutenção. O monitoramento ainda alcança os endereços do enlace WAN.',
    impact: 'O faturamento da filial está bloqueado. O ERP continua disponível na sede.',
    objective: 'Restabeleça a vizinhança OSPF entre os roteadores e confirme acesso ao endereço de teste do ERP.',
    devices: [
      { id: 'R-CPS', label: 'R-CPS', role: 'Roteador da filial', address: '10.12.0.1/30', terminal: true },
      { id: 'R-SP', label: 'R-SP', role: 'Roteador da sede', address: '10.12.0.2/30', terminal: true }
    ],
    links: [{ from: 'R-CPS', to: 'R-SP', label: 'Gi0/0 ↔ Gi0/0 · área 0' }],
    defaultDevice: 'R-CPS', initialConfig: { hello: 5, dead: 20 },
    configModes: { 'R-CPS': { interface: ospfAliases } },
    hypotheses: [
      { id: 'link-layer', label: 'O enlace físico está indisponível.' },
      { id: 'hello-dead', label: 'Os intervalos Hello e Dead divergem no enlace.' },
      { id: 'area', label: 'Os roteadores configuraram áreas OSPF diferentes.' }
    ],
    correctHypothesis: 'hello-dead',
    assessmentEvidence: {
      ids: ['ospf-timers-R-CPS', 'ospf-timers-R-SP'],
      label: 'Intervalos OSPF consultados nas duas pontas antes da primeira alteração'
    },
    diagnostics: [
      { device: 'R-CPS', command: 'show ip ospf neighbor' },
      { device: 'R-CPS', command: 'show ip ospf interface g0/0' },
      { device: 'R-SP', command: 'show ip ospf interface g0/0' },
      { device: 'R-CPS', command: 'ping 10.12.0.2' }
    ],
    validation: [
      { key: 'adjacency', device: 'R-CPS', command: 'show ip ospf neighbor' },
      { key: 'service', device: 'R-CPS', command: 'ping 198.51.100.10' }
    ],
    help: {
      exec: ['show ip interface brief', 'show ip ospf neighbor', 'show ip ospf interface [g0/0]', 'show running-config interface g0/0', 'show ip route', 'show logging', 'ping <endereço do par ou do serviço>'],
      config: ['interface g0/0 (R-CPS)'],
      interface: ['ip ospf hello-interval <segundos>', 'ip ospf dead-interval <segundos>'],
      router: []
    },
    derive: deriveOspf, read: readOspf, change: changeOspf,
    reference: { label: 'RFC 2328 · OSPFv2, seção 10.5', url: 'https://www.rfc-editor.org/rfc/rfc2328#section-10.5' },
    resolution: 'As duas interfaces estão up/up na área 0, mas R-CPS anuncia Hello 5 s e Dead 20 s, enquanto R-SP exige 10 s e 40 s. OSPF descarta Hellos com intervalos divergentes. Em R-CPS, na interface Gi0/0, use ip ospf hello-interval 10 e ip ospf dead-interval 40. Confirme FULL em show ip ospf neighbor e resposta do endereço de teste 198.51.100.10. O ping no IP do enlace já funcionava porque a rota é diretamente conectada.'
  };

  const vlanSwitches = {
    'SW-A': { svi: '192.0.2.2', local: '192.0.2.10', remote: ['192.0.2.3', '192.0.2.20'] },
    'SW-B': { svi: '192.0.2.3', local: '192.0.2.20', remote: ['192.0.2.2', '192.0.2.10'] }
  };
  const trunkInterface = 'GigabitEthernet1/0/24';
  const trunkAliases = interfaceAliases('gi1/0/24', trunkInterface);

  function deriveVlan(config) {
    const carries20 = config.allowed.includes(20);
    const corrected = carries20 && config.allowed.includes(10);
    return {
      corrected, carries20,
      deviceStates: { 'PDV-A': carries20 ? 'up' : 'affected', 'SW-A': 'up', 'SW-B': 'up', 'PDV-B': carries20 ? 'up' : 'affected' },
      linkStates: { 'PDV-A:SW-A': 'up', 'SW-A:SW-B': corrected ? 'up' : 'affected', 'SW-B:PDV-B': 'up' }
    };
  }

  function readVlan({ command, device, config, state: { carries20 } }) {
    const station = vlanSwitches[device];
    const allowed = device === 'SW-A' ? config.allowed.join(',') || 'none' : '10,20';
    if (command === 'show ip interface brief') return output(interfaceSummary([
      ['GigabitEthernet1/0/1', 'unassigned'], [trunkInterface, 'unassigned'], ['Vlan20', station.svi]
    ]));
    if (command === 'show vlan brief') return output(`VLAN Name                             Status    Ports
---- -------------------------------- --------- -------------------------------
1    default                          active
10   ADMINISTRATIVO                   active
20   PDV                              active    Gi1/0/1`);
    if (command === 'show interfaces trunk') {
      const text = `Port        Mode             Encapsulation  Status        Native vlan
Gi1/0/24    on               802.1q         trunking      1

Port        Vlans allowed on trunk
Gi1/0/24    ${allowed}

Port        Vlans allowed and active in management domain
Gi1/0/24    ${allowed}

Port        Vlans in spanning tree forwarding state and not pruned
Gi1/0/24    ${allowed}`;
      return observation(text, 'vlan-trunk-' + device, 'Trunk de ' + device,
        `Gi1/0/24 opera como trunk 802.1Q, VLAN nativa 1, VLANs permitidas ${allowed}.`);
    }
    if (/^show interfaces (?:gi1\/0\/24|gigabitethernet1\/0\/24) switchport$/.test(command)) {
      return output(`Name: Gi1/0/24\nSwitchport: Enabled\nAdministrative Mode: trunk\nOperational Mode: trunk\nTrunking Native Mode VLAN: 1 (default)\nTrunking VLANs Enabled: ${allowed}`);
    }
    if (/^show running-config interface (?:gi1\/0\/24|gigabitethernet1\/0\/24)$/.test(command)) {
      return output(`interface ${trunkInterface}\n switchport trunk allowed vlan ${allowed}\n switchport mode trunk\nend`);
    }
    if (command === 'show logging') return output('10:12:01: %LINEPROTO-5-UPDOWN: Line protocol on Interface GigabitEthernet1/0/24, changed state to up');
    const target = /^ping (\S+)$/.exec(command)?.[1];
    if (target === station.local || target === station.svi) return output(ping(target, true));
    if (station.remote.includes(target)) return output(ping(target, carries20));
    return null;
  }

  function changeVlan({ command, device, mode, context, config }) {
    if (device !== 'SW-A' || mode !== 'interface' || context !== 'gi1/0/24') return null;
    const match = /^switchport trunk allowed vlan (?:(add|remove) )?([\d,]+)$/.exec(command);
    if (!match) return null;
    const vlans = match[2].split(',').map(Number);
    if (!vlans.every(vlan => vlan === 10 || vlan === 20)) return { error: '% VLANs disponíveis no cenário: 10 e 20.' };
    let allowed = vlans;
    if (match[1] === 'add') allowed = config.allowed.concat(vlans);
    if (match[1] === 'remove') allowed = config.allowed.filter(vlan => !vlans.includes(vlan));
    allowed = Array.from(new Set(allowed)).sort((a, b) => a - b);
    if (allowed.join(',') === config.allowed.join(',')) return { config };
    return { config: { ...config, allowed } };
  }

  const vlan = {
    id: 'vlan-trunk', ticket: 'INC-102', title: 'PDVs sem comunicação entre switches', protocol: 'VLAN', severity: 'P2',
    site: 'Loja Recife', time: '10:18', alert: 'Pontos de venda perderam comunicação entre os setores.',
    context: 'Os PDVs da loja continuam ativos nas portas locais, mas dois setores do mesmo domínio de camada 2 deixaram de se comunicar após uma mudança no enlace entre switches.',
    impact: 'O fluxo de venda funciona dentro de cada setor. A sincronização entre os setores está interrompida.',
    objective: 'Recupere a conectividade da VLAN 20 entre os switches preservando o transporte da VLAN 10.',
    devices: [
      { id: 'PDV-A', label: 'PDV-A', role: 'Ponto de venda · setor A', address: '192.0.2.10/24', terminal: false },
      { id: 'SW-A', label: 'SW-A', role: 'Switch de acesso · setor A', address: 'Vlan20 · 192.0.2.2/24', terminal: true },
      { id: 'SW-B', label: 'SW-B', role: 'Switch de acesso · setor B', address: 'Vlan20 · 192.0.2.3/24', terminal: true },
      { id: 'PDV-B', label: 'PDV-B', role: 'Ponto de venda · setor B', address: '192.0.2.20/24', terminal: false }
    ],
    links: [
      { from: 'PDV-A', to: 'SW-A', label: 'Gi1/0/1 · acesso VLAN 20' },
      { from: 'SW-A', to: 'SW-B', label: 'Gi1/0/24 ↔ Gi1/0/24 · 802.1Q' },
      { from: 'SW-B', to: 'PDV-B', label: 'Gi1/0/1 · acesso VLAN 20' }
    ],
    defaultDevice: 'SW-A', initialConfig: { allowed: [10] },
    configModes: { 'SW-A': { interface: trunkAliases } },
    hypotheses: [
      { id: 'allowed-vlan', label: 'A VLAN dos PDVs não está permitida em uma ponta do trunk.' },
      { id: 'native-vlan', label: 'Os switches têm VLANs nativas diferentes.' },
      { id: 'access-mode', label: 'As duas portas do enlace estão em modo de acesso.' }
    ],
    correctHypothesis: 'allowed-vlan',
    assessmentEvidence: {
      ids: ['vlan-trunk-SW-A', 'vlan-trunk-SW-B'],
      label: 'Listas de VLANs permitidas consultadas nas duas pontas antes da primeira alteração'
    },
    diagnostics: [
      { device: 'SW-A', command: 'show vlan brief' },
      { device: 'SW-A', command: 'show interfaces trunk' },
      { device: 'SW-B', command: 'show interfaces trunk' },
      { device: 'SW-A', command: 'ping 192.0.2.10' }
    ],
    validation: [
      { key: 'trunk', device: 'SW-A', command: 'show interfaces trunk' },
      { key: 'peer-svi', device: 'SW-A', command: 'ping 192.0.2.3' }
    ],
    help: {
      exec: ['show ip interface brief', 'show vlan brief', 'show interfaces trunk', 'show interfaces gi1/0/24 switchport', 'show running-config interface gi1/0/24', 'show logging', 'ping <IP de um PDV ou SVI>'],
      config: ['interface gi1/0/24 (SW-A)'],
      interface: ['switchport trunk allowed vlan [add|remove] <lista>'],
      router: []
    },
    derive: deriveVlan, read: readVlan, change: changeVlan,
    reference: { label: 'Cisco IOS XE · Configuring VLAN Trunks', url: 'https://www.cisco.com/c/en/us/td/docs/switches/lan/catalyst9300/software/release/17-14/configuration_guide/vlan/b_1714_vlan_9300_cg/configuring_vlan_trunks.html' },
    resolution: 'As duas portas do enlace operam como trunk 802.1Q com VLAN nativa 1. A VLAN 20 existe e funciona nas portas de acesso, mas, em SW-A, a lista do trunk só permite a VLAN 10. Em SW-A, na interface Gi1/0/24, use switchport trunk allowed vlan add 20 para preservar a VLAN 10. Verifique 10,20 na lista permitida e em forwarding e confirme ping 192.0.2.3 a partir de SW-A. O teste entre os SVIs percorre o trunk na VLAN 20.'
  };

  const bgpDevices = {
    'CORE-1': { as: 65010, id: '10.0.12.2', interfaces: [['GigabitEthernet0/0', '10.0.12.2']], peers: [['10.0.12.1', 65010, 1]] },
    'EDGE-1': { as: 65010, id: '10.0.12.1', interfaces: [['GigabitEthernet0/0', '10.0.12.1'], ['GigabitEthernet0/1', '192.0.2.2']], peers: [['10.0.12.2', 65010, 0], ['192.0.2.1', 65110, 1]] },
    'ISP-1': { as: 65110, id: '203.0.113.1', interfaces: [['GigabitEthernet0/0', '192.0.2.1'], ['Loopback0', '203.0.113.1']], peers: [['192.0.2.2', 65010, 0]] }
  };
  const service = '203.0.113.1';
  const prefix = '203.0.113.0/24';
  const externalPeer = '192.0.2.1';
  const edgePeer = '10.0.12.1';
  const corePeer = '10.0.12.2';

  function deriveBgp(config) {
    return {
      corrected: config.nextHopSelf,
      deviceStates: { 'CORE-1': config.nextHopSelf ? 'up' : 'affected', 'EDGE-1': 'up', 'ISP-1': 'up' },
      linkStates: { 'CORE-1:EDGE-1': config.nextHopSelf ? 'up' : 'affected', 'EDGE-1:ISP-1': 'up' }
    };
  }

  function bgpRoute(device, nextHop) {
    if (device === 'ISP-1') return `C ${prefix} is directly connected, Loopback0`;
    const distance = device === 'CORE-1' ? 200 : 20;
    return `B ${prefix} [${distance}/0] via ${nextHop}, 00:01:12`;
  }

  function readBgp({ command, device, state: { corrected } }) {
    const local = bgpDevices[device];
    const atCore = device === 'CORE-1';
    const atEdge = device === 'EDGE-1';
    const atIsp = device === 'ISP-1';
    const valid = !atCore || corrected;
    const nextHop = atIsp ? '0.0.0.0' : atCore && corrected ? edgePeer : externalPeer;

    if (command === 'show ip interface brief') return output(interfaceSummary(local.interfaces));
    if (command === 'show ip bgp summary') {
      const peers = local.peers.map(([ip, as, count]) => `${ip.padEnd(16)}4 ${String(as).padStart(5)}      83      81        2    0    0 01:11:52        ${count}`);
      const text = [`BGP router identifier ${local.id}, local AS number ${local.as}`, 'BGP table version is 2, main routing table version 2', '',
        'Neighbor        V    AS MsgRcvd MsgSent   TblVer  InQ OutQ Up/Down  State/PfxRcd', ...peers].join('\n');
      return observation(text, 'bgp-session-' + device, 'Sessões BGP em ' + device,
        `As sessões estão estabelecidas. State/PfxRcd registra ${local.peers.map(([ip, , count]) => `${count} prefixo(s) de ${ip}`).join(' e ')}.`);
    }
    if (command === 'show ip bgp') {
      const status = atCore ? (valid ? '*>i' : '  i') : '*> ';
      return output(`BGP table version is 2, local router ID is ${local.id}\nStatus codes: * valid, > best, i internal\n\n     Network          Next Hop            Metric LocPrf Weight Path\n${status}  ${'203.0.113.0'.padEnd(17)}${nextHop.padEnd(20)}0    ${atCore ? '100' : '   '} ${atIsp ? ' 32768 i' : '     0 65110 i'}`);
    }
    if (command === `show ip bgp ${prefix}` || command === 'show ip bgp 203.0.113.0') {
      const from = atIsp ? '0.0.0.0' : atCore ? edgePeer : externalPeer;
      const id = atIsp ? local.id : atCore ? edgePeer : service;
      const text = `BGP routing table entry for ${prefix}, version 2\n` +
        `Paths: (1 available, ${valid ? 'best #1, table default' : 'no best path'})\n` +
        `  ${atIsp ? 'Local' : '65110'}\n` +
        `    ${nextHop}${valid ? '' : ' (inaccessible)'} from ${from} (${id})\n` +
        `      Origin IGP, metric 0, localpref 100, valid, ${atCore ? 'internal' : atIsp ? 'sourced, local' : 'external'}${valid ? ', best' : ''}`;
      return observation(text, 'bgp-path-' + device, 'Caminho BGP em ' + device,
        valid ? `${prefix} tem um caminho selecionado com NEXT_HOP ${nextHop}.` : `${prefix} está na tabela BGP com NEXT_HOP ${nextHop} inacessível e sem melhor caminho.`);
    }
    if (command === `show ip route ${externalPeer}`) {
      const text = atCore ? '% Network not in table' : atIsp ? `L ${externalPeer}/32 is directly connected, GigabitEthernet0/0` : 'C 192.0.2.0/30 is directly connected, GigabitEthernet0/1';
      return observation(text, 'bgp-next-hop-rib-' + device, 'Alcance ao IP externo em ' + device,
        atCore ? `A tabela de roteamento não tem rota que cubra ${externalPeer}.` : `O endereço ${externalPeer} é alcançável por uma rota diretamente conectada.`);
    }
    if (command === `show ip route ${service}`) return output(valid ? bgpRoute(device, nextHop) : '% Network not in table');
    if (command === `show ip route ${edgePeer}` || command === `show ip route ${corePeer}`) {
      return output(atIsp ? 'S 10.0.12.0/30 [1/0] via 192.0.2.2' : 'C 10.0.12.0/30 is directly connected, GigabitEthernet0/0');
    }
    if (command === 'show ip route') {
      const connected = atCore ? 'C 10.0.12.0/30 is directly connected, GigabitEthernet0/0' : atEdge ?
        'C 10.0.12.0/30 is directly connected, GigabitEthernet0/0\nC 192.0.2.0/30 is directly connected, GigabitEthernet0/1' :
        'C 192.0.2.0/30 is directly connected, GigabitEthernet0/0\nS 10.0.12.0/30 [1/0] via 192.0.2.2';
      return output(valid ? `${connected}\n${bgpRoute(device, nextHop)}` : connected);
    }
    if (command === 'show running-config | section router bgp') {
      const neighbors = local.peers.map(([ip, as]) => ` neighbor ${ip} remote-as ${as}`);
      const policy = atEdge && corrected ? [` neighbor ${corePeer} next-hop-self`] : [];
      const network = atIsp ? [' network 203.0.113.0 mask 255.255.255.0'] : [];
      return output([`router bgp ${local.as}`, ...neighbors, ...policy, ...network].join('\n'));
    }
    if (command === 'show logging') return output(local.peers.map(([ip]) => `11:05:18: %BGP-5-ADJCHANGE: neighbor ${ip} Up`).join('\n'));
    if (command === `ping ${service}`) return output(ping(service, valid));
    if (command === `ping ${externalPeer}`) return output(ping(externalPeer, !atCore));
    if (command === `ping ${edgePeer}`) return output(ping(edgePeer, true));
    if (command === `ping ${corePeer}`) return output(ping(corePeer, !atIsp));
    return null;
  }

  function changeBgp({ command, device, mode, context, config }) {
    if (device !== 'EDGE-1' || mode !== 'router' || context !== 'bgp 65010') return null;
    if (command === `neighbor ${corePeer} next-hop-self`) return { config: { ...config, nextHopSelf: true } };
    if (command === `no neighbor ${corePeer} next-hop-self`) return { config: { ...config, nextHopSelf: false } };
    return null;
  }

  const bgp = {
    id: 'bgp-next-hop', ticket: 'INC-103', title: 'Prefixo do parceiro inalcançável', protocol: 'BGP', severity: 'P3',
    site: 'Datacenter São Paulo', time: '11:09', alert: 'A sonda do núcleo perdeu o endereço do serviço de homologação.',
    context: 'A sonda do núcleo perdeu acesso ao ambiente de homologação de um parceiro. O roteador de borda ainda alcança o destino e o monitoramento mantém as sessões BGP disponíveis.',
    impact: 'A validação da integração com o parceiro está bloqueada. Os serviços de produção não usam esse prefixo.',
    objective: 'Faça o núcleo alcançar o ambiente via BGP sem mudar os ASNs nem derrubar as sessões existentes.',
    devices: [
      { id: 'CORE-1', label: 'CORE-1', role: 'Núcleo · AS 65010', address: '10.0.12.2/30', terminal: true },
      { id: 'EDGE-1', label: 'EDGE-1', role: 'Borda · AS 65010', address: '10.0.12.1/30 · 192.0.2.2/30', terminal: true },
      { id: 'ISP-1', label: 'ISP-1', role: 'Provedor · AS 65110', address: '192.0.2.1/30 · 203.0.113.1/24', terminal: true }
    ],
    links: [{ from: 'CORE-1', to: 'EDGE-1', label: 'iBGP · 10.0.12.0/30' }, { from: 'EDGE-1', to: 'ISP-1', label: 'eBGP · 192.0.2.0/30' }],
    defaultDevice: 'EDGE-1', initialConfig: { nextHopSelf: false },
    configModes: { 'EDGE-1': { router: { 'bgp 65010': 'bgp 65010' } } },
    hypotheses: [
      { id: 'ebgp-down', label: 'A sessão eBGP com o provedor caiu.' },
      { id: 'filtered', label: 'O prefixo não chegou à tabela BGP do núcleo.' },
      { id: 'unreachable-next-hop', label: 'O núcleo recebeu o prefixo, mas não resolve o NEXT_HOP.' }
    ],
    correctHypothesis: 'unreachable-next-hop',
    assessmentEvidence: {
      ids: ['bgp-path-CORE-1', 'bgp-next-hop-rib-CORE-1'],
      label: 'Prefixo BGP e resolução do NEXT_HOP consultados no núcleo antes da primeira alteração'
    },
    diagnostics: [
      { device: 'EDGE-1', command: 'show ip bgp summary' },
      { device: 'CORE-1', command: 'show ip bgp 203.0.113.0/24' },
      { device: 'CORE-1', command: 'show ip route 192.0.2.1' },
      { device: 'EDGE-1', command: 'ping 203.0.113.1' }
    ],
    validation: [
      { key: 'rib', device: 'CORE-1', command: 'show ip route 203.0.113.1' },
      { key: 'service', device: 'CORE-1', command: 'ping 203.0.113.1' }
    ],
    help: {
      exec: ['show ip interface brief', 'show ip bgp summary', 'show ip bgp [203.0.113.0/24]', 'show ip route [endereço]', 'show running-config | section router bgp', 'show logging', 'ping <endereço do cenário>'],
      config: ['router bgp 65010 (EDGE-1)'],
      interface: [],
      router: ['[no] neighbor <IP vizinho> next-hop-self']
    },
    derive: deriveBgp, read: readBgp, change: changeBgp,
    reference: { label: 'RFC 4271 · BGP-4, seções 5.1.3 e 9.1.2.1', url: 'https://www.rfc-editor.org/rfc/rfc4271#section-5.1.3' },
    resolution: 'A sessão iBGP estava estabelecida e o CORE-1 recebeu 203.0.113.0/24, mas o NEXT_HOP externo 192.0.2.1 não era resolvível. No processo BGP 65010 de EDGE-1, neighbor 10.0.12.2 next-hop-self anuncia o endereço diretamente conectado da borda como próximo salto. Após convergência, o núcleo instala a rota via 10.0.12.1. Confirme com show ip route 203.0.113.1 e ping 203.0.113.1 no CORE-1. O ISP tem uma rota de retorno para o enlace interno neste laboratório.'
  };

  return [ospf, vlan, bgp];
});
