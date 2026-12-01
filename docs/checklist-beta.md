# Checklist para disponibilizar a versão beta

Escopo: publicar a Central de Operações (e as Fases 0 a 2 já aprovadas) como **beta** para estudantes e profissionais. Nada aqui foi executado na `main`; cada item depende de decisão ou ação do mantenedor quando indicado.

Legenda: ✅ feito e verificado nesta branch · ⏳ pendente · 👤 depende do mantenedor.

## 1. Qualidade e testes

- ✅ Testes Node: 15 arquivos verdes (`npm run test:node`), incluindo retomada, modo avaliação, brechas da avaliação, fidelidade e fuzz do terminal (6000 linhas aleatórias por incidente, sem exceção, com retomada idêntica depois).
- ✅ Testes de interface no Chromium: 10 arquivos verdes localmente (`python3 tests/run-ui.py`).
- ✅ Testes de interface no Firefox e no WebKit (só rodam no CI): verdes no commit `234b3b5` (run 46631905850), junto com Chromium e Node. Conferir de novo no último commit antes da beta.
- ⏳ Teste intermitente do Firefox (`ui2_test.py`, pendência 9 da estabilização): investigar ou registrar como conhecido antes de exigir o check na `main`.
- ✅ Roteiros de laboratório coerentes com o simulador (`tests/node/roteiros.test.js`).
- ⏳ 👤 Rodada dos três roteiros em IOS real (CML, EVE-NG ou GNS3) e registro no modelo de resultado. Divergências viram issue e teste antes da correção.

## 2. Conteúdo técnico

- ✅ Revisão técnica com fontes e nível de confiança (`docs/central-validacao-tecnica.md`).
- ⏳ 👤 Leitura do gabarito (`docs/central-gabarito.md`) e dos três relatórios por alguém com experiência de operação, além de mim.
- ⏳ Decidir o que fazer com os itens de nível C depois da rodada em laboratório (corrigir, documentar como limite ou manter).
- ✅ Nenhum dado real: empresas fictícias, endereços de documentação (RFC 5737) e faixas privadas, ASNs privados (teste automático nos roteiros).

## 3. Privacidade e segurança

- ✅ Nada é enviado pela página: teste de privacidade do analisador com o navegador offline e teste do relato de erro sem requisições externas.
- ✅ Atendimentos em andamento ficam só no navegador (`rota-das-redes:noc:atendimentos`); "Apagar meu progresso" também os apaga.
- ✅ Relato de erro: texto revisável antes de sair, sem anotações do aluno; contexto do chamado é opcional.
- ⏳ 👤 Ativar *Private vulnerability reporting* (citado em `SECURITY.md`).
- ⏳ 👤 Criar os rótulos de triagem no GitHub (sugestão: `erro-tecnico`, `conteudo`, `uso`, `sugestao`, `central`) e conferir os modelos em `.github/ISSUE_TEMPLATE/`.

## 4. Acessibilidade e dispositivos

- ✅ axe-core sem violações nos estados novos (desktop e celular, claro e escuro).
- ✅ Teclado: Esc, foco na linha de comando ao expandir, foco devolvido ao fechar o diálogo.
- ⏳ 👤 Teste com leitor de tela real (NVDA no Windows, VoiceOver no iPhone ou Mac) no atendimento e no relatório.
- ⏳ Teste manual em um Android e um iPhone reais (teclado virtual com o terminal expandido).

## 5. Experiência de uso

- ✅ Avaliação heurística pelos três perfis, com correções (`docs/central-ux-perfis.md`).
- ⏳ 👤 Teste curto com 3 a 5 pessoas de cada perfil (tarefas e métricas na seção 4 daquele documento). Critério sugerido para a beta: ninguém trava sem conseguir atender o primeiro chamado no modo treino.

## 6. Publicação

- ⏳ 👤 Aprovação desta branch e merge na `main` (nada foi mesclado).
- ⏳ 👤 GitHub Pages via Actions (`TESTING.md`, "Configurações que dependem do mantenedor", item 1) ou manter a publicação direta da branch.
- ⏳ 👤 Proteção da `main` exigindo os checks de Node e de interface nos três navegadores.
- ⏳ Marcar a Central como "beta" na interface (hoje o README diz "em avaliação, não publicada"): um selo discreto na aba e o link para relatar erros.
- ⏳ Versão: sugerir `v0.5.0-beta` (tag) e uma entrada no CHANGELOG com a data de publicação.

## 7. Volta atrás (rollback)

- ✅ O mecanismo de volta da Fase 1 continua (espelho v1 do progresso); progresso sem o campo `noc` abre normalmente (teste de armazenamento).
- ✅ A versão publicada hoje (`d26cf7a`) abre, sem erros, um navegador com progresso da Central (campo `noc`, atendimento em andamento) e mostra o mesmo XP; voltando à versão nova, o atendimento em andamento e o resultado do chamado continuam lá (verificação manual automatizada, registrada em `docs/evidencias/central-consolidacao.txt`). Não coberto nessa verificação: a versão antiga ganhando XP novo nesse meio-tempo (é o caso tratado pelo espelho v1 da Fase 1).
- ✅ Os atendimentos em andamento ficam em chaves separadas; uma versão sem a Central não as lê.
- ⏳ 👤 Procedimento: se a beta tiver problema grave, publicar de novo o commit anterior da `main` (`d26cf7a`, tag `baseline-d26cf7a`) e abrir issue com o ocorrido.

## 8. Depois da publicação

- ⏳ Acompanhar as issues da primeira semana (prazo sugerido de resposta: 3 dias úteis) e priorizar erros técnicos confirmados.
- ⏳ Sem telemetria: medir só pelo que as pessoas relatam e pelos testes com usuários.
