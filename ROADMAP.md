# Roteiro

Estado em 01/12/2026. A versão publicada (`main`, commit `d26cf7a`) não foi alterada. O trabalho abaixo está na branch `claude/evolution` e só vai para a `main` com aprovação do mantenedor.

**Referência aprovada:** commit `43c2fed` (Fases 0, 1 e 2) é a baseline experimental da estabilização. Existe a tag local `baseline-estabilizacao-43c2fed`; o proxy do ambiente não permitiu enviá-la ao GitHub, então o hash do commit é a referência oficial. O commit `d26cf7a` (tag `baseline-d26cf7a`) segue como referência da versão publicada.

| Fase | Escopo | Estado |
|---|---|---|
| 0 | Rede de segurança: testes versionados, capturas sintéticas, CI em 3 navegadores, teste de privacidade | Aprovada (`43c2fed`) |
| 1 | Persistência do progresso: esquema v2, backup, rollback, exportar/importar, várias abas | Aprovada (`43c2fed`) |
| 2 | Análise de sequência TCP baseada em evidência (reordenação x retransmissão x perda) | Aprovada (`43c2fed`) |
| 3 | Estabilização: pendências abaixo | Parcialmente aberta (ver pendências) |
| 4 | Central de Operações de Redes v1 com 3 incidentes completos (OSPF, VLAN/trunk, BGP) | Implementada em `claude/evolution`; aguardando avaliação do mantenedor (sem merge, sem publicação) |
| 4.1 | Consolidação da Central: retomada, modo avaliação às cegas, avaliação e XP revistos, fidelidade, roteiros de laboratório, relato de erros | Aprovada pelo mantenedor (commits `234b3b5` e `7957b4e`). Ciclo de expansão da Central encerrado por enquanto |
| 5 | Preparação da beta: versão candidata `0.5.0-rc.1`, testes exploratórios, validação técnica e educacional, publicação segura | Versão candidata pronta em `claude/evolution`; fase A (beta fechada) aguarda o mantenedor. Ver [docs/beta/](docs/beta/README.md) |

## Pendências da estabilização

Registradas na aprovação de 01/12/2026 (o item 9 foi encontrado depois). Nenhuma foi resolvida ainda.

1. **XP em abas simultâneas:** a mesclagem usa o maior valor e pode perder XP ganho ao mesmo tempo em duas abas.
2. **Gravações concorrentes com a mesma revisão** de armazenamento.
3. **Rollback:** recuperação quando a gravação do espelho v1 falhar.
4. **PCAP x TShark:** comparação independente das classificações (hoje o gabarito é o gerador).
5. **Laboratórios:** validação em simuladores, junto com o mantenedor.
6. **Desempenho e memória** no navegador com capturas grandes.
7. **CI:** `actions/checkout@v4`, `setup-node@v4` e `setup-python@v5` geram aviso de que visam Node.js 20 (depreciado, hoje forçado para Node 24). Atualizar quando houver versões novas das actions.
8. **GitHub Pages e proteção da `main`:** configuração definitiva (ver `TESTING.md`).
9. ~~Teste intermitente no Firefox~~ — **resolvido na preparação da beta.** Não era do Firefox: reproduzido no Chromium (3 em 18). A captura de exemplo vale para o progresso da estação e pode render o bônus dela quando as perguntas sorteadas no quiz deixam a estação logo abaixo de 80%; o teste exigia XP igual. O site está de acordo com o que promete; o teste passou a conferir a regra exata, com cenário determinístico, e o `run-ui.py` lista todas as falhas. 15 repetições verdes por navegador no CI (run 46640059983) e mais 10 na versão candidata (run 46645992630).

Para a persistência, avaliar no futuro um modelo de **eventos identificados individualmente**, que contabilize atividades independentes sem duplicar. Não será implementado sem demonstrar a necessidade (por exemplo, com um teste que mostre perda de XP real em uso normal).

## Pendências da Central de Operações v1

1. **Validação em laboratório real** (CML, EVE-NG, GNS3 ou equipamento) das saídas e dos comportamentos simulados, junto com o mantenedor. Os roteiros estão prontos em [docs/roteiros/](docs/roteiros/README.md); o que ainda é "nível C" está em [docs/central-validacao-tecnica.md](docs/central-validacao-tecnica.md). Até a rodada, as saídas seguem a documentação pública e podem divergir em detalhes.
2. **Firefox e WebKit** da Central só rodam no CI (localmente só o Chromium foi executado). Na consolidação, os três navegadores passaram (commit `234b3b5`, run 46631905850).
3. ~~Atendimento em andamento não sobrevive a recarregar a página~~ — **resolvido na consolidação** (registro de ações reproduzido de forma determinística; ver seção 10.1 de [docs/central-de-operacoes.md](docs/central-de-operacoes.md)).
4. **Documentação e diagnóstico do aluno** são avaliados por heurística (tamanho mínimo, palavras distintas, palavra-chave). Melhorou na consolidação, mas continua aproximada: um texto correto com vocabulário diferente pode perder os pontos da palavra-chave.
5. **Leitores de tela:** a saída do terminal é uma região `role="log"`; ainda não foi testada com NVDA/VoiceOver reais.
6. **Expansão de incidentes:** ver a seção 9 de [docs/central-de-operacoes.md](docs/central-de-operacoes.md).
7. **Teste com usuários reais** (estudante, analista júnior, analista experiente): a avaliação de uso da consolidação foi heurística ([docs/central-ux-perfis.md](docs/central-ux-perfis.md)).
8. **Atendimento em várias abas:** se o mesmo atendimento estiver aberto em duas abas, a aba que ficou para trás para de salvar e avisa ("Não salvo: este atendimento está aberto em outra aba"). Não há mesclagem entre abas.
9. **Retomada após atualização do simulador:** registros feitos com outra versão do motor reabrem com aviso ("versão"); se as saídas divergirem, a Central avisa e o atendimento continua a partir do estado reproduzido.

## Depois da beta (prioridades registradas pelo mantenedor em 01/12/2026; não implementar antes da beta)

Em ordem de prioridade:

1. Simuladores interativos de protocolos, especialmente BGP, STP e Multicast.
2. Packet Analysis Academy.
3. Integração entre incidentes e análise de PCAP.
4. Inteligência educacional e revisão espaçada.
5. Novas trilhas de especialização.
6. Expansão do catálogo de incidentes.
7. Contribuições da comunidade.

Cada item passa pelas perguntas da seção abaixo antes de virar escopo, e usa o que a beta revelar sobre aprendizagem.

## Ideias anteriores (sem compromisso)

- Evolução do método de estudo, banco de questões maior e avaliações práticas quando fizerem sentido pedagógico (aprovado em direção, ainda sem escopo fechado).
- Novos incidentes na Central (ACL, NAT, HSRP, STP, políticas BGP), conforme o roteiro de expansão.
- Biblioteca de capturas sintéticas com gabarito e comparação com TShark.
- Domínio por estados e repetição espaçada.

## Antes de propor qualquer recurso

Responder: que problema real resolve? Quem usa e quando? Já existe algo parecido aqui? Como é testado? Como é medido o aprendizado? Qual o risco de privacidade? Funciona offline? Quanto custa manter? É acessível? O que não vamos fazer?
