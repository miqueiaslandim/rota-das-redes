# Changelog

Formato livre, mais recente primeiro. Datas em UTC. A versão publicada continua sendo o commit `d26cf7a` da `main` até aprovação do mantenedor.

## Versão oficial

### 0.6.0 — lançamento oficial em rotadasredes.com.br (08/12/2026)
Mesmo código da candidata 0.6.0-rc.6 (`2fccb1c`); muda só o identificador de versão (`js/config.js`, `js/app.js`, `package.json`, `package-lock.json`). Homologada pelo mantenedor em `rota-das-redes-homolog.pages.dev` com o pacote beta da rc.6 (SHA-256 `e3ec99c3…6e3a0`). CI da candidata: Node, Chromium, Firefox, WebKit, TShark real 4.6.4 e zsh 5.9. Os critérios RDR v1.2, os cortes, as rubricas, o número de questões e o XP não mudam. O conteúdo da versão está na entrada 0.6.0-rc.6 abaixo.

## Candidatas em desenvolvimento

### 0.6.0-rc.6 — integridade do progresso, errata do banco e segurança do analisador (07/12/2026)
Base: 0.6.0-rc.5 (`4fd1ccd`). Branch local `claude/v0.6-rc6`. **Os critérios RDR v1.2, os cortes, as rubricas, o número de questões e o XP não mudam.** Detalhes em [MATRIZ-RC6.md](docs/v0.6/remediation/rc6/MATRIZ-RC6.md) e [CHECKPOINT-RC6.md](docs/v0.6/remediation/rc6/CHECKPOINT-RC6.md). Candidata ainda **sem revisão independente e sem homologação**.
- **Armazenamento (esquema 4, mesmas chaves):** antes da primeira gravação, uma cópia bruta "antes-de-migrar"; se a cópia falhar, nada é gravado. Sob quota cheia, a gravação falha sem apagar cópias de segurança (D-16). rc.2 a rc.5 abrem os dados em somente leitura; a beta 0.5 ainda apaga quando a pessoa pede, com cópia "antes-de-apagar" (D-01).
- **Revisões do banco de questões:** cada tentativa guarda a revisão (`r1`, `r2`) e é corrigida e retomada por ela. Tentativas antigas só viram `r1` quando são consistentes com o banco `r1`; o resto fica guardado, sem nota.
- **Errata (revisão 2):** 14 questões dos desafios finais corrigidas ou esclarecidas, aprovadas uma a uma pelo mantenedor (D-03). Vale só para tentativas novas; notas e aprovações já feitas continuam pela revisão 1. Rótulo da revisão nas tentativas e nota de errata em "Meu progresso".
- **Duas abas:** conflitos entre cópias de uma tentativa ficam marcados e preservados, sem escolha silenciosa. Dois inícios simultâneos do desafio resultam numa só tentativa. Uma resposta dada numa aba enquanto a tentativa dela é unificada com a de outra aba não some mais: a tela troca de tentativa na hora, e a recusa fica visível.
- **Emissão e XP:** o selo e o texto revalidam a elegibilidade no clique; o saldo de XP no topo mostra o que foi gravado, com o pendente à parte.
- **Desafio final RDR-NT (Central):** o final tem rascunho próprio e não apaga o rascunho comum; não dá XP por nenhum caminho; pré-requisitos e geração revalidados na trava. Os atendimentos em andamento vão no arquivo de progresso quando cabem no limite de 1 MB.
- **Analisador PCAP:** filtros de varreduras e transferência lenta usam `ipv6.*` e `icmpv6.type == 128` para IPv6 (antes usavam campos IPv4). A linha do tshark só aparece para filtros num formato fechado e testado em bash e dash; fora dele, a página mostra só o filtro do Wireshark.
- **Segurança:** o `security.txt` e o `SECURITY.md` apontam para o relato privado do GitHub (página Security do repositório); links da política funcionam a partir dos pacotes.
- **Limites conhecidos:** Firefox, WebKit, Safari, TShark real, zsh e CodeQL não foram executados; PowerShell e cmd não são garantidos para a linha do tshark (D-06). O progresso não passa sozinho entre endereços do site: use baixar e restaurar.

### 0.6.0-rc.5 — integridade das avaliações RDR (05/12/2026)
Base: 0.6.0-rc.4 (`81e8830`). Remediação técnica de persistência; **os critérios RDR v1.2, o banco de questões, as rubricas e o XP não mudam.** Detalhes em [rc5/RESUMO-RC5.md](docs/v0.6/remediation/rc5/RESUMO-RC5.md).
- **Retenção:** o limite de 50 tentativas por reconhecimento não apaga mais a primeira tentativa aprovada (antes ela sumia na 51ª tentativa).
- **Duas abas:** cada resposta tem horário, e a combinação entre abas é feita questão a questão. Trocar uma resposta numa aba não é mais desfeito pela outra.
- **Versões antigas na mesma origem:** o esquema de armazenamento passa a ser o 3. Beta 0.5, rc.2, rc.3 e rc.4 abrem em somente leitura e não apagam mais desafios, a marca final do RDR-NT nem o progresso. Na beta 0.5, uma única exceção: o "apagar" voluntário numa aba aberta antes da atualização ainda grava, e a cópia de segurança permite recuperar.

### 0.6.0-rc.4 — desafio final dos reconhecimentos RDR (05/12/2026)
Base: 0.6.0-rc.3. Critérios RDR **v1.2**, por decisão do mantenedor ([critérios](docs/v0.6/remediation/rc4/CRITERIOS-RDR-v1.2.md), [matriz de competências](docs/v0.6/remediation/rc4/MATRIZ-COMPETENCIAS.md)).
- Os critérios v1.1 viram pré-requisitos de preparação. O reconhecimento exige aprovação (≥ 80%) no desafio final, numa única tentativa: 20 questões no NF, 25 no NP e 30 no AN, com banco próprio; no NT, um atendimento na Central em modo avaliação.
- Sem dicas, sem gabarito durante a prova, sem XP, sem cronômetro e com tentativas livres. Feedback por competência. Nenhuma aprovação foi fabricada para quem já tinha progresso.

### 0.6.0-rc.3 — remediação técnica pontual (05/12/2026)
Origem: `ae05359` (código de `b131bb4`), auditado em 05/12/2026. Branch `claude/v0.6-rc3`.
- **WebKit (QG-01/02):** causa demonstrada no CI. O WebKit do Playwright 1.62.0 não lê Blobs com a página offline, inclusive no código anterior. O CI volta ao Playwright 1.65.3, e o teste de privacidade ganha uma pré-condição de ambiente. Diagnóstico em [rc3/DIAGNOSTICO-WEBKIT.md](docs/v0.6/remediation/rc3/DIAGNOSTICO-WEBKIT.md).
- **security.txt (QG-05):** validade derivada do commit de lançamento (330 dias). Pacote expirado não serve para nova publicação; `--reconstrucao` só confere pacotes históricos.
- **Privacidade (QG-06):** textos sem afirmações absolutas; distinguem hospedagem, telemetria e limites dos testes. O relato privado do GitHub segue desativado (pendência do mantenedor).
- **XP (QG-07):** o XP só é anunciado depois de gravado; atividade descartada por apagamento ou substituição em outra aba é avisada.
- **Ambientes (QG-04):** selo DEV no desenvolvimento; BETA na beta; produção sem selo.

### 0.6.0-rc.2 — remediação (03/12/2026)
Origem: `a1370d1`, com código auditado em `ad99981`.
- Reset e restauração confirmam a gravação antes de mudar a geração ativa. Recompensas identificadas convergem entre abas sem somar a mesma chave novamente.
- Histórico guarda notas por tentativa com suas rubricas. A régua de estações atual é exibida junto do domínio anteriormente registrado.
- RDR avalia correção, compreensão e validação da mesma tentativa. Captura sem pacotes decodificáveis não recebe mérito. Análises parciais são sinalizadas.
- Foco por teclado, fontes, licenças, reprodutibilidade e checagens dos pacotes aprimorados.
- Procedimentos e cobertura de validação no [checkpoint](docs/v0.6/remediation/CHECKPOINT.md).

### 0.6.0-rc.1 — plano mestre de evolução (02–03/12/2026)
Base: `aaac2e0` (0.5.0-rc.2). Revisão crítica, modelo de ameaças e decisões em `docs/v0.6/00-revisao-critica.md`.
- **Subnetting:** perguntas e treino falam em "endereços atribuíveis a hosts" (sem rede e broadcast) e tratam /31 (RFC 3021) e /32; duas perguntas novas; teste independente com 2.000 casos e 1.800 perguntas recalculadas.
- **Navegação:** menu agrupado (Início, Trilhas, Prática, Ferramentas, Recursos, Métodos, Progresso, Sobre) com subnavegação; todas as rotas antigas continuam valendo; rota desconhecida ou com HTML abre o Início.
- **Início** com "Por onde começar?" e "Continue de onde parou" (guarda só rota e hora). **Uma página por trilha** (Fundamentos, CCNA, CCNP Enterprise, CCIE EI) com cobertura declarada.
- **Cursos gratuitos** com filtros combináveis por nível, certificado e voucher ("não confirmado" é estado próprio), data e fonte; Juniper e Fortinet reconferidos.
- **Guia de provas Cisco** (`#recursos/provas`): CCNA, CCNP Enterprise e CCIE EI, códigos, estrutura, preços oficiais em US$ mais impostos, agendamento, validade; conferido em 02/12/2026.
- **Central de Operações:** topologia ao lado do terminal (no celular, alternância sem perder o estado); ícones próprios (`js/icones.js`), que mostram só o tipo do equipamento; comentário técnico único (Problema, Causa raiz, Ações, Resultado) e resultado declarado comparado ao estado real; **rubrica 2** (causa raiz 25, evidências 20, correção 30, validação 15, documentação 10), determinística e sem palavra-chave; **XP** +5 por atendimento válido e +50 pela resolução correta, compreendida e validada, só pela diferença do que já foi ganho.
- **Meu progresso** por atividade e **Conquistas** como área própria; **reconhecimentos RDR** (RDR-NF, RDR-NP, RDR-AN, RDR-NT) com critérios públicos e versionados, selo PNG local, nome opcional só em memória; PDF implementado e desligado. Nenhum é certificação.
- **Aparência:** seguir o aparelho, claro, escuro, alto contraste e reduzir animações. **Acessibilidade:** testes com WCAG 2.1 A e 2.2 AA; corrigidos rótulos divergentes do texto visível, alvos encobertos e contraste.
- **Ambientes:** `js/config.js`; `tools/empacotar.js` gera beta e produção do mesmo código (noindex só na beta; robots, canonical, Open Graph e sitemap na produção, estes só com endereço validado); `_headers` com CSP estrita e cabeçalhos de segurança; `security.txt`; fontes hospedadas no site.
- **Segurança:** relatório em `docs/seguranca/relatorio-0.6.md` (auditoria automatizada e assistida por IA; sem crítico ou alto); testes adversariais; checklists de Cloudflare, DNS, HTTPS, DNSSEC, GitHub e contas em `docs/infra/checklists.md`.
- **Estudos futuros** (só planejamento): `docs/v0.6/estudos-futuros.md`.
- Pacotes `rota-das-redes-beta-0.6.0-rc.1.zip` e `rota-das-redes-producao-0.6.0-rc.1.zip` (produção só para validação local). Os pacotes da rc.1 e da rc.2 continuam em `dist/` e reprodutíveis.

### Branch `claude/evolution` (0.5.x, preservada)

### 0.5.0-rc.2 — fechamento da beta (01/12/2026)
Última implementação planejada antes da primeira rodada com a comunidade Café com Redes. Depois dela, funcionalidades congeladas.
- **Método Fixação Ativa com IA** (exceção pontual ao congelamento, pedida pelo mantenedor): a aba Método passa a ter dois métodos complementares. Bundinha na Cadeira continua igual e abre por padrão. A Fixação Ativa explica o ciclo de 8 passos, a diferença entre reconhecer, memorizar, compreender e aplicar, sessão de estudo x avaliação, os cuidados (erros da IA, dados da empresa, voz e direção), a experiência do autor com o prompt dele e as referências (com DOI). A adaptação com IA é apresentada como prática do autor, sem comprovação própria.
- **Gerador de prompts** (`js/fixacao.js`): perfil, certificações (opcional), objetivo, assuntos, 5 a 20 perguntas, dificuldade, foco, voz ou texto e tipo de sessão. Roda só no navegador: sem API, sem chave, sem armazenamento e sem envio. Na sessão de avaliação, a IA não corrige, não dá pista nem revela respostas até o fim. Links para ChatGPT, Gemini e Claude só abrem o site.
- **Formulário oficial** ligado a "Dar minha opinião"; planilha de triagem adaptada às 8 perguntas reais; `tools/formulario-beta.gs` removido.
- Testes novos: `fixacao.test.js` (500 combinações) e `metodo_test.py` (interface, privacidade, acessibilidade, celular).
- Pacote `rota-das-redes-beta-0.5.0-rc.2.zip`; o da rc.1 continua reproduzível a partir do commit `a18c1a8`, para voltar atrás.

### 0.5.0-rc.1 — preparação da beta aberta
- Selo discreto "beta" ao lado do nome, que leva a **Sobre > Versão beta**: o que é a beta, progresso separado do site oficial, "Dar minha opinião" (só aparece com o endereço do formulário configurado), "Relatar um erro no GitHub" (issue pré-preenchida com versão e navegador, revisável) e "Copiar dados técnicos". Nada é enviado automaticamente. Selo e seção somem sozinhos quando a versão deixa de ser `-rc`/`-beta`.
- `tools/empacotar-beta.sh`: pacote reprodutível para envio direto a um host estático, com `noindex` e `_headers`; `tools/verificar-links.py` e workflow manual **Links**; `tools/formulario-beta.gs` criava um formulário curto (removido na rc.2: o formulário oficial foi criado à mão).
- Documentação: `docs/beta/disponibilizar-beta.md` (Cloudflare Pages, conferência, atualização, volta atrás), `formulario-beta.md` (8 perguntas), `triagem-feedback.md` (classificação e rotina).

### 0.5.0-rc.1 — versão candidata à beta
- Versão visível em Sobre e nos relatos de erro da Central (`0.5.0-rc.1`).
- Página inicial cita a Central de Operações (beta).
- Corrigido: no celular, a barra de abas escondia a aba atual e não indicava que havia mais abas.
- Corrigido: o cronômetro do Método zerava ao ir para outra aba do site e atrasava com a página em segundo plano.
- Corrigido: os campos de IPv6 recusavam "endereço/prefixo"; o de prefixo agora explica que o tamanho vem do seletor.
- Corrigido: colar várias linhas no terminal da Central juntava tudo numa linha; agora cada linha vira um comando. Linhas `!` são comentário, como no IOS.
- Acessibilidade: ordem dos títulos na aba Recursos.
- Testes: a falha intermitente "do Firefox" foi explicada (não dependia de navegador) e o teste passou a conferir a regra exata; `run-ui.py` lista todas as verificações que falharam. Novos testes para o cronômetro, a barra de abas, colar no terminal e o cenário determinístico do bônus de estação.
- Documentação da beta em `docs/beta/`: pendências bloqueantes e não bloqueantes, relatório de testes, guia de validação em CML/EVE-NG/GNS3, protocolo de avaliação educacional com instrumentos (pré/pós-teste, tarefas de transferência, ficha de observação, gabarito), roteiro para participantes, formulário de feedback, publicação e volta atrás, configurações do GitHub. Modelo de issue "Feedback da beta".

### Fase 4.1 — Consolidação da Central de Operações
- **Retomada:** o atendimento em andamento é salvo no navegador (registro de ações reproduzido de forma determinística) e continua de onde parou depois de recarregar ou fechar a página. Aviso quando a versão mudou, quando a reprodução diverge ou quando o registro é inválido; pausa após 30 min sem interação; "Apagar meu progresso" apaga também os atendimentos.
- **Terminal:** expandir (Esc para sair), altura ajustável, tamanho da letra, histórico refeito na retomada; no treino, dicas para comando privilegiado sem `enable` e comando de rede no host Linux.
- **Topologia:** zoom, ajustar, arrastar e expandir.
- **Modo avaliação às cegas:** textos neutros (sem antecipar protocolo), catálogo geral de 18 hipóteses, diagnóstico estruturado, sem dicas nem validação assistida.
- **Avaliação e XP revistos:** brechas fechadas (fixar tudo, associar tudo, descartar sem evidência, documentação de enchimento, encerrar sem fazer nada); no modo avaliação, tentativa e erro em produção e interrupções custam pontos; XP uma vez por chamado e só com substância (+30 por avaliação às cegas com nota 70 ou mais). Encerrar pede confirmação.
- **Fidelidade ao IOS:** `switchport trunk encapsulation dot1q` exigido; cadência de "Too many retransmissions"/"Ignore timer expired"; running-config do BGP no formato do IOS 15 e vizinhos em ordem; versão da tabela BGP coerente; LocPrf em branco para rotas locais; "Negotiation of Trunking" e encapsulamento administrativo corretos; `switchport nonegotiate`; forma `no` aceita argumentos; `no router ospf/bgp` e `no hostname`; idade real das rotas; histórico coerente no incidente BGP; `show clock` com o dia da semana certo; linhas de DF e origem no ping; pergunta do destino em `copy running-config startup-config`; hosts Linux sem privilégio; mais comandos que existem no IOS mas não são simulados respondem isso em vez de "% Invalid input".
- **Validação técnica** (`docs/central-validacao-tecnica.md`) com fonte e nível de confiança por afirmação.
- **Roteiros de laboratório** (`docs/roteiros/`, gerados por `tools/roteiro-simulador.js`) para reproduzir os três incidentes em CML/EVE-NG/GNS3, com modelo de resultado.
- **Relato de erros sem telemetria:** "Reportar problema" monta um texto revisável e abre uma issue pré-preenchida no GitHub ou copia o texto; modelos de issue em `.github/ISSUE_TEMPLATE/`.
- Avaliação de uso por perfil (`docs/central-ux-perfis.md`) e checklist da beta (`docs/checklist-beta.md`).
- A página começa do topo ao recarregar.
- Corrigido: o relógio de 1 s refazia o caderno sem necessidade logo depois de trocar de aba, fechando "Evidências associadas" que a pessoa tinha acabado de abrir (achado por uma falha intermitente do `noc_test.py`).
- Testes: `tests/node/noc-consolidacao.test.js` (38), `tests/node/roteiros.test.js` (9), `tests/ui/noc2_test.py` (48); `store.test.js` com os campos novos do `noc`.

### Fase 4 — Central de Operações de Redes v1
- Nova aba **Central** (`#noc`): fila de chamados, atendimento com chamado, monitoramento, topologia interativa, terminal por equipamento, syslog central, caderno (evidências, hipóteses, mudanças, dicas, diagnóstico e registro), validação e avaliação.
- Motor de simulação com estado compartilhado (`js/sim-core.js`): interfaces, VLAN/tronco, OSPF (vizinhança por estados, DR/BDR, SPF, MTU), BGP (sessões, next-hop, melhor caminho), tabela de rotas, encaminhamento, ping/traceroute com volta, logs e tempo simulado.
- Terminal estilo Cisco IOS (`js/sim-cli.js`, `js/sim-show.js`): abreviações, `?`, Tab, histórico, modos, `no`, `do`, filtros `|`, erros com `^`; terminal Linux mínimo nas estações.
- Três incidentes completos (`js/sim-incidents.js`): OSPF (filial sem ERP), VLAN/tronco (Financeiro do 2º andar), BGP (portal do parceiro). Causa não revelada no título, na topologia nem nos alertas.
- Avaliação (`js/sim-session.js`): evidências, hipóteses, diagnóstico, correção (correção, alternativa, contorno, higiene, desnecessária, prejudicial), validação pós-mudança, documentação e dicas; "resolveu × compreendeu". Comandos de investigação não tiram pontos.
- Progresso: campo opcional `noc` no armazenamento (nota, resolveu, compreendeu, nº de atendimentos). Dados antigos abrem sem alteração.
- Acessibilidade: `.tagc.warn` com cor de texto mais escura (contraste AA).
- Testes: `tests/node/sim-engine.test.js` (22), `tests/node/noc.test.js` (34), 6 verificações novas em `store.test.js`, `tests/ui/noc_test.py` (fluxo completo + axe em desktop/celular, claro/escuro).

### Fase 2 — Análise de sequência TCP
- Retransmissão deixa de ser "sequência menor que a maior já vista". Agora usa intervalos de bytes, lacunas e evidência (timestamp TCP, ACKs duplicados/SACK, IP ID, atraso/RTT).
- Corrigido: reordenação era contada como retransmissão e gerava diagnóstico de perda com confiança alta.
- Novos achados: reordenação, retransmissão espúria e parcial, lacuna indeterminada, duplicata de captura (SPAN), reutilização de conexão, captura assimétrica, tráfego em túnel, QinQ.
- Novo diagnóstico "reordenação" (confiança no máximo média). Diagnóstico de perda rebaixado em captura assimétrica, com duplicatas ou com ICMP de MTU.
- 22 verificações novas em 17 capturas sintéticas (gabarito do gerador; sem comparação com TShark).
- Fuzz (`tests/repro/fuzz_pcap.js`): 10.726 capturas truncadas ou mutadas, 0 exceções, nenhuma análise acima de 2 s.

### Fase 1 — Persistência do progresso
- Novo `js/store.js`: esquema v2, backup antes de modificar, rollback para v1, modos somente-leitura e memória, mesclagem idempotente, várias abas.
- Aba *Sobre > Meu progresso*: exportar, importar (mesclar ou substituir) e ver o estado do armazenamento.
- Corrigido: dados inválidos no `localStorage` (texto, `null`, negativo, infinito) quebravam telas ou geravam `NaN`; JSON corrompido era sobrescrito sem cópia.
- 72 + 73 verificações novas. Antes/depois em `docs/evidencias/fase1-persistencia.txt`.

### Fase 0 — Rede de segurança
- Testes e geradores de capturas versionados; GitHub Actions (Node + Chromium/Firefox/WebKit); teste de privacidade do analisador com o navegador offline; favicon; deploy condicionado a testes verdes (inativo até configuração do mantenedor).

## Publicado
- `d26cf7a` — aba Método de estudo e título mais sóbrio (baseline, tag `baseline-d26cf7a`).
