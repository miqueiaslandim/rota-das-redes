# Relatório de testes — versão candidata 0.5.0-rc.1

Código do site: commit `fb2961d` (branch `claude/evolution`). Saídas completas em [`docs/evidencias/beta-rc1.txt`](../evidencias/beta-rc1.txt). Este relatório traz só resultados obtidos de fato; o que não foi testado está na seção 6.

## 1. Resumo

| Item | Resultado |
|---|---|
| Testes de lógica (Node) | 15 de 15 arquivos verdes |
| Testes de interface, Chromium local | 10 de 10 arquivos verdes |
| CI do commit `fb2961d` (run 46645988305) | Node, Chromium, Firefox e WebKit verdes |
| Repetições no CI, `fb2961d` (run 46645992630) | 30 execuções por navegador (ui2 ×10, noc ×5, noc2 ×5, ui5 ×5, ui ×5), **0 falhas** nos três navegadores |
| Falha intermitente "do Firefox" | Causa encontrada e corrigida no teste; não era do navegador |
| Testes exploratórios | 6 defeitos achados e corrigidos (seção 4); nenhum erro de página ou de console |
| Prévia × commit | 26 de 26 arquivos do site idênticos (sha256) ao commit `fb2961d` |
| Verificação pulada | Colar várias linhas no terminal: não verificável por script no Firefox (seção 6) |

## 2. Testes automatizados

**Node** (por arquivo): diag 25/25, expect 22/22, game 8/8, net 14 grupos, noc-consolidacao 38/38, noc 34/34, pcap 20 grupos, progress 32/32, recursos 5/5, roteiros 9/9, sample (contagens conferidas), sim-engine 22/22, store 80/80, tcpseq 22/22, topo 3/3.

**Interface** (Chromium local): axe3, noc2 (55 verificações), noc (40), persist, privacy, ui2 (86), ui3 (31), ui4 (33), ui5 (26), ui (45): todos verdes.

**CI, commit `fb2961d`:** os quatro jobs verdes. No Firefox o teste de colar aparece como **SKIP** (seção 6).

## 3. Falha intermitente do `ui2_test.py`

**Sintoma registrado:** no Firefox, run 46587823327 (commit `43c2fed`), 78 de 81 verificações; as três que falharam não apareciam no log, porque o `run-ui.py` só mostrava as últimas 30 linhas.

**Investigação:**

1. Rodei o teste repetidamente no **Chromium**: falhou 1 vez em 12 e, numa versão instrumentada (registro de XP e avisos ao longo do tempo), 3 vezes em 18. Sempre as mesmas três verificações: "exemplo não dá XP", "upload real +30 XP" e "segundo upload não repete XP". **Não dependia do navegador.**
2. O registro mostrou que, ao analisar a captura de exemplo, aparecia o aviso "Estação dominada: Serviços essenciais (+30 XP)".
3. Causa: a estação "Serviços essenciais" mede quiz e "captura analisada", e o próprio site diz que "a captura de exemplo também vale". O teste começa com um quiz de perguntas **sorteadas**; quando o sorteio deixava essa estação a um passo dos 80%, a captura de exemplo a completava e rendia o bônus de 30 XP da estação. O teste esperava XP igual.
4. O site faz o que promete: o exemplo não dá o XP de captura (+30) nem conta para a medalha. Quem estava errado era o teste.

**Correção (sem mascarar):** o teste passou a conferir a regra exata (o exemplo não gera a chave de XP de captura e qualquer XP extra é explicado por uma estação que acabou de ser dominada); um cenário determinístico reproduz o caso (estação em 75% + exemplo = +30 só da estação). O `run-ui.py` agora lista todas as verificações que falharam.

**Confirmação:** 15 repetições do `ui2_test.py` em cada navegador no CI depois da correção (run 46640059983) e mais 10 por navegador na versão candidata (run 46645992630), todas verdes.

## 4. Testes exploratórios

**Como foram feitos:** scripts de navegador (Playwright, Chromium) percorrendo todas as abas em quatro tamanhos de tela (1366, 768, 390 e 320 px; claro e escuro), com registro de erros de página e de console, rolagem lateral, elementos fora da tela e axe-core; e roteiros manuais com entradas de borda em cada ferramenta. O CI completou a cobertura em Firefox e WebKit.

**Defeitos encontrados e corrigidos:**

| # | Defeito | Gravidade | Como apareceu | Correção e teste de regressão |
|---|---|---|---|---|
| D1 | No celular, a barra de abas escondia a aba atual (por exemplo, em Sobre ou PCAP) e não havia sinal de que existiam mais abas | Média (navegação) | Varredura em 390 e 320 px | A aba atual sempre aparece; a borda esmaece onde há abas escondidas. `noc2_test.py`, verificação "aba atual visível" |
| D2 | O cronômetro de foco do Método zerava ao ir para outra aba do site; e, como contava um segundo por disparo do intervalo, atrasaria com a página em segundo plano (este segundo ponto não foi medido) | Média | Exploração: iniciar, ir à Trilha, voltar | Contagem pelo relógio do sistema; o estado sobrevive à navegação. `ui5_test.py` |
| D3 | Campos de IPv6 recusavam "endereço/prefixo"; a mensagem não dizia que o prefixo vem do seletor | Baixa | Entradas de borda | Aceitam a notação; mensagem explica. `ui_test.py` |
| D4 | Colar várias linhas no terminal da Central juntava tudo numa linha (problema para quem cola blocos de configuração) | Média | Exploração da Central | Cada linha vira um comando; a última, sem quebra, fica digitada. `noc2_test.py` (Chromium e WebKit) |
| D5 | Linhas `!` (comentário no IOS, comuns em configurações coladas) davam "% Invalid input" | Baixa | Mesmo teste | Tratadas como comentário. `noc2_test.py` |
| D6 | Ordem de títulos na aba Recursos (h1 → h3), apontada pelo axe | Baixa (acessibilidade) | Varredura com axe | Título de seção para leitores de tela |

Mais dois ajustes vieram do CI do Firefox na versão `b140e3c`: o cronômetro, atualizado uma vez por segundo, às vezes mostrava um segundo a mais (1 falha em 5 execuções); passou a atualizar quatro vezes por segundo. E o teste de colar falhou nas 5 execuções do Firefox (ver seção 6).

**Conferido sem defeito:** calculadora IPv4 com /0, /31, /32, máscara não contígua, octeto inválido e espaços; EUI-64 em três formatos de MAC; busca de comandos com caracteres especiais; PCAP com arquivo vazio, arquivo de texto, captura de 3 MB, troca de aba no meio da análise e um segundo arquivo durante a análise do primeiro; teste de nivelamento até o fim; abrir estação pelo teclado; baixar o progresso; Central com comando de 400 caracteres, linha vazia, `?` em vários níveis, Tab, `do` no modo de configuração, troca entre treino e avaliação com atendimentos nos dois modos, "Recomeçar" com confirmação e Enter num equipamento da topologia.

**Observações sem correção nesta versão (não bloqueiam):**

- `logout` no terminal não encerra a sessão simulada (o prompt continua).
- Endereço IPv6 com zona (`fe80::1%eth0`) é recusado como inválido.
- A busca de Comandos não entende abreviações (`sh ip ro` não acha `show ip route`).

## 5. Prévia × commit

A prévia publicada (versão `1796128792-fe08` do artefato) tem os mesmos 26 arquivos do site do commit `fb2961d`, idênticos byte a byte (sha256 conferido arquivo por arquivo); nenhum arquivo a mais nem a menos. Os commits posteriores a `fb2961d` só mudam documentação.

## 6. O que não foi testado

- **Colar várias linhas no Firefox:** o Firefox não entrega dados num evento de colar criado por script, então o teste é pulado e avisado ("SKIP") nesse navegador. No Chromium e no WebKit o teste roda e passa. **Conferir à mão no Firefox:** copiar duas linhas de comando e colar no terminal da Central.
- **Firefox e WebKit locais:** só no CI (o ambiente de desenvolvimento não baixa esses navegadores).
- **Celulares e tablets físicos**, **leitores de tela reais** (NVDA, VoiceOver) e **IOS real**: não testados.
- **Pessoas reais:** nenhuma sessão com usuários foi feita. O protocolo e os instrumentos estão prontos em `avaliacao-educacional.md`.
