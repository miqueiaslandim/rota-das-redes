# Pendências da versão candidata 0.5.0-rc.1: o que bloqueia e o que não bloqueia

## Critério

Uma pendência **bloqueia** quando pode causar, para quem usa o site: perda ou corrupção de progresso; tela que não funciona; vazamento de dados; conteúdo técnico errado apresentado como certo, sem aviso; ou uma publicação que não dá para desfazer. O resto é **não bloqueante**: melhora, limite já declarado na tela, ou algo que a própria beta existe para medir.

Como a publicação tem duas fases (`publicacao-e-rollback.md`), a tabela diz o que bloqueia cada uma:

- **Fase A:** beta fechada na prévia, só com participantes convidados.
- **Fase B:** beta aberta na `main`.

## Bloqueantes

| # | Pendência | Bloqueia | Situação | O que fazer |
|---|---|---|---|---|
| B1 | Confirmar que o link da prévia abre sem login, numa janela anônima | Fase A | Aberta (depende de você) | Abrir o link e conferir antes de enviar aos participantes; senão, usar a alternativa do repositório separado |
| B2 | Formulário de feedback criado (Google Forms ou Tally) e testado | Fase A | Aberta (depende de você) | Copiar as perguntas de `formulario-feedback.md`; não coletar e-mail |
| B3 | Proteção da `main` (ruleset com os 4 checks) | Fase B | Aberta (depende de você) | `github-configuracao.md`, item 3 |
| B4 | Publicação só com testes verdes (Pages por Actions) **ou** decisão explícita de continuar publicando direto da branch | Fase B | Aberta (depende de você) | `github-configuracao.md`, item 4 |
| B5 | Resultado da fase A lido e defeitos graves corrigidos | Fase B | Aguardando a fase A | Protocolo em `avaliacao-educacional.md` |
| B6 | Aprovação do merge | Fase B | Aguardando você | — |

Nenhum defeito técnico conhecido está bloqueando hoje. Os defeitos achados nesta rodada foram corrigidos e cobertos por teste (ver `relatorio-testes-rc1.md`).

## Não bloqueantes

### Resolvidas nesta rodada

| Pendência | Como foi resolvida |
|---|---|
| Falha intermitente "do Firefox" (`ui2_test.py`) | Causa encontrada: não dependia de navegador. A captura de exemplo pode completar uma estação e render o bônus dela, e o teste exigia XP igual. Teste corrigido para conferir a regra exata e um cenário determinístico; 25 repetições verdes em cada navegador no CI (15 + 10). |
| Cronômetro mostrava um segundo a mais às vezes (Firefox, 1 em 5) | Atualização 4 vezes por segundo; 5 repetições verdes por navegador no CI. |
| Barra de abas no celular escondia a aba atual e não indicava que havia mais abas | A aba atual sempre aparece; a borda esmaece quando há abas escondidas. |
| Cronômetro do Método zerava ao trocar de aba do site | Contagem pelo relógio do sistema, sobrevive à navegação e ao navegador em segundo plano. |
| Campos de IPv6 recusavam "endereço/prefixo" | Aceitam a notação comum; mensagens explicam o que fazer. |
| Colar várias linhas no terminal juntava tudo numa linha | Cada linha vira um comando, como num console; `!` é comentário, como no IOS. |
| Título fora de ordem na aba Recursos (leitor de tela) | Título de seção acrescentado. |

### Abertas

| Pendência | Por que não bloqueia | Quando tratar |
|---|---|---|
| Colar várias linhas no terminal, no Firefox | Funciona e é testado no Chromium e no WebKit; no Firefox o teste automático não consegue simular a colagem (aparece como SKIP) | Conferir à mão durante a fase A |
| Validação dos incidentes em IOS real | Os limites da simulação estão na tela; nada é declarado como validado. Roteiros e guia prontos | Antes da versão 1.0; idealmente durante a fase A |
| Validação dos 10 laboratórios em simulador | Os laboratórios são roteiros de estudo para o aluno montar no próprio simulador, não simulação do site | Antes da 1.0 |
| Leitor de tela real (NVDA, VoiceOver) | axe-core sem violações e navegação por teclado testada; falta o teste humano | Recomendável antes da fase B |
| Celulares reais (Android e iPhone) | Testes automatizados em 390 e 320 px, claro e escuro | Durante a fase A |
| XP ganho ao mesmo tempo em duas abas (mesclagem pelo maior valor) | Escolha deliberada para nunca duplicar XP; não perde progresso de estações | Só se aparecer caso real |
| Gravações concorrentes com a mesma revisão de armazenamento | Raro; a mesclagem é idempotente | Só se aparecer caso real |
| Falha ao gravar o espelho v1 (cota cheia) na volta atrás | Cenário raro; há cópias de segurança e exportação | Antes da 1.0 |
| Analisador de PCAP comparado com o TShark | O analisador se declara heurístico e mostra o filtro para conferir no Wireshark | Depois da beta |
| Memória com capturas muito grandes | Limite de 100 MB declarado; 3 MB testados | Depois da beta |
| Aviso do GitHub Actions sobre Node 20 | Funciona hoje (forçado para Node 24) | Quando houver versões novas das actions |
| Avaliação de documentação e diagnóstico por palavra-chave | Heurística declarada no relatório; a beta vai medir se incomoda | Depois da fase A |
| Atendimento aberto em duas abas | A aba atrasada para de salvar e avisa | Só se aparecer caso real |
| `logout` no terminal não encerra a sessão simulada | Não afeta os incidentes | Quando houver oportunidade |
| Branch temporária `claude/diag-ui2-repeticoes` no GitHub | Não afeta nada; o ambiente não pode apagá-la | Você pode apagar (`github-configuracao.md`, item 6) |
| Modelos de issue só valem na `main` | Na fase A, o feedback vai pelo formulário externo | Automático no merge |
