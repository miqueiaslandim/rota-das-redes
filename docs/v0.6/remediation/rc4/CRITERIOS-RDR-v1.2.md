# Critérios RDR v1.2: desafio final (decisão do mantenedor, 05/12/2026)

Este registro é uma decisão posterior e expressa do mantenedor. O `docs/v0.6/MASTER_PLAN.md` continua como estava; nada nele foi reescrito. A versão do software (0.6.0-rc.4) e a versão dos critérios educacionais (v1.2) são independentes.

## O que muda

- **v1.1** (desde 03/12/2026): critérios acumulativos de prática. Na Central, a evidência precisa vir de uma única tentativa.
- **v1.2** (desde 05/12/2026): os critérios da v1.1 passam a ser **pré-requisitos de preparação**. O reconhecimento só é obtido depois da **aprovação em um desafio final**, numa única tentativa.

Nenhum conteúdo, quiz, laboratório ou ferramenta fica bloqueado. O desafio controla só a obtenção do reconhecimento.

## Desafio final por reconhecimento

| Reconhecimento | Desafio | Aprovação |
|---|---|---|
| RDR-NF | 20 questões contextualizadas (banco próprio) | ≥ 80% (16) |
| RDR-NP | 25 questões | ≥ 80% (20) |
| RDR-AN | 30 questões; cobertura parcial, limitada ao que a trilha avalia | ≥ 80% (24) |
| RDR-NT | 1 atendimento na Central, iniciado como desafio final, em modo avaliação | Na mesma tentativa: nota ≥ 80, serviço restaurado, causa raiz corrigida, compreensão e validação |

Matriz detalhada em [MATRIZ-COMPETENCIAS.md](MATRIZ-COMPETENCIAS.md).

## Regras das tentativas

- Gratuitas e ilimitadas, sem cronômetro, sem bloqueio entre tentativas e sem perda de XP.
- Sem dicas, explicações ou gabarito durante a tentativa. O desafio não dá XP, então não serve para acumular XP.
- Recarregar, sair ou trocar de aba retoma a mesma prova: as questões e a ordem ficam gravadas na tentativa, e a ordem das alternativas é derivada do identificador da tentativa.
- Entregar encerra a tentativa. Questões sem resposta contam como erradas. A entrega é única, e o duplo clique não gera duas tentativas.
- Acertos de tentativas diferentes não se somam. Vale a primeira tentativa aprovada.
- Feedback após a entrega: nota, aprovação, resultado por competência, pontos fortes, pontos a revisar e links para as estações. O gabarito de cada questão não é exibido, para que uma nova tentativa continue medindo conhecimento e não memória da prova anterior.
- A aprovação só aparece depois de a gravação ser confirmada na mesma geração do progresso. Falha de gravação, apagamento ou substituição em outra aba não registram nada.

## Elegibilidade (lógica única: `js/rdr.js`, `avaliar`)

O reconhecimento é obtido quando três condições valem ao mesmo tempo:

- o status do reconhecimento é "disponível";
- todos os pré-requisitos estão cumpridos agora;
- existe uma tentativa v1.2 aprovada.

A nota é **recalculada** a partir das questões e respostas guardadas. Nenhuma flag de aprovação é aceita.

Uma tentativa inconsistente não conta. Exemplos: outra versão, número errado de questões, questão repetida ou fora do banco, resposta fora da faixa.

O selo e o texto de compartilhamento usam o mesmo cálculo.

Estados exibidos:

1. Em preparação
2. Pré-requisitos cumpridos / desafio final disponível
3. Desafio final iniciado
4. Desafio final não aprovado
5. Desafio final aprovado (sem os pré-requisitos atuais)
6. Reconhecimento obtido

## Transição e histórico

- XP, acertos, atividades, histórico da Central, medalhas, preferências e domínio anterior (f3/f4) foram preservados.
- **Não foram fabricadas aprovações.** Quem cumpria a v1.1 vê "Desafio final disponível".
- O progresso antigo não registrava data de obtenção, então nenhuma data é exibida nem inventada.
- Selos PNG baixados antes indicam "critérios v1.1" e não são alterados nem reclassificados. Novos selos indicam v1.2.
- Avaliações da Central feitas antes não contam como desafio final do RDR-NT.

## Limitações declaradas (tópico 62)

- O estudante controla o próprio navegador. O código, as respostas do banco e o progresso podem ser lidos ou alterados, e backups podem ser editados.
- Não há supervisão nem verificação de identidade. Por isso o reconhecimento continua sendo registro pessoal local, sem verificação independente.
- O desafio impede a obtenção indevida **pelos fluxos normais** da interface, sem alegar prevenção de fraude.
- Não usamos bloqueio de DevTools, ofuscação, vigilância nem serviços externos.
- O banco é fixo: o tamanho do banco é igual ao da prova, e só a ordem muda entre tentativas. A ampliação do banco fica no backlog.
- **RDR-NT:** os três incidentes são os mesmos da prática, e "às cegas" só vale para incidente nunca atendido. Como os pré-requisitos exigem os três incidentes resolvidos, o desafio final do NT não consegue ser às cegas. Ele mede a execução completa do método em modo avaliação, sem dicas, mas não a resolução de um problema inédito. Para ter avaliação às cegas, seria preciso decidir entre (a) mudar os pré-requisitos para deixar um incidente inédito ou (b) criar incidentes novos. As duas opções estão fora desta autorização.
- O reconhecimento não equivale a CCNA, CCNP ou CCIE e não usa a palavra "Certified". O PDF público continua desligado.
