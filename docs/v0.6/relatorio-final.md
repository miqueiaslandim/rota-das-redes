# Rota das Redes 0.6.0-rc.1 — relatório final da versão candidata

Branch `claude/beta-evolution` (a partir de `aaac2e0`). Nada foi publicado, nenhum merge foi feito, a `main`
(`d26cf7a`), a `claude/evolution` (rc.2), as branches do Codex, a beta publicada e o GitHub Pages original estão
intocados. **A aprovação, a aceitação dos riscos, a publicação e a decisão sobre certificação são do mantenedor.**

## Recomendação de prontidão

| Uso | Classificação |
|---|---|
| Revisão pelo mantenedor | **Pronta** |
| Substituir a beta atual (0.5.0-rc.2) depois da revisão | **Pronta, condicionada à aprovação** — testes completos passam no pacote servido com os cabeçalhos |
| Lançamento oficial em produção | **Não pronta** — domínio, HTTPS e DNSSEC não validados; versão ainda é candidata; acessibilidade só com testes automatizados; uma rodada de feedback da comunidade sobre a 0.6 é recomendável |

## Entregáveis

| Item | Onde |
|---|---|
| Revisão crítica, decisões e plano | `docs/v0.6/00-revisao-critica.md` |
| Modelo de ameaças e relatório de segurança | `docs/seguranca/` |
| Ambientes, empacotamento, SEO, migração e volta atrás | `docs/v0.6/ambientes-e-empacotamento.md` |
| Infraestrutura (diagrama, ambientes, checklists) | `docs/infra/checklists.md` |
| Catálogo RDR | `docs/v0.6/rdr-catalogo.md` |
| Catálogo de ícones e capturas antes/depois | `docs/icones.md`, `docs/evidencias/capturas/` |
| Estudos futuros (planejamento) | `docs/v0.6/estudos-futuros.md` |
| Evidências de cada etapa | `docs/evidencias/etapa-*.txt`, `ambiente-2026-12-02.txt` |
| Pacotes | `dist/rota-das-redes-beta-0.6.0-rc.1.zip` e `dist/rota-das-redes-producao-0.6.0-rc.1.zip` (produção só para validação local), com manifestos `.sha256` |
| Prévia | artefato "Rota das Redes 0.6.0-rc.1 (prévia da beta)": arquivos idênticos ao pacote beta, sem as fontes (o host da prévia usa as fontes do sistema) e sem `_headers` |

## Requisitos por área

Legenda: **Atendido**, **Parcial** (com o que falta), **Pendente do mantenedor**, **Planejado**.

| Área | Situação | Observação |
|---|---|---|
| Subnetting (redação, /31, /32) | Atendido | testes independentes |
| Navegação reorganizada, rotas antigas preservadas | Atendido | `nav_test.py` (167 verificações) |
| Página inicial e trilhas separadas | Atendido | CCNP e CCIE com cobertura "parcial" declarada |
| Cursos gratuitos e filtros | Atendido | nenhum voucher integral confirmado; o filtro diz isso |
| Guia de provas Cisco | Atendido | preços oficiais em US$ + impostos, conferidos em 02/12/2026; sem reais |
| Topologia ao lado da CLI | Atendido | alternância no celular preserva o estado |
| Ícones SVG profissionais e catálogo | Atendido | desenho próprio; ícone não revela causa raiz |
| Fluxo de chamado simplificado | Atendido | comentário único + resultado declarado x real |
| Avaliação automática 25/20/30/15/10 | Atendido | determinística, sem palavra-chave, sem IA; nada revelado antes de encerrar |
| XP +5/+50 por diferença | Atendido | idempotente; compatível com o XP antigo |
| Meu progresso e Conquistas | Atendido | |
| Badges RDR (NF, NP, AN, NT) | Atendido | critérios v1.0; XP sozinho nunca basta; sem "Certified" |
| Documentos locais | Parcial (por decisão) | PNG e texto ativos; PDF implementado e **desligado**, conforme recomendação |
| Acessibilidade WCAG 2.2 AA e temas | Parcial | axe com WCAG 2.1 A/2.2 AA sem violações nos três temas, teclado e 320–1920 px; **sem teste manual com leitor de tela** |
| Sobre: transparência e privacidade | Atendido | seção "Seus dados" |
| Configuração centralizada | Atendido | `js/config.js`, nada pelo endereço da página |
| SEO de produção | Parcial | metadados prontos; canonical e sitemap dependem do endereço validado (`--url`) |
| Pacotes beta e produção do mesmo código | Atendido | reprodutíveis; testados servidos com os cabeçalhos |
| Migração e volta atrás | Atendido | formato do progresso inalterado; rc.2 reprodutível |
| Endurecimento (CSP e cabeçalhos) | Atendido no pacote | só vale depois de publicado |
| Relatório de segurança | Atendido | automatizado e assistido por IA; **não é pentest independente** |
| Checklists Cloudflare, GitHub e contas | Atendido | só documentação |
| SECURITY.md e security.txt | Atendido | relato privado do GitHub está desativado (ação do mantenedor) |
| Domínio, HTTPS, DNSSEC, WAF | Pendente do mantenedor | estado em 02/12/2026: não delegado ao Cloudflare, sem DS, sem resolução |
| Estudos de credenciais e backend mínimo | Planejado | sem implementação |

## Critérios de aceitação das etapas

| Etapa | Critério | Resultado |
|---|---|---|
| A | rotas antigas abrem; perguntas reescritas mantêm ids e respostas; filtros combinados testados | cumprido |
| B | todos os incidentes resolvidos pelos roteiros; XP não duplica (recarga, repetição, duas abas) | cumprido (`noc-v2.test.js`; duas abas pela união de chaves e XP pelo maior valor) |
| C | axe sem violações nos três temas; teclado; 320–1920 px | cumprido nos testes automatizados |
| D | elegibilidade recalculada; nome nunca persistido; sem alegação enganosa | cumprido (`conquistas_test.py`, `rdr.test.js`) |
| E | pacotes testados servidos; noindex só na beta; rc.2 preservada | cumprido |
| Segurança | sem crítico/alto confirmado e não mitigado | cumprido |

## Testes

- Node: 22 arquivos, todos passando.
- Interface (Chromium, local): 16 arquivos passando no repositório, no pacote beta servido com `_headers` e
  (exceto o teste do selo beta, que não se aplica) no pacote de produção.
- CI (GitHub Actions): Chromium, Firefox e WebKit sobre o repositório e sobre o pacote beta servido com os cabeçalhos.
  O WebKit revelou que a diretiva `upgrade-insecure-requests` impedia o pacote de abrir em `http://127.0.0.1`; ela
  foi retirada (não acrescentava proteção: todos os recursos são do próprio site).

## Limitações conhecidas

- Progresso, XP e RDR são locais e adulteráveis por quem controla o navegador; o selo é registro pessoal.
- RDR-NT depende de três incidentes; o conteúdo de concentração do CCNP (ex.: ENARSI) e o nível especialista são parciais.
- Saídas da Central seguem a documentação pública da Cisco, sem comparação com equipamento real (roteiros prontos em `docs/roteiros/`).
- Firefox e WebKit só rodam no CI.
- Preços e versões de provas mudam; o guia mostra a data de conferência.

## Riscos

| Risco | Mitigação |
|---|---|
| Selo RDR lido como certificado | aviso em todas as telas, no selo e no texto; PDF desligado; sem "Certified" |
| Rubrica nova mudar a leitura de notas antigas | notas antigas marcadas como "rubrica anterior"; XP só por diferença |
| CSP quebrar algo em navegador não testado | testada nos três motores no CI; volta atrás pelo pacote rc.2 |
| Publicar produção sem domínio validado | o empacotador avisa e não gera canonical/sitemap sem `--url` |

## Ações do mantenedor (nada disso foi feito por mim)

1. Revisar e aprovar (ou não) esta versão; publicar o pacote beta se aprovado.
2. Ativar o relato privado de vulnerabilidades no GitHub.
3. Concluir a delegação DNS ao Cloudflare e validar HTTPS e DNSSEC (checklist em `docs/infra/checklists.md`).
4. Apagar a branch temporária `claude/diag-ui2-repeticoes`.
5. Proteger a `main` e revisar 2FA das contas.

## Backlog sugerido

Ícones da topologia mais próximos dos equipamentos do EVE-NG, com aparência profissional de laboratório (SVGs próprios ou com licença compatível), preservando motor, comportamento, estados e funcionalidades; prévia do selo antes do download; teste manual com NVDA/VoiceOver; mais incidentes na Central (inclusive ENARSI); conteúdo de concentração do CCNP;
comparação do PCAP com o TShark; validação dos labs e da Central em simulador; imagem de Open Graph própria;
`prefers-contrast: more` aplicando o alto contraste quando o tema segue o aparelho; piloto de RDR-NF verificável
somente após decisão (ver estudos futuros).
