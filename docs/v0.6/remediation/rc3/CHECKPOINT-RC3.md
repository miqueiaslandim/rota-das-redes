# Checkpoint técnico 0.6.0-rc.3 (Etapa A)

Data: 05/12/2026. Branch `claude/v0.6-rc3`, criada a partir de `ae05359130467302d2ec1a4a29a35713f23a6936`. Autorrevisão: Claude implementou e verificou estas correções, o que não equivale a auditoria independente.

## SHAs

| Papel | SHA |
|---|---|
| Base auditada | `ae05359130467302d2ec1a4a29a35713f23a6936` (código = `b131bb4`) |
| Versão 0.6.0-rc.3 (último conteúdo empacotado) | `11aa44473e488e776983329562ecf79409f5567a` |
| SHA testado da Etapa A (rc.3 + ajuste de teste) | `62595e34919de7279ed715f7f768916b4b834b57` |
| Commits documentais posteriores | ver `git log 62595e3..` (somente `docs/`) |

## Commits (separados por responsabilidade)

| Commit | Conteúdo |
|---|---|
| `8b72f61` | diagnóstico temporário do WebKit (workflow e script, só nesta branch) |
| `a9f0c72` | QG-01/02: Playwright 1.65.3, pré-condição de ambiente no `privacy_test`, diagnóstico e evidências |
| `7ef6469` | remove o diagnóstico temporário |
| `003ec37` | QG-05: validade do `security.txt` derivada do commit de lançamento, mais testes |
| `2fbe930` | QG-06: textos de privacidade sem afirmações absolutas; relato privado segue pendente |
| `de1cd9c` | QG-07: XP anunciado só depois de gravado; aviso de atividade descartada; teste de duas abas |
| `ff14cfc` | QG-04: selo DEV no desenvolvimento; `beta_test` também sobre o pacote beta |
| `81d6b30` | corrige o nome acessível do selo DEV (WCAG 2.5.3, apontado pelo axe) |
| `11aa444` | versão 0.6.0-rc.3 |
| `62595e3` | `ui2_test` aguarda a confirmação do XP (corrida do CI, sem mudar asserções) |

## Diagnóstico WebKit

**Causa demonstrada.** O WebKit 26.5 do Playwright 1.62.0, com `set_offline(True)`, falha em toda leitura de Blob, inclusive no código anterior à remediação. A aplicação não é a causa, e não houve vazamento. Detalhes e matriz em [DIAGNOSTICO-WEBKIT.md](DIAGNOSTICO-WEBKIT.md). Correção: Playwright 1.65.3, versão das últimas rodadas verdes.

## Arquivos modificados (ae05359..62595e3, sem docs)

- `.github/workflows/test.yml`: Playwright 1.65.3; `beta_test` sobre o pacote beta.
- `.github/workflows/links.yml`: Playwright 1.65.3.
- `deploy.yml`: **não alterado**.
- `TESTING.md`, `CHANGELOG.md`, `SECURITY.md`, `package.json`, `package-lock.json`.
- `js/app.js`: XP confirmado, selo DEV, texto de privacidade, versão.
- `js/config.js`, `js/pcap.js`, `js/view-pcap.js`: comentários e textos.
- `css/style.css`: `.xpgain.void`.
- `tools/empacotar.js`: `Expires` determinístico e bloqueio de pacote expirado.
- Testes: `tests/node/empacotar.test.js` (4 testes novos); `tests/ui/privacy_test.py` (pré-condição); `tests/ui/ui2_test.py` (privacidade, espera da confirmação); `tests/ui/beta_test.py` (rótulo por ambiente); `tests/ui/xp_feedback_test.py` (novo).

Nenhum teste foi removido. Nenhuma asserção foi afrouxada. Nenhum timeout foi aumentado.

## Resultados

| Verificação | Onde | Resultado |
|---|---|---|
| Node | local `11aa444` | 28/28 |
| UI Chromium | local `11aa444` | 22/22 (`evidencias/ui-chromium-local-11aa444.log`) |
| UI no CI, run 47532362912 (`11aa444`) | Node ✅, Firefox ✅, WebKit ✅, Chromium ❌ | `ui2_test` leu a etiqueta antes da confirmação; corrigido em `62595e3` |
| UI no CI, SHA `62595e3` | três motores | ver VALIDACAO.md, seção rc.3 |
| Red/green QG-07 | local | 2 falhas antes (`+12 XP` para atividade descartada; sem aviso) → 11/11 depois |
| Red/green QG-05 | local | 3 falhas com o empacotador antigo → 15/15 |
| Red/green QG-01 | CI | `privacy_test` falha com 1.62.0 → passa com 1.65.3 (mesmo código) |
| Pacotes extraídos com `_headers` | local, Chromium | beta: 13 arquivos de UI ✅; produção: 5 ✅ (`beta_test` não se aplica à produção) |
| Perfis | local | dev = DEV; beta = BETA, `noindex`; produção sem selo, `index, follow`, canonical institucional |
| Migração 0.5.0-rc.2 → rc.3 (produção) | local | 17/17 (`evidencias/jornadas-migracao-rc3.log`) |
| Sem Web Locks (recorte) | local, Chromium | 20/20 rodadas convergiram (80 XP, lab1 e lab2) |
| Segredos (gitleaks) | pacotes extraídos | nenhum |
| Reprodutibilidade | umask 022 e 077 | hashes idênticos (abaixo) |

## Pacotes (conteúdo de `11aa444`; reconstruídos localmente para revisão, não aprovados para publicação)

| Pacote | SHA-256 | Arquivos | Expires |
|---|---|---|---|
| `rota-das-redes-beta-0.6.0-rc.3.zip` (`--url https://rota-das-redes-beta.pages.dev`) | `5bd36092f0dd54dfdcc3fb6ff64ab90d0069ba327805402bda60fdf3d24942f0` | 47 | 2027-10-31 |
| `rota-das-redes-producao-0.6.0-rc.3.zip` (`--url https://rotadasredes.com.br`) | `e47b6b2eaefcd81f4bd7556e8757a14ad51742fa092215587700485275ce7ba8` | 49 | 2027-10-31 |

Os manifestos (`.sha256`) estão em `evidencias/`. A produção com sufixo `-rc` emite aviso e não serve como versão oficial.

## Pendências

- **Mantenedor:** relato privado do GitHub (consulta de 05/12/2026: `enabled:false`); depois, apontar `SECURITY.md` e `security.txt` para ele (QG-06).
- **Mantenedor:** Safari real (macOS ou iOS) para PCAP, Central e progresso.
- **Infraestrutura** (05 do relatório de auditoria): associação do domínio, DNSSEC e HSTS graduais.
- O `Content-Type` efetivo do `security.txt` (RFC 9116 pede `text/plain; charset=utf-8`) só pode ser verificado no host publicado.

## Riscos residuais

- O WebKit do Playwright não é o Safari.
- Sem Web Locks não há exclusão mútua entre processos. O recorte de 20 rodadas no Chromium não demonstra ausência de corrida.
- Durante a confirmação do XP, a etiqueta mostra "registrando XP…" por alguns milissegundos.
- Com falha de quota, o XP fica creditado na sessão e o aviso de gravação aparece. Ele será gravado na próxima ação bem-sucedida da mesma geração.

## Parecer Quality Gate (Etapa A)

Ver VALIDACAO.md, seção rc.3. O parecer só vale para o SHA cujo CI ficou verde nos três motores.

## Retomada

```
git fetch origin && git switch claude/v0.6-rc3
node tests/ensure-fixtures.js && npm ci --ignore-scripts && npm run test:node
python3 -m http.server 8000 & RR_URL=http://127.0.0.1:8000/index.html python3 tests/run-ui.py
```
Próximo marco: Etapa B (desafio final RDR v1.2, candidata rc.4), na mesma branch.
