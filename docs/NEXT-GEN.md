# Rota das Redes Next Generation · primeira entrega

Branch `codex/next-gen`, baseada em `d26cf7aed699f20fe013f4e9648f42f9270f1dd9`. O inventário, os critérios comparativos e os casos reproduzidos estão na [auditoria da versão original](BASELINE.md).

## Central de Operações

A fila apresenta severidade, alertas e impacto de três incidentes sintéticos. O estudante consulta os equipamentos, registra uma hipótese, muda a configuração simulada e valida estado e conectividade. A resolução abre após a validação ou depois de registrar duas evidências e uma hipótese. A avaliação registra o uso da resolução antes da validação. O relatório é gerado no navegador.

| Incidente | Estado simulado | Evidência de recuperação |
| --- | --- | --- |
| INC-101 · OSPF | Hello e Dead divergentes no enlace broadcast em área 0. Os endereços do enlace continuam acessíveis | Vizinho em `FULL` e ICMP no endereço de teste do serviço |
| INC-102 · VLAN | A VLAN 20 está presente nas portas de acesso e ausente da lista permitida em uma ponta do trunk | VLANs 10 e 20 permitidas e ping entre SVIs da VLAN 20 |
| INC-103 · BGP | Sessão iBGP estabelecida, com rota recebida que mantém um next-hop externo inalcançável | Rota instalada no CORE-1 e ICMP no destino anunciado |

`js/noc-scenarios.js` declara identidade, topologia, configuração inicial, hipóteses, referências e verificações. Cada cenário tem funções que derivam o estado da configuração, leem comandos de consulta e retornam alterações válidas. `js/noc-engine.js` aplica as regras de modo e mantém configuração, evidências, validações, histórico para desfazer e resultado da avaliação. Configuração, estados da topologia, outputs e validação consultam o mesmo estado. `js/view-noc.js` entrega a rota `#noc` via `RR_VIEWS` e usa o renderizador DOM existente. `css/noc.css` usa a paleta, o modo escuro e a tipografia do projeto.

Para acrescentar um incidente, declare a topologia e as regras de transição em `js/noc-scenarios.js` e inclua testes para estado inicial, hipóteses, degradação, validação e reversão em `tests/noc-engine.test.mjs`. A simulação adota um subconjunto de Cisco IOS/IOS XE e convergência imediata. Os comandos aceitos e as junções da topologia são os documentados para cada cenário. O atendimento fica em memória até recarregar a página. Baixe o relatório para guardar o registro.

## Estabilização

| Caso reproduzido na versão original | Tratamento experimental |
| --- | --- |
| JSON truncado sobrescrito na primeira gravação | Corrupção mantém o dado bruto. O estudante pode exportar o original, restaurar um backup validado ou confirmar uma redefinição. |
| Campos internos nulos derrubavam Treinar, Quiz ou Trilha | Validação e preenchimento de campos ausentes antes de renderizar. Um valor inválido mantém a cópia original disponível. |
| Abas abertas com cópias desatualizadas apagavam atividade | A cópia de uma aba limpa acompanha o armazenamento. Escritas que detectam uma cópia mais recente são recusadas. O rascunho pode ser exportado antes de recarregar. |
| Reordenação pura disparava retransmissão e perda | O PCAP acompanha lacunas de bytes por direção. Distingue preenchimentos tardios, sobreposições, quadros idênticos e lacunas abertas. A interpretação descreve hipóteses e limites da captura. |
| Navegação por teclado deixava o foco no `BODY` | O menu mantém os elementos e o foco ao trocar de rota. O atalho ao conteúdo preserva a seção aberta. |
| Quatro rótulos de aviso em Recursos tinham contraste insuficiente | O texto passou a usar o tom de aviso previsto pela paleta para leitura. |

O backup usa um envelope JSON versionado e aceita o formato legado validado. O valor gravado em `rota-das-redes:v1` segue o esquema direto que a versão original lê. A verificação antes e depois da escrita detecta divergências observáveis. `localStorage` não oferece uma operação atômica de comparação e escrita entre processos. Para rollback, exporte o backup primeiro e mantenha uma cópia do JSON original quando houver corrupção. Rodar a revisão original em outra porta ou perfil isola os dados dos dois ambientes.

## Arquivos

| Área | Arquivos alterados ou criados |
| --- | --- |
| Aplicação | `index.html`, `js/app.js`, `css/style.css` |
| Central | `js/noc-engine.js`, `js/noc-scenarios.js`, `js/view-noc.js`, `css/noc.css` |
| Persistência | `js/progress.js` |
| PCAP | `js/pcap.js`, `js/view-pcap.js` |
| Verificação | `tests/noc-engine.test.mjs`, `tests/pcap.test.mjs`, `tests/progress.test.mjs`, `tests/browser.test.mjs`, `package.json`, `package-lock.json`, `.github/workflows/checks.yml` |
| Documentação | `README.md`, `AGENTS.md`, `ROADMAP.md`, `docs/BASELINE.md`, `docs/NEXT-GEN.md` |

## Execução

```bash
git switch codex/next-gen
python3 -m http.server 8000 --bind 127.0.0.1
```

Abra `http://localhost:8000/#noc`. Para comparar com a versão original em paralelo, use outro checkout da revisão de referência e outra porta. O armazenamento é isolado pela origem.

A cópia ZIP funciona após descompactar. Para usar o histórico Git do pacote `.bundle`, execute `git clone -b codex/next-gen rota-das-redes-next-gen.bundle rota-das-redes` e sirva o checkout.

```bash
npm ci
npm test
npx playwright install chromium
npm run test:browser
```

As dependências npm são de verificação. O site não tem etapa de build.

## Verificação da entrega

| Verificação | Resultado nesta execução |
| --- | --- |
| Versão de referência, `RR_BASELINE_ROOT=… CHROMIUM_PATH=/usr/bin/chromium npm run test:browser` | 3 casos aprovados. Oito rotas em dois viewports e PCAP sintético offline. Os 6 casos exclusivos da versão experimental ficaram fora da execução. |
| Versão experimental, `npm test` | 30 casos aprovados. Nove do motor da Central, doze de TCP e nove de persistência. |
| Versão experimental, `CHROMIUM_PATH=/usr/bin/chromium npm run test:browser` | 9 casos aprovados no Chromium 156.0.8078.79. Inclui rotas originais em 1440 e 390 px, os três incidentes com desfazer e reiniciar, teclado, axe, corrupção, backup e abas concorrentes. |
| Privacidade do PCAP | A importação e a geração de relatório de um PCAP sintético funcionaram com o navegador offline após a carga. Zero requisições durante o teste. |
| Firefox e WebKit | O download dos executáveis Playwright recebeu HTTP 403 nas origens disponíveis no ambiente. O workflow prevê os dois navegadores na matriz, pendentes de execução. |
| CI e homologação | Workflow versionado. A execução no GitHub e a revisão do mantenedor estão pendentes. |

Os artefatos visuais capturam a fila e o terminal em desktop, um incidente validado, a fila em celular e o terminal em celular. A [comparação medida com a versão original](BASELINE.md#comparação-com-a-entrega-experimental) registra ocorrências, desempenho, memória e limitações de medição.

## Limites e próximas versões

- O PCAP infere sinais a partir da perspectiva da captura. Capturas assimétricas, truncadas ou incompletas limitam a interpretação. Window Full com escala de janela, decapsulamento GRE/VXLAN e validação comparativa com TShark seguem abertos.
- A indicação de domínio e o viés de comprimento das alternativas foram medidos na versão original. As mudanças pedagógicas nesses fluxos ficam para uma revisão de conteúdo e critérios.
- A avaliação da Central mede os passos executados na sessão. O critério de relatório verifica preenchimento, e a qualidade da escrita depende da revisão do estudante ou de um instrutor.
- O carregamento inicial online conserva as fontes opcionais do Google com fallback. A análise de PCAP continua disponível offline com a página carregada.

As próximas etapas estão no [roadmap priorizado](../ROADMAP.md).
