# Roteiro de validação em simulador — Financeiro do 2º andar sem acesso ao sistema de faturamento

> Arquivo gerado por `node tools/roteiro-simulador.js` a partir do cenário `inc-vlan-andar2` (`js/sim-incidents.js`). Não edite à mão: altere o gerador e gere de novo.

**Objetivo:** reproduzir o incidente 2 da Central de Operações num simulador com imagens Cisco reais e conferir, passo a passo, se o comportamento do simulador da Central corresponde ao do IOS. Empresa e endereços são fictícios (blocos de documentação e faixas privadas).

**Resumo técnico (spoiler):** Na padronização dos troncos, a VLAN 20 ficou fora da lista "allowed" de SW-CORE Gi0/2. O SW-ANDAR2 envia os quadros da VLAN 20, mas o núcleo os descarta: o Financeiro do 2º andar fica isolado, sem gateway.

## 1. Equipamentos e imagens

| Nó no laboratório | Nome no cenário | Função | Imagem sugerida |
|---|---|---|---|
| CORE | SW-CORE | Núcleo e roteamento entre VLANs | IOSvL2 (15.x) |
| A1 | SW-ANDAR1 | Acesso — 1º andar | IOSvL2 (15.x) |
| A2 | SW-ANDAR2 | Acesso — 2º andar | IOSvL2 (15.x) |
| SRV | SRV-FATURA | Sistema de faturamento (VLAN 30) | Linux (Alpine, Ubuntu ou similar) |
| ADM1 | PC-ADM-1A | Administrativo, 1º andar | Linux (Alpine, Ubuntu ou similar) |
| FIN1 | PC-FIN-1A | Financeiro, 1º andar | Linux (Alpine, Ubuntu ou similar) |
| FIN2 | PC-FIN-2A | Financeiro, 2º andar | Linux (Alpine, Ubuntu ou similar) |
| ADM2 | PC-ADM-2A | Administrativo, 2º andar | Linux (Alpine, Ubuntu ou similar) |

Total: 8 nós (1 switch multicamada, 2 switches de acesso, 5 hosts).
Se a sua licença limita o número de nós (por exemplo, a edição gratuita do CML), os hosts marcados como opcionais na seção 3 podem ser omitidos; os passos que dependem deles ficam como "não testado".

## 2. Ligações

| Ponta A | Ponta B |
|---|---|
| CORE GigabitEthernet0/1 | A1 GigabitEthernet0/1 |
| CORE GigabitEthernet0/2 | A2 GigabitEthernet0/1 |
| CORE GigabitEthernet0/3 | SRV eth0 |
| A1 GigabitEthernet1/1 | ADM1 eth0 |
| A1 GigabitEthernet1/2 | FIN1 eth0 |
| A2 GigabitEthernet1/1 | FIN2 eth0 |
| A2 GigabitEthernet1/2 | ADM2 eth0 |

**Mapeamento de interfaces** (a imagem não tem os nomes usados no cenário):

| Nó | No simulador da Central | No laboratório |
|---|---|---|
| A1 | FastEthernet0/1 | GigabitEthernet1/1 |
| A1 | FastEthernet0/2 | GigabitEthernet1/2 |
| A2 | FastEthernet0/1 | GigabitEthernet1/1 |
| A2 | FastEthernet0/2 | GigabitEthernet1/2 |

Nos hosts, a interface aparece como `Ethernet0` no simulador da Central e normalmente como `eth0` no Linux (confira com `ip link`).

## 3. Configurações iniciais (já com o defeito)

Cole em modo de configuração (`configure terminal`) de cada equipamento. As configurações são as mesmas que o simulador da Central carrega.

### SW-CORE (CORE, IOSvL2 (15.x))

```text
hostname SW-CORE
ip routing
vlan 10
 name ADMINISTRATIVO
vlan 20
 name FINANCEIRO
vlan 30
 name SERVIDORES
interface GigabitEthernet0/1
 description TRONCO para SW-ANDAR1
 switchport trunk encapsulation dot1q
 switchport mode trunk
 switchport trunk allowed vlan 10,20,30
interface GigabitEthernet0/2
 description TRONCO para SW-ANDAR2
 switchport trunk encapsulation dot1q
 switchport mode trunk
 switchport trunk allowed vlan 10,30
interface GigabitEthernet0/3
 description SRV-FATURA
 switchport mode access
 switchport access vlan 30
interface Vlan10
 ip address 10.20.10.1 255.255.255.0
 no shutdown
interface Vlan20
 ip address 10.20.20.1 255.255.255.0
 no shutdown
interface Vlan30
 ip address 10.20.30.1 255.255.255.0
 no shutdown
end
```

### SW-ANDAR1 (A1, IOSvL2 (15.x))

```text
hostname SW-ANDAR1
vlan 10
 name ADMINISTRATIVO
vlan 20
 name FINANCEIRO
vlan 99
 name NATIVA-ANTIGA
interface GigabitEthernet0/1
 description UPLINK SW-CORE
 switchport trunk encapsulation dot1q
 switchport mode trunk
 switchport trunk native vlan 99
interface GigabitEthernet1/1
 description PC-ADM-1A
 switchport mode access
 switchport access vlan 10
interface GigabitEthernet1/2
 description PC-FIN-1A
 switchport mode access
 switchport access vlan 20
end
```

### SW-ANDAR2 (A2, IOSvL2 (15.x))

```text
hostname SW-ANDAR2
vlan 10
 name ADMINISTRATIVO
vlan 20
 name FINANCEIRO
interface GigabitEthernet0/1
 description UPLINK SW-CORE
 switchport trunk encapsulation dot1q
 switchport mode trunk
interface GigabitEthernet1/1
 description PC-FIN-2A
 switchport mode access
 switchport access vlan 20
interface GigabitEthernet1/2
 description PC-ADM-2A
 switchport mode access
 switchport access vlan 10
end
```

### Hosts Linux

**SRV-FATURA** (SRV, opcional: não é usado nos passos)

```sh
hostname srv-fatura
ip link set eth0 up
ip addr add 10.20.30.10/24 dev eth0
ip route add default via 10.20.30.1
```

**PC-ADM-1A** (ADM1, opcional: não é usado nos passos)

```sh
hostname pc-adm-1a
ip link set eth0 up
ip addr add 10.20.10.11/24 dev eth0
ip route add default via 10.20.10.1
```

**PC-FIN-1A** (FIN1)

```sh
hostname pc-fin-1a
ip link set eth0 up
ip addr add 10.20.20.11/24 dev eth0
ip route add default via 10.20.20.1
```

**PC-FIN-2A** (FIN2)

```sh
hostname pc-fin-2a
ip link set eth0 up
ip addr add 10.20.20.12/24 dev eth0
ip route add default via 10.20.20.1
```

**PC-ADM-2A** (ADM2)

```sh
hostname pc-adm-2a
ip link set eth0 up
ip addr add 10.20.10.12/24 dev eth0
ip route add default via 10.20.10.1
```

## 4. Antes de começar

Ligue tudo e espere cerca de 1 minuto (STP e CDP). Gere tráfego nos hosts dos dois andares antes dos passos de tabela MAC.

Nos equipamentos Cisco, entre em modo privilegiado (`enable`) antes dos comandos `show`.

## 5. Passos

Em cada passo: rode o comando no laboratório, compare com "O que conferir" e registre o resultado no modelo (`docs/roteiros/MODELO-RESULTADO.md`). A saída do simulador da Central vem logo abaixo, para comparação; tempos, contadores e endereços MAC não precisam bater.

### Sintoma

**Passo 1.** Em PC-FIN-2A: `ping -c 3 10.20.20.1`

O que conferir: 100% de perda e "Destination Host Unreachable" vindo do próprio host: nem o ARP do gateway é respondido (falha antes do roteamento).

<details><summary>Saída do simulador da Central</summary>

```text
PING 10.20.20.1 (10.20.20.1) 56(84) bytes of data.
From 10.20.20.12 icmp_seq=1 Destination Host Unreachable
From 10.20.20.12 icmp_seq=2 Destination Host Unreachable
From 10.20.20.12 icmp_seq=3 Destination Host Unreachable

--- 10.20.20.1 ping statistics ---
3 packets transmitted, 0 received, 100% packet loss, time 2006ms
```

</details>

**Passo 2.** Em PC-FIN-1A: `ping -c 3 10.20.30.10`

O que conferir: 0% de perda: o Financeiro do 1º andar funciona (mesma VLAN, outro tronco).

<details><summary>Saída do simulador da Central</summary>

```text
PING 10.20.30.10 (10.20.30.10) 56(84) bytes of data.
64 bytes from 10.20.30.10: icmp_seq=1 ttl=62 time=3.80 ms
64 bytes from 10.20.30.10: icmp_seq=2 ttl=62 time=4.00 ms
64 bytes from 10.20.30.10: icmp_seq=3 ttl=62 time=3.60 ms

--- 10.20.30.10 ping statistics ---
3 packets transmitted, 3 received, 0% packet loss, time 2006ms
rtt min/avg/max/mdev = 3.600/3.800/4.000/0.141 ms
```

</details>

**Passo 3.** Em PC-ADM-2A: `ping -c 3 10.20.30.10`

O que conferir: 0% de perda: o Administrativo do 2º andar funciona (mesmo tronco, outra VLAN).

<details><summary>Saída do simulador da Central</summary>

```text
PING 10.20.30.10 (10.20.30.10) 56(84) bytes of data.
64 bytes from 10.20.30.10: icmp_seq=1 ttl=62 time=3.80 ms
64 bytes from 10.20.30.10: icmp_seq=2 ttl=62 time=4.00 ms
64 bytes from 10.20.30.10: icmp_seq=3 ttl=62 time=3.60 ms

--- 10.20.30.10 ping statistics ---
3 packets transmitted, 3 received, 0% packet loss, time 2006ms
rtt min/avg/max/mdev = 3.600/3.800/4.000/0.141 ms
```

</details>

### Causa

**Passo 4.** Em SW-CORE: `show interfaces trunk`

O que conferir: Gi0/2 (tronco do 2º andar) com "Vlans allowed on trunk" = 10,30: a VLAN 20 não passa. Gi0/1 com 10,20,30.

<details><summary>Saída do simulador da Central</summary>

```text
Port        Mode             Encapsulation  Status        Native vlan
Gi0/1       on               802.1q         trunking      1
Gi0/2       on               802.1q         trunking      1

Port        Vlans allowed on trunk
Gi0/1       10,20,30
Gi0/2       10,30

Port        Vlans allowed and active in management domain
Gi0/1       10,20,30
Gi0/2       10,30

Port        Vlans in spanning tree forwarding state and not pruned
Gi0/1       10,20,30
Gi0/2       10,30
```

</details>

**Passo 5.** Em SW-ANDAR2: `show interfaces trunk`

O que conferir: No acesso, o tronco permite todas as VLANs (1-4094): o bloqueio está só do lado do núcleo.

<details><summary>Saída do simulador da Central</summary>

```text
Port        Mode             Encapsulation  Status        Native vlan
Gi0/1       on               802.1q         trunking      1

Port        Vlans allowed on trunk
Gi0/1       1-4094

Port        Vlans allowed and active in management domain
Gi0/1       1,10,20

Port        Vlans in spanning tree forwarding state and not pruned
Gi0/1       1,10,20
```

</details>

**Passo 6.** Em SW-CORE: `show mac address-table vlan 20`

O que conferir: Nenhuma entrada da VLAN 20 na porta Gi0/2 (o núcleo nunca recebe quadros do PC-FIN-2A). Pode haver entradas em Gi0/1 (1º andar).

<details><summary>Saída do simulador da Central</summary>

```text
          Mac Address Table
-------------------------------------------

Vlan    Mac Address       Type        Ports
----    -----------       --------    -----
  20    5254.9f51.140a    DYNAMIC     Gi0/1
Total Mac Addresses for this criterion: 1
```

</details>

### Ruído

**Passo 7.** Em SW-CORE: `show logging | include NATIVE`

O que conferir: %CDP-4-NATIVE_VLAN_MISMATCH no tronco do 1º andar (nativa 1 × 99). É real, mas não é a causa. Num switch real também podem aparecer %SPANTREE-2-BLOCK_PVID_* bloqueando só as VLANs nativas desse tronco.

<details><summary>Saída do simulador da Central</summary>

```text
Dec  7 07:58:20.000: %CDP-4-NATIVE_VLAN_MISMATCH: Native VLAN mismatch discovered on GigabitEthernet0/1 (1), with SW-ANDAR1 GigabitEthernet0/1 (99).
Dec  7 07:59:20.000: %CDP-4-NATIVE_VLAN_MISMATCH: Native VLAN mismatch discovered on GigabitEthernet0/1 (1), with SW-ANDAR1 GigabitEthernet0/1 (99).
Dec  7 08:00:20.000: %CDP-4-NATIVE_VLAN_MISMATCH: Native VLAN mismatch discovered on GigabitEthernet0/1 (1), with SW-ANDAR1 GigabitEthernet0/1 (99).
Dec  7 08:01:20.000: %CDP-4-NATIVE_VLAN_MISMATCH: Native VLAN mismatch discovered on GigabitEthernet0/1 (1), with SW-ANDAR1 GigabitEthernet0/1 (99).
Dec  7 08:02:20.000: %CDP-4-NATIVE_VLAN_MISMATCH: Native VLAN mismatch discovered on GigabitEthernet0/1 (1), with SW-ANDAR1 GigabitEthernet0/1 (99).
Dec  7 08:03:20.000: %CDP-4-NATIVE_VLAN_MISMATCH: Native VLAN mismatch discovered on GigabitEthernet0/1 (1), with SW-ANDAR1 GigabitEthernet0/1 (99).
Dec  7 08:04:20.000: %CDP-4-NATIVE_VLAN_MISMATCH: Native VLAN mismatch discovered on GigabitEthernet0/1 (1), with SW-ANDAR1 GigabitEthernet0/1 (99).
Dec  7 08:05:20.000: %CDP-4-NATIVE_VLAN_MISMATCH: Native VLAN mismatch discovered on GigabitEthernet0/1 (1), with SW-ANDAR1 GigabitEthernet0/1 (99).
Dec  7 08:06:20.000: %CDP-4-NATIVE_VLAN_MISMATCH: Native VLAN mismatch discovered on GigabitEthernet0/1 (1), with SW-ANDAR1 GigabitEthernet0/1 (99).
Dec  7 08:07:20.000: %CDP-4-NATIVE_VLAN_MISMATCH: Native VLAN mismatch discovered on GigabitEthernet0/1 (1), with SW-ANDAR1 GigabitEthernet0/1 (99).
Dec  7 08:08:20.000: %CDP-4-NATIVE_VLAN_MISMATCH: Native VLAN mismatch discovered on GigabitEthernet0/1 (1), with SW-ANDAR1 GigabitEthernet0/1 (99).
Dec  7 08:09:20.000: %CDP-4-NATIVE_VLAN_MISMATCH: Native VLAN mismatch discovered on GigabitEthernet0/1 (1), with SW-ANDAR1 GigabitEthernet0/1 (99).
Dec  7 08:10:20.000: %CDP-4-NATIVE_VLAN_MISMATCH: Native VLAN mismatch discovered on GigabitEthernet0/1 (1), with SW-ANDAR1 GigabitEthernet0/1 (99).
Dec  7 08:11:20.000: %CDP-4-NATIVE_VLAN_MISMATCH: Native VLAN mismatch discovered on GigabitEthernet0/1 (1), with SW-ANDAR1 GigabitEthernet0/1 (99).
Dec  7 08:12:20.000: %CDP-4-NATIVE_VLAN_MISMATCH: Native VLAN mismatch discovered on GigabitEthernet0/1 (1), with SW-ANDAR1 GigabitEthernet0/1 (99).
```

</details>

### Correção

**Passo 8.** Em SW-CORE, configurar:

```text
configure terminal
interface GigabitEthernet0/2
switchport trunk allowed vlan add 20
end
```

O que conferir: Comandos aceitos. Use "add": "switchport trunk allowed vlan 20" sem "add" substituiria a lista e derrubaria as VLANs 10 e 30.

<details><summary>Saída do simulador da Central</summary>

```text
Enter configuration commands, one per line.  End with CNTL/Z.
```

</details>

**Passo 9.** Aguardar 5 s. Alguns segundos bastam.

### Verificação

**Passo 10.** Em SW-CORE: `show interfaces trunk`

O que conferir: Gi0/2 com 10,20,30 permitidas e encaminhando.

<details><summary>Saída do simulador da Central</summary>

```text
Port        Mode             Encapsulation  Status        Native vlan
Gi0/1       on               802.1q         trunking      1
Gi0/2       on               802.1q         trunking      1

Port        Vlans allowed on trunk
Gi0/1       10,20,30
Gi0/2       10,20,30

Port        Vlans allowed and active in management domain
Gi0/1       10,20,30
Gi0/2       10,20,30

Port        Vlans in spanning tree forwarding state and not pruned
Gi0/1       10,20,30
Gi0/2       10,20,30
```

</details>

**Passo 11.** Em PC-FIN-2A: `ping -c 3 10.20.20.1`

O que conferir: 0% de perda (a primeira resposta pode demorar por causa do ARP).

<details><summary>Saída do simulador da Central</summary>

```text
PING 10.20.20.1 (10.20.20.1) 56(84) bytes of data.
64 bytes from 10.20.20.1: icmp_seq=1 ttl=63 time=2.20 ms
64 bytes from 10.20.20.1: icmp_seq=2 ttl=63 time=2.40 ms
64 bytes from 10.20.20.1: icmp_seq=3 ttl=63 time=2.00 ms

--- 10.20.20.1 ping statistics ---
3 packets transmitted, 3 received, 0% packet loss, time 2006ms
rtt min/avg/max/mdev = 2.000/2.200/2.400/0.141 ms
```

</details>

**Passo 12.** Em PC-FIN-2A: `ping -c 3 10.20.30.10`

O que conferir: 0% de perda: o Financeiro do 2º andar alcança o faturamento.

<details><summary>Saída do simulador da Central</summary>

```text
PING 10.20.30.10 (10.20.30.10) 56(84) bytes of data.
64 bytes from 10.20.30.10: icmp_seq=1 ttl=62 time=3.80 ms
64 bytes from 10.20.30.10: icmp_seq=2 ttl=62 time=4.00 ms
64 bytes from 10.20.30.10: icmp_seq=3 ttl=62 time=3.60 ms

--- 10.20.30.10 ping statistics ---
3 packets transmitted, 3 received, 0% packet loss, time 2006ms
rtt min/avg/max/mdev = 3.600/3.800/4.000/0.141 ms
```

</details>

**Passo 13.** Em PC-ADM-2A: `ping -c 3 10.20.30.10`

O que conferir: Continua com 0% de perda (a correção não afetou o Administrativo).

<details><summary>Saída do simulador da Central</summary>

```text
PING 10.20.30.10 (10.20.30.10) 56(84) bytes of data.
64 bytes from 10.20.30.10: icmp_seq=1 ttl=62 time=3.80 ms
64 bytes from 10.20.30.10: icmp_seq=2 ttl=62 time=4.00 ms
64 bytes from 10.20.30.10: icmp_seq=3 ttl=62 time=3.60 ms

--- 10.20.30.10 ping statistics ---
3 packets transmitted, 3 received, 0% packet loss, time 2006ms
rtt min/avg/max/mdev = 3.600/3.800/4.000/0.141 ms
```

</details>

## 6. Diferenças esperadas (não contam como erro)

- IOSvL2 não tem portas FastEthernet: as portas de acesso dos andares viram GigabitEthernet1/1 e 1/2 (tabela de mapeamento acima). Os comandos dos passos usam os nomes do simulador; troque conforme a tabela.
- O simulador não tem STP: no laboratório real, a native VLAN divergente no tronco do 1º andar também gera %SPANTREE-2-RECV_PVID_ERR / BLOCK_PVID_* e bloqueia, nesse tronco, apenas as VLANs nativas envolvidas (1 e 99). As VLANs 10, 20 e 30 não são afetadas.
- Endereços MAC, tempos e "Holdtme" do CDP serão diferentes. Sem domínio VTP configurado, as VLANs não se propagam entre os switches (como no cenário).
- Mensagens de log terão data e hora do laboratório. No simulador da Central, o cenário começa com horas de histórico já acumulado.

## 7. Quando algo não bater

Anote no modelo de resultado a versão da imagem, o passo, a saída real (sem dados de empresas reais) e abra um relato em https://github.com/miqueiaslandim/rota-das-redes/issues/new (modelo "Erro técnico na simulação").

