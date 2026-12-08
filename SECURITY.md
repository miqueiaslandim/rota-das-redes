# Segurança e privacidade

## Princípios

- **Processamento local, sem telemetria própria.** O site é estático e não tem servidor de aplicação, conta, analytics ou rastreamento próprios. Desde a 0.6 as fontes também são do próprio site (antes vinham do Google Fonts).
  - O arquivo de captura aberto no analisador é lido e analisado no navegador; o site não o envia.
  - Carregar o site gera requisições HTTP normais à hospedagem (Cloudflare Pages ou GitHub Pages), que pode tratar dados técnicos de conexão (IP, navegador) conforme as políticas dela. O projeto não define essas políticas.
  - Links e formulários externos (GitHub, formulário da beta, LinkedIn, cursos) só são abertos por ação da pessoa e seguem as regras desses serviços.
- **Progresso local.** Fica em `localStorage`, com cópias de segurança locais antes de restaurar ou apagar. Exportar e importar é manual e voluntário (*Progresso > Meu progresso*); o arquivo baixado fica sob controle da pessoa. Por ficar no navegador, pode ser alterado por quem o controla: XP, medalhas e reconhecimentos RDR são registro pessoal, **não** credenciais verificáveis.
- **Nome no selo RDR** (opcional) só existe na memória da página; não é guardado nem enviado.
- **Cabeçalhos dos pacotes** (`tools/empacotar.js`): CSP estrita (`default-src 'none'`, `script-src 'self'`, sem `unsafe-inline`/`unsafe-eval`), `nosniff`, `frame-ancestors 'none'`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, COOP/CORP. HSTS só depois de validar o HTTPS do domínio.
- **Dados sintéticos.** Capturas e exemplos do repositório são sempre gerados. Nunca use dados corporativos reais ou confidenciais em testes, issues ou pull requests.

## O que é verificado automaticamente

`tests/ui/privacy_test.py` deixa a página carregar, coloca o navegador **offline** e analisa uma captura. Falha se houver qualquer requisição (inclusive ao mesmo domínio) ou chamada a `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `sendBeacon`, `Worker`, `importScripts` ou `Image` com `src` novo, ou se existir Service Worker. Também faz uma busca estática por APIs de rede nos scripts.

Limite: isso prova o comportamento nos caminhos instrumentados. Não é prova formal de ausência de exfiltração.

## Entrada não confiável

Arquivos `.pcap/.pcapng` e JSON de progresso importado são tratados como não confiáveis. No JSON importado, há limite de 1 MB, saneamento dos campos e descarte de chaves como `__proto__`.

O analisador aceita até 100 MiB. Valida os cabeçalhos, os comprimentos dos pacotes e blocos, as opções lidas e as referências a interfaces de cada seção PCAPNG. Se a leitura falhar antes de obter um pacote, apresenta o motivo. Se houver um trecho já lido, mostra o resultado parcial com aviso. A interface faz a leitura em fatias e pode ser cancelada entre elas. Ainda há processamento síncrono no fechamento do relatório, e o tempo e a memória variam com a captura e o navegador. O teto de tamanho e os limites internos não representam uma garantia de desempenho máximo.

O texto vindo da captura entra na página por `textContent` e nós de DOM via `h()`. Qualquer uso futuro de HTML dinâmico exige revisão do contexto de entrada.

## Relatar uma vulnerabilidade

Use o **relato privado do GitHub**: na [página Security do repositório](https://github.com/miqueiaslandim/rota-das-redes/security), escolha *Report a vulnerability*. É preciso entrar com uma conta do GitHub. O `/.well-known/security.txt` dos pacotes aponta para a mesma página.

**Não publique detalhes da vulnerabilidade** em issues, discussões ou pull requests, nem capturas reais, dados pessoais, senhas ou tokens. Issues públicas servem para problemas comuns e sugestões. Se o relato privado estiver indisponível, abra uma issue pedindo **apenas** um contato privado, sem descrever o problema.

Situação do canal: em 06/12/2026, a página Security pública mostrava o botão *Report a vulnerability*, que leva ao formulário em `/security/advisories/new`. O mantenedor ainda precisa confirmar que o formulário abre com login e que as notificações chegam.

Relatório da última auditoria (automatizada e assistida por IA, não é pentest independente): [`docs/seguranca/relatorio-0.6.md`](https://github.com/miqueiaslandim/rota-das-redes/blob/06f4abb865b39b2ed48c5e6f42a0feeae301a892/docs/seguranca/relatorio-0.6.md). Modelo de ameaças: [`docs/seguranca/modelo-de-ameacas.md`](https://github.com/miqueiaslandim/rota-das-redes/blob/06f4abb865b39b2ed48c5e6f42a0feeae301a892/docs/seguranca/modelo-de-ameacas.md). Os dois links apontam para a versão desses documentos no repositório (commit `06f4abb`), porque eles não vão nos pacotes do site.
