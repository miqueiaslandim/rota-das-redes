# Checkpoint de desenvolvimento — 0.6.0-rc.1

Atualizado em 03/12/2026. Fonte de verdade dos requisitos: [`MASTER_PLAN.md`](MASTER_PLAN.md) (cópia byte a byte do
prompt mestre original, SHA-256 `f4fcf44034efd1cb597dab444c65d0889e0eed77f5181352f3bfaffbd65210c2`).
Matriz dos 64 tópicos: [`MATRIZ_REQUISITOS.md`](MATRIZ_REQUISITOS.md). Relatório da versão candidata:
[`relatorio-final.md`](relatorio-final.md).

**Concluído** = código e documentação no repositório. **Validado** = coberto por teste automatizado executado com
sucesso (local em Chromium e/ou CI em Chromium, Firefox e WebKit). Nada foi validado por pessoas, por leitor de tela
ou em produção.

## Estado do repositório

| Item | Valor |
|---|---|
| Repositório | https://github.com/miqueiaslandim/rota-das-redes |
| Branch | `claude/beta-evolution` (criada a partir de `aaac2e0`, 0.5.0-rc.2) |
| Não tocados | `main` (`d26cf7a`), `claude/evolution` (rc.2), branches do Codex, beta publicada, GitHub Pages |
| CI do último commit de código (`ad99981`) | verde: Node; Interface em Chromium, Firefox e WebKit; testes sobre o pacote beta servido com `_headers` |
| Branch temporária a apagar (mantenedor) | `claude/diag-ui2-repeticoes` (workflow de diagnóstico somente leitura) |

## Etapas

| Etapa | Situação | Commits |
|---|---|---|
| Revisão crítica, baseline, modelo de ameaças | concluída | `599e03b` |
| A1 Subnetting | concluída e validada | `40fbe02` |
| A2 Navegação, Início, trilhas, Ferramentas, Meu progresso | concluída e validada | Etapa A2 |
| A3 Cursos com filtros | concluída e validada | Etapa A3 |
| B Central: bancada, ícones, comentário único, rubrica 2, XP por diferença | concluída e validada; **ícones estilo EVE-NG pendentes** (backlog) | Etapa B |
| C/D Aparência, WCAG 2.2 (automatizado), Meu progresso, Conquistas, RDR | concluída e validada (automatizado); prévia do selo antes do download **não implementada** | Etapas C e D |
| D Guia de provas Cisco | concluída e validada (estrutura); valores conferidos em fontes oficiais em 02/12/2026 | Etapa D |
| E Ambientes, pacotes, fontes locais, cabeçalhos | concluída e validada; produção sem domínio validado | `929d35c`, `ad99981` |
| Segurança (relatório, adversariais, CSP) | concluída como auditoria automatizada/assistida por IA; **não é pentest** | `929d35c`, `06f4abb` |
| F Estudos futuros | só planejamento | `06f4abb` |
| Checkpoint para auditoria independente | este commit | — |

## Decisões técnicas principais

Registradas em `00-revisao-critica.md`. Resumo: menu agrupado sem quebrar rotas; rubrica 2 com sub-componentes
preservados (`r.componentes`); documentação medida por completude, nunca por palavra-chave; XP +5/+50 só pela
diferença (inclusive sobre chaves antigas); RDR recalculado das atividades, sem persistir "conquistado"; PDF
implementado e desligado (`pdf: false`); sem QR/hash enquanto não houver verificação; configuração por ambiente em
`js/config.js`; CSP estrita sem `unsafe-*` (estilos só via CSSOM); sem `upgrade-insecure-requests` (quebrava o WebKit
em `http://127.0.0.1`); sem HSTS até validar o HTTPS; fontes locais (OFL); topologia deixou de ser fixa na rolagem
(alvos encobertos, WCAG 2.5.8).

## Arquivos

Novos: `js/config.js`, `js/tema.js`, `js/rdr.js`, `js/icones.js`, `js/data-provas.js`, `css/fonts.css`, `fonts/`,
`tools/empacotar.js`, `tools/servir-pacote.py`, `tests/node/{subnetting,noc-v2,icones,rdr,empacotar,adversarial}.test.js`,
`tests/ui/{nav,conquistas,tema,csp}_test.py`, `docs/v0.6/*`, `docs/seguranca/relatorio-0.6.md`, `docs/infra/checklists.md`,
`docs/icones.md`, `docs/icones/catalogo.svg`, `docs/evidencias/*` (etapas, ambiente, capturas antes/depois).
Modificados: `index.html`, `css/style.css`, `js/app.js`, `js/view-noc.js`, `js/sim-session.js`, `js/topo.js`,
`js/view-recursos.js`, `js/data-recursos.js`, `js/data-quiz.js`, `js/trainer.js`, `js/data-trilha.js`, testes de UI
existentes (ajustados à nova navegação, sem remover verificações — motivos em `docs/evidencias/etapa-a2.txt`),
`.github/workflows/test.yml`, `tools/empacotar-beta.sh` (agora chama o novo empacotador), `package.json` (0.6.0-rc.1),
README, ARCHITECTURE, TESTING, SECURITY, CHANGELOG. Removidos: nenhum arquivo.

## Testes executados (com resultado)

| Quando | O quê | Resultado |
|---|---|---|
| 02–03/12, local Chromium | 16 arquivos de UI no repositório | todos passaram |
| 03/12, local Chromium | 16 arquivos de UI no pacote beta descompactado e servido com `_headers` (build de `06f4abb`, ainda com `upgrade-insecure-requests`) | todos passaram |
| 03/12, local Chromium | 15 arquivos de UI no pacote de produção (o `beta_test` não se aplica) | todos passaram |
| 03/12, CI `ad99981` | Node; UI em Chromium, Firefox, WebKit; `csp_`, `ui_test`, `noc_test`, `conquistas` sobre o pacote beta com `_headers` | verde |
| 03/12, checkpoint | `node --check` em `js/` e `tools/`; `npm run test:node` | 22/22 |

## Testes NÃO executados neste checkpoint

- Suítes de UI completas sobre os pacotes reconstruídos em `ad99981` (só mudou `_headers`; o CI cobriu um subconjunto).
- Firefox e WebKit localmente (não instaláveis aqui; só no CI).
- Teste manual com leitor de tela; teste em dispositivos reais; teste do PDF no navegador (recurso desligado).
- Teste de UI específico de XP da Central com duas abas abertas (coberto só em Node + `persist_test`).
- Qualquer teste em produção, Cloudflare, DNS ou domínio (proibido/indisponível).

## Pacotes (gitignored, reprodutíveis com `node tools/empacotar.js`)

| Pacote | SHA-256 (build em `ad99981`) |
|---|---|
| `dist/rota-das-redes-beta-0.6.0-rc.1.zip` (`--url https://rota-das-redes-beta.pages.dev`) | `49ae601ac2dd761e036ee8d2ed06b284945384f0d351e55f93086dd60ea57d23` |
| `dist/rota-das-redes-producao-0.6.0-rc.1.zip` (sem `--url`) | `84b7bf95334042a50187115ac3cf63ab58079b7dbdb4cad04ec3fde86cdd65c9` |
| `dist/rota-das-redes-beta-0.5.0-rc.2.zip` (preservado) | `7ec86438fcec2eea396900d479b91c06e19ba38e545739527fbeb5ee559d0f07` |

## Prévia 0.6.0-rc.1

Artefato "Rota das Redes 0.6.0-rc.1 (prévia da beta)" (https://claude.ai/artifact/Mdq3hAua8adAP6VLepbRL3), 33
arquivos idênticos (SHA-256) aos do pacote beta; sem `fonts/` (binários de terceiros não publicados ali: a prévia usa
fontes do sistema) e sem `_headers`. A prévia da rc.2 (artefato anterior) foi mantida.

## Erros e vulnerabilidades conhecidos

Ver `docs/seguranca/relatorio-0.6.md` (S1–S10). Sem crítico/alto confirmado. Abertos: S2 (cabeçalhos só valem após
publicar), S3 (relato privado do GitHub desativado), S4 (progresso local adulterável — limite arquitetural), S5
(auto-ReDoS no `| include`), S7/S8 (domínio, HTTPS, DNSSEC e HSTS não validados), S9 (branch de diagnóstico).

## Riscos residuais

Selo RDR lido como certificado; notas antigas lidas com a rubrica nova; CSP em navegadores não testados; conteúdo
técnico sem revisão humana especializada; RDR-NT baseado em só três incidentes.

## Backlog registrado (não implementado)

1. **Ícones da topologia mais próximos dos equipamentos do EVE-NG**, com aparência profissional de laboratório de
   redes, de preferência SVGs próprios ou com licença compatível. Preservar integralmente o motor, o comportamento,
   os estados e as funcionalidades da topologia (hoje: `js/icones.js`, usado por `js/topo.js` e `js/view-noc.js`;
   testes em `tests/node/icones.test.js` e `tests/ui/noc_test.py`).
2. Prévia do selo na tela antes do download (tópico 25, passo 7).
3. Inventário consolidado de dependências e licenças (tópico 32).
4. Processo de resposta a incidentes e referências CWE/OWASP no relatório de segurança (tópico 64).
5. Demais itens do backlog em `relatorio-final.md`.

## Ponto exato de retomada

A implementação parou depois de `ad99981` (CI verde) e da redação de `relatorio-final.md`. Nada estava pela metade
no código. Próximo passo previsto: auditoria independente pelo Codex contra `MASTER_PLAN.md` usando
`MATRIZ_REQUISITOS.md`; depois, decisão do mantenedor sobre publicar a beta 0.6 e sobre os itens do backlog.

## Remediação após a auditoria independente

A branch `codex/v0.6-remediation` parte de `a1370d1`. Consulte o [checkpoint](remediation/CHECKPOINT.md) para retestes, commits e ponto de retomada.
