# Rota das Redes

Trilha gratuita de estudos de redes em português, dos fundamentos ao nível especialista. Uma iniciativa de **Miqueias Landim** ([LinkedIn](https://www.linkedin.com/in/miqueias-landim-507817291)) para a comunidade brasileira de redes, feita com o Claude, da Anthropic.

A ideia é acessibilidade: quem não pode pagar curso ou livro deve conseguir estudar. Por isso a trilha aponta, sempre que possível, para conteúdo gratuito e diz com honestidade o limite de cada fonte.

## O que tem dentro

- **Trilha em 4 linhas e 36 estações:** Fundamentos, CCNA, ENCOR (CCNP) e especialista (CCIE Enterprise Infrastructure). Cada estação diz o que estudar, qual domínio da prova ela cobre e mede o seu progresso sozinha.
- **Quiz com 106 perguntas**, com explicação de cada resposta, XP, níveis e medalhas.
- **Treino de subnetting e VLSM**, calculadora IPv4/IPv6.
- **10 laboratórios com diagramas** e checkpoints, e **11 tickets de troubleshooting**.
- **Central de Operações (experimental):** três incidentes sintéticos de OSPF, VLAN e BGP, com topologia, terminal simulado, correção, validação e relatório.
- **Analisador de capturas (.pcap e .pcapng):** lê o arquivo no próprio navegador, sem enviar nada a servidor, e aponta retransmissões, servidor lento, varredura de portas, ARP e DNS estranhos, com o filtro do Wireshark para conferir.
- **Método de estudo:** hábito, técnicas que funcionam, semana-modelo e um temporizador de foco.
- **Recursos:** cursos gratuitos (com a situação de certificado e voucher), canais, ferramentas de laboratório (Packet Tracer, CML-Free, DevNet Sandbox) e uma aba só com fontes oficiais para o CCIE.

O progresso fica salvo no navegador (localStorage). Em **Sobre → Dados de estudo**, é possível exportar um backup, validar e restaurar um arquivo. Não há conta, servidor de aplicação nem rastreamento.

## Como rodar

É um site estático: HTML, CSS e JavaScript puro, sem dependências nem build.

```bash
git clone https://github.com/miqueiaslandim/rota-das-redes.git
cd rota-das-redes
# abra o index.html no navegador, ou sirva a pasta:
python3 -m http.server 8000 --bind 127.0.0.1
```

Para testar a branch experimental, execute `git switch codex/next-gen` no checkout que contém a branch. Abra `http://localhost:8000/#noc` para acessar a Central. Use uma porta diferente da que você usa para testar a versão original. O armazenamento local é vinculado à origem (esquema, host e porta).

### Verificações

```bash
npm ci
npm test
npx playwright install chromium
npm run test:browser
```

Os testes usam Node.js 22 ou mais recente. Para a suíte de navegador, `BROWSER=firefox` ou `BROWSER=webkit` seleciona o navegador correspondente depois da instalação pelo Playwright. `CHROMIUM_PATH=/usr/bin/chromium` usa uma instalação local do Chromium. Veja a [auditoria da versão original](docs/BASELINE.md), a [entrega experimental](docs/NEXT-GEN.md) e o [roadmap](ROADMAP.md).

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
js/progress.js    progresso por estação, validação, backup e persistência
js/noc-*.js       cenários e motor da Central de Operações
js/view-noc.js    interface da Central
tests/            testes unitários e testes de navegador
```

## Sobre o conteúdo

- Os links e fatos de cursos, provas e blueprints foram conferidos em 30/11 e 01/12/2026. Cisco, Networking Academy e criadores mudam material com frequência: em caso de dúvida, vale a página oficial.
- O analisador de capturas trabalha por regras (heurísticas). Entrega a hipótese mais bem apoiada pelos pacotes, mas não substitui o Wireshark nem o seu julgamento.
- Projeto independente. Não é afiliado nem endossado pela Cisco.

## Contribuir

Achou um link quebrado, uma pergunta errada ou quer sugerir um recurso gratuito? Abra uma issue ou um pull request.

## Licença

[MIT](LICENSE).
