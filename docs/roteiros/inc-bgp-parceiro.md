# Roteiro de validação em simulador — Usuários sem acesso ao portal do parceiro de pagamentos

> Arquivo gerado por `node tools/roteiro-simulador.js` a partir do cenário `inc-bgp-parceiro` (`js/sim-incidents.js`). Não edite à mão: altere o gerador e gere de novo.

**Objetivo:** reproduzir o incidente 3 da Central de Operações num simulador com imagens Cisco reais e conferir, passo a passo, se o comportamento do simulador da Central corresponde ao do IOS. Empresa e endereços são fictícios (blocos de documentação e faixas privadas).

**Resumo técnico (spoiler):** R1 repassa a R2 (iBGP) a rota do parceiro com o next-hop original do provedor (198.51.100.1), sem next-hop-self. O enlace do provedor não está no OSPF, então R2 não resolve esse next-hop: a rota fica "inaccessible", não é a melhor e não entra na tabela de rotas.

## 1. Equipamentos e imagens

| Nó no laboratório | Nome no cenário | Função | Imagem sugerida |
|---|---|---|---|
| ISP | ISP-TRANSITO | Provedor de trânsito (simulado, fora da sua gestão) | IOSv 15.x |
| R1 | R1-BORDA | Borda da cooperativa (eBGP + iBGP) | IOSv 15.x |
| R2 | R2-NUCLEO | Núcleo (iBGP) e gateway dos usuários | IOSv 15.x |
| PC | PC-ATEND07 | Atendente (rede de usuários) | Linux (Alpine, Ubuntu ou similar) |

Total: 4 nós (3 roteadores, 1 host).

## 2. Ligações

| Ponta A | Ponta B |
|---|---|
| ISP GigabitEthernet0/0 | R1 GigabitEthernet0/0 |
| R1 GigabitEthernet0/1 | R2 GigabitEthernet0/0 |
| R2 GigabitEthernet0/1 | PC eth0 |

Nos hosts, a interface aparece como `Ethernet0` no simulador da Central e normalmente como `eth0` no Linux (confira com `ip link`).

## 3. Configurações iniciais (já com o defeito)

Cole em modo de configuração (`configure terminal`) de cada equipamento. As configurações são as mesmas que o simulador da Central carrega.

### ISP-TRANSITO (ISP, IOSv 15.x)

```text
hostname ISP-TRANSITO
interface Loopback100
 description Bloco do parceiro de pagamentos (simulado)
 ip address 203.0.113.10 255.255.255.0
interface GigabitEthernet0/0
 description Cliente Cooperativa Agro Sul
 ip address 198.51.100.1 255.255.255.252
 no shutdown
router bgp 65000
 bgp router-id 198.51.100.1
 neighbor 198.51.100.2 remote-as 65010
 neighbor 198.51.100.2 description COOPERATIVA
 network 203.0.113.0 mask 255.255.255.0
end
```

### R1-BORDA (R1, IOSv 15.x)

```text
hostname R1-BORDA
interface Loopback0
 ip address 10.255.0.1 255.255.255.255
interface GigabitEthernet0/0
 description Transito AS65000
 ip address 198.51.100.2 255.255.255.252
 no shutdown
interface GigabitEthernet0/1
 description Para R2-NUCLEO
 ip address 10.30.12.1 255.255.255.252
 no shutdown
ip route 192.0.2.0 255.255.255.0 Null0
router ospf 1
 router-id 10.255.0.1
 network 10.30.12.0 0.0.0.3 area 0
 network 10.255.0.1 0.0.0.0 area 0
router bgp 65010
 bgp router-id 10.255.0.1
 neighbor 198.51.100.1 remote-as 65000
 neighbor 198.51.100.1 description TRANSITO
 neighbor 10.30.12.2 remote-as 65010
 neighbor 10.30.12.2 description R2-NUCLEO
 network 192.0.2.0 mask 255.255.255.0
end
```

### R2-NUCLEO (R2, IOSv 15.x)

```text
hostname R2-NUCLEO
interface Loopback0
 ip address 10.255.0.2 255.255.255.255
interface GigabitEthernet0/0
 description Para R1-BORDA
 ip address 10.30.12.2 255.255.255.252
 no shutdown
interface GigabitEthernet0/1
 description Rede de usuarios
 ip address 192.0.2.1 255.255.255.128
 no shutdown
router ospf 1
 router-id 10.255.0.2
 passive-interface GigabitEthernet0/1
 network 10.30.12.0 0.0.0.3 area 0
 network 192.0.2.0 0.0.0.127 area 0
 network 10.255.0.2 0.0.0.0 area 0
router bgp 65010
 bgp router-id 10.255.0.2
 neighbor 10.30.12.1 remote-as 65010
 neighbor 10.30.12.1 description R1-BORDA
end
```

### Hosts Linux

**PC-ATEND07** (PC)

```sh
hostname pc-atend07
ip link set eth0 up
ip addr add 192.0.2.10/25 dev eth0
ip route add default via 192.0.2.1
```

## 4. Antes de começar

Ligue tudo e espere 1 a 2 minutos: o OSPF entre R1 e R2 precisa estar FULL antes de a sessão iBGP subir.

Nos equipamentos Cisco, entre em modo privilegiado (`enable`) antes dos comandos `show`.

## 5. Passos

Em cada passo: rode o comando no laboratório, compare com "O que conferir" e registre o resultado no modelo (`docs/roteiros/MODELO-RESULTADO.md`). A saída do simulador da Central vem logo abaixo, para comparação; tempos, contadores e endereços MAC não precisam bater.

### Sintoma

**Passo 1.** Em PC-ATEND07: `ping -c 3 203.0.113.10`

O que conferir: 100% de perda; o gateway (192.0.2.1, R2) pode responder "Destination Net Unreachable".

<details><summary>Saída do simulador da Central</summary>

```text
PING 203.0.113.10 (203.0.113.10) 56(84) bytes of data.
From 192.0.2.1 icmp_seq=1 Destination Net Unreachable
From 192.0.2.1 icmp_seq=2 Destination Net Unreachable
From 192.0.2.1 icmp_seq=3 Destination Net Unreachable

--- 203.0.113.10 ping statistics ---
3 packets transmitted, 0 received, 100% packet loss, time 2006ms
```

</details>

**Passo 2.** Em R1-BORDA: `ping 203.0.113.10`

O que conferir: Sucesso (!!!!!): a borda alcança o parceiro, então o provedor e a sessão eBGP estão bem.

<details><summary>Saída do simulador da Central</summary>

```text
Type escape sequence to abort.
Sending 5, 100-byte ICMP Echos to 203.0.113.10, timeout is 2 seconds:
!!!!!
Success rate is 100 percent (5/5), round-trip min/avg/max = 2/4/7 ms
```

</details>

### Causa

**Passo 3.** Em R1-BORDA: `show ip bgp summary`

O que conferir: Os dois vizinhos (198.51.100.1 e 10.30.12.2) com um número na coluna State/PfxRcd (sessão Established).

<details><summary>Saída do simulador da Central</summary>

```text
BGP router identifier 10.255.0.1, local AS number 65010
BGP table version is 5, main routing table version 5
2 network entries using 496 bytes of memory
2 path entries using 272 bytes of memory
2/2 BGP path/bestpath attribute entries using 560 bytes of memory
0 BGP route-map cache entries using 0 bytes of memory
0 BGP filter-list cache entries using 0 bytes of memory
BGP using 1328 total bytes of memory
BGP activity 2/0 prefixes, 2/0 paths, scan interval 60 secs

Neighbor        V           AS MsgRcvd MsgSent   TblVer  InQ OutQ Up/Down  State/PfxRcd
10.30.12.2      4       65010     570     571       5    0    0 09:25:39 0
198.51.100.1    4       65000   17285   17286       5    0    0 12d00h   1
```

</details>

**Passo 4.** Em R1-BORDA: `show ip bgp`

O que conferir: "*> 203.0.113.0" com next hop 198.51.100.1: em R1 a rota é válida e a melhor.

<details><summary>Saída do simulador da Central</summary>

```text
BGP table version is 5, local router ID is 10.255.0.1
Status codes: s suppressed, d damped, h history, * valid, > best, i - internal,
              r RIB-failure, S Stale, m multipath, b backup-path, f RT-Filter, 
              x best-external, a additional-path, c RIB-compressed, 
Origin codes: i - IGP, e - EGP, ? - incomplete
RPKI validation codes: V valid, I invalid, N Not found

     Network          Next Hop            Metric LocPrf Weight Path
 *>  192.0.2.0/24     0.0.0.0                  0         32768 i
 *>  203.0.113.0/24   198.51.100.1             0             0 65000 i
```

</details>

**Passo 5.** Em R2-NUCLEO: `show ip bgp`

O que conferir: "* i" (sem ">") para 203.0.113.0/24 com next hop 198.51.100.1: R2 recebeu a rota, mas ela não é a melhor.

<details><summary>Saída do simulador da Central</summary>

```text
BGP table version is 4, local router ID is 10.255.0.2
Status codes: s suppressed, d damped, h history, * valid, > best, i - internal,
              r RIB-failure, S Stale, m multipath, b backup-path, f RT-Filter, 
              x best-external, a additional-path, c RIB-compressed, 
Origin codes: i - IGP, e - EGP, ? - incomplete
RPKI validation codes: V valid, I invalid, N Not found

     Network          Next Hop            Metric LocPrf Weight Path
 *>i 192.0.2.0/24     10.30.12.1               0    100      0 i
 * i 203.0.113.0/24   198.51.100.1             0    100      0 65000 i
```

</details>

**Passo 6.** Em R2-NUCLEO: `show ip bgp 203.0.113.0`

O que conferir: "198.51.100.1 (inaccessible)" e "no best path".

<details><summary>Saída do simulador da Central</summary>

```text
BGP routing table entry for 203.0.113.0/24, version 4
Paths: (1 available, no best path)
  Not advertised to any peer
  Refresh Epoch 1
  65000
    198.51.100.1 (inaccessible) from 10.30.12.1 (10.255.0.1)
      Origin IGP, metric 0, localpref 100, valid, internal
      rx pathid: 0, tx pathid: 0
```

</details>

**Passo 7.** Em R2-NUCLEO: `show ip route 198.51.100.1`

O que conferir: "% Network not in table": o enlace do provedor não está no IGP, então R2 não resolve o next hop.

<details><summary>Saída do simulador da Central</summary>

```text
% Network not in table
```

</details>

**Passo 8.** Em R1-BORDA: `show running-config | section bgp`

O que conferir: Nenhum "neighbor 10.30.12.2 next-hop-self".

<details><summary>Saída do simulador da Central</summary>

```text
router bgp 65010
 bgp router-id 10.255.0.1
 bgp log-neighbor-changes
 network 192.0.2.0 mask 255.255.255.0
 neighbor 10.30.12.2 remote-as 65010
 neighbor 10.30.12.2 description R2-NUCLEO
 neighbor 198.51.100.1 remote-as 65000
 neighbor 198.51.100.1 description TRANSITO
```

</details>

### Correção

**Passo 9.** Em R1-BORDA, configurar:

```text
configure terminal
router bgp 65010
neighbor 10.30.12.2 next-hop-self
end
```

O que conferir: Comandos aceitos sem erro.

<details><summary>Saída do simulador da Central</summary>

```text
Enter configuration commands, one per line.  End with CNTL/Z.
```

</details>

**Passo 10.** Em R1-BORDA: `clear ip bgp 10.30.12.2 soft out`

O que conferir: Reenvia as atualizações ao vizinho iBGP sem derrubar a sessão (no IOS real, aplica a mudança na hora).

**Passo 11.** Aguardar 30 s. Aguarde até 30 s.

### Verificação

**Passo 12.** Em R2-NUCLEO: `show ip bgp`

O que conferir: "*>i 203.0.113.0" com next hop 10.30.12.1 (R1).

<details><summary>Saída do simulador da Central</summary>

```text
BGP table version is 5, local router ID is 10.255.0.2
Status codes: s suppressed, d damped, h history, * valid, > best, i - internal,
              r RIB-failure, S Stale, m multipath, b backup-path, f RT-Filter, 
              x best-external, a additional-path, c RIB-compressed, 
Origin codes: i - IGP, e - EGP, ? - incomplete
RPKI validation codes: V valid, I invalid, N Not found

     Network          Next Hop            Metric LocPrf Weight Path
 *>i 192.0.2.0/24     10.30.12.1               0    100      0 i
 *>i 203.0.113.0/24   10.30.12.1               0    100      0 65000 i
```

</details>

**Passo 13.** Em R2-NUCLEO: `show ip route 203.0.113.10`

O que conferir: Rota conhecida via BGP ("Known via \"bgp 65010\"") com next hop 10.30.12.1.

<details><summary>Saída do simulador da Central</summary>

```text
Routing entry for 203.0.113.0/24
  Known via "bgp 65010", distance 200, metric 0, type internal
  Last update from 10.30.12.1 00:00:34 ago
  Routing Descriptor Blocks:
  * 10.30.12.1, 00:00:34 ago
      Route metric is 0, traffic share count is 1
```

</details>

**Passo 14.** Em PC-ATEND07: `ping -c 3 203.0.113.10`

O que conferir: 0% de perda: os usuários alcançam o portal do parceiro.

<details><summary>Saída do simulador da Central</summary>

```text
PING 203.0.113.10 (203.0.113.10) 56(84) bytes of data.
64 bytes from 203.0.113.10: icmp_seq=1 ttl=61 time=5.40 ms
64 bytes from 203.0.113.10: icmp_seq=2 ttl=61 time=5.60 ms
64 bytes from 203.0.113.10: icmp_seq=3 ttl=61 time=5.20 ms

--- 203.0.113.10 ping statistics ---
3 packets transmitted, 3 received, 0% packet loss, time 2006ms
rtt min/avg/max/mdev = 5.200/5.400/5.600/0.141 ms
```

</details>

## 6. Diferenças esperadas (não contam como erro)

- Versões de tabela BGP, tempos "Up/Down" e contadores de mensagens serão diferentes.
- No IOS real, a mudança de next-hop-self pode só valer no próximo envio de atualizações; por isso o roteiro usa "clear ip bgp 10.30.12.2 soft out". No simulador o comando é aceito e a convergência é encurtada.
- ISP-TRANSITO precisa ser configurado no laboratório (no simulador ele é só leitura, "fora da sua gestão").
- Mensagens de log terão data e hora do laboratório. No simulador da Central, o cenário começa com horas de histórico já acumulado.

## 7. Quando algo não bater

Anote no modelo de resultado a versão da imagem, o passo, a saída real (sem dados de empresas reais) e abra um relato em https://github.com/miqueiaslandim/rota-das-redes/issues/new (modelo "Erro técnico na simulação").

