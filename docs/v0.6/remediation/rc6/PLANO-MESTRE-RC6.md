# Rota das Redes · Plano mestre da RC.6 (proposta consolidada, revisão 2)

> **Situação (revisão 2, 06/12/2026).** O mantenedor aprovou este documento como **referência oficial de planejamento da RC.6**, condicionado às decisões da seção 4.1. O plano original não será recuperado. Requisitos ausentes não são presumidos.
>
> **Autorização de implementação (histórico):** M1 e M2 (06/12), depois CON-02 e M3, depois E5 e M4 (06/12) e, por fim, **M5** (07/12/2026), sempre com commits exclusivamente locais na branch `claude/v0.6-rc6`. **Não autorizados:** revisão independente E9 (depende de autorização própria), homologação humana, segunda beta comunitária e publicação.
>
> **Natureza.** É uma nova proposta consolidada, não a recuperação literal do plano original (seção 3). A revisão 1 avaliou só o documento; esta revisão incorpora as decisões do mantenedor e os ajustes exigidos antes do código (seções 4.1, 7.1, 7.5, 8 e 9).
>
> **Autoria.** Claude (Opus 5.5), em autorrevisão.

---

## 0. Situação (atualizada no M5, 07/12/2026)

| Marco | Situação |
|---|---|
| M1, M2 | implementados; encerramento operacional aprovado (06/12) |
| CON-02 | correção de `aaa4ea1` com encerramento operacional (06/12); falha intermitente encontrada na E5; **causa determinada e corrigida no M5** (`9910886`); revisão independente pendente (E9) |
| M3 (E4, E5) | implementados; `r2` integrada (D-03); encerramento operacional aprovado (07/12) |
| M4 | implementado; encerramento operacional aprovado (07/12); CQL-02 e POL-03 adiados (D-07) |
| M5 (E7, E8) | executado localmente (07/12): CON-02, regressões integradas, entre origens (AD-D), comunicação ao estudante (D-12), versão `0.6.0-rc.6` e pacotes para validação local. Ver `CHECKPOINT-RC6.md` (M5) e `HANDOFF-E9-CODEX.md` |
| E9 | revisão independente (Codex): **não iniciada**; depende de autorização |

**Origens (D-01, inalterada):** `rota-das-redes-beta.pages.dev` = beta 0.5, preservada sem alteração; `beta.rotadasredes.com.br` = homologação da RC.6 (o pacote beta do M5 foi gerado com essa origem); `rotadasredes.com.br` = produção.

**Pendências externas:** TShark real (CA-7), Firefox e WebKit, zsh, reanálise CodeQL, revisão didática dos 14 itens (RR-08), formulário de relato privado com login e notificações (mantenedor), cabeçalhos e `security.txt` publicados, paridade do workflow alternativo do GitHub Pages. Detalhes: `MATRIZ-RC6.md`, linhas EXT-01 a EXT-07.

### Histórico: situação após M1 e M2 (06/12/2026)

M1 e M2 foram implementados com commits locais em `claude/v0.6-rc6`. Situação por requisito: `MATRIZ-RC6.md`. Evidências, compatibilidade e limites: `MIGRACAO-RECUPERACAO-RC6.md`. Pareceres e checkpoints: `CHECKPOINT-RC6.md` e `RELATORIO-M1-M2.md`.

**Atualização de 06/12/2026:**
- O CON-02 teve o encerramento operacional aprovado; a revisão independente da correção entra no M5.
- O **M3 foi autorizado e executado**:
  - E4: NT-01 com AD-C, NT-02 e NT-03, implementados em `4647eeb`;
  - E5: matriz completa da errata em `ERRATA-R2-MATRIZ.md`, **sem integração**, porque D-03 está pendente.
- **E5 concluída localmente** (D-03 decidido; `r2` integrada em `5bcd8f7`; checkpoint `c57a548`; ver `ERRATA-R2-MATRIZ.md`). Com isso, o M3 está implementado por completo.
- **M4 executado localmente** depois do checkpoint da E5:
  - PCAP-V6 em `0eb812d`;
  - CQL-01 em `742f2a9`, depois do PCAP-V6, como exige a dependência;
  - POL-01 e POL-04 em `314c9a7`.
  - CQL-02 e POL-03 continuam adiados (D-07).
  - Pendentes externos: TShark real (CA-7), reanálise CodeQL, formulário com login e notificações (D-09), HTTPS e MIME na publicação.
- Falha intermitente preexistente no cenário CON-02 de propagação atrasada, encontrada na E5: decisão do mantenedor (ver `CHECKPOINT-RC6.md`, E5). *Estado atual: resolvida no M5, ver a tabela acima.*
- M5 continuava **não autorizado** nessa data (autorizado em 07/12).

**Decisões surgidas na execução (resolvidas em 06/12/2026):**
- **D-16.** Aprovada a correção. Sob quota, nada é apagado; a rotação só ocorre depois da operação concluída. Implementado em `4a10773`.
- **D-17.** Aprovada a mudança de contrato de T-ALT-4 e T-ALT-5. Os testes foram reforçados para confrontar o XP exibido com o gravado.

T-ALT-1 a T-ALT-3 são mudanças de contrato já autorizadas (esquema 4; conflito explícito), mas também ficam registradas para conferência.

## 1. Resumo executivo

**Objetivo da RC.6.** Fechar os defeitos de integridade, versionamento educacional, Central/RDR-NT e política de segurança que hoje impedem a homologação humana e a segunda beta comunitária. Tudo preservando o que funciona: arquitetura estática, processamento local, privacidade, identidade visual, critérios RDR v1.2 e o progresso legítimo dos estudantes. Não há funcionalidade nova, redesign nem ampliação do banco.

**Onde estamos.** A rc.5 (código `500d250`, documental `4fd1ccd`) corrigiu, no escopo testado, quatro problemas:

- a perda de aprovação pelo limite de 50 tentativas (INT-02);
- a resposta reintroduzida entre abas (CON-01, caso serializado);
- a gravação simultânea sem Web Locks (P2b);
- a sobrescrita por versões antigas (INT-01, exceto o reset forçado da beta 0.5).

Continuam presentes, confirmados por auditoria independente ou por inspeção nesta sessão:

- a ausência de revisão do banco nas tentativas (INT-03);
- os 14 itens com correção indicada (PED-01);
- o slot compartilhado de rascunho da Central (NT-01);
- o XP no desafio final (NT-02);
- a fila final após reset (NT-03);
- o XP anunciado sem gravação confirmada (TEC-01);
- duas tentativas abertas (CON-02) e a emissão após invalidação (CON-03);
- o contato de segurança público (POL-01);
- os filtros PCAP com campo IPv4 para endereços IPv6 (PCAP-V6).

**Três achados novos desta sessão**, todos por inspeção, a confirmar por teste na implementação:

1. O merge de tentativas da rc.5 decide empates pelo **maior índice de resposta** e por **comparação textual de JSON**. A seção E do adendo veda as duas coisas (achado AD-E1).
2. O saneamento da rc.5 **descarta campos desconhecidos** das tentativas. Qualquer campo novo de revisão exige um novo número de schema, para a rc.5 ficar somente leitura (achado AD-B1).
3. O banco de questões e a função de embaralhamento **nunca mudaram** desde a introdução dos critérios v1.2 (`13436c4`). Isso dá base para atribuir com segurança a revisão `r1` às tentativas existentes (evidência EV-03).

**Proposta central.** São seis etapas, nesta ordem:

1. Congelar o catálogo histórico (revisão `r1`) antes de qualquer transformação.
2. Introduzir, num **único** aumento de schema (3→4), os identificadores de revisão do banco e do cenário. Tornar a retenção e a correção sensíveis à revisão. Adequar o merge à seção E do adendo.
3. Corrigir a Central e o RDR-NT, incluindo a decisão NT-02.
4. Integrar como revisão `r2` **somente** os itens da errata aprovados pelo mantenedor.
5. Alinhar a política de segurança e, se aprovado, os filtros IPv6 e o contrato dos comandos TShark.
6. Empacotar e entregar para revisão independente.

**O que bloqueia o início.** Aprovação deste plano e as decisões D-01 a D-04 (seção 14). As etapas 1 e 2a podem começar só com a aprovação do plano e a decisão D-08 (mecanismo de checkpoint).

**Parecer da Quality Gate sobre este documento:** **PRONTO COM RESSALVAS** para submissão à decisão do mantenedor (seção 15). Não é parecer sobre a aplicação, que **não** está corrigida, homologada nem pronta para lançamento.

---

## 2. Baseline e situação atual

### 2.1 Referências

| Papel | SHA | Como foi confirmado nesta sessão |
|---|---|---|
| Baseline documental | `4fd1ccd54429d8925214c7dbbf70646ce54d3840` | `refs/remotes/origin/claude/v0.6-rc5-integrity`, clone de 05/12/2026 |
| Código testado (rc.5) | `500d25098424248f32d874876d1139c7376bfbc4` | ancestral de `4fd1ccd`. O diff `500d250..4fd1ccd` só toca `docs/` (12 arquivos) |
| Branch local | `claude/v0.6-rc6` → `4fd1ccd`, **sem commits** | `git branch --show-current`, `git rev-parse HEAD` |
| rc.4 auditada / código | `81e88304…` / `700dd205…` | relatórios do Codex (seção 3) |
| Beta pública 0.5.0-rc.2 | `aaac2e036cdc4aebbf05e6d050c9b4adacfa294a` | refs remotas iguais às registradas pelas auditorias |
| main | `d26cf7aed699f20fe013f4e9648f42f9270f1dd9` | idem |

A árvore estava limpa (`git status --short` sem saída). Nenhuma referência remota diferente das registradas pelas auditorias. Esta sessão tem **somente leitura** no GitHub: não há push nem CI remoto.

### 2.2 Evidências reaproveitadas e novas (sem nova execução de testes)

| ID | Evidência | Tipo | Situação |
|---|---|---|---|
| EV-01 | Suíte Node **30/30** em `4fd1ccd` (Node v22.23.5), na etapa anterior desta sessão (05/12/2026, ~23:30 BRT). | execução **anterior** | Reaproveitada, sem reexecutar. Para rodar, foi preciso instalar `scapy 2.8.0`; o CI fixa `2.6.1`. Os fixtures `.pcap` gerados localmente podem diferir em bytes dos do CI (ligação com TEC-03). |
| EV-02 | O gabarito é o índice canônico 0. `resp[i]` guarda o índice canônico, não a posição visual. A ordem exibida vem de `ordemOpcoes(tid, qid, n)`, um hash FNV determinístico. | inspeção | `js/rdr.js:125-136,177-183`; `js/app.js:1668-1684` |
| EV-03 | `js/data-desafios.js` foi criado **uma única vez**, em `13436c4` ("Critérios RDR v1.2…"), o mesmo commit que fixou `VERSAO_CRITERIOS = '1.2'`. O blob é idêntico em `13436c4` e `4fd1ccd` (SHA-256 `5f035b98…2c507`). O corpo de `ordemOpcoes` também é idêntico nas duas versões (SHA-256 `7c43eefe…4d94`). | inspeção (`git log --all`, `git show \| sha256sum`) | Toda tentativa `v:'1.2'` gerada por código deste repositório foi feita contra **esse** banco e **esse** embaralhamento. |
| EV-04 | `js/view-noc.js`, `js/sim-session.js`, `js/sim-incidents.js` e `js/data-desafios.js` são idênticos entre `700dd20` (rc.4) e `4fd1ccd`. | inspeção (`git diff --quiet`) | Corrobora que NT-01/02/03 e PED-01 continuam na rc.5. |
| EV-05 | Desde `264c9bf` (introdução da marca `final:'rdr-nt'`), nenhum dos arquivos `sim-incidents.js`, `sim-session.js` e `view-noc.js` mudou. `sim-incidents.js` não muda desde `6f79215`. | inspeção (`git log`) | Toda tentativa final NT existente foi feita sob uma única definição de cenário e rubrica. |
| EV-06 | `asTentativa` (`js/store.js:152-168`) remonta a tentativa com campos explícitos. Campos desconhecidos são **descartados**. Também restringe `resp` a `-1..3` e IDs a `/^d[a-z]{2}\d{2}$/`. | inspeção | Base do achado AD-B1. |
| EV-07 | `mergeTentativa` (`js/store.js:199-210`) usa três desempates: no mesmo `at`, vence `y.resp[i] > x.resp[i]`; entre duas encerradas com o mesmo `fim`, vence `JSON.stringify` menor; entre cópias abertas inconsistentes, também `JSON.stringify` menor. | inspeção | Base do achado AD-E1. |
| EV-08 | `parseImport` compara `text.length` (unidades UTF-16) com `MAX_IMPORT_BYTES = 1 MiB` (`js/store.js:36,334`). | inspeção | Confirma a preocupação da seção F do adendo. |
| EV-09 | O rascunho da Central fica na chave própria `rota-das-redes:noc:atendimentos`, endereçado por `modo:id` (`js/view-noc.js:10,31`), fora de `exportText` (`js/store.js:328-331`). | inspeção | Base de NT-01 e da seção C do adendo. |
| EV-10 | A gravação do desafio já confere `persisted` e a geração, e desfaz a ação em caso de falha (`js/app.js:1600`). A recompensa de XP da Central passa por `SESS.xpFor` também no final (`js/view-noc.js:576`). | inspeção | Delimita TEC-01 e NT-02. |
| EV-11 | Cada forma é o banco inteiro: NF 20/20, NP 25/25, AN 30/30, `minimo` 80. | execução de leitura do banco congelado | **Toda** tentativa histórica contém todos os itens da errata do seu reconhecimento. |

---

## 3. Inventário das fontes

| Fonte | Situação | Observação |
|---|---|---|
| **Plano mestre original da RC.6** | **Referenciado, mas indisponível** | Ausente dos anexos e do repositório, em todas as branches. Este documento não o reconstrói por inferência. |
| Adendo normativo da RC.6 (seções A–L) | Disponível e consultado integralmente | Incorporado na seção 5.3. |
| Instrução de reconstrução (06/12/2026) | Disponível e consultada integralmente | Define o formato e as restrições deste documento. |
| Auditoria Codex rc.4 · `00-PARECER-RC4.md` | Disponível e consultada integralmente | |
| Auditoria Codex rc.4 · `01-INTEGRIDADE-E-REGRESSOES.md` | Disponível e consultada integralmente | |
| Auditoria Codex rc.4 · `02-REVISAO-PEDAGOGICA-RDR.md` | **Disponível parcialmente** | Lidos: conclusão, diversificação, as 14 linhas "Requer correção", as ressalvas de `dnf04` e `dnp06`, a seção RDR-NT e as referências. As 61 linhas aprovadas não foram relidas uma a uma. |
| Auditoria Codex rc.4 · `03-BACKLOG-PARA-VERSAO-ESTAVEL.md` | Disponível e consultada integralmente | |
| Auditoria Codex rc.4 · `evidencias/` | Disponível parcialmente | Só as referências de SHA foram lidas. Scripts e logs não foram reexecutados. |
| Revisão independente CodeQL rc.5 (`REVISAO-INDEPENDENTE-CODEQL-RC5.md`) | Disponível e consultada integralmente | Evidências anexas não reexecutadas. |
| Triagem CodeQL rc.5 (Claude, autorrevisão) | Disponível parcialmente | Resumo e tabela S-01 a S-05. Prevalece a revisão independente. |
| Investigação PCAP/IPv6 rc.5 (Claude, autorrevisão) | Disponível parcialmente | Seções 1, 2, 3, 4.1 e 7 a 11. As matrizes 4.2 a 6 não foram lidas. |
| `docs/v0.6/remediation/rc5/RESUMO-RC5.md` e `CHECKPOINT-RC5.md` | Disponíveis e consultados integralmente | Autorrevisão do implementador da rc.5. |
| Roteiro de homologação humana | Disponível parcialmente | Só existe `docs/v0.6/remediation/HOMOLOGACAO.md` (28 linhas), escrito para `codex/v0.6-remediation`. Serve como checklist de base, não como roteiro da RC.6. |
| **Plano da segunda beta comunitária** | **Referenciado, mas indisponível** | `docs/beta/` trata da beta 0.5.0-rc.1. Não há documento da segunda beta. `publicacao-e-rollback.md` e `disponibilizar-beta.md` não foram lidos. |
| `docs/v0.6/MASTER_PLAN.md` | Disponível parcialmente | Só os princípios permanentes (§5) e a validação de navegadores (§53). Não substitui o plano da RC.6. |
| `docs/v0.6/remediation/rc4/CRITERIOS-RDR-v1.2.md`, `MIGRACAO-v1.2.md` | Disponíveis e consultados integralmente (revisão 2) | Confirmam EV-03: só existem tentativas de questões desde a rc.4 (`13436c4`). |
| Investigações desta sessão | Disponíveis | EV-01 a EV-11. |

**Consequência.** Requisitos que existissem só no plano original ou no plano da segunda beta **não estão** neste documento. Ver o risco RR-01 e a decisão D-15.

---

## 4. Decisões confirmadas pelo mantenedor

| ID | Decisão | Origem | Efeito no plano |
|---|---|---|---|
| DC-01 · NT-02 | A avaliação final RDR-NT **não concede XP algum**: participação, resolução, conclusão ou bônus. A recompensa é só a elegibilidade ao RDR-NT, pelos critérios vigentes. Ficam preservados as regras de XP dos demais modos, o XP já adquirido, o histórico, as rubricas, as evidências e os critérios. Sem remoção retroativa. | instrução de 06/12/2026 | Requisito obrigatório da etapa E4, com testes contra caminhos indiretos. |
| DC-02 · PED-01 | Só correções tecnicamente inequívocas e referenciadas podem ser propostas para o banco ativo. Itens ambíguos ou dependentes de decisão pedagógica ficam separados para aprovação humana. A matriz comparativa é obrigatória. Nada é homologado sem revisão humana. | instruções de 05 e 06/12/2026 | Etapa E5. Nenhum item é considerado aprovado. |
| DC-03 · Baseline | Branch local `claude/v0.6-rc6` a partir de `4fd1ccd`. Nenhuma outra branch. | instrução de 05/12/2026, reiterada em 06/12/2026 | Seção 2. |
| DC-04 · Remoto | Nenhum push, merge, PR, workflow ou publicação. | adendo J, instrução §14 | Checkpoints só locais e entregues como arquivo (seção 11). |
| DC-05 · Escopo | Sem funcionalidades novas, redesign, ampliação do banco, novos incidentes ou dependências. | instrução §5, §11, §14 | Seção 13. |

### 4.1 Decisões de 06/12/2026 (aprovação condicionada)

| ID | Decisão do mantenedor | Efeito no plano |
|---|---|---|
| D-01 | A beta 0.5 continua em `rota-das-redes-beta.pages.dev`, sem alteração. `beta.rotadasredes.com.br` será a homologação e `rotadasredes.com.br` a produção. A RC.6 **não** será servida na origem da beta 0.5. A migração entre origens é voluntária, por exportação e importação. Substituir arquivos no servidor não encerra uma aba antiga aberta. | INT-01 residual: **limitação arquitetural aceita como decisão operacional**, não correção retroativa. Sem chave canônica nova. O reset forçado da 0.5 continua sendo validado (R6). Proibido declarar compatibilidade integral. |
| D-02 | As avaliações históricas ficam na revisão `r1`, sem recorreção automática. Preservar respostas, notas, aprovações, tentativas iniciadas, ordem histórica das alternativas, critérios e evidências do NT. Informar discretamente a revisão usada. | M2: correção por revisão. A comunicação da errata é só planejada. |
| D-03 | A integração das 14 questões **não** está autorizada. A matriz completa é preparada no marco próprio, com inequívocas e pedagógicas separadas. | Banco ativo intocado em M1 e M2. |
| D-04 | Rascunhos (M3): priorizar o mecanismo de exportação existente; sem XP, aprovação ou conclusão automática. | M1 e M2 só consideram as dependências de armazenamento. Nada implementado. |
| D-05, D-06, D-07 | PCAP-V6, CQL-01 e POL-04 aprovados para etapa posterior; CQL-02 e POL-03 adiados. | Fora de M1 e M2. |
| D-08 | Commits só locais. Bundles **cumulativos desde `4fd1ccd`**, entregues como arquivos nesta conversa, com SHAs, SHA-256, commits, pré-requisitos, verificação e reconstrução **efetivamente** validada em diretório isolado. Bundle dependente da baseline não pode ser chamado de autocontido. Sem checkpoint recuperável, não iniciar a migração. | Seção 11. |
| D-09 | O destino preferencial de segurança é o relato privado do GitHub; URL a confirmar. POL-01 não entra agora. | Fora de M1 e M2. **M4:** `Contact` = página Security do repositório (`/security`). Em 06/12/2026 ela mostrava *Report a vulnerability*, que leva a `/security/advisories/new`; a validação com login continua com o mantenedor. |
| D-10 | CON-02, CON-03 e INT-04 entram em M2 ou nas etapas de armazenamento. NT-03 fica para M3. | M2. |
| D-11 | Node, Chromium, Firefox e WebKit conforme disponibilidade. Safari real, aparelhos e leitor de tela ficam para validação humana. O CI da rc.5 não comprova a RC.6. | Seção 9.3. |
| D-12 | Só ajustes de mensagens e estados para comunicar persistência, falha de gravação, conflitos, incompatibilidade, limitações de armazenamento e recuperação, nas áreas existentes. | Sem telas ou componentes novos. |
| NT-02 | Nenhum XP no final RDR-NT. Pertence ao M3. | Não implementado agora. |
| D-15 | Plano aprovado como referência; só M1 e M2 autorizados. | — |

---

## 5. Escopo proposto

### 5.1 Dentro do escopo da RC.6, sujeito à aprovação

| Grupo | Itens | Classe |
|---|---|---|
| Preservação | AD-A (catálogo histórico `r1`, fixtures de estados históricos, testes de caracterização) | indispensável antes da 2ª beta; **pré-requisito de todos os demais** |
| Armazenamento e versionamento | INT-03, AD-B1, AD-E1, INT-02 (lacuna de revisão e retenção NT), CON-01 (validações residuais), CON-02, AD-F e INT-04 | indispensável antes da 2ª beta, exceto CON-02 e INT-04, que são P2 e ficam no mesmo marco por compartilharem o código (recomendação do backlog) |
| Central e RDR-NT | NT-01, NT-02 (DC-01), NT-03, AD-C (recuperação de rascunhos) | NT-01 e NT-02 indispensáveis; NT-03 P2 no mesmo marco |
| XP e confirmação | TEC-01, CON-03 | TEC-01 indispensável; CON-03 P2 no mesmo marco |
| Errata | PED-01, só itens aprovados (DC-02) | indispensável antes da 2ª beta **quanto ao mecanismo**. O conteúdo depende de D-03. |
| Segurança e divulgação | POL-01; PCAP-V6 (D-05); CQL-01 (D-06); CQL-02 (D-07, opcional); POL-03 e POL-04 (opcionais) | POL-01 indispensável; os demais dependem de decisão |
| Compatibilidade e operação | INT-01 residual (D-01), AD-D (procedimento entre origens), AD-G (matriz de capacidades), AD-H (checkpoints) | indispensáveis como **documentação e testes**. INT-01 depende de D-01. |

### 5.2 Fora do escopo

Ver seção 13. Em resumo: UX-01, QG-10, UX-02/03/05, PED-02 (diversificação), variantes ou reserva de incidentes do RDR-NT (alternativas B e C do Codex), TEC-02, TEC-03, POL-02, ADM-01, reanálise oficial do CodeQL e homologação em dispositivos físicos.

### 5.3 Verificação individual do adendo

| Seção | Exigência resumida | Relação com os achados | Classificação |
|---|---|---|---|
| A | Preservar dados brutos e congelar o catálogo antes de qualquer transformação; identificar registros não associáveis. | Antecede INT-03 e PED-01. Ponto de atenção: a **retenção da rc.5 já transforma** (descarta além de 50), recorrigindo com o banco atual. O congelamento precisa existir antes da `r2` e antes de mudar a retenção. | **Complementar** e bloqueante na ordem. Com EV-03, nenhum registro v1.2 gerado por este repositório fica sem associação. Backups editados à mão continuam validados por `corrigir`. |
| B | Confirmar o índice zero e preservá-lo ou versioná-lo; separar versão do app, schema, revisão do banco, da forma, dos critérios, do cenário e da rubrica. | Confirmado (EV-02). Proposta: **preservar** o contrato e acrescentar a revisão do banco. A ordem histórica é reconstruível (EV-03). Novo achado **AD-B1** (EV-06). | **Complementar**. Achado AD-B1 confirmado por inspeção. |
| C | Mecanismo documentado de recuperação de rascunhos; não prometer o que backups antigos não têm; rascunho restaurado não gera aprovação nem XP. | Fora do backup hoje (EV-09). NT-01 é a correção prévia necessária. | **Complementar**. O mecanismo exige decisão de formato (D-04). |
| D | Procedimento de 8 passos entre origens, sem sincronização automática; teste em laboratório. | Export e import já existem. Falta procedimento documentado e teste entre duas origens de loopback. | **Complementar**, só documentação e teste. |
| E | Consistência em abas, retomada, import, Merge, Replace, reset, rascunhos, entrega, emissão e recompensas; não decidir resultado por maior índice nem por desempate textual; informar conflito. | Sobrepõe CON-01/02/03 e NT-03. **Contradiz** desempates implementados na rc.5 (EV-07): novo achado **AD-E1**. | **Complementar**, com **contradição documentada** (seção 7.3). |
| F | Medir em bytes; não assumir quota universal; preservar a última cópia íntegra; limites verificáveis. | EV-08 e INT-04. | **Complementar**. |
| G | Matriz de capacidades; restringir só o que não tem garantia; distinguir os tipos de progresso para o usuário. | Sobrepõe TEC-01 e a limitação "sem Web Locks" da rc.5. Os modos degradados existentes (somente leitura, quota, memória) **não foram inventariados** (EVP-03). | **Complementar**. Parte sem evidência. |
| H | Checkpoints duráveis com SHA, bundle, SHA-256 e reconstrução validada. | Seção 11. | **Complementar**. Depende de D-08 sobre o canal autorizado. |
| I | Eficiência: testes direcionados, suítes nos marcos, suíte integral no gate final. | Seção 9. | Redundante com as diretrizes do projeto; adotado. |
| J | Três marcos distintos; limitações externas não são aprovação; defeito local reprovado não vira ressalva. | Seções 8 e 15. | Adotado. |
| K | Autonomia técnica dentro do escopo; condições de bloqueio. | Seção 14. A autorização de K referia-se ao plano original e **não** se estende automaticamente a este documento (instrução §10). | Adotado com essa ressalva. |
| L | Verificação final de coerência em 14 pontos. | Seção 8.1 (CG-01 a CG-14). | Adotado. |

---

## 6. Matriz consolidada dos achados

**Legenda de classe:** FP = falha confirmada e presente · FC = falha anteriormente corrigida · RP = risco potencial · LA = limitação arquitetural · MO = melhoria opcional · PA = pendência administrativa · SE = sem evidência suficiente.

**Severidade e prioridade** são as do auditor de origem. Divergências desta proposta aparecem como "Divergência".

### 6.1 Visão geral

| ID | Origem · baseline | Classe na rc.5 | Sev. / prio. (auditor) | Confiança | Prioridade nesta proposta |
|---|---|---|---|---|---|
| INT-01 | Codex rc.4 · `81e8830` | FC + **residual** confirmado (reset forçado da beta 0.5) · LA | alta · P1 | alta | antes da 2ª beta, **decisão D-01** |
| INT-02 | Codex rc.4 · `81e8830` | FC (questões); **lacunas**: revisão do banco e Central (`mapOf` 5000) | alta · P1 | alta | antes da 2ª beta |
| INT-03 | Codex rc.4 · `81e8830` | FP (EV-04) | média · P1 antes de editar o banco | alta em simulação | antes da 2ª beta; bloqueia PED-01 |
| INT-04 | Codex rc.4 · `81e8830` | FP por limite (sintético) | baixa–média · P2 | alta / média | antes da versão estável; recomendada com AD-F |
| CON-01 | Codex rc.4 · `81e8830` | FC no caso serializado; validações residuais abertas | alta · P1 | alta | antes da 2ª beta (validação) |
| CON-02 | Codex rc.4 · `81e8830` | FP por inspeção na rc.5 | média · P2 | alta | mesmo marco de CON-01 (recomendação do backlog) |
| CON-03 | Codex rc.4 · `81e8830` | FP por inspeção na rc.5 | baixa · P2 | alta | mesmo marco |
| NT-01 | Codex rc.4 · `81e8830` | FP (EV-04) | média · P1 | alta | antes da 2ª beta |
| NT-02 | Codex rc.4 · `81e8830` | FP (EV-04, EV-10) | baixa · P2 | alta | antes da 2ª beta **por DC-01**. Divergência: prioridade elevada por decisão do mantenedor, severidade mantida. |
| NT-03 | Codex rc.4 · `81e8830` | FP (EV-04) | baixa–média · P2 | alta | mesmo marco de NT-01 |
| TEC-01 | Codex rc.4 · `81e8830` | FP por inspeção do auditor na rc.5 | média · P1 | alta | antes da 2ª beta |
| TEC-02 | Codex rc.4 · `81e8830` | FP no limite temporal | baixa · P3 | alta | adiado (manutenção) |
| TEC-03 | Codex rc.4 · `81e8830` | RP de cadeia | média · P3 | média | adiado; observação EV-01 |
| PED-01 | Codex rc.4 · `81e8830` | FP (EV-04) | média · P1 | alta | antes da 2ª beta: mecanismo + itens aprovados |
| PED-02 | Codex rc.4 · `81e8830` | MO / decisão de produto | P2 | — | **adiado** (ampliação do banco vedada) |
| AD-B1 | esta sessão · `4fd1ccd` | RP (confirmado por inspeção; teste pendente) | proposta: **alta** se ignorado (perda silenciosa da revisão ao gravar com a rc.5) | alta por inspeção | pré-requisito de INT-03 |
| AD-E1 | esta sessão · `4fd1ccd` | RP / lacuna de conformidade com o adendo E | proposta: média; probabilidade baixa (empate no mesmo ms ou cópias de origens diferentes) | alta por inspeção | com CON-01 |
| POL-01 | Revisão CodeQL indep. · `500d250` | FP de processo | média | alta | **antes da 2ª beta** (revisor) |
| POL-02 | idem · `d26cf7a` | PA | baixa | alta | administrativo (fora do código) |
| POL-03 | idem · `500d250` | RP / MO | baixa | alta / média | opcional |
| POL-04 | idem · `500d250` (e TEC-02 rc.4) | FP de documentação | baixa | alta | opcional; correção trivial |
| CQL-01 | idem · `d26cf7a`, `aaac2e0`, `500d250` | defeito isolado; RP latente | baixa (latente) | alta | preventiva recomendada, **D-06**. Divergência registrada: a triagem (autorrevisão) dizia "falso positivo quanto à explorabilidade". Prevalece a revisão independente. |
| CQL-02 | idem | falso positivo fundamentado; MO | — | alta | opcional, D-07 |
| PCAP-V6 | investigação rc.5 (autorrevisão, **sem ID original**) · `500d250` | FP funcional e educacional por execução do analisador; TShark real não executado | média (proposta do investigador) | alta na emissão; efeito no TShark não observado | recomendada antes da 2ª beta, **D-05** |
| UX-01, QG-10, UX-02/03/05 | Codex rc.4 | MO / P2–P3 | — | — | adiados |
| ADM-01 | Codex rc.4 | PA | — | — | fora do código |

### 6.2 Fichas detalhadas

Para cada item: problema · evidência · correção proposta · dependências · riscos de regressão · aceitação · testes · decisões.

#### AD-A · Preservação e catálogo histórico (pré-requisito)
- **Problema:** não existe artefato imutável que identifique o banco contra o qual as tentativas v1.2 foram corrigidas. Qualquer edição de `data-desafios.js` mudaria a interpretação das tentativas (INT-03).
- **Evidência:** EV-02, EV-03, EV-11.
- **Correção proposta:**
  1. Copiar o banco v1.2 atual para uma estrutura de **revisão `r1` congelada**, com o hash do blob (`5f035b98…`) registrado num teste que falha se a `r1` mudar.
  2. Criar fixtures **sintéticas** dos estados históricos: schema 2 (0.5, rc.2–rc.4), schema 3 (rc.5), tentativas abertas, encerradas, aprovadas e excedentes, tentativa final NT, rascunhos da Central e backups antigos.
  3. Criar testes de **caracterização**, que registram o comportamento atual sem alterá-lo.
  4. Ler `CRITERIOS-RDR-v1.2.md` e `MIGRACAO-v1.2.md`.
- **Dependências:** nenhuma. É a primeira etapa.
- **Regressão:** nenhuma esperada (sem mudança de comportamento).
- **Aceitação:** teste de congelamento verde; fixtures carregam na baseline com os resultados registrados; nenhum arquivo de produto alterado nesta etapa, exceto a introdução inerte da `r1`, se for feita aqui.
- **Testes:** Node.
- **Decisões:** nenhuma.

#### INT-03 + AD-B1 · Revisão do banco e do cenário nas tentativas
- **Problema:** as tentativas guardam `v` (critérios), `ids`, `resp`, `at`, `ini` e `fim`, sem revisão do banco. A Central guarda `rubric` e `final`, sem revisão de cenário nem de critérios. Mudar texto, ordem ou gabarito reinterpreta respostas antigas em silêncio. **AD-B1:** a rc.5 descarta campos desconhecidos (EV-06). Um campo de revisão gravado no schema 3 sumiria na primeira gravação feita por uma aba da rc.5, e a tentativa `r2` passaria a ser lida como `r1`.
- **Evidência:** rc.4 01 §"Versionamento do conteúdo" (simulações); EV-02 a EV-07.
- **Correção proposta, a menor que atende:**
  1. Manter o contrato do índice 0 e `ordemOpcoes` sem mudança.
  2. Novo campo de revisão do banco na tentativa, com nome a definir na implementação.
  3. **Ausência do campo ≡ `r1`**, resolvida na leitura e sem reescrever dados, com base em EV-03.
  4. Novo campo de revisão de cenário na tentativa final NT; ausência ≡ revisão 1, com base em EV-05.
  5. `corrigir` passa a usar a revisão da tentativa.
  6. **Um único aumento de schema (3→4)**, para que rc.5 e anteriores fiquem somente leitura, como já ocorre com o schema 3.
  7. `VERSAO_CRITERIOS` permanece `1.2`, porque nota mínima, quantidade e regras não mudam.
  - **Alternativa descartada:** IDs estáveis por alternativa. Mudaria o formato de `resp` e todos os consumidores, sem necessidade demonstrada.
  - **Restrições herdadas a preservar ou tratar:** `resp ≤ 3`, ou seja, 4 alternativas; regex dos IDs.
- **Dependências:** AD-A.
- **Regressão:** perda de tentativas no saneamento; import de backups schema 2 e 3; retenção protegida; leitores antigos.
- **Aceitação:**
  - Tentativas sem campo de revisão continuam com a mesma nota e o mesmo estado da baseline.
  - Uma tentativa `r2` gravada, exportada, importada (Merge e Replace) e recarregada continua `r2`.
  - Aberta numa aba da rc.5, os dados do schema 4 ficam somente leitura e nada é regravado.
  - As simulações do Codex (trocar opções 0/1, trocar enunciado, remover ID, mudar corte) **não** alteram tentativas `r1` depois da existência da `r2`.
- **Testes:**
  - Node: unitários, migração e as simulações do Codex como regressão.
  - `tests/integracao/versoes_reais.py` incluindo a rc.5 como versão antiga.
  - Teste que **falha na baseline**.
- **Decisões:** D-02 (política dos resultados históricos).

#### INT-02 · Retenção com aprovação protegida (lacunas restantes)
- **Situação:** corrigida na rc.5 para NF, NP e AN, com reteste independente.
- **Lacuna 1:** a proteção recorrige com o banco **atual** (limitação declarada na rc.5). Com a `r2`, deve usar a revisão da tentativa.
- **Lacuna 2:** a Central (NT) usa o teto genérico `mapOf` de 5000 por ordem de chave e pode excluir uma aprovação posterior (rc.4 01). A rc.5 declara que a proteção nova é só das provas objetivas.
- **Correção:** retenção revisão-aware; preservar a tentativa final NT aprovada no limite de capacidade, sem depender de flag, ou documentar e testar o limite com orçamento explícito. Ligação com INT-04 e AD-F.
- **Dependências:** INT-03.
- **Aceitação:** depois da 51ª e da 80ª tentativa, com `r1` e `r2` misturadas, a primeira aprovação válida continua recalculável pela própria revisão; uma aprovação NT sobrevive ao saneamento no maior volume suportado; o reset e o Replace voluntários continuam removendo o que devem.
- **Testes:** Node (volume sintético); Chromium (51 entregas pela interface, recarga, Merge).

#### INT-04 + AD-F · Orçamento real de exportação e importação
- **Problema:** o limite de importação é medido em unidades UTF-16 (EV-08). Um backup legítimo de 1.382.545 bytes foi recusado (rc.4 01). A coexistência de dados durante a migração aumenta o espaço necessário.
- **Correção:**
  - Medir em bytes UTF-8 no contrato de exportação e importação.
  - Impedir que o programa grave um estado cuja exportação ele mesmo recusaria. Escolher entre retenção com orçamento explícito e exportação segmentada (decisão técnica com medição).
  - Em falha de capacidade, preservar a última cópia íntegra e não apagar backups necessários.
- **Aceitação:** limite documentado em bytes; ida e volta no maior estado gravável; falha de quota simulada durante a migração preserva a cópia anterior e oferece recuperação explícita.
- **Testes:** Node com strings multibyte e volume; Chromium com quota sintética.

#### CON-01 + AD-E1 · Conflitos de resposta e de backup
- **Situação:** corrigido no caso serializado (`at` por questão, `wid`).
- **Validações residuais do Codex:** fechamento no limiar; combinação de backups datados e legados; fallback sem Web Locks como garantia condicional.
- **AD-E1:** os desempates por maior índice e por JSON (EV-07) decidem o resultado educacional por critério arbitrário. Duas encerradas com respostas diferentes resolvem-se em silêncio pela primeira a encerrar.
- **Correção:**
  - Respostas diferentes com mesmo `at`, ou cópias encerradas divergentes do mesmo ID: preservar as duas cópias como evidência e **informar o conflito**, sem escolher por índice ou texto.
  - Encerrada continua vencendo aberta.
  - Tentativas diferentes nunca se misturam.
  - O Replace confirmado continua substituindo.
  - A forma de apresentar o conflito é decisão técnica a registrar. Manter a cópia anterior recuperável é o mínimo.
- **Dependências:** INT-03, pelo schema único.
- **Regressão:** convergência sem Web Locks (R7); idempotência do merge.
- **Aceitação:**
  - Backups anteriores e posteriores a uma mudança de resposta, a uma entrega e a uma mudança de geração, combinados em qualquer ordem e repetidamente, nunca regridem uma resposta mais recente nem substituem uma tentativa encerrada.
  - O cenário 16→15/20 com entrega por outra aba fecha em 15/20.
  - Empate verdadeiro gera conflito visível, sem resultado arbitrário.
- **Testes:**
  - Node: comutatividade, idempotência e importação repetida.
  - Chromium: com e sem Web Locks.
  - Teste de AD-E1 que **falha na baseline**.

#### CON-02 · Duas tentativas abertas
- **Correção:** dentro do lock, revalidar pré-requisitos e a ausência de tentativa aberta; se houver, oferecer Continuar. Dar tratamento explícito para dados que já têm duas abertas.
- **Aceitação:** dois inícios concorrentes resultam numa tentativa retomável, com a mesma ordem nas duas abas.

#### CON-03 · Emissão após invalidação
- **Correção:** no clique de PNG ou cópia, reler o estado canônico e a geração.
- **Aceitação:** reset ou Replace em A impedem PNG e cópia em B mesmo antes do redesenho. Um selo já baixado continua com a pessoa.

#### NT-01 + AD-C · Rascunho da Central e recuperação
- **Problema:** o final e a avaliação comum compartilham `avaliacao:<id>`. Iniciar o final substitui o rascunho comum sem confirmação (rc.4 01). Os rascunhos não entram no backup (EV-09).
- **Correção:**
  1. Acrescentar a finalidade (comum ou final) ao endereço do rascunho, preservando e migrando os rascunhos existentes.
  2. Mecanismo documentado de recuperação (D-04): **(a)** bloco opcional no arquivo de exportação existente; ou **(b)** artefato complementar identificado.
  3. Qualquer opção: o rascunho restaurado só **retoma**. Nunca gera aprovação, nota ou XP; respeita geração, pré-requisitos e concorrência.
  4. Informar ao estudante que backups históricos não contêm rascunhos.
- **Aceitação:**
  - Sessão comum com comandos coexiste com a final, ou a troca exige decisão informada.
  - Iniciar, retomar, abandonar, concluir e fechar, em outra aba e com rollback nos dois sentidos.
  - Exportar, restaurar e retomar um atendimento, quando suportado.
  - Um rascunho restaurado não altera XP nem elegibilidade.

#### NT-02 · Nenhum XP no desafio final (DC-01)
- **Problema:** `SESS.xpFor` também é aplicado à sessão final (EV-10). A rc.4 reproduziu +55 XP (500→555).
- **Correção:** não chamar o crédito de XP para sessões com finalidade final; nenhum outro caminho de XP para a tentativa final.
- **Aceitação:**
  - Saldo inalterado após final resolvido, não resolvido, nota baixa, repetição, recarga, retomada, duas abas, crédito regular pendente (o caso 85 em OSPF com 55 pendentes) e restauração de rascunho.
  - Os demais modos da Central concedem exatamente o XP da baseline.
  - XP histórico intacto.
- **Testes:** Node (motor) e Chromium (jornada), com teste que **falha na baseline**.

#### NT-03 · Fila final após reset
- **Correção:** revalidar pré-requisitos e geração ao escolher, iniciar e retomar o incidente final.
- **Aceitação:** depois de reset ou Replace em outra aba, não se inicia nem grava tentativa marcada como final sem os pré-requisitos.

#### TEC-01 · XP anunciado sem confirmação
- **Problema:** `award` e `renderXp` tratam status como sucesso sem conferir `persisted` (`js/app.js:278,322`).
- **Correção:** separar o feedback educativo da confirmação de recompensa. O rótulo e o cabeçalho distinguem confirmado, pendente e não gravado (ligação com AD-G).
- **Aceitação:** sob lock retido, quota, armazenamento bloqueado, modo só em memória e troca de geração, o feedback aparece e o saldo confirmado não sobe. Depois de gravar, um único anúncio, coerente após recarga e sem duplicação.

#### INT-01 · Residual da beta 0.5
- **Situação:** o "Apagar meu progresso" da 0.5, numa aba aberta antes da atualização, grava com `force:true` por cima do schema mais novo. Mitigação existente: a cópia "antes-de-apagar" restaurável (cenário R6 da rc.5). Não é corrigível dentro da 0.5 já aberta.
- **Opções (D-01):**
  - **(a)** aceitar formalmente o contrato com a mitigação e comunicar;
  - **(b)** isolar os dados modernos numa chave canônica nova, com migração única (recomendação original do Codex, de maior custo);
  - **(c)** deixar de servir a 0.5 na origem da beta ao publicar, o que reduz a janela mas não elimina abas abertas.
- **Aceitação, qualquer opção:** reexecutar R3 e R6 com o schema 4, também com a rc.5 como versão antiga.

#### PED-01 · Errata das 14 questões
- **Problema:** 14 itens com "Requer correção" na revisão do Codex. Todos pertencem a formas que incluem o banco inteiro (EV-11), portanto **todas** as tentativas históricas do reconhecimento contêm o item.
- **Correção:**
  - A matriz da seção 6.3 é preenchida na etapa E5.
  - Só itens com D-03 aprovado entram na `r2`.
  - Tentativas `r1` continuam corrigidas pela `r1`.
  - Tentativas abertas `r1` retomam a forma original, com aviso.
- **Dependências:** AD-A e INT-03 **concluídos e validados**.
- **Aceitação:**
  - Os 61 itens aprovados ficam byte-idênticos entre `r1` e `r2`, salvo decisão em contrário.
  - Nenhuma nota histórica muda.
  - A errata é visível para o mantenedor e, na forma decidida em D-02, para o estudante.

#### POL-01 · Canal privado de divulgação
- **Correção:** o primeiro `Contact` de `security.txt` e o `SECURITY.md` apontam para o relato privado (destino exato em D-09), mantendo o aviso de não publicar detalhes. Gerado por `tools/empacotar.js`.
- **Aceitação:** os dois perfis reconstruídos mostram política coerente; novos hashes e manifestos. HTTPS e MIME efetivos ficam para a implantação (fora da RC.6).

#### PCAP-V6 · Campos IPv4 em filtros de endereços IPv6
- **Evidência:** 8 de 8 filtros IPv6 divergentes e 7 de 7 IPv4 corretos, pelo analisador real, em main, beta e rc.5. Autorrevisão. TShark não executado.
- **Correção proposta (do investigador):** um auxiliar de campo por família em 4 pontos de `js/pcap.js`.
- **Aceitação:** CA-1 a CA-10 da investigação. CA-7 (TShark real) fica **pendente externo**.
- **Dependência:** antes de CQL-01, cujo contrato precisa aceitar `ipv6.*` e `icmpv6.type == 128`.

#### CQL-01 · Contrato dos comandos TShark (preventiva)
- **Correção:** contrato estreito com os produtores atuais; endereços e portas a partir de valores tipados; omitir a linha de terminal quando o valor não couber, mantendo o filtro Wireshark; explicitar os shells suportados.
- **Aceitação:** a do revisor, incluindo a regressão de hífen, IPv4/IPv6 e operadores, e a cópia intacta do filtro simples (adendo L.10).
- **Reanálise CodeQL:** posterior, autorizada à parte (seção 9.4).

#### CQL-02, POL-03, POL-04
Opcionais. As aceitações estão na revisão independente. Só entram com D-07 ou decisão equivalente.

### 6.3 Previsão da matriz da errata (PED-01)

Os textos anteriores vêm do banco congelado em `4fd1ccd` (idêntico a `13436c4`). Linhas citadas em `81e8830`, com o mesmo blob.

**Colunas obrigatórias na versão final:** identificador · texto anterior (enunciado, código, alternativas, `why`) · texto proposto · alternativas afetadas · gabarito anterior e proposto · justificativa · referência técnica · impacto sobre avaliações anteriores · situação da revisão.

**Situação de todos os itens: proposta não redigida · aguardando D-03.**

**Tipo de alteração provável.** É a leitura do parecer do auditor, não uma decisão. Qualquer alteração fora de `why` (enunciado, código ou alternativas) exige a `r2`.

| ID | Enunciado anterior (resumo fiel) | Gabarito anterior (`opts[0]`) | Parecer do Codex | Tipo de alteração provável | Referência citada pelo auditor | Impacto histórico |
|---|---|---|---|---|---|---|
| dnf15 | Native VLAN 1 × 99 nas saídas de trunk; o que ocorre com o untagged? | "O sem tag da VLAN 1 de um lado cai na VLAN 99 do outro…" | ambígua no efeito operacional (STP/PVID) | enunciado ou distrator | Cisco STP PVID (24063) | todas as tentativas NF |
| dnf18 | Estática com next hop cuja /30 sumiu | "Sai da tabela de roteamento…" | ambígua: falta "nenhuma outra rota resolve" | enunciado (premissa); distratores fracos | Cisco next hop estático (200199) | todas NF |
| dnp03 | SLAAC: origem do prefixo e do IID | "…o host gera o identificador (EUI-64 ou aleatório)" | explicação incompleta; IID opaco estável | **`opts[0]`** e `why` | RFC 4862 §5.5.3; RFC 7217 | todas NP |
| dnp18 | HSRP sem preempt; R1 "reinicia e volta" | "R2 continua active…" | ambígua: fixar que R2 assumiu antes | enunciado | RFC 2281 §§5.3–5.7 | todas NP |
| dnp24 | ACL padrão: bloquear 10.5/16 → 10.9.0.20 "sem afetar outros destinos" | "Perto do destino, na saída para a rede do servidor" | **gabarito inadequado ao requisito literal** | enunciado ou gabarito (ACL estendida ou escopo) | demonstração por dois fluxos (Codex) | todas NP; **decisão pedagógica** |
| dan03 | NSSA: LSA gerada e ação do ABR | "…o ABR converte em tipo 5…" | explicação incompleta (tradutor, P-bit) | **`opts[0]`** e `why` | RFC 3101 §§2.4, 3.1–3.2 | todas AN |
| dan07 | Por que configurar `remote-as` | "O BGP não descobre vizinhos…" | explicação incompleta; distratores inadequados | enunciado, distratores e `why` | RFC 4271 §§4.2, 6.2–6.3, 8 | todas AN; **decisão pedagógica** |
| dan08 | `show ip bgp summary` em Active | "…não consegue (alcance, porta 179, IP ou AS)" | explicação incompleta; AS errado falha no OPEN | **`opts[0]`** e `why` | RFC 4271 §§6.2, 8.2.2 | todas AN |
| dan11 | Weight 100 × weight 0 com LP 300 | "O de weight 100…" | ambígua: mesmo NLRI e elegibilidade | enunciado | RFC 4271 §9.1.2; Cisco 13753 | todas AN |
| dan15 | Estática AD 200 de reserva; vizinho OSPF cai | "A rota OSPF sai… e a estática… é instalada" | ambígua: última rota OSPF, next hop resolvível | enunciado e/ou alternativa ausente | Cisco 200199 | todas AN |
| dan17 | Duas rotas OSPF de mesmo custo | "As duas são instaladas e o tráfego é dividido (ECMP)" | ambígua: condições de ECMP | enunciado (premissas) e possivelmente `opts[0]` | RFC 2328 §16.8 | todas AN |
| dan18 | EIGRP: qual é o feasible successor | "Via 10.0.13.3: RD 2560 < FD do sucessor (3072)" | ambígua: FD histórica × distância atual | enunciado (fornecer FD) e `opts[0]` ("FD do sucessor") | RFC 7868 §§2.2, 3.3 | todas AN |
| dan22 | Bytes que o "GRE básico acrescenta" | "24 bytes: 20 do novo cabeçalho IP e 4 do GRE" | ambígua: só GRE (4) × total L3 (24); "50" de VXLAN | enunciado, distrator "50" e `why` | RFC 2784 §2; RFC 791 §3.1 | todas AN |
| dan29 | Multicast entra por G0/2; unicast aponta G0/1 | "Falha no RPF check e é descartado" | ambígua: (S,G) × (*,G) | enunciado (fixar (S,G) e RPF) | RFC 7761 §§3.1, 4.2 | todas AN |

**Observação.** Nenhum dos 14 itens se resolve com segurança mexendo só em `why`. Em `dnp03`, `dan03` e `dan08`, o ponto apontado está no próprio texto da alternativa correta. Por isso o plano trata **todos** como dependentes da `r2`.

**Proposta de classificação para D-03**, a confirmar pelo mantenedor:
- **Candidatos a correção inequívoca** (premissa ou qualificação técnica sem mudar a resposta esperada): dnf18, dnp03, dnp18, dan03, dan08, dan11, dan17, dan18, dan22, dan29.
- **Dependentes de decisão pedagógica** (mudam escopo, gabarito ou o que se mede): dnp24, dan07, dnf15, dan15.

As referências citadas pelo auditor foram lidas por ele em espelhos fixados, porque o acesso direto ao RFC Editor e à Cisco foi bloqueado. A conferência na fonte primária fica para a etapa E5.

---

## 7. Dependências e sequência recomendada

### 7.1 Sequência

| Etapa | Conteúdo | Pré-requisitos | Marco do adendo H | Marco do adendo J |
|---|---|---|---|---|
| E0 | Aprovação do plano e das decisões D-01 a D-15 · **concluída em 06/12/2026** | — | — | — |
| E1 | AD-A: congelamento da `r1` (hashes do catálogo e vetores da ordem histórica), testes de caracterização da baseline, contagens de base. **Sem mudança de comportamento.** Termina num commit e num **checkpoint pré-migração** entregue e reconstruído (D-08). | E0 | M1, parte a | — |
| E2a | Schema 4: campo de revisão obrigatório para registros novos e associação `r1` só para legados elegíveis (6.2 da aprovação); cópia "antes-de-migrar" na primeira gravação; leitores antigos em somente leitura; limites em bytes UTF-8; retenção com orçamento da Central (INT-02/NT e INT-04); importação que recusa resultado acima do contrato. | **E1 entregue e reconstruído** | M1, parte b · **checkpoint M1** | — |
| E2b | Correção e retomada por revisão (INT-03); proteção de retenção por revisão (INT-02); conflitos (AD-E1 e CON-01 residual), CON-02, CON-03, TEC-01, matriz de capacidades (AD-G), trabalho remanescente de INT-04/AD-F. | **M1 aprovado no ambiente local** e sem falha de integridade aberta | **M2** · checkpoint M2 | — |
| E4 | NT-01 e AD-C, NT-02, NT-03 | E2a (schema), E2b (TEC-01, conflitos), D-04 | parte de M3 | — |
| E5 | Errata: matriz completa e `r2` só com os itens aprovados | **E2b validado**, D-02, D-03 | **M3 · Errata e integridade da Central** | — |
| E6 | POL-01; PCAP-V6 (D-05) **antes** de CQL-01 (D-06); opcionais (D-07) | independe de E2–E5; pode correr em paralelo depois de E1 | **M4 · PCAP e segurança** | — |
| E7 | Regressões integradas; teste entre origens (AD-D); documentação ao estudante (C, D) | E2–E6 | — | — |
| E8 | Empacotamento beta e produção, hashes e manifestos; Quality Gate final | E7 | **M5 · Candidata integrada** | **Marco 1** |
| E9 | Revisão independente (Codex) a partir dos bundles | E8 | — | **Marco 2** |
| E10–E12 | Homologação humana, 2ª beta, homologação definitiva | E9 + autorização expressa | — | **Marco 3** (fora desta autorização) |

### 7.2 Ajustes em relação à sequência de referência e motivos

1. **Etapas 2 e 3 da referência fundidas num único aumento de schema** (E2a + E2b). Versionamento, merge e retenção mexem nas mesmas funções de `js/store.js`. Dois aumentos de schema multiplicariam a matriz de compatibilidade e as janelas de migração. Os checkpoints M1 e M2 continuam separados.
2. **TEC-01 e CON-03 antecipados para E2b.** A confirmação de persistência é pré-requisito do teste NT-02 ("nenhum XP"); sem ela o saldo exibido não é confiável.
3. **E6 independente.** Os arquivos (`js/pcap.js`, `js/view-pcap.js`, `tools/empacotar.js`, `SECURITY.md`) não se sobrepõem a E2–E5. Pode correr em paralelo, sem bloquear nem ser bloqueado.
4. **A errata (E5) só depois da validação de E2b**, conforme o adendo A e a instrução §11.

### 7.3 Contradições e tensões documentadas

| ID | Tensão | Solução recomendada |
|---|---|---|
| CT-01 | Adendo E (não decidir por maior índice nem por texto) × desempates implementados na rc.5 (EV-07) | Seguir o adendo: conflito preservado e informado (AD-E1). A rc.5 fica como baseline e o novo comportamento entra com teste que falha nela. |
| CT-02 | Adendo A (congelar antes de transformar) × a retenção da rc.5 já recorrige com o banco atual | A `r1` precede a `r2`. Enquanto existir só a `r1`, a retenção atual é equivalente (EV-03). A retenção passa a usar a revisão antes de existir a `r2`. |
| CT-03 | Codex (nova chave canônica para INT-01) × rc.5 (mesma chave e schema 3) | Não reabrir sem decisão: D-01. A solução da rc.5 está validada para os leitores que reconferem o schema. |
| CT-04 | Triagem (CQL-01 "falso positivo") × revisão independente ("defeito isolado, risco latente") | Prevalece a revisão independente, com a divergência registrada. |
| CT-05 | Adendo K (autonomia para o "plano mestre") × instrução §10 (o adendo não presume permissões) | Autonomia técnica só depois da aprovação **deste** documento e dentro dele. |
| CT-06 | NT-02: o Codex registrou divergência entre documentação ("sem XP") e código (credita) | Resolvida por DC-01: nenhum XP. |

### 7.5 Contradições verificadas antes do código (M1 e M2)

| ID | Ponto | Resolução adotada (decisão técnica reversível, dentro do escopo) |
|---|---|---|
| CV-01 | 6.2: não atribuir `r1` a registros novos sem revisão obrigatória × testes e funções puras que montam tentativas sem o campo | A obrigatoriedade fica na **fronteira de persistência**. Dados de schema 4 sem revisão viram "revisão indeterminada" (preservados, não corrigidos, alteração registrada com cópia). A associação `r1` acontece **só** para dados de origem legada (schema ≤ 3, espelho `v1`, backup ≤ 3) **e** consistentes com o banco `r1` (critérios v1.2, IDs do reconhecimento, tamanho da forma). A função de correção pura trata ausência como `r1` porque, dentro da aplicação, toda tentativa passa antes pelo saneamento. |
| CV-02 | 6.4: todo estado aceito deve caber no contrato de exportação × proibido exportação segmentada | Retenção com orçamento na Central (mais recentes + evidências protegidas + agregados preservados) e recusa da importação cujo resultado passaria do limite. Sem mudar o limite de 1 MiB, agora medido em bytes UTF-8. |
| CV-03 | 7.2: limites da Central e evidência final NT × não antecipar correções da Central (M3) | Retenção e versionamento são armazenamento (M1/M2). NT-01, NT-02 e NT-03 **não** são tocados. A única linha em `view-noc.js` é o registro da revisão do cenário na tentativa final (INT-03). |
| CV-04 | 7.3: conflito real com tratamento determinístico, sem desempate por índice nem por texto | O conflito é **marcado e preservado**: a tentativa encerrada em conflito só conta como aprovada se **todas** as cópias aprovam pela própria revisão; numa aberta, a questão em conflito volta a "sem resposta" com o registro das respostas divergentes. Qualquer ordenação usada só para tornar o armazenamento estável **não decide** resultado. |
| CV-05 | D-01: não declarar compatibilidade integral × reset forçado da 0.5 | Exceção registrada e testada (R6), com recuperação pela cópia "antes-de-apagar". |
| CV-06 | 8: não alterar versões fixadas × ambiente local com Playwright 1.63.0 e Chrome for Testing 158 (CI: 1.65.3) | Nada é atualizado. A diferença é registrada; o resultado local não equivale ao CI. |

Nenhuma contradição exige decisão de produto antes do código. Se surgir alguma, a etapa afetada para.
| CT-07 | Adendo J (Marco 2, "código reconstruível pelo Codex") × ausência de push | Bundles e patches com SHA-256 entregues por arquivo (seção 11). O canal até o Codex depende de D-08. |

### 7.4 Itens que ampliariam o escopo e foram excluídos

- Seleção estratificada de formas e ampliação do banco (PED-02, "Diversificação").
- Variantes ou reserva de incidentes no NT (alternativas B e C do Codex).
- Requisito mínimo por competência.
- Propostas visuais (UX-01, QG-10).
- IndexedDB ou nova arquitetura de persistência (vetada pelo adendo G sem necessidade demonstrada).
- Sincronização entre origens (vetada pelo adendo D).

---

## 8. Critérios de aceitação

### 8.1 Critérios globais (invariantes, alinhados ao adendo L)

| ID | Critério observável | Método |
|---|---|---|
| CG-01 | Nenhuma tentativa, aprovação ou marca final das fixtures históricas some ou muda de nota por **migração, recarga, Merge ou rollback da aplicação**. Replace e Reset seguem a seção 8.3: removem o que a pessoa escolheu remover. | execução (Node + Chromium) |
| CG-02 | Cada tentativa é corrigida pela revisão que lhe deu origem; ausência ≡ `r1`. | execução |
| CG-03 | Nenhuma resposta histórica é reinterpretada: a mesma tentativa `r1` tem a mesma nota antes e depois da `r2`. | execução |
| CG-04 | Os 14 itens mudam só conforme D-03; os 61 restantes são byte-idênticos entre `r1` e `r2`. | execução (diff estrutural) |
| CG-05 | Backup antigo nunca substitui em silêncio uma resposta mais recente ou uma tentativa encerrada (Merge); o Replace confirmado substitui. | execução |
| CG-06 | Rascunhos sobrevivem a iniciar o final e são recuperáveis pelo mecanismo de D-04. | execução |
| CG-07 | O procedimento entre origens está documentado e foi executado em duas origens de loopback. | execução + inspeção |
| CG-08 | A ida e volta de exportação funciona no maior estado gravável, medido em bytes. | execução |
| CG-09 | O XP confirmado é igual ao persistido após recarga; o final NT não altera o XP. | execução |
| CG-10 | Os filtros legítimos (IPv4, IPv6, hífen, operadores) continuam gerados e copiáveis. | execução |
| CG-11 | Cada teste novo de correção **falha na baseline** `500d250` e passa na candidata. | execução |
| CG-12 | Os bundles reconstroem a candidata num diretório vazio com o mesmo hash de árvore. | execução |
| CG-13 | O relatório separa resultados locais de verificações externas. | inspeção |
| CG-14 | Nenhuma referência remota foi alterada (`git ls-remote` igual ao da seção 2.1). | execução |

### 8.3 Critérios por tipo de operação (revisão 2)

A preservação protege o que o estudante **não** pediu para remover. Reset e Replace confirmados são exclusões voluntárias legítimas e não podem ser impedidos pela proteção das conquistas.

| Operação | O que deve acontecer | O que **não** é exigido |
|---|---|---|
| **Migração** (primeira gravação do schema 4 sobre dados ≤ 3) | Antes de gravar, uma cópia bruta "antes-de-migrar" fica nas cópias de segurança. Se a cópia falhar, nada é gravado e a página entra em somente leitura com aviso. Contagens de tentativas, notas, aprovações, marca final e XP iguais antes e depois. Revisão `r1` só para legados elegíveis. | Converter de volta para o schema 3. |
| **Recarregamento** | O estado lido é o persistido; nenhuma nota ou aprovação muda; a retenção não remove evidência protegida. | — |
| **Combinação (Merge)** | União sem perda de respostas mais recentes nem de tentativas encerradas; conflito real marcado e preservado; idempotente e comutativa; recusa clara se o resultado passar do contrato de bytes. | Preservar dados de uma geração diferente que a pessoa já substituiu. |
| **Substituição voluntária (Replace)** | O estado passa a ser o do arquivo, numa geração nova; cópia "antes-de-importar" guardada; nada da geração anterior reaparece sozinho. | Manter tentativas ou aprovações do estado substituído. |
| **Reset autorizado** | Progresso zerado numa geração nova; cópia "antes-de-apagar" guardada; espelho `v1` antigo não reabsorvido. | Manter conquistas apagadas. |
| **Rollback da aplicação** (abrir uma versão anterior) | rc.2 a rc.5 abrem os dados do schema 4 em somente leitura e não gravam; o backup do schema 4 é recusado na importação. **Exceção conhecida:** o reset forçado da beta 0.5 (D-01), recuperável pela cópia "antes-de-apagar". | Funcionalidade completa na versão anterior. |
| **Recuperação de dados** | Uma cópia "antes-de-migrar", "antes-de-importar" ou "antes-de-apagar" pode ser baixada e restaurada pela interface existente e devolve o estado da cópia. | Recuperar o que nunca esteve numa cópia (dados perdidos na rc.4, rascunhos). |

### 8.2 Critérios por item

Estão nas fichas da seção 6.2. Um item só passa quando **todos** os seus critérios aplicáveis passaram por execução, no ambiente exigido.

---

## 9. Estratégia de testes

### 9.0 Tipos de teste (revisão 2)

| Tipo | Finalidade | Exigência sobre a baseline `4fd1ccd` |
|---|---|---|
| **Caracterização** | Fixar o comportamento atual que deve ser preservado: catálogo `r1`, ordem histórica, notas das fixtures, Merge, Replace e Reset. | **Passa** na baseline e continua passando. Nunca se força uma falha artificial. |
| **Regressão de defeito reproduzido** | Provar a correção de um defeito demonstrado (AD-E1, CON-02, CON-03, TEC-01, limite em bytes, retenção da Central). | **Falha** na baseline e passa depois. A falha na baseline é registrada em log. |
| **Nova capacidade** | Verificar o que não existia: schema 4, campo de revisão, cópia "antes-de-migrar", correção por revisão com revisão fictícia, retenção com orçamento. | Não se aplica à baseline (a capacidade não existe). |
| **Compatibilidade** | Versões reais na mesma origem (b05, rc2, rc3, rc4, rc5), backups dos schemas 2 e 3, origens isoladas. | Mede o comportamento real das versões antigas. Não se altera fixture histórica. |

### 9.1 Níveis (adendo I)

- **Durante o desenvolvimento:** testes direcionados, ou seja, o arquivo Node da área e o cenário Chromium do item.
- **Ao concluir cada correção:** regressão do componente, mais o teste que falha na baseline (CG-11).
- **Nos marcos M1 a M5:** `npm run test:node` completo e as suítes de interface pertinentes.
- **Gate final (E8):** suíte integral, versões reais na mesma origem (`tests/integracao/versoes_reais.py`, incluindo a rc.5), pacotes extraídos com `_headers`, CSP e privacidade.

### 9.2 Famílias de teste exigidas

- **Migração:**
  - schema 2 (0.5, rc.2–rc.4) → 4;
  - schema 3 (rc.5) → 4;
  - interrupção ou quota no meio;
  - leitores antigos em somente leitura;
  - `v1` legado só com adição.
- **Versionamento:** simulações do Codex (trocar opções, enunciado, remover ID, mudar corte) como regressão; tentativa aberta `r1` retomada depois da `r2`.
- **Concorrência:**
  - duas abas com e sem Web Locks;
  - entrega contra edição;
  - dois inícios;
  - reset e Replace contra ação enfileirada;
  - emissão na janela de redesenho;
  - fechamento antes do evento.
- **Backups:** anteriores e posteriores a resposta, entrega e geração; Merge e Replace; importações repetidas (idempotência); backups legados; conflito verdadeiro.
- **Central:** os 3 incidentes em treino, avaliação e final; rascunho comum + final; NT-02 em todos os caminhos da ficha; NT-03 após reset.
- **Capacidade:** quota sintética; armazenamento bloqueado; somente leitura; só em memória; strings multibyte.
- **Entre origens:** duas portas de loopback, os 8 passos do adendo D.
- **Segurança:** contrato de filtros (CQL-01), PCAP-V6 CA-1 a CA-10, perfis e `security.txt` (POL-01).

### 9.3 Ambientes

| Ambiente | Situação esperada | Como registrar |
|---|---|---|
| Node 22 | disponível (EV-01) | execução |
| Chromium + Playwright local | **disponível** (06/12/2026): Chrome for Testing 158.0.8127.88 via `RR_CHROME_PATH`, Playwright Python 1.63.0 (o CI fixa 1.65.3) | execução |
| Firefox e WebKit locais | **indisponíveis**: binários do Playwright não instalados; instalar não está autorizado | pendente externo |
| Firefox e WebKit | sem CI remoto. O download local do WebKit já deu HTTP 403 numa auditoria anterior | **pendente externo**; não equivale ao CI |
| Safari real, aparelhos, leitor de tela | indisponíveis | pendente de homologação humana |
| TShark real (PCAP-V6 CA-7), CodeQL oficial | bloqueados neste tipo de ambiente | pendente externo; exige autorização própria |

### 9.4 CodeQL oficial (validação posterior, não autorizada aqui)

- **Pré-requisitos:** autorização específica; CLI e query pack com versões registradas; mesma configuração para a main `d26cf7a` e para a candidata.
- **Comparação:** alerta por regra e localização, com o SHA de cada lado.
- **Evidência esperada:** SARIF dos dois lados e o diff.
- **Restrição:** não inferir encerramento a partir de análise parcial (revisão independente, "Reanálise CodeQL").

### 9.5 Integridade dos testes

- Nenhum teste existente é removido, pulado ou afrouxado.
- As contagens da baseline (Node 30/30; demais suítes medidas em E1) são comparadas no gate final.
- Toda intermitência é relatada com o número de execuções.

---

## 10. Migração e rollback

**Pré-validação**
- Fixtures sintéticos de todos os formatos (E1).
- Exportação manual recomendada ao estudante antes de atualizar.
- Cópia automática "antes-de-migrar" na própria origem, sujeita ao orçamento (AD-F).

**Implementação**
- Migração única para o schema 4 na primeira gravação.
- Nenhuma conversão destrutiva.
- Sem reabsorção automática de espelho legado depois de migrar.
- Os campos de revisão **não são reescritos** em dados antigos: a ausência é interpretada como `r1`.

**Pós-validação**
- Contagens de tentativas, aprovações, marcas finais e XP iguais antes e depois.
- Exportação e reimportação.
- Recarga.
- Abertura pela rc.5, que deve ficar somente leitura.

**Rollback da aplicação**
- Publicar uma versão anterior deixa os dados do schema 4 **intactos e em somente leitura** nas versões que reconferem o schema (rc.2–rc.5). Isso **precisa ser testado com a rc.5**.
- A beta 0.5 mantém o residual INT-01 (D-01).
- Não há downgrade de formato, e não deve haver.
- A recomendação da rc.5 continua válida: corrigir para frente.

**Rollback de dados**
- Pela exportação feita antes, importada numa versão ≥ RC.6.
- Backups do schema 4 não são importáveis pela rc.5 (recusa esperada, a testar).

**Entre origens** (GitHub Pages, Cloudflare Pages, domínio oficial)
- Só por exportação e importação explícitas, nos 8 passos do adendo D.
- O documento ao estudante não pode prometer migração automática.

**Irreversível**
- Dados já perdidos na rc.4 só voltam por backup que os contenha.
- Rascunhos nunca estiveram em backups históricos.

---

## 11. Estratégia de checkpoints

**Marcos:** M1 a M5, conforme o adendo H. Commits pequenos e **exclusivamente locais** em `claude/v0.6-rc6`.

**Conteúdo de cada checkpoint**
1. SHA do topo e lista de commits desde o checkpoint anterior.
2. Bundle **incremental**: `git bundle create rc6-Mn.bundle <SHA do checkpoint anterior>..claude/v0.6-rc6`. O primeiro parte de `4fd1ccd`.
3. `git bundle verify` e `sha256sum`.
4. Prova de reconstrução num diretório vazio: clone de `4fd1ccd`, `git fetch` dos bundles em sequência e comparação do hash de árvore com o original.
5. Matriz de rastreabilidade **única** atualizada (proposta: `docs/v0.6/remediation/rc6/MATRIZ-RC6.md`, versionada na própria branch).
6. Resultados dos testes do marco, pendências e próximo passo.
7. Instrução de retomada.

**Entrega**
- Bundle, SHA-256 e um checkpoint curto enviados como **arquivos nesta conversa** (canal a confirmar em D-08).
- Não depender do workspace, cuja retenção não é garantida.
- Nada de push.
- Pacotes completos só em M5.

**Retomada**
- Conferir que `4fd1ccd` e os SHAs dos bundles batem.
- Invalidar evidências se a baseline mudou.
- Continuar do último marco validado, sem refazer investigações concluídas (adendo I).

**Antes de operação de alto risco** (migração em E2a): checkpoint prévio obrigatório. Se o canal de entrega estiver indisponível, registrar a limitação e **não** iniciar a etapa (adendo H).

---

## 12. Riscos e limitações

| ID | Risco ou limitação | Efeito | Mitigação |
|---|---|---|---|
| RR-01 | O plano original e o plano da 2ª beta estão indisponíveis | Requisitos podem faltar | Aprovação explícita (D-15); o mantenedor pode acrescentar itens |
| RR-02 | Leitura parcial de algumas fontes (seção 3) | Detalhe omitido | Leituras pendentes listadas em E1 |
| RR-03 | AD-B1 e AD-E1 vêm só de inspeção | Comportamento real a confirmar | Testes que falham na baseline (CG-11) |
| RR-04 | Schema 4 alarga a matriz de compatibilidade | Regressão em leitores antigos | `versoes_reais.py` com a rc.5 |
| RR-05 | Sem CI remoto: Firefox e WebKit não executados | Divergência entre motores não detectada | Registrar como pendente; não equivale ao CI |
| RR-06 | Sem Web Locks não há exclusão mútua | Perda se a aba fechar antes do evento (residual rc.5) | Declarar na matriz de capacidades |
| RR-07 | A beta 0.5 aberta pode apagar dados novos | Perda recuperável pela cópia "antes-de-apagar", se usada | D-01 |
| RR-08 | Textos da errata exigem julgamento técnico e pedagógico | Correção que introduz novo erro | D-03 e revisão humana; fontes primárias em E5 |
| RR-09 | TShark e CodeQL indisponíveis | PCAP-V6 CA-7 e reanálise pendentes | Pendência externa, sem contar como aprovação |
| RR-10 | `scapy 2.8.0` local × `2.6.1` no CI | Fixtures podem diferir em bytes | Registrar a versão; comparar hashes dos fixtures em E1 |
| RR-11 | Autorrevisão: o mesmo agente planeja e implementa | Viés de confirmação | Revisão independente (E9), conforme a Quality Gate R3 |

---

## 13. Itens excluídos ou adiados

| Item | Motivo | Quando |
|---|---|---|
| PED-02 (diversificação e ampliação do banco) | Expansão vedada (DC-05) | Depois da versão estável, por decisão do mantenedor |
| RDR-NT: alternativas B e C (reserva e variantes) | Novos incidentes vedados; o Codex recomenda A para a versão estável | Pós-estável |
| UX-01, QG-10, UX-02, UX-03, UX-05 | Refinamento visual vedado | Decisão posterior; comparações preservadas |
| TEC-02 (limite temporal de `security.txt`) | P3; `Expires` em 31/10/2027 | Manutenção, antes de um build próximo do vencimento |
| TEC-03 (scapy no CI) | P3; sem caminho de produto | Manutenção |
| POL-02 (política na main), ADM-01 | Administrativos; exigem ação na main ou na infraestrutura | Mantenedor |
| Requisito mínimo por competência | Muda critério educacional | Decisão do mantenedor |
| Reanálise CodeQL oficial, TShark real | Exigem autorização ou ambiente externos | Validação posterior |
| Implantação (HTTPS, MIME, cabeçalhos efetivos) | Publicação não autorizada | Marco 3 |

---

## 14. Decisões e evidências pendentes

### 14.1 Decisões do mantenedor

| ID | Decisão | Bloqueia | Recomendação técnica |
|---|---|---|---|
| D-01 | Contrato da beta 0.5 (INT-01): aceitar com mitigação, isolar em chave nova ou retirar da origem | liberação da 2ª beta; não bloqueia E1 | (a) + (c): menor intervenção, com risco declarado; (b) só se o risco não for aceito |
| D-02 | Política dos resultados históricos com a errata: manter a correção `r1` (sem recorreção) e como rotular | E5 | Manter `r1`, sem recorreção automática; rótulo discreto "corrigida pela revisão 1 do banco" e nota de errata |
| D-03 · **decidido (06/12/2026) e integrado na E5** | Aprovação item a item da errata (texto proposto) | integração na `r2` | 14 aprovados: 6 conforme a matriz, 4 com ajustes, 3 na opção B (dnf15, dnp24, dan07) e dan15 reclassificado como inequívoco. Ver `ERRATA-R2-MATRIZ.md` |
| D-04 · **decidido (4.1) e implementado no M3** | Mecanismo de recuperação de rascunhos: bloco no arquivo atual ou artefato complementar | E4 | Bloco opcional `central` no arquivo existente (`4647eeb`) |
| D-05 | Incluir PCAP-V6 antes da 2ª beta | E6 | Incluir (o investigador recomenda; correção localizada) |
| D-06 | Adotar a prevenção CQL-01 na RC.6 e definir os shells suportados | E6 | Adotar, com shells POSIX testados e PowerShell/cmd declarados como não garantidos |
| D-07 | Adotar CQL-02, POL-03, POL-04 (opcionais) | E6 | POL-04 sim (trivial); CQL-02 e POL-03 a critério |
| D-08 | Canal autorizado dos checkpoints e forma de acesso do Codex ao código | início de E2a | Arquivos nesta conversa + bundles importáveis pelo Codex |
| D-09 | Destino exato do `Contact` (página Security ou URL do formulário) | POL-01 | Página Security do repositório, validada pelo mantenedor com login |
| D-10 | Confirmar CON-02, CON-03, NT-03, INT-04 no mesmo marco (P2) | E2b, E4 | Incluir: mesma área de código, custo marginal |
| D-11 | Lista de navegadores suportados para a matriz AD-G | AD-G | Chromium, Firefox e WebKit atuais (MASTER_PLAN §53); Safari real como homologação humana |
| D-12 | Comunicação ao estudante (limites entre origens, rascunhos, errata): onde exibir | E7 | Área existente "Meu progresso" e documentação; sem tela nova |
| D-15 | **Aprovação deste plano**, com acréscimos de requisitos do plano original, se houver | tudo | — |
| D-16 · **decidido (correção aprovada; `4a10773`)** | Sob quota, o `commit` e o `backup` da baseline apagam cópias antigas para conseguir gravar, contra o adendo F; um teste existente ("cota: libera cópias antigas… antes de desistir") exige esse comportamento | política de quota | Decidir entre (a) manter, aceitando o risco, ou (b) falhar a gravação e preservar as cópias, alterando o teste. Recomendação: (b), com mensagem clara de "armazenamento cheio" |
| D-17 · **decidido (contrato aprovado; testes reforçados)** | Confirmar as alterações de testes T-ALT-4 (`persist_test.py`) e T-ALT-5 (`ui2_test.py`), exigidas pelo TEC-01 | registro de testes | Confirmar (as asserções novas são mais estritas) |

### 14.2 Evidências pendentes (a obter em E1, sem decisão humana)

| ID | Evidência | Como obter |
|---|---|---|
| EVP-01 | ~~Disponibilidade de Chromium/Playwright~~ **resolvida**: Chromium sim; Firefox e WebKit não (seção 9.3) | execução |
| EVP-02 | ~~`mergeNoc` em conflitos NT~~ **resolvida por inspeção**: `js/store.js:139-144` mantém o primeiro `closedAt` e, no empate, a menor serialização JSON (mesmo problema de AD-E1) | inspeção; teste em M2 |
| EVP-03 | Inventário dos modos degradados existentes (somente leitura, quota, memória) | inspeção de `store.js` e `app.js` |
| EVP-04 | Caminho exato de exportação e tamanho em bytes do arquivo gerado | inspeção + teste |
| EVP-05 | **Lidos** `CRITERIOS-RDR-v1.2.md` e `MIGRACAO-v1.2.md` (06/12/2026): a v1.0 e a v1.1 não tinham prova de questões; `desafios` existe desde a rc.4; o desafio não dá XP. As matrizes 4.2 a 6 da investigação PCAP ficam para M4. | leitura |
| EVP-06 | Contagens de base das suítes de interface | execução em E1 |

---

## 15. Parecer da Quality Gate (sobre este documento)

**Parecer: PRONTO COM RESSALVAS**, para submissão à decisão do mantenedor.

**Regra aplicada:** linha 3. Há riscos potenciais abertos (RR-01 a RR-03) de severidade média e nenhuma falha confirmada Crítica ou Alta **no documento**. As decisões pendentes estão identificadas, como a tarefa pedia. Este parecer **não** se aplica à aplicação: na baseline continuam presentes as falhas P1 da seção 6 (INT-03, PED-01, NT-01, TEC-01) e o residual de INT-01, além de POL-01.

**Escopo e baseline**
- Artefato avaliado: `PLANO-MESTRE-RC6.md`.
- Referência: `4fd1ccd` / `500d250`.
- Risco: **R3**, porque o plano governa uma migração de dados de estudantes e mudanças de persistência e concorrência.
- Modo: auditoria do documento, sem correção de código.
- **Autorrevisão declarada**; recomenda-se revisor independente.

| # | Área | Critério (definido antes) | Resultado | Verificação / evidência |
|---|---|---|---|---|
| 1 | Requisitos | As 15 seções exigidas pela instrução §13 estão presentes | passou | inspeção do índice |
| 4 | Rastreabilidade | Todo achado na seção 6 cita documento de origem e baseline; todo requisito do adendo aparece em 5.3 | passou | inspeção (6.1, 5.3) |
| 4 | Rastreabilidade | Nenhum requisito sem fonte; itens desta sessão marcados como tais (AD-B1, AD-E1) | passou | inspeção; EV-06 e EV-07 citados |
| 12 | Integridade (cobertura) | Nenhuma alteração do banco antes da preservação; reset e Replace voluntários preservados | passou | 7.1 (E5 depende de E2b); CON-01, CG-05 |
| 13 | Concorrência (cobertura) | Todas as operações do adendo E têm teste previsto | passou | 9.2 |
| 17 | Compatibilidade | Leitores antigos, schema e origens tratados | passou | 6.2 (INT-03, INT-01), 10 |
| 19 | Documentação | Fontes ausentes e parciais identificadas | passou | seção 3 |
| 20 | Migração e rollback | Pré-validação, implementação, pós-validação, rollback e irreversível descritos | passou **como plano**; o ensaio é **não testado** por definição | seção 10 |
| 21 | Checkpoints | Marcos, conteúdo, entrega e retomada definidos sem push | passou; o canal depende de D-08 | seção 11 |
| 10 | Segurança (cobertura) | Alerta de ferramenta não tratado como vulnerabilidade; alertas não dados como resolvidos | passou | 6.1 (CQL-01/02), 9.4 |
| — | Decisões do mantenedor | DC-01 e DC-02 respeitados; sem remoção retroativa de XP; nenhum item da errata dado como aprovado | passou | 4, 6.2, 6.3 |
| — | Repositório intacto | `git status` limpo; HEAD `4fd1ccd`; refs remotas inalteradas | passou | execução em 06/12/2026, após a redação: branch `claude/v0.6-rc6`, HEAD `4fd1ccd`, 0 linhas em `git status --short`, 0 commits além de `4fd1ccd`. `git ls-remote`: as `refs/heads` são idênticas às de `refs-conclusao.txt` da auditoria rc.4. Há também `refs/pull/1/head` → `43c2fed` (01/12/2026, preexistente, fora da lista da auditoria, que registrou só `refs/heads`). |
| 3, 5–9, 14–16, 18 | Arquitetura, código, testes, dependências, desempenho, acessibilidade, empacotamento | — | não aplicável a este artefato: nenhum código alterado; a verificação pertence à implementação | — |

**Revisão crítica**
- **"Requisitos não identificados" (regra 2) não foi aplicada.** O plano original está ausente, mas a instrução §3 determina planejar o que está fundamentado e registrar as lacunas, o que foi feito. Se o mantenedor considerar o plano original indispensável, o parecer correto passa a ser **INCONCLUSIVO**.
- A severidade "alta" proposta para AD-B1 descreve o efeito se o achado for ignorado, não uma falha observada. Fica como risco até haver teste.
- A classificação preliminar da errata (6.3) é leitura do parecer do Codex, não decisão. Ela está marcada assim.
- Não observado: comportamento em Firefox, WebKit e Safari; volume real de uso; quota real dos navegadores dos estudantes.

**Riscos residuais:** RR-01 a RR-11.

**Próxima ação.** Decisão humana sobre D-15 e D-01, D-02, D-08. **Nenhuma implementação será iniciada sem aprovação expressa.**

| Ação | Destino | Baseline | Decisão | Quem / quando | Riscos aceitos |
|---|---|---|---|---|---|
| Aprovar o plano mestre da RC.6 (proposta) | branch local `claude/v0.6-rc6` | `4fd1ccd` | **pendente** | — | — |
