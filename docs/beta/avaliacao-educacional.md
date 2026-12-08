# Avaliação educacional da beta — protocolo para o moderador

**Objetivo:** descobrir se a Rota das Redes ajuda a desenvolver conhecimento e raciocínio técnico, e não só se as pessoas gostam da interface. O estudo é um **piloto pequeno e qualitativo**: com 9 a 15 participantes, os números servem para achar problemas e padrões, não para provar efeito estatístico.

> Nenhum resultado deste estudo existe ainda. Quando houver, registre-os em `docs/beta/resultados/` com o código de cada participante, sem dados pessoais.

## 1. Perguntas que o estudo quer responder

| # | Pergunta | Como é observada | Medida |
|---|---|---|---|
| P1 | A pessoa entende a proposta sem explicação prévia? | Primeira impressão (bloco 1) | Descrição em 1 frase pontuada 0–2 (rubrica no gabarito) |
| P2 | Navega pelas funcionalidades? | Tarefas de navegação (bloco 2) | Acerto sem ajuda, tempo, cliques errados |
| P3 | Entende o funcionamento da Central? | Bloco 4, primeiros 5 minutos | Tempo até o primeiro comando útil; dúvidas sobre a interface |
| P4 | Investiga sem depender demais de dicas? | Bloco 4 | Dicas usadas (relatório) + intervenções do moderador |
| P5 | Interpreta comandos e evidências? | Bloco 4 (pensar em voz alta) e testes | Itens 1 a 3 do pré/pós; leitura correta das saídas na sessão |
| P6 | Identifica possíveis causas? | Bloco 4 e transferência | Hipótese correta confirmada com evidência; questão "causa" da transferência |
| P7 | Aplica correções? | Bloco 4 | Tipo de correção no relatório (correção, contorno, prejudicial) |
| P8 | Valida a recuperação? | Bloco 4 e item 5 do pré/pós | Validação pós-mudança no relatório; item 5 |
| P9 | Aprende com os próprios erros? | Bloco 5 (leitura do relatório) e transferência | Reconhece o próprio erro; desempenho na tarefa de transferência |

## 2. Participantes

- **Perfis:** estudante sem experiência profissional, analista de redes júnior e analista de redes experiente.
- **Quantidade:** 3 a 5 por perfil. Cinco pessoas por perfil costumam bastar para revelar os problemas de uso mais frequentes; mais do que isso rende pouco num piloto.
- **Recrutamento:** voluntário, pela comunidade onde o projeto circula. Sem pagamento, sem coleta de nome completo. Cada pessoa recebe um código (E01, J01, X01…).
- **Atribuição do incidente:**

| Perfil | Incidente | Modo | Tarefa de transferência |
|---|---|---|---|
| Estudante | INC-5530 (VLAN / tronco, CCNA) | Treino | T2 |
| Júnior | INC-4821 (OSPF, CCNA → CCNP) | Treino | T1 |
| Experiente | INC-6114 (BGP, CCNP) | Avaliação às cegas | T3 |

Se sobrar tempo, o experiente também pode atender o INC-4821 às cegas.

## 3. Formato da sessão (60 a 75 minutos)

Sessão individual, presencial ou por vídeo com compartilhamento de tela. A pessoa usa o próprio computador (de preferência) em um navegador sem progresso salvo (janela anônima ou perfil novo), para que o modo avaliação seja às cegas.

| Bloco | Min | O que acontece | Material |
|---|---|---|---|
| 0. Acolhimento | 3 | Leitura do consentimento; perfil (experiência, certificações) | Seção 6 deste documento |
| 1. Primeira impressão | 4 | Abre o site **sem explicação**. "Em uma frase, para que serve este site? Para quem? O que você faria primeiro?" | Ficha de observação |
| 2. Navegação | 6 | Quatro tarefas: encontrar a calculadora de sub-rede; abrir um laboratório de VLAN; achar onde baixar o próprio progresso; abrir a Central de Operações | Ficha |
| 3. Pré-teste | 6 | Forma A ou B (alternar entre participantes) | `instrumentos/pre-pos-teste.md` |
| 4. Central | 25 | Atende o incidente do perfil, pensando em voz alta. O moderador **não ajuda**, exceto pelas intervenções da seção 4 (que são contadas) | Ficha |
| 5. Relatório | 5 | Lê o relatório da Central. "O que você faria diferente? Algum ponto do relatório você discorda?" | Ficha |
| 6. Transferência | 8 | Resolve no papel (ou na tela) um caso parecido em outro contexto, com saídas prontas | `instrumentos/transferencia.md` |
| 7. Pós-teste | 6 | A forma que **não** fez no pré-teste | `instrumentos/pre-pos-teste.md` |
| 8. Fechamento | 5 | Formulário de feedback; perguntas abertas | `formulario-feedback.md` |

Opcional: retenção depois de 7 dias, com três perguntas por mensagem (itens 1, 3 e 5 da forma que a pessoa fez por último, trocando os números).

## 4. Regras do moderador

- **Não explique a interface nem a rede.** Se perguntarem, devolva: "O que você faria se eu não estivesse aqui?"
- **Pensar em voz alta:** se a pessoa ficar mais de 30 segundos em silêncio, diga só "O que você está pensando?".
- **Intervenções** (anotar cada uma com o horário; elas medem dependência de ajuda, P4):
  1. "O que você já sabe com certeza até agora?"
  2. "Por onde o pacote passa, de quem reclama até o serviço?"
  3. "A Central tem dicas no caderno; quer usar uma?"
  4. Só se travar por mais de 5 minutos depois da 3: aponte o equipamento onde está a causa, sem dizer qual é.
- Não corrija erros técnicos durante a sessão. Eles são dados.
- Se algo **quebrar** no site (erro, tela em branco, comando que deveria existir), anote como defeito e siga.

## 5. Métricas e critérios de decisão

Valores-alvo **propostos** para considerar a beta bem-sucedida (ajuste antes de começar e não depois de ver os dados):

| Pergunta | Medida | Alvo proposto |
|---|---|---|
| P1 | Descrição da proposta com nota 2 | ≥ 70% dos participantes |
| P2 | Tarefas de navegação concluídas sem ajuda | ≥ 80% das tarefas |
| P3 | Primeiro comando útil na Central em até 3 min | ≥ 80% dos participantes |
| P4 | Atendimento concluído com ≤ 2 dicas e sem a intervenção 4 | ≥ 60% dos estudantes; ≥ 80% dos júniores e experientes |
| P5 | Pós-teste, itens 1–3: média | Estudantes ≥ 4/6; júniores e experientes ≥ 5/6 |
| P6 | Hipótese correta confirmada com evidência (relatório) | ≥ 60% no total |
| P7 | Correção da causa (não contorno, nada prejudicial que tenha ficado) | ≥ 70% no total |
| P8 | Validação pós-mudança ≥ 7/10 no relatório | ≥ 60% no total |
| P9 | Transferência ≥ 5/8 **e** reconhece o próprio erro no bloco 5 (quando houve erro) | ≥ 60% no total |

Ganho entre pré e pós: calcule por pessoa (pós − pré) e o ganho normalizado (pós − pré) / (máximo − pré). Com amostra pequena, **apresente os valores individuais e a mediana**, sem testes de significância.

**Leitura dos resultados:**

- Alvo de P1–P3 não atingido → problema de apresentação e navegação (corrigir antes da beta aberta).
- P4–P8 baixos com P1–P3 bons → problema de ensino: dicas, guia, feedback do relatório ou dificuldade do incidente.
- Bom desempenho na Central, mas transferência fraca (P9) → as pessoas estão aprendendo o cenário e não o conceito; rever a resolução comentada e os textos do relatório.
- Desempenho alto no pré-teste dos experientes → efeito teto; para eles, valem mais os comentários sobre fidelidade e o modo às cegas.

## 6. Consentimento e privacidade (ler para a pessoa)

"Esta sessão avalia o site, não você. A participação é voluntária e você pode parar a qualquer momento, sem explicar. Não vamos gravar seu nome; usamos um código. Se você aceitar, anotamos o que você faz e diz na tela. Gravação de vídeo só se você autorizar agora, e o arquivo fica só com o mantenedor e é apagado depois da análise. Não use dados da sua empresa. Seu progresso fica no seu navegador; você pode apagá-lo em Sobre. Tudo bem?"

- Registre só: código, perfil, experiência declarada, dispositivo e navegador.
- Não colete e-mail no mesmo formulário das respostas. Se a pessoa quiser receber o resultado, anote o contato separado do código.
- O site não envia nada para servidor; os números do relatório entram no estudo só se a pessoa os copiar no formulário ou o moderador anotar.

## 7. Material

- Ficha de observação: [`instrumentos/ficha-observacao.md`](instrumentos/ficha-observacao.md)
- Pré e pós-teste (formas A e B): [`instrumentos/pre-pos-teste.md`](instrumentos/pre-pos-teste.md)
- Tarefas de transferência: [`instrumentos/transferencia.md`](instrumentos/transferencia.md)
- Gabarito e rubricas (só para o moderador): [`instrumentos/gabarito.md`](instrumentos/gabarito.md)
- Formulário de feedback: [`formulario-feedback.md`](formulario-feedback.md)
- Versão sem moderador, para quem testa sozinho: [`roteiro-participante.md`](roteiro-participante.md). Envie a essas pessoas **só o texto** da tarefa de transferência delas (copiado de `instrumentos/transferencia.md`), nunca o link da pasta `instrumentos/`, que também contém o gabarito.

## 8. Depois das sessões

1. Passe as fichas a limpo em uma planilha (uma linha por participante, colunas da ficha).
2. Junte os comentários de pensar em voz alta em temas (confusões, erros de conceito, defeitos, sugestões) e conte quantas pessoas citaram cada tema.
3. Compare com os alvos da seção 5 e escreva um resumo de uma página: o que funcionou, o que não funcionou, o que muda antes da beta aberta.
4. Defeitos técnicos viram issues no GitHub, com o código do participante (sem nome).
