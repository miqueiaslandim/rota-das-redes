# Rota das Redes

Trilha gratuita de estudos de redes em português, dos fundamentos ao nível especialista. Uma iniciativa de **Miqueias Landim** ([LinkedIn](https://www.linkedin.com/in/miqueias-landim-507817291)) para a comunidade brasileira de redes, feita com o Claude, da Anthropic.

A ideia é acessibilidade: quem não pode pagar curso ou livro deve conseguir estudar. Por isso a trilha aponta, sempre que possível, para conteúdo gratuito e diz com honestidade o limite de cada fonte.

## O que tem dentro

- **Quatro trilhas independentes, 36 estações:** Fundamentos de Redes, CCNA, CCNP Enterprise e CCIE Enterprise Infrastructure, cada uma com página própria (público, pré-requisitos, cobertura declarada, progresso, quiz do nível, laboratórios e referências). Cada estação diz o que estudar e mede o seu progresso sozinha.
- **Página inicial** com guia "Por onde começar?" e "Continue de onde parou".
- **Quiz com 108 perguntas**, com explicação de cada resposta, XP, níveis e medalhas.
- **Treino de subnetting e VLSM**, calculadora IPv4/IPv6.
- **10 laboratórios com diagramas** e checkpoints, e **11 tickets de troubleshooting**.
- **Central de Operações** (beta): atenda chamados numa rede simulada com terminal estilo Cisco IOS e a topologia ao lado, logs, comentário técnico único e avaliação automática e determinística (causa raiz, evidências, correção, validação e documentação). Três incidentes: OSPF, VLAN/tronco e BGP.
- **Analisador de capturas (.pcap e .pcapng):** lê o arquivo no próprio navegador, sem enviar nada a servidor, e aponta retransmissões, servidor lento, varredura de portas, ARP e DNS estranhos, com o filtro do Wireshark para conferir.
- **Métodos de estudo:** Bundinha na Cadeira e Fixação Ativa com IA (gerador de prompts local).
- **Recursos:** cursos gratuitos com filtros por nível, certificado e voucher ("não confirmado" é um estado próprio), guia de provas Cisco com preços oficiais e data de conferência, canais, ferramentas de laboratório e fontes oficiais para o CCIE.
- **Meu progresso e Conquistas:** progresso por atividade, medalhas e quatro reconhecimentos educacionais RDR (RDR-NF, RDR-NP, RDR-AN, RDR-NT) com critérios públicos. **Não são certificações** nem têm verificação independente.
- **Aparência:** claro, escuro, alto contraste ou seguir o aparelho, e reduzir animações.

O progresso fica salvo no navegador (localStorage) e pode ser exportado e importado em *Progresso > Meu progresso*. Na Central, o atendimento em andamento também fica no navegador, para ser retomado. Não há conta, servidor nem rastreamento; relatos de erro só saem do site se você abrir a issue no GitHub ou copiar o texto.

## Como rodar

É um site estático: HTML, CSS e JavaScript puro, sem dependências nem build.

```bash
git clone https://github.com/miqueiaslandim/rota-das-redes.git
cd rota-das-redes
# abra o index.html no navegador, ou sirva a pasta:
python3 -m http.server 8000
```

## Publicar

- **GitHub Pages (versão original):** em **Settings > Pages**, **Deploy from a branch**, branch `main`, pasta `/ (root)`.
- **Pacotes por ambiente (beta e produção):** `node tools/empacotar.js beta|producao [--url https://...]` gera em `dist/` o pacote, o `.zip` reprodutível e o manifesto SHA-256, com configuração, `noindex` (só na beta) e cabeçalhos de segurança. Nada é publicado automaticamente. Ver [docs/v0.6/ambientes-e-empacotamento.md](docs/v0.6/ambientes-e-empacotamento.md).

## Estrutura

```
index.html        página única
css/style.css     estilos (css/fonts.css: fontes locais em fonts/)
js/config.js      configuração do ambiente (gerada por tools/empacotar.js nos pacotes)
js/app.js         navegação, início, trilhas, quiz, treino, laboratórios, progresso e conquistas
js/rdr.js         reconhecimentos RDR: critérios, selo PNG
js/icones.js      catálogo de ícones de rede (desenho próprio)
js/tema.js        aparência (tema e animações)
js/data-*.js      conteúdo: trilha, plano por estação, quiz, labs, recursos
js/pcap.js        leitor e analisador de capturas
js/progress.js    cálculo automático de progresso
js/store.js       armazenamento do progresso (backup, exportar/importar)
js/sim-*.js       Central de Operações: motor de simulação, terminal, incidentes, avaliação
tests/            testes automáticos (Node e navegador) e capturas sintéticas
docs/evidencias/  resultados de antes/depois das correções
```

## Testes

```bash
npm ci
npm run test:node        # lógica, dados, PCAP, armazenamento
python3 tests/run-ui.py  # interface em navegador real (Playwright)
```

Detalhes, CI e configurações do repositório em [TESTING.md](TESTING.md).

## Mais documentação

[VISION.md](VISION.md) · [ROADMAP.md](ROADMAP.md) · [Central de Operações](docs/central-de-operacoes.md) · [ARCHITECTURE.md](ARCHITECTURE.md) · [TESTING.md](TESTING.md) · [SECURITY.md](SECURITY.md) · [CONTRIBUTING.md](CONTRIBUTING.md) · [CHANGELOG.md](CHANGELOG.md)

## Sobre o conteúdo

- Os links e fatos de cursos, provas e blueprints foram conferidos em 30/11 e 01/12/2026. Cisco, Networking Academy e criadores mudam material com frequência: em caso de dúvida, vale a página oficial.
- O analisador de capturas trabalha por regras (heurísticas). Entrega a hipótese mais bem apoiada pelos pacotes, mas não substitui o Wireshark nem o seu julgamento.
- Projeto independente. Não é afiliado nem endossado pela Cisco.

## Contribuir

Achou um link quebrado, uma pergunta errada ou quer sugerir um recurso gratuito? Abra uma issue ou um pull request. Veja [CONTRIBUTING.md](CONTRIBUTING.md).

## Licença

[MIT](LICENSE).
