# Modelo de resultado — validação dos incidentes em simulador

> Arquivo gerado por `node tools/roteiro-simulador.js`. Copie para um arquivo seu (ou para um relato no GitHub) antes de preencher.

- Quem validou:
- Data:
- Simulador e versão (CML / EVE-NG / GNS3):
- Imagem de roteador (ex.: IOSv 15.9(3)M…):
- Imagem de switch (ex.: IOSvL2 15.2…):
- Imagem dos hosts:

Resultado de cada passo: **OK** (igual ao "O que conferir"), **Diferente** (descreva), **Não testado**.

## 1. Filial Recife sem acesso ao ERP (`inc-ospf-filial`)

| Passo | Equipamento | Comando | O que conferir | Resultado | Observação |
|---|---|---|---|---|---|
| 1 | PC-CAIXA01 | `ping -c 3 10.10.1.10` | 100% de perda. O gateway da filial (10.30.1.1) pode responder "Destination Net Unreachable", porque R3 não tem rota para o datacenter. |  |  |
| 2 | R3-FILIAL | `show ip ospf neighbor` | Vizinho 10.255.0.2 preso em EXSTART ou EXCHANGE (nunca FULL). O estado pode alternar entre consultas. |  |  |
| 3 | R2-WAN | `show ip ospf neighbor` | Vizinho 10.255.0.1 (R1) em FULL; vizinho 10.255.0.3 (R3) em EXSTART ou EXCHANGE. |  |  |
| 4 | R3-FILIAL | `show ip route ospf` | Nenhuma rota com código "O": sem adjacência FULL, R3 não aprende a rede do datacenter. |  |  |
| 5 | R3-FILIAL | `show ip interface GigabitEthernet0/0` | "MTU is 1400 bytes" (IP MTU configurado na mudança da noite anterior). |  |  |
| 6 | R2-WAN | `show ip interface GigabitEthernet0/1` | "MTU is 1500 bytes" na outra ponta: os valores divergem. |  |  |
| 7 | R3-FILIAL | `show interfaces GigabitEthernet0/0` | "MTU 1500 bytes": o MTU da interface não mudou; só o IP MTU (é ele que vai no DBD do OSPF). |  |  |
| 8 | R3-FILIAL | `show logging \| include OSPF` | Mensagens "Neighbor Down: Too many retransmissions" e, cerca de 60 s depois de cada uma, "Ignore timer expired". O lado que registra pode variar com a versão; confira também em R2. |  |  |
| 9 | R3-FILIAL | `debug ip ospf adj` | Linhas "Nbr 10.255.0.2 has larger interface MTU". Desligue com "undebug all" logo depois (no laboratório real, use "terminal monitor" se estiver em sessão remota). |  |  |
| 10 | R3-FILIAL | `interface GigabitEthernet0/0 / no ip mtu 1400` | Comandos aceitos sem erro. |  |  |
| 11 | — | `aguardar 60 s` | Aguarde cerca de 1 minuto para a troca de DBD recomeçar e a vizinhança subir. |  |  |
| 12 | R3-FILIAL | `show ip ospf neighbor` | Vizinho 10.255.0.2 em FULL. |  |  |
| 13 | R3-FILIAL | `show ip route ospf` | Rota "O 10.10.1.0/24" via 10.10.23.1 (e as demais redes da matriz). |  |  |
| 14 | PC-CAIXA01 | `ping -c 3 10.10.1.10` | 0% de perda: o caixa alcança o ERP. |  |  |

Conclusão para este incidente (o comportamento central — sintoma, causa e correção — é reproduzido no IOS real?):

## 2. Financeiro do 2º andar sem acesso ao sistema de faturamento (`inc-vlan-andar2`)

| Passo | Equipamento | Comando | O que conferir | Resultado | Observação |
|---|---|---|---|---|---|
| 1 | PC-FIN-2A | `ping -c 3 10.20.20.1` | 100% de perda e "Destination Host Unreachable" vindo do próprio host: nem o ARP do gateway é respondido (falha antes do roteamento). |  |  |
| 2 | PC-FIN-1A | `ping -c 3 10.20.30.10` | 0% de perda: o Financeiro do 1º andar funciona (mesma VLAN, outro tronco). |  |  |
| 3 | PC-ADM-2A | `ping -c 3 10.20.30.10` | 0% de perda: o Administrativo do 2º andar funciona (mesmo tronco, outra VLAN). |  |  |
| 4 | SW-CORE | `show interfaces trunk` | Gi0/2 (tronco do 2º andar) com "Vlans allowed on trunk" = 10,30: a VLAN 20 não passa. Gi0/1 com 10,20,30. |  |  |
| 5 | SW-ANDAR2 | `show interfaces trunk` | No acesso, o tronco permite todas as VLANs (1-4094): o bloqueio está só do lado do núcleo. |  |  |
| 6 | SW-CORE | `show mac address-table vlan 20` | Nenhuma entrada da VLAN 20 na porta Gi0/2 (o núcleo nunca recebe quadros do PC-FIN-2A). Pode haver entradas em Gi0/1 (1º andar). |  |  |
| 7 | SW-CORE | `show logging \| include NATIVE` | %CDP-4-NATIVE_VLAN_MISMATCH no tronco do 1º andar (nativa 1 × 99). É real, mas não é a causa. Num switch real também podem aparecer %SPANTREE-2-BLOCK_PVID_* bloqueando só as VLANs nativas desse tronco. |  |  |
| 8 | SW-CORE | `interface GigabitEthernet0/2 / switchport trunk allowed vlan add 20` | Comandos aceitos. Use "add": "switchport trunk allowed vlan 20" sem "add" substituiria a lista e derrubaria as VLANs 10 e 30. |  |  |
| 9 | — | `aguardar 5 s` | Alguns segundos bastam. |  |  |
| 10 | SW-CORE | `show interfaces trunk` | Gi0/2 com 10,20,30 permitidas e encaminhando. |  |  |
| 11 | PC-FIN-2A | `ping -c 3 10.20.20.1` | 0% de perda (a primeira resposta pode demorar por causa do ARP). |  |  |
| 12 | PC-FIN-2A | `ping -c 3 10.20.30.10` | 0% de perda: o Financeiro do 2º andar alcança o faturamento. |  |  |
| 13 | PC-ADM-2A | `ping -c 3 10.20.30.10` | Continua com 0% de perda (a correção não afetou o Administrativo). |  |  |

Conclusão para este incidente (o comportamento central — sintoma, causa e correção — é reproduzido no IOS real?):

## 3. Usuários sem acesso ao portal do parceiro de pagamentos (`inc-bgp-parceiro`)

| Passo | Equipamento | Comando | O que conferir | Resultado | Observação |
|---|---|---|---|---|---|
| 1 | PC-ATEND07 | `ping -c 3 203.0.113.10` | 100% de perda; o gateway (192.0.2.1, R2) pode responder "Destination Net Unreachable". |  |  |
| 2 | R1-BORDA | `ping 203.0.113.10` | Sucesso (!!!!!): a borda alcança o parceiro, então o provedor e a sessão eBGP estão bem. |  |  |
| 3 | R1-BORDA | `show ip bgp summary` | Os dois vizinhos (198.51.100.1 e 10.30.12.2) com um número na coluna State/PfxRcd (sessão Established). |  |  |
| 4 | R1-BORDA | `show ip bgp` | "*> 203.0.113.0" com next hop 198.51.100.1: em R1 a rota é válida e a melhor. |  |  |
| 5 | R2-NUCLEO | `show ip bgp` | "* i" (sem ">") para 203.0.113.0/24 com next hop 198.51.100.1: R2 recebeu a rota, mas ela não é a melhor. |  |  |
| 6 | R2-NUCLEO | `show ip bgp 203.0.113.0` | "198.51.100.1 (inaccessible)" e "no best path". |  |  |
| 7 | R2-NUCLEO | `show ip route 198.51.100.1` | "% Network not in table": o enlace do provedor não está no IGP, então R2 não resolve o next hop. |  |  |
| 8 | R1-BORDA | `show running-config \| section bgp` | Nenhum "neighbor 10.30.12.2 next-hop-self". |  |  |
| 9 | R1-BORDA | `router bgp 65010 / neighbor 10.30.12.2 next-hop-self` | Comandos aceitos sem erro. |  |  |
| 10 | R1-BORDA | `clear ip bgp 10.30.12.2 soft out` | Reenvia as atualizações ao vizinho iBGP sem derrubar a sessão (no IOS real, aplica a mudança na hora). |  |  |
| 11 | — | `aguardar 30 s` | Aguarde até 30 s. |  |  |
| 12 | R2-NUCLEO | `show ip bgp` | "*>i 203.0.113.0" com next hop 10.30.12.1 (R1). |  |  |
| 13 | R2-NUCLEO | `show ip route 203.0.113.10` | Rota conhecida via BGP ("Known via \"bgp 65010\"") com next hop 10.30.12.1. |  |  |
| 14 | PC-ATEND07 | `ping -c 3 203.0.113.10` | 0% de perda: os usuários alcançam o portal do parceiro. |  |  |

Conclusão para este incidente (o comportamento central — sintoma, causa e correção — é reproduzido no IOS real?):

