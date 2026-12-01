# Rota das Redes

Trilha gratuita de estudos de redes em português, dos fundamentos ao nível especialista. Uma iniciativa de **Miqueias Landim** ([LinkedIn](https://www.linkedin.com/in/miqueias-landim-507817291)) para a comunidade brasileira de redes, feita com o Claude, da Anthropic.

A ideia é acessibilidade: quem não pode pagar curso ou livro deve conseguir estudar. Por isso a trilha aponta, sempre que possível, para conteúdo gratuito e diz com honestidade o limite de cada fonte.

## O que tem dentro

- **Trilha em 4 linhas e 36 estações:** Fundamentos, CCNA, ENCOR (CCNP) e especialista (CCIE Enterprise Infrastructure). Cada estação diz o que estudar, qual domínio da prova ela cobre e mede o seu progresso sozinha.
- **Quiz com 106 perguntas**, com explicação de cada resposta, XP, níveis e medalhas.
- **Treino de subnetting e VLSM**, calculadora IPv4/IPv6.
- **10 laboratórios com diagramas** e checkpoints, e **11 tickets de troubleshooting**.
- **Central de Operações** (em avaliação, não publicada): atenda chamados numa rede simulada com terminal estilo Cisco IOS, topologia, logs e avaliação do raciocínio (evidências, hipóteses, correção, validação). Três incidentes: OSPF, VLAN/tronco e BGP.
- **Analisador de capturas (.pcap e .pcapng):** lê o arquivo no próprio navegador, sem enviar nada a servidor, e aponta retransmissões, servidor lento, varredura de portas, ARP e DNS estranhos, com o filtro do Wireshark para conferir.
- **Método de estudo:** hábito, técnicas que funcionam, semana-modelo e um temporizador de foco.
- **Recursos:** cursos gratuitos (com a situação de certificado e voucher), canais, ferramentas de laboratório (Packet Tracer, CML-Free, DevNet Sandbox) e uma aba só com fontes oficiais para o CCIE.

O progresso fica salvo no navegador (localStorage) e pode ser exportado e importado em *Sobre > Meu progresso*. Na Central, o atendimento em andamento também fica no navegador, para ser retomado. Não há conta, servidor nem rastreamento; relatos de erro só saem do site se você abrir a issue no GitHub ou copiar o texto.

## Como rodar

É um site estático: HTML, CSS e JavaScript puro, sem dependências nem build.

```bash
git clone https://github.com/miqueiaslandim/rota-das-redes.git
cd rota-das-redes
# abra o index.html no navegador, ou sirva a pasta:
python3 -m http.server 8000
```

## Publicar no GitHub Pages

1. Em **Settings > Pages**, escolha **Deploy from a branch**, branch `main`, pasta `/ (root)`.
2. Em alguns minutos o site fica em `https://miqueiaslandim.github.io/rota-das-redes/`.

## Estrutura

```
index.html        página única
css/style.css     estilos
js/app.js         navegação, trilha, quiz, treino e laboratórios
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
