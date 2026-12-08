# Matriz de rastreabilidade — 64 tópicos do `MASTER_PLAN.md`

Classificação feita pelo próprio implementador (Claude) em 03/12/2026, **sem nova auditoria**; a conferência
independente fica com o Codex. "Validado" = teste automatizado executado com sucesso (local e/ou CI). Nenhuma
validação humana, com leitor de tela ou em produção foi feita.

Legenda: **IV** implementado e validado · **INV** implementado, mas não validado · **PI** parcialmente implementado ·
**NI** não iniciado · **PF** planejamento futuro · **BL** bloqueado.

| # | Tópico | Classe | Evidência / observação |
|---|---|---|---|
| 1 | Contexto e situação atual | IV | baseline conferida: `docs/evidencias/baseline-0.6.txt`; beta publicada idêntica ao pacote rc.2 (27/27): `ambiente-2026-12-02.txt` |
| 2 | Domínio próprio | BL | delegação ainda no DNS do Registro.br, sem DS, sem resolução (02/12/2026); ação do mantenedor |
| 3 | Feedbacks reais da comunidade | IV | mapeados em `00-revisao-critica.md`; atendidos pelos tópicos 9–31 |
| 4 | Visão e objetivo estratégico | INV | orienta as decisões; sem métrica verificável |
| 5 | Princípios permanentes | IV | sem backend/telemetria/cadastro; `privacy_test.py`, `csp_test.py` (nenhum pedido externo) |
| 6 | Revisão crítica obrigatória | IV | `00-revisao-critica.md`, `docs/seguranca/modelo-de-ameacas.md` |
| 7 | Escopo autorizado e futuro | IV | nada fora do escopo implementado; sem Workers/D1/R2 |
| 8 | Arquitetura e privacidade | IV | `privacy_test.py`, `conquistas_test.py` (nome nunca persistido) |
| 9 | Reorganização geral da interface | IV | `js/app.js` (NAV/SUBNAV); `tests/ui/nav_test.py` |
| 10 | Página inicial | IV | `viewInicio`; `nav_test.py`, `ui_test.py` |
| 11 | Trilhas independentes | IV | `#trilha/<slug>`; `ui_test.py`, `ui4_test.py`, `axe3_test.py` |
| 12 | Cursos gratuitos | IV | `js/data-recursos.js`; `tests/node/recursos.test.js`, `ui2_test.py` |
| 13 | Guia das provas Cisco | IV | `js/data-provas.js` (fontes oficiais, 02/12/2026); `recursos.test.js`, `ui2_test.py`; conferência humana dos valores pendente |
| 14 | Revisão de subnetting | IV | `tests/node/subnetting.test.js` |
| 15 | Topologia reposicionada | IV | `js/view-noc.js` (bancada); `noc_test.py` (lado a lado; alternância no celular preserva o terminal) |
| 16 | Ícones inspirados no EVE-NG | PI | catálogo próprio genérico (`js/icones.js`, `docs/icones.md`, capturas antes/depois); **aparência estilo EVE-NG não feita** — backlog em `PROGRESS.md` |
| 17 | Simplificação do atendimento | IV | comentário único + resultado declarado; `noc_test.py`, `noc2_test.py`, `noc-v2.test.js` |
| 18 | Avaliação automática | IV | rubrica 2 em `js/sim-session.js`; `noc-v2.test.js` (3 incidentes, determinística) |
| 19 | Evolução do XP | IV | `xpFor`; `noc-v2.test.js`; duas abas só em Node + `persist_test.py` |
| 20 | Meu progresso | IV | `viewProgresso`; `conquistas_test.py`, `nav_test.py` |
| 21 | Identidade educacional RDR | IV | `js/rdr.js`; `rdr.test.js` |
| 22 | Identidade visual das badges | INV | emblema e selo PNG feitos; contraste testado; aprovação visual do mantenedor pendente |
| 23 | Critérios das conquistas | IV | critérios v1.0; `rdr.test.js`, `docs/v0.6/rdr-catalogo.md` |
| 24 | Área de conquistas | IV | `#conquistas`, `#conquistas/rdr-xx`; `conquistas_test.py` |
| 25 | Certificados e badges locais | PI | PNG e texto ok; PDF implementado e **desligado**; **prévia na tela antes do download não feita** |
| 26 | Privacidade do nome | IV | `conquistas_test.py` (armazenamento, URL, console, rede, arquivo, backup) |
| 27 | Conteúdo e identidade do documento | PI | conteúdo no PNG; PDF desligado; revisão do mantenedor pendente |
| 28 | Hash, QR Code e limites | PF | decisão: sem hash/QR sem verificação real (`00-revisao-critica.md`, `estudos-futuros.md`) |
| 29 | Compartilhamento no LinkedIn | PI | texto sem dados pessoais; sem botão/“Add to Profile” (só em `estudos-futuros.md`) |
| 30 | Acessibilidade e temas | IV | temas + reduzir animações; axe WCAG 2.1 A/2.2 AA em 3 temas (`axe3_test.py`, `tema_test.py`); **sem teste manual com leitor de tela** |
| 31 | Transparência e privacidade em Sobre | IV | seção "Seus dados"; `beta_test.py`, `ui_test.py` |
| 32 | Dependências, licenças e custos | PI | fontes OFL documentadas; `npm audit` 0; sem custos; inventário consolidado não feito |
| 33 | Preservação das funcionalidades | IV | 16 arquivos de UI + 22 de Node passando; nenhuma verificação removida |
| 34 | Arquitetura definitiva dos ambientes | PI | `docs/infra/checklists.md`; produção bloqueada pelo domínio |
| 35 | Configuração centralizada | IV | `js/config.js`; `empacotar.test.js`, `beta_test.py` |
| 36 | Identidade institucional e páginas públicas | PI | páginas de critérios RDR ok; URL pública depende do domínio |
| 37 | Preservação e migração do progresso | IV | formato inalterado; `persist_test.py`, `ui4_test.py` (estado antigo), `noc2_test.py` (retomada) |
| 38 | SEO e identidade pública | PI | metadados no pacote de produção; canonical/sitemap só com `--url` validado |
| 39 | Infraestrutura Cloudflare | BL | só checklist; execução é do mantenedor (proibido alterar painel) |
| 40 | Empacotamento beta e produção | IV | `tools/empacotar.js`; `empacotar.test.js`; CI testa o pacote servido |
| 41 | Futuro: avaliações por nível | PF | `estudos-futuros.md` |
| 42 | Futuro: credenciais verificáveis | PF | `estudos-futuros.md` |
| 43 | Credly, Open Badges e alternativas | PF | `estudos-futuros.md` |
| 44 | Estratégia de evolução educacional | PF | backlog em `relatorio-final.md` |
| 45 | Implementação por etapas | IV | commits separados por etapa; `docs/evidencias/etapa-*.txt` |
| 46 | Git, baseline e versionamento | IV | branch dedicada, 0.6.0-rc.1, CHANGELOG; sem merge |
| 47 | Validação funcional | IV | suítes Node e UI; CI 3 navegadores |
| 48 | Validação da Central | IV | `noc_test.py`, `noc2_test.py`, `noc-v2.test.js`, `roteiros.test.js` |
| 49 | Validação de XP e conquistas | IV | `noc-v2.test.js`, `rdr.test.js`, `conquistas_test.py` |
| 50 | Validação de certificados e badges | PI | PNG validado; PDF não testado no navegador (desligado) |
| 51 | Validação de privacidade | IV | `privacy_test.py`, `conquistas_test.py`, `csp_test.py` |
| 52 | Validação de dados, migração e rollback | PI | migração testada; rollback só documentado (não exercido no Cloudflare) |
| 53 | Validação de interface e acessibilidade | IV | automatizado (axe, teclado, 320–1920 px); manual pendente |
| 54 | Validação técnica educacional e segurança | PI | testes de conteúdo e segurança automatizados; revisão humana especializada pendente |
| 55 | Validação dos ambientes e domínio | BL | beta conferida; domínio não validado |
| 56 | Validação do ZIP definitivo | PI | ZIP descompactado e testado servido (build `06f4abb`); rebuild `ad99981` só no CI (subconjunto); PDF não testado; SHA e correspondência com prévia feitos |
| 57 | Entregáveis finais | PI | quase todos entregues (ver `relatorio-final.md`); aprovação do mantenedor pendente |
| 58 | Revisão crítica final | PI | `relatorio-final.md`; revisão independente atribuída ao Codex |
| 59 | Critérios de prontidão | INV | classificação em `relatorio-final.md`; depende de aprovação |
| 60 | Diretriz de preservação | IV | rc.2, `claude/evolution`, `main`, beta e Pages intactos; pacote rc.2 com SHA conferido |
| 61 | Hardening da plataforma estática | IV | `_headers` com CSP estrita etc.; `csp_test.py` local e CI; **não publicado** |
| 62 | Integridade acadêmica e antifraude RDR | PI | avisos, recálculo, XP não basta; limites documentados; sem verificação servidor |
| 63 | Viabilidade RDR Credentials (infra gratuita) | PF | `estudos-futuros.md` (limites oficiais conferidos) |
| 64 | Auditoria de segurança e SDL | PI | `docs/seguranca/relatorio-0.6.md` (automatizada/IA, não pentest); faltam processo de resposta a incidentes e referências CWE/OWASP |

Contagem: IV 36 · INV 3 · PI 16 · NI 0 · PF 6 · BL 3 (total 64). Os bloqueios (2, 39, 55) e parte do 34 dependem de ações do mantenedor.
