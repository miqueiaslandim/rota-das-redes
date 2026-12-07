# Backlog após as correções

O backlog preserva os IDs da auditoria anterior. As correções de código abaixo têm retestes locais vinculados em [Validação](VALIDACAO.md). Prioridade de atendimento e severidade técnica são registradas separadamente.

| Prioridade | Achado e próximo marco | Critério de aceite / efeito residual |
| --- | --- | --- |
| P1 | **PRIV-02/03** · Corrigido no recorte verificado. Consistência de reset e Replace e falhas de gravação. | Testes concorrentes com duas abas devem convergir sem ressurgimento. Quota e armazenamento bloqueado devem informar falha e conservar o estado confirmado. Conferir também migração e isolamento por origem. |
| P1 | **PRIV-01 / FUNC-01, FUNC-06 e FUNC-03** · Corrigido no recorte verificado. Integridade da nota/rubrica, recompensas simultâneas e domínio legado. | Conferir registros antigos, versão da nota vencedora, soma exata, não duplicação e f4. A nova régua pode mudar o progresso atual quando explicitada. |
| P1 | **FUNC-02/04/05 e PRIV-04** · Corrigido no recorte verificado. Atribuir mérito à tentativa e distinguir contorno, validação e atividade. | Retestar os três incidentes, RDR-NF/NP/AN/NT e PCAP vazio/repetido. Dados antigos agregados exigem interpretação explícita. O uso de evidência de navegador implica risco residual de adulteração local. |
| P1 | **SEC-01** · Corrigido no recorte verificado. Proteger a proveniência no workflow alternativo. O achado anterior era potencial, dependente de configuração. | Revisar eventos permitidos, SHA e permissões no diff. Conferir as condições efetivas quando houver homologação com o provedor. Nenhum teste público de exploração é necessário para validar as condições. |
| P1 | **Gate de homologação** · Retestar o SHA final e o ZIP descompactado. | Os bloqueadores confirmados, integridade de dados e distribuição precisam de fechamento verificável. Registrar motores executados e lacunas. |
| P2 | **NAVEG-01/02/03** · Corrigido no recorte verificado. Salto, foco e tabelas. | Retestar a sequência de teclado em dispositivos/navegadores previstos. A cobertura automatizada é parcial para WCAG 2.2 AA. |
| P2 | **SEC-04, LIC-01 e TEST-01** · Corrigido no recorte verificado. Composição do artefato; licença MIT e OFL; permissões reproduzíveis. | SHA estável nos cenários de build, respostas HTTP 200 para fontes e aviso de licença presente. Não confundir o perfil local com a implantação efetiva. |
| P2 | **SEC-03** · Validação estrutural corrigida. Validade estrutural, orçamento e recuperação PCAP. | Manter limites, leitura parcial informada e recuperação em formatos aceitos. Medir latência e cancelamento antes de prometer capacidade para arquivos grandes. |
| P2 | **PRIV-05/06** · Corrigido no recorte verificado. Transparência de cópias de recuperação, exportação e relatos voluntários. | Explicar escopo no app. Contexto opcional de comandos deve depender de decisão do usuário. Conferir comportamento do link de relato no navegador. |
| P2 | **TEST-02/03** · Corrigido no recorte verificado. Filtro vazio e falso positivo de status. | Runner indica ausência de execução e falhas de axe com descida de status até o job. Cobrir filtros que selecionam casos reais. |
| P2 | **Infraestrutura e conteúdo oficial** · Estado efetivo de DNS, TLS, cabeçalhos por origem, informações Cisco e benefícios. | Conferir em caminho de rede autorizado e datar a evidência. Configuração administrativa e publicação ficam com o mantenedor. |
| P3 | **SEC-02/05/06** · Pins de CI e política no pacote foram ajustados. Responsividade da busca/CLI, dependências de CI, política e canal de relato. | Avaliar desempenho defensivamente, manter dependências e Actions verificadas e definir canal privado acessível. Ver [resposta a incidentes](INCIDENTES.md). |
| P3 | **PRIV-07 e DOC-01** · Controle de emissão e limites tipográficos. | Preservar PDF público desligado. Qualquer habilitação posterior exige aprovação, teste de nome largo e Unicode e conferência do texto extraído. |
| P3 | **Ícones profissionais** · Aprovar proposta visual depois dos bloqueadores. | Usar SVG original ou com licença compatível e verificar legibilidade, temas e equivalência de interação/conectividade. Ver [proposta](PROPOSTA-ICONES.md). |
| P4 | **RDR Credentials** · Completar o estudo de viabilidade. | Modelagem de ameaça, custo, capacidade, política de sessão/identidade, governança de chaves, revogação e LGPD. Backend e serviços externos dependem de autorização própria. |

## Pós-lançamento (registrado na RC.6)

| Prioridade | Achado e próximo marco | Critério de aceite / efeito residual |
| --- | --- | --- |
| P3 | **RC6-BKL-01 · Rotação com quatro cópias de segurança** (apontado na revisão independente de 06/12/2026; registrado por decisão do mantenedor, sem correção na RC.6). Pela política D-16, a cópia criada no carregamento só entra na rotação depois da próxima gravação bem-sucedida; até lá podem existir 4 cópias (`MATRIZ-RC6.md`, D16-3). | Definir se o limite de 3 vale também nesse intervalo sem reintroduzir exclusão antes da operação concluída (D-16). Teste: carregar, não gravar, recarregar; contar as cópias gravadas. Efeito residual até lá: uma cópia a mais, por tempo limitado; nada é perdido. |

## Depois da 0.6.0 (registrado no encerramento de engenharia, 07/12/2026)

O escopo da 0.6.0 está congelado. Nada abaixo bloqueia o lançamento; tudo fica para versões futuras, por decisão do mantenedor.

| Prioridade | Item | Observação |
| --- | --- | --- |
| P3 | **CQL-02 e POL-03** (adiados em D-07) | Seguem como estavam no plano da RC.6. |
| P3 | **Duas abas respondendo antes da sincronização** (limite CON02-5) | Ficam duas tentativas abertas preservadas, sem perda; unificar exigiria regra nova de mesclagem. |
| P3 | **Workflow alternativo do GitHub Pages** (`deploy.yml`) | Não gera `security.txt` e o GitHub Pages não aplica `_headers`. Só importa se esse caminho voltar a ser usado; o caminho recomendado é o pacote do `empacotar.js` no Cloudflare Pages. |
| P4 | **rc.5 e rc.4 diante de tentativas `r2`** | Mostram o texto da `r1` numa tentativa `r2` aberta, mas recusam a resposta de forma explícita e não gravam. Afeta só quem voltar a uma versão antiga. |
| P4 | **Tempo esgotado histórico no `progress_storage_test.py`** | Um caso na E5; não se repetiu em 40 execuções no M5. Observar na CI. |
| P4 | **`pcap-cql01.test.js` procura o zsh só em `/usr/bin`** | No macOS ele fica em `/bin/zsh`. O roteiro de validação local cobre o zsh enquanto isso. |
