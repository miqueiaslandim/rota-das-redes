# Validação da remediação 0.6.0-rc.2

Árvore de código e empacotamento exercitada em `b131bb4feb228fa0e18fb0d2b214dcf764829a81`. Comparação de origem com `a1370d17f0771e5f1fc7f457979a81f4371de4ba`. Autoteste e revisão técnica do implementador.

| Achado | Estado observado na origem | Reteste |
| --- | --- | --- |
| PRIV-02/03, FUNC-06 | Replace permitia ressurgimento, falha de quota retornava sucesso e 405 XP esperados viravam 380 com ambas as chaves. | `progress-storage.test.js` 21/21 e `progress_storage_test.py` quatro cenários aprovados. Em Chromium duas abas ganharam 40 XP cada e salvaram 80. Após Replace só o backup escolhido ficou. A quota não apagou os dados. |
| PRIV-01, FUNC-02/04/05 | A rubrica sumia e agregados de tentativas distintas satisfaziam o critério prático. Validação incompleta rendia o bônus. | `noc-history.test.js`, `noc-v2.test.js`, `rdr.test.js`, `roteiros.test.js` e UI passaram no recorte. Nota e rubrica aparecem no histórico. Reteste do roteiro de recuperação e alternativas dos três incidentes. |
| FUNC-03 | f4 caiu de 81% a 61% sem indicação da conquista registrada. | 13 verificações Node e seis de UI. A interface mostra a régua atual, o cálculo anterior e o registro quando presente. Nenhum acerto é criado. |
| PRIV-04 e SEC-03 | Arquivo vazio gerava mérito; campos incoerentes podiam ser interpretados como completos. Na integração, a espera por gravação escondia o resultado da análise. | Cinco verificações de mérito e concorrência na UI, sete de privacidade offline, 11 de formato e 19 grupos PCAP funcionais. Orçamento medido com fixture benigna de 24,25 MiB. Agregação final continua síncrona. |
| PRIV-05/06 | Escopo de limpeza ambíguo. Relato incluía contexto por padrão e o rascunho na URL. | Texto de privacidade explicita escopo. Sete verificações de rubrica e relato, com opt-in e URL sem rascunho. |
| NAVEG-01/02/03 | 16 de 52 verificações de teclado passaram. | 54 de 54 no navegador e dez verificações axe com alternância de rota. |
| SEC-01/04/05/06, LIC-01, TEST-01/02/03 | Assets e MIT ausentes, ZIP variava sob umask, filtro vazio retornava zero. | 11 verificações de pacote; seis fontes HTTP 200; gate estático do Pages; seis verificações do runner. Comparação das umasks passou. CSP efetiva no Chromium em ambos os perfis extraídos. |

## Execução local

Node 24.22.3, Chromium 156 e Playwright 1.62.0. A rodada local selecionou 24 arquivos Node com sucesso e executou recortes funcionais adicionais com 71 verificações do Store, 37 grupos da Central e 19 grupos de PCAP. Os logs incluem contagens, exclusões e erros intermediários. O perfil de produção passou em oito arquivos de interface, incluindo 16 verificações de cabeçalhos e privacidade. O perfil beta passou em 17 verificações de cabeçalhos e privacidade. Na beta, os 19 arquivos locais executados passaram. Dois arquivos mistos ficaram fora da rodada local; as regressões funcionais específicas exercitaram navegação e persistência. O smoke do ZIP sob /rota-das-redes/ também passou, incluindo CSS, JS, fontes e rota PCAP.

```bash
node tests/run-node.js progress-storage
node tests/run-node.js noc-history
node tests/run-node.js pcap-format
node tests/run-node.js empacotar
RR_DIST=dist node tools/empacotar.js beta --url https://rota-das-redes-beta.pages.dev
RR_DIST=dist node tools/empacotar.js producao
mkdir -p /tmp/rdr-beta-rc2
unzip -q dist/rota-das-redes-beta-0.6.0-rc.2.zip -d /tmp/rdr-beta-rc2
python3 tools/servir-pacote.py /tmp/rdr-beta-rc2 8790
```

Em outro terminal, com Playwright e navegador instalados, exercite `RR_URL=http://127.0.0.1:8790/ RR_REQUIRE_HEADERS=1 python3 tests/run-ui.py csp_`. Repita para o perfil produção e valide a beta em subdiretório antes da homologação. Em loopback, as operações devem usar o mesmo host e a mesma porta para verificar concorrência entre abas.

## Artefatos RC2

| Perfil | Arquivos | SHA-256 |
| --- | ---: | --- |
| Beta | 47 | `6a4bee1185e3de416137e815d64cf3a2eda6af4226aadfab783079c9edc991c5` |
| Produção simulada, sem URL institucional | 48 | `d3614edc343ac659dd050e64d88e77a853cba02b3f85c171f2a821c8130eba39` |

Os manifestos e a integridade dos ZIPs passaram, sem arquivos de desenvolvimento no inventário. Verificação direcionada não encontrou assinaturas de chaves privadas e alguns padrões comuns de tokens. Teste sintético de rollback confirmou leitura dos dados comuns em origem separada com 0.5.0-rc.2 e recuperação do ledger a partir do backup moderno. Preservar ambos os backups.

Na primeira rodada de integração, o aviso de recuperação de dados ilegíveis era substituído pelo aviso de falha do espelho v1. O commit `6ce0b34` preserva ambos os avisos e acrescenta cinco verificações. A suíte do GitHub também passou a anotar o nome do arquivo e as primeiras falhas de UI.

O [CI de `b131bb4`, fonte dos arquivos distribuídos](https://github.com/miqueiaslandim/rota-das-redes/actions/runs/47187257018) é separado das verificações locais. As correções foram verificadas localmente no Chromium. Produção real, DNS, painel de hospedagem, aparelhos reais, leitores de tela e conformidade WCAG integral requerem evidências próprias. A triagem e os testes locais são defensivos. O recorte adicional de persistência em Chromium passou 70 verificações no marco anterior, e o de navegação passou 195. O npm audit retornou zero alertas para o lockfile consultado.
