# Checkpoint 0.6.0-rc.5 — integridade das avaliações

Data: 05/12/2026. Branch `claude/v0.6-rc5-integrity`, criada a partir de `81e8830`. Autorrevisão: Claude implementou e verificou. A auditoria independente do Codex **não** está completa.

## SHAs

| Papel | SHA |
|---|---|
| Baseline (rc.4 documental / código) | `81e8830` / `700dd20` |
| **SHA testado (candidata rc.5)** | `500d250`. CI: [run 47554660821](https://github.com/miqueiaslandim/rota-das-redes/actions/runs/47554660821), com Node, Chromium, Firefox e WebKit verdes |
| Último conteúdo empacotado | `abbaabe` |
| SHA documental | o commit que contém este arquivo. Desde `500d250` só `docs/` mudou |

## Commits

| Commit | Conteúdo |
|---|---|
| `43cb63f` | P1: retenção da aprovação. P2: conflitos resolvidos por questão (`at`) |
| `b9d8c7a` | P3/P4: esquema de armazenamento 3; testes do armazenamento passam a usar o esquema atual |
| `c485926` | Testes de regressão: Node, cópias literais dos armazenamentos antigos e versões reais na mesma origem, também no CI |
| `4da9944` | Versão 0.6.0-rc.5 |
| `8092449` | `persist_test` passa a usar o esquema atual |
| `abbaabe` | P2b: sem Web Locks, identificador de gravação (`wid`) e regravação do que faltou |
| `500d250` | Testes do P2b (Node e cenário R7) |

## Resultados antes e depois

| Verificação | rc.4 (`700dd20`) | rc.5 (`500d250`) |
|---|---|---|
| Versões reais na mesma origem (`tests/integracao/versoes_reais.py`) | 17 falhas em 29 | 51/51, local e no CI nos três motores; também sobre o pacote de produção extraído |
| `integridade-rc5.test.js` (Node) | 23 falhas em 28 | 29/29 |
| Teste Node do P2b | falha com o código de `8092449` | passa |
| Sem Web Locks, 30 rodadas | `8092449`: 26/30 e 24/30 | 30/30 |
| Node completo | — | 30/30 |
| Interface Chromium (local) | — | 23/23 |
| Pacotes extraídos com `_headers` | — | beta: 11 ✅; produção: 6 ✅ |
| Perfis | — | dev: selo DEV. Beta: selo BETA, `noindex`. Produção: sem selo, `index, follow` |

## Pacotes

Reconstruídos para revisão local. Não publicados.

| Pacote | SHA-256 | Arquivos |
|---|---|---|
| `rota-das-redes-beta-0.6.0-rc.5.zip` (`--url https://rota-das-redes-beta.pages.dev`) | `f56a4bf461bcf8e19f2acdda9cf337cadb2a456d648f295250a832c06c03a535` | 48 |
| `rota-das-redes-producao-0.6.0-rc.5.zip` (`--url https://rotadasredes.com.br`) | `74f197f839f3c504398cb2bdd277c9b201c42792772ae0b4296c6e01c97eff4f` | 50 |

- Hashes idênticos sob umask 022 e 077; manifestos conferidos (cópias em `evidencias/`).
- `security.txt` com `Expires` 2027-10-31.
- gitleaks sem achados.
- Nenhuma dependência nova; os testes não entram no pacote.

## Pendências e riscos residuais

- **Beta 0.5:** "Apagar meu progresso" numa aba aberta antes da atualização ainda grava. A recuperação pela cópia "antes-de-apagar" foi verificada.
- **Rollback da aplicação:** deixa o progresso em somente leitura nas versões anteriores. Não há downgrade do formato, e não deve haver.
- **Sem Web Locks:** se uma aba for fechada antes de receber a gravação da outra, o que só ela tinha registrado se perde. Não há garantia absoluta.
- **Aprovações perdidas na rc.4** (pelo limite ou por versões antigas) só voltam por um backup que as contenha.
- **Ambiente:** o WebKit do Playwright não é o Safari; não houve teste em dispositivo real nem com leitor de tela.
- **Dependem do Codex ou do mantenedor:** revisão pedagógica, diversificação do banco, RDR-NT às cegas e propostas visuais.

## Retomada

```
git fetch origin && git switch claude/v0.6-rc5-integrity
npm ci --ignore-scripts && node tests/ensure-fixtures.js && npm run test:node
python3 -m http.server 8000 & RR_URL=http://127.0.0.1:8000/index.html python3 tests/run-ui.py
# versões reais lado a lado: ver o passo "Integridade entre versões na mesma origem" em .github/workflows/test.yml
```

Próximo passo: revisão independente proporcional do Codex sobre `500d250`.
