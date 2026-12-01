# Central de Operações de Redes v1

Estado: implementada e consolidada na branch `claude/evolution`, **não publicada** e **não mesclada** na `main`. Referência de comparação: commit `43c2fed` (baseline aprovada da estabilização). A consolidação (retomada, modos, avaliação revista, fidelidade, roteiros de laboratório, relato de erros) está descrita na seção 10.

> Este documento não revela as causas dos incidentes. O gabarito para quem vai revisar está em [central-gabarito.md](central-gabarito.md).

## 1. O que é

Uma aba nova do site (**Central**, `#noc`) que simula a rotina de um analista de rede atendendo chamados:

1. **Fila de chamados** com 3 incidentes (OSPF, VLAN/trunk, BGP), contexto de empresa fictícia, severidade e impacto.
2. **Atendimento**: chamado, monitoramento (sondas e alertas derivados do estado), topologia interativa, terminal por equipamento (estilo Cisco IOS nos roteadores/switches, Linux mínimo nas estações), syslog central.
3. **Caderno**: evidências fixadas (saídas do terminal ou linhas de log), hipóteses (em análise / descartada / confirmada, com evidências associadas), mudanças em relação ao início, dicas, diagnóstico e registro do incidente.
4. **Correção e validação**: o aluno altera a configuração no terminal; a rede reage (convergência, logs, rotas, ping). Pode desfazer a última alteração, reverter todas ou reiniciar o cenário. "Validar resolução" confere o serviço numa cópia convergida da rede.
5. **Avaliação** ao encerrar (com confirmação): nota por critério, "resolveu × compreendeu", classificação de cada mudança, evidências encontradas e perdidas, resolução comentada e referências.
6. **Dois modos**: *treino* (dicas, validação assistida, hipóteses do incidente) e *avaliação às cegas* (sem nada que antecipe a tecnologia; ver seção 10.2).
7. **Retomada**: o atendimento em andamento fica salvo no navegador e continua de onde parou depois de recarregar ou fechar a página.

Capturas de tela: `docs/evidencias/central/`. Resultados dos testes: `docs/evidencias/central-v1.txt` (v1) e `docs/evidencias/central-consolidacao.txt` (consolidação).

## 2. Arquitetura do motor

Todos os módulos de lógica são UMD (rodam no navegador e em Node, sem build).

```
js/sim-core.js       modelo de configuração (única fonte de verdade) → estado derivado (compute)
                     interfaces, segmentos L2 (VLAN/tronco), OSPF (vizinhança, DR/BDR, SPF), RIB, BGP
                     (sessões, propagação, melhor caminho, instalação), encaminhamento salto a salto,
                     relógio simulado, transições → syslog, logs periódicos
js/sim-show.js       saídas dos comandos show/ping/traceroute, lidas do estado derivado
js/sim-cli.js        terminal: gramática em árvore, abreviações, "?", Tab, modos, "no", "do", filtros "|"
js/sim-incidents.js  os incidentes como DADOS + montagem do cenário (configs em texto, histórico de logs)
js/sim-session.js    sessão de atendimento: registro, desfazer/reverter/reiniciar, evidências, hipóteses,
                     validação em clone convergido, classificação das mudanças, avaliação
js/view-noc.js       interface (fila, atendimento, caderno, relatório, relato de erro); relógio de 1 s simulado
                     por segundo real; salvamento do atendimento em andamento
tools/roteiro-simulador.js  gera os roteiros de laboratório (docs/roteiros) a partir dos cenários
```

Fluxo de um comando de configuração:

```
terminal → sim-cli (valida a sintaxe) → altera lab.devices[x].cfg
        → sim-core.refresh(): compute(cfg) recalcula TUDO o que é derivado
        → transições viram syslog (%LINK, %LINEPROTO, %OSPF-5-ADJCHG, %BGP-5-ADJCHANGE, %SYS-5-CONFIG_I)
        → show/ping/traceroute, alertas, topologia e validação leem o mesmo estado derivado
```

Não há respostas prontas por comando: o `show ip route` de um roteador é montado a partir da RIB calculada naquele instante, o ping segue a tabela de rotas salto a salto e confere o caminho de volta, e a topologia pinta os enlaces a partir do mesmo estado.

**Tempo.** O relógio é simulado (`lab.clock`, em segundos). Cada comando avança alguns segundos e a página avança 1 s por segundo real. Uma vizinhança OSPF leva cerca de 14 s para chegar a FULL e uma sessão BGP cerca de 6 s. Cada adjacência guarda "desde quando" está em cada condição (`lab.since`), o que permite estados intermediários (INIT → 2WAY → EXSTART → … → FULL), logs periódicos (retransmissões, CDP) e o envelhecimento do cenário ("o problema existe desde ontem").

**Desfazer.** Antes de cada comando de mudança a sessão guarda a configuração e o relógio dos protocolos. Desfazer restaura os dois: a rede volta a se comportar como se a mudança não tivesse acontecido.

**Validação.** `validate()` copia o laboratório, deixa a cópia convergir e roda três grupos de verificações do incidente: **serviço** (o sintoma sumiu?), **causa raiz** (o estado anômalo sumiu?) e **proteção** (algo que funcionava quebrou?). O laboratório "ao vivo" não é alterado.

**Classificação das mudanças.** No fechamento, a configuração final é comparada com a inicial (diferença por campo). Cada diferença é classificada por regras do incidente (correção, correção alternativa, contorno, higiene). O que nenhuma regra prevê passa por **ablação**: a mudança é desfeita sozinha numa cópia convergida; se isso conserta uma proteção, ela é *prejudicial*; se isso derruba o serviço, ela é *efetiva, não prevista*; senão é *desnecessária*.

## 3. Plataforma de referência e fidelidade

- Roteadores: estilo Cisco IOS 15.x (IOSv). Switches: estilo vIOS-L2 (Catalyst). Estações: Linux mínimo.
- Saídas conferidas com a documentação pública da Cisco quando disponível (lista na seção 7). Exemplos verificados: estados EXSTART/EXCHANGE por MTU e a mensagem de debug "has larger interface MTU" (Doc 13684); formato de `show ip bgp <prefixo>` com "(inaccessible)" e "no best path" (Doc 218027); caminho com next-hop inacessível continua marcado como válido (`*`) e não é o melhor (Doc 13753).
- A tabela completa de afirmações, fontes e nível de confiança, incluindo o que ainda precisa de confirmação em laboratório, está em [central-validacao-tecnica.md](central-validacao-tecnica.md). Os roteiros para essa confirmação estão em [roteiros/](roteiros/README.md).
- Colunas, contadores e mensagens podem diferir de versões reais. O terminal se identifica como simulado (`show version`).
- Comandos disponíveis: cerca de 75 caminhos no modo EXEC (show de interfaces, IP, rotas, OSPF, BGP, VLAN, tronco, MAC, CDP, logging, ping/traceroute com opções, debug de adjacência OSPF, clear, write) e os de configuração necessários aos incidentes (interface, ip address, ip mtu, ip ospf …, switchport …, vlan, router ospf, router bgp, ip route). Comandos que existem no IOS mas não são simulados (`ssh`, `telnet`, `setup`…) respondem dizendo isso, para manter as abreviações tão ambíguas quanto no equipamento real.

## 4. Limites declarados

São exibidos na própria aba (fila e relatório):

- Não é um IOS completo. O que não existe responde como comando inválido.
- Tempo encurtado para fins didáticos.
- OSPF: uma área e um processo por equipamento; sem autenticação, LSAs detalhados, áreas especiais ou redistribuição. Condições de vizinhança simuladas: sub-rede, área, timers, router-ID, tipo de rede e MTU.
- BGP: sessões entre endereços diretamente conectados (sem `update-source`/multihop), melhor caminho simplificado, sem route-maps, prefix-lists, comunidades ou políticas.
- Switching: VLAN, acesso, tronco 802.1Q (lista permitida e native VLAN), SVI, tabela MAC derivada. Sem STP, VTP, DTP real, EtherChannel, port-security e sem vazamento de tráfego pela native VLAN. Num tronco com native VLAN divergente, um switch real também registraria %SPANTREE-2-BLOCK_PVID_*; aqui aparece só o aviso do CDP.
- Sem ACL, NAT, QoS, IPv6, HSRP/VRRP, perda aleatória.
- Hosts Linux só para leitura: alterar endereço ou rota responde "Operation not permitted".
- OSPF com MTU divergente: as mensagens seguem a cadência documentada, mas durante a janela do "ignore timer" a tabela de vizinhos continua mostrando EXSTART/EXCHANGE.
- O buffer de logs guarda o histórico do cenário e os últimos minutos de mensagens periódicas (um buffer real de 4096 bytes descartaria as mais antigas).
- O atendimento em andamento é salvo neste navegador e pode ser retomado; não sincroniza entre abas, aparelhos ou navegadores.

## 5. Método de avaliação

Revisto na consolidação para fechar brechas encontradas em testes adversariais (seção 10.3).

| Critério | Pontos | Como é medido |
|---|---|---|
| Evidências | 25 | Evidências-chave do incidente fixadas no caderno (peso integral) ou só vistas nos comandos (40%). Evidências secundárias fixadas dão bônus. Fixar tudo indiscriminadamente (6 ou mais fixadas, com ruído maior que o dobro das relevantes) multiplica o critério por 0,75. |
| Hipóteses | 15 | Hipótese correta confirmada com evidência que a sustenta (9); com evidências demais sem relação (6); sem evidência (4). Hipóteses erradas **do incidente** descartadas com evidência que as refuta (2 cada, até 6; com evidências misturadas, 1). Descartar sem evidência não pontua. Hipóteses do catálogo que não se aplicam ao incidente não pontuam ao ser descartadas. Confirmar hipótese errada tira 3. |
| Diagnóstico | 15 | Treino: escolha da causa entre opções plausíveis. Avaliação: diagnóstico estruturado — tecnologia certa (6), equipamento onde está a causa (5; equipamento relacionado, 2) e descrição que cita o elemento central (4, verificação aproximada por palavra-chave, mínimo de 15 caracteres). |
| Escolha da correção | 20 | Correção da causa 20; correção alternativa válida ou correção efetiva não prevista 16; contorno 10; serviço voltou mas algo quebrou 4. Contornos que ficaram junto da correção: −3 cada; mudanças desnecessárias que ficaram: −2 cada (até −6). No modo avaliação, tentativa e erro em produção (mais de 2 mudanças desfeitas) e interrupções causadas durante o atendimento custam até −10. |
| Validação pós-mudança | 10 | Depois da última mudança: teste fim a fim a partir de quem tinha o problema (4), conferência do protocolo/tabela (3), configuração salva com `write memory` (3). |
| Documentação | 10 | Causa, ação, validação e prevenção (2 cada) e causa que cita o elemento técnico central (2). Um campo só conta com pelo menos 20 caracteres e 4 palavras distintas; texto repetido em dois campos conta uma vez. |
| Autonomia | 5 | Treino: 5 sem dicas; 3, 2 e 0 com uma, duas e três dicas. Avaliação: dicas indisponíveis (5). |

- **Comandos de investigação nunca tiram pontos** (há teste automático para isso).
- **Resolveu × compreendeu:** "resolveu" = serviço restaurado sem quebrar nada; "compreendeu" = diagnóstico correto + hipótese correta confirmada com evidência + pelo menos duas evidências-chave registradas. Um "chute certo" resolve, mas não compreende (teste automático).
- **XP (uma vez por chamado, nunca repetido):** 10 por atendimento com investigação registrada (pelo menos 3 comandos de investigação e 1 evidência fixada); 20 por corrigir a causa raiz sem quebrar nada (um contorno não ganha); 20 por demonstrar a causa com evidência; 30 por avaliação às cegas com nota 70 ou mais. Encerrar sem fazer nada não dá XP (teste automático).
- O progresso guarda, por chamado: melhor nota, resolveu, compreendeu, nº de atendimentos, melhor nota às cegas e nº de avaliações.
- A causa não aparece no título, na topologia nem nos alertas iniciais; no modo avaliação, também não aparece nada que antecipe a tecnologia (teste automático procura as palavras proibidas).

## 6. Como avaliar (roteiro para o mantenedor)

1. `git checkout claude/evolution` e `python3 -m http.server 8000`; abra `http://localhost:8000/#noc` (ou a prévia publicada como artefato). Para ver o modo avaliação às cegas, use um navegador sem progresso salvo (ou apague em Sobre).
2. Leia "Limites da simulação" na fila.
3. Para cada chamado, tente atender **sem** ler o gabarito: comece pelo terminal que abre (o equipamento afetado), use `?` à vontade, fixe evidências, marque hipóteses, corrija, valide e encerre.
4. Repita um chamado fazendo de propósito: (a) um contorno; (b) uma mudança que quebra outro setor; (c) "chute" da correção sem investigar. Confira se o relatório trata cada caso como descrito no gabarito.
5. Confira a fidelidade das saídas que você conhece bem (`show ip ospf neighbor`, `show interfaces trunk`, `show ip bgp`) e anote o que diverge do IOS real. Essas divergências viram itens de correção.
6. Teste no celular e com teclado (Tab, Enter na topologia, setas nas abas do caderno, Esc para sair da tela expandida).
7. No meio de um atendimento, recarregue a página e use "Continuar": o terminal, as evidências e as anotações devem voltar como estavam.
8. Se tiver acesso a CML, EVE-NG ou GNS3, rode um dos roteiros de `docs/roteiros/` e registre o resultado.

## 7. Referências usadas

- Cisco Doc 13684 — Why Are OSPF Neighbors Stuck in Exstart/Exchange State? (MTU, estados, debug, mtu-ignore)
- Cisco Doc 13685 — Understand OSPF Neighbor States
- Cisco Doc 13688 — Understand show ip ospf neighbor Command Output
- RFC 2328, seção 10.6 — recebimento de DBD e campo Interface MTU
- Cisco Community — How to define the VLANs allowed on a trunk link (add/remove; listas iguais nas duas pontas)
- Cisco Community — Frequent %CDP-4-NATIVE_VLAN_MISMATCH syslog messages
- Cisco Doc 218027 — Troubleshoot Border Gateway Protocol Basics (next-hop inaccessible; IGP, estática ou next-hop-self)
- Cisco Doc 13753 — BGP Best Path Selection Algorithm (caminhos com NEXT_HOP inacessível são ignorados)
- RFC 4271 (NEXT_HOP), RFC 5737 (endereços de documentação), RFC 6996 (ASNs privados)

Os links completos estão em `REFERENCIAS`, em `js/sim-incidents.js`, e aparecem no relatório de cada incidente.

## 8. Comparação com a baseline `43c2fed`

| | `43c2fed` | Central v1 | Consolidação |
|---|---|---|---|
| Abas | 8 | 9 (nova: Central) | 9 |
| Arquivos JS do site | 18 | 24 (+6: `sim-core`, `sim-show`, `sim-cli`, `sim-incidents`, `sim-session`, `view-noc`) | 24 (+ `tools/roteiro-simulador.js`, fora do site) |
| Progresso salvo | sem campo `noc` | campo `noc` opcional (nota, resolveu, compreendeu, nº) | `noc` ganha melhor nota às cegas e nº de avaliações; dados antigos abrem sem mudança |
| Outros dados no navegador | — | — | `rota-das-redes:noc:atendimentos` (atendimentos em andamento) e `rota-das-redes:noc:prefs` (modo, letra do terminal) |
| Testes Node | 11 arquivos | 13 (+`sim-engine`, +`noc`) | 15 (+`noc-consolidacao`, +`roteiros`) |
| Testes de UI | 8 arquivos | 9 (+`noc_test.py`) | 10 (+`noc2_test.py`) |
| PCAP | — | sem alteração | sem alteração |

Arquivos existentes modificados: `index.html` (scripts), `js/app.js` (aba, campo `noc` no estado vazio, resumo do progresso), `js/store.js` (campo `noc`), `css/style.css` (estilos da Central; `.tagc.warn` com cor de texto mais escura para contraste AA), testes e documentação.

## 9. Próximos incidentes (roteiro de expansão)

Um incidente novo é **dado** (`sim-incidents.js`): topologia, configurações em texto, histórico de logs, sondas, evidências, hipóteses, diagnósticos, regras de mudança e verificações. Quando o comportamento já existe no motor, não há código novo. Ordem sugerida, do que exige menos motor para o que exige mais:

1. **OSPF — rede passiva/anúncio ausente** e **router-ID duplicado** (motor pronto).
2. **Gateway errado / máscara errada na estação** e **rota estática com próximo salto errado** (motor pronto).
3. **Native VLAN** (exige simular o vazamento de quadros sem tag entre VLANs).
4. **ACL bloqueando** um serviço (exige ACL padrão/estendida no encaminhamento e `show access-lists` com contadores).
5. **NAT/PAT** na borda (exige tradução e `show ip nat translations`).
6. **HSRP** com prioridade/preempção (exige FHRP).
7. **STP**: raiz errada ou porta bloqueando o caminho esperado (exige STP).
8. **BGP — política**: local-preference ou AS-path prepend escolhendo o provedor errado (exige route-map e dois provedores).
9. **OSPF multiárea / stub** e **redistribuição** (exige LSAs por tipo).

Antes de cada um: validar o comportamento esperado em laboratório real (CML ou equipamento) junto com o mantenedor e registrar as saídas de referência.

## 10. Consolidação (dezembro de 2026)

Objetivo: preparar a Central para uso por estudantes e profissionais, sem reformulação visual e sem novos protocolos.

### 10.1 Retomada de atendimentos

- A sessão guarda um **registro de ações** (comandos com o relógio em que foram digitados, esperas, desfazer/reverter, evidências, hipóteses, dicas, diagnóstico, registro do incidente). Retomar = montar o cenário de novo e reaplicar as ações no mesmo relógio. Como o motor é determinístico, o resultado é idêntico (teste: logs, saídas, relatório, prompts e configuração iguais nos três incidentes, inclusive depois de 6000 linhas aleatórias).
- Salvo em `localStorage` (`rota-das-redes:noc:atendimentos`, um por chamado e modo; preferências em `rota-das-redes:noc:prefs`), com indicador "Salvo neste navegador". Dados ficam só no navegador.
- Integridade: o registro leva a versão do motor, uma assinatura do cenário e um resumo (sequência de logs, nº de entradas, hash das saídas e da configuração). Se algo divergir, a Central avisa ("divergencia" ou "versao") em vez de esconder. Registro inválido ou adulterado é descartado com aviso; o progresso geral não é afetado.
- Pausa: sem interação por 30 minutos o relógio da simulação para; "Continuar" retoma. Com a página fechada o relógio não anda. Na reprodução, intervalos de até 1 h entre ações são refeitos segundo a segundo; acima disso (ou acima de 24 h no total) o avanço é direto e a Central avisa que o resultado pode divergir.
- "Apagar meu progresso" (Sobre) também apaga os atendimentos em andamento.

### 10.2 Modo avaliação às cegas

- Fila e cabeçalho sem área nem nível; chamado e contexto em versão neutra (sem "OSPF", "VLAN", "BGP", "tronco", "next-hop"…); papéis dos equipamentos neutros; ISP renomeado para ISP-TRANSITO.
- Sem aba de dicas, sem "Validar resolução", sem camada "Vizinhanças OSPF/BGP" na topologia e sem dicas de terminal.
- Hipóteses vêm de um **catálogo geral de 18 itens** (o mesmo para os três incidentes), não da lista do incidente.
- Diagnóstico estruturado (equipamento, tecnologia, descrição) em vez de múltipla escolha.
- "Às cegas" só vale se o chamado nunca foi encerrado e não há atendimento de treino salvo; senão a fila avisa e o relatório diz "não às cegas".

### 10.3 Brechas fechadas na avaliação (testes adversariais)

| Tentativa | Antes | Agora |
|---|---|---|
| Fixar todas as saídas como evidência | ganhava o critério cheio | ruído alto reduz o critério (×0,75) |
| Associar todas as evidências a todas as hipóteses | pontuava como "com evidência" | qualidade da associação: só conta evidência que sustenta/refuta |
| Descartar todas as hipóteses sem evidência | 2 pontos cada | 0 |
| Documentação com "aaaa" ou o mesmo texto em todos os campos | 8 a 10 pontos | campos curtos e repetidos não contam |
| Encerrar sem fazer nada | 10 XP | 0 XP |
| Chute na correção ou contorno | XP de "resolvido" | XP só com causa raiz corrigida; "compreendeu" exige evidência |
| Tentativa e erro em produção | sem custo | sem custo no treino (avisado); custa pontos na avaliação |

### 10.4 Terminal e topologia

- Terminal: Expandir (tela cheia, Esc para sair), altura ajustável pela alça, letra A−/A+ (salva), histórico de comandos refeito na retomada.
- Topologia: zoom +/−/ajustar, arrastar para mover quando ampliada, Expandir; clicar num equipamento continua trocando o terminal.
- Treino: dicas no terminal para os tropeços mais comuns (comando de privilégio sem `enable`, comando de roteador digitado no host Linux, comandos que existem no IOS mas não são simulados).

### 10.5 Fidelidade (revisão técnica)

Correções feitas a partir da revisão (detalhes e fontes em [central-validacao-tecnica.md](central-validacao-tecnica.md)): exigência de `switchport trunk encapsulation dot1q`; cadência das mensagens de retransmissão OSPF; running-config do BGP no formato do IOS 15; ordem dos vizinhos BGP; versão da tabela BGP coerente; LocPrf em branco para rotas locais; "Negotiation of Trunking" e encapsulamento administrativo; forma `no` com argumentos; `no router ospf/bgp`; `no hostname`; idade real das rotas; coerência entre histórico de logs e idade da adjacência no incidente 3; dia da semana em `show clock`; hosts Linux sem privilégio.

### 10.6 Roteiros de laboratório e relato de erros

- `docs/roteiros/`: um roteiro por incidente para CML/EVE-NG/GNS3 (configurações, hosts Linux, passos, o que conferir, saída do simulador) e um modelo de resultado. Gerados por `tools/roteiro-simulador.js`; um teste garante que continuam valendo.
- "Reportar problema" na Central (e "Encontrou um erro?" em Sobre): monta um texto revisável, com opção de incluir o chamado e os últimos 5 comandos do equipamento (sem anotações do aluno), e abre uma issue pré-preenchida no GitHub ou copia o texto. **Nada é enviado pela página** (teste automático confere que não há requisição). Modelos de issue em `.github/ISSUE_TEMPLATE/`.

### 10.7 Experiência de uso

Avaliação pelos perfis estudante, analista júnior e analista experiente, com o que foi corrigido e o que fica proposto: [central-ux-perfis.md](central-ux-perfis.md). Checklist para a versão beta: [checklist-beta.md](checklist-beta.md).
