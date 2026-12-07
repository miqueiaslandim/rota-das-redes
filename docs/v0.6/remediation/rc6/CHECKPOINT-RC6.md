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

## D-16 e D-17 · Encerramento controlado do M1 e do M2

Autorização de 06/12/2026: tratar somente D-16 e confirmar D-17. Referências: baseline `4fd1ccd54429d8925214c7dbbf70646ce54d3840`; checkpoint documental M2 `c2908f08d304c97a787c5523a4facd25b6a834bd`; último código testado do M2 `59a28f121f2128b1d36e20e9872a4e53fea7cbde`. Código testado nesta etapa: `4a107734930a31b493dfc528805e2b62e04181fc`. O commit seguinte só altera documentação.

### D-16 · Quota e preservação das cópias

**Causa raiz** (reproduzida no código do checkpoint M2, `d16-quota-no-checkpoint-m2.log`):
- `commit` repetia a gravação depois de `pruneBackups(1)`, apagando cópias para abrir espaço.
- `backup` fazia o mesmo ao criar a cópia.
- A rotação acontecia logo após criar a cópia, antes de a operação associada terminar.
- Uma cópia gravada mas não confirmada (descartada em silêncio) autorizava o Reset.

**Correção mínima em `js/store.js`** (sem chave nova, sem armazenamento paralelo, sem mudança de formato):
- `commit` sem poda: sob quota, falha e preserva o envelope e todas as cópias.
- `backup` relê a cópia e só a aceita se for idêntica. Uma cópia idêntica já existente é reaproveitada, e as cópias desta operação ficam protegidas.
- `rotacionar()` (3 cópias, sem apagar as protegidas) roda só depois de `save` ou `replaceProgress` gravar com sucesso.
- Exceção: o `v1` ilegível, que nunca é reescrito, roda logo após a criação confirmada da cópia. Isso mantém o teste existente "rotação: no máximo 3 cópias" sem alteração.
- Mensagens: as existentes ("armazenamento cheio", `sanitize-no-backup`, `migracao-sem-copia`).

**Testes:**
- `quota-d16.test.js`, com 11 testes: 6 [R], 2 [N] e 3 [K]. Verificam o conteúdo gravado, não só mensagens: chaves e texto de cada cópia, o envelope, o XP gravado e as contagens. No código do M2: 4 passam e 7 falham (os 6 [R] e o [N] "recarregar sem gravar não acumula cópias idênticas"; no M2 o limite era mantido apagando cópias distintas). Na candidata: 11/11.
- T-ALT-6 em `store.test.js`: a asserção que exigia a poda foi substituída por duas que exigem o contrário. No M2: 79/81. Na candidata: 81/81.

**Limites:**
- A proteção vale por aba. Outra aba que conclua uma gravação faz a própria rotação, mantendo as 3 mais novas.
- Versões antigas na mesma origem seguem a política delas.
- A cópia reaproveitada mantém o rótulo original.
- Não há atomicidade entre chaves do `localStorage`. A segurança vem da ordem das operações: copiar, confirmar, gravar e só então rodar.

### D-17 · Contrato do XP confirmado

T-ALT-4 e T-ALT-5 foram confirmados e reforçados.

**Antes**, as verificações exigiam a ausência do texto "não salvo" ou liam o XP do cabeçalho.

**Agora:**

| Teste | Verificação nova | Justificativa |
|---|---|---|
| `ui2_test.py` · `xp()` | Exige cabeçalho igual ao XP gravado e nenhum pendente, com asserção explícita. Acrescentada a verificação "XP confirmado do ticket persiste após recarregar". | O helper antigo aceitou "10 XP" sem gravação no código anterior ao TEC-01 (`bce82ba`); o novo falha (`d17-probe-helper-xp.log`). |
| `persist_test.py` · bloqueado | Saldo confirmado 0 e "não salvo" igual ao XP em memória. | Distingue "não salvo" de "confirmado". |
| `persist_test.py` · quota | Nada gravado, pendente igual ao XP em memória (pelo arquivo baixado) e, após recarregar, nada confirmado nem pendente. | Em `bce82ba`: 4 falhas ("10 XP" como confirmado sem gravação). Na candidata: 76/76. |

Nenhuma espera genérica foi introduzida: as esperas existentes aguardam a condição verificada, seguidas de asserção. A cobertura dos cinco estados de XP está em `MATRIZ-RC6.md` (D17-4).

### Validação da candidata `4a10773` (Chrome for Testing 158, Node 22.23.5)

| Validação | Resultado | Evidência |
|---|---|---|
| Suíte Node completa | 35/35 arquivos | `d16-d17-node-4a10773.log` |
| `quota-d16` | 11/11 | idem |
| `store` | 81/81 | idem |
| `migracao-rc6` | 25/25 | idem |
| `caracterizacao-rc6` | 15/15 | idem |
| `versionamento-rc6` | 19/19 | idem |
| `integridade-rc5` | 29/29 | idem |
| UI | 22/24. As 2 falhas são preexistentes e têm a mesma assinatura (ver abaixo); `persist_test`, `ui2_test`, `xp_feedback_test` e `integridade_m2_test` passaram | `d16-d17-ui-4a10773.log` |
| Versões reais | 62/62 | `d16-d17-versoes-reais-4a10773.log` |
| Migração no navegador | 16/16 | `d16-d17-migracao-navegador-4a10773.log` |
| `desafio_test.py` | **falha preexistente**: 47 PASS e depois timeout de clique, como na baseline | `d16-d17-desafio-direto-4a10773.log` |
| `progress_storage_test.py` | **intermitência preexistente, não reclassificada**: 3/6 falhas, todas com o predicado lançando erro em `null`, nenhuma de asserção. Baseline: 3/6; M2: 2/6. A amostra não distingue as taxas. | `d16-d17-progress-storage-6x-4a10773.log` |
| `save()` com 571 KB | 8,0–10,0 ms (M2: 8,7–9,3 ms); sem meta definida | medido com `bench-save.js` |

**Não executados (bloqueados):** Firefox e WebKit (instalação não autorizada); Safari real; aparelhos; leitor de tela; CI remoto.

### Quality Gate · D-16 e D-17 (R3 · autorrevisão)

**Gatilhos R3:** persistência e preservação de dados do estudante, operações destrutivas (Reset/Replace) e migração.

| # | Área | Critérios: resultado | Verificação |
|---|---|---|---|
| 3 | Arquitetura | Sem chave, formato ou mecanismo novo; política só na ordem das operações: passou | Validado (inspeção) |
| 4 | Rastreabilidade | D16-1 a D16-7, T-ALT-6 e D17-1 a D17-4 em `MATRIZ-RC6.md`: passou | Validado (inspeção) |
| 5 | Revisão de código | Diff desde `c2908f0`: só `js/store.js` (D-16), testes e documentação; 2 defeitos meus achados e corrigidos antes do commit (crescimento sem limite; `semSobrescrita` no caminho errado): passou | Validado |
| 6 | Validação funcional | Quota em gravação, carregamento, migração, Reset e Replace; recuperação posterior: passou | Validado (Node; navegador nos testes D-17) |
| 7 | Unitários e integração | 35/35 arquivos: passou | Validado |
| 8 | Regressão | Caracterização 15/15; versões reais 62/62; migração 16/16; UI 22/24 com as 2 falhas preexistentes; T-ALT-6 registrada: passou | Validado (Chromium) |
| 9 | Adversariais | Quota, cópia descartada em silêncio, falha da cópia obrigatória, recarga repetida, retentativa sem duplicar: passou | Validado |
| 10 | Segurança | Nenhuma entrada nova; nenhuma comunicação externa: passou | Validado (inspeção e suíte) |
| 12 | Integridade | Nenhuma cópia apagada por quota; envelope anterior preservado; nada confirmado sem gravação; nenhuma duplicação de XP, tentativas ou aprovações: passou | Validado |
| 13 | Concorrência | Rotação por aba (limite declarado); suítes de concorrência existentes passaram | Validado (Chromium) |
| 14 | Dependências | Nenhuma: passou | Validado |
| 15 | Desempenho | `save()` na faixa do M2: passou (sem meta) | Validado (local) |
| 16 | Acessibilidade | Sem mudança de interface; suítes axe e teclado passaram | Validado (automático) |
| 17 | Compatibilidade | Chromium: passou. **Firefox e WebKit: bloqueados** | **Bloqueado** em parte |
| 19 | Documentação | Matriz, migração e recuperação, plano, relatório e este checkpoint: passou | Validado (inspeção) |
| 20 | Migração e rollback | Revalidados (25/25; 16/16; 62/62) | Validado (Chromium) |
| 21 | Checkpoints | Bundle cumulativo desde `4fd1ccd` (ver a entrega) | ver arquivo de entrega |

**Parecer D-16/D-17: INCONCLUSIVO** (regra 2): a compatibilidade em Firefox e WebKit está bloqueada. Não há falha confirmada aberta introduzida por D-16 ou D-17. Isto é avanço interno de desenvolvimento, **não** homologação, prontidão para a segunda beta ou para o lançamento.

**Riscos residuais:**
- Firefox e WebKit não executados.
- Rotação por aba.
- Versões antigas na mesma origem.
- Sem atomicidade entre chaves.
- `desafio_test.py` e a intermitência de `progress_storage_test.py`, preexistentes.
- Autorrevisão: o mesmo executor implementou e revisou.

**Pendências para a revisão independente (Codex):**
1. Ler `js/store.js` (`backup`, `pruneBackups`, `rotacionar`, `commit`, `save`, `replaceProgress`) contra a política D-16.
2. Conferir se os 6 [R] de `quota-d16.test.js` falham em `59a28f1` e passam em `4a10773`.
3. Rodar `persist_test.py` e `ui2_test.py` em `bce82ba` e na candidata.
4. Avaliar os limites declarados (rotação por aba; rótulo da cópia reaproveitada).

### Retomada a partir do bundle D-16/D-17

Mesmos passos da retomada do M2, com `rota-das-redes-rc6-d16-d17.bundle` no lugar do bundle M2. Próximo marco (M3): decisão do mantenedor.

## CON-02 · Correção pontual após a revisão independente

Autorização de 06/12/2026: somente o CON-02, bloqueador único apontado pela revisão funcional independente (Codex). O relatório do Codex não estava anexado nesta sessão. O trabalho partiu da descrição do mantenedor: duas abas que iniciam o mesmo desafio ao mesmo tempo podem gravar duas tentativas abertas, mesmo com Web Locks.

Referências: checkpoint preservado `4d3d1fbd0cb91bfb3a1838faddc4127bff2db2b8` (baseline desta correção); código testado `87db4ca2c346d55985b28865a29172e858324ec7`.

### Causa raiz (confirmada por execução)

Medição com uma sonda instrumentada no Chrome for Testing 158 (`con02-sonda-instrumentada-4d3d1fb.log`), que registra a ordem real dos eventos em cada aba. A aba A obtém a trava, grava `rev=1` e libera a trava. A aba B obtém a trava **depois** disso e ainda lê `v2 = null`: a gravação de A ainda não chegou ao `localStorage` de B. B não vê a tentativa de A e grava a sua por cima. A recebe o evento, combina os dois estados e grava as duas abertas.

O Web Locks serializa a execução, mas não garante que a gravação de uma aba já esteja visível na outra. O teste do M2 só cobria o caso enfileirado, em que a espera dá tempo para a propagação. Frequência sem intercalação controlada, em `4d3d1fb`: 1/10, 1/30 e 5/60 rodadas com 2 abertas.

Correções descartadas: esperar tempo fixo (frágil); criar outro canal entre abas ou mudar a arquitetura de armazenamento (fora da autorização).

### Correção mínima

- **`store.js` · `mergeDesafio`:** abertas da mesma prova retomável (mesmos `v` e `rb` definidos) sem nenhuma resposta convergem para uma só.
  - Se existe uma aberta com resposta, as vazias saem.
  - Se todas estão vazias, fica a iniciada primeiro (`ini`; empate pelo `id`).
  - Nunca saem respostas, entregas, conflitos (`cf`) nem abertas não retomáveis.
- **`app.js` · `rdrPage`:** a aba cuja tentativa recém-iniciada foi unificada, na mesma geração, passa a seguir a tentativa que ficou, com o aviso que já existe ("Já havia uma tentativa em andamento…").
- Sem chave nova, sem mudança de formato, sem dependência, sem mudança de interface além do aviso existente.

### Testes de regressão (concorrência controlada)

- **`con02-corrida.test.js`** (novo; 11 testes: 5 [R], 1 [N], 5 [K]). Reproduz a intercalação de forma determinística: a vista de B fica congelada durante a sua seção crítica, e o teste segue os passos do app (absorção, decisão na trava, gravação, evento `storage`, regravação). Cobre os dois sentidos da disputa, o empate, as duas ordens de chegada dos eventos e a recarga.
  - Em `4d3d1fb`: 6 falham (2 abertas gravadas). Na candidata: 11/11.
- **`integridade_m2_test.py`, cenário "propagação atrasada"** (novo). Um script instalado antes do app faz a próxima seção crítica da aba B ler o `v2` anterior e retém os eventos `storage` até ela terminar. Isso reproduz a intercalação observada sem depender de tempo. Uma pré-condição confirma que B gravou a própria tentativa, ou seja, que a corrida foi de fato reproduzida.
  - Verifica, no estado gravado: uma aberta; mesma questão e mesmas alternativas nas duas abas; a resposta dada em B fica na tentativa única; após recarregar, as duas abas oferecem continuar a mesma tentativa.
  - Em `4d3d1fb`: 5/5 execuções reprovadas, sempre com 2 abertas. Na candidata: 10/10 aprovadas.
- **Complementar (não é prova):** sonda sem controle de intercalação, 100/100 rodadas com uma aberta na candidata.

### Validação (código `87db4ca`; Chrome for Testing 158; Node 22.23.5)

| Validação | Resultado | Evidência |
|---|---|---|
| Suíte Node completa | 36/36 arquivos | `con02-node-candidata-87db4ca.log` |
| `con02-corrida` | 11/11 (em `4d3d1fb`: 5/11) | `con02-node-na-baseline-4d3d1fb.log` |
| `versionamento-rc6`, `store`, `quota-d16`, `migracao-rc6`, `caracterizacao-rc6`, `integridade-rc5`, `desafio` | 19/19, 81/81, 11/11, 25/25, 15/15, 29/29, 26/26 | idem (suíte) |
| `integridade_m2_test.py` | 25/25 (em `4d3d1fb`: 2 falhas); cenário controlado 10/10 | `con02-ui-integridade-m2-*`, `con02-controlado-*` |
| `desafio_test.py` | **falha preexistente**: 47 PASS e depois timeout, igual à baseline | `con02-desafio-candidata-87db4ca.log` |

**Não executados:**
- Suíte completa de interface, versões reais e migração no navegador. Fora do escopo autorizado; as áreas não foram tocadas.
- Firefox e WebKit (bloqueados); Safari real; aparelhos físicos; CI remoto.

**Não verificado:** se o atraso de propagação existe com a mesma forma em outros motores.

### Quality Gate · CON-02 (R3 · autorrevisão)

**Gatilhos R3:** combinação de dados do estudante e concorrência entre abas.

| # | Área | Critérios: resultado | Verificação |
|---|---|---|---|
| 3 | Arquitetura | Sem canal, chave ou formato novo; regra só na combinação existente: passou | Validado (inspeção) |
| 4 | Rastreabilidade | CON02-1 a CON02-5 e RC6-BKL-01 em `MATRIZ-RC6.md`: passou | Validado (inspeção) |
| 5 | Revisão de código | Diff revisado. Defeito meu achado e corrigido antes do commit: a primeira versão da regra apagaria uma tentativa nova diante de uma aberta antiga não retomável. Passou. | Validado |
| 6 | Validação funcional | Uma aberta gravada; as duas abas na mesma prova; resposta preservada; recarga: passou | Validado (Chromium) |
| 7 | Unitários e integração | 36/36: passou | Validado |
| 8 | Regressão | Suíte Node; cenários do M2 em `integridade_m2_test.py`; `desafio_test.py` idêntico: passou | Validado |
| 9 | Adversariais | Empate; ordem dos eventos; abertas com resposta; encerradas; conflito; não retomáveis: passou | Validado |
| 12 | Integridade | Nenhuma resposta, entrega ou conflito removido; só abertas vazias da mesma prova: passou | Validado |
| 13 | Concorrência | Intercalação observada reproduzida de forma controlada e corrigida: passou no Chromium | Validado (Chromium) |
| 14 | Dependências | Nenhuma: passou | Validado |
| 17 | Compatibilidade | Chromium: passou. **Firefox e WebKit: bloqueados** | **Bloqueado** em parte |
| 19 | Documentação | Matriz, migração e recuperação, backlog e este checkpoint: passou | Validado (inspeção) |
| 21 | Checkpoints | Bundle cumulativo desde `4fd1ccd` (ver a entrega) | ver arquivo de entrega |

**Parecer CON-02: INCONCLUSIVO** (regra 2): a compatibilidade em Firefox e WebKit está bloqueada. No Chromium, o defeito foi reproduzido, corrigido e não reproduz mais na intercalação controlada. Não há falha confirmada aberta introduzida por esta correção. Isto **não** é homologação nem prontidão para publicação; essa decisão é do mantenedor.

**Riscos residuais:**
- Se as duas abas **responderem** antes de a sincronização chegar (por exemplo, sem Web Locks), as duas abertas ficam. Nenhuma resposta é descartada, mas o requisito "uma aberta" não vale nesse caso (CON02-5).
- Uma aberta vazia descartada não volta se a escolhida for encerrada depois, por dependência de ordem; nenhuma resposta envolvida.
- A mesma propagação atrasada afeta as outras gravações sob trava. Elas convergem pela combinação existente (rc.5/M2); não foi reinvestigado, porque está fora do escopo.
- Firefox e WebKit não executados.
- Autorrevisão.

**Backlog pós-lançamento:** RC6-BKL-01 (rotação com 4 cópias), registrado em `BACKLOG.md`, sem correção.

## Decisão sobre o CON-02 (06/12/2026)

O mantenedor aprovou o encerramento operacional da correção do CON-02, para continuidade do desenvolvimento, com referência no checkpoint `aaa4ea1251f97f9ab89e425e59cc4b03e8e62ed3`. Não é homologação nem autorização de publicação. A revisão independente da correção entra no M5, com a consolidação final. Os riscos residuais ficam preservados (`MATRIZ-RC6.md`, CON02-D).

## M3 · Central (E4) e matriz da errata (E5)

Autorização de 06/12/2026: executar o M3 conforme o plano mestre.
- Baseline: `aaa4ea1251f97f9ab89e425e59cc4b03e8e62ed3`.
- Código testado: `d03c339460161c42c0071ac7980ca0aa218bb060`.
- Rodada ampla de regressão: sobre `4647eeb8d1307a2fb15f859a587e9d6f2f012f54`. O commit seguinte (`d03c339`) só muda o texto de um aviso e acrescenta um teste, revalidados pelos testes diretamente afetados.

### E4 · Causas e correções

| Item | Causa (reproduzida em `aaa4ea1`) | Correção mínima |
|---|---|---|
| NT-01 | O rascunho do final usava o mesmo endereço do atendimento comum em avaliação (`avaliacao:<id>`); iniciar o final sobrescrevia o rascunho comum, e um final antigo aparecia como comum | Endereço próprio `final:<id>`; migração do endereço antigo na leitura; lobby do final com "Continuar" e "Recomeçar o desafio final" (`view-noc.js`) |
| NT-02 | `closeIncident` aplicava `SESS.xpFor` também ao final: 500 → 555, com o crédito "uma vez" da Central consumido | O final não chama o crédito de XP; o relatório diz que o final não dá XP. Os demais modos ficam inalterados (DC-01) |
| NT-03 | Escolher e iniciar o final não revalidavam pré-requisitos nem geração: depois de reset em outra aba, o final abria e gravava rascunho na nova geração | Revalidação na trava, sobre o progresso absorvido, ao escolher, iniciar, retomar e registrar; a geração conferida é a usada na gravação. Sem armazenamento, recusa com a causa real |
| AD-C | Rascunhos não entravam em nenhuma cópia (EV-09) | Bloco opcional `central` no arquivo existente (D-04), verificado e dentro de 1 MiB; restaurar só torna retomável; avisos nas áreas existentes (D-12) |

Sem chave canônica nova, sem mudança de esquema (continua 4), sem dependência e sem tela nova. Questões, gabaritos, critérios RDR, rubricas, incidentes e valores de XP dos demais modos ficaram inalterados.

### E5 · Errata

`ERRATA-R2-MATRIZ.md`: matriz completa dos 14 itens, com 10 candidatos inequívocos e 4 pedagógicos (com opções); referências conferidas na fonte primária, salvo indicação.
- **Nada integrado no M3:** D-03 estava pendente, e o banco `r1` continuava byte a byte igual (`5f035b98…`).
- Divergência registrada: o `dan15` tem uma proposta técnica que não muda o gabarito; a reclassificação fica com o mantenedor.
- **Atualização:** D-03 foi decidido e a errata foi integrada na revisão `r2`. Ver a seção "E5 · Integração da r2" abaixo.

### Testes (antes e depois)

| Teste | Baseline `aaa4ea1` | Candidata |
|---|---|---|
| `central_final_test.py` (novo) | 30 verificações, 23 falhas; todas as [K] passam | 34/34 em `d03c339` |
| `m3-central.test.js` (novo, contrato do arquivo) | 0/7 (função inexistente) | 7/7 |
| `central_rollback_m3.py` (novo; rc.5 real nos dois sentidos) | — | 10/10 |

### Regressão (Chrome for Testing 158 · Node 22.23.5)

| Validação | Resultado | Evidência |
|---|---|---|
| Suíte Node | 37/37 (em `4647eeb` e em `d03c339`) | `m3-node-*.log` |
| Suíte de interface completa | 24/25 em `4647eeb`; só `desafio_test.py` falha (**preexistente**, 47 PASS e timeout, idêntico); `progress_storage_test.py` passou nesta rodada (a intermitência continua registrada, sem reclassificação) | `m3-ui-4647eeb.log`, `m3-desafio-direto-4647eeb.log` |
| Versões reais | 62/62 | `m3-versoes-reais-4647eeb.log` |
| Migração no navegador | 16/16 | `m3-migracao-navegador-4647eeb.log` |

**Não executados:** Firefox e WebKit (bloqueados); Safari real; aparelhos físicos; leitor de tela; CI remoto; teste entre origens (E7).

### Quality Gate · M3 (R3 · autorrevisão)

**Gatilhos R3:** dados do estudante (rascunhos, tentativas finais, XP), importação de arquivo externo e concorrência entre abas.

| # | Área | Critérios: resultado | Verificação |
|---|---|---|---|
| 3 | Arquitetura | Sem chave canônica nova, sem esquema novo; bloco opcional no arquivo existente; regra na própria Central: passou | Validado (inspeção) |
| 4 | Rastreabilidade | NT-01, NT-01-RB, NT-02, NT-03, NT-03-pre, AD-C, AD-C-K, PED-01 e CON02-D em `MATRIZ-RC6.md`: passou | Validado (inspeção) |
| 5 | Revisão de código | Diff desde `aaa4ea1` revisado; 1 defeito meu achado e corrigido (aviso errado sem armazenamento, `d03c339`); defeitos nos meus próprios testes, corrigidos antes do commit: checks que passavam na baseline pela razão errada (XP do modo comum; rascunho comum "retomável"); rótulos [R], [N] e [K] trocados; esperas fixas trocadas por desfechos; um seletor que pulava um check em silêncio; uma aba aberta antes da preparação; e um cenário do NT-03 que não exercitava a revalidação na trava: passou | Validado |
| 6 | Validação funcional | NT-01, NT-02, NT-03 e AD-C pela interface: passou | Validado (Chromium) |
| 7 | Unitários e integração | 37/37; `m3-central` 7/7: passou | Validado |
| 8 | Regressão | Interface 24/25 (falha preexistente idêntica); versões reais 62/62; migração 16/16: passou | Validado (Chromium) |
| 9 | Adversariais | Bloco adulterado; versão desconhecida; arquivo grande; aba sem o evento do reset; duas abas no mesmo final; armazenamento indisponível: passou | Validado |
| 10 | Segurança | Bloco importado validado inteiro (verificação) e por registro (chave, `checkRecord`, modo, finalidade); retomada pelo mesmo motor que já reconstrói os rascunhos locais; sem comunicação externa (`privacy_test.py`, `csp_test.py` na suíte): passou. A verificação do bloco detecta corrupção, não adulteração intencional (limite declarado, como o `check` existente) | Parcialmente validado |
| 12 | Integridade | Rascunho comum preservado; nenhum XP no final; crédito regular intacto; restaurar não cria tentativa nem XP; Combinar mantém o local: passou | Validado |
| 13 | Concorrência | Revalidação na trava; aba sem o evento; duas abas encerrando o mesmo final (uma tentativa): passou no Chromium | Validado (Chromium) |
| 14 | Dependências | Nenhuma: passou | Validado |
| 16 | Acessibilidade | Botões e avisos nos componentes existentes; axe e teclado na suíte: passou | Validado (automático) |
| 17 | Compatibilidade | rc.5 real nos dois sentidos: passou. **Firefox e WebKit: bloqueados** | **Bloqueado** em parte |
| 19 | Documentação | Matriz, migração e recuperação, plano, errata e este checkpoint: passou | Validado (inspeção) |
| 20 | Migração e rollback | Rascunhos no endereço antigo migrados; rollback com a rc.5 real: passou | Validado (Chromium) |
| 21 | Checkpoints | Bundle cumulativo desde `4fd1ccd` (ver a entrega) | ver arquivo de entrega |

**Parecer M3: INCONCLUSIVO** (regra 2): compatibilidade em Firefox e WebKit bloqueada; errata dependente de D-03. Não há falha confirmada aberta introduzida pelo M3. Isto é avanço interno, **não** homologação nem prontidão para a segunda beta ou para o lançamento.

**Defeitos confirmados:** nenhum aberto. O defeito encontrado na revisão crítica foi corrigido em `d03c339` e reverificado.

**Riscos residuais:**
- `historyError = 'pre'` verificado só por inspeção: não há caminho de interface conhecido que o exercite.
- Um rascunho final antigo mais velho que o novo do mesmo incidente (duas versões abertas ao mesmo tempo) é descartado na migração.
- A verificação do bloco `central` não impede adulteração intencional, como no restante do arquivo.
- A errata depende de revisão humana dos textos (RR-08).
- O risco do CON-02 continua como registrado.

**Limitações ambientais:** Firefox, WebKit, Safari real, aparelhos e leitor de tela indisponíveis; CI remoto não executado; Playwright 1.63.0 local (CI 1.65.3).

**Pendências para a revisão independente (M5):**
1. `view-noc.js`: `keyOf`, `migrarFinais`, `comFinalPermitido`, `closeIncident`, `restaurarRascunhos`.
2. `store.js`: `exportarComCentral` e `parseImport`.
3. Reproduzir `central_final_test.py` em `aaa4ea1` e em `d03c339`.
4. Conferir os textos da errata contra as referências.

## E5 · Integração da r2 (D-03)

Autorização de 06/12/2026: concluir a E5 conforme D-03 e, depois do checkpoint da E5, executar o M4.
- Baseline: `3c58ae51bd04a4f4eb0416d891e9eea8f2f782c1`.
- Código da E5: `5bcd8f7113b2c18645776e86e8443688750dec41`.
- Os testes e a documentação da E5 entram no commit seguinte (ver `CHECKPOINT-E5.txt`).

### O que mudou

| Componente | Mudança |
|---|---|
| `js/data-desafios-r2.js` (novo) | Só as 14 correções; `derivar(r1)` copia a `r1` e troca `q`, `code`, `why` e alternativas só nesses itens. `id`, `comp`, `dif` e `ref` nunca mudam |
| `js/rdr.js` | Catálogo de revisões com hash (`REVISOES_BANCO`); revisão ativa `r2` para tentativas novas; `bancoRevisao` serve a `r2` derivada |
| `js/app.js` | Rótulo "corrigida pela revisão N do banco" nas tentativas encerradas; aviso na tentativa aberta de revisão anterior (D-02) |
| `index.html` | Carrega `js/data-desafios-r2.js` depois do banco `r1` |
| `tools/congelar-catalogo-r2.js` e `tests/fixtures/catalogo-r2` | Congelamento e verificação do catálogo `r2` (`6dc16a44…`) |

Sem mudança de esquema (continua 4), sem dependência, sem tela nova. Critérios v1.2, cortes, XP, número de questões, embaralhamento e rubricas inalterados. O banco `r1` (`js/data-desafios.js`) não foi tocado.

### Testes (antes e depois)

| Teste | Baseline `3c58ae5` | Candidata |
|---|---|---|
| `errata-r2.test.js` (novo) | módulo `r2` inexistente: as [N] falham | 16/16 |
| `errata_r2_test.py` (novo) | 8 verificações, 6 falhas, todas [N]; as 2 [K] passam | 8/8 |
| `integridade_m2_test.py` (asserção D-02 ajustada, ver abaixo) | só a D-02 nova falha (3 de 4 execuções); ver a observação do CON-02 | 25/25 |

**Testes ajustados por mudança legítima de contrato** (tentativas novas passaram a ser `r2`):
- `desafio_test.py` e `versoes_reais.py` procuravam a questão exibida sempre no banco `r1`; com a `r2`, o texto de um item corrigido não era achado (`TypeError` em `None`). Agora procuram no banco da revisão gravada na tentativa aberta (`r1` sem o campo).
- `desafio_test.py` também passou a conferir que o resultado não mostra o gabarito da `r1` **nem da `r2`**, e a largura de 320 px **também com tentativas `r2`** (3 verificações novas).
- `integridade_m2_test.py`: a D-02 esperava "banco r1" numa tentativa nova. Agora exige que o cabeçalho mostre a revisão gravada na tentativa e que ela seja a ativa (`RDR.REVISAO_ATIVA`). Na baseline a asserção nova falha, como deve.
- A cobertura aumentou; nenhuma verificação foi removida.

### Regressão (Chrome for Testing 158 · Node 22.23.5)

| Validação | Resultado |
|---|---|
| Suíte Node | 38/38 (inclui `errata-r2.test.js`) em `5bcd8f7` |
| Suíte de interface | Rodada ampla em `5bcd8f7`: 23/26. As 3 falhas: `desafio_test.py` e `integridade_m2_test.py` por suposição dos testes (corrigida acima) e `progress_storage_test.py`, a intermitência preexistente (linha 31, predicado sobre `null`; isolado, 2 de 3 falharam). Depois do ajuste: `desafio_test.py` 50 PASS e o mesmo travamento preexistente (o mesmo comando da linha 150 no M3, agora linha 158); `integridade_m2_test.py` 25/25 |
| Versões reais (rc.6 com rc.5, rc.4, rc.3, rc.2 e b05) | 62/62, depois do ajuste do auxiliar (a rodada ampla falhou no auxiliar, pela mesma suposição) |
| Migração no navegador | 16/16 |
| Rollback da Central com a rc.5 real | 10/10 |
| `central_final_test.py` | 34/34 |

**Falha intermitente no cenário CON-02 de propagação atrasada (preexistente à E5; CON-02 não reaberto):**
- **Sintoma:** o cenário terminou com uma única tentativa gravada, mas a segunda aba mostrava a mesma questão com **outra ordem de alternativas**. A resposta dada nela não chegou à tentativa gravada em 30 s (espera esgotada). É o sintoma que o CON-02 previne.
- **Frequência:** 2 em 16 execuções do arquivo completo, sendo 1 de 4 na baseline `3c58ae5` (que já tem a correção do CON-02) e 1 de 12 na candidata. Isolado, o cenário passou 40 de 40: 30 com a aba 1 obtendo a trava primeiro e 10 com a aba 2 primeiro. A hipótese "a aba com propagação atrasada obtém a trava antes" foi refutada.
- **Causa: não determinada.** O que acontece com a resposta da segunda aba (perda, gravação em outra tentativa ou recusa) não foi observado, porque a divergência não reproduziu com instrumentação.
- A E5 não toca a convergência (`mergeDesafio`) e a falha existe na baseline: **não é regressão da E5**.
- **Classificação:** falha preexistente, intermitente, com reprodução concreta no teste automatizado; risco de perda de uma resposta numa corrida entre abas, em ambiente com propagação simulada. A frequência em uso real é desconhecida.
- **Decisão do mantenedor:** reabrir o CON-02 agora (há defeito concreto, mas a correção de concorrência está fora do escopo E5/M4) ou levar à revisão independente do M5. Não corrigi.
- **Evidências:** `integridade-m2-na-baseline.log`, `m2-cand-estresse-4.log` e o roteiro de caracterização `carac_con02.py`, com os logs.

### Quality Gate · E5 (R3 · autorrevisão)

**Gatilhos R3:** dados do estudante (tentativas e notas históricas), formato de dados (revisão do banco) e conteúdo de avaliação.

| # | Área | Critérios: resultado | Verificação |
|---|---|---|---|
| 3 | Arquitetura | `r2` derivada da `r1` por um módulo de correções; nenhum esquema novo; revisão por tentativa (já existente desde o M2): passou | Validado (inspeção) |
| 4 | Rastreabilidade | E5-1 a E5-8 em `MATRIZ-RC6.md`; decisões D-03 por item em `ERRATA-R2-MATRIZ.md`: passou | Validado (inspeção) |
| 5 | Revisão de código | Diff desde `3c58ae5` revisado. Achados meus, corrigidos antes do commit: pista de comprimento em 3 corretas (encurtadas); comentário do `rdr.js` ainda dizendo que só a `r1` existe (corrigido no commit dos testes). Defeitos nos meus ajustes de teste (iteração repetida no mesmo endereço; prova aberta na memória), corrigidos e reverificados: passou | Validado |
| 6 | Validação funcional | Tentativa histórica, aberta `r1`, nova `r2`, correção por revisão, rótulo e aviso pela interface: passou | Validado (Chromium) |
| 7 | Unitários e integração | 38/38; `errata-r2` 16/16: passou | Validado |
| 8 | Regressão | Interface com a falha preexistente idêntica e a intermitência AMB-2; versões reais 62/62; migração 16/16; rollback 10/10: passou | Validado (Chromium) |
| 9 | Adversariais | Tentativa `r2` corrigida contra a `r1` (recusada); revisão desconhecida (null); importação, combinação, retenção e saneamento com as duas revisões: passou | Validado |
| 12 | Integridade | Notas e aprovações `r1` preservadas antes e depois de recarregar, exportar, importar e combinar; nenhuma recorreção: passou | Validado |
| 13 | Concorrência | Sem mudança na convergência. Falha intermitente preexistente no cenário CON-02 (2 de 16 no arquivo completo, baseline e candidata): **falhou** (preexistente) | Testado (falhou, preexistente) |
| 14 | Dependências | Nenhuma: passou | Validado |
| 16 | Acessibilidade | Rótulo e aviso em texto, nos componentes existentes; axe na suíte: passou | Validado (automático) |
| 17 | Compatibilidade | rc.5 a b05 reais: passou. **Firefox e WebKit: bloqueados** | **Bloqueado** em parte |
| 19 | Documentação | Matriz da errata, matriz RC.6, plano, migração e este checkpoint: passou | Validado (inspeção) |
| 20 | Migração e rollback | Tentativas `r2` lidas pela rc.6 depois de exportar e importar; versões antigas (sem `r2`) testadas pelo teste de versões reais: passou | Validado (Chromium) |
| 21 | Checkpoints | Bundle cumulativo desde `4fd1ccd` (ver `CHECKPOINT-E5.txt`) | ver arquivo |

**Parecer E5: INCONCLUSIVO** (regra 2):
- compatibilidade em Firefox e WebKit bloqueada;
- revisão humana dos textos pendente (RR-08).

Falha confirmada aberta: a intermitência do CON-02, **preexistente** e de severidade proposta **média** (rara, em corrida entre abas, sem perda demonstrada). Nenhuma falha introduzida pela E5. Os critérios de avanço para o M4 foram atendidos: nenhuma regressão bloqueante, integridade histórica preservada e checkpoint reconstruível. Isto é avanço interno, **não** homologação.

**Riscos residuais:**
- Versões anteriores à rc.6 abrem os dados do esquema 4 só para leitura, não gravam e recusam importar o backup (tabela 4 de `MIGRACAO-RECUPERACAO-RC6.md`). O que elas **exibem** para uma tentativa `r2` não foi exercitado: elas não conhecem o campo `rb`.
- Falha intermitente do CON-02 (acima), aberta e preexistente.
- Redação didática dos 14 itens sem revisão humana (RR-08).


## M4 · PCAP e segurança (PCAP-V6, CQL-01, POL-01, POL-04)

Autorização de 06/12/2026, depois do checkpoint da E5 (`c57a548`). CQL-02 e POL-03 continuam adiados (D-07).

| Item | Commit | Causa e correção |
|---|---|---|
| PCAP-V6 | `0eb812d` | Varredura de portas, de hosts, de ping e transferência lenta montavam filtros com `ip.*` e `icmp.type == 8` também para IPv6. O campo passou a seguir a família do endereço (`ipv6.src`, `ipv6.addr`, `icmpv6.type == 128`). Diagnósticos e exportação em texto herdam o filtro. |
| CQL-01 | `742f2a9` | A linha do tshark trocava `"` por `\"` sem tratar `\`, `$`, crase e `!` (alerta `js/incomplete-sanitization`). Agora: valores tipados na origem (`termoIP`, `termoPorta`, `filtroE`) e contrato estreito (`filtroTerminalOk`). `comandoTshark` devolve a mesma linha de antes para todo filtro emitido; fora do contrato, a tela mostra só o filtro do Wireshark e um aviso. Rótulos e guia indicam shell POSIX (D-06). |
| POL-01 | `314c9a7` | O `Contact` do `security.txt` era uma issue pública e o `SECURITY.md` dizia que o relato privado estava desativado. Agora os dois perfis apontam para a página Security do repositório (D-09), coerente com o `SECURITY.md`, mantido o aviso de não publicar detalhes. |
| POL-04 | `314c9a7` | Os links relativos do `SECURITY.md` quebravam nos pacotes. Agora são permalinks do commit `06f4abb`, já publicado, com conteúdo igual ao atual. Em 06/12/2026, o do modelo de ameaças abriu publicamente; o do relatório não foi consultado. |

Sem dependência nova, sem backend, sem telemetria, sem mudança de esquema, identidade visual, heurísticas ou protocolos do analisador. Critérios RDR, XP, avaliações e rubricas não mudaram.

### Testes (antes e depois)

| Teste | Antes | Candidata |
|---|---|---|
| `pcap-ipv6.test.js` (novo) | em `3c58ae5`: 7 falhas, todas [N]; as 4 [K] passam | 11/11 |
| `pcap-cql01.test.js` (novo) | em `0eb812d` (sem o contrato): 5 [N] falham; as 5 [K] passam | 10/10 |
| `pcap_filtros_test.py` (novo, interface) | em `3c58ae5`: 4 falhas [N] do PCAP-V6; em `0eb812d`: 6 falhas [N] do CQL-01 e da D-06 | 14/14 |
| `politica-seguranca.test.js` (novo) | em `742f2a9`: 4 [N] falham; as 2 [K] passam | 7/7 com o histórico completo; num clone raso, 6/6 e a ancestralidade dos permalinks fica como SKIP explícito |
| `empacotar.test.js` | — | 15/15 |

As 12 capturas sintéticas da investigação são geradas em memória (`tests/gen/pcap_ipv6.js`), com bytes iguais aos do pacote da investigação (SHA-256 conferido). O inventário de filtros da baseline (`tests/fixtures/pcap-ipv6/filtros-baseline-3c58ae5.json`) cobre 62 capturas: 50 versionadas e as 12 sintéticas, com achados, diagnósticos para todos os sintomas e texto exportado. As `saudavel.*` ficam fora, porque não são versionadas.

**Shells (D-06):** bash 5.2.21 e dash 0.5.12, não interativos e interativos. No bash, com expansão de histórico ligada e controle positivo (`x!!y` vira `xtruey`). Uma função `tshark` local confere os 4 argumentos; o binário não é chamado. O zsh não está instalado neste ambiente: **não executado**. PowerShell e cmd: **não garantidos**, como D-06 prevê, e não testados.

**Pacotes reconstruídos (versão ainda `0.6.0-rc.5`; a troca de versão é do M5):**
- beta (`--url https://rota-das-redes-beta.pages.dev`): SHA-256 `7bef9588f2a62ca4f932b253ab84ee234495831f073540fd1b936ae651a8d3a7`, 49 arquivos;
- produção (`--url https://rotadasredes.com.br`): SHA-256 `09fe007b0e23f0e84c75bea392f91fa713f20767e279c9e58ec05adb78550901`, 51 arquivos.
- Os dois foram reproduzidos com o mesmo hash. O `Expires` passou a 01/11/2027, derivado do commit de lançamento, a menos de um ano.

### Regressão (Chrome for Testing 158 · Node 22.23.5), sobre `314c9a7`

| Validação | Resultado |
|---|---|
| Suíte Node | 41/41 |
| Suíte de interface | 26/27; só `desafio_test.py` falha (**preexistente**: 50 PASS e o mesmo travamento da linha 158). `progress_storage_test.py` e `integridade_m2_test.py` passaram nesta rodada; as duas intermitências continuam registradas |
| Versões reais | 62/62 |
| Migração no navegador | 16/16 |
| Rollback da Central com a rc.5 real | 10/10 |
| `central_final_test.py` | 34/34 |

**Não executados:** TShark real (PCAP-V6 CA-7); CodeQL; zsh; PowerShell e cmd; Firefox e WebKit; Safari real; aparelhos físicos; CI remoto; HTTPS e MIME do `security.txt` publicado; formulário de relato privado com login.

### Quality Gate · M4 (R3 · autorrevisão)

**Gatilhos R3:** entrada não confiável (capturas) que gera texto destinado a um terminal; política de divulgação de vulnerabilidades.

| # | Área | Critérios: resultado | Verificação |
|---|---|---|---|
| 3 | Arquitetura | Funções puras no analisador e um auxiliar na tela; sem estrutura de dados nova; sem rede: passou | Validado (inspeção) |
| 4 | Rastreabilidade | PCAP-V6 CA-1 a CA-10, CQL-01-a a f, POL-01 e POL-04 em `MATRIZ-RC6.md`: passou | Validado (inspeção) |
| 5 | Revisão de código | Diff desde `c57a548` revisado. O auxiliar do PCAP-V6 virou código morto com o CQL-01 e foi removido no mesmo commit. Defeitos nos meus testes, corrigidos antes dos commits: dependência das capturas não versionadas; prefixo do texto exportado na expectativa; teste de shell que dependia da API nova na baseline; um [N] que era [K]. Depois do primeiro checkpoint, a reconstrução isolada (clone raso) mostrou que o `politica-seguranca.test.js` supunha o histórico completo. Corrigido: o conteúdo é conferido pelo hash do blob e a ancestralidade vira SKIP explícito sem histórico. O checkpoint foi refeito: passou | Validado |
| 6 | Validação funcional | Filtros IPv6 corretos na tela, no diagnóstico, no texto e na cópia; filtro fora do contrato só como filtro do Wireshark, com aviso: passou | Validado (Chromium) |
| 7 | Unitários e integração | 41/41: passou | Validado |
| 8 | Regressão | Inventário de filtros igual ao da baseline, salvo os IPv6; linhas do tshark iguais às anteriores; interface com só a falha preexistente: passou | Validado (Chromium) |
| 9 | Adversariais | 44 textos fora da gramática recusados; valores tipados inválidos recusados; achado hostil injetado na tela não gera linha de terminal: passou | Validado |
| 10 | Segurança | Prevenção do CQL-01 no contrato e na tela; nenhum comando arbitrário executado (só filtros aceitos, com função de teste); canal privado coerente. **CodeQL não reexecutado:** o alerta não é declarado encerrado | Parcialmente validado (falta a reanálise) |
| 14 | Dependências | Nenhuma: passou | Validado |
| 16 | Acessibilidade | Aviso em texto, no componente existente; axe na suíte: passou | Validado (automático) |
| 17 | Compatibilidade | bash e dash: passou. **zsh não executado; PowerShell e cmd não garantidos (D-06); Firefox e WebKit bloqueados** | **Bloqueado** em parte |
| 18 | Empacotamento | Dois perfis reconstruídos, reprodutíveis, com o arquivo da `r2` e a política nova; manifestos gerados: passou. HTTPS e MIME publicados: pendentes | Parcialmente validado |
| 19 | Documentação | `SECURITY.md`, `TESTING.md`, matriz, plano e este checkpoint: passou | Validado (inspeção) |
| 21 | Checkpoints | Bundle cumulativo desde `4fd1ccd` (ver `CHECKPOINT-M4.txt`) | ver arquivo |

**Parecer M4: INCONCLUSIVO** (regra 2). Itens obrigatórios bloqueados ou não executados: TShark real (CA-7), reanálise CodeQL, zsh, Firefox e WebKit, e a validação do canal com login. Nenhuma falha confirmada introduzida pelo M4. Continua aberta a falha intermitente preexistente do CON-02 (E5). Isto é avanço interno, **não** homologação nem autorização de publicação.

**Riscos residuais:**
- Comportamento do TShark real com os filtros IPv6 (inclusive `::` e formas comprimidas): não observado.
- O contrato recusa filtros que o Wireshark aceitaria, como `frame contains "x"`; não há produtor assim hoje. Um produtor novo precisa entrar no contrato e nos testes; senão, perde só a linha do tshark, sem erro.
- O workflow alternativo do GitHub Pages (`deploy.yml`, via `copiar-site.js`) não gera `security.txt`. A paridade depende de qual canal o mantenedor escolher para publicar.
- O `Policy` do perfil beta aponta para o `SECURITY.md` servido pelo próprio pacote; o perfil sem `--url` aponta para o commit que alterou o `SECURITY.md` (`314c9a7`), que só existe no GitHub depois de publicado.

## M5 · Consolidação (CON-02, E7 e E8)

Autorização de 07/12/2026, a partir do checkpoint M4 (`ee291f9`, árvore `80f840cd…`, bundle `009fdc45…`, conferido antes de começar). Commits do M5: `9910886`, `dff1acd`, `846d300`, `79f4851`, `e0f331b`, `a37fb1c` e a documentação final (ver `CHECKPOINT-M5.txt`).

### CON-02: investigação pontual (systematic debugging)

| Pergunta do M5 | Resposta, com evidência |
|---|---|
| Defeito da aplicação? | **Sim.** Depois da unificação, o redesenho da aba 2 ficava para 250 ms depois do evento (`refreshProgress`); a tela mostrava as alternativas da tentativa descartada |
| Defeito da técnica de teste? | **Também.** O cenário 1b comparava as abas nesse intervalo e usava a igualdade da primeira questão como sinal de sincronização; a diferença só aparecia quando as duas tentativas começavam pela mesma questão (≈ 1 em 25) |
| Sincronização ou renderização? | Renderização adiada depois de uma sincronização correta: a memória já estava convergida (registro instrumentado: `ui.desafio.id` = tentativa descartada; memória só com a unificada; nenhum `rdrPage` depois do `absorb`) |
| Divergência exibida × persistida? | Sim, durante o intervalo. Nenhuma resposta foi gravada na alternativa errada: `resp` guarda o índice canônico da alternativa, e a resposta dada na tentativa descartada era recusada |
| Recusa legítima de operação desatualizada? | A recusa era legítima, mas **silenciosa**: o redesenho seguinte trocava a tentativa e apagava o aviso |

**Reprodução:**
- cópia isolada e instrumentada: 1 em 48 execuções do arquivo completo;
- determinística (`repro_semente.py`, mesma semente nas duas abas): 5 de 5 nos dois sintomas em `ee291f9`; 0 de 5 depois da correção.

**Correção** (`9910886`, `js/app.js`):
- se a tentativa em tela deixa de existir depois de um evento de outra aba, o redesenho acontece na mesma tarefa;
- a troca para a tentativa unificada preserva o aviso pendente;
- a recusa diz que a resposta não foi registrada.

**Testes de regressão** (`integridade_m2_test.py`, cenários 1c e 1d determinísticos):
- antes da correção: 3 [R] falham, em 2 de 2 execuções;
- depois: 33/33 em 3 execuções.

O cenário 1b original foi mantido. Os critérios de aceitação do M5 e a situação de cada um estão em `MATRIZ-RC6.md` (CON02-M5-1 a 4).

### Falhas preexistentes AMB-1 e AMB-2 (tratadas pela evidência)

- **AMB-1** (`desafio_test.py`): defeito do teste.
  - O bloqueio de eventos era registrado depois do ouvinte da aplicação, e o Chrome 158 chama os ouvintes do alvo na ordem de registro (demonstrado à parte).
  - Corrigido no teste: 56/56. As 6 verificações escondidas desde o M1 agora rodam e passam.
- **AMB-2** (`progress_storage_test.py`): defeito do teste.
  - O predicado lançava `TypeError` antes da primeira gravação (4 de 10 execuções).
  - Corrigido com a mesma exigência: 5 de 5. Mais 40 execuções sem tempo esgotado.
  - O único tempo esgotado histórico (E5) **não** se reproduziu e fica como risco residual inconclusivo.

### E7 · Consolidação integrada

| Validação (Chrome for Testing 158 · Node 22.23.5 · Playwright 1.63.0), sobre `a37fb1c` | Resultado |
|---|---|
| Suíte Node | 41/41 |
| Suíte de interface (inclui `integridade_m2`, `desafio`, `progress_storage`, `errata_r2`, `pcap_filtros`, `central_final`, `privacy`, `csp`) | **27/27**, sem falhas preexistentes pela primeira vez na RC.6 |
| Versões reais na mesma origem (rc.6 com rc.5, rc.4, rc.3, rc.2, b05) | 62/62 |
| Versões antigas diante de tentativas `r2` (`versoes_antigas_r2.py`) | 25/25 |
| `desafio_test.py` e `integridade_m2_test.py` executados diretamente | 56/56 e 33/33 |
| Migração no navegador | 16/16 |
| Rollback da Central com a rc.5 real | 10/10 |
| Entre origens, adendo D (`entre_origens.py`) | 14/14 |

**Comunicação ao estudante (D-12):** em "Meu progresso", a nota de errata (só para quem tem tentativas `r1`) e o aviso de endereços e versões; os demais temas já estavam na mesma área.

**Observação do ambiente:** durante a rodada, o proxy recusou conexões do navegador a `fonts.googleapis.com` (referência do `index.html` da beta 0.5 usada no laboratório) e a `accounts.google.com` (nenhuma referência no código da candidata). Não houve conexão bem-sucedida. A candidata não referencia esses domínios, e o `privacy_test` passou.

### E8 · Candidata empacotada (só para validação local)

- **Versão:** `0.6.0-rc.6` em `package.json`, `package-lock.json`, `js/config.js` e `js/app.js`; CHANGELOG atualizado.
- **Pacotes** gerados a partir de `e0f331b` (último commit que toca o conteúdo empacotado):

  | Perfil | Origem (D-01) | SHA-256 | Arquivos |
  |---|---|---|---|
  | beta | `https://beta.rotadasredes.com.br` | `e3ec99c313fe24ed795c7a4cf10bc5d3bc9cf654b5355605f5b2a5a81926e3a0` | 49 |
  | produção | `https://rotadasredes.com.br` | `7c120c1bd260893b280c1b1ac2e8b1788f3d41d6330df71a81affc9db4f3b4e6` | 51 |

  - A beta 0.5 (`rota-das-redes-beta.pages.dev`) não foi tocada.
  - Reprodutíveis: duas construções deram o mesmo SHA-256; manifestos conferidos com `sha256sum -c`.
  - Conteúdo: sem testes, docs ou ferramentas; `r1` com o hash histórico (`5f035b98…`) e `r2` igual ao repositório; `SECURITY.md` igual; `security.txt` com a página Security, `Policy` e `Canonical` da origem, e `Expires` em 02/11/2027.
- **Pacotes descompactados servidos com `_headers`:**
  - beta: 12/12 (o `desafio_test` foi reexecutado depois da correção do teste);
  - produção: 11/12. O `beta_test` não se aplica à produção (sem selo por desenho); no lugar dele, uma conferência própria: sem selo, indexável, CSP aplicada.
  - **Isto não confirma os cabeçalhos publicados.**
- **Distribuição:** o workflow alternativo do GitHub Pages não gera `security.txt` e não aplica o `_headers` (EXT-07; não alterado).
  - Recomendação: distribuir o pacote do `tools/empacotar.js` num hospedeiro que aplique `_headers`, como o Cloudflare Pages já previsto em D-01. É o caminho mais simples que preserva CSP, `noindex` da beta e `security.txt`.

### Validações externas (não executadas; procedimento e evidência esperada)

| Item | Por que não | Procedimento | Evidência esperada |
|---|---|---|---|
| TShark real (CA-7) | TShark ausente; instalar não autorizado | Gerar as 12 capturas (`node tests/gen/pcap_ipv6.js <dir>`); para cada filtro do inventário, `tshark -r <cap> -Y "<filtro>"` e contar os pacotes | todos aceitos, sem erro de sintaxe; contagens das varreduras e da transferência lenta iguais às da investigação rc.5 |
| Firefox e WebKit | binários ausentes; instalar não autorizado | `python -m playwright install firefox webkit`; `RR_BROWSER=firefox` e `webkit` nas suítes, como no CI | suítes iguais às do Chromium, ou divergências registradas por motor |
| zsh (D-06) | zsh ausente | rodar `pcap-cql01.test.js` com `/usr/bin/zsh` presente (o teste o inclui sozinho) | argumento de `-Y` idêntico ao filtro em zsh não interativo e interativo |
| CodeQL | ferramenta ausente; workflow remoto não autorizado | análise `javascript` do GitHub sobre o commit da candidata | alerta `js/incomplete-sanitization` reavaliado; nenhum novo alerta relevante |
| Revisão didática dos 14 itens | exige outra pessoa (RR-08) | ler `ERRATA-R2-MATRIZ.md`, seção dos textos integrados | aceite ou ajustes por item |
| Formulário de relato privado | exige o mantenedor com login | abrir *Report a vulnerability* e enviar um teste | formulário abre; notificação chega |

### Quality Gate · M5 (R3 · autorrevisão)

**Gatilhos R3:** dados dos estudantes (tentativas, notas, migração entre origens), concorrência, artefatos de distribuição.

| # | Área | Critérios: resultado | Verificação |
|---|---|---|---|
| 3 | Arquitetura | Correção no ponto do defeito (ouvinte de eventos e reconciliação já existentes); nenhum componente novo; sem backend, telemetria ou dependência: passou | Validado (inspeção) |
| 4 | Rastreabilidade | CON02-M5-*, AMB-*-M5, E7-*, E8-*, EXT-* em `MATRIZ-RC6.md`: passou | Validado (inspeção) |
| 5 | Revisão de código | Diff `ee291f9..a37fb1c` revisado. Achados meus, corrigidos: comentários que simplificavam errado a associação à `r1`; cenário 1d sem controle da tentativa sobrevivente, da ordem da trava e da retenção de eventos; asserção da versão antiga estrita demais com a chave `ultima` (não é progresso); captura do estado da origem A no momento errado: passou | Validado |
| 6 | Validação funcional | CON-02, D-12, entre origens e versões antigas pela interface: passou | Validado (Chromium) |
| 7 | Unitários e integração | 41/41: passou | Validado |
| 8 | Regressão | Interface 27/27; versões reais 62/62; migração; rollback: passou | Validado (Chromium) |
| 9 | Adversariais | Tentativa descartada com eventos retidos (recusa explícita, nada atribuído); versões antigas tentando responder em `r2`: passou | Validado |
| 12 | Integridade | Notas `r1`/`r2`, XP e tentativas preservados entre origens e com versões antigas; nenhuma recorreção: passou | Validado (Chromium) |
| 13 | Concorrência | CON-02 com causa determinada, corrigida e coberta por testes determinísticos: passou. **Revisão independente pendente (E9)** | Validado (autorrevisão) |
| 14 | Dependências | Nenhuma: passou | Validado |
| 16 | Acessibilidade | Textos novos nos componentes existentes; recusa em `role=alert`; axe na suíte: passou | Validado (automático) |
| 17 | Compatibilidade | Versões reais e entre origens: passou. **Firefox, WebKit e zsh bloqueados** | **Bloqueado** em parte |
| 18 | Empacotamento | Reprodutível, conteúdo conferido, pacotes servidos com `_headers`: passou. **Publicação e cabeçalhos publicados: não executados** | Parcialmente validado |
| 19 | Documentação | Matriz, plano, migração, CHANGELOG, handoff: passou | Validado (inspeção) |
| 20 | Migração e rollback | Entre origens e rollback com a rc.5: passou | Validado (Chromium) |
| 21 | Checkpoints | Bundle cumulativo desde `4fd1ccd`, reconstrução isolada (ver `CHECKPOINT-M5.txt`) | ver arquivo |

**Parecer M5: INCONCLUSIVO** (regra 2), pelos itens obrigatórios bloqueados ou não executados: Firefox e WebKit, TShark real, zsh, CodeQL, revisão didática humana, formulário de relato privado e cabeçalhos publicados.
- Nenhuma falha confirmada aberta: o CON-02 foi corrigido e reverificado, e AMB-1 e AMB-2 foram corrigidas como defeitos de teste.
- **Pronta para a revisão independente E9**, mediante autorização.
- **Não pronta para publicação:** faltam a E9, a homologação humana e as validações externas. Isto não é homologação.

**Riscos residuais:** ver `HANDOFF-E9-CODEX.md`.
