# RC.6 · Matriz completa da errata (PED-01, etapa E5 do M3)

**Situação de todos os itens: proposta redigida · não integrada ao banco · aguardando D-03 (aprovação item a item).**
O banco ativo continua sendo a revisão `r1`, byte a byte igual à baseline (`js/data-desafios.js`, SHA-256 `5f035b98065fedbb6913367644c8d1d49a449194e6eee0a653a04467f65c2507`). Nenhuma `r2` foi criada: pelo plano (seção 6.2, PED-01) e por D-03, só os itens aprovados entram nela. O mecanismo que a receberia já existe desde o M2 (correção e retomada pela revisão da própria tentativa).

Preparado em 06/12/2026, a partir da prévia da seção 6.3 do `PLANO-MESTRE-RC6.md`. Isto é **autorrevisão técnica**: nenhuma proposta está homologada. A decisão pedagógica e a aprovação final são do mantenedor (DC-02).

## Convenções

- **Texto anterior:** o da `r1`, transcrito do banco. A alternativa correta é sempre `opts[0]`; a ordem exibida é embaralhada de forma determinística por tentativa.
- **Fonte conferida:** lida nesta etapa na fonte primária (RFC Editor ou cisco.com), salvo indicação. O auditor só tinha lido espelhos.
- **Impacto histórico:** cada forma inclui o banco inteiro (NF 20 de 20, NP 25 de 25, AN 30 de 30). Logo, **todas** as tentativas do reconhecimento contêm o item. Pela decisão D-02, as tentativas `r1` continuam corrigidas pela `r1`, sem recorreção, e nenhuma nota histórica muda. As tentativas abertas `r1` retomam a forma original. A `r2` valeria só para tentativas iniciadas depois dela.
- **Classe:**
  - **inequívoca**: acrescenta premissa ou precisão técnica sem mudar o que se mede nem a resposta esperada;
  - **pedagógica**: muda o escopo, o gabarito ou o que se mede, e depende de decisão do mantenedor.
- Toda mudança fora de `why` (enunciado, código ou alternativas) exige a `r2`. Nenhum item se resolve só pelo `why`.

## Resumo

| ID | Classe proposta | O que muda | Gabarito |
|---|---|---|---|
| dnf18 | inequívoca | premissa no enunciado; `why` | mantido |
| dnp03 | inequívoca | `opts[0]` e `why` | mesma alternativa, texto corrigido |
| dnp18 | inequívoca | premissa no enunciado | mantido |
| dan03 | inequívoca | `opts[0]` e `why` | mesma alternativa, texto corrigido |
| dan08 | inequívoca | `opts[0]` e `why` | mesma alternativa, texto corrigido |
| dan11 | inequívoca | premissa no enunciado | mantido |
| dan17 | inequívoca | premissa no enunciado | mantido |
| dan18 | inequívoca | enunciado (FD explícita) e `opts[0]` | mesma alternativa, texto corrigido |
| dan22 | inequívoca | enunciado, distrator "50" e `why` | mantido |
| dan29 | inequívoca | premissa (S,G) no enunciado | mantido |
| dnf15 | **pedagógica** | premissa sem STP **ou** gabarito com o bloqueio do PVST+ | depende da decisão |
| dnp24 | **pedagógica** | requisito **ou** gabarito (ACL estendida) | depende da decisão |
| dan07 | **pedagógica** | o que se mede (descoberta × papel do `remote-as`) | depende da decisão |
| dan15 | pedagógica no plano; ver observação | premissa no enunciado | mantido na proposta técnica |

A classificação repete a proposta do plano para D-03, com uma divergência registrada no `dan15`.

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

## Critérios de aceitação da integração futura (quando houver itens aprovados)

- Os itens não aprovados continuam byte a byte iguais entre `r1` e `r2` (CG-04).
- Nenhuma nota histórica muda: uma tentativa `r1` tem a mesma nota antes e depois da `r2` (CG-03; `versionamento-rc6.test.js`).
- Uma tentativa aberta `r1` retoma a forma `r1`, com aviso discreto da revisão (D-02, já implementado no M2).
- A `r2` fica registrada no catálogo de revisões (`rdr.js`) com os hashes, como a `r1` (AD-A).
- A comunicação da errata ao estudante segue D-12, nas áreas existentes.

## Pendências

- **D-03:** aprovação item a item, com a escolha das opções nos quatro itens pedagógicos.
- **Revisão técnica humana dos textos propostos** (RR-08). As referências foram conferidas, mas a redação didática não foi validada por outra pessoa.
- **Não conferidos nesta etapa:**
  - a página canônica da RFC 791 (o trecho foi conferido numa cópia do texto);
  - o número padrão de caminhos ECMP do IOS (`dan17`, que por isso não usa número).
