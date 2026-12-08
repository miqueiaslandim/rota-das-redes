# Checklist de homologação

## Fonte e distribuição

- [ ] Confirmar a branch `codex/v0.6-remediation` e o SHA completo do build. Conferir a ancestralidade em `a1370d1` e o diff contra a origem, incluindo licença, alterações de dados e testes.
- [ ] Registrar o resultado de cada suite e o ambiente de execução. Uma seleção vazia, saída de erro com status zero ou bloqueio de navegador é uma lacuna de cobertura.
- [ ] Reconstruir beta e produção em diretórios vazios. Comparar hashes do ZIP em reconstruções com umasks diferentes. Conferir conteúdo, manifesto, versão e licenças MIT/OFL. Abrir os ZIPs em diretórios independentes.
- [ ] Servir os ZIPs extraídos aplicando seus cabeçalhos. Confirmar CSP, `noindex` da beta, identidade dos perfis, caminhos sob prefixo, fontes HTTP 200, ausência de código de teste/segredos e ausência de requisições externas inesperadas.
- [ ] Validar o artefato alternativo GitHub Pages localmente, com fontes e avisos de licença. Conferir origem e SHA do evento autorizado no workflow sem acioná-lo para publicar.

## Dados, aprendizado e privacidade

- [ ] Com duas abas, substituir pelo backup, salvar outra atividade, fechar e reabrir. Verificar que o progresso anterior não volta. Repetir após reset, com aba antiga e ordem inversa dos eventos.
- [ ] Simular falha de gravação, quota e acesso bloqueado. A operação falha claramente, o estado canônico anterior continua recuperável e sessões não são descartadas antes da confirmação.
- [ ] Importar backup inválido sem alteração do progresso. Importar backup válido da 0.5.0-rc.2, exportar de novo e conferir uma origem local diferente. Procedimento completo em [migração e rollback](MIGRACAO-ROLLBACK.md).
- [ ] Duas recompensas distintas convergem para a soma correta. A mesma recompensa converge uma vez. Exercitar XP legado, complemento por tentativa válida e reload sem ganho novo.
- [ ] Conferir histórico v1 e v2 com recarga, exportação e restauração. Nota e rubrica continuam vinculadas. Conferir f4 e demais estações comparando os mesmos fatos históricos. A interface explicita diferenças de critérios.
- [ ] Rodar OSPF, VLAN e BGP em treino e avaliação. Verificar caminhos corretos e alternativos, contorno, evidências, conservação dos comandos e critérios de XP.
- [ ] Testar RDR-NF, NP, AN e NT com atividades suficientes e insuficientes. A evidência de resolução e compreensão deve ser da mesma tentativa. XP sozinho não libera selo.
- [ ] Uma captura estruturalmente válida com zero pacotes é inspecionável e não gera recompensa. Repetir a mesma captura e confirmar a regra de repetição. Testar análise e exportação offline, sem requisição de dados.
- [ ] Verificar que o PDF público está desabilitado em ambos os perfis e que os reconhecimentos disponíveis são locais e sem validação independente.

## Navegação e aceite

- [ ] Exercitar Chromium, Firefox e WebKit quando disponíveis. Registrar versão, caminhos e indisponibilidades. Fazer a verificação manual com teclado, leitor de tela e zoom, quando disponível.
- [ ] Testar link de salto na rota atual, Tab, Shift+Tab, Enter, Escape e setas nos componentes que usam esse padrão. Conferir estabilidade do foco após navegação, fechar menu e trocar tema. Conferir tabelas e painéis pequenos sem rolagem lateral global.
- [ ] Rever os achados abertos pelo impacto real. Integridade dos dados, XP, elegibilidade e distribuição são condições do parecer. Documentar decisão explícita do mantenedor sobre riscos residuais.
- [ ] Conferir o plano mestre e a matriz por requisito. Decidir sobre submissão à homologação. A aprovação do mantenedor e eventual publicação são ações distintas.
