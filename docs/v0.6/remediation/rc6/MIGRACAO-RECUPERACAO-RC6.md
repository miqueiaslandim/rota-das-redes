# RC.6 · Migração, recuperação, compatibilidade e capacidades (M1 a M5)

Escopo: o armazenamento local da candidata RC.6 (branch local `claude/v0.6-rc6`), em desenvolvimento. Não é procedimento de publicação. As evidências estão em `evidencias/` e na `MATRIZ-RC6.md`.

## 1. Formato e identificadores

| Identificador | Valor na RC.6 | O que é |
|---|---|---|
| Versão da aplicação | `0.6.0-rc.5` (sem mudança até o empacotamento, M5) | rastreio do software |
| Esquema de armazenamento (`schema`) | **4** | formato do envelope; versões que conhecem só até o 3 abrem em somente leitura |
| Revisão do banco (`rb` na tentativa) | `r1` (histórica) e **`r2` (ativa, E5)** | conteúdo das 75 questões contra o qual a tentativa é corrigida. `r1` congelada em `tests/fixtures/catalogo-r1`; `r2` = `r1` + 14 itens da errata (D-03), congelada em `tests/fixtures/catalogo-r2`. Sem o campo, a tentativa só recebe `r1` se vier de dados legados (esquema ≤ 3, espelho `v1` ou cópia ≤ 3) **e** for consistente com o banco `r1` (critérios v1.2, IDs do banco, sem repetição, respostas válidas); senão, fica com revisão indeterminada (`null`): guardada, sem nota e sem retomada. Dados do esquema 4 sem o campo também ficam indeterminados (CV-01). Cada tentativa é corrigida e retomada pela própria revisão; não há migração de tentativas entre revisões |
| Revisão do cenário (`rc` na tentativa final do RDR-NT) | `r1` | definição dos três incidentes da Central (`js/sim-incidents.js`, inalterado desde `6f79215`) |
| Versão dos critérios RDR (`v` na tentativa) | `1.2` | regra de aprovação (corte de 80%, tamanho da forma) |
| Revisão da forma | não é campo próprio | a forma de uma tentativa é a lista `ids` gravada nela, mais o banco da revisão `rb`; a ordem das alternativas é `ordemOpcoes(id, questão, n)` |
| Revisão da rubrica | `rubric` (já gravado pela Central) | rubrica com que a nota da Central foi dada |

As chaves continuam as mesmas: `rota-das-redes:v2` (envelope), `rota-das-redes:v1` (espelho), `rota-das-redes:backup:*` (cópias, no máximo 3 na rotação) e `rota-das-redes:noc:*` (rascunhos e preferências da Central, fora do envelope). Não há chave canônica nova (D-01).

**Rascunhos da Central (M3, NT-01):** dentro de `rota-das-redes:noc:atendimentos`, o rascunho do desafio final RDR-NT tem endereço próprio, `final:<incidente>`; antes usava `avaliacao:<incidente>`, o mesmo do atendimento comum. Um rascunho final no endereço antigo (gravado pela rc.5) passa ao novo na leitura. Se houver um em cada endereço, fica o mais recente. A rc.5 ignora o endereço novo e, com o esquema 4, não grava atendimentos (`central_rollback_m3.py`).

**Arquivo de progresso (M3, AD-C, D-04):** bloco **opcional** `central` (`{ v: 1, itens }`) com os atendimentos em andamento, fora de `data` e com verificação própria (`checkCentral`). A verificação detecta corrupção; não é controle de segurança. Regras:
- Sem atendimentos em andamento, o arquivo é idêntico ao formato anterior.
- O bloco entra só se o arquivo continuar dentro de 1 MiB; se não couber, fica de fora, com aviso.
- Um bloco inválido é recusado inteiro, e o progresso continua importável.

## 2. Migração para o esquema 4

1. **Carregar não grava.** Ler dados de esquema 2 ou 3 (ou só o `v1` legado) não cria cópias nem altera nada.
2. **Associação de revisão (aprovação 6.2).**
   - Tentativas sem `rb` vindas de dados anteriores ao esquema 4 recebem `rb = r1` **só** quando são consistentes com o banco r1: critérios `1.2`, todas as questões do reconhecimento, sem repetição, respostas dentro das alternativas.
   - As demais ficam com `rb = null` (revisão indeterminada): guardadas, sem nota, não retomáveis.
   - No esquema 4, uma tentativa sem `rb` também vira `null`, nunca `r1`, e a mudança é registrada com cópia do original.
   - Tentativas finais da Central sem `rc` recebem `r1` só quando legadas e de um dos três incidentes.
3. **Cópia bruta antes da primeira gravação do esquema 4.**
   - O texto exato do envelope anterior (ou do `v1` que o espelho vai reescrever) vai para `rota-das-redes:backup:<data>|antes-de-migrar`, sem descartar as cópias existentes.
   - Uma cópia idêntica já guardada, de qualquer motivo, é reaproveitada.
4. **Sem cópia, sem gravação.** Se a cópia não puder ser guardada (por exemplo, quota), a página entra em somente leitura com aviso, e o envelope anterior fica intacto.
5. **Interrupção.** Se a cópia foi guardada e a gravação do envelope falhou, o envelope anterior continua íntegro. A próxima gravação reaproveita a cópia e não a duplica. Não se presume atomicidade entre chaves: cada passo é verificável sozinho.
6. **Depois de migrar:** notas, aprovações, tentativas abertas, marca final do NT e XP iguais aos de antes (`caracterizacao-rc6.test.js`, `migracao_rc6.py` M1).

## 3. Recuperação

| Situação | Caminho pela interface existente | Evidência |
|---|---|---|
| Voltar ao estado anterior à migração | Meu progresso → cópia "antes-de-migrar" → **Baixar** → **Restaurar de arquivo** → **Substituir** | `migracao_rc6.py` M2 e M4; `migracao-rc6.test.js` |
| Desfazer um "Apagar" ou um "Substituir" | cópia "antes-de-apagar" ou "antes-de-importar" → Baixar → Restaurar de arquivo | `caracterizacao-rc6.test.js` (Reset e recuperação) |
| Aba da beta 0.5 aberta na mesma origem apagou (exceção D-01) | cópia "antes-de-apagar" gravada pela própria 0.5 → Restaurar | `migracao-rc6.test.js` [K] |
| Arquivo maior que 1 MB | recusado; nada é alterado | `migracao-rc6.test.js` |
| Atendimentos da Central em andamento (M3, AD-C) | **Baixar meu progresso** (inclui o bloco `central`, quando cabe) → **Restaurar de arquivo**. Substituir: os atendimentos passam a ser os do arquivo, na nova geração. Combinar: entram os que não existem no navegador; o local do mesmo endereço é mantido. Restaurar só torna retomável: não encerra, não corrige, não aprova e não dá XP. O final restaurado só é retomado com os pré-requisitos (NT-03). | `m3-central.test.js`; `central_final_test.py` (AD-C) |


Não são recuperáveis:
- dados que nunca estiveram numa cópia (por exemplo, aprovações perdidas na rc.4);
- atendimentos em andamento que não estão num arquivo baixado: as cópias de segurança internas e os arquivos baixados antes do M3 não os contêm. A interface avisa isso em Meu progresso.

## 4. Compatibilidade (dados gravados pela RC.6, esquema 4)

| Versão | Abrir depois | Aba aberta antes, gravando | Apagar (aba antiga) | Importar backup da RC.6 |
|---|---|---|---|---|
| 0.6.0-rc.5 (`500d250`) | somente leitura | não grava | recusa | recusa |
| 0.6.0-rc.4, rc.3, rc.2 | somente leitura | não grava | recusa | recusa |
| beta 0.5.0-rc.2 (`aaac2e0`) | somente leitura | não grava | **grava** (save com `force`; exceção conhecida, recuperável pela cópia) | recusa |

**Revisão `r2` do banco.** Estado anterior (E5): o que as versões antigas exibiam para uma tentativa `r2` não tinha sido exercitado. Estado atual (M5, `versoes_antigas_r2.py`, 25/25, Chromium, versões reais na mesma origem): a rc.6 gravou uma aprovação `r2` e uma tentativa `r2` aberta com 2 respostas. Depois, cada versão antiga abriu o reconhecimento e tentou continuar e responder.

| Versão | O que exibe | Ao responder na tentativa `r2` aberta | Progresso, cópias e rascunhos |
|---|---|---|---|
| rc.5 e rc.4 | a aprovação `r2` com a mesma nota (20 de 20, aprovada) e a tentativa aberta para continuar; o texto dos itens corrigidos é o da `r1`, que elas conhecem | recusa explícita: "Não consegui gravar no navegador. Nada foi registrado; tente de novo." | inalterados; de volta à rc.6, tudo igual |
| rc.3 e rc.2 | não têm o desafio final; mostram só os pré-requisitos | não se aplica | inalterados |
| beta 0.5 | sem página de reconhecimento | não se aplica | inalterados (a exceção do "Apagar", acima, continua) |

A nota exibida pela rc.5 e pela rc.4 coincide porque as duas corrigem pela posição canônica da alternativa correta (`opts[0]`), igual nas duas revisões. É uma coincidência do formato, não uma garantia: a rc.6 continua sendo a única que corrige pela revisão. A única chave que a versão antiga regrava é `rota-das-redes:ultima`, que guarda a última rota visitada; ela não é progresso.

Fontes: `migracao-rc6.test.js` [K] (Node, Store literal de cada versão), `versoes_reais.py` (62 verificações com as versões reais na mesma origem) e `migracao_rc6.py` M3, no Chromium. **Firefox e WebKit: não executados** (indisponíveis neste ambiente). Compatibilidade integral **não** é declarada por causa da exceção da 0.5 (D-01: a RC.6 não será servida na origem da beta 0.5).

**Entre origens** (GitHub Pages, Cloudflare Pages, `beta.rotadasredes.com.br`, `rotadasredes.com.br`): não há migração automática, e cada endereço tem o seu armazenamento. Procedimento (adendo D), também resumido ao estudante em "Meu progresso" (D-12):
1. Na origem anterior, "Meu progresso" → **Baixar meu progresso**.
2. Conferir o arquivo: ele precisa abrir na prévia sem erro (o formato traz verificação própria). Se quiser, guarde o SHA-256 dele.
3. Abrir o site no endereço de destino.
4. "Restaurar de arquivo": a prévia mostra o que há no arquivo e o que já há neste navegador.
5. Escolher **Combinar** (une) ou **Substituir** (o arquivo vira a referência; uma cópia "antes-de-importar" fica guardada).
6. Esperar a confirmação ("Progresso combinado." ou "Progresso restaurado.").
7. Recarregar a página.
8. Conferir notas, tentativas, XP e reconhecimentos.

Teste de laboratório (M5, `tests/integracao/entre_origens.py`, 14/14, Chromium, origens `127.0.0.1:8950` e `127.0.0.1:8007`): rc.6 → rc.6 com Substituir e com Combinar, e rc.5 real → rc.6. As notas `r1` e `r2`, a tentativa aberta, o XP e a associação legada à `r1` chegaram ao destino. O destino não via nada da origem antes da importação, e a origem não mudou. Backups dos esquemas 2 e 3 são importados pela RC.6. **Não executado:** origens publicadas, Firefox e WebKit.

## 5. Limites de armazenamento (medidos em bytes UTF-8)

| Limite | Valor | Verificação |
|---|---|---|
| Arquivo de progresso importável | 1 MiB (1.048.576 bytes) | `parseImport` mede bytes; o app também confere `File.size` |
| Tentativas por reconhecimento (questões) | 50 mais recentes + a primeira aprovada (corrigida pela própria revisão) | `integridade-rc5.test.js`, `versionamento-rc6.test.js` |
| Tentativas da Central por incidente | 500 mais recentes + uma por categoria de evidência (final aprovada, tentativa completa, avaliação às cegas); as retiradas entram no resumo agregado, que não muda | `migracao-rc6.test.js` |
| Cópias de segurança | 3 na rotação, feita só depois da operação concluída; sob quota, nenhuma é apagada (D-16) | `store.test.js`, `quota-d16.test.js` |
| Maior estado orgânico medido | 837.722 bytes (conteúdo real, todos os históricos no limite, 5.000 eventos de XP) | `migracao-rc6.test.js` |
| Combinação cujo resultado passaria de 1 MiB | recusada; nada muda | `migracao-rc6.test.js` |
| Tentativas abertas concorrentes da mesma prova (CON-02) | as abertas **sem nenhuma resposta** convergem para uma (com resposta: as vazias saem; todas vazias: a mais antiga); respostas, entregas, conflitos e abertas não retomáveis nunca saem | `con02-corrida.test.js`, `integridade_m2_test.py` |
| Estado gravado acima de 1 MiB (só por dados criados à mão) | gravado, com aviso; nada é apagado | `migracao-rc6.test.js` |

A quota do navegador não é presumida.

**Política de quota e cópias (D-16, decidido em 06/12/2026, em vigor desde `4a10773`):**
- Sem espaço, a gravação **falha**. O envelope anterior e **todas** as cópias ficam intactos; nada é apagado para abrir espaço. A pessoa vê "armazenamento cheio", e nenhum XP, aprovação ou avaliação aparece como confirmado. Quando houver espaço, o estado em memória é gravado uma única vez.
- Uma cópia só vale se, relida, for idêntica ao texto. Sem cópia confirmada, migração, Reset, Replace e importação não prosseguem.
- A rotação normal (3 cópias) acontece só depois da gravação bem-sucedida da operação associada e nunca apaga as cópias que a garantem. O `v1` ilegível, que nunca é reescrito, roda logo após a criação confirmada da cópia.
- Uma cópia idêntica já guardada é reaproveitada, com o rótulo original, para recarregar sem gravar não acumular cópias.
- **Limites desta política:** a proteção vale por aba (outra aba que conclua uma gravação faz a própria rotação, mantendo as 3 mais novas); versões antigas abertas na mesma origem seguem a política delas.

## 6. Matriz de capacidades (AD-G)

| Situação do navegador | O que funciona | O que não é garantido | Como a pessoa fica sabendo |
|---|---|---|---|
| Web Locks disponível, armazenamento gravável | tudo; operações entre abas serializadas | — | — |
| **Sem Web Locks** | tudo; gravação simultânea detectada (`wid`) e reconciliada quando a outra aba recebe o evento | exclusão mútua entre abas; se uma aba fechar antes de receber a gravação da outra, o que só ela tinha registrado se perde | aviso em Meu progresso (`#pg-sem-locks`) |
| Contexto inseguro ou API ausente | igual a "sem Web Locks" | igual | igual |
| Armazenamento bloqueado (modo só memória) | estudo e feedback; progresso só enquanto a página estiver aberta; baixar a cópia | nada é gravado | mensagem em Meu progresso; cabeçalho de XP mostra 0 gravado e o restante como "não salvo" |
| Somente leitura (dados de versão mais nova, cópia de migração impossível, ilegível sem cópia) | leitura e estudo; baixar a cópia | gravação | mensagem específica em Meu progresso |
| Quota cheia | estudo e feedback; o estado anterior fica intacto | o que foi feito depois | mensagem "armazenamento cheio"; XP aparece como "não salvo" e nenhuma recompensa é anunciada como confirmada (TEC-01) |

Distinção para a pessoa (TEC-01, adendo G):
- **Feedback educativo:** a correção da resposta aparece sempre.
- **Progresso temporário:** "+N não salvo" no cabeçalho, ou "XP ainda não salvo" na resposta.
- **Progresso confirmado:** o saldo do cabeçalho, que é o gravado.
- **Avaliação encerrada:** só depois da gravação confirmada na mesma geração.
- **Reconhecimento disponível:** revalidado no momento de emitir (CON-03).
