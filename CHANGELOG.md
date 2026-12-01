# Changelog

Formato livre, mais recente primeiro. Datas em UTC. A versão publicada continua sendo o commit `d26cf7a` da `main` até aprovação do mantenedor.

## Em desenvolvimento (branch `claude/evolution`, não publicado)

### Fase 4 — Central de Operações de Redes v1
- Nova aba **Central** (`#noc`): fila de chamados, atendimento com chamado, monitoramento, topologia interativa, terminal por equipamento, syslog central, caderno (evidências, hipóteses, mudanças, dicas, diagnóstico e registro), validação e avaliação.
- Motor de simulação com estado compartilhado (`js/sim-core.js`): interfaces, VLAN/tronco, OSPF (vizinhança por estados, DR/BDR, SPF, MTU), BGP (sessões, next-hop, melhor caminho), tabela de rotas, encaminhamento, ping/traceroute com volta, logs e tempo simulado.
- Terminal estilo Cisco IOS (`js/sim-cli.js`, `js/sim-show.js`): abreviações, `?`, Tab, histórico, modos, `no`, `do`, filtros `|`, erros com `^`; terminal Linux mínimo nas estações.
- Três incidentes completos (`js/sim-incidents.js`): OSPF (filial sem ERP), VLAN/tronco (Financeiro do 2º andar), BGP (portal do parceiro). Causa não revelada no título, na topologia nem nos alertas.
- Avaliação (`js/sim-session.js`): evidências, hipóteses, diagnóstico, correção (correção, alternativa, contorno, higiene, desnecessária, prejudicial), validação pós-mudança, documentação e dicas; "resolveu × compreendeu". Comandos de investigação não tiram pontos.
- Progresso: campo opcional `noc` no armazenamento (nota, resolveu, compreendeu, nº de atendimentos). Dados antigos abrem sem alteração.
- Acessibilidade: `.tagc.warn` com cor de texto mais escura (contraste AA).
- Testes: `tests/node/sim-engine.test.js` (22), `tests/node/noc.test.js` (34), 6 verificações novas em `store.test.js`, `tests/ui/noc_test.py` (fluxo completo + axe em desktop/celular, claro/escuro).

### Fase 2 — Análise de sequência TCP
- Retransmissão deixa de ser "sequência menor que a maior já vista". Agora usa intervalos de bytes, lacunas e evidência (timestamp TCP, ACKs duplicados/SACK, IP ID, atraso/RTT).
- Corrigido: reordenação era contada como retransmissão e gerava diagnóstico de perda com confiança alta.
- Novos achados: reordenação, retransmissão espúria e parcial, lacuna indeterminada, duplicata de captura (SPAN), reutilização de conexão, captura assimétrica, tráfego em túnel, QinQ.
- Novo diagnóstico "reordenação" (confiança no máximo média). Diagnóstico de perda rebaixado em captura assimétrica, com duplicatas ou com ICMP de MTU.
- 22 verificações novas em 17 capturas sintéticas (gabarito do gerador; sem comparação com TShark).
- Fuzz (`tests/repro/fuzz_pcap.js`): 10.726 capturas truncadas ou mutadas, 0 exceções, nenhuma análise acima de 2 s.

### Fase 1 — Persistência do progresso
- Novo `js/store.js`: esquema v2, backup antes de modificar, rollback para v1, modos somente-leitura e memória, mesclagem idempotente, várias abas.
- Aba *Sobre > Meu progresso*: exportar, importar (mesclar ou substituir) e ver o estado do armazenamento.
- Corrigido: dados inválidos no `localStorage` (texto, `null`, negativo, infinito) quebravam telas ou geravam `NaN`; JSON corrompido era sobrescrito sem cópia.
- 72 + 73 verificações novas. Antes/depois em `docs/evidencias/fase1-persistencia.txt`.

### Fase 0 — Rede de segurança
- Testes e geradores de capturas versionados; GitHub Actions (Node + Chromium/Firefox/WebKit); teste de privacidade do analisador com o navegador offline; favicon; deploy condicionado a testes verdes (inativo até configuração do mantenedor).

## Publicado
- `d26cf7a` — aba Método de estudo e título mais sóbrio (baseline, tag `baseline-d26cf7a`).
