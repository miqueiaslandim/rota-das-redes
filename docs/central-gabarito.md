# Central de Operações — gabarito dos incidentes

> **Contém as respostas.** Para quem revisa ou mantém os cenários. Se você quer treinar, atenda os chamados antes de ler.

Todos os nomes de empresa, pessoas e chamados são fictícios. Endereços públicos são de documentação (RFC 5737) e os ASNs são privados (RFC 6996).

---

## INC-4821 — Filial Recife sem acesso ao ERP (OSPF)

**Topologia:** R1-MATRIZ — R2-WAN — R3-FILIAL, OSPF área 0. ERP em 10.10.1.10 (atrás de R1); caixa em 10.30.1.20 (atrás de R3).

**Causa raiz:** `ip mtu 1400` em R3 Gi0/0 (R2 Gi0/1 com 1500), aplicado na janela CHG-1907 com um shut/no shut da interface. Pela RFC 2328 (10.6) o DBD com MTU maior que o da interface é rejeitado: R3 fica em **EXSTART**, R2 em **EXCHANGE**, a adjacência cai por "Too many retransmissions" e recomeça. Sem FULL, R3 não aprende rotas.

**Evidências-chave:** vizinhança fora de FULL (`show ip ospf neighbor` em R2 ou R3); R3 só com rotas conectadas; área/timers/tipo de rede compatíveis (`show ip ospf interface`); `MTU is 1400 bytes` / `ip mtu 1400` em R3; logs de retransmissão. Secundárias: debug `has larger interface MTU`, ping falhando, enlace up/up.

**Distrações:** custo OSPF 20 em R2 Gi0/1 (inofensivo); queda da LAN da filial há dois dias (já resolvida).

| Mudança | Classificação |
|---|---|
| `no ip mtu` em R3 Gi0/0 | Correção |
| `ip ospf mtu-ignore` | Contorno (a divergência continua no plano de dados; a Cisco recomenda igualar o MTU) |
| `ip mtu 1400` também em R2 | Contorno (reduz o MTU do enlace sem motivo) |
| rota estática para contornar o OSPF | Contorno |
| mudar timers/área/tipo de rede só de um lado | Desnecessária ou prejudicial (decidido por ablação) |
| desligar interface de produção | Prejudicial |

**Atenção ao comportamento real simulado:** mudar o MTU com a adjacência já FULL **não** derruba a vizinhança (o MTU só é conferido na troca de DBD); o problema aparece no próximo reinício (`clear ip ospf process`, queda de interface).

---

## INC-5530 — Financeiro do 2º andar sem acesso ao faturamento (VLAN/tronco)

**Topologia:** SW-CORE (L3, SVIs 10/20/30) com troncos para SW-ANDAR1 (Gi0/1) e SW-ANDAR2 (Gi0/2). Financeiro = VLAN 20.

**Causa raiz:** em SW-CORE Gi0/2, `switchport trunk allowed vlan 10,30` (VLAN 20 esquecida na "padronização dos troncos"). O SW-ANDAR2 permite todas e envia a VLAN 20; o núcleo descarta. O PC-FIN-2A não resolve ARP do gateway (10.20.20.1).

**Evidências-chave:** PC-FIN-2A não alcança o próprio gateway; outros setores/andares funcionam; VLAN 20 existe e Fa0/1 está nela (SW-ANDAR2); `show interfaces trunk` no núcleo com Gi0/2 = 10,30. Secundárias: núcleo não aprende o MAC do PC-FIN-2A na VLAN 20; SVI Vlan20 up/up.

**Distração (ruído real):** `%CDP-4-NATIVE_VLAN_MISMATCH` no tronco do 1º andar (native 99 × 1). É um erro de configuração real, mas não afeta quadros com tag e o Financeiro do 1º andar funciona.

| Mudança | Classificação |
|---|---|
| `switchport trunk allowed vlan add 20` em SW-CORE Gi0/2 (ou lista explícita com 20) | Correção |
| `no switchport trunk allowed vlan` / `allowed vlan all` | Contorno (contraria a padronização) |
| alinhar a native VLAN do tronco do 1º andar | Higiene (válida, mas não relacionada) |
| `switchport trunk allowed vlan 20` (sem `add`) | Prejudicial: substitui a lista e derruba as VLANs 10 e 30 do 2º andar — erro clássico |
| mover o PC do Financeiro para a VLAN 10 | Prejudicial (quebra a segmentação) |

---

## INC-6114 — Usuários sem acesso ao portal do parceiro (BGP)

**Topologia:** ISP-TRANSITO (AS 65000) —eBGP— R1-BORDA (AS 65010) —iBGP + OSPF— R2-NUCLEO — usuários 192.0.2.0/25. Portal em 203.0.113.10 (anunciado pelo provedor como 203.0.113.0/24).

**Causa raiz:** na troca do núcleo, a configuração foi refeita "do modelo padrão" e o `neighbor 10.30.12.2 next-hop-self` de R1 não voltou. Em iBGP o NEXT_HOP vindo do eBGP é repassado sem alteração: R2 recebe o prefixo com next-hop 198.51.100.1, que não está no OSPF. O caminho fica `* i` (válido, não melhor), `(inaccessible)`, `no best path`, e não entra na RIB. O PC recebe "Destination Net Unreachable" de R2.

**Evidências-chave:** sessões eBGP e iBGP Established com prefixos recebidos; R1 com `*>` para 203.0.113.0/24; R2 com next-hop inaccessible; R2 sem rota para 198.51.100.1. Secundárias: running-config de R1 sem next-hop-self; ping falhando do PC e funcionando em R1; OSPF R1–R2 FULL.

| Mudança | Classificação |
|---|---|
| `neighbor 10.30.12.2 next-hop-self` em R1 | Correção |
| `network 198.51.100.0 0.0.0.3 area 0` em R1 **com** `passive-interface Gi0/0` | Correção (alternativa válida) |
| o mesmo **sem** passive-interface | Contorno (hellos OSPF para fora da organização) |
| rota estática em R2 para 198.51.100.0/30 | Correção alternativa (a Cisco cita a opção; nota 16/20 por ser manutenção manual) |
| rota padrão estática em R2 | Contorno (tira do BGP a decisão). Por padrão o IOS resolve o next-hop pela rota padrão, então a rota BGP também fica válida; isso pode ser evitado com *Selective BGP Next-Hop Route Filtering* |
| qualquer mudança no ISP | Viola proteção (equipamento de terceiro) |
| `neighbor 198.51.100.1 shutdown` | Prejudicial |

---

## Verificações automáticas por incidente

Cada incidente define `servico` (o sintoma sumiu), `raiz` (o estado anômalo sumiu) e `protecao` (nada que funcionava quebrou). Os testes em `tests/node/noc.test.js` exercitam as correções, contornos e erros acima.
