# RC.6 · Handoff para a revisão independente E9 (Codex)

Preparado em 07/12/2026, ao fim do M5. Implementação e verificação feitas pelo Claude: tudo o que está abaixo é **autorrevisão**. A E9 depende de autorização do mantenedor. Este documento não pede uma nova auditoria geral; aponta onde um olhar independente reduz mais risco.

## Como obter a candidata

- Baseline pública: `4fd1ccd54429d8925214c7dbbf70646ce54d3840`.
- Bundle cumulativo do M5 (`rota-das-redes-rc6-m5.bundle`), **não autocontido**: exige a baseline no repositório de destino. Commit, árvore, SHA-256 e comandos de reconstrução: `CHECKPOINT-M5.txt`.
- Estado do projeto: `MATRIZ-RC6.md` (fonte principal). Plano: `PLANO-MESTRE-RC6.md`. Pareceres por marco: `CHECKPOINT-RC6.md`. Formato, migração e compatibilidade: `MIGRACAO-RECUPERACAO-RC6.md`. Errata: `ERRATA-R2-MATRIZ.md`.
- Testes: `node tests/ensure-fixtures.js && node tests/run-node.js`; interface: `python3 tests/run-ui.py` com o site servido. Versões reais: `tests/integracao/versoes_reais.py`, `versoes_antigas_r2.py`, `entre_origens.py`, `migracao_rc6.py` e `central_rollback_m3.py` (laboratório com rc.5, rc.4, rc.3, rc.2 e b05 na mesma origem).

## Pontos que pedem revisão independente (por prioridade)

1. **CON-02 (concorrência entre abas no início do desafio final).**
   - Correção original em `aaa4ea1` (convergência de abertas vazias em `store.mergeDesafio`).
   - Correção do M5 em `9910886`: redesenho imediato quando a tentativa em tela some; aviso de recusa preservado.
   - Perguntas: a regra de convergência é comutativa e idempotente em todos os casos (com `cq`, `cf`, revisões diferentes, versões de critérios)? Existe outro caminho (entrega, reset, Replace, Central) com o mesmo intervalo entre evento e redesenho? O limite declarado CON02-5 (duas abas que respondem antes da sincronização ficam com duas abertas) é aceitável?
   - Evidências: `integridade_m2_test.py` (cenários 1, 1b, 1c, 1d), logs e roteiros em `evidencias-m5`.
2. **Revisões do banco e errata (`r1`/`r2`).**
   - `js/rdr.js` (`bancoRevisao`, `REVISOES_BANCO`), `js/data-desafios-r2.js`, `js/store.js` (política de revisão na fronteira de persistência, CV-01).
   - Perguntas: alguma tentativa histórica pode ser recorrigida por outra revisão? A associação legada à `r1` é estrita o bastante? O texto dos 14 itens está tecnicamente correto (RR-08, também exige revisão didática humana)?
3. **Esquema 4, cópias e quota (M1, D-16).** Migração com cópia "antes-de-migrar", recusa sem cópia, rotação só depois da operação. Perguntas: há ordem de gravação em que uma falha deixa estado parcialmente gravado?
4. **Central RDR-NT (M3: NT-01, NT-02, NT-03, AD-C).** Rascunho final separado, ausência de XP no final, revalidação na trava, rascunhos no arquivo de progresso com verificação própria.
5. **Contrato da linha do tshark (CQL-01) e filtros IPv6 (PCAP-V6).** `js/pcap.js` (`filtroTerminalOk`, `comandoTshark`, `termoIP`, `termoPorta`), `js/view-pcap.js`. Perguntas: o contrato aceita algo que um shell POSIX interprete? Recusa algo legítimo que um produtor atual emita?
6. **Pacotes (E8).** Reproduzir os SHA-256 registrados; conferir `_headers`, `security.txt` e ausência de arquivos indevidos.

## O que já foi verificado (autorrevisão) e o que não foi

- **Verificado localmente** (Chromium/Chrome for Testing 158, Node 22.23.5): suítes Node e de interface, versões reais na mesma origem, migração, rollback com a rc.5, entre origens em loopback, versões antigas com `r2` e pacotes servidos com `_headers`. Números em `CHECKPOINT-M5.txt`.
- **Não executado:** Firefox, WebKit, Safari real e aparelhos; TShark real; zsh; CodeQL; CI remoto; origens publicadas; formulário de relato privado com login.

## Riscos residuais conhecidos

- Tempo esgotado histórico, único, no `progress_storage_test.py` (E5), não reproduzido em 40 execuções no M5.
- As versões rc.5 e rc.4 exibem uma tentativa `r2` aberta com o texto da `r1`, mas recusam qualquer resposta de forma explícita (somente leitura).
- A beta 0.5 ainda apaga o progresso quando a pessoa pede, com cópia "antes-de-apagar" (D-01).
- O workflow alternativo do GitHub Pages (`deploy.yml`) publica a cópia de `tools/copiar-site.js`: sem `security.txt`, e o GitHub Pages não aplica o `_headers` (CSP e demais cabeçalhos; o `index.html` não traz CSP em `<meta>`).
