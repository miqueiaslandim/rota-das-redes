/* Rota das Redes — laboratórios guiados. Funcionam no Cisco Modeling Labs Free (IOL e IOL-L2) ou Packet Tracer.
   Os nomes das interfaces mudam de plataforma para plataforma (Gi0/0, Et0/0...): ajuste ao seu simulador. */
window.LABS = [
  {
    id: 'lab1', lv: 1, title: 'Primeiro acesso e hardening básico', mins: 30, tool: 'CML-Free ou Packet Tracer', stations: 'Fundamentos · Primeiro contato com o IOS',
    goal: 'Configurar nome, senhas, banner e acesso remoto por SSH versão 2 em um roteador, e salvar a configuração.',
    topo: 'PC1 ──── R1\n    10.0.0.10   Gi0/0 10.0.0.1/24',
    steps: [
      { h: 'Nome, banner e DNS lookup', dev: 'R1', cfg: 'enable\nconfigure terminal\nhostname R1\nno ip domain-lookup\nbanner motd #Acesso restrito. Atividade monitorada.#' },
      { h: 'Usuário local e senhas', dev: 'R1', cfg: 'username admin privilege 15 secret Admin#2026\nenable secret Enable#2026\nservice password-encryption\nline console 0\n logging synchronous\n exec-timeout 10 0\n login local', note: 'Use secret, nunca password. O secret guarda um hash; o password guarda texto reversível.' },
      { h: 'SSH versão 2', dev: 'R1', cfg: 'ip domain-name lab.local\ncrypto key generate rsa modulus 2048\nip ssh version 2\nline vty 0 4\n login local\n transport input ssh\n exec-timeout 10 0', note: 'A chave RSA precisa de hostname e domain-name definidos antes.' },
      { h: 'IP de gerência e salvar', dev: 'R1', cfg: 'interface GigabitEthernet0/0\n description GERENCIA\n ip address 10.0.0.1 255.255.255.0\n no shutdown\nend\ncopy running-config startup-config' }
    ],
    verify: [
      { cmd: 'show ip interface brief', expect: 'Gi0/0 com 10.0.0.1 e status up/up.' },
      { cmd: 'show ip ssh', expect: 'SSH Enabled - version 2.0.' },
      { cmd: 'show running-config | section line vty', expect: 'login local e transport input ssh nas linhas VTY.' },
      { cmd: 'ssh -l admin 10.0.0.1  (a partir do PC1)', expect: 'Pede a senha do usuário admin e abre o prompt R1#.' }
    ],
    challenge: 'Proteja contra força bruta: login block-for 60 attempts 3 within 30. Erre a senha 3 vezes e confira com show login.'
  },
  {
    id: 'lab2', lv: 1, title: 'VLANs, trunk e roteamento entre VLANs', mins: 45, tool: 'CML-Free ou Packet Tracer', stations: 'Fundamentos · Switching básico',
    goal: 'Separar dois departamentos em VLANs e permitir que se falem por um roteador (router-on-a-stick).',
    topo: 'PC1 (VLAN 10) ──┐\n 10.10.10.10     ├── Gi0/1\n               SW1 ═══ trunk Gi0/0 ═══ R1 (Gi0/0.10 e Gi0/0.20)\n 10.10.20.10     ├── Gi0/2\nPC2 (VLAN 20) ──┘',
    steps: [
      { h: 'VLANs e portas de acesso', dev: 'SW1', cfg: 'vlan 10\n name VENDAS\nvlan 20\n name TI\ninterface GigabitEthernet0/1\n switchport mode access\n switchport access vlan 10\n spanning-tree portfast\ninterface GigabitEthernet0/2\n switchport mode access\n switchport access vlan 20\n spanning-tree portfast' },
      { h: 'Trunk em direção ao roteador', dev: 'SW1', cfg: 'interface GigabitEthernet0/0\n switchport trunk encapsulation dot1q\n switchport mode trunk\n switchport trunk allowed vlan 10,20', note: 'Em plataformas que só suportam 802.1Q, o comando "switchport trunk encapsulation" não existe. Ignore o erro.' },
      { h: 'Subinterfaces no roteador', dev: 'R1', cfg: 'interface GigabitEthernet0/0\n no shutdown\ninterface GigabitEthernet0/0.10\n encapsulation dot1Q 10\n ip address 10.10.10.1 255.255.255.0\ninterface GigabitEthernet0/0.20\n encapsulation dot1Q 20\n ip address 10.10.20.1 255.255.255.0' },
      { h: 'Endereçamento dos PCs', dev: 'PC1 / PC2', cfg: 'PC1: 10.10.10.10/24  gateway 10.10.10.1\nPC2: 10.10.20.10/24  gateway 10.10.20.1' }
    ],
    verify: [
      { cmd: 'show vlan brief', expect: 'Gi0/1 na VLAN 10 e Gi0/2 na VLAN 20.' },
      { cmd: 'show interfaces trunk', expect: 'Gi0/0 em trunking, VLANs 10 e 20 permitidas.' },
      { cmd: 'show ip interface brief (R1)', expect: 'Subinterfaces .10 e .20 em up/up.' },
      { cmd: 'ping 10.10.20.10 (do PC1) e traceroute', expect: 'Ping responde, e o primeiro salto do traceroute é 10.10.10.1.' }
    ],
    challenge: 'Em um dos lados do trunk, mude a native VLAN (switchport trunk native vlan 99). Leia as mensagens de log e explique o que o CDP está avisando.'
  },
  {
    id: 'lab3', lv: 2, title: 'EtherChannel LACP e root bridge', mins: 40, tool: 'CML-Free ou Packet Tracer', stations: 'CCNA · VLANs/EtherChannel · Spanning Tree',
    goal: 'Agregar dois links com LACP, rodar Rapid PVST+ e controlar quem é o root bridge.',
    topo: 'SW1 ══ Gi0/1 ══ Gi0/1 ══ SW2\n    ══ Gi0/2 ══ Gi0/2 ══\n     (Port-channel 1, trunk)',
    steps: [
      { h: 'VLANs e Rapid PVST+ (nos dois switches)', dev: 'SW1 e SW2', cfg: 'spanning-tree mode rapid-pvst\nvlan 10\nvlan 20' },
      { h: 'Canal LACP no SW1 (active)', dev: 'SW1', cfg: 'interface range GigabitEthernet0/1 - 2\n channel-group 1 mode active\ninterface Port-channel1\n switchport trunk encapsulation dot1q\n switchport mode trunk\n switchport trunk allowed vlan 1,10,20', note: 'Configure o trunk no Port-channel: a configuração é herdada pelas portas membro.' },
      { h: 'Canal LACP no SW2 (passive)', dev: 'SW2', cfg: 'interface range GigabitEthernet0/1 - 2\n channel-group 1 mode passive\ninterface Port-channel1\n switchport trunk encapsulation dot1q\n switchport mode trunk\n switchport trunk allowed vlan 1,10,20' },
      { h: 'Definir o root bridge', dev: 'SW1', cfg: 'spanning-tree vlan 1,10,20 root primary\n! Alternativa explícita: spanning-tree vlan 1,10,20 priority 4096' }
    ],
    verify: [
      { cmd: 'show etherchannel summary', expect: 'Po1(SU) com protocolo LACP e Gi0/1(P) Gi0/2(P). S = camada 2, U = em uso, P = no canal.' },
      { cmd: 'show spanning-tree vlan 10', expect: 'No SW1: "This bridge is the root". No SW2: a Po1 aparece como Root port.' },
      { cmd: 'show interfaces trunk', expect: 'Po1 em trunking com as VLANs permitidas.' }
    ],
    challenge: 'No SW2 troque o modo para "on" e observe show etherchannel summary (flags s e I). Depois desligue o SW1 e descubra quem vira root.'
  },
  {
    id: 'lab4', lv: 2, title: 'OSPF de área única com três roteadores', mins: 45, tool: 'CML-Free ou Packet Tracer', stations: 'CCNA · OSPF de área única',
    goal: 'Formar vizinhanças OSPF, anunciar loopbacks e ler a tabela de roteamento.',
    topo: 'R1 ── 10.0.12.0/30 ── R2 ── 10.0.23.0/30 ── R3\nLo0: 1.1.1.1/32       2.2.2.2/32         3.3.3.3/32',
    steps: [
      { h: 'R1', dev: 'R1', cfg: 'interface Loopback0\n ip address 1.1.1.1 255.255.255.255\n ip ospf 1 area 0\ninterface GigabitEthernet0/0\n ip address 10.0.12.1 255.255.255.252\n ip ospf network point-to-point\n ip ospf 1 area 0\n no shutdown\nrouter ospf 1\n router-id 1.1.1.1\n passive-interface default\n no passive-interface GigabitEthernet0/0' },
      { h: 'R2', dev: 'R2', cfg: 'interface Loopback0\n ip address 2.2.2.2 255.255.255.255\n ip ospf 1 area 0\ninterface GigabitEthernet0/0\n ip address 10.0.12.2 255.255.255.252\n ip ospf network point-to-point\n ip ospf 1 area 0\n no shutdown\ninterface GigabitEthernet0/1\n ip address 10.0.23.1 255.255.255.252\n ip ospf network point-to-point\n ip ospf 1 area 0\n no shutdown\nrouter ospf 1\n router-id 2.2.2.2\n passive-interface default\n no passive-interface GigabitEthernet0/0\n no passive-interface GigabitEthernet0/1' },
      { h: 'R3', dev: 'R3', cfg: 'interface Loopback0\n ip address 3.3.3.3 255.255.255.255\n ip ospf 1 area 0\ninterface GigabitEthernet0/0\n ip address 10.0.23.2 255.255.255.252\n ip ospf network point-to-point\n ip ospf 1 area 0\n no shutdown\nrouter ospf 1\n router-id 3.3.3.3\n passive-interface default\n no passive-interface GigabitEthernet0/0' }
    ],
    verify: [
      { cmd: 'show ip ospf neighbor', expect: 'R2 com dois vizinhos em FULL (1.1.1.1 e 3.3.3.3). Em link ponto a ponto não há DR/BDR.' },
      { cmd: 'show ip route ospf (R1)', expect: 'O 2.2.2.2/32 [110/2], O 3.3.3.3/32 [110/3], O 10.0.23.0/30 [110/2]. O custo de uma interface Gigabit é 1 com a reference-bandwidth padrão (100 Mb/s).' },
      { cmd: 'ping 3.3.3.3 source Loopback0 (R1)', expect: '!!!!! (sucesso).' },
      { cmd: 'show ip ospf interface brief', expect: 'As interfaces físicas em Area 0, estado P2P e custo 1. A loopback aparece como LOOP.' }
    ],
    challenge: 'Em R1, configure ip ospf hello-interval 5 só em Gi0/0. A vizinhança cai depois do dead timer de R2? Descubra com debug ip ospf hello (e depois undebug all) e corrija.'
  },
  {
    id: 'lab5', lv: 2, title: 'HSRP com tracking de interface', mins: 40, tool: 'CML-Free ou Packet Tracer', stations: 'CCNA · FHRP',
    goal: 'Criar um gateway virtual redundante e fazer o tráfego migrar quando o uplink do roteador principal cair.',
    topo: '                R1 (10.10.10.2) ── Gi0/1 ── uplink (R3 ou switch)\nPC1 ── SW1 ──┤        IP virtual 10.10.10.254\n                R2 (10.10.10.3) ── Gi0/1 ── uplink',
    steps: [
      { h: 'R1: HSRP principal', dev: 'R1', cfg: 'track 1 interface GigabitEthernet0/1 line-protocol\ninterface GigabitEthernet0/0\n ip address 10.10.10.2 255.255.255.0\n standby version 2\n standby 10 ip 10.10.10.254\n standby 10 priority 110\n standby 10 preempt\n standby 10 track 1 decrement 20\n no shutdown', note: 'Ligue a Gi0/1 a algo que a deixe up/up (outro roteador ou switch).' },
      { h: 'R2: HSRP reserva', dev: 'R2', cfg: 'interface GigabitEthernet0/0\n ip address 10.10.10.3 255.255.255.0\n standby version 2\n standby 10 ip 10.10.10.254\n standby 10 preempt\n no shutdown' },
      { h: 'PC1', dev: 'PC1', cfg: 'IP 10.10.10.10/24  gateway 10.10.10.254' }
    ],
    verify: [
      { cmd: 'show standby brief (R1 e R2)', expect: 'R1: Active, Pri 110. R2: Standby, Pri 100. Virtual IP 10.10.10.254.' },
      { cmd: 'ping 10.10.10.254 -t (do PC1) e, no R1, shutdown na Gi0/1', expect: 'Prioridade do R1 cai para 90 (110 − 20). O R2 assume como Active, porque 100 > 90 e ele tem preempt.' },
      { cmd: 'show standby (R2)', expect: 'State is Active e "Standby router is" apontando para o R1 quando ele voltar.' }
    ],
    challenge: 'Remova o preempt do R2 e repita o teste. Por que o failover pode não acontecer mesmo com a prioridade do R1 menor?'
  },
  {
    id: 'lab6', lv: 2, title: 'PAT na borda com saída para a internet', mins: 30, tool: 'CML-Free ou Packet Tracer', stations: 'CCNA · NAT, PAT, DHCP e DNS',
    goal: 'Traduzir uma rede privada para um único IP público usando PAT (overload).',
    topo: 'PC1 ── R1 ── 203.0.113.0/30 ── R2 (provedor)\n192.168.1.10   Gi0/0 .1 | Gi0/1 .2     Gi0/1 .1    Lo0 8.8.8.8/32',
    steps: [
      { h: 'R1: NAT na borda', dev: 'R1', cfg: 'interface GigabitEthernet0/0\n ip address 192.168.1.1 255.255.255.0\n ip nat inside\n no shutdown\ninterface GigabitEthernet0/1\n ip address 203.0.113.2 255.255.255.252\n ip nat outside\n no shutdown\naccess-list 1 permit 192.168.1.0 0.0.0.255\nip nat inside source list 1 interface GigabitEthernet0/1 overload\nip route 0.0.0.0 0.0.0.0 203.0.113.1' },
      { h: 'R2: simula o provedor', dev: 'R2', cfg: 'interface GigabitEthernet0/1\n ip address 203.0.113.1 255.255.255.252\n no shutdown\ninterface Loopback0\n ip address 8.8.8.8 255.255.255.255', note: 'O R2 não tem rota para 192.168.1.0/24. Só consegue responder porque o R1 traduz para 203.0.113.2.' },
      { h: 'PC1', dev: 'PC1', cfg: 'IP 192.168.1.10/24  gateway 192.168.1.1' }
    ],
    verify: [
      { cmd: 'ping 8.8.8.8 (do PC1)', expect: 'Responde.' },
      { cmd: 'show ip nat translations', expect: 'Linhas com Inside local 192.168.1.10 e Inside global 203.0.113.2, com portas/IDs diferentes por sessão.' },
      { cmd: 'show ip nat statistics', expect: 'Hits aumentando; interfaces inside e outside listadas.' }
    ],
    challenge: 'Remova ip nat outside da Gi0/1 e pingue de novo. Compare hits e misses em show ip nat statistics.'
  },
  {
    id: 'lab7', lv: 2, title: 'ACL estendida protegendo um servidor', mins: 35, tool: 'CML-Free (hosts Linux) ou Packet Tracer', stations: 'CCNA · ACLs e segurança de camada 2',
    goal: 'Permitir apenas HTTP e HTTPS da VLAN 10 até um servidor da VLAN 20, bloqueando o resto do acesso a ele, sem afetar o restante.',
    topo: 'Use a topologia do Lab 2. PC2 (10.10.20.50) faz o papel de servidor.',
    steps: [
      { h: 'Criar a ACL nomeada', dev: 'R1', cfg: 'ip access-list extended PROTEGE-SRV\n permit tcp 10.10.10.0 0.0.0.255 host 10.10.20.50 eq 80\n permit tcp 10.10.10.0 0.0.0.255 host 10.10.20.50 eq 443\n deny ip 10.10.10.0 0.0.0.255 host 10.10.20.50 log\n permit ip any any' },
      { h: 'Aplicar perto da origem', dev: 'R1', cfg: 'interface GigabitEthernet0/0.10\n ip access-group PROTEGE-SRV in', note: 'Estendida perto da origem: o tráfego proibido morre antes de cruzar o roteador.' }
    ],
    verify: [
      { cmd: 'ping 10.10.20.50 (do PC1)', expect: 'Falha (destination unreachable, administratively prohibited).' },
      { cmd: 'curl http://10.10.20.50 (host Linux) ou telnet 10.10.20.50 80', expect: 'Conecta: passa pela regra permit 80.' },
      { cmd: 'show access-lists PROTEGE-SRV', expect: 'O contador do deny sobe a cada ping; o do permit 80 sobe a cada acesso web.' },
      { cmd: 'show logging | include IPACCESSLOGP', expect: 'Mensagens %SEC-6-IPACCESSLOGP do deny com log.' }
    ],
    challenge: 'Mova "permit ip any any" para o início da ACL (use números de sequência). Repita o ping e explique por que passou.'
  },
  {
    id: 'lab8', lv: 3, title: 'OSPF multi-área com sumarização', mins: 60, tool: 'CML-Free ou Packet Tracer', stations: 'ENCOR · OSPF avançado',
    goal: 'Dividir o domínio em duas áreas, anunciar quatro /24 da área 1 e sumarizar no ABR.',
    topo: 'R1 ─ área 1 ─ R2 (ABR) ─ área 0 ─ R3\n10.0.12.0/30        10.0.23.0/30\nLo10-Lo13: 10.1.0.0/24 a 10.1.3.0/24 (em R1)',
    steps: [
      { h: 'R1 (área 1)', dev: 'R1', cfg: 'interface GigabitEthernet0/0\n ip address 10.0.12.1 255.255.255.252\n ip ospf 1 area 1\n no shutdown\ninterface Loopback10\n ip address 10.1.0.1 255.255.255.0\n ip ospf network point-to-point\n ip ospf 1 area 1\ninterface Loopback11\n ip address 10.1.1.1 255.255.255.0\n ip ospf network point-to-point\n ip ospf 1 area 1\ninterface Loopback12\n ip address 10.1.2.1 255.255.255.0\n ip ospf network point-to-point\n ip ospf 1 area 1\ninterface Loopback13\n ip address 10.1.3.1 255.255.255.0\n ip ospf network point-to-point\n ip ospf 1 area 1\nrouter ospf 1\n router-id 1.1.1.1', note: 'Sem ip ospf network point-to-point, a loopback é anunciada como /32, e a sumarização fica menos visível.' },
      { h: 'R2 (ABR) sem sumarização primeiro', dev: 'R2', cfg: 'interface GigabitEthernet0/0\n ip address 10.0.12.2 255.255.255.252\n ip ospf 1 area 1\n no shutdown\ninterface GigabitEthernet0/1\n ip address 10.0.23.1 255.255.255.252\n ip ospf 1 area 0\n no shutdown\nrouter ospf 1\n router-id 2.2.2.2' },
      { h: 'R3 (área 0)', dev: 'R3', cfg: 'interface GigabitEthernet0/0\n ip address 10.0.23.2 255.255.255.252\n ip ospf 1 area 0\n no shutdown\nrouter ospf 1\n router-id 3.3.3.3' },
      { h: 'Agora sumarize no ABR', dev: 'R2', cfg: 'router ospf 1\n area 1 range 10.1.0.0 255.255.252.0' }
    ],
    verify: [
      { cmd: 'show ip route ospf (R3) ANTES da sumarização', expect: 'Quatro rotas O IA /24 (10.1.0.0 a 10.1.3.0).' },
      { cmd: 'show ip route ospf (R3) DEPOIS', expect: 'Uma única rota O IA 10.1.0.0/22.' },
      { cmd: 'show ip route 10.1.0.0 255.255.252.0 (R2)', expect: 'No ABR, o sumário aponta para Null0 (rota de descarte, protege contra loops).' },
      { cmd: 'show ip ospf database summary (R3)', expect: 'Apenas um LSA tipo 3 para 10.1.0.0 vindo do ABR 2.2.2.2.' }
    ],
    challenge: 'Remova a Loopback13. A rota sumarizada continua anunciada? Explique por quê e o que isso diz sobre a sumarização (buracos negros).'
  },
  {
    id: 'lab9', lv: 3, title: 'eBGP entre dois AS e policy-based routing', mins: 60, tool: 'CML-Free ou Packet Tracer', stations: 'ENCOR · eBGP e PBR',
    goal: 'Estabelecer uma sessão eBGP e, depois, forçar o tráfego web por um segundo link com PBR.',
    topo: 'AS 65001: R1 ═ 172.16.12.0/30 (Gi0/0) ═ R2 : AS 65002\n         ═ 172.16.21.0/30 (Gi0/1) ═\nR1 Gi0/2: 10.10.10.1/24 (LAN)   R1 Lo0 1.1.1.1/32   R2 Lo0 2.2.2.2/32',
    steps: [
      { h: 'R1', dev: 'R1', cfg: 'interface Loopback0\n ip address 1.1.1.1 255.255.255.255\ninterface GigabitEthernet0/0\n ip address 172.16.12.1 255.255.255.252\n no shutdown\ninterface GigabitEthernet0/1\n ip address 172.16.21.1 255.255.255.252\n no shutdown\ninterface GigabitEthernet0/2\n ip address 10.10.10.1 255.255.255.0\n no shutdown\nrouter bgp 65001\n bgp router-id 1.1.1.1\n neighbor 172.16.12.2 remote-as 65002\n address-family ipv4\n  network 1.1.1.1 mask 255.255.255.255\n  network 10.10.10.0 mask 255.255.255.0\n  neighbor 172.16.12.2 activate', note: 'Para o 10.10.10.0/24 ser anunciado, ele precisa estar na tabela de rotas: a Gi0/2 tem de estar up/up (conecte um host ou troque por uma loopback).' },
      { h: 'R2', dev: 'R2', cfg: 'interface Loopback0\n ip address 2.2.2.2 255.255.255.255\ninterface GigabitEthernet0/0\n ip address 172.16.12.2 255.255.255.252\n no shutdown\ninterface GigabitEthernet0/1\n ip address 172.16.21.2 255.255.255.252\n no shutdown\nrouter bgp 65002\n bgp router-id 2.2.2.2\n neighbor 172.16.12.1 remote-as 65001\n address-family ipv4\n  network 2.2.2.2 mask 255.255.255.255\n  neighbor 172.16.12.1 activate' },
      { h: 'Desafio PBR: web pelo segundo link', dev: 'R1', cfg: 'ip access-list extended TRAFEGO-WEB\n permit tcp 10.10.10.0 0.0.0.255 any eq 80\nroute-map PBR-WEB permit 10\n match ip address TRAFEGO-WEB\n set ip next-hop 172.16.21.2\ninterface GigabitEthernet0/2\n ip policy route-map PBR-WEB', note: 'A rota que o BGP aprendeu aponta para 172.16.12.2. O PBR sobrepõe isso apenas para o tráfego que casar com a ACL.' }
    ],
    verify: [
      { cmd: 'show ip bgp summary', expect: 'Vizinho em estado numérico (State/PfxRcd = 1 no R1, 2 no R2). Se ficar em Active ou Idle, a sessão não subiu.' },
      { cmd: 'show ip route bgp (R1)', expect: 'B 2.2.2.2/32 [20/0] via 172.16.12.2. AD 20 = eBGP.' },
      { cmd: 'show ip bgp', expect: '*> nas rotas aprendidas: * válida, > melhor caminho.' },
      { cmd: 'show route-map PBR-WEB (R1) após telnet 2.2.2.2 80 de um host da LAN', expect: 'Policy routing matches: o contador de pacotes sobe.' }
    ],
    challenge: 'Faça o peering entre as loopbacks (neighbor 2.2.2.2). Veja a sessão ficar em Active e corrija com update-source Loopback0 e ebgp-multihop 2 nos dois lados. Como a sessão ainda não existe, o BGP não pode ensinar o caminho até as loopbacks: use rotas estáticas para elas.'
  },
  {
    id: 'lab10', lv: 3, title: 'RESTCONF com Python e applet EEM', mins: 60, tool: 'DevNet Sandbox ou imagem IOS XE (CSR/Catalyst 8000v)', stations: 'ENCOR · Automação e IA',
    goal: 'Ler as interfaces de um roteador via API RESTCONF com Python e criar um applet EEM que reage a um evento de syslog.',
    topo: 'Seu computador (Python) ──HTTPS──► roteador IOS XE (RESTCONF)\nO IOL do CML-Free não tem RESTCONF. Use um sandbox do DevNet com IOS XE ou uma imagem IOS XE sua.',
    steps: [
      { h: 'Habilitar RESTCONF no roteador', dev: 'Roteador IOS XE', cfg: 'username admin privilege 15 secret Admin#2026\nip http secure-server\nip http authentication local\nrestconf', note: 'Em um sandbox do DevNet isso já vem pronto. Use as credenciais mostradas na página da reserva.' },
      { h: 'Script Python: listar interfaces', dev: 'Seu computador', cfg: 'import requests\n\nrequests.packages.urllib3.disable_warnings()  # só em laboratório\nHOST = "10.10.10.1"\nAUTH = ("admin", "Admin#2026")\nHEAD = {"Accept": "application/yang-data+json"}\n\nurl = f"https://{HOST}/restconf/data/ietf-interfaces:interfaces"\nr = requests.get(url, auth=AUTH, headers=HEAD, verify=False)\nprint(r.status_code)\n\nfor i in r.json()["ietf-interfaces:interfaces"]["interface"]:\n    print(i["name"], i.get("enabled"))', note: 'verify=False só é aceitável em laboratório. Em produção, valide o certificado.' },
      { h: 'Applet EEM: reagir a uma interface que caiu', dev: 'Roteador IOS XE', cfg: 'event manager applet ALERTA-GI1\n event syslog pattern "Interface GigabitEthernet1, changed state to down"\n action 1.0 syslog priority warnings msg "EEM: GigabitEthernet1 caiu"' }
    ],
    verify: [
      { cmd: 'show platform software yang-management process', expect: 'Processos de gerência (como nginx) em Running.' },
      { cmd: 'python script.py', expect: 'Primeira linha: 200. Em seguida, uma linha por interface com True ou False.' },
      { cmd: 'Derrube e suba a interface; depois show logging | include HA_EM', expect: 'Uma linha %HA_EM-4-LOG com o texto do applet.' },
      { cmd: 'show event manager policy registered', expect: 'O applet ALERTA-GI1 listado como registrado.' }
    ],
    challenge: 'Altere a description de uma interface por PATCH: envie {"ietf-interfaces:interface": {"name": "GigabitEthernet2", "description": "via-restconf"}} para .../interface=GigabitEthernet2 com Content-Type application/yang-data+json. Espere HTTP 204 e confira no show run.'
  }
];

/* Pergunta de verificação de cada laboratório: responder certo marca o lab como concluído (opts[0] é a correta). */
(function () {
  'use strict';
  var C = {
    lab1: { q: 'No fim do lab, show ip ssh mostra "SSH Enabled - version 2.0", mas o ssh do PC1 é recusado. O que você confere primeiro nas linhas VTY?',
      opts: ['Se estão com login local e transport input ssh, e se o usuário admin existe', 'Se a interface Gi0/0 está com a velocidade em auto, pois isso bloqueia o SSH', 'Se o banner motd tem mais de uma linha, o que impede a negociação das chaves', 'Se o enable secret está igual ao da senha da console, pois o SSH exige o mesmo valor'],
      why: 'O SSH só aceita a conexão se o VTY estiver com login local (ou AAA) e permitir SSH. O usuário precisa existir no banco local. Já a versão do SSH e as chaves RSA vêm antes disso e o show ip ssh confirma.' },
    lab2: { q: 'O ping entre as VLANs 10 e 20 falha, mas show interfaces trunk mostra as duas VLANs permitidas. Qual é a verificação mais provável a seguir?',
      opts: ['As subinterfaces do roteador: encapsulation dot1Q com o número certo e o IP do gateway de cada VLAN', 'Se o switch está com o modo VTP em servidor, pois isso impede o roteamento entre VLANs', 'Se o PC1 usa o mesmo endereço MAC do PC2, o que bloqueia o ARP entre os hosts', 'Se o spanning tree está em PVST+ em vez de Rapid PVST+, o que impede o trunk de passar tráfego'],
      why: 'No router-on-a-stick cada VLAN precisa de uma subinterface com encapsulation dot1Q e o IP que é o gateway dos hosts. Trunk certo com subinterface errada ainda dá "sem rota" para a outra VLAN.' },
    lab3: { q: 'Em show etherchannel summary, o Po1 aparece como (SU) e as portas como (P). O que isso quer dizer?',
      opts: ['Canal de camada 2 em uso, com as duas portas agregadas no canal', 'Canal de camada 3 suspenso, com as duas portas aguardando em stand-alone', 'Canal em modo estático, com as portas desligadas por erro de configuração', 'Canal em negociação PAgP, com as portas em modo passivo e sem tráfego'],
      why: 'S é camada 2 e U é em uso. P indica que a porta está no canal (bundled). Se uma porta aparecer com s (suspensa) ou I (stand-alone), a negociação LACP ou a configuração dos dois lados está divergente.' },
    lab4: { q: 'R1 e R2 estão em FULL, mas um dos roteadores não aprende a rede do terceiro. Qual comando mostra quais interfaces participam do OSPF e em qual área?',
      opts: ['show ip ospf interface brief', 'show ip protocols summary', 'show ip route connected', 'show ip ospf traffic'],
      why: 'O show ip ospf interface brief lista as interfaces que estão no processo OSPF, com área, custo, estado e número de vizinhos. Interface de fora do comando network não aparece aqui, e é a causa mais comum desse sintoma.' },
    lab5: { q: 'No HSRP, o R1 tem prioridade 110, o tracking baixa 20 e o R2 tem prioridade 100 sem preempt. O uplink do R1 cai. O que acontece?',
      opts: ['O R1 fica com 90, mas o R2 só assume se tiver preempt, porque o Active atual não perde a função sozinho', 'O R2 assume na hora, porque 100 é maior que 90 e a prioridade vale sem preempt', 'O R1 se desliga do grupo HSRP e a rede fica sem gateway até alguém intervir', 'Os dois viram Active e dividem o IP virtual, com balanceamento por pacote'],
      why: 'Sem preempt, o roteador Standby só assume quando o Active deixa de enviar hellos. Baixar a prioridade não basta. Por isso o lab pede preempt no R2, e é isso que o desafio mostra.' },
    lab6: { q: 'O ping para 8.8.8.8 responde, mas show ip nat translations está vazio. Qual é a causa mais provável?',
      opts: ['O ping não passou pelo roteador de borda (outra rota de saída), ou o ip nat inside/outside está trocado', 'O PAT só funciona com UDP, então o ICMP nunca aparece na tabela de traduções', 'A ACL do NAT permite todos os endereços, por isso a tabela fica sempre vazia', 'O comando overload apaga as traduções assim que a resposta chega ao host'],
      why: 'O NAT só traduz o que entra por uma interface inside e sai por uma outside. Se o tráfego saiu por outro caminho ou os papéis estão trocados, a tabela não cria entrada. O PAT traduz ICMP usando o identificador.' },
    lab7: { q: 'A regra "permit ip any any" foi para o topo da ACL. Qual o efeito?',
      opts: ['Tudo passa, porque a ACL para na primeira regra que casa e as outras nunca são avaliadas', 'Só o HTTP passa, porque as regras mais específicas têm prioridade sobre as genéricas', 'Tudo é bloqueado, porque o deny implícito entra antes de qualquer permit', 'O roteador recusa o comando, porque não aceita permit genérico em ACL estendida'],
      why: 'A ACL é lida de cima para baixo e para na primeira regra que casa. Não existe prioridade por especificidade. Ordem é tudo: coloque as regras específicas antes das genéricas.' },
    lab8: { q: 'Depois de sumarizar 10.1.0.0/22 no ABR, o R3 passa a ver uma única rota. Por que o ABR instala uma rota para Null0 desse mesmo prefixo?',
      opts: ['Para descartar o tráfego destinado a partes do sumário que não existem mais e evitar loops', 'Para bloquear todo o tráfego da área 1, que deixa de ser alcançável depois da sumarização', 'Para reduzir o custo do sumário a zero e forçar o R3 a preferir esse caminho', 'Para impedir que o R3 aprenda as rotas específicas, que ficariam duplicadas'],
      why: 'A rota de descarte (Null0) evita que um pacote para um endereço dentro do sumário, mas sem rota mais específica, siga pelo default e volte, formando loop. É o mesmo cuidado de qualquer sumarização.' },
    lab9: { q: 'A sessão eBGP entre loopbacks fica em Active. Qual combinação costuma resolver?',
      opts: ['update-source Loopback0 nos dois lados, ebgp-multihop 2 e rota estática para a loopback do vizinho', 'Só aumentar o hold time, porque a sessão falha por perda de keepalives', 'Trocar para iBGP, porque o eBGP não aceita loopback como endereço de origem', 'Desligar a autenticação MD5, que sempre impede a abertura em loopbacks'],
      why: 'Por padrão o BGP usa o IP da interface de saída e o eBGP envia com TTL 1. Para loopbacks, é preciso a origem correta, TTL 2 e uma rota até o endereço do vizinho (o BGP ainda não aprendeu nada).' },
    lab10: { q: 'O script Python recebe HTTP 401 do RESTCONF. O que você verifica primeiro?',
      opts: ['As credenciais e o usuário com privilégio 15, no mesmo equipamento que tem restconf habilitado', 'O formato do JSON, porque o 401 indica corpo inválido na requisição', 'O tamanho da resposta, porque o 401 vem quando o JSON passa de 64 KB', 'A versão do Python do servidor, porque o RESTCONF só roda em Python 3'],
      why: 'O 401 é falha de autenticação. 400 seria requisição malformada e 404 um caminho inexistente. Confira usuário e senha, privilégio e se http(s) server e restconf estão ativos no equipamento.' }
  };
  (window.LABS || []).forEach(function (l) { if (C[l.id]) l.check = C[l.id]; });
}());
