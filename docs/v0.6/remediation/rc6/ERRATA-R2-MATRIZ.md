# RC.6 · Matriz completa da errata (PED-01, etapa E5 do M3)

**Situação (06/12/2026): os 14 itens foram aprovados pelo mantenedor em D-03 e integrados na revisão `r2`** (commit `5bcd8f7`).
- A `r2` vale só para tentativas novas. As tentativas `r1` (históricas, legadas e abertas) continuam corrigidas e retomadas pela `r1`, sem recorreção (D-02).
- A `r1` continua byte a byte igual: `js/data-desafios.js`, SHA-256 `5f035b98065fedbb6913367644c8d1d49a449194e6eee0a653a04467f65c2507`; catálogo `f10673fd…`.
- A `r2` está em `js/data-desafios-r2.js`, que guarda só as 14 correções e é aplicado sobre a `r1`. O catálogo congelado fica em `tests/fixtures/catalogo-r2` e o hash está registrado em `rdr.js` (`REVISOES_BANCO`).
- Os textos efetivamente integrados estão na seção "Textos integrados na r2", gerada a partir do banco servido. As propostas abaixo ficam como histórico da análise.

Preparado em 06/12/2026, a partir da prévia da seção 6.3 do `PLANO-MESTRE-RC6.md`. A decisão pedagógica foi do mantenedor (D-03). A redação integrada é **autorrevisão técnica**: a revisão didática por outra pessoa continua pendente (RR-08).

## Convenções

- **Texto anterior:** o da `r1`, transcrito do banco. A alternativa correta é sempre `opts[0]`; a ordem exibida é embaralhada de forma determinística por tentativa.
- **Fonte conferida:** lida nesta etapa na fonte primária (RFC Editor ou cisco.com), salvo indicação. O auditor só tinha lido espelhos.
- **Impacto histórico:** cada forma inclui o banco inteiro (NF 20 de 20, NP 25 de 25, AN 30 de 30). Logo, **todas** as tentativas do reconhecimento contêm o item. Pela decisão D-02, as tentativas `r1` continuam corrigidas pela `r1`, sem recorreção, e nenhuma nota histórica muda. As tentativas abertas `r1` retomam a forma original. A `r2` vale só para tentativas iniciadas depois dela.
- **Classe:**
  - **inequívoca**: acrescenta premissa ou precisão técnica sem mudar o que se mede nem a resposta esperada;
  - **pedagógica**: muda o escopo, o gabarito ou o que se mede, e depende de decisão do mantenedor.
- Toda mudança fora de `why` (enunciado, código ou alternativas) exige a `r2`. Nenhum item se resolve só pelo `why`.

## Resumo

| ID | Decisão D-03 | O que mudou na r2 | Gabarito | Situação |
|---|---|---|---|---|
| dnf18 | aprovada conforme a matriz | premissa no enunciado; `why` | mantido | integrado |
| dnp18 | aprovada conforme a matriz | premissa no enunciado | mantido | integrado |
| dan08 | aprovada conforme a matriz | `opts[0]` (AS fora das causas de Active) e `why` | mesma resposta, texto corrigido | integrado |
| dan11 | aprovada conforme a matriz | premissas no enunciado | mantido | integrado |
| dan17 | aprovada conforme a matriz | premissas no enunciado | mantido | integrado |
| dan18 | aprovada conforme a matriz | FD explícita no enunciado; `opts[0]` | mesma resposta, texto corrigido | integrado |
| dnp03 | aprovada com ajuste | `opts[0]` e `why` (RFC 8064, 7217 e 8981) | mesma resposta, texto corrigido | integrado |
| dan03 | aprovada com ajuste | `opts[0]` e `why` (tipo 7 elegíveis, sumarização, áreas que aceitam tipo 5) | mesma resposta, texto corrigido | integrado |
| dan22 | aprovada com ajuste | enunciado, distrator [3] e `why` | mantido (24 bytes) | integrado |
| dan29 | aprovada com ajuste | enunciado ((S,G), SPT, RPF pela tabela unicast) e `why` | mantido | integrado |
| dnf15 | **opção B** | enunciado (PVST+), alternativas e `why` | **mudou**: bloqueio STP nas VLANs afetadas | integrado |
| dnp24 | **opção B** | enunciado, alternativas e `why` | **mudou**: ACL estendida | integrado |
| dan07 | **opção B** | enunciado, alternativas e `why` | **mudou**: Bad Peer AS no OPEN | integrado |
| dan15 | reclassificada como inequívoca | premissas no enunciado | mantido | integrado |

Ao conferir as decisões contra as fontes, não encontrei contradição técnica; nenhum item precisou ser preservado.

**Ajuste de redação na integração (autorrevisão):** a medição do comprimento das alternativas mostrou a correta como a mais longa em 13 dos 75 itens da `r2`, contra 10 na `r1`; em `dan07`, `dan08` e `dan03`, ela chegava a 1,11 a 1,16 vezes a maior distratora. Para não criar pista artificial (D-03), encurtei as três corretas sem mudar o conteúdo. Resultado final: 11 de 75; nenhuma das três passa de 1,06.

---

## Itens candidatos a correção inequívoca

### dnf18 · estática com next hop sem rota
- **Anterior.**
  - Enunciado: R1 tem "ip route 10.9.0.0 255.255.0.0 10.0.0.2". A rede 10.0.0.0/30, por onde 10.0.0.2 era alcançado, sumiu da tabela. O que acontece com a rota estática?
  - `opts`: [0] Sai da tabela de roteamento, porque o next hop não é mais resolvível · [1] Continua na tabela e os pacotes seguem até serem descartados mais adiante · [2] Vira rota padrão automaticamente · [3] Passa a apontar para Null0.
  - `why`: Uma estática com next hop sem rota não é instalada até o next hop voltar a ser alcançável.
- **Problema.** No IOS, a estática com next hop numérico é resolvida de forma recursiva por outra rota que alcance o next hop; no exemplo da Cisco, uma estática 10.0.0.0/8 mantém a rota instalada depois da queda do enlace. O enunciado não exclui essa possibilidade.
- **Proposto.**
  - Enunciado: "… sumiu da tabela, e R1 não tem nenhuma outra rota que alcance 10.0.0.2. O que acontece com a rota estática?"
  - Alternativas: sem mudança.
  - `why`: "Sem nenhuma rota que resolva o next hop, a estática sai da tabela até ele voltar a ser alcançável. Se outra rota alcançasse 10.0.0.2, a resolução recursiva poderia mantê-la instalada."
- **Gabarito:** [0] mantido.
- **Referência conferida:** Cisco, *Configure a Next Hop IP Address for Static Routes* (118263). No cenário do documento, as estáticas são recursivas: o next hop é resolvido por outra estática, e a rota principal permanece mesmo com a interface desligada. A Cisco recomenda indicar a interface de saída e o next hop.
- **Não conferido:** o comportamento com uma rota padrão cobrindo o next hop. Por isso a premissa exclui qualquer outra rota.
- **Observação.** Os distratores [2] e [3] são fracos, mas trocá-los não é necessário para a correção; não há proposta para eles.

### dnp03 · SLAAC: origem do prefixo e do identificador
- **Anterior.**
  - `opts[0]`: O prefixo vem do Router Advertisement; o host gera o identificador (EUI-64 ou aleatório).
  - `why`: No SLAAC o roteador anuncia o /64 e o host forma os 64 bits finais.
- **Problema.** "Aleatório" não descreve o método recomendado para endereços estáveis, e o EUI-64 deixou de ser o padrão recomendado.
- **Proposto.**
  - `opts[0]`: "O prefixo vem do Router Advertisement; o próprio host forma o identificador de interface (hoje, em geral, um identificador estável e opaco; EUI-64 em implementações antigas)".
  - `why`: "No SLAAC, o prefixo vem da opção de prefixo do RA, com a flag A ligada, e o host o combina com um identificador de interface que ele mesmo gera. A RFC 8064 recomenda como padrão o método estável e opaco da RFC 7217, em vez de embutir o endereço MAC (EUI-64)."
- **Gabarito:** a mesma alternativa [0], com o texto corrigido. Distratores mantidos.
- **Referências conferidas:**
  - RFC 4862 §5.5.3 e §2: o prefixo vem da opção de prefixo do RA (ignorada sem a flag A), o endereço combina prefixo e identificador de interface, e o modo de gerar o identificador fica para outros documentos.
  - RFC 8064 §3: nós DEVERIAM usar a RFC 7217 como esquema padrão para endereços estáveis com SLAAC.

### dnp18 · HSRP sem preempt
- **Anterior.** Enunciado: "No HSRP, R1 (prioridade 110) é active e R2 (100) é standby; nenhum tem preempt. R1 reinicia e volta. Quem fica active?" `opts[0]`: R2 continua active, porque sem preempt R1 não retoma.
- **Problema.** A resposta pressupõe que R2 assumiu durante a reinicialização, mas o enunciado não diz isso.
- **Proposto.** Enunciado: "… nenhum tem preempt. R1 reinicia; enquanto ele está fora, R2 assume como active. Quando R1 volta, quem fica active?" Alternativas e `why` sem mudança.
- **Gabarito:** [0] mantido.
- **Referência conferida:** RFC 2281:
  - §5.7: um roteador sem preempt que ouve o Hello do active não muda de estado;
  - §5.5 e §5.7: com a falha do active, o standby assume;
  - §5.2: só com preempt um roteador de prioridade maior pode tomar o papel (Coup).

### dan03 · NSSA: LSA tipo 7 e tradução no ABR
- **Anterior.**
  - `opts[0]`: Gera LSA tipo 7 na NSSA; o ABR converte em tipo 5 para as demais áreas.
  - `why`: A NSSA não aceita tipo 5; usa tipo 7 e o ABR faz a tradução.
- **Problema.** Nem todo ABR traduz, e nem toda LSA tipo 7 é traduzida.
- **Proposto.**
  - `opts[0]`: "Gera LSA tipo 7 dentro da NSSA; o ABR que atua como tradutor converte em tipo 5, para as demais áreas, as que têm o bit P ligado".
  - `why`: "A NSSA não aceita LSA tipo 5. O ASBR interno gera tipo 7, com o bit P ligado para pedir a tradução. Normalmente só um ABR é eleito tradutor, e ele converte em tipo 5 as LSAs tipo 7 com bit P e endereço de encaminhamento diferente de zero."
- **Gabarito:** a mesma alternativa [0], com o texto corrigido. Distratores mantidos.
- **Referência conferida:** RFC 3101:
  - §2.4: o bit P é ligado pelo ASBR interno para pedir a tradução;
  - §3.1: eleição do tradutor; em geral um basta, e nem todo ABR traduz;
  - §3.2: só traduz LSA com bit P e endereço de encaminhamento diferente de zero.

### dan08 · `show ip bgp summary` em Active
- **Anterior.**
  - `opts[0]`: R1 tenta abrir a sessão TCP e não consegue (alcance, porta 179, IP ou AS).
  - `why`: Estabelecida mostraria um número de prefixos; Active indica tentativa de conexão sem sucesso.
- **Problema.** Um AS remoto errado não impede o TCP: a sessão é recusada depois, na troca de OPEN.
- **Proposto.**
  - `opts[0]`: "R1 tenta estabelecer a sessão e ainda não conseguiu (por exemplo, vizinho inalcançável, TCP 179 bloqueado ou IP de vizinho errado)".
  - `why`: "Estabelecida mostraria o número de prefixos recebidos. Active indica que o BGP ainda tenta obter a conexão TCP com o vizinho. Um AS remoto errado é rejeitado depois que o TCP conecta, na troca de OPEN (Bad Peer AS)."
- **Gabarito:** a mesma alternativa [0], com o texto corrigido. Distratores mantidos.
- **Referência conferida:** RFC 4271:
  - §3: BGP usa TCP, porta 179;
  - §8.2.2: o estado Active tenta adquirir o par aceitando ou iniciando a conexão TCP;
  - §4.2: o OPEN é enviado depois da conexão TCP;
  - §6.2: AS inaceitável no OPEN gera Bad Peer AS.

### dan11 · weight × local preference
- **Anterior.** Enunciado: "Num roteador Cisco, um caminho tem weight 100 e outro tem weight 0 com local preference 300. Qual vence?" `opts[0]`: O de weight 100: weight é o primeiro critério e vale só para este roteador.
- **Problema.** Faltam as premissas de mesmo prefixo e de caminhos elegíveis, ou seja, válidos e com next hop alcançável.
- **Proposto.** Enunciado: "Num roteador Cisco IOS, há dois caminhos válidos para o mesmo prefixo, ambos com next hop alcançável: um com weight 100 e local preference 100, outro com weight 0 e local preference 300. Qual vence?" Alternativas e `why` sem mudança.
- **Gabarito:** [0] mantido.
- **Referência conferida:** Cisco, *BGP Best Path Selection Algorithm* (13753). O documento lista os caminhos ignorados (como o next hop inacessível) antes da seleção, e o primeiro critério é o maior WEIGHT, parâmetro local ao roteador.

### dan17 · duas rotas OSPF de mesmo custo
- **Anterior.** Enunciado: "R1 tem duas rotas OSPF para 10.30.0.0/24 com o mesmo custo, via 10.0.1.2 e via 10.0.2.2. O que acontece?" `opts[0]`: As duas são instaladas e o tráfego é dividido entre elas (ECMP).
- **Problema.** Faltam as condições do ECMP: mesmo tipo de caminho e o roteador aceitar mais de um caminho.
- **Proposto.** Enunciado: "R1 tem duas rotas OSPF **intra-área** para 10.30.0.0/24, com o mesmo custo total, via 10.0.1.2 e via 10.0.2.2, e aceita mais de um caminho por destino. O que acontece?" Alternativas e `why` sem mudança.
- **Gabarito:** [0] mantido.
- **Referência conferida:** RFC 2328:
  - §2.4: caminhos de custo igual são todos descobertos e usados;
  - §11: tipos de caminho em ordem de preferência; caminhos com o mesmo tipo e o mesmo custo ficam na mesma entrada da tabela.
- **Limite.** O número máximo de caminhos é configuração do fabricante; o valor padrão do IOS não foi conferido nesta etapa. Por isso a premissa diz "aceita mais de um caminho", sem citar um número.

### dan18 · EIGRP: feasible successor
- **Anterior.**
  - Enunciado: "Qual caminho é feasible successor? Os números são (distância calculada/distância informada)."
  - Código: sucessor via 10.0.12.2 (3072/2816); via 10.0.13.3 (3328/2560); via 10.0.14.4 (4096/3200).
  - `opts[0]`: Via 10.0.13.3: RD 2560 é menor que a FD do sucessor (3072).
- **Problema.** A FD não é necessariamente a métrica atual do sucessor: é a menor distância desde a última transição de ativa para passiva. O item deduz a FD da linha do sucessor sem dizer isso.
- **Proposto.**
  - Enunciado: "Qual caminho é feasible successor? Os números são (distância calculada/distância informada), e a feasible distance (FD) de R1 para este destino é 3072."
  - `opts[0]`: "Via 10.0.13.3: a distância informada (2560) é menor que a FD (3072)".
  - Distratores e código sem mudança.
- **Gabarito:** a mesma alternativa [0], com o texto corrigido.
- **Referência conferida:** RFC 7868:
  - §2.2: a FD não é necessariamente a métrica do melhor caminho atual;
  - §3.3: a FD é a menor distância desde a última transição de ativa para passiva; a condição de viabilidade é RD < FD.

### dan22 · overhead do GRE básico
- **Anterior.**
  - Enunciado: "Um túnel GRE sobre IPv4 transporta pacotes IPv4. Quantos bytes o GRE básico acrescenta a cada pacote?"
  - `opts`: [0] 24 bytes: 20 do novo cabeçalho IP e 4 do GRE · [1] 4 bytes: só o cabeçalho GRE é acrescentado · [2] 20 bytes: só o novo cabeçalho IP é necessário · [3] 50 bytes, como em qualquer túnel sobre UDP.
  - `why`: Novo IP (20) mais cabeçalho GRE básico (4). 50 é o overhead típico de VXLAN.
- **Problema.**
  - "O GRE acrescenta" é ambíguo: o cabeçalho GRE sozinho tem 4 bytes, mas o encapsulamento todo acrescenta 24.
  - O distrator [3] mistura GRE com túneis sobre UDP.
- **Proposto.**
  - Enunciado: "Um túnel GRE básico (sem checksum, chave ou número de sequência) sobre IPv4 transporta pacotes IPv4. Quantos bytes o encapsulamento acrescenta a cada pacote, somando o novo cabeçalho IP e o cabeçalho GRE?"
  - `opts[0]`: "24 bytes: 20 do novo cabeçalho IP (sem opções) e 4 do GRE".
  - `opts[3]`: "28 bytes: 20 do novo cabeçalho IP e 8 do GRE".
  - `opts[1]` e `opts[2]` sem mudança.
  - `why`: "Novo cabeçalho IPv4 sem opções (20 bytes) mais o cabeçalho GRE básico (4 bytes; 8 com checksum)."
- **Gabarito:** [0] mantido.
- **Referências conferidas:**
  - RFC 2784 §2: o cabeçalho básico tem 4 octetos e ganha 4 com o checksum.
  - RFC 791 §3.1: o IHL mínimo é 5, ou seja, 20 octetos. Este trecho foi conferido numa cópia do texto da RFC; a página canônica do RFC Editor não foi aberta nesta etapa.

### dan29 · RPF em multicast
- **Anterior.** Enunciado: "Um roteador recebe tráfego multicast da fonte 10.1.1.10 pela G0/2, mas a rota unicast para 10.1.1.10 aponta para G0/1. O que acontece com esse tráfego?" `opts[0]`: Falha no RPF check e é descartado.
- **Problema.** No PIM-SM, o RPF de (*,G) aponta para o RP, não para a fonte. A resposta só vale para o estado (S,G).
- **Proposto.** Enunciado: "Um roteador PIM-SM tem estado (S,G) para a fonte 10.1.1.10, na árvore de caminho mais curto. O tráfego dessa fonte chega pela G0/2, mas a rota unicast para 10.1.1.10 aponta para G0/1. O que acontece com esse tráfego?" Alternativas e `why` sem mudança.
- **Gabarito:** [0] mantido.
- **Referência conferida:** RFC 7761 §4.2:
  - para (S,G), a interface esperada é a RPF em direção a S;
  - para (*,G), é a RPF em direção ao RP;
  - um pacote numa interface diferente falha no RPF e não é encaminhado.

---

## Itens dependentes de decisão pedagógica

### dnf15 · native VLAN diferente nas pontas
- **Anterior.**
  - Código: SW1 com native 1 e SW2 com native 99.
  - Enunciado: "O que acontece com o tráfego sem marcação (untagged) entre os switches?"
  - `opts[0]`: O sem tag da VLAN 1 de um lado cai na VLAN 99 do outro, misturando as VLANs.
  - `why`: Native VLAN diferente faz o tráfego untagged trocar de VLAN entre as pontas; o CDP costuma alertar o mismatch.
- **Problema.** Em switches Cisco com PVST+, a inconsistência de PVID é detectada e a porta é **bloqueada** nas VLANs envolvidas. O efeito descrito no gabarito, o tráfego trocando de VLAN, é o do 802.1Q sem essa proteção.
- **Referência conferida:** Cisco, *Troubleshoot STP PVID and Type Inconsistencies* (24063). Ao detectar a configuração errada, o switch põe as portas em estado PVID-inconsistent, o que bloqueia o tráfego da VLAN correspondente naquela porta.
- **Opções para decisão:**
  - **(a) Mantém o gabarito e mede o efeito no plano de dados.** O enunciado ganha a premissa "sem spanning tree nos switches (ou com um STP que não detecte a inconsistência)".
  - **(b) Mede o comportamento Cisco.**
    - `opts[0]`: "O PVST+ detecta a inconsistência de VLAN nativa e bloqueia a porta nas VLANs envolvidas; o CDP também avisa o mismatch".
    - Um distrator passa a ser o texto atual de `opts[0]`.
    - O gabarito muda de conteúdo.

### dnp24 · ACL padrão "sem afetar outros destinos"
- **Anterior.**
  - Enunciado: "Uma ACL padrão deve impedir que a rede 10.5.0.0/16 alcance o servidor 10.9.0.20, sem afetar outros destinos. Onde aplicá-la, em geral?"
  - `opts[0]`: Perto do destino, na saída para a rede do servidor.
  - `why`: ACL padrão só olha a origem; perto da origem bloquearia todos os destinos.
- **Problema.** Aplicada na saída para a rede do servidor, a ACL padrão também bloqueia 10.5.0.0/16 para **outros hosts da mesma rede**. O requisito literal, não afetar outros destinos, não é atendido por nenhuma alternativa.
- **Referência.** Demonstração do auditor por dois fluxos. Não há referência de fabricante conferida nesta etapa: o ponto decorre da própria definição de ACL padrão, que só compara a origem, já presente no `why`.
- **Opções para decisão:**
  - **(a) Mantém o gabarito.** O requisito passa a ser "sem afetar destinos em outras redes".
  - **(b) Muda o que se mede.** `opts[0]` vira "Uma ACL padrão não atende com precisão: use uma ACL estendida, perto da origem, filtrando origem e destino", e o gabarito muda.

### dan07 · por que `neighbor … remote-as`
- **Anterior.**
  - Enunciado: "Por que um vizinho BGP precisa ser configurado com 'neighbor ... remote-as'?"
  - `opts[0]`: O BGP não descobre vizinhos: abre sessão TCP 179 só com quem foi configurado.
  - `why`: BGP depende de TCP 179 e de vizinhos explícitos.
- **Problema.**
  - A pergunta é sobre o `remote-as`, mas a resposta fala da configuração explícita do vizinho.
  - A RFC 4271 prevê, como opção, pares não configurados previamente (§8.1.1), então "não descobre" é o comportamento padrão de implementação, não uma regra do protocolo.
  - Os distratores [1] (multicast 224.0.0.5) e [3] ("área") são de outro protocolo.
- **Referência conferida:** RFC 4271:
  - §3: TCP, porta 179;
  - §8.1.1: pares não pré-configurados como comportamento opcional;
  - §6.2: AS do OPEN conferido (Bad Peer AS).
- **Opções para decisão:**
  - **(a) Mede a configuração explícita.** Enunciado: "Por que, no BGP, cada vizinho é configurado com 'neighbor <IP> remote-as <AS>'?" `opts[0]`: "Por padrão, o BGP não descobre vizinhos: a sessão TCP 179 é com o IP configurado, e o remote-as informa o AS esperado (iBGP ou eBGP), conferido no OPEN".
  - **(b) Mede o papel do `remote-as`.** O enunciado passa a perguntar o que acontece se o `remote-as` não corresponder ao AS do vizinho: a sessão é recusada na troca de OPEN.

### dan15 · estática flutuante (AD 200)
- **Anterior.**
  - Enunciado: "Uma rota estática de reserva tem AD 200; o caminho principal é aprendido por OSPF. O que acontece se o vizinho OSPF cair?"
  - `opts[0]`: A rota OSPF sai da tabela e a estática com AD 200 é instalada.
  - `why`: Rota flutuante: só é instalada quando a de AD menor desaparece.
- **Problema.** Faltam premissas: que era a última rota OSPF para o prefixo e que o next hop da estática é alcançável.
- **Proposta técnica.** Enunciado: "R1 aprende 10.20.0.0/24 só por OSPF, por um único vizinho. Uma estática de reserva para o mesmo prefixo tem AD 200 e next hop alcançável por outro caminho. O que acontece se esse vizinho OSPF cair e não houver outra rota OSPF para o prefixo?" Alternativas e `why` sem mudança.
- **Gabarito:** [0] mantido.
- **Referências conferidas:**
  - Cisco, *What Is Administrative Distance?* (15986): a rota de menor AD é instalada, e uma estática flutuante entra quando a principal falha.
  - Cisco 118263: a estática de AD alta só é instalada quando a rota dinâmica desaparece.
- **Observação.** O plano classificou o item como pedagógico ("e/ou alternativa ausente"). A proposta técnica acima não muda o gabarito e o enquadraria como inequívoco. A reclassificação fica para o mantenedor.

---

## Critérios de aceitação da integração (verificados em `errata-r2.test.js` e `errata_r2_test.py`)

- Os itens não aprovados continuam byte a byte iguais entre `r1` e `r2` (CG-04).
- Nenhuma nota histórica muda: uma tentativa `r1` tem a mesma nota antes e depois da `r2` (CG-03; `versionamento-rc6.test.js`).
- Uma tentativa aberta `r1` retoma a forma `r1`, com aviso discreto da revisão (D-02, já implementado no M2).
- A `r2` fica registrada no catálogo de revisões (`rdr.js`) com os hashes, como a `r1` (AD-A).
- A comunicação da errata ao estudante segue D-12, nas áreas existentes.

## Pendências

- **D-03:** decidido em 06/12/2026 (ver o resumo acima).
- **Revisão técnica humana dos textos integrados** (RR-08): as referências foram conferidas, mas a redação didática não foi validada por outra pessoa. Proposta: incluir na revisão independente do M5.
- **Comunicação ao estudante:**
  - O rótulo discreto da revisão (D-02) já está na interface: "corrigida pela revisão N do banco" nas tentativas encerradas e um aviso na tentativa aberta de revisão anterior.
  - A nota de errata em "Meu progresso" e na documentação é da etapa E7 (D-12, M5). Texto preparado: "O banco do desafio final passou à revisão 2: 14 questões foram corrigidas ou esclarecidas. Tentativas feitas antes continuam com a nota e a correção da revisão 1; tentativas novas usam a revisão 2."
- Referências conferidas, com fonte, na integração: RFC 3101 (agregação por faixas tipo 7; tipo 5 fora de NSSA e stub), RFC 8064 (RFC 7217 como padrão; esquemas com endereço de camada 2 desaconselhados por padrão, não proibidos), RFC 8981 (endereços temporários) e o guia de configuração de ACLs da Cisco (padrão filtra só a origem; estendida filtra origem e destino).
- **Não conferidos nesta etapa:**
  - a página canônica da RFC 791 (o trecho foi conferido numa cópia do texto);
  - o número padrão de caminhos ECMP do IOS (`dan17`, que por isso não usa número).

## Textos integrados na r2 (gerados a partir do banco r2 servido)

Esta seção é gerada a partir de `js/data-desafios-r2.js` aplicado à r1, ou seja, é exatamente o que a aplicação serve. `opts[0]` é a correta; a ordem exibida é embaralhada de forma determinística por tentativa, a mesma em r1 e r2.

### dan03 · aprovada com ajuste: tipo 7 elegíveis (bit P, endereço de encaminhamento, sumarização); tipo 5 só nas áreas que as aceitam

- **Enunciado:** sem mudança.
- **Alternativas (r1):** [0] Gera LSA tipo 7 na NSSA; o ABR converte em tipo 5 para as demais áreas · [1] Gera LSA tipo 5 normalmente, e o ABR apenas a repassa para todas as outras áreas · [2] Gera LSA tipo 4, que o ABR descarta para proteger a área 0 · [3] Gera LSA tipo 3, que o ABR transforma em tipo 1 na área 0
- **Alternativas (r2):** [0] Gera LSA tipo 7; o ABR tradutor converte as elegíveis em tipo 5, onde tipo 5 é aceito · [1] Gera LSA tipo 5 normalmente, e o ABR apenas a repassa para todas as outras áreas · [2] Gera LSA tipo 4, que o ABR descarta para proteger a área 0 · [3] Gera LSA tipo 3, que o ABR transforma em tipo 1 na área 0
- **Explicação (r1):** A NSSA não aceita tipo 5; usa tipo 7 e o ABR faz a tradução.
- **Explicação (r2):** A NSSA não aceita LSA tipo 5, então o ASBR interno gera tipo 7. Em geral, um ABR da NSSA é eleito tradutor e converte em tipo 5 as LSAs tipo 7 elegíveis (bit P ligado e endereço de encaminhamento diferente de zero); com faixas de sumarização configuradas, ele anuncia o agregado em vez de cada rota. As tipo 5 resultantes vão só para as áreas que aceitam tipo 5: não entram em áreas stub nem NSSA.
- **Gabarito:** opts[0], texto novo (mesma resposta, redação corrigida)

### dan07 · opção B: função do remote-as e divergência no OPEN (Bad Peer AS), distinguindo TCP de negociação BGP

- **Enunciado (r1):** Por que um vizinho BGP precisa ser configurado com "neighbor ... remote-as"?
- **Enunciado (r2):** R1 (AS 65001) tem "neighbor 203.0.113.2 remote-as 65002". O vizinho, porém, está configurado no AS 65003, e a conexão TCP 179 entre eles é possível. O que acontece?
- **Alternativas (r1):** [0] O BGP não descobre vizinhos: abre sessão TCP 179 só com quem foi configurado · [1] O BGP descobre vizinhos por multicast 224.0.0.5, mas precisa do AS para filtrar · [2] O BGP roda sobre UDP e precisa do endereço exato para enviar os anúncios · [3] Os vizinhos BGP precisam estar na mesma área, e o remote-as define essa área
- **Alternativas (r2):** [0] O TCP conecta, mas R1 rejeita o OPEN do vizinho com NOTIFICATION Bad Peer AS · [1] A sessão se estabelece normalmente, porque o remote-as é apenas descritivo · [2] A conexão TCP nem chega a abrir, porque o AS é conferido no handshake TCP · [3] A sessão se estabelece, mas as rotas do vizinho passam a ser tratadas como iBGP
- **Explicação (r1):** BGP depende de TCP 179 e de vizinhos explícitos.
- **Explicação (r2):** O remote-as diz qual AS R1 espera do vizinho (e, comparado ao AS local, se a sessão é iBGP ou eBGP). O BGP abre primeiro a conexão TCP 179; o AS só é conferido depois, no OPEN. Como o vizinho anuncia 65003, R1 envia NOTIFICATION com o erro Bad Peer AS e a sessão não chega a Established.
- **Gabarito:** opts[0], texto novo (mudança de gabarito aprovada em D-03)

### dan08 · aprovada conforme a matriz

- **Enunciado:** sem mudança.
- **Alternativas (r1):** [0] R1 tenta abrir a sessão TCP e não consegue (alcance, porta 179, IP ou AS) · [1] A sessão está estabelecida e R1 está recebendo rotas ativamente do vizinho · [2] O vizinho foi desligado administrativamente com neighbor shutdown · [3] O BGP já convergiu e o vizinho simplesmente não tem nenhum prefixo para anunciar a R1
- **Alternativas (r2):** [0] R1 tenta a conexão TCP com o vizinho e ainda não consegue (alcance, porta 179 ou IP) · [1] A sessão está estabelecida e R1 está recebendo rotas ativamente do vizinho · [2] O vizinho foi desligado administrativamente com neighbor shutdown · [3] O BGP já convergiu e o vizinho simplesmente não tem nenhum prefixo para anunciar a R1
- **Explicação (r1):** Estabelecida mostraria um número de prefixos; Active indica tentativa de conexão sem sucesso.
- **Explicação (r2):** Estabelecida mostraria o número de prefixos recebidos. Active indica que o BGP ainda tenta obter a conexão TCP com o vizinho. Um AS remoto errado é rejeitado depois que o TCP conecta, na troca de OPEN (Bad Peer AS).
- **Gabarito:** opts[0], texto novo (mesma resposta, redação corrigida)

### dan11 · aprovada conforme a matriz

- **Enunciado (r1):** Num roteador Cisco, um caminho tem weight 100 e outro tem weight 0 com local preference 300. Qual vence?
- **Enunciado (r2):** Num roteador Cisco IOS, há dois caminhos válidos para o mesmo prefixo, ambos com next hop alcançável: um com weight 100 e local preference 100, outro com weight 0 e local preference 300. Qual vence?
- **Alternativas:** sem mudança.
- **Explicação:** sem mudança.
- **Gabarito:** mantido (mesmo texto de opts[0])

### dan15 · reclassificada como inequívoca; gabarito mantido; premissas explícitas

- **Enunciado (r1):** Uma rota estática de reserva tem AD 200; o caminho principal é aprendido por OSPF. O que acontece se o vizinho OSPF cair?
- **Enunciado (r2):** R1 aprende 10.20.0.0/24 por OSPF e tem uma estática de reserva para o mesmo prefixo com AD 200, cujo next hop continua alcançável. O vizinho OSPF cai, a rota OSPF para o prefixo é retirada e não há outra rota elegível de AD menor para ele. O que acontece?
- **Alternativas:** sem mudança.
- **Explicação:** sem mudança.
- **Gabarito:** mantido (mesmo texto de opts[0])

### dan17 · aprovada conforme a matriz

- **Enunciado (r1):** R1 tem duas rotas OSPF para 10.30.0.0/24 com o mesmo custo, via 10.0.1.2 e via 10.0.2.2. O que acontece?
- **Enunciado (r2):** R1 tem duas rotas OSPF intra-área para 10.30.0.0/24, com o mesmo custo total, via 10.0.1.2 e via 10.0.2.2, e aceita mais de um caminho por destino. O que acontece?
- **Alternativas:** sem mudança.
- **Explicação:** sem mudança.
- **Gabarito:** mantido (mesmo texto de opts[0])

### dan18 · aprovada conforme a matriz

- **Enunciado (r1):** Qual caminho é feasible successor? Os números são (distância calculada/distância informada).
- **Enunciado (r2):** Qual caminho é feasible successor? Os números são (distância calculada/distância informada), e a feasible distance (FD) de R1 para este destino é 3072.
- **Alternativas (r1):** [0] Via 10.0.13.3: RD 2560 é menor que a FD do sucessor (3072) · [1] Via 10.0.14.4, por ter a maior métrica e ser o caminho mais distinto · [2] Os dois, porque ambos aparecem como alternativas na topologia · [3] Nenhum: só existe feasible successor com métrica igual à do sucessor
- **Alternativas (r2):** [0] Via 10.0.13.3: a distância informada (2560) é menor que a FD (3072) · [1] Via 10.0.14.4, por ter a maior métrica e ser o caminho mais distinto · [2] Os dois, porque ambos aparecem como alternativas na topologia · [3] Nenhum: só existe feasible successor com métrica igual à do sucessor
- **Explicação:** sem mudança.
- **Gabarito:** opts[0], texto novo (mesma resposta, redação corrigida)

### dan22 · aprovada com ajuste: GRE básico sem campos opcionais e IPv4 externo sem opções; gabarito de 24 bytes preservado

- **Enunciado (r1):** Um túnel GRE sobre IPv4 transporta pacotes IPv4. Quantos bytes o GRE básico acrescenta a cada pacote?
- **Enunciado (r2):** Um túnel GRE básico (sem checksum, chave ou número de sequência) sobre IPv4 transporta pacotes IPv4; o cabeçalho IPv4 externo não tem opções. Quantos bytes o encapsulamento acrescenta a cada pacote?
- **Alternativas (r1):** [0] 24 bytes: 20 do novo cabeçalho IP e 4 do GRE · [1] 4 bytes: só o cabeçalho GRE é acrescentado · [2] 20 bytes: só o novo cabeçalho IP é necessário · [3] 50 bytes, como em qualquer túnel sobre UDP
- **Alternativas (r2):** [0] 24 bytes: 20 do novo cabeçalho IP e 4 do GRE · [1] 4 bytes: só o cabeçalho GRE é acrescentado · [2] 20 bytes: só o novo cabeçalho IP é necessário · [3] 28 bytes: 20 do novo cabeçalho IP e 8 do GRE
- **Explicação (r1):** Novo IP (20) mais cabeçalho GRE básico (4). 50 é o overhead típico de VXLAN.
- **Explicação (r2):** Novo cabeçalho IPv4 sem opções (20 bytes) mais o cabeçalho GRE básico (4 bytes). Com checksum, o GRE teria 8 bytes.
- **Gabarito:** mantido (mesmo texto de opts[0])

### dan29 · aprovada com ajuste: estado (S,G) na SPT e RPF pela tabela unicast apontando para G0/1; gabarito preservado

- **Enunciado (r1):** Um roteador recebe tráfego multicast da fonte 10.1.1.10 pela G0/2, mas a rota unicast para 10.1.1.10 aponta para G0/1. O que acontece com esse tráfego?
- **Enunciado (r2):** Um roteador PIM-SM tem estado (S,G) para a fonte 10.1.1.10, na árvore de caminho mais curto (SPT). O RPF usa a tabela unicast, cuja rota para 10.1.1.10 aponta para G0/1, mas o tráfego dessa fonte chega pela G0/2. O que acontece com esse tráfego?
- **Alternativas:** sem mudança.
- **Explicação (r1):** O RPF aceita multicast só pela interface de retorno à fonte.
- **Explicação (r2):** No estado (S,G), o RPF aceita o tráfego só pela interface de retorno à fonte, segundo a informação de roteamento que ele usa (aqui, a tabela unicast). Chegando pela G0/2, o tráfego falha no RPF check e é descartado.
- **Gabarito:** mantido (mesmo texto de opts[0])

### dnf15 · opção B: comportamento Cisco com PVST+ (bloqueio STP nas VLANs afetadas); CDP só alerta; explicação do caso sem proteção preservada

- **Enunciado (r1):** Leia as saídas dos dois lados do mesmo enlace. O que acontece com o tráfego sem marcação (untagged) entre os switches?
- **Enunciado (r2):** Os dois switches são Cisco com PVST+ ativo e trocam BPDUs pelo trunk. Leia as saídas dos dois lados do mesmo enlace. O que acontece?
- **Alternativas (r1):** [0] O sem tag da VLAN 1 de um lado cai na VLAN 99 do outro, misturando as VLANs · [1] O trunk cai e nenhuma VLAN passa até as duas pontas usarem a mesma nativa · [2] As pontas renegociam via DTP e as duas passam a usar a VLAN 1 como nativa · [3] Só o tráfego marcado deixa de passar; o sem tag segue na VLAN correta
- **Alternativas (r2):** [0] O PVST+ detecta a diferença de nativa pelos BPDUs e bloqueia a porta nas VLANs afetadas · [1] O tráfego sem tag da VLAN 1 de um lado passa a ser entregue na VLAN 99 do outro lado · [2] As pontas renegociam via DTP e as duas passam a usar a VLAN 1 como nativa · [3] O CDP detecta a diferença e desativa o trunk até as nativas coincidirem
- **Explicação (r1):** Native VLAN diferente faz o tráfego untagged trocar de VLAN entre as pontas; o CDP costuma alertar o mismatch.
- **Explicação (r2):** Com PVST+ ativo, os BPDUs revelam a diferença de VLAN nativa: a porta entra em estado PVID-inconsistent e o STP bloqueia o tráfego das VLANs afetadas naquela porta. O CDP, quando habilitado, pode alertar o mismatch, mas não é ele que bloqueia. Sem essa proteção, o tráfego sem tag de um lado seria associado à VLAN nativa do outro, misturando as VLANs.
- **Gabarito:** opts[0], texto novo (mudança de gabarito aprovada em D-03)

### dnf18 · aprovada conforme a matriz

- **Enunciado (r1):** R1 tem "ip route 10.9.0.0 255.255.0.0 10.0.0.2". A rede 10.0.0.0/30, por onde 10.0.0.2 era alcançado, sumiu da tabela. O que acontece com a rota estática?
- **Enunciado (r2):** R1 tem "ip route 10.9.0.0 255.255.0.0 10.0.0.2". A rede 10.0.0.0/30, por onde 10.0.0.2 era alcançado, sumiu da tabela, e R1 não tem nenhuma outra rota que alcance 10.0.0.2. O que acontece com a rota estática?
- **Alternativas:** sem mudança.
- **Explicação (r1):** Uma estática com next hop sem rota não é instalada até o next hop voltar a ser alcançável.
- **Explicação (r2):** Sem nenhuma rota que resolva o next hop, a estática sai da tabela até ele voltar a ser alcançável. Se outra rota alcançasse 10.0.0.2, a resolução recursiva poderia mantê-la instalada.
- **Gabarito:** mantido (mesmo texto de opts[0])

### dnp03 · aprovada com ajuste: RFC 8064/7217, sem dizer que o EUI-64 é só de implementações antigas, e com endereços temporários

- **Enunciado:** sem mudança.
- **Alternativas (r1):** [0] O prefixo vem do Router Advertisement; o host gera o identificador (EUI-64 ou aleatório) · [1] Os dois vêm obrigatoriamente de um servidor DHCPv6, que controla a atribuição de todos os endereços · [2] O prefixo vem do servidor DNS e o identificador é informado pelo switch de acesso · [3] O host copia o endereço do roteador da sub-rede e soma 1 ao último grupo do endereço
- **Alternativas (r2):** [0] O prefixo vem do Router Advertisement; o próprio host gera o identificador de interface · [1] Os dois vêm obrigatoriamente de um servidor DHCPv6, que controla a atribuição de todos os endereços · [2] O prefixo vem do servidor DNS e o identificador é informado pelo switch de acesso · [3] O host copia o endereço do roteador da sub-rede e soma 1 ao último grupo do endereço
- **Explicação (r1):** No SLAAC o roteador anuncia o /64 e o host forma os 64 bits finais.
- **Explicação (r2):** No SLAAC, o prefixo vem da opção de prefixo do RA (flag A ligada) e o host o combina com um identificador de interface que ele mesmo gera. Para endereços estáveis, a RFC 8064 recomenda o identificador estável e opaco da RFC 7217 e desaconselha, por padrão, embutir o endereço de camada 2 (como no EUI-64), sem proibi-lo. O host também pode criar endereços temporários, com identificadores aleatórios que mudam com o tempo (RFC 8981).
- **Gabarito:** opts[0], texto novo (mesma resposta, redação corrigida)

### dnp18 · aprovada conforme a matriz

- **Enunciado (r1):** No HSRP, R1 (prioridade 110) é active e R2 (100) é standby; nenhum tem preempt. R1 reinicia e volta. Quem fica active?
- **Enunciado (r2):** No HSRP, R1 (prioridade 110) é active e R2 (100) é standby; nenhum tem preempt. R1 reinicia; enquanto ele está fora, R2 assume como active. Quando R1 volta, quem fica active?
- **Alternativas:** sem mudança.
- **Explicação:** sem mudança.
- **Gabarito:** mantido (mesmo texto de opts[0])

### dnp24 · opção B: ACL padrão não atende; ACL estendida, de preferência perto da origem

- **Enunciado (r1):** Uma ACL padrão deve impedir que a rede 10.5.0.0/16 alcance o servidor 10.9.0.20, sem afetar outros destinos. Onde aplicá-la, em geral?
- **Enunciado (r2):** A política pede que a rede 10.5.0.0/16 não alcance o servidor 10.9.0.20, mas continue alcançando os demais hosts, inclusive os da rede do servidor (10.9.0.0/24). Em todas as opções, a ACL termina permitindo o restante do tráfego. Qual solução atende ao requisito?
- **Alternativas (r1):** [0] Perto do destino, na saída para a rede do servidor · [1] Na entrada mais perto da origem, para economizar banda · [2] Em todas as interfaces do roteador, por segurança · [3] Na interface de gerência, onde ficam as ACLs padrão
- **Alternativas (r2):** [0] Uma ACL estendida que nega 10.5.0.0/16 para o host 10.9.0.20, de preferência perto da origem · [1] Uma ACL padrão que nega 10.5.0.0/16, aplicada perto do destino, na saída para a rede do servidor · [2] Uma ACL padrão que nega 10.5.0.0/16, aplicada na entrada mais perto da origem · [3] Uma ACL estendida que nega 10.5.0.0/16 para toda a rede 10.9.0.0/24, perto da origem
- **Explicação (r1):** ACL padrão só olha a origem; perto da origem bloquearia todos os destinos.
- **Explicação (r2):** A ACL padrão só compara a origem: na saída para a rede do servidor, ela também bloquearia 10.5.0.0/16 para os outros hosts de 10.9.0.0/24; perto da origem, bloquearia todos os destinos. A ACL estendida compara origem e destino e nega só o tráfego de 10.5.0.0/16 para 10.9.0.20; por isso pode ficar perto da origem, poupando a rede de tráfego que seria descartado depois.
- **Gabarito:** opts[0], texto novo (mudança de gabarito aprovada em D-03)

