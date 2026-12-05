# Checkpoint da evolução educacional — 0.6.0-rc.4 (Etapa B)

Data: 05/12/2026. Branch `claude/v0.6-rc3`. Separado do checkpoint técnico da rc.3 ([../rc3/CHECKPOINT-RC3.md](../rc3/CHECKPOINT-RC3.md)). Autorrevisão: Claude implementou e verificou.

## SHAs

| Papel | SHA |
|---|---|
| Checkpoint técnico rc.3 (testado) | `62595e34919de7279ed715f7f768916b4b834b57` |
| Último conteúdo empacotado da rc.4 | `700dd20` (ver `git log`) |
| SHA testado no CI | `51bfdba` (run 47539462104, três motores verdes; só `docs/` mudou desde `700dd20`) |

## Commits da Etapa B e C

| Commit | Conteúdo |
|---|---|
| `13436c4` | banco de 75 questões, lógica v1.2 (`rdr.js`), persistência (`store.js`), testes Node |
| `264c9bf` | interface: estados, prova, entrega, feedback, selo; Central (RDR-NT); testes de interface |
| `40ddd4c` | versão 0.6.0-rc.4 |
| `700dd20` | correções apontadas pelo CI e pelos testes: foco abaixo do topo fixo, IPv6 longo no celular, desafio no pacote beta |
| `4c3e51b` | propostas visuais isoladas (somente docs) |
| `47eba4f` e este | documentação |

## Revisão das condições do marco (seção 27)

| Condição | Resultado | Evidência |
|---|---|---|
| Matriz de competências | feita | [MATRIZ-COMPETENCIAS.md](MATRIZ-COMPETENCIAS.md) |
| Gabaritos revisados | revisão técnica manual das 75 questões; cálculos conferidos por código (subnetting, broadcast, VLSM, sumarização, condição de viabilidade EIGRP) | `desafio.test.js` |
| Viés de comprimento | antes: a correta era a mais longa em 59 de 75; depois: em 3 de 75; nenhuma posição de comprimento passa de 60% | `desafio.test.js` |
| Critérios consistentes e versionados | v1.2 com histórico; lógica única em `avaliar` | [CRITERIOS-RDR-v1.2.md](CRITERIOS-RDR-v1.2.md) |
| Histórico preservado | XP, acertos, atividades, Central, domínio f3/f4; nenhuma aprovação fabricada | Node (migração) e `progress_migration_test` |
| Migração | 0.5 e v1.1 sem `desafios`; merge, replace, limites e saneamento | [MIGRACAO-v1.2.md](MIGRACAO-v1.2.md) |
| Concorrência | reset em outra aba e falha de gravação não registram nada; entrega única | `desafio_test` |
| Os quatro reconhecimentos | NF, NP e AN por questões; NT pela Central em modo avaliação | Node e interface |
| XP não substitui aprovação | XP de 10^7 sem atividades: nada; o desafio não dá XP | Node e interface |
| Reconhecimento local, não verificável | aviso mantido e ampliado | interface |

## Resultados

| Verificação | Resultado |
|---|---|
| Node (local) | 29/29 arquivos |
| Interface Chromium (local, código de `700dd20`) | 23/23 arquivos |
| `desafio_test` (local, repetido 4×) | 53/53 em cada rodada, depois de corrigir duas instabilidades do próprio teste (bloco de código no caminho do Tab; espera pelo foco) |
| Pacotes extraídos com `_headers` | beta: 14 arquivos de UI ✅; produção: 6 ✅ |
| CI (três motores) | run 47539462104 em `51bfdba`: Node, Chromium, Firefox e WebKit verdes (23/23 de UI em cada motor e pacote beta) |

## Pacotes reconstruídos para revisão local (não aprovados para publicação)

| Pacote | SHA-256 | Arquivos | Expires |
|---|---|---|---|
| `rota-das-redes-beta-0.6.0-rc.4.zip` | `ca7d7b7a5f9fbfe652743a8dea043ab7b3a018ac0a6312236aa0c182c25b2303` | 48 | 2027-10-31 |
| `rota-das-redes-producao-0.6.0-rc.4.zip` (`--url https://rotadasredes.com.br`) | `258bb70e050c4187b74fbda2bd3cb89b593fe61eef8c952e49e11f87b359ef7a` | 50 | 2027-10-31 |

Os dois deram hashes idênticos sob umask 022 e 077, manifestos conferidos e gitleaks sem achados.

## Limitações e riscos residuais

- **RDR-NT não é às cegas:** os pré-requisitos exigem os três incidentes resolvidos, e não há incidente inédito. A decisão entre mudar os pré-requisitos e criar incidentes é do mantenedor.
- **Banco fixo do tamanho da prova:** só a ordem muda entre tentativas. Mitigação: o gabarito por questão não é exibido. Ampliar o banco fica no backlog.
- **Revisão pedagógica independente:** as questões foram escritas e revisadas pelo próprio implementador. Recomendo revisão por outra pessoa da área antes da estável.
- **Abas anteriores à rc.4** podem descartar `desafios` ao combinar gravações concorrentes.
- **Ambiente:** WebKit do Playwright não é o Safari; não houve leitor de tela nem dispositivo real.
- A estrutura local pode ser lida e alterada, como declarado.
