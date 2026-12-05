# Validação da remediação 0.6.0-rc.2

Árvore de código e empacotamento exercitada em `b131bb4feb228fa0e18fb0d2b214dcf764829a81`. Comparação de origem com `a1370d17f0771e5f1fc7f457979a81f4371de4ba`. Autoteste e revisão técnica do implementador.

| Achado | Estado observado na origem | Reteste |
| --- | --- | --- |
| PRIV-02/03, FUNC-06 | Replace permitia ressurgimento, falha de quota retornava sucesso e 405 XP esperados viravam 380 com ambas as chaves. | `progress-storage.test.js` 21/21 e `progress_storage_test.py` quatro cenários aprovados. Em Chromium duas abas ganharam 40 XP cada e salvaram 80. Após Replace só o backup escolhido ficou. A quota não apagou os dados. |
| PRIV-01, FUNC-02/04/05 | A rubrica sumia e agregados de tentativas distintas satisfaziam o critério prático. Validação incompleta rendia o bônus. | `noc-history.test.js`, `noc-v2.test.js`, `rdr.test.js`, `roteiros.test.js` e UI passaram no recorte. Nota e rubrica aparecem no histórico. Reteste do roteiro de recuperação e alternativas dos três incidentes. |
| FUNC-03 | f4 caiu de 81% a 61% sem indicação da conquista registrada. | 13 verificações Node e seis de UI. A interface mostra a régua atual, o cálculo anterior e o registro quando presente. Nenhum acerto é criado. |
| PRIV-04 e SEC-03 | Arquivo vazio gerava mérito; campos incoerentes podiam ser interpretados como completos. Na integração, a espera por gravação escondia o resultado da análise. | Cinco verificações de mérito e concorrência na UI, sete de privacidade offline, 11 de formato e 19 grupos PCAP funcionais. Orçamento medido com fixture benigna de 24,25 MiB. Agregação final continua síncrona. |
| PRIV-05/06 | Escopo de limpeza ambíguo. Relato incluía contexto por padrão e o rascunho na URL. | Texto de privacidade explicita escopo. Sete verificações de rubrica e relato, com opt-in e URL sem rascunho. |
| NAVEG-01/02/03 | 16 de 52 verificações de teclado passaram. | 54 de 54 no navegador e dez verificações axe com alternância de rota. |
| SEC-01/04/05/06, LIC-01, TEST-01/02/03 | Assets e MIT ausentes, ZIP variava sob umask, filtro vazio retornava zero. | 11 verificações de pacote; seis fontes HTTP 200; gate estático do Pages; seis verificações do runner. Comparação das umasks passou. CSP efetiva no Chromium em ambos os perfis extraídos. |

## Execução local

Node 24.22.3, Chromium 156 e Playwright 1.62.0. A rodada local selecionou 24 arquivos Node com sucesso e executou recortes funcionais adicionais com 71 verificações do Store, 37 grupos da Central e 19 grupos de PCAP. Os logs incluem contagens, exclusões e erros intermediários. O perfil de produção passou em oito arquivos de interface, incluindo 16 verificações de cabeçalhos e privacidade. O perfil beta passou em 17 verificações de cabeçalhos e privacidade. Na beta, os 19 arquivos locais executados passaram. Dois arquivos mistos ficaram fora da rodada local; as regressões funcionais específicas exercitaram navegação e persistência. O smoke do ZIP sob /rota-das-redes/ também passou, incluindo CSS, JS, fontes e rota PCAP.

```bash
node tests/run-node.js progress-storage
node tests/run-node.js noc-history
node tests/run-node.js pcap-format
node tests/run-node.js empacotar
RR_DIST=dist node tools/empacotar.js beta --url https://rota-das-redes-beta.pages.dev
RR_DIST=dist node tools/empacotar.js producao
mkdir -p /tmp/rdr-beta-rc2
unzip -q dist/rota-das-redes-beta-0.6.0-rc.2.zip -d /tmp/rdr-beta-rc2
python3 tools/servir-pacote.py /tmp/rdr-beta-rc2 8790
```

Em outro terminal, com Playwright e navegador instalados, exercite `RR_URL=http://127.0.0.1:8790/ RR_REQUIRE_HEADERS=1 python3 tests/run-ui.py csp_`. Repita para o perfil produção e valide a beta em subdiretório antes da homologação. Em loopback, as operações devem usar o mesmo host e a mesma porta para verificar concorrência entre abas.

## Artefatos RC2

| Perfil | Arquivos | SHA-256 |
| --- | ---: | --- |
| Beta | 47 | `6a4bee1185e3de416137e815d64cf3a2eda6af4226aadfab783079c9edc991c5` |
| Produção simulada, sem URL institucional | 48 | `d3614edc343ac659dd050e64d88e77a853cba02b3f85c171f2a821c8130eba39` |

Os manifestos e a integridade dos ZIPs passaram, sem arquivos de desenvolvimento no inventário. Verificação direcionada não encontrou assinaturas de chaves privadas e alguns padrões comuns de tokens. Teste sintético de rollback confirmou leitura dos dados comuns em origem separada com 0.5.0-rc.2 e recuperação do ledger a partir do backup moderno. Preservar ambos os backups.

Na primeira rodada de integração, o aviso de recuperação de dados ilegíveis era substituído pelo aviso de falha do espelho v1. O commit `6ce0b34` preserva ambos os avisos e acrescenta cinco verificações. A suíte do GitHub também passou a anotar o nome do arquivo e as primeiras falhas de UI.

O [CI de `b131bb4`, fonte dos arquivos distribuídos](https://github.com/miqueiaslandim/rota-das-redes/actions/runs/47187257018) é separado das verificações locais. As correções foram verificadas localmente no Chromium. Produção real, DNS, painel de hospedagem, aparelhos reais, leitores de tela e conformidade WCAG integral requerem evidências próprias. A triagem e os testes locais são defensivos. O recorte adicional de persistência em Chromium passou 70 verificações no marco anterior, e o de navegação passou 195. O npm audit retornou zero alertas para o lockfile consultado.

## 0.6.0-rc.3 — remediação técnica pontual (05/12/2026)

SHA testado: `62595e34919de7279ed715f7f768916b4b834b57` (conteúdo empacotado de `11aa444`). Autorrevisão (Claude). Detalhes em [rc3/CHECKPOINT-RC3.md](rc3/CHECKPOINT-RC3.md) e [rc3/DIAGNOSTICO-WEBKIT.md](rc3/DIAGNOSTICO-WEBKIT.md).

**CI do SHA testado:** [run 47533085866](https://github.com/miqueiaslandim/rota-das-redes/actions/runs/47533085866), com Node, Chromium, Firefox e WebKit verdes. O job inclui o pacote beta extraído e servido com `_headers` (csp, ui, noc, conquistas, pcap_merito, privacy e beta_test).

| Achado | Antes | Depois |
|---|---|---|
| QG-01/02 WebKit | `privacy_test` falhava com Playwright 1.62.0, inclusive em `a1370d1` (run 47530716891) | Causa: leitura de Blob offline no WebKit 26.5. Com 1.65.3, análise PCAP e PCAPNG concluída offline, sem requisições. Pré-condição de ambiente no teste |
| QG-05 security.txt | `Expires` fixo | Derivado do commit de lançamento (+330 dias). Bloqueio de pacote expirado; `--reconstrucao`. 4 testes novos, red/green 12/15 → 15/15 |
| QG-06 privacidade | "Nada sai do navegador" | Hospedagem, telemetria, voluntariedade e limites dos testes distinguidos. Relato privado **pendente** (`enabled:false`) |
| QG-07 XP | "+12 XP" para atividade descartada | XP só depois da gravação. Aviso de descarte. `xp_feedback_test` 11/11 (2 falhas antes) |
| QG-04 ambientes | Selo "beta" no dev | DEV, BETA e nenhum selo, verificados nos três perfis |
| QG-08 sem Web Locks | Garantia condicional | Recorte: 20/20 rodadas convergiram no Chromium local. Continua condicional |
| QG-09 critérios | v1.1 | Preservados sem mudança na Etapa A |

**Parecer Quality Gate da Etapa A (R3): PRONTO COM RESSALVAS.** Não há falha Crítica ou Alta aberta, e as verificações obrigatórias do marco passaram no SHA testado. Ressalvas:

- relato privado ainda desativado (Média, depende do mantenedor);
- Safari real fora deste marco;
- sem Web Locks, a garantia continua condicional.

Não autoriza publicação nem merge.

## 0.6.0-rc.4 — desafio final RDR v1.2 (05/12/2026)

- **SHA testado:** `51bfdba`. O código e o conteúdo empacotado são iguais aos de `700dd20`; os commits seguintes mudam só `docs/`.
- **CI:** [run 47539462104](https://github.com/miqueiaslandim/rota-das-redes/actions/runs/47539462104). Node, Chromium, Firefox e WebKit verdes: 23/23 arquivos de interface em cada motor e desafio no pacote beta extraído.
- **Correção registrada no caminho:** a run 47536448053 (`40ddd4c`) falhou no Firefox com alvo encoberto no desafio, em alto contraste a 390 px. A causa foi corrigida em `700dd20`, com testes de foco não encoberto e de largura das 75 questões.
- **Detalhes:**
  - [rc4/CHECKPOINT-RC4.md](rc4/CHECKPOINT-RC4.md)
  - [rc4/CRITERIOS-RDR-v1.2.md](rc4/CRITERIOS-RDR-v1.2.md)
  - [rc4/MATRIZ-COMPETENCIAS.md](rc4/MATRIZ-COMPETENCIAS.md)
  - [rc4/MIGRACAO-v1.2.md](rc4/MIGRACAO-v1.2.md)
  - propostas não integradas: [rc4/PROPOSTAS-VISUAIS.md](rc4/PROPOSTAS-VISUAIS.md)

**Parecer Quality Gate da Etapa B (R3): PRONTO COM RESSALVAS.**

Nenhuma falha Crítica ou Alta está aberta, e os critérios obrigatórios executados passaram no SHA testado.

Ressalvas abertas:

- RDR-NT sem avaliação às cegas, por decisão pendente do mantenedor;
- banco fixo do tamanho da prova;
- questões revisadas só pelo implementador; falta revisão pedagógica independente;
- abas anteriores à rc.4 podem descartar `desafios` em gravação concorrente;
- Safari real, leitor de tela e dispositivo real não foram verificados;
- relato privado de vulnerabilidades desativado.

Este parecer não autoriza publicação, merge nem promoção.

## 0.6.0-rc.5 — integridade das avaliações (05/12/2026)

- **SHA testado:** `500d250`.
- **CI:** [run 47554660821](https://github.com/miqueiaslandim/rota-das-redes/actions/runs/47554660821), com Node, Chromium, Firefox e WebKit verdes. Em cada motor rodaram as 51 verificações com versões reais na mesma origem, além da suíte completa.
- **Achados do Codex, todos reproduzidos e corrigidos:**
  - P1: retenção da aprovação;
  - P2: resposta perdida entre abas;
  - P3: versões antigas apagando desafios;
  - P4: marca final do RDR-NT.
- **Achado novo, corrigido:** P2b, gravação simultânea sem Web Locks.
- **Detalhes:** [rc5/RESUMO-RC5.md](rc5/RESUMO-RC5.md) e [rc5/CHECKPOINT-RC5.md](rc5/CHECKPOINT-RC5.md).

**Parecer Quality Gate (R3): PRONTO COM RESSALVAS.** Não há falha Crítica ou Alta aberta dentro do escopo, e os critérios obrigatórios executados passaram no SHA testado.

Ressalvas:

- o apagar voluntário na beta 0.5 continua sem proteção, mas é recuperável pela cópia de segurança;
- sem Web Locks, a garantia continua condicional;
- rollback da aplicação deixa o progresso em somente leitura;
- sem Safari real nem dispositivo real;
- autorrevisão, sem auditoria independente concluída.

Este parecer não autoriza publicação, merge nem promoção.
