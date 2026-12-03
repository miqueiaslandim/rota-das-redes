/* Rota das Redes — Central de Operações: incidentes (dados) e montagem dos cenários.
   Cada incidente é DADO: topologia, configurações em texto (carregadas pelo próprio terminal simulado), histórico de logs,
   sondas de monitoramento, evidências-chave, hipóteses, diagnóstico, regras de classificação de mudanças e verificações.
   A causa raiz NÃO aparece no título, na topologia nem nos alertas iniciais. Empresas, pessoas e chamados são fictícios.
   Endereços públicos usam blocos de documentação (RFC 5737) e ASNs privados (RFC 6996). UMD. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./sim-core.js'), require('./sim-cli.js'));
  else { root.RR = root.RR || {}; root.RR.SimIncidents = factory(root.RR.Sim, root.RR.SimCli); }
})(typeof self !== 'undefined' ? self : this, function (S, CLI) {
  'use strict';

  var PLAT_R = 'Roteador estilo Cisco IOS 15.x (IOSv) — simulado', PLAT_L3 = 'Switch multicamada estilo Cisco IOS (vIOS-L2) — simulado', PLAT_L2 = 'Switch de acesso estilo Cisco IOS (vIOS-L2) — simulado', PLAT_H = 'Estação Linux (terminal simplificado)';

  /* ---------- auxiliares usados pelas verificações ---------- */
  function reach(lab, from, ip) {
    var f = S.trace(lab, from, ip, {}); if (f.status !== 'delivered') return false; if (f.at === from) return true;
    var b = S.trace(lab, f.at, f.srcIp, { srcIp: ip }); return b.status === 'delivered';
  }
  function nbrState(lab, dev, rid) { var n = (lab.D.ospf.nbrs || []).filter(function (x) { return x.dev === dev && x.rid === rid; })[0]; return n ? n.state : null; }
  function bgpEst(lab, dev, nbr) { return (lab.D.bgp.sess || []).some(function (s) { return s.dev === dev && s.nbr === nbr && s.est; }); }
  function bgpBest(lab, dev, pfx) { var P = (lab.D.bgp.tab[dev] || {})[pfx]; return !!P && P.some(function (p) { return p.best; }); }
  function pfxKey(ip, len) { return S.netNum(ip, len) + '/' + len; }
  function ifc(lab, dev, n) { return lab.devices[dev].cfg.ifaces[n]; }

  /* =====================================================================================================
     INCIDENTE 1 — OSPF
     ===================================================================================================== */
  var I1 = {
    id: 'inc-ospf-filial', num: 1, area: 'Roteamento (OSPF)', nivel: 'CCNA → CCNP',
    titulo: 'Filial Recife sem acesso ao ERP',
    empresa: 'Mercado Maré Atacadista (empresa fictícia)',
    contexto: 'Rede de atacarejo com matriz em Salvador e filiais no Nordeste. O ERP (estoque, faturamento e PDV) roda no datacenter da matriz. A filial Recife chega à matriz pelo roteador de agregação WAN (R2-WAN). Roteamento interno: OSPF, área única.',
    contextoNeutro: 'Rede de atacarejo com matriz em Salvador e filiais no Nordeste. O ERP (estoque, faturamento e PDV) roda no datacenter da matriz. A filial Recife chega à matriz pelo roteador de agregação WAN (R2-WAN).',
    descricaoNeutra: 'Desde o início da manhã, os caixas e o estoque da filial Recife não conseguem abrir o ERP. A equipe local diz que "a internet está funcionando" e que nada foi mexido na loja. Outras filiais não reclamaram. Ontem à noite houve uma janela de mudança programada (CHG-1907) nos equipamentos da filial.',
    chamado: { id: 'INC-4821', aberto: 'há 34 min', solicitante: 'Coordenação de TI da filial Recife (fictícia)', canal: 'Telefone + NOC',
      descricao: 'Desde o início da manhã, os caixas e o estoque da filial Recife não conseguem abrir o ERP. A equipe local diz que "a internet está funcionando" e que nada foi mexido na loja. Outras filiais não reclamaram. Ontem à noite houve uma janela de mudança programada na rede (CHG-1907, "ajustes de desempenho nos equipamentos da filial").' },
    severidade: { nivel: 'S2 — Alta', motivo: 'Uma loja inteira sem faturamento no sistema; vendas em contingência (manual).' },
    impacto: 'Filial Recife: ~40 usuários e 12 caixas sem ERP. Demais filiais e matriz operando normalmente.',
    epoch: Date.UTC(2026, 11, 1, 9, 41, 0),
    devices: [
      { id: 'R1', kind: 'router', label: 'R1-MATRIZ', role: 'Roteador do datacenter (matriz)', platform: PLAT_R, ifaces: ['GigabitEthernet0/0', 'GigabitEthernet0/1', 'Loopback0'], pos: { x: 14, y: 30 } },
      { id: 'R2', kind: 'router', label: 'R2-WAN', role: 'Agregação WAN', platform: PLAT_R, ifaces: ['GigabitEthernet0/0', 'GigabitEthernet0/1', 'Loopback0'], pos: { x: 50, y: 30 } },
      { id: 'R3', kind: 'router', label: 'R3-FILIAL', role: 'Roteador da filial Recife', platform: PLAT_R, ifaces: ['GigabitEthernet0/0', 'GigabitEthernet0/1', 'Loopback0'], pos: { x: 86, y: 30 } },
      { id: 'SRV', kind: 'host', label: 'SRV-ERP', role: 'Servidor do ERP (datacenter)', platform: PLAT_H, ifaces: ['Ethernet0'], pos: { x: 14, y: 80 } },
      { id: 'PC', kind: 'host', label: 'PC-CAIXA01', role: 'Caixa da filial Recife', platform: PLAT_H, ifaces: ['Ethernet0'], pos: { x: 86, y: 80 } }
    ],
    links: [['R1:Gi0/0', 'R2:Gi0/0'], ['R2:Gi0/1', 'R3:Gi0/0'], ['R1:Gi0/1', 'SRV:Ethernet0'], ['R3:Gi0/1', 'PC:Ethernet0']],
    hosts: { SRV: { ip: '10.10.1.10', mask: '255.255.255.0', gw: '10.10.1.1', name: 'srv-erp' }, PC: { ip: '10.30.1.20', mask: '255.255.255.0', gw: '10.30.1.1', name: 'pc-caixa01' } },
    configs: {
      R1: ['hostname R1-MATRIZ', 'interface Loopback0', ' ip address 10.255.0.1 255.255.255.255', 'interface GigabitEthernet0/0', ' description WAN para R2-WAN', ' ip address 10.10.12.1 255.255.255.252', ' no shutdown',
        'interface GigabitEthernet0/1', ' description LAN datacenter (ERP)', ' ip address 10.10.1.1 255.255.255.0', ' no shutdown',
        'router ospf 1', ' router-id 10.255.0.1', ' passive-interface GigabitEthernet0/1', ' network 10.10.12.0 0.0.0.3 area 0', ' network 10.10.1.0 0.0.0.255 area 0', ' network 10.255.0.1 0.0.0.0 area 0'].join('\n'),
      R2: ['hostname R2-WAN', 'interface Loopback0', ' ip address 10.255.0.2 255.255.255.255', 'interface GigabitEthernet0/0', ' description WAN para R1-MATRIZ', ' ip address 10.10.12.2 255.255.255.252', ' no shutdown',
        'interface GigabitEthernet0/1', ' description WAN para R3-FILIAL (Recife)', ' ip address 10.10.23.1 255.255.255.252', ' ip ospf cost 20', ' no shutdown',
        'router ospf 1', ' router-id 10.255.0.2', ' network 10.10.12.0 0.0.0.3 area 0', ' network 10.10.23.0 0.0.0.3 area 0', ' network 10.255.0.2 0.0.0.0 area 0'].join('\n'),
      R3: ['hostname R3-FILIAL', 'interface Loopback0', ' ip address 10.255.0.3 255.255.255.255', 'interface GigabitEthernet0/0', ' description WAN para R2-WAN', ' ip address 10.10.23.2 255.255.255.252', ' ip mtu 1400', ' no shutdown',
        'interface GigabitEthernet0/1', ' description LAN filial Recife', ' ip address 10.30.1.1 255.255.255.0', ' no shutdown',
        'router ospf 1', ' router-id 10.255.0.3', ' passive-interface GigabitEthernet0/1', ' network 10.10.23.0 0.0.0.3 area 0', ' network 10.30.1.0 0.0.0.255 area 0', ' network 10.255.0.3 0.0.0.0 area 0'].join('\n')
    },
    envelhecer: [{ re: /R2:GigabitEthernet0\/1\|R3:GigabitEthernet0\/0/, secs: 13 * 3600 + 120 }, { re: /./, secs: 3 * 86400 }],
    historico: [
      { dev: 'R3', ago: 2 * 86400 + 4000, text: '%LINK-3-UPDOWN: Interface GigabitEthernet0/1, changed state to down' },
      { dev: 'R3', ago: 2 * 86400 + 3999, text: '%LINEPROTO-5-UPDOWN: Line protocol on Interface GigabitEthernet0/1, changed state to down' },
      { dev: 'R3', ago: 2 * 86400 + 3940, text: '%LINK-3-UPDOWN: Interface GigabitEthernet0/1, changed state to up' },
      { dev: 'R3', ago: 2 * 86400 + 3939, text: '%LINEPROTO-5-UPDOWN: Line protocol on Interface GigabitEthernet0/1, changed state to up' },
      { dev: 'R3', ago: 13 * 3600 + 260, text: '%SYS-5-CONFIG_I: Configured from console by netops on vty0 (10.255.0.2)' },
      { dev: 'R3', ago: 13 * 3600 + 200, text: '%LINK-5-CHANGED: Interface GigabitEthernet0/0, changed state to administratively down' },
      { dev: 'R3', ago: 13 * 3600 + 200, text: '%OSPF-5-ADJCHG: Process 1, Nbr 10.255.0.2 on GigabitEthernet0/0 from FULL to DOWN, Neighbor Down: Interface down or detached' },
      { dev: 'R3', ago: 13 * 3600 + 199, text: '%LINEPROTO-5-UPDOWN: Line protocol on Interface GigabitEthernet0/0, changed state to down' },
      { dev: 'R2', ago: 13 * 3600 + 200, text: '%LINK-3-UPDOWN: Interface GigabitEthernet0/1, changed state to down' },
      { dev: 'R2', ago: 13 * 3600 + 200, text: '%OSPF-5-ADJCHG: Process 1, Nbr 10.255.0.3 on GigabitEthernet0/1 from FULL to DOWN, Neighbor Down: Interface down or detached' },
      { dev: 'R2', ago: 13 * 3600 + 199, text: '%LINEPROTO-5-UPDOWN: Line protocol on Interface GigabitEthernet0/1, changed state to down' },
      { dev: 'R3', ago: 13 * 3600 + 140, text: '%LINK-3-UPDOWN: Interface GigabitEthernet0/0, changed state to up' },
      { dev: 'R3', ago: 13 * 3600 + 139, text: '%LINEPROTO-5-UPDOWN: Line protocol on Interface GigabitEthernet0/0, changed state to up' },
      { dev: 'R2', ago: 13 * 3600 + 140, text: '%LINK-3-UPDOWN: Interface GigabitEthernet0/1, changed state to up' },
      { dev: 'R2', ago: 13 * 3600 + 139, text: '%LINEPROTO-5-UPDOWN: Line protocol on Interface GigabitEthernet0/1, changed state to up' },
      { dev: 'R3', ago: 13 * 3600 + 100, text: '%SYS-5-CONFIG_I: Configured from console by netops on vty0 (10.255.0.2)' }
    ],
    sondas: [{ id: 'p1', label: 'ERP (10.10.1.10) a partir da filial Recife', from: 'PC', to: '10.10.1.10' }, { id: 'p2', label: 'ERP a partir da matriz (R1)', from: 'R1', to: '10.10.1.10' }, { id: 'p3', label: 'Gateway da filial (10.30.1.1) a partir do caixa', from: 'PC', to: '10.30.1.1' }],
    alvoTeste: { estadoDe: ['R2', 'R3'], de: ['PC', 'R3'], para: ['10.10.1.10', '10.10.1.1', '10.255.0.1'], show: /^show ip (ospf neighbor|route)/ },
    evidencias: [
      { id: 'e-adj', label: 'A vizinhança OSPF R2–R3 não chega a FULL (fica em EXSTART/EXCHANGE)', peso: 3, chave: true, devs: ['R2', 'R3'], cmd: /^show ip ospf neighbor/, out: /EXSTART|EXCHANGE/ },
      { id: 'e-rotas', label: 'R3 não tem rotas OSPF para a matriz (só conectadas)', peso: 2, chave: true, devs: ['R3'], cmd: /^show ip route/, fn: function (e) { return !/^O\s/m.test(e.out) && /10\.10\.23\.0/.test(e.out); } },
      { id: 'e-params', label: 'Área, timers, tipo de rede e sub-rede são compatíveis nos dois lados', peso: 2, chave: true, devs: ['R2', 'R3'], cmd: /^show ip ospf interface/, out: /Hello 10, Dead 40/ },
      { id: 'e-mtu', label: 'IP MTU diferente nas pontas do enlace R2–R3 (1400 × 1500)', peso: 4, chave: true, devs: ['R3'], cmd: /^show (ip interface|running-config|startup-config)/, out: /MTU is 1400|ip mtu 1400/ },
      { id: 'e-log', label: 'Logs: adjacência cai repetidamente por excesso de retransmissões', peso: 2, chave: true, devs: ['R2', 'R3'], cmd: /^(show logging|syslog)/, out: /Too many retransmissions/ },
      { id: 'e-debug', label: 'Debug: o vizinho anuncia MTU maior no DBD', peso: 2, chave: false, devs: ['R3'], cmd: /./, out: /larger interface MTU|mtu 1500 state EXSTART/ },
      { id: 'e-ping', label: 'Sintoma confirmado: o caixa não alcança o ERP', peso: 1, chave: false, devs: ['PC', 'R3'], act: function (a) { return a && (a.kind === 'ping' || a.kind === 'traceroute') && !a.ok && /^10\.10\.1\./.test(a.target); } },
      { id: 'e-link', label: 'Enlace R2–R3 está up/up (camadas 1 e 2 funcionam)', peso: 1, chave: false, devs: ['R2', 'R3'], cmd: /^show (ip interface brief|interfaces)/, out: /GigabitEthernet0\/[01]\s+10\.10\.23\.\d+\s+YES\s+\w+\s+up\s+up|GigabitEthernet0\/[01] is up, line protocol is up/ }
    ],
    hipoteses: [
      { id: 'h-timers', g: 'g-ospf-params', txt: 'Timers hello/dead diferentes entre R2 e R3', certa: false, refuta: ['e-params'] },
      { id: 'h-area', g: 'g-ospf-params', txt: 'Áreas OSPF diferentes no enlace R2–R3', certa: false, refuta: ['e-params'] },
      { id: 'h-mask', g: 'g-ospf-params', txt: 'Máscara/sub-rede diferente no enlace R2–R3', certa: false, refuta: ['e-params', 'e-adj'] },
      { id: 'h-fisico', g: 'g-fisico', txt: 'Falha física ou interface desligada no enlace R2–R3', certa: false, refuta: ['e-link', 'e-adj'] },
      { id: 'h-mtu', g: 'g-ospf-mtu', txt: 'MTU diferente nas pontas do enlace R2–R3 impede a troca do banco de dados (DBD)', certa: true, apoia: ['e-mtu', 'e-adj', 'e-log', 'e-debug'] },
      { id: 'h-rid', g: 'g-rid', txt: 'Router-ID OSPF duplicado', certa: false, refuta: ['e-adj', 'e-params'] },
      { id: 'h-erp', g: 'g-servidor', txt: 'Problema no próprio servidor do ERP', certa: false, refuta: ['e-rotas', 'e-adj'] }
    ],
    diagnosticos: [
      { id: 'd-mtu', txt: 'IP MTU 1400 configurado só em R3 Gi0/0: o OSPF não conclui a troca de DBD (EXSTART/EXCHANGE), não há adjacência FULL e R3 não aprende rotas.', certo: true },
      { id: 'd-timers', txt: 'Hello/dead diferentes: os vizinhos nunca se veem e ficam em INIT.', certo: false, porque: 'Com timers diferentes não haveria vizinho na tabela (ou só INIT). Aqui os dois lados passam do 2WAY e travam na troca de DBD.' },
      { id: 'd-cost', txt: 'O custo OSPF 20 em R2 Gi0/1 desvia o tráfego da filial para um caminho inexistente.', certo: false, porque: 'Custo só escolhe entre caminhos existentes; não impede adjacência. Há um único caminho para a filial.' },
      { id: 'd-lan', txt: 'A queda da LAN da filial (Gi0/1) há dois dias deixou a rede instável.', certo: false, porque: 'A LAN voltou ao ar no mesmo minuto e a filial funcionou até a janela de mudança de ontem.' },
      { id: 'd-erp', txt: 'O servidor do ERP está fora do ar.', certo: false, porque: 'A matriz alcança o ERP normalmente; o que falta são rotas entre a filial e o datacenter.' }
    ],
    dicas: [
      'Separe o problema por camadas: o enlace entre a filial e a WAN está de pé? R3 tem rotas para a rede do ERP?',
      'Se faltam rotas, olhe a vizinhança OSPF nos dois lados do enlace R2–R3. Em que estado ela para? O que precisa ser igual para passar desse estado?',
      'Travar em EXSTART/EXCHANGE é típico de divergência na troca de DBD. Compare "show ip interface" das duas pontas e procure valores diferentes; "debug ip ospf adj" também ajuda.'
    ],
    /* correção: classificação de deltas líquidos de configuração */
    mudancas: [
      { cls: 'fix', label: 'Removeu o IP MTU 1400 de R3 Gi0/0 (MTU igual nas duas pontas)', test: function (d) { return d.dev === 'R3' && d.path.join('.') === 'ifaces.GigabitEthernet0/0.ipMtu' && (d.to === null || d.to === 1500); } },
      { cls: 'workaround', label: 'Configurou "ip ospf mtu-ignore": a adjacência sobe, mas a divergência de MTU continua (pacotes grandes podem ser descartados ou fragmentados)', test: function (d) { return /ospf\.mtuIgnore$/.test(d.path.join('.')) && d.to === true; } },
      { cls: 'workaround', label: 'Igualou o MTU por baixo (1400 também em R2): funciona, mas reduz o MTU do enlace sem justificativa técnica', test: function (d) { return d.dev === 'R2' && /^ifaces\.GigabitEthernet0\/1\.(ipMtu|mtu)$/.test(d.path.join('.')) && d.to !== null && d.to < 1500; } },
      { cls: 'workaround', label: 'Rota estática para contornar o OSPF: resolve o ping, mas deixa a vizinhança quebrada e cria manutenção manual', test: function (d) { return d.path.join('.') === 'statics' && (d.to || []).length > (d.from || []).length; } }
    ],
    raiz: [{ id: 'r-full', label: 'Vizinhança OSPF R2–R3 em FULL', test: function (lab) { return nbrState(lab, 'R3', '10.255.0.2') === 'FULL' && nbrState(lab, 'R2', '10.255.0.3') === 'FULL'; } },
      { id: 'r-mtu', label: 'IP MTU padrão (1500) nas duas pontas do enlace R2–R3', test: function (lab) { return S.ipMtuOf(ifc(lab, 'R3', 'GigabitEthernet0/0')) === 1500 && S.ipMtuOf(ifc(lab, 'R2', 'GigabitEthernet0/1')) === 1500; } }],
    servico: [{ id: 's-erp', label: 'Caixa da filial alcança o ERP (ida e volta)', test: function (lab) { return reach(lab, 'PC', '10.10.1.10'); } },
      { id: 's-rota', label: 'R3 aprende a rede do datacenter por OSPF', test: function (lab) { var r = S.ribLookup(lab, 'R3', '10.10.1.10'); return !!r && r.proto === 'O'; } }],
    protecao: [{ id: 'p-r1r2', label: 'Vizinhança R1–R2 continua FULL', test: function (lab) { return nbrState(lab, 'R1', '10.255.0.2') === 'FULL'; } },
      { id: 'p-matriz', label: 'Matriz continua alcançando o ERP', test: function (lab) { return reach(lab, 'R1', '10.10.1.10'); } },
      { id: 'p-lan', label: 'LAN da filial continua anunciada só como rede passiva (sem vizinhos na LAN)', test: function (lab) { var o = lab.devices.R3.cfg.ospf; return !!o && (o.passiveAll || o.passive.indexOf('GigabitEthernet0/1') >= 0); } },
      { id: 'p-shut', label: 'Nenhuma interface de produção foi desligada', test: function (lab) { return ['R1', 'R2', 'R3'].every(function (d) { return ['GigabitEthernet0/0', 'GigabitEthernet0/1'].every(function (n) { return !ifc(lab, d, n).shutdown; }); }); } }],
    docChave: /mtu/i,
    diagAval: { devs: ['R3'], parcial: ['R2'], cats: ['mtu', 'ospf'], chave: /mtu/i },
    resolucao: [
      'O que aconteceu: na janela CHG-1907 alguém configurou "ip mtu 1400" em R3 Gi0/0 (provavelmente pensando em overhead de túnel). R2 Gi0/1 ficou com 1500. O enlace continuou up/up e os hellos continuaram funcionando — por isso a vizinhança aparece, mas não completa.',
      'Por que trava: no estado EXSTART/EXCHANGE os roteadores trocam pacotes DBD, que carregam o MTU da interface. Pela RFC 2328 (seção 10.6), quem recebe um DBD com MTU maior que o seu descarta o pacote. R3 (1400) rejeita os DBDs de R2 (1500): R3 fica em EXSTART, R2 em EXCHANGE, e a adjacência cai por excesso de retransmissões e recomeça.',
      'Consequência: sem FULL não há troca de LSAs nem SPF entre a filial e o restante da rede; R3 só conhece redes conectadas e o caixa recebe "Destination Net Unreachable".',
      'Caminhos válidos de investigação: começar pela rota (show ip route em R3), pela vizinhança (show ip ospf neighbor em R2 ou R3), pelos logs (retransmissões) ou pelo debug de adjacência. Todos levam à comparação de MTU entre as pontas.',
      'Correção recomendada: remover "ip mtu 1400" de R3 Gi0/0 (no ip mtu) e depois validar: vizinhança FULL nos dois lados, rota O para 10.10.1.0/24 em R3 e ping do caixa até o ERP. Salve a configuração (write memory).',
      '"ip ospf mtu-ignore" faz a adjacência subir, mas é um contorno: a diferença de MTU continua no plano de dados. Só tem justificativa quando a diferença é intencional e conhecida.',
      'Mudanças desnecessárias: mexer em timers, área, custo, tipo de rede ou dar "clear ip ospf process" não resolve e, em produção, derruba vizinhanças que estavam funcionando.'
    ],
    referencias: ['ref-ospf-exstart', 'ref-ospf-nbr', 'ref-ospf-show', 'ref-rfc2328']
  };

  /* =====================================================================================================
     INCIDENTE 2 — Switching (VLAN / trunk)
     ===================================================================================================== */
  var I2 = {
    id: 'inc-vlan-andar2', num: 2, area: 'Switching (VLAN / trunk)', nivel: 'CCNA',
    titulo: 'Financeiro do 2º andar sem acesso ao sistema de faturamento',
    empresa: 'Clínica Vida Plena (empresa fictícia)',
    contexto: 'Clínica com três andares. O switch de núcleo (SW-CORE) faz o roteamento entre VLANs: 10 ADMINISTRATIVO, 20 FINANCEIRO, 30 SERVIDORES. Cada andar tem um switch de acesso ligado ao núcleo por um tronco 802.1Q. O sistema de faturamento fica na VLAN de servidores.',
    contextoNeutro: 'Clínica com três andares. O switch de núcleo (SW-CORE) faz o roteamento entre os setores Administrativo, Financeiro e Servidores. Cada andar tem um switch de acesso ligado ao núcleo. O sistema de faturamento fica ligado diretamente ao núcleo.',
    descricaoNeutra: 'Os computadores do Financeiro no 2º andar não abrem o sistema de faturamento nem o compartilhamento de arquivos. O Financeiro do 1º andar está normal, e o Administrativo do 2º andar também. Na sexta-feira houve uma janela de mudança no switch de núcleo (CHG-2203).',
    chamado: { id: 'INC-5530', aberto: 'há 18 min', solicitante: 'Supervisão do Financeiro (fictícia)', canal: 'Portal de serviços',
      descricao: 'Os computadores do Financeiro no 2º andar não abrem o sistema de faturamento nem o compartilhamento de arquivos. O Financeiro do 1º andar está normal, e o Administrativo do 2º andar também. Na sexta-feira houve uma "padronização dos troncos" no núcleo (CHG-2203).' },
    severidade: { nivel: 'S3 — Média', motivo: 'Faturamento atrasado no 2º andar; há contorno manual (o 1º andar emite as guias).' },
    impacto: 'Financeiro do 2º andar (8 usuários) sem rede corporativa. Demais setores sem impacto.',
    epoch: Date.UTC(2026, 11, 7, 8, 12, 0),
    devices: [
      { id: 'CORE', kind: 'l3switch', label: 'SW-CORE', role: 'Núcleo e roteamento entre VLANs', roleNeutro: 'Switch de núcleo', platform: PLAT_L3, ifaces: ['GigabitEthernet0/1', 'GigabitEthernet0/2', 'GigabitEthernet0/3'], pos: { x: 50, y: 10 } },
      { id: 'A1', kind: 'switch', label: 'SW-ANDAR1', role: 'Acesso — 1º andar', platform: PLAT_L2, ifaces: ['GigabitEthernet0/1', 'FastEthernet0/1', 'FastEthernet0/2'], pos: { x: 24, y: 50 } },
      { id: 'A2', kind: 'switch', label: 'SW-ANDAR2', role: 'Acesso — 2º andar', platform: PLAT_L2, ifaces: ['GigabitEthernet0/1', 'FastEthernet0/1', 'FastEthernet0/2'], pos: { x: 76, y: 50 } },
      { id: 'SRV', kind: 'host', label: 'SRV-FATURA', role: 'Sistema de faturamento (VLAN 30)', roleNeutro: 'Sistema de faturamento', platform: PLAT_H, ifaces: ['Ethernet0'], pos: { x: 50, y: 56 } },
      { id: 'ADM1', kind: 'host', label: 'PC-ADM-1A', role: 'Administrativo, 1º andar', platform: PLAT_H, ifaces: ['Ethernet0'], pos: { x: 5, y: 92 } },
      { id: 'FIN1', kind: 'host', label: 'PC-FIN-1A', role: 'Financeiro, 1º andar', platform: PLAT_H, ifaces: ['Ethernet0'], pos: { x: 39, y: 92 } },
      { id: 'FIN2', kind: 'host', label: 'PC-FIN-2A', role: 'Financeiro, 2º andar', platform: PLAT_H, ifaces: ['Ethernet0'], pos: { x: 61, y: 92 } },
      { id: 'ADM2', kind: 'host', label: 'PC-ADM-2A', role: 'Administrativo, 2º andar', platform: PLAT_H, ifaces: ['Ethernet0'], pos: { x: 95, y: 92 } }
    ],
    links: [['CORE:Gi0/1', 'A1:Gi0/1'], ['CORE:Gi0/2', 'A2:Gi0/1'], ['CORE:Gi0/3', 'SRV:Ethernet0'], ['A1:Fa0/1', 'ADM1:Ethernet0'], ['A1:Fa0/2', 'FIN1:Ethernet0'], ['A2:Fa0/1', 'FIN2:Ethernet0'], ['A2:Fa0/2', 'ADM2:Ethernet0']],
    hosts: { SRV: { ip: '10.20.30.10', mask: '255.255.255.0', gw: '10.20.30.1', name: 'srv-fatura' }, ADM1: { ip: '10.20.10.11', mask: '255.255.255.0', gw: '10.20.10.1', name: 'pc-adm-1a' }, FIN1: { ip: '10.20.20.11', mask: '255.255.255.0', gw: '10.20.20.1', name: 'pc-fin-1a' },
      FIN2: { ip: '10.20.20.12', mask: '255.255.255.0', gw: '10.20.20.1', name: 'pc-fin-2a' }, ADM2: { ip: '10.20.10.12', mask: '255.255.255.0', gw: '10.20.10.1', name: 'pc-adm-2a' } },
    configs: {
      CORE: ['hostname SW-CORE', 'ip routing', 'vlan 10', ' name ADMINISTRATIVO', 'vlan 20', ' name FINANCEIRO', 'vlan 30', ' name SERVIDORES',
        'interface GigabitEthernet0/1', ' description TRONCO para SW-ANDAR1', ' switchport trunk encapsulation dot1q', ' switchport mode trunk', ' switchport trunk allowed vlan 10,20,30',
        'interface GigabitEthernet0/2', ' description TRONCO para SW-ANDAR2', ' switchport trunk encapsulation dot1q', ' switchport mode trunk', ' switchport trunk allowed vlan 10,30',
        'interface GigabitEthernet0/3', ' description SRV-FATURA', ' switchport mode access', ' switchport access vlan 30',
        'interface Vlan10', ' ip address 10.20.10.1 255.255.255.0', ' no shutdown', 'interface Vlan20', ' ip address 10.20.20.1 255.255.255.0', ' no shutdown', 'interface Vlan30', ' ip address 10.20.30.1 255.255.255.0', ' no shutdown'].join('\n'),
      A1: ['hostname SW-ANDAR1', 'vlan 10', ' name ADMINISTRATIVO', 'vlan 20', ' name FINANCEIRO', 'vlan 99', ' name NATIVA-ANTIGA',
        'interface GigabitEthernet0/1', ' description UPLINK SW-CORE', ' switchport trunk encapsulation dot1q', ' switchport mode trunk', ' switchport trunk native vlan 99',
        'interface FastEthernet0/1', ' description PC-ADM-1A', ' switchport mode access', ' switchport access vlan 10',
        'interface FastEthernet0/2', ' description PC-FIN-1A', ' switchport mode access', ' switchport access vlan 20'].join('\n'),
      A2: ['hostname SW-ANDAR2', 'vlan 10', ' name ADMINISTRATIVO', 'vlan 20', ' name FINANCEIRO',
        'interface GigabitEthernet0/1', ' description UPLINK SW-CORE', ' switchport trunk encapsulation dot1q', ' switchport mode trunk',
        'interface FastEthernet0/1', ' description PC-FIN-2A', ' switchport mode access', ' switchport access vlan 20',
        'interface FastEthernet0/2', ' description PC-ADM-2A', ' switchport mode access', ' switchport access vlan 10'].join('\n')
    },
    envelhecer: [{ re: /./, secs: 2 * 86400 + 3 * 3600 }],
    historico: [
      { dev: 'CORE', ago: 2 * 86400 + 3 * 3600 + 300, text: '%SYS-5-CONFIG_I: Configured from console by netops on vty0 (10.20.30.250)' },
      { dev: 'CORE', ago: 2 * 86400 + 3 * 3600 + 120, text: '%SYS-5-CONFIG_I: Configured from console by netops on vty0 (10.20.30.250)' }
    ],
    preencherLogs: 900,
    sondas: [{ id: 'p1', label: 'Faturamento (10.20.30.10) a partir do Financeiro 2º andar', from: 'FIN2', to: '10.20.30.10' }, { id: 'p2', label: 'Faturamento a partir do Financeiro 1º andar', from: 'FIN1', to: '10.20.30.10' }, { id: 'p3', label: 'Faturamento a partir do Administrativo 2º andar', from: 'ADM2', to: '10.20.30.10' }],
    alvoTeste: { estadoDe: ['CORE'], de: ['FIN2'], para: ['10.20.20.1', '10.20.30.10', '10.20.20.11'], show: /^show (interfaces trunk|interfaces .*switchport|vlan|mac address-table|running-config)/ },
    evidencias: [
      { id: 'e-gw', label: 'PC-FIN-2A não alcança nem o próprio gateway (falha antes do roteamento)', peso: 3, chave: true, devs: ['FIN2'], act: function (a) { return a && a.kind === 'ping' && !a.ok && a.target === '10.20.20.1'; } },
      { id: 'e-escopo', label: 'Outros setores/andares funcionam (o problema é restrito)', peso: 2, chave: true, devs: ['FIN1', 'ADM2', 'ADM1'], act: function (a) { return a && (a.kind === 'ping' || a.kind === 'traceroute') && a.ok; } },
      { id: 'e-vlan', label: 'A VLAN 20 existe e a porta do PC-FIN-2A está nela (acesso correto)', peso: 2, chave: true, devs: ['A2'], cmd: /^show (vlan|interfaces .*switchport|running-config)/, out: /20\s+FINANCEIRO\s+active\s+.*Fa0\/1|Access Mode VLAN: 20|switchport access vlan 20/ },
      { id: 'e-tronco', label: 'O tronco SW-CORE Gi0/2 não permite a VLAN 20 (lista 10,30)', peso: 4, chave: true, devs: ['CORE'], cmd: /^show (interfaces|running-config)/, out: /Gi0\/2\s+10,30|Trunking VLANs Enabled: 10,30|allowed vlan 10,30/ },
      { id: 'e-mac', label: 'O núcleo não aprende o MAC do PC-FIN-2A na VLAN 20', peso: 2, chave: false, devs: ['CORE'], cmd: /^show mac address-table/, fn: function (e) { return /^\s*20\s/m.test(e.out) && !/Gi0\/2/.test(e.out.split('\n').filter(function (l) { return /^\s*20\s/.test(l); }).join('\n')); } },
      { id: 'e-nativa', label: 'Logs: native VLAN divergente no tronco do 1º andar (ruído, não afeta o 2º andar)', peso: 1, chave: false, devs: ['CORE', 'A1'], cmd: /^(show logging|syslog|show interfaces trunk)/, out: /NATIVE_VLAN_MISMATCH|\b99\b/ },
      { id: 'e-svi', label: 'A SVI Vlan20 do núcleo está up/up', peso: 1, chave: false, devs: ['CORE'], cmd: /^show (ip interface|interfaces)/, out: /Vlan20\s+10\.20\.20\.1\s+YES\s+\w+\s+up\s+up|Vlan20 is up, line protocol is up/ }
    ],
    hipoteses: [
      { id: 'h-porta', g: 'g-porta-vlan', txt: 'A porta do PC-FIN-2A está na VLAN errada', certa: false, refuta: ['e-vlan'] },
      { id: 'h-vlan', g: 'g-vlan-inexistente', txt: 'A VLAN 20 não existe ou está inativa no SW-ANDAR2', certa: false, refuta: ['e-vlan'] },
      { id: 'h-tronco', g: 'g-tronco', txt: 'O tronco entre SW-CORE e SW-ANDAR2 não transporta a VLAN 20', certa: true, apoia: ['e-tronco', 'e-gw', 'e-mac', 'e-escopo'] },
      { id: 'h-nativa', g: 'g-nativa', txt: 'A native VLAN divergente (tronco do 1º andar) derruba o Financeiro', certa: false, refuta: ['e-escopo'] },
      { id: 'h-svi', g: 'g-svi', txt: 'A SVI Vlan20 (gateway do Financeiro) está desligada', certa: false, refuta: ['e-svi', 'e-escopo'] },
      { id: 'h-roteamento', g: 'g-intervlan', txt: 'Falta roteamento entre VLANs no núcleo (ip routing)', certa: false, refuta: ['e-escopo', 'e-gw'] },
      { id: 'h-cabo', g: 'g-fisico', txt: 'Cabo ou placa de rede do PC-FIN-2A com defeito', certa: false, refuta: ['e-vlan'] }
    ],
    diagnosticos: [
      { id: 'd-tronco', txt: 'Na padronização dos troncos, a VLAN 20 ficou fora da lista "allowed" de SW-CORE Gi0/2. O SW-ANDAR2 envia os quadros da VLAN 20, mas o núcleo os descarta: o Financeiro do 2º andar fica isolado, sem gateway.', certo: true },
      { id: 'd-nativa', txt: 'A native VLAN 99 do SW-ANDAR1 diverge do núcleo e mistura o tráfego do Financeiro.', certo: false, porque: 'A divergência existe (e deve ser corrigida em outra mudança), mas está no tronco do 1º andar, cujo Financeiro funciona. Native VLAN só afeta quadros sem tag.' },
      { id: 'd-porta', txt: 'A porta Fa0/1 do SW-ANDAR2 está na VLAN 10.', certo: false, porque: '"show vlan brief" e a configuração mostram Fa0/1 na VLAN 20.' },
      { id: 'd-svi', txt: 'A SVI Vlan20 do núcleo está administrativamente desligada.', certo: false, porque: 'Vlan20 está up/up: o 1º andar usa o mesmo gateway normalmente.' },
      { id: 'd-dtp', txt: 'O tronco não se formou porque o SW-ANDAR2 está em modo dinâmico (DTP).', certo: false, porque: 'Os dois lados estão em "switchport mode trunk"; o tronco está ativo e a VLAN 10 passa por ele.' }
    ],
    dicas: [
      'Delimite o escopo: quem funciona e quem não funciona? O PC-FIN-2A alcança o próprio gateway (10.20.20.1)?',
      'Se nem o gateway responde, o problema está em camada 2. Siga o caminho da VLAN 20: porta de acesso → switch do andar → tronco → núcleo.',
      'Compare "show interfaces trunk" nas DUAS pontas do tronco do 2º andar. Quais VLANs cada lado permite e encaminha?'
    ],
    mudancas: [
      { cls: 'fix', label: 'Incluiu a VLAN 20 na lista de VLANs permitidas de SW-CORE Gi0/2 (lista explícita)', test: function (d) { return d.dev === 'CORE' && d.path.join('.') === 'ifaces.GigabitEthernet0/2.sw.allowed' && Array.isArray(d.to) && d.to.indexOf(20) >= 0; } },
      { cls: 'workaround', label: 'Liberou TODAS as VLANs no tronco Gi0/2: resolve, mas contraria a padronização (lista explícita) e amplia o domínio de broadcast', test: function (d) { return d.dev === 'CORE' && d.path.join('.') === 'ifaces.GigabitEthernet0/2.sw.allowed' && d.to === 'all'; } },
      { cls: 'hygiene', label: 'Alinhou a native VLAN do tronco do 1º andar: correção válida, mas não relacionada a este incidente (o ideal é registrá-la como outra mudança)', test: function (d) { return /sw\.native$/.test(d.path.join('.')) && (d.dev === 'A1' || (d.dev === 'CORE' && /GigabitEthernet0\/1/.test(d.path.join('.')))); } },
      { cls: 'hygiene', label: 'Ajuste de VLAN sem efeito no incidente', test: function (d) { return /^vlans\./.test(d.path.join('.')) && d.to !== null && d.from === null; } }
    ],
    raiz: [{ id: 'r-tronco', label: 'O tronco SW-CORE Gi0/2 ↔ SW-ANDAR2 transporta a VLAN 20', test: function (lab) { return lab.D.find('s|CORE|20') === lab.D.find('s|A2|20'); } },
      { id: 'r-lista', label: 'O tronco do 2º andar mantém lista explícita de VLANs (padronização)', test: function (lab) { return ifc(lab, 'CORE', 'GigabitEthernet0/2').sw.allowed !== 'all'; } }],
    servico: [{ id: 's-gw', label: 'PC-FIN-2A alcança o gateway da VLAN 20', test: function (lab) { return reach(lab, 'FIN2', '10.20.20.1'); } },
      { id: 's-srv', label: 'PC-FIN-2A alcança o sistema de faturamento', test: function (lab) { return reach(lab, 'FIN2', '10.20.30.10'); } }],
    protecao: [{ id: 'p-fin1', label: 'Financeiro do 1º andar continua alcançando o faturamento', test: function (lab) { return reach(lab, 'FIN1', '10.20.30.10'); } },
      { id: 'p-adm', label: 'Administrativo dos dois andares continua alcançando o faturamento', test: function (lab) { return reach(lab, 'ADM1', '10.20.30.10') && reach(lab, 'ADM2', '10.20.30.10'); } },
      { id: 'p-seg', label: 'PC-FIN-2A continua na VLAN 20 (segmentação do Financeiro preservada)', test: function (lab) { return ifc(lab, 'A2', 'FastEthernet0/1').sw.access === 20 && ifc(lab, 'A2', 'FastEthernet0/1').sw.mode === 'access'; } },
      { id: 'p-shut', label: 'Nenhuma porta de produção foi desligada', test: function (lab) { return ['CORE', 'A1', 'A2'].every(function (d) { var c = lab.devices[d].cfg; return c.order.every(function (n) { return S.isSvi(n) || !c.ifaces[n].shutdown; }); }); } }],
    docChave: /tronco|trunk|allowed|permitid/i,
    diagAval: { devs: ['CORE'], parcial: ['A2'], cats: ['tronco'], chave: /allowed|permit|lista|transport|passa|bloque/i },
    resolucao: [
      'O que aconteceu: na padronização CHG-2203 os troncos do núcleo passaram a usar lista explícita de VLANs. Em Gi0/2 (tronco do 2º andar) a lista ficou "10,30" — a VLAN 20 foi esquecida.',
      'Por que o sintoma é assim: o SW-ANDAR2 permite todas as VLANs e envia os quadros da VLAN 20 com tag; o núcleo descarta quadros de VLANs que não estão na sua lista. O PC-FIN-2A não recebe resposta de ARP do gateway (10.20.20.1). O Administrativo do 2º andar (VLAN 10) e o Financeiro do 1º andar (outro tronco) seguem normais.',
      'A pista do escopo: "só o Financeiro do 2º andar" aponta para algo que a VLAN 20 e o 2º andar têm em comum — o tronco Gi0/2. Comparar "show interfaces trunk" nas duas pontas mostra a diferença; "show mac address-table vlan 20" no núcleo também não mostra o MAC do PC-FIN-2A.',
      'O ruído: os logs %CDP-4-NATIVE_VLAN_MISMATCH vêm do tronco do 1º andar (native 99 × 1). É um problema real, mas não é a causa: native VLAN só afeta quadros sem tag, e o Financeiro do 1º andar funciona. Corrigir isso é higiene, de preferência registrada em outra mudança.',
      'Correção recomendada: em SW-CORE, "interface Gi0/2" → "switchport trunk allowed vlan add 20". Cuidado: "switchport trunk allowed vlan 20" (sem "add") SUBSTITUI a lista e derruba as VLANs 10 e 30 do 2º andar — erro clássico em produção.',
      'Validação: ping do PC-FIN-2A ao gateway e ao SRV-FATURA; "show interfaces trunk" com a VLAN 20 em "allowed and active" e "forwarding". Salve com "write memory".'
    ],
    referencias: ['ref-trunk', 'ref-native']
  };

  /* =====================================================================================================
     INCIDENTE 3 — BGP
     ===================================================================================================== */
  var I3 = {
    id: 'inc-bgp-parceiro', num: 3, area: 'Roteamento (BGP)', nivel: 'CCNP',
    titulo: 'Usuários sem acesso ao portal do parceiro de pagamentos',
    empresa: 'Cooperativa Agro Sul (empresa fictícia)',
    contexto: 'A cooperativa tem um provedor de trânsito (AS 65000, simulado) e usa o AS 65010. O roteador de borda (R1-BORDA) fala eBGP com o provedor e iBGP com o roteador de núcleo (R2-NUCLEO), que atende a rede dos usuários (192.0.2.0/25). OSPF é o IGP interno. O portal do parceiro de pagamentos está em 203.0.113.0/24.',
    contextoNeutro: 'A cooperativa tem um provedor de trânsito. O roteador de borda (R1-BORDA) liga a cooperativa ao provedor e ao roteador de núcleo (R2-NUCLEO), que atende a rede dos usuários (192.0.2.0/25). O portal do parceiro de pagamentos está em 203.0.113.0/24.',
    descricaoNeutra: 'Os atendentes não conseguem abrir o portal do parceiro de pagamentos (203.0.113.10). O provedor informa que, do lado dele, não há falha. Na madrugada, o roteador de núcleo foi substituído por um modelo novo (CHG-3310) e a configuração foi refeita a partir do modelo padrão.',
    chamado: { id: 'INC-6114', aberto: 'há 26 min', solicitante: 'Central de atendimento aos cooperados (fictícia)', canal: 'NOC',
      descricao: 'Os atendentes não conseguem abrir o portal do parceiro de pagamentos (203.0.113.10). O provedor informa que a sessão BGP com a cooperativa está estável e que está anunciando o prefixo do parceiro normalmente. Na madrugada, o roteador de núcleo foi substituído por um modelo novo (CHG-3310) e a configuração de BGP foi refeita "a partir do modelo padrão".' },
    severidade: { nivel: 'S2 — Alta', motivo: 'Atendimento aos cooperados parado para pagamentos; sem contorno.' },
    impacto: 'Toda a rede de usuários (192.0.2.0/25) sem acesso ao parceiro. Acesso entre redes internas funcionando.',
    epoch: Date.UTC(2026, 11, 3, 14, 5, 0),
    devices: [
      { id: 'ISP', kind: 'router', label: 'ISP-TRANSITO', role: 'Provedor de trânsito (simulado, fora da sua gestão)', platform: PLAT_R, ifaces: ['GigabitEthernet0/0', 'Loopback100'], pos: { x: 12, y: 30 } },
      { id: 'R1', kind: 'router', label: 'R1-BORDA', role: 'Borda da cooperativa (eBGP + iBGP)', roleNeutro: 'Roteador de borda', platform: PLAT_R, ifaces: ['GigabitEthernet0/0', 'GigabitEthernet0/1', 'Loopback0'], pos: { x: 44, y: 30 } },
      { id: 'R2', kind: 'router', label: 'R2-NUCLEO', role: 'Núcleo (iBGP) e gateway dos usuários', roleNeutro: 'Roteador de núcleo e gateway dos usuários', platform: PLAT_R, ifaces: ['GigabitEthernet0/0', 'GigabitEthernet0/1', 'Loopback0'], pos: { x: 76, y: 30 } },
      { id: 'PC', kind: 'host', label: 'PC-ATEND07', role: 'Atendente (rede de usuários)', platform: PLAT_H, ifaces: ['Ethernet0'], pos: { x: 76, y: 82 } }
    ],
    links: [['ISP:Gi0/0', 'R1:Gi0/0'], ['R1:Gi0/1', 'R2:Gi0/0'], ['R2:Gi0/1', 'PC:Ethernet0']],
    hosts: { PC: { ip: '192.0.2.10', mask: '255.255.255.128', gw: '192.0.2.1', name: 'pc-atend07' } },
    gerenciavel: ['R1', 'R2', 'PC'],
    configs: {
      ISP: ['hostname ISP-TRANSITO', 'interface Loopback100', ' description Bloco do parceiro de pagamentos (simulado)', ' ip address 203.0.113.10 255.255.255.0', 'interface GigabitEthernet0/0', ' description Cliente Cooperativa Agro Sul', ' ip address 198.51.100.1 255.255.255.252', ' no shutdown',
        'router bgp 65000', ' bgp router-id 198.51.100.1', ' neighbor 198.51.100.2 remote-as 65010', ' neighbor 198.51.100.2 description COOPERATIVA', ' network 203.0.113.0 mask 255.255.255.0'].join('\n'),
      R1: ['hostname R1-BORDA', 'interface Loopback0', ' ip address 10.255.0.1 255.255.255.255', 'interface GigabitEthernet0/0', ' description Transito AS65000', ' ip address 198.51.100.2 255.255.255.252', ' no shutdown',
        'interface GigabitEthernet0/1', ' description Para R2-NUCLEO', ' ip address 10.30.12.1 255.255.255.252', ' no shutdown',
        'ip route 192.0.2.0 255.255.255.0 Null0',
        'router ospf 1', ' router-id 10.255.0.1', ' network 10.30.12.0 0.0.0.3 area 0', ' network 10.255.0.1 0.0.0.0 area 0',
        'router bgp 65010', ' bgp router-id 10.255.0.1', ' neighbor 198.51.100.1 remote-as 65000', ' neighbor 198.51.100.1 description TRANSITO', ' neighbor 10.30.12.2 remote-as 65010', ' neighbor 10.30.12.2 description R2-NUCLEO', ' network 192.0.2.0 mask 255.255.255.0'].join('\n'),
      R2: ['hostname R2-NUCLEO', 'interface Loopback0', ' ip address 10.255.0.2 255.255.255.255', 'interface GigabitEthernet0/0', ' description Para R1-BORDA', ' ip address 10.30.12.2 255.255.255.252', ' no shutdown',
        'interface GigabitEthernet0/1', ' description Rede de usuarios', ' ip address 192.0.2.1 255.255.255.128', ' no shutdown',
        'router ospf 1', ' router-id 10.255.0.2', ' passive-interface GigabitEthernet0/1', ' network 10.30.12.0 0.0.0.3 area 0', ' network 192.0.2.0 0.0.0.127 area 0', ' network 10.255.0.2 0.0.0.0 area 0',
        'router bgp 65010', ' bgp router-id 10.255.0.2', ' neighbor 10.30.12.1 remote-as 65010', ' neighbor 10.30.12.1 description R1-BORDA'].join('\n')
    },
    /* troca do R2 há ~9 h (ver histórico): a adjacência OSPF R1–R2 ficou FULL às 9 h 27 min atrás e a sessão iBGP subiu 2 min depois */
    envelhecer: [{ re: /^ospf\|R1:GigabitEthernet0\/1\|R2:/, secs: 9 * 3600 + 1620 + 14 }, { re: /bgp\|R2|bgp\|R1\|10\.30/, secs: 9 * 3600 + 1500 }, { re: /./, secs: 12 * 86400 }],
    historico: [
      { dev: 'R1', ago: 9 * 3600 + 1900, text: '%BGP-5-ADJCHANGE: neighbor 10.30.12.2 Down Peer closed the session' },
      { dev: 'R1', ago: 9 * 3600 + 1890, text: '%OSPF-5-ADJCHG: Process 1, Nbr 10.255.0.2 on GigabitEthernet0/1 from FULL to DOWN, Neighbor Down: Interface down or detached' },
      { dev: 'R1', ago: 9 * 3600 + 1620, text: '%OSPF-5-ADJCHG: Process 1, Nbr 10.255.0.2 on GigabitEthernet0/1 from LOADING to FULL, Loading Done' },
      { dev: 'R2', ago: 9 * 3600 + 1620, text: '%OSPF-5-ADJCHG: Process 1, Nbr 10.255.0.1 on GigabitEthernet0/0 from LOADING to FULL, Loading Done' },
      { dev: 'R2', ago: 9 * 3600 + 1560, text: '%SYS-5-CONFIG_I: Configured from console by netops on console' },
      { dev: 'R1', ago: 9 * 3600 + 1500, text: '%BGP-5-ADJCHANGE: neighbor 10.30.12.2 Up' },
      { dev: 'R2', ago: 9 * 3600 + 1500, text: '%BGP-5-ADJCHANGE: neighbor 10.30.12.1 Up' }
    ],
    sondas: [{ id: 'p1', label: 'Portal do parceiro (203.0.113.10) a partir dos usuários', from: 'PC', to: '203.0.113.10' }, { id: 'p2', label: 'Portal do parceiro a partir da borda (R1)', from: 'R1', to: '203.0.113.10' }, { id: 'p3', label: 'Borda (10.255.0.1) a partir dos usuários', from: 'PC', to: '10.255.0.1' }],
    alvoTeste: { estadoDe: ['R2'], de: ['PC', 'R2'], para: ['203.0.113.10'], show: /^show (ip bgp|ip route)/ },
    evidencias: [
      { id: 'e-sess', label: 'As sessões BGP (eBGP e iBGP) estão Established e trocando prefixos', peso: 2, chave: true, devs: ['R1', 'R2'], cmd: /^show ip bgp (summary|neighbors)/, out: /\s\d+\s*$|BGP state = Established/m },
      { id: 'e-borda', label: 'R1-BORDA tem o prefixo 203.0.113.0/24 válido e melhor (*>)', peso: 2, chave: true, devs: ['R1'], cmd: /^show ip (bgp|route)/, out: /\*>\s+203\.0\.113\.0|B\s+203\.0\.113\.0/ },
      { id: 'e-nh', label: 'Em R2, o prefixo chega com next-hop 198.51.100.1 e não é instalado (inaccessible / sem ">")', peso: 4, chave: true, devs: ['R2'], cmd: /^show ip bgp/, out: /198\.51\.100\.1 \(inaccessible\)|\*\s+i\s*203\.0\.113\.0|\* i\s*203\.0\.113\.0/ },
      { id: 'e-rib', label: 'R2 não tem rota para o next-hop 198.51.100.1 (enlace do provedor não está no IGP)', peso: 3, chave: true, devs: ['R2'], cmd: /^show ip route/, fn: function (e) { return /198\.51\.100\.1/.test(e.canon) ? /not in table|% Network not in table/.test(e.out) : (!/198\.51\.100/.test(e.out) && !/203\.0\.113/.test(e.out) && /10\.30\.12\.0/.test(e.out)); } },
      { id: 'e-cfg', label: 'A configuração de R1 não tem next-hop-self para o vizinho iBGP', peso: 2, chave: false, devs: ['R1'], cmd: /^show running-config/, fn: function (e) { return /neighbor 10\.30\.12\.2 remote-as 65010/.test(e.out) && !/next-hop-self/.test(e.out); } },
      { id: 'e-ping', label: 'Sintoma: o PC não alcança o portal; R1 alcança', peso: 1, chave: false, devs: ['PC', 'R2', 'R1'], act: function (a) { return a && (a.kind === 'ping' || a.kind === 'traceroute') && a.target === '203.0.113.10'; } },
      { id: 'e-ospf', label: 'OSPF entre R1 e R2 está FULL (IGP funcionando)', peso: 1, chave: false, devs: ['R1', 'R2'], cmd: /^show ip ospf neighbor/, out: /FULL/ }
    ],
    hipoteses: [
      { id: 'h-sessao', g: 'g-bgp-sessao', txt: 'A sessão iBGP R1–R2 caiu na troca do roteador', certa: false, refuta: ['e-sess'] },
      { id: 'h-isp', g: 'g-bgp-anuncio', txt: 'O provedor não está anunciando o prefixo do parceiro', certa: false, refuta: ['e-borda'] },
      { id: 'h-nh', g: 'g-bgp-nh', txt: 'R2 recebe o prefixo, mas o next-hop (endereço do provedor) é inalcançável para ele', certa: true, apoia: ['e-nh', 'e-rib', 'e-cfg'] },
      { id: 'h-ospf', g: 'g-ospf-params', txt: 'A adjacência OSPF R1–R2 não está FULL', certa: false, refuta: ['e-ospf', 'e-sess'] },
      { id: 'h-retorno', g: 'g-retorno', txt: 'O provedor não tem rota de volta para a rede dos usuários', certa: false, refuta: ['e-nh'] },
      { id: 'h-filtro', g: 'g-filtro', txt: 'Uma política (route-map/prefix-list) filtra o prefixo na entrada de R2', certa: false, refuta: ['e-nh'] }
    ],
    diagnosticos: [
      { id: 'd-nh', txt: 'R1 repassa a R2 (iBGP) a rota do parceiro com o next-hop original do provedor (198.51.100.1), sem next-hop-self. O enlace do provedor não está no OSPF, então R2 não resolve esse next-hop: a rota fica "inaccessible", não é a melhor e não entra na tabela de rotas.', certo: true },
      { id: 'd-sessao', txt: 'A sessão iBGP não se estabeleceu depois da troca do roteador.', certo: false, porque: 'As duas sessões estão Established e R2 recebe o prefixo — o problema é a validade da rota recebida.' },
      { id: 'd-filtro', txt: 'Um filtro de entrada em R2 descarta o prefixo do parceiro.', certo: false, porque: 'O prefixo aparece na tabela BGP de R2 (foi aceito); ele só não é instalado por causa do next-hop.' },
      { id: 'd-retorno', txt: 'Falta rota de retorno no provedor para 192.0.2.0/24.', certo: false, porque: 'R1 anuncia 192.0.2.0/24 ao provedor; o pacote nem sai de R2, que não tem rota para 203.0.113.0/24.' },
      { id: 'd-default', txt: 'Falta uma rota padrão estática em R2.', certo: false, porque: 'Uma rota padrão mascararia o sintoma, mas o projeto é aprender as rotas externas por BGP. A causa é o next-hop inalcançável.' }
    ],
    dicas: [
      'Siga o pacote: o PC entrega ao gateway (R2). R2 tem rota para 203.0.113.10? E R1 tem?',
      'Se R1 tem e R2 não, compare a tabela BGP dos dois para 203.0.113.0/24. A rota está lá? Ela é a melhor (">")? Qual é o next-hop?',
      'Em iBGP o next-hop aprendido via eBGP é repassado sem alteração. R2 sabe chegar a esse next-hop ("show ip route <next-hop>")? Quem deveria mudar isso?'
    ],
    mudancas: [
      { cls: 'fix', label: 'Configurou "neighbor 10.30.12.2 next-hop-self" em R1-BORDA (prática recomendada em iBGP)', test: function (d) { return d.dev === 'R1' && /^bgp\.nbrs\.10\.30\.12\.2\.nhs$/.test(d.path.join('.')) && d.to === true; } },
      { cls: 'fix', label: 'Anunciou o enlace do provedor no OSPF como interface passiva: alternativa válida para tornar o next-hop alcançável', test: function (d, lab) { return d.dev === 'R1' && d.path.join('.') === 'ospf.nets' && JSON.stringify(d.to || []).indexOf('198.51.100.') >= 0 && !!lab && (lab.devices.R1.cfg.ospf.passive.indexOf('GigabitEthernet0/0') >= 0 || lab.devices.R1.cfg.ospf.passiveAll); } },
      { cls: 'workaround', label: 'Anunciou o enlace do provedor no OSPF SEM passive-interface: funciona, mas envia hellos OSPF para fora da organização', test: function (d, lab) { return d.dev === 'R1' && d.path.join('.') === 'ospf.nets' && JSON.stringify(d.to || []).indexOf('198.51.100.') >= 0 && !!lab && !(lab.devices.R1.cfg.ospf.passive.indexOf('GigabitEthernet0/0') >= 0 || lab.devices.R1.cfg.ospf.passiveAll); } },
      { cls: 'hygiene', label: 'Tornou a Gi0/0 de R1 passiva no OSPF (sem efeito no incidente; boa prática se o enlace estiver no OSPF)', test: function (d) { return d.dev === 'R1' && /^ospf\.passive/.test(d.path.join('.')); } },
      { cls: 'workaround', label: 'Rota padrão estática em R2: o ping volta, mas a decisão deixa de ser do BGP (esconde a causa e quebra a escolha de caminho quando houver um segundo provedor)', test: function (d) { return d.dev === 'R2' && d.path.join('.') === 'statics' && (d.to || []).some(function (r) { return r.len === 0; }); } },
      { cls: 'fixalt', label: 'Rota estática em R2 para o enlace do provedor: torna o next-hop alcançável (a Cisco cita essa opção), mas cria dependência manual; next-hop-self ou o IGP são preferíveis', test: function (d) { return d.dev === 'R2' && d.path.join('.') === 'statics' && (d.to || []).some(function (r) { return r.len > 0 && S.inNet('198.51.100.1', S.ip2n(r.ip), r.len); }); } }
    ],
    raiz: [{ id: 'r-best', label: 'Em R2, o prefixo 203.0.113.0/24 é válido e o melhor caminho BGP', test: function (lab) { return bgpBest(lab, 'R2', pfxKey('203.0.113.0', 24)); } },
      { id: 'r-rib', label: 'R2 aprende 203.0.113.0/24 por BGP', test: function (lab) { var r = S.ribLookup(lab, 'R2', '203.0.113.10'); return !!r && r.proto === 'B' && r.l === 24; } }],
    servico: [{ id: 's-portal', label: 'Usuários alcançam o portal do parceiro (ida e volta)', test: function (lab) { return reach(lab, 'PC', '203.0.113.10'); } }],
    protecao: [{ id: 'p-ebgp', label: 'Sessão eBGP com o provedor continua Established', test: function (lab) { return bgpEst(lab, 'R1', '198.51.100.1'); } },
      { id: 'p-anuncio', label: 'O provedor continua recebendo 192.0.2.0/24 da cooperativa', test: function (lab) { return bgpBest(lab, 'ISP', pfxKey('192.0.2.0', 24)); } },
      { id: 'p-ibgp', label: 'Sessão iBGP R1–R2 continua Established', test: function (lab) { return bgpEst(lab, 'R2', '10.30.12.1'); } },
      { id: 'p-ospf', label: 'OSPF R1–R2 continua FULL', test: function (lab) { return nbrState(lab, 'R2', '10.255.0.1') === 'FULL'; } },
      { id: 'p-isp', label: 'A configuração do provedor não foi alterada (equipamento de terceiro)', test: function (lab, ini) { return !ini || JSON.stringify(lab.devices.ISP.cfg) === JSON.stringify(ini.ISP); } }],
    docChave: /next.?hop/i,
    diagAval: { devs: ['R1'], parcial: ['R2'], cats: ['bgp'], chave: /next.?hop|pr[oó]ximo salto/i },
    resolucao: [
      'O que aconteceu: ao refazer a configuração "a partir do modelo padrão" na troca do núcleo, o "neighbor 10.30.12.2 next-hop-self" que existia em R1-BORDA não foi reaplicado (o modelo antigo tinha essa linha no lado da borda e ninguém conferiu). A sessão iBGP voltou normalmente.',
      'Regra do BGP: em iBGP o atributo NEXT_HOP aprendido de um vizinho eBGP é repassado sem alteração. R2 recebe 203.0.113.0/24 com next-hop 198.51.100.1 (o endereço do provedor). O enlace 198.51.100.0/30 não está no OSPF, então R2 não tem rota para esse next-hop.',
      'Consequência: R2 marca o caminho como "inaccessible", ele não é elegível como melhor caminho e não vai para a tabela de rotas. O PC entrega ao gateway (R2), que não tem rota: "Destination Net Unreachable" (U.U.U no IOS).',
      'Caminhos válidos de investigação: "show ip route 203.0.113.10" em R2 e R1; "show ip bgp 203.0.113.0" em R2 (mostra o next-hop inaccessible); "show ip bgp summary" para descartar sessão; "show ip route 198.51.100.1" em R2.',
      'Correção recomendada: em R1, "router bgp 65010" → "neighbor 10.30.12.2 next-hop-self". Alternativa válida: incluir 198.51.100.0/30 no OSPF com a Gi0/0 passiva. Valide em R2 ("*>i" para 203.0.113.0/24 e rota B na tabela) e com ping do PC. Salve a configuração.',
      'Uma rota estática em R2 para 198.51.100.0/30 também torna o next-hop alcançável (a documentação da Cisco cita essa opção), mas é manutenção manual que ninguém lembra na próxima troca de equipamento. Já a rota padrão estática não deve ser a solução: ela esconde o problema e tira do BGP a escolha do caminho quando houver um segundo provedor. Mudanças no equipamento do provedor estão fora da sua gestão.'
    ],
    referencias: ['ref-bgp-nh', 'ref-bgp-best', 'ref-rfc4271', 'ref-rfc6996']
  };

  var LIST = [I1, I2, I3];

  /* ---------- catálogo geral de hipóteses (modo avaliação): cobre as tecnologias de TODOS os incidentes, para não antecipar a do chamado ---------- */
  var HIPOTESES = [
    { id: 'g-fisico', txt: 'Falha física, interface desligada ou enlace inativo no caminho' },
    { id: 'g-enderecamento', txt: 'Endereço IP, máscara ou gateway padrão incorretos em algum ponto do caminho' },
    { id: 'g-porta-vlan', txt: 'Porta de acesso configurada na VLAN errada' },
    { id: 'g-vlan-inexistente', txt: 'VLAN inexistente ou inativa em algum switch' },
    { id: 'g-tronco', txt: 'Um tronco 802.1Q não transporta a VLAN afetada' },
    { id: 'g-nativa', txt: 'Native VLAN divergente entre as pontas de um tronco' },
    { id: 'g-svi', txt: 'Interface de gateway da VLAN (SVI) desligada ou sem endereço' },
    { id: 'g-intervlan', txt: 'Falta roteamento entre VLANs (ip routing desabilitado)' },
    { id: 'g-ospf-params', txt: 'Vizinhança OSPF não forma ou não está FULL por parâmetro incompatível (área, timers, tipo de rede, sub-rede)' },
    { id: 'g-ospf-mtu', txt: 'Vizinhança OSPF trava na troca do banco de dados por MTU diferente entre as pontas' },
    { id: 'g-rid', txt: 'Router-ID duplicado' },
    { id: 'g-custo', txt: 'Custo ou métrica levando o tráfego por um caminho inadequado' },
    { id: 'g-bgp-sessao', txt: 'Sessão BGP não estabelecida' },
    { id: 'g-bgp-anuncio', txt: 'Prefixo de destino não anunciado pelo vizinho ou pelo provedor' },
    { id: 'g-bgp-nh', txt: 'Rota BGP recebida, mas com next-hop inalcançável' },
    { id: 'g-filtro', txt: 'Política ou filtro descartando rotas ou tráfego' },
    { id: 'g-retorno', txt: 'Falta rota de retorno para a origem' },
    { id: 'g-servidor', txt: 'Problema no próprio servidor ou aplicação de destino' }
  ];
  var CATEGORIAS = [
    ['fisica', 'Camada física ou interface desligada'], ['vlan', 'VLAN ou porta de acesso'], ['tronco', 'Tronco 802.1Q'], ['enderecamento', 'Endereçamento IP, máscara ou gateway'],
    ['estatica', 'Roteamento estático'], ['ospf', 'OSPF'], ['bgp', 'BGP'], ['mtu', 'MTU / tamanho de pacote'], ['servidor', 'Servidor ou aplicação'], ['outro', 'Outra']
  ];
  /* textos do modo avaliação: sem área, protocolo ou pistas da mudança */
  function neutral(def) {
    return { contexto: def.contextoNeutro || def.contexto, descricao: def.descricaoNeutra || def.chamado.descricao, role: function (id) { var x = def.devices.filter(function (d) { return d.id === id; })[0]; return x ? (x.roleNeutro || x.role) : ''; } };
  }

  /* ---------- referências (fontes oficiais; usadas para conferir o comportamento simulado) ---------- */
  var REFERENCIAS = {
    'ref-ospf-exstart': { t: 'Cisco — Why Are OSPF Neighbors Stuck in Exstart/Exchange State? (Doc ID 13684): MTU diferente, quem fica em EXSTART/EXCHANGE, mtu-ignore', u: 'https://www.cisco.com/c/en/us/support/docs/ip/open-shortest-path-first-ospf/13684-12.html' },
    'ref-ospf-nbr': { t: 'Cisco — Understand OSPF Neighbor States (Doc ID 13685)', u: 'https://www.cisco.com/c/en/us/support/docs/ip/open-shortest-path-first-ospf/13685-13.html' },
    'ref-ospf-show': { t: 'Cisco — Understand show ip ospf neighbor Command Output (Doc ID 13688)', u: 'https://www.cisco.com/c/en/us/support/docs/ip/open-shortest-path-first-ospf/13688-16.html' },
    'ref-rfc2328': { t: 'RFC 2328 — OSPF Version 2 (seção 10.6: recebimento de Database Description e o campo Interface MTU)', u: 'https://www.rfc-editor.org/rfc/rfc2328#section-10.6' },
    'ref-trunk': { t: 'Cisco Community (documento técnico) — How to define the VLANs allowed on a trunk link (add/remove; listas iguais nas duas pontas)', u: 'https://community.cisco.com/t5/networking-knowledge-base/how-to-define-the-vlans-allowed-on-a-trunk-link/ta-p/3131083' },
    'ref-native': { t: 'Cisco Community (documento técnico) — Frequent %CDP-4-NATIVE_VLAN_MISMATCH syslog messages', u: 'https://community.cisco.com/t5/networking-documents/frequent-cdp-4-nvlanmismatch-or-cdp-4-native-vlan-mismatch/tac-p/3130901' },
    'ref-bgp-nh': { t: 'Cisco — Troubleshoot Border Gateway Protocol Basics (Doc ID 218027): next-hop "inaccessible", IGP, estática ou next-hop-self', u: 'https://www.cisco.com/c/en/us/support/docs/ip/border-gateway-protocol-bgp/218027-troubleshoot-border-gateway-protocol-bas.html' },
    'ref-bgp-best': { t: 'Cisco — BGP Best Path Selection Algorithm (Doc ID 13753): caminhos com NEXT_HOP inacessível são ignorados', u: 'https://www.cisco.com/c/en/us/support/docs/ip/border-gateway-protocol-bgp/13753-25.html' },
    'ref-rfc4271': { t: 'RFC 4271 — BGP-4 (seção 5.1.3: NEXT_HOP)', u: 'https://www.rfc-editor.org/rfc/rfc4271#section-5.1.3' },
    'ref-rfc5737': { t: 'RFC 5737 — blocos de endereços para documentação (192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24)', u: 'https://www.rfc-editor.org/rfc/rfc5737' },
    'ref-rfc6996': { t: 'RFC 6996 — ASNs privados (64512–65534)', u: 'https://www.rfc-editor.org/rfc/rfc6996' }
  };

  /* ---------- limites declarados da simulação ---------- */
  var SIM_LIMITES = [
    'É uma simulação educacional inspirada no Cisco IOS 15.x (IOSv / vIOS-L2). Não é um IOS completo: só um subconjunto de comandos existe; o restante responde como comando inválido.',
    'Formatos de saída seguem a documentação pública da Cisco quando disponível, mas podem diferir em colunas, contadores e mensagens de versões reais.',
    'O tempo é simulado: cada comando avança alguns segundos. Convergência do OSPF (~14 s) e do BGP (~6 s) é encurtada para fins didáticos.',
    'OSPF: uma área e um processo por equipamento; sem autenticação, LSAs detalhados, áreas stub/NSSA ou redistribuição. Condições de vizinhança simuladas: sub-rede, área, timers, router-ID, tipo de rede e MTU.',
    'BGP: sessões entre endereços diretamente conectados (sem update-source/multihop), seleção de melhor caminho simplificada (weight, local-pref, origem local, AS_PATH, eBGP > iBGP, router-ID), sem route-maps, prefix-lists, comunidades ou políticas.',
    'Switching: VLANs, portas de acesso, troncos 802.1Q (lista de VLANs permitidas e native VLAN), SVIs e tabela MAC derivada. Sem STP, VTP, DTP real, EtherChannel, port-security ou vazamento de tráfego pela native VLAN.',
    'Sem ACLs, NAT, QoS, IPv6, HSRP/VRRP e sem perda de pacotes aleatória. Ping e traceroute seguem a tabela de rotas e conferem o caminho de volta.',
    'Os hosts têm um terminal Linux mínimo (ping, traceroute, ip addr, ip route) e só para leitura: alterar endereço ou rota do host responde "Operation not permitted".',
    'Sem STP: num tronco com native VLAN divergente, um switch real também registraria %SPANTREE-2-BLOCK_PVID_* e bloquearia só as VLANs nativas envolvidas; aqui aparece apenas o aviso do CDP.',
    'OSPF com MTU divergente: as mensagens "Too many retransmissions" e "Ignore timer expired" seguem a cadência documentada pela Cisco, mas durante a janela de espera a tabela de vizinhos continua mostrando EXSTART/EXCHANGE.',
    'O buffer de logs guarda o histórico do cenário e os últimos minutos de mensagens periódicas; um buffer real (4096 bytes por padrão) descartaria as mensagens mais antigas.',
    'O atendimento em andamento é salvo neste navegador (registro das suas ações) e pode ser retomado depois. Ele não sincroniza entre abas, aparelhos ou navegadores; limpar os dados do site apaga o atendimento.'
  ];

  /* ---------- montagem ---------- */
  function get(id) { for (var i = 0; i < LIST.length; i++) if (LIST[i].id === id) return LIST[i]; return null; }
  function build(def) {
    if (typeof def === 'string') def = get(def);
    var lab = S.createLab({ id: def.id, title: def.titulo, epoch: def.epoch, devices: def.devices.map(function (d) { return { id: d.id, kind: d.kind, hostname: d.label, label: d.label, role: d.role, platform: d.platform, ifaces: d.ifaces, pos: d.pos }; }), links: def.links });
    var errs = [];
    Object.keys(def.configs).forEach(function (id) { errs = errs.concat(CLI.applyConfig(lab, id, def.configs[id])); });
    Object.keys(def.hosts || {}).forEach(function (id) {
      var h = def.hosts[id], d = lab.devices[id], n = d.cfg.order[0]; d.cfg.ifaces[n].ip = { a: h.ip, m: h.mask }; d.cfg.ifaces[n].shutdown = false; d.cfg.defaultGw = h.gw; d.cfg.hostname = h.name || d.cfg.hostname;
    });
    lab.order.forEach(function (id) { lab.devices[id].startup = S.clone(lab.devices[id].cfg); });
    lab.logs = []; S.settle(lab); lab.logs = [];
    /* envelhece: o estado atual existe "há horas/dias" (regras em ordem; a primeira que casar vale) */
    var keys = Object.keys(lab.since), done = {};
    (def.envelhecer || []).forEach(function (rule) { keys.forEach(function (k) { if (!done[k] && rule.re.test(k)) { lab.since[k] -= rule.secs; done[k] = 1; } }); });
    S.refresh(lab, true);
    (def.historico || []).forEach(function (h) { S.addLog(lab, h.dev, h.text, lab.clock - h.ago, 'hist'); });
    S.backfill(lab, def.preencherLogs || 600);
    lab.errs = errs; lab.initial = S.snapshotCfg(lab); lab.initialSince = S.clone(lab.since);
    return lab;
  }

  return { list: LIST, get: get, build: build, HIPOTESES: HIPOTESES, CATEGORIAS: CATEGORIAS, neutral: neutral, reach: reach, nbrState: nbrState, bgpBest: bgpBest, bgpEst: bgpEst, REFERENCIAS: REFERENCIAS, SIM_LIMITES: SIM_LIMITES };
});
