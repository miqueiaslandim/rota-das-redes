# Roteiro

Estado em 01/12/2026. A versão publicada (`main`, commit `d26cf7a`) não foi alterada. O trabalho abaixo está na branch `claude/evolution` e só vai para a `main` com aprovação do mantenedor.

| Fase | Escopo | Estado |
|---|---|---|
| 0 | Rede de segurança: testes versionados, capturas sintéticas, CI em 3 navegadores, teste de privacidade | Feita; CI verde |
| 1 | Persistência do progresso: esquema v2, backup, rollback, exportar/importar, várias abas | Feita; CI verde no commit `91d5e67` |
| 2 | Análise de sequência TCP baseada em evidência (reordenação x retransmissão x perda) | Implementada e testada localmente; CI do commit final em verificação |
| 3 | Estabilização: revisão do mantenedor, laboratório em simulador, comparação com TShark, ajustes | Aguardando aprovação |
| 4 | Central de Operações de Redes com 3 incidentes completos (OSPF, VLAN/trunk, BGP) | Proposta; só começa após aprovação da Fase 3 |

## Depois (ideias, sem compromisso)

- Evolução do método de estudo, banco de questões maior e avaliações práticas quando fizerem sentido pedagógico (aprovado em direção, ainda sem escopo fechado).
- Terminal simulado e simuladores de protocolos (ARP, TCP, STP, OSPF, BGP, HSRP, NAT).
- Biblioteca de capturas sintéticas com gabarito e comparação com TShark.
- Domínio por estados e repetição espaçada.

## Antes de propor qualquer recurso

Responder: que problema real resolve? Quem usa e quando? Já existe algo parecido aqui? Como é testado? Como é medido o aprendizado? Qual o risco de privacidade? Funciona offline? Quanto custa manter? É acessível? O que não vamos fazer?
