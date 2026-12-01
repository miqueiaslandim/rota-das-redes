# Segurança e privacidade

## Princípios

- **Nada sai do navegador.** O site é estático e não tem servidor, conta, analytics ou rastreamento. O arquivo de captura aberto no analisador é lido localmente.
- **Progresso local.** Fica em `localStorage`. Exportar e importar é manual (aba *Sobre > Meu progresso*).
- **Dados sintéticos.** Capturas e exemplos do repositório são sempre gerados. Nunca use dados corporativos reais ou confidenciais em testes, issues ou pull requests.

## O que é verificado automaticamente

`tests/ui/privacy_test.py` deixa a página carregar, coloca o navegador **offline** e analisa uma captura. Falha se houver qualquer requisição (inclusive ao mesmo domínio) ou chamada a `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `sendBeacon`, `Worker`, `importScripts` ou `Image` com `src` novo, ou se existir Service Worker. Também faz uma busca estática por APIs de rede nos scripts.

Limite: isso prova o comportamento nos caminhos instrumentados. Não é prova formal de ausência de exfiltração.

## Entrada não confiável

Arquivos `.pcap/.pcapng` e JSON de progresso importado são tratados como não confiáveis. No JSON importado: limite de 1 MB, campos validados e saneados, chaves como `__proto__` ignoradas. No analisador: tetos nas tabelas internas (fluxos, origens, conjuntos) para que uma captura hostil não esgote a memória por esse caminho; o tamanho do arquivo em si não tem teto e capturas acima de 100 MB não foram medidas. O texto vindo da captura entra na página por `textContent`/nós de DOM (helper `h()`), nunca como HTML. Não usar `innerHTML` reduz o risco de XSS, mas **não o elimina**; novos usos de HTML dinâmico exigem revisão.

## Relatar uma vulnerabilidade

Use *Security > Report a vulnerability* no repositório (relato privado) ou abra uma issue sem detalhes sensíveis pedindo contato. Não inclua capturas reais nem dados de produção.
