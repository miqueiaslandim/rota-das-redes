# Central de Operações de Redes v1

Estado: implementada na branch `claude/evolution`, **não publicada** e **não mesclada** na `main`. Referência de comparação: commit `43c2fed` (baseline aprovada da estabilização).

> Este documento não revela as causas dos incidentes. O gabarito para quem vai revisar está em [central-gabarito.md](central-gabarito.md).

## 1. O que é

Uma aba nova do site (**Central**, `#noc`) que simula a rotina de um analista de rede atendendo chamados:

1. **Fila de chamados** com 3 incidentes (OSPF, VLAN/trunk, BGP), contexto de empresa fictícia, severidade e impacto.
2. **Atendimento**: chamado, monitoramento (sondas e alertas derivados do estado), topologia interativa, terminal por equipamento (estilo Cisco IOS nos roteadores/switches, Linux mínimo nas estações), syslog central.
3. **Caderno**: evidências fixadas (saídas do terminal ou linhas de log), hipóteses (em análise / descartada / confirmada, com evidências associadas), mudanças em relação ao início, dicas, diagnóstico e registro do incidente.
4. **Correção e validação**: o aluno altera a configuração no terminal; a rede reage (convergência, logs, rotas, ping). Pode desfazer a última alteração, reverter todas ou reiniciar o cenário. "Validar resolução" confere o serviço numa cópia convergida da rede.
5. **Avaliação** ao encerrar: nota por critério, "resolveu × compreendeu", classificação de cada mudança, evidências encontradas e perdidas, resolução comentada e referências.

Capturas de tela: `docs/evidencias/central/`. Resultados dos testes: `docs/evidencias/central-v1.txt`.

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
js/view-noc.js       interface (fila, atendimento, caderno, relatório); relógio de 1 s simulado por segundo real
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
- Colunas, contadores e mensagens podem diferir de versões reais. O terminal se identifica como simulado (`show version`).
- Comandos disponíveis: cerca de 75 caminhos no modo EXEC (show de interfaces, IP, rotas, OSPF, BGP, VLAN, tronco, MAC, CDP, logging, ping/traceroute com opções, debug de adjacência OSPF, clear, write) e os de configuração necessários aos incidentes (interface, ip address, ip mtu, ip ospf …, switchport …, vlan, router ospf, router bgp, ip route). Comandos que existem no IOS mas não são simulados (`ssh`, `telnet`, `setup`…) respondem dizendo isso, para manter as abreviações tão ambíguas quanto no equipamento real.

## 4. Limites declarados

São exibidos na própria aba (fila e relatório):

- Não é um IOS completo. O que não existe responde como comando inválido.
- Tempo encurtado para fins didáticos.
- OSPF: uma área e um processo por equipamento; sem autenticação, LSAs detalhados, áreas especiais ou redistribuição. Condições de vizinhança simuladas: sub-rede, área, timers, router-ID, tipo de rede e MTU.
- BGP: sessões entre endereços diretamente conectados (sem `update-source`/multihop), melhor caminho simplificado, sem route-maps, prefix-lists, comunidades ou políticas.
- Switching: VLAN, acesso, tronco 802.1Q (lista permitida e native VLAN), SVI, tabela MAC derivada. Sem STP, VTP, DTP real, EtherChannel, port-security e sem vazamento de tráfego pela native VLAN.
- Sem ACL, NAT, QoS, IPv6, HSRP/VRRP, perda aleatória.
- O atendimento em andamento fica só na memória da página. Apenas o resultado final (nota, resolveu, compreendeu, nº de atendimentos) vai para o progresso salvo no navegador.

## 5. Método de avaliação

| Critério | Pontos | Como é medido |
|---|---|---|
| Evidências | 25 | Evidências-chave do incidente fixadas no caderno (peso integral) ou só vistas nos comandos (40%). Evidências secundárias fixadas dão bônus. |
| Hipóteses | 15 | Hipótese correta confirmada **com** evidência que a sustenta (9; sem evidência, 4). Hipóteses erradas descartadas com evidência (2 cada, até 6). Hipótese errada confirmada tira 3. |
| Diagnóstico | 15 | Escolha da causa raiz entre opções plausíveis. Errar mostra por quê no relatório. |
| Escolha da correção | 20 | Correção da causa 20; correção alternativa válida 16; contorno 10; serviço voltou mas algo quebrou 4. Mudanças desnecessárias que ficaram: −2 cada (até −6). Tentativas desfeitas não contam. |
| Validação pós-mudança | 10 | Depois da última mudança: teste fim a fim a partir de quem tinha o problema (4), conferência do protocolo/tabela (3), configuração salva com `write memory` (3). |
| Documentação | 10 | Causa, ação, validação e prevenção preenchidas (2 cada) e causa que cita o elemento técnico central (2, verificação aproximada por palavra-chave). |
| Autonomia | 5 | 5 sem dicas; 3, 2 e 0 com uma, duas e três dicas. |

- **Comandos de investigação nunca tiram pontos** (há teste automático para isso).
- **Resolveu × compreendeu:** "resolveu" = serviço restaurado sem quebrar nada; "compreendeu" = diagnóstico correto + hipótese correta confirmada com evidência + pelo menos duas evidências-chave registradas. O relatório mostra os quatro quadrantes. Um "chute certo" resolve, mas não compreende (teste automático).
- **Gamificação complementar:** 10 XP por atendimento encerrado, 20 na primeira resolução e 20 na primeira compreensão de cada incidente (uma vez só).
- A causa não aparece no título, na topologia nem nos alertas iniciais (teste automático procura as palavras-chave proibidas).

## 6. Como avaliar (roteiro para o mantenedor)

1. `git checkout claude/evolution` e `python3 -m http.server 8000`; abra `http://localhost:8000/#noc` (ou a prévia publicada como artefato).
2. Leia "Limites da simulação" na fila.
3. Para cada chamado, tente atender **sem** ler o gabarito: comece pelo terminal que abre (o equipamento afetado), use `?` à vontade, fixe evidências, marque hipóteses, corrija, valide e encerre.
4. Repita um chamado fazendo de propósito: (a) um contorno; (b) uma mudança que quebra outro setor; (c) "chute" da correção sem investigar. Confira se o relatório trata cada caso como descrito no gabarito.
5. Confira a fidelidade das saídas que você conhece bem (`show ip ospf neighbor`, `show interfaces trunk`, `show ip bgp`) e anote o que diverge do IOS real. Essas divergências viram itens de correção.
6. Teste no celular e com teclado (Tab, Enter na topologia, setas nas abas do caderno).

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

| | `43c2fed` | Central v1 |
|---|---|---|
| Abas | 8 | 9 (nova: Central) |
| Arquivos JS | 18 | 24 (+6: `sim-core`, `sim-show`, `sim-cli`, `sim-incidents`, `sim-session`, `view-noc`) |
| Progresso salvo | sem campo `noc` | campo `noc` opcional (nota, resolveu, compreendeu, nº); dados antigos abrem sem mudança |
| Testes Node | 11 arquivos | 13 arquivos (+`sim-engine`, +`noc`; `store` ganhou 6 verificações) |
| Testes de UI | 8 arquivos | 9 arquivos (+`noc_test.py`: fluxo completo e axe em 3 configurações) |
| PCAP | — | sem alteração de código (`js/pcap.js` intacto; testes de PCAP iguais e verdes) |
| Persistência | — | `store.js`: só o campo `noc` (sanitização, mesclagem por máximo, resumo, modo substituir) |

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
