# Gabarito e rubricas (somente para o moderador)

> Não compartilhe com os participantes antes da sessão.

## Pré e pós-teste (cada forma vale 10)

Cada questão vale 2: **1 ponto pela escolha certa** e **1 ponto pelo "por quê"** (ou, nas questões abertas, a rubrica indicada). O "por quê" vale o ponto se trouxer a ideia central abaixo, com outras palavras.

| Item | Escolha | Ideia central do "por quê" | Habilidade |
|---|---|---|---|
| A1 / B1 | (a) | Os hellos estão passando (o vizinho aparece e saiu de INIT/2WAY); a troca de DBD é que trava. Área, hello/dead e autenticação errados impediriam a vizinhança antes disso. MTU diferente é a causa típica de EXSTART/EXCHANGE. | Interpretar estado OSPF (P5) |
| A2 / B2 | (a) | O tronco do núcleo não libera a VLAN; o comando é `switchport trunk allowed vlan add 30` (A2, em Gi1/0/5) ou `add 50` (B2, em Gi1/0/4). **Sem o `add`, o comando substitui a lista e derruba as outras VLANs** — se faltar o `add`, o ponto não vale. | Localizar falha de VLAN e corrigir sem efeito colateral (P5, P7) |
| A3 | (a) | Rota recebida por iBGP com next hop que o roteador não alcança fica válida, mas não é a melhor; conferir a rota para o next hop. Com a sessão caída a rota nem estaria na tabela. | Interpretar BGP (P5) |
| B3 | (a) | `next-hop-self` faz a borda anunciar a si mesma como next hop, que o núcleo alcança pelo IGP. A rota padrão estática é contorno; `clear` e local-preference não tornam o next hop alcançável. | Escolher correção da causa (P7) |
| A4 / B4 | (a) | É o teste que dá resultados diferentes conforme a hipótese: se a matriz alcança o servidor (A4) ou se o PC não alcança nem o gateway (B4), uma hipótese cai. Reiniciar não é evidência e pode causar impacto. | Método: evidência que separa hipóteses (P6) |
| A5 / B5 | aberta | 2 pontos se citar **as duas**: (1) teste fim a fim a partir de quem tinha o problema (ping/traceroute/acesso ao serviço) **e** (2) estado do protocolo ou da tabela que comprova a causa resolvida (vizinhança FULL, rota instalada, VLAN no tronco) ou que outros serviços continuam funcionando (B5). 1 ponto se citar só uma. Salvar a configuração conta como bônus anotado, não como ponto. | Validar a recuperação (P8) |

## Tarefas de transferência (cada uma vale 8)

Cada pergunta: **2** = completa e correta; **1** = parcialmente certa ou sem a evidência; **0** = errada ou em branco.

### T1 — OSPF, loja 12

1. **Causa:** IP MTU diferente nas pontas do enlace (1500 em R-AGREG Gi0/1, 1492 em R-LOJA12 Gi0/0), o que trava a troca de DBD (EXCHANGE/EXSTART). Evidência: os dois `show ip interface … MTU` e o estado da vizinhança. (1 ponto se disser só "MTU" sem evidência.)
2. **Mudança:** como a operadora **exige** 1492, o certo é igualar **em 1492** a outra ponta: `ip mtu 1492` em R-AGREG Gi0/1. Tirar o `ip mtu 1492` da loja seria errado aqui. (Esta pergunta mede transferência: no incidente da Central, a correção era voltar ao padrão; aqui o contexto inverte.) 1 ponto se propuser só "igualar o MTU" sem dizer o valor ou o lado.
3. **Validação:** vizinhança FULL nos dois lados, rota para a rede da loja / do sistema instalada, teste do caixa ao sistema; opcional: `ping … size 1492 df-bit` passando. (1 ponto se citar só um.)
4. **Por que não mtu-ignore:** a adjacência sobe, mas R-AGREG continua achando que pode mandar 1500 bytes num enlace que só leva 1492; pacotes grandes (inclusive atualizações OSPF grandes) podem ser descartados ou fragmentados. Mascara a divergência em vez de corrigir.

### T2 — VLAN de voz

1. **Causa:** a VLAN 40 não está na lista permitida do tronco Gi0/3 do SW-DIST (10,20,30). Evidência: `show interfaces trunk` nas duas pontas (SW-ANDAR3 libera tudo e tem a VLAN 40 ativa) e o telefone sem alcançar nem o gateway.
2. **Comando:** no SW-DIST, `interface GigabitEthernet0/3` e `switchport trunk allowed vlan add 40`. Sem `add`: no máximo 1 ponto (e só se a lista escrita incluir 10, 20, 30 e 40).
3. **Validação:** `show interfaces trunk` com a 40 permitida e ativa; telefone alcança 10.40.3.1 e registra; PC continua alcançando 10.10.3.1.
4. **Risco de `allowed vlan all`:** leva para o andar VLANs que ele não precisa (broadcast, spanning tree, segmentação e segurança) e contraria o padrão de listas explícitas. Funciona, mas é contorno.

### T3 — BGP, universidade

1. **Causa:** o R-EDGE repassa a rota por iBGP com o next hop da operadora (203.0.113.9), que o R-CORE não alcança: `(inaccessible)`, `no best path`, `% Network not in table`.
2. **Mudança:** no R-EDGE, `router bgp 64700` e `neighbor 172.16.12.2 next-hop-self`. Também vale (2 pontos) anunciar o enlace da operadora no OSPF **como interface passiva**. Sem passiva: 1 ponto.
3. **Validação:** `show ip bgp` no R-CORE com `*>i 198.51.100.0/24` e next hop 172.16.12.1; rota instalada (`show ip route 198.51.100.80`); ping do PC ao 198.51.100.80.
4. **Rota padrão estática:** faz o tráfego andar e, no IOS, pode até tornar a rota BGP válida (o next hop passa a ser resolvido pela rota padrão), mas é **contorno**: esconde a causa, manda para o R-EDGE tudo o que não tem rota e cria manutenção manual. 2 pontos para quem disser que "resolve o sintoma, mas não é a correção" com um motivo.

## Primeira impressão (P1)

- **2:** diz que é uma trilha/plataforma gratuita para estudar redes (do básico ao avançado) **e** cita prática (quiz, labs, incidentes simulados ou análise de capturas).
- **1:** só uma das duas partes.
- **0:** não identifica a proposta, ou a confunde (por exemplo, "curso pago", "ferramenta de monitoramento real").

## Navegação (P2)

| Tarefa | Caminho esperado |
|---|---|
| Calculadora de sub-rede | Treinar → Calculadora |
| Laboratório de VLAN | Labs → abrir um laboratório de VLAN |
| Baixar o próprio progresso | Sobre → Meu progresso → Baixar meu progresso |
| Central de Operações | aba Central |

Anote: concluiu sem ajuda (sim/não), tempo aproximado e cliques em lugares errados.
