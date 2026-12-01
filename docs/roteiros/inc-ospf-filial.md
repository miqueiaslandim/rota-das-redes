# Roteiro de validação em simulador — Filial Recife sem acesso ao ERP

> Arquivo gerado por `node tools/roteiro-simulador.js` a partir do cenário `inc-ospf-filial` (`js/sim-incidents.js`). Não edite à mão: altere o gerador e gere de novo.

**Objetivo:** reproduzir o incidente 1 da Central de Operações num simulador com imagens Cisco reais e conferir, passo a passo, se o comportamento do simulador da Central corresponde ao do IOS. Empresa e endereços são fictícios (blocos de documentação e faixas privadas).

**Resumo técnico (spoiler):** IP MTU 1400 configurado só em R3 Gi0/0: o OSPF não conclui a troca de DBD (EXSTART/EXCHANGE), não há adjacência FULL e R3 não aprende rotas.

## 1. Equipamentos e imagens

| Nó no laboratório | Nome no cenário | Função | Imagem sugerida |
|---|---|---|---|
| R1 | R1-MATRIZ | Roteador do datacenter (matriz) | IOSv 15.x |
| R2 | R2-WAN | Agregação WAN | IOSv 15.x |
| R3 | R3-FILIAL | Roteador da filial Recife | IOSv 15.x |
| SRV | SRV-ERP | Servidor do ERP (datacenter) | Linux (Alpine, Ubuntu ou similar) |
| PC | PC-CAIXA01 | Caixa da filial Recife | Linux (Alpine, Ubuntu ou similar) |

Total: 5 nós (3 roteadores, 2 hosts).

## 2. Ligações

| Ponta A | Ponta B |
|---|---|
| R1 GigabitEthernet0/0 | R2 GigabitEthernet0/0 |
| R2 GigabitEthernet0/1 | R3 GigabitEthernet0/0 |
| R1 GigabitEthernet0/1 | SRV eth0 |
| R3 GigabitEthernet0/1 | PC eth0 |

Nos hosts, a interface aparece como `Ethernet0` no simulador da Central e normalmente como `eth0` no Linux (confira com `ip link`).

## 3. Configurações iniciais (já com o defeito)

Cole em modo de configuração (`configure terminal`) de cada equipamento. As configurações são as mesmas que o simulador da Central carrega.

### R1-MATRIZ (R1, IOSv 15.x)

```text
hostname R1-MATRIZ
interface Loopback0
 ip address 10.255.0.1 255.255.255.255
interface GigabitEthernet0/0
 description WAN para R2-WAN
 ip address 10.10.12.1 255.255.255.252
 no shutdown
interface GigabitEthernet0/1
 description LAN datacenter (ERP)
 ip address 10.10.1.1 255.255.255.0
 no shutdown
router ospf 1
 router-id 10.255.0.1
 passive-interface GigabitEthernet0/1
 network 10.10.12.0 0.0.0.3 area 0
 network 10.10.1.0 0.0.0.255 area 0
 network 10.255.0.1 0.0.0.0 area 0
end
```

### R2-WAN (R2, IOSv 15.x)

```text
hostname R2-WAN
interface Loopback0
 ip address 10.255.0.2 255.255.255.255
interface GigabitEthernet0/0
 description WAN para R1-MATRIZ
 ip address 10.10.12.2 255.255.255.252
 no shutdown
interface GigabitEthernet0/1
 description WAN para R3-FILIAL (Recife)
 ip address 10.10.23.1 255.255.255.252
 ip ospf cost 20
 no shutdown
router ospf 1
 router-id 10.255.0.2
 network 10.10.12.0 0.0.0.3 area 0
 network 10.10.23.0 0.0.0.3 area 0
 network 10.255.0.2 0.0.0.0 area 0
end
```

### R3-FILIAL (R3, IOSv 15.x)

```text
hostname R3-FILIAL
interface Loopback0
 ip address 10.255.0.3 255.255.255.255
interface GigabitEthernet0/0
 description WAN para R2-WAN
 ip address 10.10.23.2 255.255.255.252
 ip mtu 1400
 no shutdown
interface GigabitEthernet0/1
 description LAN filial Recife
 ip address 10.30.1.1 255.255.255.0
 no shutdown
router ospf 1
 router-id 10.255.0.3
 passive-interface GigabitEthernet0/1
 network 10.10.23.0 0.0.0.3 area 0
 network 10.30.1.0 0.0.0.255 area 0
 network 10.255.0.3 0.0.0.0 area 0
end
```

### Hosts Linux

**SRV-ERP** (SRV, opcional: não é usado nos passos)

```sh
hostname srv-erp
ip link set eth0 up
ip addr add 10.10.1.10/24 dev eth0
ip route add default via 10.10.1.1
```

**PC-CAIXA01** (PC)

```sh
hostname pc-caixa01
ip link set eth0 up
ip addr add 10.30.1.20/24 dev eth0
ip route add default via 10.30.1.1
```

## 4. Antes de começar

Ligue tudo e espere pelo menos 3 minutos antes do passo 1: a primeira mensagem "Too many retransmissions" só aparece cerca de 2 minutos depois que a vizinhança tenta subir.

Nos equipamentos Cisco, entre em modo privilegiado (`enable`) antes dos comandos `show`.

## 5. Passos

Em cada passo: rode o comando no laboratório, compare com "O que conferir" e registre o resultado no modelo (`docs/roteiros/MODELO-RESULTADO.md`). A saída do simulador da Central vem logo abaixo, para comparação; tempos, contadores e endereços MAC não precisam bater.

### Sintoma

**Passo 1.** Em PC-CAIXA01: `ping -c 3 10.10.1.10`

O que conferir: 100% de perda. O gateway da filial (10.30.1.1) pode responder "Destination Net Unreachable", porque R3 não tem rota para o datacenter.

<details><summary>Saída do simulador da Central</summary>

```text
PING 10.10.1.10 (10.10.1.10) 56(84) bytes of data.
From 10.30.1.1 icmp_seq=1 Destination Net Unreachable
From 10.30.1.1 icmp_seq=2 Destination Net Unreachable
From 10.30.1.1 icmp_seq=3 Destination Net Unreachable

--- 10.10.1.10 ping statistics ---
3 packets transmitted, 0 received, 100% packet loss, time 2006ms
```

</details>

**Passo 2.** Em R3-FILIAL: `show ip ospf neighbor`

O que conferir: Vizinho 10.255.0.2 preso em EXSTART ou EXCHANGE (nunca FULL). O estado pode alternar entre consultas.

<details><summary>Saída do simulador da Central</summary>

```text
Neighbor ID     Pri   State           Dead Time   Address         Interface
10.255.0.2        1   EXSTART/BDR     00:00:30    10.10.23.1      GigabitEthernet0/0
```

</details>

**Passo 3.** Em R2-WAN: `show ip ospf neighbor`

O que conferir: Vizinho 10.255.0.1 (R1) em FULL; vizinho 10.255.0.3 (R3) em EXSTART ou EXCHANGE.

<details><summary>Saída do simulador da Central</summary>

```text
Neighbor ID     Pri   State           Dead Time   Address         Interface
10.255.0.1        1   FULL/BDR        00:00:40    10.10.12.1      GigabitEthernet0/0
10.255.0.3        1   EXCHANGE/DR     00:00:38    10.10.23.2      GigabitEthernet0/1
```

</details>

**Passo 4.** Em R3-FILIAL: `show ip route ospf`

O que conferir: Nenhuma rota com código "O": sem adjacência FULL, R3 não aprende a rede do datacenter.

<details><summary>Saída do simulador da Central</summary>

```text
Codes: L - local, C - connected, S - static, R - RIP, M - mobile, B - BGP
       D - EIGRP, EX - EIGRP external, O - OSPF, IA - OSPF inter area 
       N1 - OSPF NSSA external type 1, N2 - OSPF NSSA external type 2
       E1 - OSPF external type 1, E2 - OSPF external type 2
       i - IS-IS, su - IS-IS summary, L1 - IS-IS level-1, L2 - IS-IS level-2
       ia - IS-IS inter area, * - candidate default, U - per-user static route
       o - ODR, P - periodic downloaded static route, H - NHRP, l - LISP
       a - application route
       + - replicated route, % - next hop override

Gateway of last resort is not set
```

</details>

### Causa

**Passo 5.** Em R3-FILIAL: `show ip interface GigabitEthernet0/0`

O que conferir: "MTU is 1400 bytes" (IP MTU configurado na mudança da noite anterior).

<details><summary>Saída do simulador da Central</summary>

```text
GigabitEthernet0/0 is up, line protocol is up
  Internet address is 10.10.23.2/30
  Broadcast address is 255.255.255.255
  Address determined by setup command
  MTU is 1400 bytes
  Helper address is not set
  Directed broadcast forwarding is disabled
  Outgoing Common access list is not set 
  Outgoing access list is not set
  Inbound Common access list is not set 
  Inbound  access list is not set
  Proxy ARP is enabled
  Local Proxy ARP is disabled
  Security level is default
  Split horizon is enabled
  ICMP redirects are always sent
  ICMP unreachables are always sent
  ICMP mask replies are never sent
  IP fast switching is enabled
  IP Flow switching is disabled
  IP CEF switching is enabled
  Router Discovery is disabled
  IP output packet accounting is disabled
  IP access violation accounting is disabled
  TCP/IP header compression is disabled
  Policy routing is disabled
  Network address translation is disabled
  BGP Policy Mapping is disabled
```

</details>

**Passo 6.** Em R2-WAN: `show ip interface GigabitEthernet0/1`

O que conferir: "MTU is 1500 bytes" na outra ponta: os valores divergem.

<details><summary>Saída do simulador da Central</summary>

```text
GigabitEthernet0/1 is up, line protocol is up
  Internet address is 10.10.23.1/30
  Broadcast address is 255.255.255.255
  Address determined by setup command
  MTU is 1500 bytes
  Helper address is not set
  Directed broadcast forwarding is disabled
  Outgoing Common access list is not set 
  Outgoing access list is not set
  Inbound Common access list is not set 
  Inbound  access list is not set
  Proxy ARP is enabled
  Local Proxy ARP is disabled
  Security level is default
  Split horizon is enabled
  ICMP redirects are always sent
  ICMP unreachables are always sent
  ICMP mask replies are never sent
  IP fast switching is enabled
  IP Flow switching is disabled
  IP CEF switching is enabled
  Router Discovery is disabled
  IP output packet accounting is disabled
  IP access violation accounting is disabled
  TCP/IP header compression is disabled
  Policy routing is disabled
  Network address translation is disabled
  BGP Policy Mapping is disabled
```

</details>

**Passo 7.** Em R3-FILIAL: `show interfaces GigabitEthernet0/0`

O que conferir: "MTU 1500 bytes": o MTU da interface não mudou; só o IP MTU (é ele que vai no DBD do OSPF).

<details><summary>Saída do simulador da Central</summary>

```text
GigabitEthernet0/0 is up, line protocol is up 
  Hardware is iGbE, address is 5254.0414.4ffd (bia 5254.0414.4ffd)
  Description: WAN para R2-WAN
  Internet address is 10.10.23.2/30
  MTU 1500 bytes, BW 1000000 Kbit/sec, DLY 10 usec, 
     reliability 255/255, txload 1/255, rxload 1/255
  Encapsulation ARPA, loopback not set
  Keepalive set (10 sec)
  Full Duplex, 1000Mbps, link type is auto, media type is RJ45
  ARP type: ARPA, ARP Timeout 04:00:00
  Last input 00:00:07, output 00:00:00, output hang never
  Last clearing of "show interface" counters never
  Input queue: 0/75/0/0 (size/max/drops/flushes); Total output drops: 0
  Queueing strategy: fifo
  Output queue: 0/40 (size/max)
  5 minute input rate 1000 bits/sec, 1 packets/sec
  5 minute output rate 1000 bits/sec, 1 packets/sec
     19093 packets input, 1832928 bytes, 0 no buffer
     Received 0 broadcasts (0 IP multicasts)
     0 runts, 0 giants, 0 throttles
     0 input errors, 0 CRC, 0 frame, 0 overrun, 0 ignored
     0 watchdog, 0 multicast, 0 pause input
     19093 packets output, 1680184 bytes, 0 underruns
     0 output errors, 0 collisions, 0 interface resets
     0 unknown protocol drops
     0 babbles, 0 late collision, 0 deferred
     0 lost carrier, 0 no carrier, 0 pause output
     0 output buffer failures, 0 output buffers swapped out
```

</details>

**Passo 8.** Em R3-FILIAL: `show logging | include OSPF`

O que conferir: Mensagens "Neighbor Down: Too many retransmissions" e, cerca de 60 s depois de cada uma, "Ignore timer expired". O lado que registra pode variar com a versão; confira também em R2.

<details><summary>Saída do simulador da Central</summary>

```text
Nov 30 20:38:11.000: %OSPF-5-ADJCHG: Process 1, Nbr 10.255.0.2 on GigabitEthernet0/0 from FULL to DOWN, Neighbor Down: Interface down or detached
Dec  1 09:31:55.000: %OSPF-5-ADJCHG: Process 1, Nbr 10.255.0.2 on GigabitEthernet0/0 from EXSTART to DOWN, Neighbor Down: Too many retransmissions
Dec  1 09:32:55.000: %OSPF-5-ADJCHG: Process 1, Nbr 10.255.0.2 on GigabitEthernet0/0 from DOWN to DOWN, Neighbor Down: Ignore timer expired
Dec  1 09:35:00.000: %OSPF-5-ADJCHG: Process 1, Nbr 10.255.0.2 on GigabitEthernet0/0 from EXSTART to DOWN, Neighbor Down: Too many retransmissions
Dec  1 09:36:00.000: %OSPF-5-ADJCHG: Process 1, Nbr 10.255.0.2 on GigabitEthernet0/0 from DOWN to DOWN, Neighbor Down: Ignore timer expired
Dec  1 09:38:05.000: %OSPF-5-ADJCHG: Process 1, Nbr 10.255.0.2 on GigabitEthernet0/0 from EXSTART to DOWN, Neighbor Down: Too many retransmissions
Dec  1 09:39:05.000: %OSPF-5-ADJCHG: Process 1, Nbr 10.255.0.2 on GigabitEthernet0/0 from DOWN to DOWN, Neighbor Down: Ignore timer expired
Dec  1 09:41:10.000: %OSPF-5-ADJCHG: Process 1, Nbr 10.255.0.2 on GigabitEthernet0/0 from EXSTART to DOWN, Neighbor Down: Too many retransmissions
```

</details>

**Passo 9.** Em R3-FILIAL: `debug ip ospf adj` (por 15 s; depois `undebug all`)

O que conferir: Linhas "Nbr 10.255.0.2 has larger interface MTU". Desligue com "undebug all" logo depois (no laboratório real, use "terminal monitor" se estiver em sessão remota).

<details><summary>Saída do simulador da Central</summary>

```text
OSPF adjacency events debugging is on
Dec  1 09:41:48.000: OSPF-1 ADJ   Gi0/0: Rcv DBD from 10.255.0.2 seq 0x1A8C opt 0x52 flag 0x7 len 32  mtu 1500 state EXSTART
Dec  1 09:41:48.000: OSPF-1 ADJ   Gi0/0: Nbr 10.255.0.2 has larger interface MTU
Dec  1 09:41:53.000: OSPF-1 ADJ   Gi0/0: Rcv DBD from 10.255.0.2 seq 0x1A8C opt 0x52 flag 0x7 len 32  mtu 1500 state EXSTART
Dec  1 09:41:53.000: OSPF-1 ADJ   Gi0/0: Nbr 10.255.0.2 has larger interface MTU
Dec  1 09:41:58.000: OSPF-1 ADJ   Gi0/0: Rcv DBD from 10.255.0.2 seq 0x1A8C opt 0x52 flag 0x7 len 32  mtu 1500 state EXSTART
Dec  1 09:41:58.000: OSPF-1 ADJ   Gi0/0: Nbr 10.255.0.2 has larger interface MTU
All possible debugging has been turned off
```

</details>

### Correção

**Passo 10.** Em R3-FILIAL, configurar:

```text
configure terminal
interface GigabitEthernet0/0
no ip mtu 1400
end
```

O que conferir: Comandos aceitos sem erro.

<details><summary>Saída do simulador da Central</summary>

```text
Enter configuration commands, one per line.  End with CNTL/Z.
```

</details>

**Passo 11.** Aguardar 60 s. Aguarde cerca de 1 minuto para a troca de DBD recomeçar e a vizinhança subir.

### Verificação

**Passo 12.** Em R3-FILIAL: `show ip ospf neighbor`

O que conferir: Vizinho 10.255.0.2 em FULL.

<details><summary>Saída do simulador da Central</summary>

```text
Neighbor ID     Pri   State           Dead Time   Address         Interface
10.255.0.2        1   FULL/BDR        00:00:36    10.10.23.1      GigabitEthernet0/0
```

</details>

**Passo 13.** Em R3-FILIAL: `show ip route ospf`

O que conferir: Rota "O 10.10.1.0/24" via 10.10.23.1 (e as demais redes da matriz).

<details><summary>Saída do simulador da Central</summary>

```text
Codes: L - local, C - connected, S - static, R - RIP, M - mobile, B - BGP
       D - EIGRP, EX - EIGRP external, O - OSPF, IA - OSPF inter area 
       N1 - OSPF NSSA external type 1, N2 - OSPF NSSA external type 2
       E1 - OSPF external type 1, E2 - OSPF external type 2
       i - IS-IS, su - IS-IS summary, L1 - IS-IS level-1, L2 - IS-IS level-2
       ia - IS-IS inter area, * - candidate default, U - per-user static route
       o - ODR, P - periodic downloaded static route, H - NHRP, l - LISP
       a - application route
       + - replicated route, % - next hop override

Gateway of last resort is not set

      10.0.0.0/8 is variably subnetted, 4 subnets, 3 masks
O        10.10.1.0/24 [110/3] via 10.10.23.1, 00:00:49, GigabitEthernet0/0
O        10.10.12.0/30 [110/2] via 10.10.23.1, 00:00:49, GigabitEthernet0/0
O        10.255.0.1/32 [110/3] via 10.10.23.1, 00:00:49, GigabitEthernet0/0
O        10.255.0.2/32 [110/2] via 10.10.23.1, 00:00:49, GigabitEthernet0/0
```

</details>

**Passo 14.** Em PC-CAIXA01: `ping -c 3 10.10.1.10`

O que conferir: 0% de perda: o caixa alcança o ERP.

<details><summary>Saída do simulador da Central</summary>

```text
PING 10.10.1.10 (10.10.1.10) 56(84) bytes of data.
64 bytes from 10.10.1.10: icmp_seq=1 ttl=60 time=7.00 ms
64 bytes from 10.10.1.10: icmp_seq=2 ttl=60 time=7.20 ms
64 bytes from 10.10.1.10: icmp_seq=3 ttl=60 time=6.80 ms

--- 10.10.1.10 ping statistics ---
3 packets transmitted, 3 received, 0% packet loss, time 2006ms
rtt min/avg/max/mdev = 6.800/7.000/7.200/0.141 ms
```

</details>

## 6. Diferenças esperadas (não contam como erro)

- Contadores, tempos ("Dead Time", "up for") e endereços MAC serão diferentes.
- IOSv mostra linhas padrão da plataforma (por exemplo "duplex auto", "speed auto", "media-type rj45") que o simulador omite.
- Em alguns intervalos a tabela de vizinhos do IOS real pode mostrar o vizinho em DOWN ou INIT logo após "Too many retransmissions"; o simulador mantém EXSTART/EXCHANGE nesse intervalo.
- Mensagens de log terão data e hora do laboratório. No simulador da Central, o cenário começa com horas de histórico já acumulado.

## 7. Quando algo não bater

Anote no modelo de resultado a versão da imagem, o passo, a saída real (sem dados de empresas reais) e abra um relato em https://github.com/miqueiaslandim/rota-das-redes/issues/new (modelo "Erro técnico na simulação").

