# 0.6.0-rc.5 — integridade das avaliações RDR

Data: 05/12/2026. Branch `claude/v0.6-rc5-integrity`, criada a partir de `81e8830` (rc.4 documental; código idêntico a `700dd20`). A branch `claude/v0.6-rc3`, auditada pelo Codex, não foi alterada.

Esta é uma **autorrevisão**: Claude implementou e verificou. Ela não substitui a auditoria independente do Codex, que segue incompleta.

**Escopo:** só persistência e integridade das avaliações. Critérios RDR v1.2, banco de 75 questões, gabaritos, rubricas, incidentes e XP **não mudaram**. A mudança do esquema de armazenamento (2 para 3) é técnica e não muda critério educacional.

## Problemas (achados do Codex, reproduzidos de forma independente)

Os quatro foram reproduzidos com as versões reais servidas lado a lado na mesma origem (`http://127.0.0.1:8950/<versão>/`), pela interface, com dados sintéticos.

Evidências:

- antes da correção: [evidencias/repro-baseline-rc4-700dd20.log](evidencias/repro-baseline-rc4-700dd20.log), 17 falhas em 29 verificações;
- depois da correção: [evidencias/versoes-reais-rc5-local.log](evidencias/versoes-reais-rc5-local.log), 50/50.

### P1 · Aprovação apagada pelo limite de tentativas

- **Classificação:** corrigido e validado no escopo testado.
- **Evidência:** reproduzido pela interface normal. Aprovação pelo fluxo real, seguida de 50 tentativas reprovadas pelo fluxo real, seguida de recarga: o estado passou de "Reconhecimento obtido" para "Desafio final não aprovado", com 51 tentativas guardadas.
- **Esperado:** a aprovação válida continua depois de qualquer número de tentativas, e o histórico continua limitado.
- **Causa:** `asDesafio` (`js/store.js`) mantinha só as 50 tentativas mais recentes. A aprovação é a mais antiga e era descartada no saneamento da recarga. Vale para NF, NP e AN. O histórico da Central (RDR-NT) não usa esse limite; ali o limite genérico é de 5000 itens por mapa.
- **Correção:** o limite mantém as 50 mais recentes **e** a primeira tentativa encerrada que, recorrigida pelas regras atuais (`RDR.corrigir`, chamada pelo `protegeTentativa` de `js/app.js`), está aprovada. É no máximo uma por reconhecimento (limite efetivo: 51).
  - A tentativa fica guardada inteira (questões e respostas). Nenhuma marca ou nota é aceita no lugar dela.
  - Tentativas abertas, abandonadas ou com campo forjado não são protegidas.
  - A ordem é determinística: por `fim` e depois por `id`.
- **Critério de aceite:** aprovação preservada depois da 51ª e da 80ª tentativa (NF, NP e AN), ao exportar e importar (substituir e combinar), sem ressurgir depois de apagar ou de substituir por um backup sem ela.
- **Resultado:** `integridade-rc5.test.js` e o cenário R1 com versões reais aprovados.
- **Limitação residual:** a proteção depende do banco de questões. Se uma versão futura mudar o banco ou os critérios, a recorreção segue as regras dessa versão. Isso faz parte do versionamento dos critérios e não é tratado aqui.

### P2 · Resposta perdida entre duas abas da rc.4 (com Web Locks)

- **Classificação:** corrigido e validado no escopo testado.
- **Evidência:** reproduzido pela interface normal.
  - A aba A responde Q1.
  - A aba B continua a mesma tentativa e responde Q2.
  - A aba A troca Q1.
  - A aba B responde Q3.
  - Resultado gravado: `[0, 0, 0]`. A troca da aba A foi desfeita.
- **Causa:** `mergeDesafio` escolhia uma cópia inteira da tentativa aberta, a com mais respostas. No empate, decidia por comparação de texto. A trava serializa a gravação, mas a combinação com o estado desatualizado da outra aba reintroduzia a resposta antiga.
- **Correção:** cada resposta registra seu horário (`at[i]`). Tentativas abertas com as mesmas questões são combinadas questão a questão, e vale a resposta gravada por último. No empate de horário, o desempate é determinístico e comutativo.
  - Encerrada vence aberta. Entre duas encerradas, vale o primeiro encerramento.
  - Cópias inconsistentes (questões diferentes) não se combinam.
  - Tentativas diferentes nunca se misturam.
  - A interface já recusava editar uma tentativa encerrada depois de absorver a outra aba; isso não mudou.
- **Critério de aceite:**
  - respostas a questões diferentes preservadas;
  - a troca mais recente prevalece;
  - a tentativa encerrada não é alterada;
  - entrega única;
  - reset em outra aba não ressuscita a tentativa.
- **Resultado:** Node aprovado. R2 com interface real aprovado.

### P2b · Sem Web Locks: gravação simultânea perdia uma resposta (achado novo nesta execução)

- **Classificação:** corrigido e validado no escopo testado.
- **Evidência:** reproduzido pela interface normal, com `navigator.locks` removido e duas abas respondendo questões diferentes ao mesmo tempo.
  - Primeira execução: 20 de 20 rodadas sem perda. Esse resultado favorável não se repetiu.
  - Execuções seguintes: perda em 2 de 20, 4 de 30 e 6 de 30 rodadas, inclusive depois da primeira tentativa de correção.
  - Nas rodadas com perda, **as duas abas mostravam a resposta como registrada**.
- **Causa demonstrada:** as duas abas leram a rev N e gravaram a mesma rev N+1. A segunda gravação sobrescreveu a primeira. Como a rev era igual, nem a leitura do evento `storage` (`absorb`) nem a gravação seguinte (`save`) perceberam a mudança.
  - Afeta qualquer dado, não só os desafios.
  - É anterior à rc.5. É a "garantia condicional sem Web Locks" registrada desde a rc.2.
- **Correção:** cada gravação recebe um identificador (`wid`) no envelope.
  - Mesma rev com `wid` diferente é tratada como mudança: `save` e `absorb` combinam em vez de ignorar.
  - Ao receber a gravação da outra aba, se o armazenamento não tiver uma resposta mais recente ou uma entrega que esta aba registrou, ela grava de novo (`desafioFaltando`, em `js/app.js`).
  - A combinação é idempotente, então converge.
- **Resultado:**
  - 30 de 30 rodadas sem perda (Chromium local).
  - Cenário R7 (20 rodadas) aprovado localmente e no CI nos três motores.
  - Teste Node com mesma rev e `wid` diferente: falha no código anterior e passa agora.
- **Limitação residual:**
  - Se a aba for fechada antes de receber a gravação da outra, o que só ela tinha registrado se perde.
  - Para dados fora do desafio, a recomposição só acontece na próxima gravação daquela aba.
  - Sem Web Locks continua não havendo exclusão mútua. Não há garantia absoluta.

### P3 · Versões antigas na mesma origem apagando desafios

- **Classificação:** corrigido e validado no escopo testado. Resta **uma exceção documentada** na beta 0.5, descrita abaixo.
- **Evidência:** reproduzido pela interface normal.
  - Com a aba antiga (rc.3, rc.2 ou beta 0.5) aberta **antes** da aprovação, uma resposta de quiz nela apagava `desafios`. A rc.4 voltava para "Desafio final disponível".
  - Com a aba aberta **depois** da aprovação, os desafios sobreviviam, porque essas versões repassam campos desconhecidos.
- **Causa:** as versões antigas combinam só os campos que conhecem e gravam a cópia em memória por cima. Todas usam o esquema 2.
- **Correção:** o esquema passa a ser o 3, com o mesmo envelope e as mesmas chaves (`rota-das-redes:v2`, espelho `v1`). Verifiquei, no código real de cada versão (cópias literais em `tests/fixtures/stores-antigas/`), que beta 0.5, rc.2, rc.3 e rc.4:
  - ao carregar um esquema maior, abrem em **somente leitura** ("versão mais nova");
  - numa aba já aberta, o `save` relê o envelope e entra em somente leitura antes de gravar;
  - recusam importar o backup do esquema 3.
  - rc.2, rc.3 e rc.4 também recusam "apagar" e importar.
- **Critério de aceite:** a atividade numa versão antiga não apaga aprovações, respostas, histórico, marca final, XP nem progresso, e a versão antiga avisa que está em somente leitura.
- **Resultado:** R3 aprovado para rc.4, rc.3, rc.2 e b05, com a aba aberta antes e depois da aprovação. O aviso aparece na área de progresso da versão antiga.
- **Exceção (limitação residual):**
  - **Versão afetada:** beta 0.5.
  - **Caminho de gravação:** o "Apagar meu progresso" da 0.5 grava com `save({ force: true })`, que não confere o esquema.
  - **Dados em risco:** todo o progresso. É uma exclusão pedida pela pessoa, numa aba da 0.5 aberta antes da atualização e que não gravou nada desde então.
  - **Limitação técnica:** não é possível corrigir uma versão antiga já aberta no navegador.
  - **Mitigação:** antes de apagar, a 0.5 guarda a cópia "antes-de-apagar" com o envelope do esquema 3. A rc.5 baixa essa cópia e a restaura pela própria interface (cenário R6, aprovado).
  - **Risco residual:** quem apagar na 0.5 e não restaurar fica sem o progresso.
  - **Proposta mínima:** quando a beta for atualizada, a 0.5 deixa de ser servida na mesma origem. Fora isso, não há tratamento técnico possível sem alterar a 0.5.

### P4 · Marca final do RDR-NT descartada por versões antigas

- **Classificação:** corrigido e validado no escopo testado.
- **Evidência:** reproduzido pela interface normal. Em todas as versões antigas, com a aba aberta antes **ou** depois, a tentativa da Central mantinha a nota 85 e perdia `final: 'rdr-nt'`.
- **Causa:** o saneamento das versões antigas (`asAttempt`) lista os campos aceitos e descarta o `final`.
- **Correção:** o esquema 3 (P3) impede que essas versões gravem. Na rc.5 a marca sobrevive a recarga, combinação, exportação e importação. Não é atribuída retroativamente a tentativas sem ela.
- **Resultado:** R4 aprovado em todas as versões, e Node aprovado.

## Matriz de compatibilidade (dados gravados pela rc.5, esquema 3)

| Versão | Abrir depois | Aba aberta antes, gravando | Apagar (aba antiga) | Importar backup da rc.5 |
|---|---|---|---|---|
| beta 0.5.0-rc.2 (`aaac2e0`) | somente leitura | não grava (somente leitura) | **grava** (voluntário; cópia restaurável) | recusa |
| 0.6.0-rc.2 (`ae05359`) | somente leitura | não grava | recusa | recusa |
| 0.6.0-rc.3 (`62595e3`) | somente leitura | não grava | recusa | recusa |
| 0.6.0-rc.4 (`700dd20`) | somente leitura | não grava | recusa | recusa |
| anteriores à 0.5 (só a chave `v1`) | não testado | não testado. Por inspeção, a rc.5 só combina o `v1` (adição) | — | — |

## Migração (para a rc.5)

- **Dados do esquema 2** (0.5, rc.2, rc.3, rc.4) são lidos sem mudança. Tentativas sem `at` recebem zeros. Na primeira gravação, o envelope passa a ser o 3.
- **Backups do esquema 2** são importados normalmente. Os do esquema 3 só são importados pela rc.5 ou posterior.
- **Nenhuma aprovação é fabricada.** O que já tinha sido perdido na rc.4, por exemplo uma aprovação descartada pelo limite numa recarga anterior, não pode ser recuperado, a não ser por um backup que a contenha.

## Rollback

1. **Da aplicação** (publicar uma versão anterior): os dados do esquema 3 ficam **intactos e em somente leitura** nas versões antigas, que não conseguem continuar gravando. Não recomendo voltar para baixo da rc.5 depois que estudantes usarem a rc.5. O caminho é corrigir para frente.
2. **Do formato de armazenamento:** não há conversão para o esquema 2, e não deve haver. Uma conversão destrutiva apagaria desafios e a marca final.
3. **Recuperação por backup:** exportações da rc.5 (esquema 3) voltam para a rc.5 ou posterior. As cópias automáticas ("antes-de-apagar", "antes-de-importar") ficam no navegador e podem ser baixadas e restauradas em Meu progresso.

Restaurar arquivos antigos da aplicação não restaura dados de estudante.

## Segurança

- O saneamento continua estrito: `at` com tipo, tamanho e faixa errados descarta a tentativa.
- A proteção da aprovação reaproveita `RDR.corrigir`, sem caminho alternativo de validação, e não aceita flag de aprovação. Um backup editado continua sendo dado do próprio usuário: o `check` é só detecção de corrupção, não assinatura.
- Nenhuma dependência, comunicação externa ou telemetria foi adicionada.
- Os testes usam só dados sintéticos.

## Fora do escopo (dependente do Codex ou do mantenedor)

Diversificação e versionamento do banco, revisão de gabaritos, RDR-NT às cegas, propostas visuais.
