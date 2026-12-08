# Migração do progresso para a 0.6.0-rc.4 (critérios RDR v1.2)

## Formato de dados

O progresso continua no esquema 2, com o mesmo armazenamento (`rota-das-redes:v2`, espelho v1 e cópias de segurança). Nenhum armazenamento paralelo foi criado. A extensão é mínima e aditiva:

- `desafios.<reconhecimento>.tentativas.<id> = { v, ids[], resp[], ini, fim? }`. Guarda só o necessário para recalcular: quais questões, a resposta dada (índice na ordem canônica; -1 = sem resposta), o início e o fim. **Nota e aprovação não são gravadas.**
- Tentativa da Central com `final: 'rdr-nt'`. Só é aceita quando o modo é avaliação.

Saneamento na leitura e na importação:

- tipos, formatos e faixas são validados;
- cada tentativa tem no máximo 60 questões;
- são guardadas no máximo 50 tentativas por reconhecimento, as mais recentes;
- tentativas inválidas são descartadas e registradas como mudança, com cópia de segurança do original, como já acontecia.

## Casos

| Origem | Resultado |
|---|---|
| Beta 0.5.0-rc.2 (exportação) → rc.4 | Importa XP, atividades, Central e PCAP. `desafios` fica vazio. Quem cumpre os pré-requisitos vê "Desafio final disponível" e nenhuma aprovação é criada |
| 0.6 com critérios v1.1 (rc.2/rc.3) → rc.4 | Igual: pré-requisitos preservados, desafio a fazer |
| Combinar (merge) | Une tentativas pelo identificador. A encerrada vence a aberta, e entre duas encerradas vale o primeiro encerramento. Respostas de tentativas diferentes não se somam. Repetir a combinação não duplica |
| Substituir (replace) e Apagar | Seguem a geração nova. Nada de outra geração ressurge |
| Backup editado à mão | Continua sendo dado controlado pela pessoa, sem prova de autenticidade. Tentativa estruturalmente válida conta; inconsistente com o banco é ignorada |

## Abas e versões antigas

- Abas da rc.4 coordenam gravações pela trava e pela geração, como na rc.3.
- Uma aba **anterior** à rc.4 aberta na mesma origem não conhece o campo `desafios`. Ao combinar uma gravação concorrente, ela pode descartá-lo, e também pode descartar a marca `final` da Central.
- Orientação: depois de atualizar, feche as abas antigas e recarregue. É a mesma recomendação da rc.2 para rubricas e eventos de XP.

## Rollback

- Voltar para a rc.3 ou rc.2: a versão anterior lê o esquema 2 e preserva o campo desconhecido `desafios` na leitura. O que pode se perder é o que ela regravar ao combinar dados concorrentes.
- Restaurar uma implantação anterior **não restaura dados**. O caminho é o backup exportado antes da troca.
- Selos baixados não mudam com rollback nem com atualização.

## Verificações executadas

- `tests/node/desafio.test.js`, 26 testes: migração, saneamento, limites, merge, replace e RDR-NT.
- `tests/ui/desafio_test.py`, 53 verificações: fluxo real, recarga, entrega única, reset em outra aba, falha de gravação, celular e temas.
- `tests/ui/conquistas_test.py` e `tests/ui/csp_test.py`, com o estado v1.2.
