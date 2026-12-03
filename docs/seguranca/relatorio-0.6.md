# Relatório de segurança — Rota das Redes 0.6.0-rc.1

Data: 02–03/12/2026 · Branch `claude/beta-evolution` · Base: `aaac2e0` (0.5.0-rc.2)

## Natureza desta avaliação

Auditoria **automatizada e assistida por IA**, feita sobre o código-fonte, os pacotes gerados e a beta publicada
(somente leitura). **Não é pentest independente** e não substitui um. Nenhum teste destrutivo foi feito contra
produção ou serviços de terceiros; nada foi alterado em Cloudflare, Registro.br, DNS, GitHub Pages ou nas
configurações do repositório. Todos os dados de teste são sintéticos (nomes fictícios).

A plataforma **não** é 100% segura, invulnerável, impossível de manipular ou imune a fraudes. O modelo de
ameaças está em [`modelo-de-ameacas.md`](modelo-de-ameacas.md).

## Ferramentas e cobertura

| Verificação | Ferramenta | Resultado |
|---|---|---|
| Segredos no histórico do branch (40 commits) e na árvore | gitleaks 8.21.2 (`git` e `dir`, saída redigida) | nenhum segredo encontrado |
| Dependências | `npm audit` (única dependência: axe-core, só para testes) | 0 vulnerabilidades |
| Análise estática | semgrep 1.188 com regras abertas `javascript/browser`, `javascript/lang` e `generic/secrets` (repositório semgrep-rules) | 23 achados, todos triados (abaixo) |
| Sinks perigosos de DOM | busca por `innerHTML`, `insertAdjacentHTML`, `document.write`, `eval`, `new Function` | nenhum uso |
| CSP e cabeçalhos do pacote | `tests/ui/csp_test.py` sobre o pacote servido com `_headers` (`tools/servir-pacote.py`) | nenhuma violação; nenhum pedido a outro domínio |
| Entrada hostil | `tests/node/adversarial.test.js` (backup adulterado, protótipo, XP e registros forjados, 500 capturas PCAP aleatórias) | todos passam |
| Privacidade do nome no selo | `tests/ui/conquistas_test.py` | não aparece em armazenamento, URL, console, rede, arquivo ou backup |
| Privacidade do PCAP e do gerador de prompts | `privacy_test.py`, `metodo_test.py` (já existentes) | passam |

Limite: os testes provam o comportamento nos caminhos exercitados. Não são prova formal de ausência de falhas.

## Achados

Severidade: **Crítica**, **Alta**, **Média**, **Baixa**, **Informativa**. Nenhum achado crítico ou alto foi confirmado.

| # | Achado | Severidade | Situação |
|---|---|---|---|
| S1 | A página carregava fontes do Google (fonts.googleapis.com / gstatic.com): cada visita revelava IP e navegador a um terceiro, contrariando "nada sai do navegador". | Média | **Corrigido**: fontes hospedadas no próprio site (OFL 1.1). Teste confirma zero pedidos externos. |
| S2 | A beta publicada não envia CSP nem outros cabeçalhos de proteção (observado em 02/12/2026: só `x-robots-tag: noindex` e `nosniff`). | Média | **Mitigado no pacote 0.6**: `_headers` com CSP estrita (`default-src 'none'`, `script-src 'self'`, sem `unsafe-inline`/`unsafe-eval`), `frame-ancestors 'none'`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, COOP e CORP. Só vale depois que o mantenedor publicar o novo pacote. |
| S3 | O `SECURITY.md` mandava usar "Report a vulnerability", mas o relato privado de vulnerabilidades está **desativado** no repositório (API do GitHub: `enabled: false`). | Média | **Documentação corrigida**; recomendação ao mantenedor: ativar em *Settings › Code security › Private vulnerability reporting*. Até lá, o `security.txt` aponta para uma issue pedindo contato, sem detalhes. |
| S4 | Progresso, XP, resultados da Central e elegibilidade RDR ficam no navegador e podem ser alterados por quem controla o navegador (DevTools ou backup editado; a soma de verificação do backup detecta corrupção, não autentica). | Baixa (limite arquitetural) | **Aceito e comunicado**: RDR é "reconhecimento educacional local, sem verificação independente"; elegibilidade recalculada das atividades; XP sozinho não basta. Verificação real exigiria backend (fora do escopo; ver estudos futuros). |
| S5 | O filtro `\| include <regex>` do terminal da Central compila a expressão digitada (possível ReDoS). | Baixa | **Aceito**: afeta só a aba da própria pessoa, entrada limitada a 300 caracteres, texto filtrado pequeno; fiel ao IOS. |
| S6 | `setPath` (sessão da Central) não bloqueava chaves de protótipo. Os caminhos vêm de diferenças de configuração internas. | Baixa | **Corrigido** (defesa em profundidade) e testado. |
| S7 | Domínio `rotadasredes.com.br` ainda delegado ao DNS do Registro.br (não ao Cloudflare), sem DS (DNSSEC inativo) e sem resolução A/AAAA/www/beta. | Informativa | **Pendente do mantenedor.** HTTPS, DNSSEC, WAF e domínio público **não estão validados**. Evidência: `docs/evidencias/ambiente-2026-12-02.txt`. |
| S8 | Sem HSTS. | Informativa | **Intencional**: habilitar só depois de validar o HTTPS de todos os nomes afetados; nunca `includeSubDomains`/`preload` sem essa verificação. |
| S9 | Branch temporária `claude/diag-ui2-repeticoes` com workflow de diagnóstico (somente leitura) ainda existe no repositório. | Informativa | **Ação do mantenedor**: apagar a branch. |
| S10 | Links externos (formulário, GitHub, LinkedIn, cursos) são abertos pela própria pessoa, com `rel="noopener noreferrer"`. | Informativa | Conferido em teste; nada é enviado automaticamente. |

## Triagem da análise estática (semgrep)

| Regra | Onde | Conclusão |
|---|---|---|
| `detect-non-literal-fs-filename`, `path-join-resolve-traversal` (15) | `tools/empacotar.js`, `tools/roteiro-simulador.js` | Ferramentas locais do mantenedor, entradas da linha de comando dele; não vão para o site. Falso positivo no contexto. |
| `unsafe-dynamic-method` | `js/app.js` (`VIEWS[ui.tab]()`) | `ui.tab` passa por lista fechada (`ROUTE_RE` + `hasOwnProperty`). Falso positivo; coberto por `nav_test.py` (rotas com HTML, `__proto__`, `constructor`). |
| `detect-non-literal-regexp` (2) | `js/sim-cli.js` | É o S5. |
| `prototype-pollution-loop` | `js/sim-session.js` (`setPath`) | É o S6, corrigido. |
| `no-stringify-keys` (3) | `js/view-noc.js` | `JSON.stringify` usado como assinatura para redesenho; sem impacto de segurança. |

## Dados pessoais

- Não há cadastro, login, telemetria, cookies, analytics nem banco de dados remoto.
- O nome opcional do selo existe só na memória da página enquanto ela está aberta.
- O progresso fica no `localStorage` do navegador; o backup é baixado pela própria pessoa.
- A hospedagem (Cloudflare Pages) pode registrar dados técnicos de acesso (IP, navegador), como qualquer site; isso está dito em Sobre › Seus dados.

## Recomendações ao mantenedor (por prioridade)

1. Ativar o relato privado de vulnerabilidades no GitHub (S3).
2. Publicar o pacote 0.6 só depois de revisar, para que os cabeçalhos (S2) passem a valer na beta.
3. Concluir a delegação do domínio ao Cloudflare e validar HTTPS e DNSSEC antes de qualquer HSTS (S7, S8) — ver `docs/infra/checklists.md`.
4. Apagar a branch temporária de diagnóstico (S9).
5. Proteger a `main` (revisão obrigatória, checks obrigatórios) e as contas (2FA com chave física ou app) — checklist em `docs/infra/checklists.md`.
