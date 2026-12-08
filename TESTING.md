# Testes

Tudo roda sem build. Os testes ficam em `tests/`.

## Rodar localmente

```bash
npm ci                      # só instala o axe-core
npm run test:node           # 22 arquivos: dados, lógica, PCAP, armazenamento, Central, roteiros, RDR, ícones, empacotamento, adversariais
python3 -m http.server 8000 &            # serve o site
pip install playwright==1.65.3 scapy==2.6.1 && playwright install chromium   # mesma versão do CI
python3 tests/run-ui.py     # 16 arquivos de interface (usa RR_URL, RR_BROWSER, RR_CHROME_PATH)
```

Quando um arquivo de interface falha, o `run-ui.py` lista **todas** as verificações que falharam (linhas `>>`) e depois as últimas 30 linhas da saída.

Variáveis do `run-ui.py`: `RR_URL` (padrão: o `index.html` local, via `file://`; o CI usa `http://127.0.0.1:8000/index.html`), `RR_BROWSER` (`chromium`, `firefox` ou `webkit`) e `RR_CHROME_PATH` (para usar um Chrome já instalado).

## O que cada grupo cobre

| Grupo | Arquivos | Cobre |
|---|---|---|
| Node | `tests/node/*.test.js` | dados do quiz/labs/trilha, subnetting, XP, PCAP (decodificação, achados, diagnóstico, sequência TCP), armazenamento (`store.test.js`), motor e terminal da Central (`sim-engine.test.js`), incidentes e avaliação (`noc.test.js`), retomada, modo avaliação, brechas da avaliação, fidelidade ao IOS e fuzz do terminal (`noc-consolidacao.test.js`), roteiros de laboratório atualizados e coerentes com o simulador (`roteiros.test.js`), gerador de prompts da Fixação Ativa nas 500 combinações de opções, validação e coerência estudo/avaliação (`fixacao.test.js`) |
| UI | `tests/ui/*_test.py` | navegação, quiz, labs, PCAP na tela, acessibilidade (axe-core), privacidade, persistência, Central de Operações (`noc_test.py`: fluxo completo; `noc2_test.py`: retomada após recarregar, modo avaliação, terminal e topologia ampliáveis, relato de erro sem requisições, apagar progresso; `beta_test.py`: selo beta, seção de opinião/relato, links preenchidos, sem requisições, em 320/375/1280 px; `metodo_test.py`: os dois métodos, o gerador de prompts com 100 combinações pela interface, campos vazios, cópia, nenhuma requisição e nada guardado, axe e celular) |
| Capturas sintéticas | `tests/gen/*.py` → `tests/fixtures/` | geradas por scapy, com gabarito (`expected.json`) fixado na construção |
| 0.6 | Node: `noc-v2`, `rdr`, `icones`, `empacotar`, `adversarial`, `subnetting`; UI: `nav_test` (rotas antigas, inválidas e com HTML, grupos, "continue de onde parou"), `conquistas_test` (RDR, selo, privacidade do nome), `tema_test`, `csp_test` | rubrica 2 e XP por diferença nos três incidentes, critérios RDR, ícones, pacotes por ambiente, entrada hostil; acessibilidade com regras WCAG 2.1 A e 2.2 AA nos temas claro, escuro e alto contraste |
| Reprodução de bugs | `tests/repro/` | scripts que apontam para qualquer versão do site (`RR_URL`) para comparar antes/depois |

Evidências de antes/depois ficam em `docs/evidencias/`.

## Pacote da beta e links

- `node tools/empacotar.js beta|producao [--url https://...]` monta `dist/` com o site, as licenças MIT e OFL, a política de segurança, a configuração do ambiente e os metadados. O ZIP usa ordem, data e modo dos arquivos fixos com a mesma versão do compactador. Para conferir o artefato, extraia o ZIP em diretório novo, rode `sha256sum -c` sobre o manifesto a partir do diretório extraído e sirva com `python3 tools/servir-pacote.py <diretório-extraído> 8790`. Em outro terminal, use `RR_URL=http://127.0.0.1:8790/ RR_REQUIRE_HEADERS=1 python3 tests/run-ui.py csp_`. O teste valida a CSP efetiva. Os testes que injetam axe usam bypass de CSP para a instrumentação.
- `python3 tools/verificar-links.py --saida links.md` confere todos os links externos (precisa de internet; no GitHub, rode o workflow manual **Links**). Classifica em OK, REDIRECIONA, BLOQUEADO, INSTÁVEL e QUEBRADO; só QUEBRADO falha. Com `--navegador` (Playwright), os bloqueados e quebrados são abertos de novo num Chromium antes do veredito.

## CI

`.github/workflows/test.yml` roda em todo push para `main` e `claude/**` e em pull requests: Node 22 e a interface em Chromium, Firefox e WebKit, primeiro sobre o repositório e depois sobre o pacote beta servido com os cabeçalhos (CSP). Teste com falha deixa o check vermelho.

`.github/workflows/deploy.yml` prepara o site somente após testes bem-sucedidos de um push à `main` do próprio repositório, com `PAGES_VIA_ACTIONS=true`. A montagem verifica se a ponta atual da `main` corresponde ao SHA testado e usa o mesmo inventário de ativos e licenças dos ZIPs. A etapa de publicação usa o ambiente `github-pages` e recebe apenas o artefato montado, sem checkout ou execução de código do projeto. Enquanto a variável de opt-in estiver ausente, a publicação legada continua conforme as configurações do repositório.

### Configurações que dependem do mantenedor

Não dá para fazer por código. Nada disso foi alterado:

1. **Pages via Actions:** Settings > Pages > Source = *GitHub Actions*, depois criar a variável de repositório `PAGES_VIA_ACTIONS` = `true` (Settings > Secrets and variables > Actions > Variables). Faça os dois juntos; só o primeiro tira o site do ar até o próximo deploy.
2. **Proteção da `main`:** Settings > Branches > regra para `main` exigindo os checks `Node (dados, logica, PCAP)` e `Interface (chromium|firefox|webkit)` antes do merge.
3. **Relato privado de vulnerabilidade:** Settings > Code security > *Private vulnerability reporting*. Em 02/12/2026 estava desativado (API do GitHub). Em 06/12/2026, a página Security pública já mostrava *Report a vulnerability*, e o `SECURITY.md` e o `security.txt` passaram a indicá-lo como canal preferencial. Falta o mantenedor confirmar, com login, que o formulário abre e que as notificações chegam.

## Limites conhecidos da validação

- **Gabarito do PCAP = gerador.** As capturas sintéticas provam que o analisador acerta o que o gerador construiu. Não foram comparadas com o TShark (indisponível no ambiente de desenvolvimento). Comparar com `tshark -Y tcp.analysis.*` é um próximo passo.
- **Firefox e WebKit** só rodam no CI; localmente só o Chromium foi executado.
- **Laboratórios** (comandos e topologias) não foram validados em simulador. Isso será feito em conjunto com o mantenedor.
- **Central de Operações:** as saídas simuladas seguem a documentação pública da Cisco, mas não foram comparadas com equipamento real ou CML. O gabarito dos testes é o próprio cenário. Os roteiros para essa comparação ficam em `docs/roteiros/` (gerados por `node tools/roteiro-simulador.js`; `--check` confere se estão atualizados).
- **Memória do navegador** com capturas muito grandes (acima de 100 MB) não foi medida.
- **XP em duas abas ao mesmo tempo:** a mesclagem usa o maior valor, nunca a soma. Se duas abas ganham XP diferente no mesmo instante, o total pode ficar abaixo da soma. Isso evita duplicar XP e é uma escolha deliberada.
- `navigator.storage.persist()` é só um pedido ao navegador, não garantia. Por isso o app oferece exportar o progresso.
