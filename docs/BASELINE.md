# Linha de base e auditoria independente

## Revisão auditada

A revisão de referência é `d26cf7aed699f20fe013f4e9648f42f9270f1dd9`. O checkout `work` estava limpo. O HEAD remoto e `refs/heads/main` apontavam para o mesmo SHA conforme `git ls-remote --symref origin HEAD refs/heads/main`. A entrega usa a branch experimental `codex/next-gen`. A cópia original usada nos testes locais veio de `git archive`. A tentativa de leitura do GitHub Pages recebeu HTTP 403 do proxy do ambiente, então a comparação usa o código de `main` servido localmente. [Revisão de referência](https://github.com/miqueiaslandim/rota-das-redes/tree/d26cf7aed699f20fe013f4e9648f42f9270f1dd9)

- `5ea2534` introduziu a trilha e as ferramentas iniciais, em coautoria com Claude.
- `d26cf7a` adicionou a aba Método, o temporizador de foco, os estilos correspondentes e o título «Rota das Redes». O histórico registra a mesma coautoria. [Última alteração original](https://github.com/miqueiaslandim/rota-das-redes/commit/d26cf7aed699f20fe013f4e9648f42f9270f1dd9)
- O inventário original contém 23 arquivos. Os documentos versionados eram `README.md` e a licença MIT. A busca por auditorias, ROADMAP, CHANGELOG, AGENTS, configuração de CI e suítes versionadas retornou zero arquivos nesses grupos. As observações sobre a auditoria anterior vieram do enunciado.

## Inventário funcional

| Área | Escopo observado |
| --- | --- |
| Trilha | Fundamentos (8 estações), CCNA (10), ENCOR (10) e Especialista (8). Planos por estação, recursos oficiais e progresso automático por atividades |
| Treinar | Seis ferramentas. Exercícios de subnetting, calculadoras IPv4 e IPv6, VLSM, quiz de 106 perguntas com explicações e teste de nivelamento, 11 tickets de múltipla escolha |
| Labs | Dez laboratórios com checkpoints, dez topologias SVG e alternativa textual |
| Recursos | Nove cursos na base, canais e podcasts, simuladores e ferramentas, referências oficiais CCIE |
| Comandos | Sessenta comandos consultáveis por categoria e busca |
| PCAP | Capturas PCAP e PCAPNG, exemplo sintético local, estatísticas, achados heurísticos, hipóteses, filtros para conferência e relatório |
| Método | Técnicas, semana-modelo, temporizador com pausa e reinício |
| Sobre | Orientação de uso e autoria |
| Progresso | XP, níveis, medalhas, histórico de acertos, treino, laboratórios e tickets persistidos no navegador |

O site estático carrega `index.html`, um CSS e 17 scripts JavaScript. `app.js` concentra navegação por hash, estado, utilitários de DOM e várias telas. `view-*.js` recebe um contexto para renderizar as telas separadas. `data-*.js` carrega o conteúdo. `net.js`, `trainer.js`, `progress.js`, `gamify.js`, `topo.js` e `pcap.js` têm funções testáveis fora do navegador. O JavaScript é entregue diretamente, com ordem explícita de scripts e sem etapa de build. [Estrutura original](https://github.com/miqueiaslandim/rota-das-redes/tree/d26cf7aed699f20fe013f4e9648f42f9270f1dd9)

## Critérios comparativos

Os critérios foram registrados antes da implementação. Resultados de navegador e temporização valem para a configuração executada.

| Dimensão | Medida |
| --- | --- |
| Preservação | Comparar as oito rotas por hash, subabas, contagem dos itens versionados e fluxos de treino, labs, método e PCAP |
| Persistência | Repetir dados sintéticos inválidos, legado válido e escritas em duas abas. Validar restauração, integridade do valor anterior e comportamento de rollback |
| Precisão | Verificar comandos e estados contra documentação de protocolo e plataforma. Testar sintomas, diagnósticos alternativos, mudança, desfazer e validação dos cenários |
| PCAP | Comparar reordenação pura, retransmissão observável, duplicação e lacunas ainda abertas em capturas sintéticas. Examinar contagens e os diagnósticos acionados |
| Responsividade | Rodar nas mesmas dimensões desktop e celular. Medir overflow de documento e conferir controles, topologia e terminal |
| Acessibilidade | Exercitar teclado, foco, nomes acessíveis e estados anunciados. Registrar o alcance da ferramenta automatizada e os casos manuais |
| Desempenho e memória | Comparar bytes locais, requisições, mediana de carregamento e heap JavaScript nas mesmas condições. Registrar a duração da análise de uma captura sintética comum |
| Privacidade | Inspecionar recursos de terceiros e requests ao importar o PCAP. Repetir análise após colocar o navegador offline com os recursos carregados |
| Testes e manutenção | Inventariar as suítes executáveis, casos de regressão, pontos de integração e dependências. Informar percentual de cobertura apenas se instrumentado |
| Aprendizado | Conferir se o estudante distingue evidência, hipótese e validação. Verificar se os incidentes permitem corrigir, confirmar, documentar e receber avaliação |

## Evidências da versão original

- **Testes disponíveis.** Zero suítes versionadas. `node --check` passou em 17 de 17 scripts com Node v24.22.3. Asserções auxiliares aprovadas no snapshot testaram conversão IPv4, rejeição de octeto inválido, compressão IPv6, resposta de treino, chave de XP e geometria dos dez SVGs com `Topo.validate`.
- **Navegação.** Chromium 156.0.8078.79, com viewport de 1440 × 950 e 390 × 844, abriu oito de oito rotas em cada tamanho, sem exceção JavaScript no perfil novo. O documento registrou 0 px de overflow horizontal nas rotas iniciais. Foram acionadas as seis subabas de treino e as quatro de Recursos. Os controles Iniciar, Pausar e Reiniciar do temporizador estavam disponíveis e a transição de Iniciar para Pausar e o reinício foram exercitados.
- **Acessibilidade.** O site tem link de atalho ao conteúdo, estilos de foco, estados semânticos em controles, regiões roláveis focáveis e respeito à preferência por movimento reduzido na animação de recompensa. Enter sobre PCAP no menu mudou de rota e o foco caiu em `BODY`. As subabas de Treinar e Recursos declaram semântica de tabs e a revisão do código encontrou handlers de clique, sem navegação pelas setas. O axe-core 4.11.1 apontou quatro etiquetas com contraste insuficiente em Recursos no tema claro. Leitores de tela e navegação completa por teclado ficam para validação específica.
- **Privacidade.** Importação de PCAP clássico sintético e análise da amostra integrada passaram em Chromium com o navegador offline após a primeira carga. Foram observadas zero requisições em ambos os fluxos. O arquivo entra via `File.arrayBuffer()`. O HTML original requisita fontes do Google na primeira carga online e possui fallbacks locais. As fontes foram bloqueadas nos testes comparativos. Links externos são acionados pelo visitante.
- **Tempo e memória.** A primeira coleta exploratória mediu a Trilha e a amostra integrada de PCAP em Chromium, via HTTP em loopback e com fontes externas bloqueadas. A comparação utiliza a rodada intercalada abaixo, com a mesma configuração para as duas versões.

Para repetir as verificações de navegação e privacidade no snapshot original, instale as dependências de teste da branch experimental e rode o modo de referência.

```bash
npm ci
npx playwright install chromium
baseline_dir="$(mktemp -d)"
git archive d26cf7aed699f20fe013f4e9648f42f9270f1dd9 | tar -x -C "$baseline_dir"
RR_BASELINE_ROOT="$baseline_dir" npm run test:browser
```

## Achados confirmados

| Achado | Evidência | Prioridade |
| --- | --- | --- |
| Progresso corrompido sobrescrito | Em perfil sintético, `rota-das-redes:v1` com JSON incompleto foi substituído por novo estado com `pcapN:1` ao analisar a amostra. `app.js` marca falha na leitura, mas sempre tenta gravar em `save()` | Alta |
| Campos internos inválidos quebram telas | `trainer:null`, `gm.badges:null` e `quiz.best:null` são JSON válido e causam TypeError em Treinar, Trilha e Quiz. A mesclagem é rasa | Alta |
| Uma aba pode apagar atividade da outra | Com duas abas abertas antes da primeira ação, analisar a amostra uma vez em cada uma persistiu `pcapN:1`. Cada aba gravou seu próprio snapshot | Alta |
| Recuperação ausente | A leitura do código e a navegação original encontraram apenas leitura e escrita de `localStorage`, sem exportação/restauração nem formato de backup versionado | Alta |
| Reordenação confundida com retransmissão e perda | Em onze pacotes sintéticos com cinco lacunas posteriormente preenchidas, a versão original contou cinco retransmissões, cinco lacunas e sugeriu perda com confiança alta. `pcap.js` compara sequências com o maior fim visto, acumula saltos e usa esses sinais correlacionados no diagnóstico | Alta |
| Window Full e túneis | O analisador reconhece Zero Window, mas carece de rastreamento de janela escalada para Window Full. Identifica o protocolo externo GRE e não decapsula o tráfego interno. A busca por VXLAN ou as portas usuais no parser identificou ausência de decodificação específica | Média |
| Domínio com pouca evidência | Oito estações aparecem dominadas com apenas dois ou três acertos (`c5`, `c10`, `e1`, `e5`, `e9`, `x1`, `x5`, `x7`). A regra de 80% pondera somente atividades aplicáveis e `Math.min(6, pool.length)` trata pools pequenos como completos | Média |
| Viés no tamanho das alternativas | Em 35 de 106 perguntas a resposta correta é estritamente a mais longa e em mais 16 empata entre as mais longas. Escolher a opção mais longa com desempate aleatório renderia 38,8% de acertos esperados nesse banco, contra 25% na escolha uniforme. O quiz embaralha a posição, preservando o comprimento | Média |
| Validação contínua ausente | O histórico original contém zero suítes, fixtures e workflows de integração contínua | Média |
| Foco perdido na troca de seção | A navegação recria os botões em `renderNav()` após a troca de hash e o elemento ativo deixa o menu | Média |

A inspeção de segurança e privacidade cobriu as entradas desta entrega, a persistência e o caminho local do PCAP. O utilitário principal monta conteúdo textual com `createTextNode` e preserva o isolamento de links externos com `noopener noreferrer` nas rotas inspecionadas. O PCAP lê até 100 MiB em memória antes de processar em fatias na thread principal. O pico de memória com capturas grandes e a tolerância a arquivos malformados em todo o parser ficam para medições próprias. TShark estava indisponível no ambiente.

Na leitura técnica por amostragem, há material diretamente aproveitável nos três protocolos da Central, como uso de uma sessão iBGP estabelecida com next-hop inalcançável (`q312`) e distinção entre vizinhança OSPF e adjacência (`q206`). Alguns enunciados pedem qualificadores. A comparação de MED depende, por padrão, do AS externo vizinho e da configuração da implementação (`q311`, `q401`). A explicação de incompatibilidade de timers e área em `q308` pede alinhamento com a verificação do Hello antes de entrar no estado de vizinhança. A auditoria de todos os links, comandos, blueprints e versões de plataforma permanece pendente. [BGP Best Path da Cisco](https://www.cisco.com/c/en/us/support/docs/ip/border-gateway-protocol-bgp/13753-25.html) · [RFC 2328](https://www.rfc-editor.org/rfc/rfc2328#section-10.5)

## Comparação com a entrega experimental

| Critério | Original | Experimental |
| --- | --- | --- |
| Navegação e acervo | Oito rotas, 36 estações, 106 perguntas, dez labs e 11 tickets | Mesmas rotas e acervo verificados. A Central acrescenta a rota `#noc` |
| Exercício de troubleshooting | Tickets de múltipla escolha com evidência já apresentada e labs guiados com checkpoints | Os tickets e labs continuam disponíveis. Três incidentes usam estado compartilhado para terminal, topologia, configuração, verificação e relatório do atendimento |
| Armazenamento legado e recuperação | Escrita direta em `rota-das-redes:v1`, sem recuperação integrada | Mesma chave e formato persistido compatível. Validação estrutural, proteção de dados anteriores, exportação versionada e restauração explícita |
| Conflito de abas | Duas análises em abas previamente abertas produziram apenas um incremento persistido | Aba sem rascunho adota a gravação recebida. Divergência detectada preserva o rascunho exportável e impede sobrescrita automática. A API `localStorage` ainda permite concorrência no intervalo entre a leitura de conferência e a gravação |
| PCAP reordenado | 5 retransmissões, 5 lacunas, diagnóstico de perda com confiança alta | 0 retransmissões, 0 lacunas abertas e 5 preenchimentos tardios para a mesma captura de 11 pacotes. Duplicatas idênticas e faixas sobrepostas têm indicadores separados |
| Privacidade do PCAP | Arquivo e amostra processados offline após a carga com 0 requisições observadas | Mesmo resultado nos dois fluxos |
| Teclado | Enter no menu acionava a rota e o foco caía em `BODY` | Enter mantém o foco no controle ativo da navegação. Os testes de navegador também verificam atalho para conteúdo e histórico do terminal. As áreas adicionadas passaram no recorte de regras do axe-core |
| Contraste automatizado | Quatro etiquetas com contraste insuficiente em Recursos | Zero violações reportadas pelo axe nas nove rotas em estado inicial. A regra usa a cor de texto já definida para contraste com o fundo |
| Experiência em celular | Oito seções originais a 390 × 844 sem overflow horizontal do documento | Oito seções preservadas nas mesmas dimensões. A Central também foi exercitada em desktop e em 375 × 960, com screenshots da fila e do terminal |
| Testes | Zero suítes ou CI versionados. Três testes de navegador auxiliares passaram no snapshot | Testes unitários de protocolos simulados, progresso e PCAP. Nove casos de navegador passaram no Chromium do ambiente. Workflow GitHub Actions incluído |
| Manutenção | HTML/CSS/JS estáticos e vários módulos extraíveis | Módulos de apresentação, motor e cenários independentes para o NOC. A aplicação continua estática. Playwright e axe-core são dependências de desenvolvimento |

Os dados de origem já tinham uma trilha, um banco de questões e ferramentas com cobertura educacional mais ampla que os três cenários do NOC. O ponto forte da entrega experimental é a investigação guiada por estado observável nesses três recortes. A versão original também transfere menos bytes na abertura no cenário medido. Comparações de precisão e cobertura representam apenas os cenários e fixtures exercitados. A revisão da avaliação de domínio e do viés nas perguntas, Window Full e decapsulação de GRE/VXLAN permanecem no roadmap.

### Desempenho e memória na abertura

Foram executados nove contextos novos por versão, após uma rodada de aquecimento, alternando a ordem de abertura. Chromium headless 156.0.8078.79, viewport 1440 × 900, servidor HTTP local sem compressão, recursos externos bloqueados. As medidas abaixo referem-se à carga inicial da Trilha. O total de recursos conta HTML, CSS e JS locais com status 200.

| Medida | Original | Experimental |
| --- | ---: | ---: |
| Recursos locais | 19 | 23 |
| Corpo das respostas | 471.049 B | 552.236 B |
| Transferência com cabeçalhos | 476.749 B | 559.136 B |
| DOMContentLoaded, mediana (mín.–máx.) | 524 ms (431–905) | 639 ms (487–1.124) |
| Evento load, mediana (mín.–máx.) | 525 ms (431–905) | 639 ms (487–1.124) |
| Heap JavaScript logo após a carga | 2.395.156 B | 2.470.972 B |
| Heap JavaScript após coleta forçada | 1.799.252 B | 1.839.128 B |

O HTML, CSS e JavaScript da primeira carga ganharam 81.187 bytes (+17,2%). O heap após coleta cresceu cerca de 40 kB (+2,2%). A mediana de DOMContentLoaded foi 115 ms maior no ambiente de teste e as faixas se sobrepõem. As medidas de tempo variam com a carga da máquina e com o cache. O heap corresponde a objetos JavaScript observados pelo Chrome DevTools Protocol, sem medir memória total do processo, pico de PCAP ou experiência de campo. O axe-core 4.11.1 verificou regras WCAG 2.0 e 2.1 A/AA habilitadas nas telas iniciais de desktop, além de verificações pontuais no fluxo da Central e em Dados de estudo. Esses resultados registram as verificações executadas, que cobrem apenas parte dos critérios de acessibilidade. A cobertura automatizada foi registrada por fluxos e fixtures, sem instrumentação percentual de linhas ou branches.

O pacote final tem 553.091 bytes no mesmo conjunto de 23 arquivos estáticos de carga inicial, após o ajuste do limite de memória do analisador. Os tempos e medidas de heap da tabela correspondem à revisão medida imediatamente antes desse ajuste.
