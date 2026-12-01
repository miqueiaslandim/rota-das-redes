# Central de Operações — validação técnica dos incidentes

> **Contém as respostas dos incidentes.** Documento para revisores técnicos e mantenedores.

Este documento lista o que a Central afirma sobre o comportamento do IOS em cada incidente, como o simulador reproduz isso, de onde vem a afirmação e com que confiança. Ele acompanha os roteiros de laboratório em `docs/roteiros/`.

## Níveis de confiança

| Nível | Significado |
|---|---|
| **A — documentado (fonte primária)** | Documentação da Cisco ou RFC descreve o comportamento. |
| **B — documentado (fonte secundária)** | Saídas reais publicadas em fóruns da Cisco ou material de laboratório; consistentes entre si. |
| **C — prática de campo** | Comportamento conhecido de quem opera IOS, sem fonte pública localizada nesta revisão. Precisa de confirmação em laboratório. |
| **S — simplificação** | O simulador se afasta do IOS de propósito (didática ou escopo). Está declarado em "Limites da simulação". |

**Situação geral (1º de dezembro de 2026):** nenhuma afirmação foi confirmada ainda em IOS real nesta etapa. Os roteiros reproduzíveis estão prontos (`docs/roteiros/`) e a rodada em laboratório (CML, EVE-NG ou GNS3) está no checklist da versão beta como pendência. Até lá, "A" e "B" significam "fundamentado em documentação", não "confirmado em laboratório".

## Incidente 1 — INC-4821, OSPF com MTU divergente

| Afirmação | Comportamento no simulador | Fonte | Nível |
|---|---|---|---|
| Com IP MTU diferente nas pontas, a adjacência não passa da troca de DBD: o lado de MTU menor fica em EXSTART e o de MTU maior em EXCHANGE. | R3 (1400) em EXSTART, R2 (1500) em EXCHANGE; sem FULL, R3 só tem rotas conectadas. | Cisco Doc 13684; RFC 2328, seção 10.6 | A |
| O DBD é rejeitado quando o MTU anunciado é maior que o MTU da interface que recebe. | Debug em R3: "Nbr 10.255.0.2 has larger interface MTU". | RFC 2328, 10.6; Cisco Doc 13684 | A (regra); C (texto exato do debug) |
| Após 25 retransmissões a adjacência cai com "Too many retransmissions"; cerca de 60 s depois aparece "Ignore timer expired"; o ciclo se repete. | Mensagens nos dois lados (R3 "from EXSTART to DOWN", R2 "from EXCHANGE to DOWN"), a cada ~185 s. | Cisco Doc 119433 (limite de 25); fóruns da Cisco com logs reais (intervalo de 60 s; ciclo de ~3 min) | A (limite) / B (cadência) |
| `ip mtu` muda só o IP MTU: `show interfaces` continua com "MTU 1500 bytes"; `show ip interface` mostra "MTU is 1400 bytes". | Igual. | Referência de comandos do IOS | A |
| Mudar o MTU com a adjacência já FULL não derruba a vizinhança; o problema aparece no próximo reinício. | Igual (mudança "latente"). | RFC 2328 (o MTU só é verificado na troca de DBD) | A |
| `ip ospf mtu-ignore` sobe a adjacência, mas a divergência continua. | Classificado como contorno. | Cisco Doc 13684 | A |
| Durante a janela de 60 s do "ignore timer" a tabela de vizinhos pode mostrar o vizinho em DOWN/INIT. | O simulador mantém EXSTART/EXCHANGE nessa janela. | — | S |

## Incidente 2 — INC-5530, VLAN fora da lista do tronco

| Afirmação | Comportamento no simulador | Fonte | Nível |
|---|---|---|---|
| Uma VLAN fora da lista `switchport trunk allowed vlan` não atravessa o tronco; os quadros com essa tag são descartados. | VLAN 20 não passa em SW-CORE Gi0/2; PC-FIN-2A não resolve o ARP do gateway. | Documento técnico na Cisco Community (allowed VLANs) | B |
| `switchport trunk allowed vlan 20` (sem `add`) substitui a lista. | Igual: derruba 10 e 30 e é classificado como prejudicial. | Mesmo documento; referência de comandos | A |
| `show interfaces trunk` mostra a lista por porta em três blocos (allowed, allowed and active, forwarding). | Igual. | Referência de comandos | A |
| Native VLAN divergente gera %CDP-4-NATIVE_VLAN_MISMATCH a cada minuto e não afeta quadros com tag. | Igual (ruído do cenário). | Cisco Community (documento técnico sobre a mensagem) | B |
| Com native divergente, o PVST+ também bloqueia as VLANs nativas daquele tronco (%SPANTREE-2-BLOCK_PVID_*). | Não simulado (sem STP). Não muda a conclusão do incidente. | Prática de campo | S / C |
| Em IOS com suporte a ISL, `switchport mode trunk` exige `switchport trunk encapsulation dot1q` antes. | O simulador rejeita com a mensagem do IOS; a configuração inicial já traz a linha. | Referência de comandos; laboratórios publicados | B |
| `show interfaces switchport`: tronco com `mode trunk` mostra "Negotiation of Trunking: On" (DTP ativo); porta de acesso mostra "Off"; `switchport nonegotiate` desliga. Sem encapsulamento configurado, "Administrative Trunking Encapsulation: negotiate". | Corrigido nesta etapa (antes o simulador invertia On/Off e sempre mostrava dot1q). | Saídas reais na Cisco Community | B |

## Incidente 3 — INC-6114, next-hop BGP inacessível

| Afirmação | Comportamento no simulador | Fonte | Nível |
|---|---|---|---|
| Em iBGP, o NEXT_HOP aprendido via eBGP é repassado sem alteração. | R2 recebe 203.0.113.0/24 com next hop 198.51.100.1. | RFC 4271, 5.1.3; Cisco Doc 218027 | A |
| Caminho com next hop inacessível fica válido (`*`), não é o melhor, aparece como "(inaccessible)" e "no best path", e não entra na tabela de rotas. | Igual: `* i`, "(inaccessible)", "no best path", "% Network not in table". | Cisco Doc 13753; Cisco Doc 218027 | A |
| Correções válidas: `next-hop-self` na borda, ou tornar o next hop alcançável pelo IGP (rede do provedor como passiva) ou por rota estática. | Igual (estática com nota menor por manutenção manual). | Cisco Doc 218027 | A |
| Por padrão o IOS resolve o next hop BGP também pela rota padrão. | Uma rota padrão em R2 torna o caminho válido (classificada como contorno). | Cisco (Selective BGP Next-Hop Route Filtering) | A |
| No IOS 15.x, com `bgp default ipv4-unicast` (padrão), o running-config do BGP é plano: `network` antes dos vizinhos, sem bloco `address-family`. | Corrigido nesta etapa (antes mostrava um bloco `address-family ipv4`). | Configurações reais publicadas em fóruns da Cisco | B / C |
| Vizinhos aparecem em ordem crescente de endereço no running-config e no `show ip bgp summary`. | Corrigido nesta etapa. | Saídas reais publicadas | B / C |
| Rotas originadas localmente aparecem com LocPrf em branco e Weight 32768 em `show ip bgp`. | Corrigido nesta etapa (antes mostrava 100). | Exemplos da referência de comandos | B |
| Depois de configurar `next-hop-self`, o IOS pode só reanunciar no próximo update; `clear ip bgp <vizinho> soft out` aplica na hora. | O comando é aceito; a convergência é encurtada. | Prática de campo | C |
| `show ip route <prefixo BGP>` no IOS real pode trazer linhas extras ("Tag 65000", "AS Hops 1", "Route tag", "MPLS label: none") e "from" no bloco de descrição. | O simulador mostra a forma resumida. | — | C (conferir no laboratório) |

## Comportamentos gerais do terminal

| Afirmação | Comportamento no simulador | Nível |
|---|---|---|
| A forma `no` aceita os argumentos da forma positiva: `no ip mtu 1400`, `no switchport trunk allowed vlan 10,30`, `no ip ospf hello-interval 5`. | Corrigido nesta etapa (antes respondia "% Invalid input"). Comandos sem argumentos continuam rejeitando sobras (`no shutdown agora`). | C |
| `no router ospf <pid>` / `no router bgp <asn>` removem o processo; `no hostname` volta ao nome padrão. | Implementado nesta etapa; remover o OSPF de R3 conta como impacto. | A |
| A idade de uma rota em `show ip route` é o tempo desde que ela entrou na tabela (hh:mm:ss; depois XdYYh e XwYd). | Corrigido nesta etapa: rota recém-aprendida aparece com segundos; rotas antigas seguem a vizinhança ou sessão que as trouxe. Antes havia um deslocamento artificial de 2 a 12 min e um "00:05:12" fixo no detalhe. | A (formato) |
| A versão da tabela BGP é a mesma em `show ip bgp` e `show ip bgp summary` e cresce quando um caminho passa a ser o melhor. | Corrigido nesta etapa (as duas saídas mostravam números diferentes). | B |
| `show clock` mostra o dia da semana certo para a data simulada. | Corrigido nesta etapa. | A |
| Hosts Linux sem privilégio de administrador não alteram endereço ou rota. | `ip addr add`/`ip route add` respondem "RTNETLINK answers: Operation not permitted". | A (mensagem do Linux) |
| Coerência de histórico: no incidente 3, a adjacência OSPF R1–R2 e a sessão iBGP têm a idade da troca do roteador registrada nos logs (~9 h). | Corrigido nesta etapa (a adjacência aparecia com 12 dias, contradizendo os logs). | — |

## Fontes

- Cisco — Why Are OSPF Neighbors Stuck in Exstart/Exchange State? (Doc ID 13684): https://www.cisco.com/c/en/us/support/docs/ip/open-shortest-path-first-ospf/13684-12.html
- Cisco — Troubleshoot the "OSPF Neighbor Down: Too many retransmissions" Error Message (Doc ID 119433): https://www.cisco.com/c/en/us/support/docs/ip/open-shortest-path-first-ospf/119433-technote-ospf-00.html
- Cisco — Understand OSPF Neighbor States (Doc ID 13685) e show ip ospf neighbor (Doc ID 13688)
- RFC 2328 — OSPF Version 2, seção 10.6: https://www.rfc-editor.org/rfc/rfc2328#section-10.6
- Cisco Community — How to define the VLANs allowed on a trunk link: https://community.cisco.com/t5/networking-knowledge-base/how-to-define-the-vlans-allowed-on-a-trunk-link/ta-p/3131083
- Cisco Community — Frequent %CDP-4-NATIVE_VLAN_MISMATCH syslog messages: https://community.cisco.com/t5/networking-documents/frequent-cdp-4-nvlanmismatch-or-cdp-4-native-vlan-mismatch/tac-p/3130901
- Cisco Community — saídas de `show interfaces switchport` com "Negotiation of Trunking" (tronco: On; acesso estático: Off): https://community.cisco.com/t5/switching/access-mode-vlan/m-p/1920162 e https://community.cisco.com/t5/switching/c9200-48p-administrative-mode-static-access-version-17-06-06a/m-p/5016683
- Cisco Community — logs reais com "Too many retransmissions" seguido de "Ignore timer expired" 60 s depois: https://community.cisco.com/t5/switching/ospf-to-many-retransmissions/m-p/1610908
- Cisco — Troubleshoot Border Gateway Protocol Basics (Doc ID 218027): https://www.cisco.com/c/en/us/support/docs/ip/border-gateway-protocol-bgp/218027-troubleshoot-border-gateway-protocol-bas.html
- Cisco — BGP Best Path Selection Algorithm (Doc ID 13753): https://www.cisco.com/c/en/us/support/docs/ip/border-gateway-protocol-bgp/13753-25.html
- RFC 4271 — BGP-4, seção 5.1.3: https://www.rfc-editor.org/rfc/rfc4271#section-5.1.3
- RFC 5737 (endereços de documentação) e RFC 6996 (ASNs privados)

## Como esta validação é mantida

- `tests/node/noc-consolidacao.test.js` (bloco "fidelidade ao IOS") e `tests/node/noc.test.js` fixam os comportamentos acima.
- `tests/node/roteiros.test.js` garante que cada ponto de verificação dos roteiros de laboratório continua valendo no simulador.
- Divergências encontradas em laboratório entram como relato no GitHub (modelo "Erro técnico na simulação") e, uma vez confirmadas, viram teste antes da correção.
