# RC.6 · Registro de checkpoints (M1 e M2)

Branch local `claude/v0.6-rc6`. Baseline `4fd1ccd54429d8925214c7dbbf70646ce54d3840` (código da rc.5 `500d25098424248f32d874876d1139c7376bfbc4`). Nenhum push, merge ou publicação. O SHA de cada checkpoint e o SHA-256 do bundle ficam no arquivo de entrega que acompanha o bundle, porque um commit não pode conter o próprio SHA.

## Ambiente local (06/12/2026)

| Item | Versão | Observação |
|---|---|---|
| Node | v22.23.5 | |
| Python | 3.13 | |
| Playwright (Python) | 1.63.0 | o CI fixa 1.65.3; nada foi atualizado |
| Chromium | Chrome for Testing 158.0.8127.88 (`RR_CHROME_PATH=/usr/bin/google-chrome`) | |
| Firefox, WebKit | indisponíveis | binários não instalados; instalar não está autorizado → **pendência externa** |
| axe-core | 4.14.1 (`npm ci --ignore-scripts`, lockfile idêntico ao da baseline) | dependência de desenvolvimento já declarada |
| Scapy | 2.8.0 local (o CI fixa 2.6.1) | só gera `saudavel.pcap(ng)` ausentes; bytes podem diferir dos do CI |

## Baseline medida (antes de qualquer mudança de código)

| Suíte | Resultado | Log |
|---|---|---|
| Node (`tests/run-node.js`) | 30/30 (evidência anterior, 05/12) | `evidencias/baseline-4fd1ccd-node.log` |
| Interface Chromium (`tests/run-ui.py`) | **22/23**: `desafio_test.py` falha, preexistente | `evidencias/baseline-4fd1ccd-ui-chromium.log` |
| Versões reais na mesma origem (rc5 nova; rc4, rc3, rc2, b05 antigas) | 51/51 | `evidencias/baseline-4fd1ccd-versoes-reais.log` |

**`desafio_test.py` na baseline.** Falha de forma determinística (3 de 3 rodadas, 47 verificações antes do erro). A causa está demonstrada em `evidencias/baseline-desafio-test-diagnostico.txt`: no Chrome 158, o bloqueio do evento `storage` que o teste instala não impede o listener do app. A aba recebe o reset e retira a prova apagada, que é o comportamento seguro, e o clique seguinte do teste expira. É uma falha da técnica do teste neste ambiente, não da aplicação. O teste **não foi alterado**. O caminho que ele pretendia cobrir (ação numa aba desatualizada) recebe cobertura própria em M2.

## M1a · Preservação histórica (sem mudança de comportamento)

- `tests/fixtures/catalogo-r1/`: catálogo r1 congelado (75 itens), vetores da ordem histórica (375) e manifesto de hashes. Gerado por `tools/congelar-catalogo-r1.js` sobre a baseline. O hash do arquivo, `5f035b98…`, é o de `13436c4`.
- `tests/fixtures/stores-antigas/rc5/`: cópia literal do Store da rc.5 (`500d250`), agora versão anterior.
- `tests/fixtures/rc6/`: estados sintéticos gravados pelo código real de b05, rc4 e rc5, com o resultado esperado calculado pela baseline. Inclui três tentativas que **não** podem ser associadas com segurança à r1 (critérios v1.1, questão de outro banco, forma curta).
- Testes de caracterização: `catalogo-r1.test.js` (6/6) e `caracterizacao-rc6.test.js` (15/15), ambos **passando na baseline**.
- Suíte Node com os novos testes: 32/32.

### Retomada a partir do bundle M1a

```
git clone https://github.com/miqueiaslandim/rota-das-redes rdr && cd rdr
git checkout --detach 4fd1ccd54429d8925214c7dbbf70646ce54d3840     # a baseline precisa existir: o bundle NÃO é autocontido
git bundle verify ../rc6-m1a.bundle
git fetch ../rc6-m1a.bundle claude/v0.6-rc6:claude/v0.6-rc6 && git switch claude/v0.6-rc6
npm ci --ignore-scripts && node tests/ensure-fixtures.js && node tests/run-node.js
```

## M1b · Esquema 4, migração e limites (encerramento do M1)

**O que mudou (código):**
- `js/store.js`:
  - `SCHEMA = 4`.
  - Cópia bruta "antes-de-migrar" na primeira gravação do esquema 4 (`copiaAntesDeMigrar`). Sem a cópia, nada é gravado: somente leitura, com aviso.
  - Política de revisão injetada pela aplicação (`rb` nas tentativas, `rc` na final da Central).
  - Retenção da Central com orçamento: 500 mais recentes, mais as evidências protegidas, com os agregados preservados.
  - Bytes UTF-8 na importação e nas cópias.
  - Recusa de combinação acima do contrato e aviso de estado acima do contrato.
- `js/rdr.js`:
  - Revisões `r1` e `INCIDENTES_R1`.
  - `opcoesStore`.
  - Revisão nas tentativas novas.
  - Recusa de revisão indeterminada ou desconhecida na correção, na retomada e na aprovação NT.
- `js/app.js`: o Store recebe `RDR.opcoesStore`.
- `js/view-noc.js`: uma linha, a revisão do cenário na tentativa final. O XP e o fluxo da Central não mudaram.

**Não mudou:** banco de 75 questões (hash `5f035b98…` conferido), gabaritos, critérios v1.2, corte de 80%, regras e valores de XP, incidentes, interface (só mensagens de persistência, migração e limite). A versão exibida da aplicação continua `0.6.0-rc.5` até o empacotamento (M5); o M1 é estado intermediário de desenvolvimento, não versão publicável.

**Resultados (Node v22.23.5; Chrome for Testing 158 · Playwright 1.63.0):**

| Verificação | Baseline `4fd1ccd` | Candidata M1 |
|---|---|---|
| Node (`tests/run-node.js`) | 30/30 (sem os testes novos) | 33/33 |
| `migracao-rc6.test.js` | 5 passaram, 19 falharam: os dois [R] falham (importação aceitou 1,2 MB; exportação de 1.236.539 bytes recusada) | 25/25 |
| `caracterizacao-rc6.test.js` · `catalogo-r1.test.js` | 15/15 · 6/6 | 15/15 · 8/8 |
| Interface Chromium (`run-ui.py`) | 22/23 (`desafio_test.py`, preexistente) | 22/23 (mesma falha, mesmo padrão: 47 verificações e timeout) |
| Versões reais na mesma origem | 51/51 (rc5 nova) | 62/62 (rc6 nova; rc5, rc4, rc3, rc2, b05 antigas) |
| Migração no navegador (`migracao_rc6.py`) | — | 16/16 |
| `save()` com estado de 571 KB (Node, 200 gravações, 3 rodadas) | 4,3 a 6,1 ms | 8,7 a 9,3 ms (serialização extra para conferir o contrato) |

**Achados durante o M1:** a duplicação da cópia com `v1` ilegível foi introduzida e corrigida (M1-REG-1). `progress_storage_test.py` mostrou intermitência preexistente (AMB-2). O conflito entre o adendo F e a poda de cópias sob quota ficou como decisão pendente (D-16).

### Quality Gate · encerramento do M1 (R3 · autorrevisão)

| # | Área | Critérios: resultado | Verificação |
|---|---|---|---|
| 3 | Arquitetura | Política de revisão injetada pela aplicação no Store; schema 4 com as mesmas chaves; nenhuma persistência nova: passou | Validado (inspeção) |
| 4 | Rastreabilidade | Requisitos M1 → implementação → testes → evidência em `MATRIZ-RC6.md`: passou | Validado (inspeção) |
| 5 | Revisão de código | Diff revisado; 2 problemas achados e corrigidos (M1-REG-1; guarda `hasOwnProperty` em `opcoesStore`): passou | Validado |
| 6 | Validação funcional | Migração pela interface, cópia, rc.5 em somente leitura, recuperação: passou (16/16) | Validado (Chromium) |
| 7 | Unitários e integração | Node 33/33: passou | Validado |
| 8 | Regressão | Caracterização 15/15; versões reais 62/62; UI 22/23 com a falha preexistente idêntica à baseline: passou; `progress_storage_test.py` intermitente nos dois lados: inconclusivo | Parcialmente validado |
| 9 | Adversariais | v1 ilegível, quota na cópia, quota no envelope, revisão inválida ou desconhecida, estado gigante, combinação acima do limite: passou | Validado |
| 10 | Segurança | Campos novos validados por formato; sem caminho novo de texto do usuário no DOM; sem comunicação externa (`privacy_test.py` e `csp_test.py` passaram): passou. Revisão de segurança completa: não executada | Parcialmente validado |
| 11 | Privacidade | Nenhum dado novo coletado; só dados sintéticos: passou | Validado (inspeção) |
| 12 | Integridade e persistência | Contagens, notas e aprovações iguais antes e depois; interrupção; recuperação: passou | Validado |
| 13 | Concorrência | Não alterada no M1; R2 e R7 das versões reais passaram no Chromium | Validado (Chromium) |
| 14 | Dependências | Nenhuma adicionada; `npm ci` com o lockfile da baseline: passou | Validado |
| 15 | Desempenho | Sem meta definida; números registrados acima | Testado (medição, sem critério) |
| 16 | Acessibilidade | Suítes axe e teclado existentes passaram; nenhum componente novo | Validado (automático; leitor de tela pendente) |
| 17 | Compatibilidade | Chromium: passou. **Firefox e WebKit: bloqueados** (indisponíveis; instalar não autorizado). Safari real e aparelhos: não executados | **Bloqueado** em parte |
| 19 | Documentação | Plano, matriz e checkpoint atualizados: passou | Validado (inspeção) |
| 20 | Migração e rollback | Ensaiados em Node e no Chromium, incluindo leitores antigos e a exceção b05: passou | Validado (Chromium) |
| 21 | Checkpoints | Bundle M1 entregue e reconstruído (ver a entrega) | ver arquivo de entrega |

**Parecer M1: INCONCLUSIVO** (regra 2): a compatibilidade em Firefox e WebKit está **bloqueada** e `progress_storage_test.py` é inconclusivo por intermitência preexistente. Não há falha confirmada aberta no M1.

**Critério de avanço interno ao M2** (aprovação 6.5: critérios indispensáveis aprovados no ambiente local aplicável, sem falha de integridade relevante aberta): **atendido** no Node e no Chromium. Isso é avanço interno de desenvolvimento, não prontidão para homologação.

**Riscos residuais:**
- Firefox e WebKit não executados.
- Falha preexistente de `desafio_test.py`.
- D-16 (poda de cópias sob quota).
- Reset forçado da b05 na mesma origem (D-01, mitigado pela separação de origens e pela cópia "antes-de-apagar").
- Custo extra de serialização por gravação.
- Autorrevisão.

## M2 · Integridade e versionamento das avaliações (encerramento)

**O que mudou (código):**
- `js/rdr.js`:
  - correção e retomada pela revisão de cada tentativa (`bancoRevisao`, `corrigirTentativa`);
  - aprovação em conflito só com todas as cópias (desafios e Central).
- `js/store.js`: combinação sem maior índice, sem desempate textual e sem escolha silenciosa:
  - `cq` em abertas, `cf` em cópias divergentes (até 3);
  - comutativa e idempotente;
  - validação dos campos novos.
- `js/app.js`:
  - CON-02: início dentro da trava;
  - CON-03: emissão e cópia revalidadas;
  - TEC-01: saldo gravado e pendente à parte;
  - AD-G: aviso sem Web Locks;
  - D-02: revisão na tentativa;
  - avisos de conflito.

**Não mudou:** banco, gabaritos, critérios v1.2, corte de 80%, valores e regras de XP, incidentes, `sim-session.js`, `gamify.js`, CSS, `index.html`, workflows, dependências. NT-01, NT-02 e NT-03 (M3) não foram tocados.

**Resultados finais em `59a28f1`** (Node v22.23.5; Chrome for Testing 158 · Playwright 1.63.0):

| Verificação | Baseline `4fd1ccd` | Candidata |
|---|---|---|
| Node (`tests/run-node.js`) | 30/30 | **34/34** |
| `versionamento-rc6.test.js` | 4 passaram, 15 falharam; os 4 [R] de conflito falham ("escolheu a resposta 2"; "sem conflito marcado") | **19/19** |
| `integridade_m2_test.py` (Chromium) | 19 verificações, 9 falhas: CON-03 (PNG e cópia), CON-02 (2 abertas), TEC-01 ("10 XP", "+10 XP", "22 XP"), AD-G | **20/20** |
| `migracao-rc6.test.js` · `caracterizacao-rc6` · `catalogo-r1` · `integridade-rc5` | — · 15/15 · 6/6 · 29/29 | 25/25 · 15/15 · 8/8 · 29/29 |
| Interface Chromium (`run-ui.py`, 24 arquivos) | 22/23 | **23/24**: só `desafio_test.py`, preexistente, mesmo padrão |
| Versões reais na mesma origem | 51/51 | **62/62** |
| Migração no navegador | — | **16/16** |

**Achados durante o M2:**
- M2-REG-1: evidência de conflito legado; introduzido e corrigido.
- Uma verificação rotulada [R] por engano foi corrigida (ela já valia na baseline).
- Uma verificação do meu próprio teste não testava nada (seletor errado); foi corrigida e passou a ter controle positivo.
- T-ALT-3, T-ALT-4 e T-ALT-5: alterações de testes existentes, registradas na matriz.

### Quality Gate · encerramento do M2 (R3 · autorrevisão)

| # | Área | Critérios: resultado | Verificação |
|---|---|---|---|
| 3 | Arquitetura | Sem persistência nova; registro de revisões em `rdr.js`; conflitos nos campos da própria tentativa; nenhuma plataforma de conflitos: passou | Validado (inspeção) |
| 4 | Rastreabilidade | Requisitos 7.1 a 7.6 → `MATRIZ-RC6.md`: passou | Validado (inspeção) |
| 5 | Revisão de código | Diff completo revisado; 1 defeito achado e corrigido (M2-REG-1): passou | Validado |
| 6 | Validação funcional | CON-02, CON-03, TEC-01, AD-G e D-02 pela interface: passou (20/20) | Validado (Chromium) |
| 7 | Unitários e integração | 34/34; versionamento 19/19: passou | Validado |
| 8 | Regressão | Caracterização 15/15; versões reais 62/62; UI 23/24 com a falha preexistente idêntica: passou. T-ALT-3/4/5 alteram testes existentes (registrados e explicados; T-ALT-4/5 pedem confirmação, D-17) | Parcialmente validado |
| 9 | Adversariais | `cf`/`cq` malformados descartados; 8 cópias limitadas a 4; revisões desconhecidas; aba desatualizada; quota; trava retida: passou | Validado |
| 10 | Segurança | Campos novos validados (tipo, faixa, ordem, tamanho); nenhum texto do usuário em mensagens; sem comunicação externa (`privacy_test.py` e `csp_test.py`): passou. Revisão de segurança completa: não executada | Parcialmente validado |
| 12 | Integridade | Nenhuma nota histórica muda; nenhuma aprovação fabricada; aprovação em conflito exige todas as cópias; Replace e Reset preservados: passou | Validado |
| 13 | Concorrência | Dois inícios, entrega no limiar, edição após entrega, reset em outra aba, Replace, importações repetidas, sem Web Locks (aviso): passou no Chromium. Sem Web Locks não há exclusão mútua (limitação declarada) | Validado (Chromium) |
| 14 | Dependências | Nenhuma: passou | Validado |
| 16 | Acessibilidade | Suítes axe e teclado passaram; o pendente "não salvo" é texto dentro do botão existente | Validado (automático; leitor de tela pendente) |
| 17 | Compatibilidade | Chromium: passou. **Firefox e WebKit: bloqueados**. Safari real e aparelhos: não executados | **Bloqueado** em parte |
| 19 | Documentação | `MIGRACAO-RECUPERACAO-RC6.md`, matriz, plano e checkpoint: passou | Validado (inspeção) |
| 20 | Migração e rollback | Revalidados no M2 (16/16; 62/62) | Validado (Chromium) |
| 21 | Checkpoints | Bundle M2 entregue e reconstruído (ver a entrega) | ver arquivo de entrega |

**Parecer M2: INCONCLUSIVO** (regra 2). A compatibilidade em Firefox e WebKit está bloqueada, e as alterações de testes T-ALT-4/5 aguardam a confirmação do mantenedor. Não há falha confirmada aberta no M2. Isto é avanço interno de desenvolvimento, **não** prontidão para homologação, segunda beta ou lançamento.

**Riscos residuais:**
- Firefox e WebKit não executados.
- Sem Web Locks, uma aba fechada antes da reconciliação perde o que só ela tinha.
- Conflitos com mais de 4 cópias guardam só 4.
- Uma tentativa em conflito mais antiga que as 50 mais recentes pode sair da retenção (não é aprovação).
- D-16.
- `desafio_test.py` preexistente.
- Custo extra de serialização por gravação.
- Autorrevisão.

### Retomada a partir do bundle M2

```
git clone https://github.com/miqueiaslandim/rota-das-redes rdr && cd rdr && git checkout --detach 4fd1ccd54429d8925214c7dbbf70646ce54d3840
git bundle verify ../rota-das-redes-rc6-m2.bundle && git fetch ../rota-das-redes-rc6-m2.bundle claude/v0.6-rc6:claude/v0.6-rc6 && git switch claude/v0.6-rc6
npm ci --ignore-scripts && node tests/ensure-fixtures.js && node tests/run-node.js
python3 -m http.server 8002 &   RR_URL=http://127.0.0.1:8002/index.html RR_CHROME_PATH=<chrome> python3 tests/run-ui.py
# versões reais: b05/rc2/rc3/rc4 pelos SHAs de .github/workflows/test.yml, rc5 = 4fd1ccd e rc6 = esta árvore, num mesmo servidor (porta 8950)
python3 tests/integracao/versoes_reais.py http://127.0.0.1:8950 rc6 rc5 rc4 rc3 rc2 b05
python3 tests/integracao/migracao_rc6.py http://127.0.0.1:8950 rc6 rc5
```
Próximo passo, se autorizado: M3 (NT-01 com AD-C, NT-02, NT-03, matriz completa da errata).
