# Tarefas de transferência

Para o participante, depois de atender o incidente na Central. É um caso **parecido, em outro contexto**: o objetivo é ver se o raciocínio vale fora do cenário treinado. Responda com as saídas abaixo, sem consultar o site. Tempo sugerido: 8 minutos.

As saídas foram geradas pelo simulador da Central (estilo Cisco IOS). Empresas e endereços são fictícios.

Código do participante: ______  Tarefa: ☐ T1 ☐ T2 ☐ T3

---

## T1 — Loja 12 sem sistema (para quem atendeu o incidente OSPF)

Uma rede de lojas usa OSPF. A loja 12 passou para um enlace de operadora novo ontem à noite e, desde então, os caixas não acessam o sistema central. A operadora informa que o enlace **exige MTU de 1492 bytes** (encapsulamento da operadora).

```text
R-AGREG#show ip ospf neighbor
Neighbor ID     Pri   State           Dead Time   Address         Interface
10.254.0.12       1   EXCHANGE/DR     00:00:38    10.200.12.2     GigabitEthernet0/1

R-LOJA12#show ip ospf neighbor
Neighbor ID     Pri   State           Dead Time   Address         Interface
10.254.0.1        1   EXSTART/BDR     00:00:36    10.200.12.1     GigabitEthernet0/0

R-AGREG#show ip interface GigabitEthernet0/1 | include MTU
  MTU is 1500 bytes

R-LOJA12#show ip interface GigabitEthernet0/0 | include MTU
  MTU is 1492 bytes

R-LOJA12#ping 10.200.12.1 size 1500 df-bit
Type escape sequence to abort.
Sending 5, 1500-byte ICMP Echos to 10.200.12.1, timeout is 2 seconds:
Packet sent with the DF bit set
MMMMM
Success rate is 0 percent (0/5)
```

1. Qual é a causa? Cite a evidência que mostra isso.
2. Que mudança você faria, e em qual equipamento? (Atenção ao que a operadora informou.)
3. Como você confirma que o problema acabou?
4. Por que `ip ospf mtu-ignore` não seria a melhor solução aqui?

---

## T2 — Telefones do 3º andar sem registro (para quem atendeu o incidente de VLAN)

Os telefones IP do 3º andar (VLAN 40, VOZ) não registram desde a manhã. Os computadores do mesmo andar (VLAN 10, DADOS) funcionam.

```text
tel-301:~$ ping -c 3 10.40.3.1
From 10.40.3.21 icmp_seq=1 Destination Host Unreachable
From 10.40.3.21 icmp_seq=2 Destination Host Unreachable
From 10.40.3.21 icmp_seq=3 Destination Host Unreachable
--- 10.40.3.1 ping statistics ---
3 packets transmitted, 0 received, 100% packet loss, time 2006ms

pc-301:~$ ping -c 3 10.10.3.1
--- 10.10.3.1 ping statistics ---
3 packets transmitted, 3 received, 0% packet loss, time 2006ms

SW-DIST#show interfaces trunk
Port        Mode             Encapsulation  Status        Native vlan
Gi0/3       on               802.1q         trunking      1

Port        Vlans allowed on trunk
Gi0/3       10,20,30

Port        Vlans allowed and active in management domain
Gi0/3       10

SW-ANDAR3#show interfaces trunk
Port        Vlans allowed on trunk
Gi0/1       1-4094

Port        Vlans allowed and active in management domain
Gi0/1       1,10,40

SW-ANDAR3#show vlan brief
VLAN Name                             Status    Ports
---- -------------------------------- --------- -------------------------------
1    default                          active
10   DADOS                            active    Fa0/2
40   VOZ                              active    Fa0/1
```

1. Qual é a causa? Cite a evidência que mostra isso.
2. Escreva o comando (e o equipamento e a interface) que corrige.
3. Como você confirma que o problema acabou e que os computadores continuam funcionando?
4. Um colega sugere `switchport trunk allowed vlan all` para "nunca mais dar problema". Qual é o risco?

---

## T3 — Laboratório sem acesso a um parceiro (para quem atendeu o incidente BGP)

Uma universidade (AS 64700) recebe da OPERADORA-B (AS 64600) a rota 198.51.100.0/24. O R-EDGE fala eBGP com a operadora e iBGP com o R-CORE, que é o gateway dos laboratórios. Os computadores dos laboratórios não alcançam 198.51.100.80.

```text
pc-lab:~$ ping -c 3 198.51.100.80
From 172.20.5.1 icmp_seq=1 Destination Net Unreachable
From 172.20.5.1 icmp_seq=2 Destination Net Unreachable
From 172.20.5.1 icmp_seq=3 Destination Net Unreachable

R-EDGE#show ip bgp
     Network          Next Hop            Metric LocPrf Weight Path
 *>  172.20.0.0/16    0.0.0.0                  0         32768 i
 *>  198.51.100.0/24  203.0.113.9              0             0 64600 i

R-CORE#show ip bgp
     Network          Next Hop            Metric LocPrf Weight Path
 *>i 172.20.0.0/16    172.16.12.1              0    100      0 i
 * i 198.51.100.0/24  203.0.113.9              0    100      0 64600 i

R-CORE#show ip bgp 198.51.100.0
BGP routing table entry for 198.51.100.0/24, version 4
Paths: (1 available, no best path)
  Not advertised to any peer
  Refresh Epoch 1
  64600
    203.0.113.9 (inaccessible) from 172.16.12.1 (172.16.0.1)
      Origin IGP, metric 0, localpref 100, valid, internal

R-CORE#show ip route 203.0.113.9
% Network not in table
```

1. Qual é a causa? Cite a evidência que mostra isso.
2. Que mudança você faria, e em qual equipamento?
3. Como você confirma que o problema acabou?
4. A equipe propõe criar uma rota padrão estática no R-CORE apontando para o R-EDGE. Isso resolve? É a correção da causa? Explique.
