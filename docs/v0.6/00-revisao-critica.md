# 0.6.0 — Revisão crítica do plano mestre e da baseline

Data: 02/12/2026. Autor: Claude (assistente), para decisão do mantenedor.
Este documento é a base das etapas seguintes. Decisões marcadas **(D)** foram tomadas dentro da autorização
de "baixo risco dentro do escopo"; as marcadas **(A)** dependem de aprovação do mantenedor.

## 1. Baseline confirmada no repositório

| Item | Esperado | Encontrado |
|---|---|---|
| Beta publicada | `aaac2e0` em `claude/evolution` | `claude/evolution` = `aaac2e036c…` |
| `main` | `d26cf7a` | `d26cf7aed6…` (inalterada) |
| Branch do Codex | não tocar | `codex/next-gen` = `8a9dfb5…` (inalterada) |
| Branch de trabalho | `claude/beta-evolution` | criada a partir de `aaac2e0` |
| Branch temporária | apagada pelo mantenedor | `claude/diag-ui2-repeticoes` **ainda existe** (o ambiente daqui não consegue apagar) |
| Suíte da baseline | verde | Node 16/16; interface: ver `docs/evidencias/baseline-0.6.txt` |

O que **não** foi possível confirmar daqui: conteúdo servido em `rota-das-redes-beta.pages.dev` e o estado do
domínio (DNS, DNSSEC, HTTPS). A rede deste ambiente só alcança registros de pacotes e o GitHub; a conferência é
feita por um job de leitura no GitHub Actions (seção 9) e o resultado entra como evidência, sem alterar nada.

## 2. Arquitetura atual e componentes reutilizáveis

SPA estática, sem build, ~9,4 mil linhas. Pontos fortes que já atendem parte do plano:

- **DOM seguro**: nenhum `innerHTML`, `eval`, `document.write`, `postMessage` ou script inline (busca no código).
  Tudo passa por `h()`/`textContent`. Base boa para CSP sem `unsafe-inline` em scripts.
- **Progresso** (`store.js`): esquema v2 com espelho v1, saneamento por campo, teto de 1 MB na importação,
  bloqueio de `__proto__`/`constructor`/`prototype`, limite de chaves, cópia antes de corrigir, mescla entre abas por "maior valor".
- **XP idempotente** (`gamify.onceKey`): cada recompensa tem chave única; recarregar ou repetir não duplica.
- **Central de Operações**: motor determinístico, sessão com registro de ações (retomada por reprodução),
  avaliação em 7 dimensões (100 pontos) que já usa o **estado real** do simulador (checagens de serviço, causa raiz e proteção,
  ablação de mudanças, validação pós-mudança). O XP da Central já é por chave e uma vez por incidente.
- **Progresso das estações** (`progress.js`) já é calculado a partir de atividades, não marcado à mão.
- **Calculadora** já trata /31 (RFC 3021) e /32 com observação.
- **Recursos** já têm campos de certificado e voucher com "não confirmado".
- **Trilha** já tem quatro linhas: Fundamentos (8 estações), CCNA (10), ENCOR (10), Especialista (8).

## 3. Feedback recebido x propostas do mantenedor

Recebido da comunidade (comentários espontâneos; **não** são métricas de uso): elogios gerais; quiz e explicações
das respostas (uma pessoa compartilhou 9/12); interesse na Central. Oportunidades apontadas: precisão do subnetting,
trilhas por nível/certificação, organização, menos poluição visual, guia de provas Cisco, área de progresso,
área de conquistas, badges compartilháveis, acessibilidade, temas (claro, escuro, alto contraste), topologia ao lado da CLI.

Propostas do mantenedor: cursos gratuitos organizados, atendimento mais simples, avaliação automática, XP,
ícones profissionais, identidade RDR, certificados educacionais, segurança, privacidade, integridade acadêmica,
prevenção de fraude, ambientes separados, estudo de credenciais verificáveis.

Os 354 integrantes do grupo não são usuários contados. Não há métrica de uso (não existe telemetria, por desenho).

## 4. Ambiguidades, contradições e decisões

| # | Ponto | Decisão |
|---|---|---|
| 1 | "Reorganizar" × "preservar rotas, links e identificadores" | **(D)** Agrupar as abas no menu (Início, Trilhas, Prática, Ferramentas, Recursos, Métodos, Progresso, Sobre) sem apagar telas. Toda rota antiga (`#trilha`, `#treinar`, `#labs`, `#noc`, `#comandos`, `#pcap`, `#metodo`, `#sobre`) continua abrindo a mesma tela. |
| 2 | Avaliação 25/20/30/15/10 × avaliação atual em 7 dimensões | **(D)** Rubrica v2 com as cinco dimensões pedidas, derivada da lógica atual (não reescrita). Hipóteses e diagnóstico deixam de ser dimensões próprias e passam a sustentar "Causa raiz". Dicas continuam (registradas e com efeito só na causa raiz). Resultados antigos ficam como estão, marcados com a rubrica que os gerou. |
| 3 | "Sem formulários obrigatórios" × "comentário técnico com 4 partes" | **(D)** Um único campo de comentário com quatro rótulos-guia (Problema, Causa raiz, Ações, Resultado). Nada obrigatório para encerrar; a avaliação mostra o que faltou. |
| 4 | Documentação "tecnicamente correta" sem IA | **(D)** O sistema mede só **presença e completude** do texto. A correção técnica da causa vem da escolha estruturada (diagnóstico) + evidências + estado do simulador, nunca de palavras-chave. O relatório diz isso explicitamente. |
| 5 | XP sugerido (+5/+50) × economia atual (Central: até 50 no treino, +30 avaliação às cegas; lab 40; estação 30) | **(D)** Adotar +5 (atendimento válido) e +50 (resolução correta, compreendida e validada) por incidente, concedendo só a diferença do que já foi ganho no modelo antigo. O bônus existente de avaliação às cegas (+30) é preservado. Ninguém perde XP. |
| 6 | Certificados PDF locais × credibilidade (tópicos 25, 62) | **(A)** Recomendação: **não emitir PDF público** nesta versão. O gerador é implementado atrás de `pdf: false` na configuração (desligado na beta e na produção). Badges PNG e texto de compartilhamento ficam disponíveis, com o aviso de que não há verificação independente. |
| 7 | QR Code apontando para `rotadasredes.com.br/#conquistas/...` | **(D)** Sem QR nesta versão: o domínio não está validado e QR para URL indisponível violaria o tópico 28. A URL pública dos critérios sai como texto, gerada pela configuração do ambiente. |
| 8 | "Laboratórios" como critério de badge | Os labs são concluídos por uma pergunta de verificação, não por estado verificado. **(D)** Contam como participação, nunca como "resolvido". Só incidentes da Central contam como resolução prática (estado real do simulador). |
| 9 | RDR-AN e conteúdo avançado | **(D)** Disponível só com critérios que a plataforma avalia (quiz nível 3 e incidentes de roteamento avançado). ENARSI e o nível Especialista aparecem como "parcial/planejado" onde não houver conteúdo. |
| 10 | "Seu progresso é seu. Seus dados também." × fontes do Google | **(D)** Hospedar as fontes localmente (licença OFL) para que a página não faça pedidos a terceiros; a CSP fica `font-src 'self'`. |
| 11 | Alto contraste × identidade visual | **(D)** Tema adicional opcional; a identidade padrão fica igual. |
| 12 | Selo beta e indexação × hostname | **(D)** `js/config.js` gerado por ambiente no empacotamento (beta, produção, desenvolvimento). O código não decide pelo hostname. |
| 13 | Preços Cisco | Só valores de páginas oficiais, com data de conferência; sem conversão para reais como preço. Se não confirmados, aparecem como "não confirmado". |
| 14 | Versão | **0.6.0-rc.1** (novas funções, sem quebra de dados). |

## 5. Riscos principais

| Risco | Tipo | Mitigação |
|---|---|---|
| Reorganizar a navegação quebrar links ou testes | Técnico | Tabela de rotas com aliases; teste de todas as rotas antigas |
| Rubrica nova mudar o significado de resultados antigos | Pedagógico | Rubrica versionada; resultados antigos preservados; XP só por diferença |
| Badge/documento local ser lido como certificado | Reputacional | Texto "reconhecimento educacional local, sem verificação independente"; sem "Certified"; PDF desligado |
| Adulteração local (DevTools, backup editado) | Integridade | Reconhecido como limite arquitetural; elegibilidade recalculada a partir das atividades; nunca chamar de credencial |
| Nome do estudante vazar (armazenamento, URL, console) | Privacidade | Nome só em memória durante a geração; teste automatizado de ausência |
| CSP quebrar a Central, PCAP ou downloads | Técnico | CSP testada no pacote servido, nos três navegadores |
| Escopo grande demais para uma entrega estável | Produto | Etapas independentes com commit e testes; itens não concluídos ficam marcados como tal |

## 6. Requisitos já atendidos (parcial ou totalmente)

Store endurecido; XP idempotente; avaliação por estado real; ausência de sinks perigosos; /31 e /32 na calculadora;
campos de certificado/voucher nos cursos; quatro trilhas; privacidade do PCAP e do gerador testada; noindex na beta.

## 7. Plano de etapas e critérios de aceitação

| Etapa | Conteúdo | Aceite |
|---|---|---|
| A | Subnetting, navegação, Início, trilhas, cursos e filtros | Todas as rotas antigas abrem; perguntas reescritas mantêm ids e respostas; filtros combinados testados |
| B | Topologia ao lado do terminal, ícones, comentário único, rubrica v2, XP v2 | Todos os incidentes passam nos roteiros de resolução; XP não duplica (recarga, repetição, duas abas) |
| C | Meu progresso, conquistas, temas, acessibilidade | axe sem violações nos três temas; teclado; 320–1920 px |
| D | Catálogo RDR, badges, documento local (desligado), guia Cisco, privacidade | Elegibilidade recalculada; nome nunca persistido; sem alegação enganosa |
| E | Configuração por ambiente, SEO, empacotamento beta e produção, migração | Pacotes testados servidos; noindex só na beta; rc.2 preservado |
| F | Estudos futuros (credenciais, Credly, Open Badges, LinkedIn, backend mínimo) | Documentos com fontes e limites |
| Segurança | Modelo de ameaças, SAST/SCA, testes adversariais, CSP, relatório | Sem crítico/alto confirmado e não mitigado |

Cada etapa: escopo → testes → revisão → commit separado → documentação.
