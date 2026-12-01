# Roteiro

Estado em 01/12/2026. A versão publicada (`main`, commit `d26cf7a`) não foi alterada. O trabalho abaixo está na branch `claude/evolution` e só vai para a `main` com aprovação do mantenedor.

**Referência aprovada:** commit `43c2fed` (Fases 0, 1 e 2) é a baseline experimental da estabilização. Existe a tag local `baseline-estabilizacao-43c2fed`; o proxy do ambiente não permitiu enviá-la ao GitHub, então o hash do commit é a referência oficial. O commit `d26cf7a` (tag `baseline-d26cf7a`) segue como referência da versão publicada.

| Fase | Escopo | Estado |
|---|---|---|
| 0 | Rede de segurança: testes versionados, capturas sintéticas, CI em 3 navegadores, teste de privacidade | Aprovada (`43c2fed`) |
| 1 | Persistência do progresso: esquema v2, backup, rollback, exportar/importar, várias abas | Aprovada (`43c2fed`) |
| 2 | Análise de sequência TCP baseada em evidência (reordenação x retransmissão x perda) | Aprovada (`43c2fed`) |
| 3 | Estabilização: pendências abaixo | Parcialmente aberta (ver pendências) |
| 4 | Central de Operações de Redes v1 com 3 incidentes completos (OSPF, VLAN/trunk, BGP) | Autorizada; em desenvolvimento em `claude/evolution` |

## Pendências da estabilização

Registradas na aprovação de 01/12/2026. Nenhuma foi resolvida ainda.

1. **XP em abas simultâneas:** a mesclagem usa o maior valor e pode perder XP ganho ao mesmo tempo em duas abas.
2. **Gravações concorrentes com a mesma revisão** de armazenamento.
3. **Rollback:** recuperação quando a gravação do espelho v1 falhar.
4. **PCAP x TShark:** comparação independente das classificações (hoje o gabarito é o gerador).
5. **Laboratórios:** validação em simuladores, junto com o mantenedor.
6. **Desempenho e memória** no navegador com capturas grandes.
7. **CI:** `actions/checkout@v4`, `setup-node@v4` e `setup-python@v5` geram aviso de que visam Node.js 20 (depreciado, hoje forçado para Node 24). Atualizar quando houver versões novas das actions.
8. **GitHub Pages e proteção da `main`:** configuração definitiva (ver `TESTING.md`).

Para a persistência, avaliar no futuro um modelo de **eventos identificados individualmente**, que contabilize atividades independentes sem duplicar. Não será implementado sem demonstrar a necessidade (por exemplo, com um teste que mostre perda de XP real em uso normal).

## Depois (ideias, sem compromisso)

- Evolução do método de estudo, banco de questões maior e avaliações práticas quando fizerem sentido pedagógico (aprovado em direção, ainda sem escopo fechado).
- Terminal simulado e simuladores de protocolos (ARP, TCP, STP, OSPF, BGP, HSRP, NAT).
- Biblioteca de capturas sintéticas com gabarito e comparação com TShark.
- Domínio por estados e repetição espaçada.

## Antes de propor qualquer recurso

Responder: que problema real resolve? Quem usa e quando? Já existe algo parecido aqui? Como é testado? Como é medido o aprendizado? Qual o risco de privacidade? Funciona offline? Quanto custa manter? É acessível? O que não vamos fazer?
