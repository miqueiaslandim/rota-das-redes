# Arquitetura

Site estático de página única. Sem build, sem framework, sem dependências em runtime.

```
index.html          casca da página; carrega os scripts em ordem
css/style.css       estilos (identidade visual do projeto); css/fonts.css + fonts/: fontes locais (OFL)
js/config.js        configuração do ambiente (versão, beta, indexação, endereço, formulário); gerada por ambiente
js/tema.js          aparência (tema e animações), carregado no <head> para não piscar
js/app.js           roteador por hash (rotas agrupadas no menu), início, trilhas, quiz, treino, labs, progresso, conquistas, Sobre
js/rdr.js           reconhecimentos RDR: catálogo, critérios versionados, avaliação, selo PNG, PDF desligado (UMD)
js/icones.js        catálogo de ícones de rede usado por topo.js e view-noc.js (UMD)
js/data-provas.js   guia de provas Cisco (fontes oficiais com data)
js/store.js         armazenamento do progresso (UMD, testável em Node)
js/gamify.js        XP, níveis, medalhas
js/progress.js      progresso automático por estação
js/net.js           cálculo de IPv4/IPv6, subnetting, VLSM
js/pcap.js          leitor (.pcap/.pcapng) e analisador de capturas (UMD)
js/view-pcap.js     tela do analisador
js/sim-*.js         Central de Operações: motor de simulação, terminal, incidentes e sessão (UMD)
js/view-noc.js      tela da Central de Operações
js/data-*.js        conteúdo: trilha, plano, quiz, labs, recursos, topologias, comandos
js/trainer.js, topo.js, view-*.js   treino, diagramas e telas
tools/              utilitários de desenvolvimento (não carregados pelo site): empacotamento por ambiente, servidor de pacote com _headers, roteiros de laboratório da Central
```

## Decisões

- **UMD nos módulos de lógica.** `store.js`, `pcap.js`, `net.js` etc. funcionam no navegador e em Node, então o mesmo código é testado sem navegador.
- **DOM por `h()`.** A interface é montada com um helper que cria nós e usa texto, nunca HTML em string. Não há `innerHTML` no código.
- **Rotas por hash** (`#treinar`, `#pcap`, `#trilha/ccna`, `#conquistas/rdr-nf`…), compatíveis com GitHub Pages sem configuração. A rota passa por lista fechada; qualquer outra coisa abre o Início. O menu agrupa as telas (Prática, Ferramentas, Progresso) sem mudar as rotas antigas.
- **Ambiente por configuração**, nunca pelo endereço da página (`js/config.js`).
- **CSP estrita** nos pacotes (`script-src 'self'`, `style-src 'self'`, sem `unsafe-*`): estilos dinâmicos só via CSSOM (`el.style`), nunca atributo `style`.
- **Dados separados da lógica** (`data-*.js`), para que testes validem o conteúdo (ids únicos, referências, formato).

## Armazenamento (`js/store.js`)

- Envelope de esquema v2 (`rev`, `epoch`, assinatura do v1) gravado em `rota-das-redes:v2`; o v1 é mantido como espelho para permitir voltar a uma versão antiga.
- **Backup antes de modificar:** se o backup falhar, os dados originais não são sobrescritos.
- Modos `rw` (normal), `ro` (gravação falhou ou há esquema futuro) e `memory` (armazenamento bloqueado ou sem cota): o app continua funcionando e avisa.
- **Mesclagem idempotente** (união de conjuntos, máximo de contadores, nunca soma de XP), usada para importação e para mais de uma aba.
- `epoch` muda só no "zerar tudo", para que outra aba não ressuscite dados apagados.
- Cada campo é saneado ao carregar (tipos errados, negativos, infinitos, `__proto__`). IDs renomeados têm tabela de aliases.
- `navigator.storage.persist()` é pedido uma vez, após o primeiro ganho de XP, e não é tratado como garantia.

## Analisador de PCAP (`js/pcap.js`)

1. Decodifica quadros (Ethernet, VLAN/QinQ, IPv4/IPv6, TCP/UDP/ICMP, ARP, DHCP, DNS…).
2. Acumula contadores por fluxo e por host, com tetos de memória.
3. Gera **achados** (observações com evidência) e depois **diagnósticos** (hipóteses ordenadas por confiança, com passos e comandos). A confiança vem da qualidade da evidência, não da quantidade de pacotes.
4. Sequência TCP (Fase 2): números desenrolados, cobertura por intervalos de bytes, classificação de lacunas por timestamp TCP, ACKs duplicados/SACK, IP ID e atraso relativo ao RTT; sem evidência suficiente, "indeterminado".

Nada é enviado a servidor (verificado por `tests/ui/privacy_test.py`).

## Central de Operações (`js/sim-*.js`, `js/view-noc.js`)

- **Uma fonte de verdade:** o modelo de configuração de cada equipamento. Estado das interfaces, domínios de camada 2, OSPF, BGP, tabela de rotas, logs, ping/traceroute, alertas e topologia são **derivados** dele a cada mudança (`compute`). O terminal só altera a configuração.
- **Tempo simulado** (`lab.clock`) com convergência encurtada; cada condição de adjacência guarda "desde quando" vale (`lab.since`), o que permite estados intermediários, logs periódicos, desfazer "como se nada tivesse acontecido" e envelhecer o cenário.
- **Incidentes são dados** (`sim-incidents.js`): configurações em texto aplicadas pelo próprio terminal, histórico de logs, sondas, evidências, hipóteses, regras de mudança e verificações (`servico`, `raiz`, `protecao`).
- **Avaliação** (`sim-session.js`): validação num clone convergido; mudanças classificadas por regra do incidente ou, se não previstas, por ablação.
- **Retomada por registro de ações** (`sim-session.js`): cada ação guarda o relógio em que aconteceu; restaurar = montar o cenário e reaplicar as ações. O motor é determinístico (sem `Math.random`/`Date.now` na simulação), então o resultado é idêntico; um resumo (sequência de logs, hash das saídas e da configuração) detecta divergência ou adulteração. Gravado em `localStorage` por `view-noc.js` (`rota-das-redes:noc:atendimentos`).
- **Modo avaliação às cegas**: os incidentes têm versões neutras do contexto, do chamado e dos papéis, um catálogo geral de hipóteses (`HIPOTESES`) e critérios de diagnóstico estruturado (`diagAval`).
- **Roteiros de laboratório** (`tools/roteiro-simulador.js` → `docs/roteiros/`): gerados dos mesmos cenários, com verificação automática de cada ponto contra o simulador.
- Detalhes, limites, critérios e roteiro de expansão: [docs/central-de-operacoes.md](docs/central-de-operacoes.md).
