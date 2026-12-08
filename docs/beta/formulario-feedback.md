# Formulário de feedback da beta

Formulário voluntário para os participantes. Foi desenhado para medir **aprendizagem e raciocínio** (as perguntas das seções C e D), não só satisfação.

## Onde montar (sem telemetria e sem custo)

O site continua sem coletar nada. As respostas só existem se a pessoa enviar o formulário. Três caminhos:

| Caminho | Prós | Contras |
|---|---|---|
| **Google Forms** (conta Google do mantenedor) ou **Tally** (plano gratuito) | Participante não precisa de conta; respostas privadas para o mantenedor; exporta planilha | Os dados ficam no serviço escolhido; configure para não coletar e-mail |
| **Issue no GitHub** (modelo "Feedback da beta", em `.github/ISSUE_TEMPLATE/feedback-beta.yml`) | Sem serviço extra; bom para participantes técnicos | Exige conta no GitHub e **as respostas ficam públicas**; o modelo só aparece depois que o arquivo estiver na `main` |
| **Texto por mensagem** (a pessoa copia as perguntas e responde no canal combinado) | Nada a configurar | Dá trabalho juntar as respostas |

**Configuração recomendada (Google Forms ou Tally):** não coletar e-mail; não exigir login; nenhuma pergunta obrigatória além do consentimento; ativar o aviso de que as respostas podem ser lidas pelo mantenedor; desativar edição depois do envio se não for necessária.

## Texto de abertura

> Este formulário é voluntário e anônimo. Ele avalia o site, não você. Não escreva seu nome nem dados da sua empresa. As respostas serão usadas, sem identificação, para melhorar a Rota das Redes. Você pode parar a qualquer momento.

## Perguntas

### A. Consentimento e perfil

1. **(obrigatória)** Concordo em participar e que minhas respostas sejam usadas, sem identificação, para melhorar o projeto. — *sim*
2. Código de participante, se você recebeu um (ex.: J03). — *texto curto*
3. Perfil — *estudante sem experiência profissional / analista de redes júnior / analista de redes experiente / professor(a) / outro*
4. Experiência com linha de comando Cisco — *nenhuma / pouca / razoável / muita*
5. Certificação — *nenhuma / estudando para CCNA / CCNA / CCNP ou acima / outra*
6. Usou o site em — *computador / celular / tablet* — e qual navegador — *texto curto*

### B. Primeira impressão e navegação

7. Antes de explorar: em uma frase, para que serve a Rota das Redes? (copie o que anotou no passo 1) — *parágrafo*
8. O que você encontrou **sem ajuda**? — *caixas: calculadora de sub-rede / laboratório de VLAN / onde baixar o progresso / Central de Operações*
9. Onde você se perdeu ou demorou para achar algo? — *parágrafo*

### C. A Central de Operações (aprendizagem)

10. Qual chamado você atendeu e em qual modo? — *INC-4821 / INC-5530 / INC-6114* + *treino / avaliação às cegas*
11. Do relatório: nota, quadrante, dicas usadas e tipo de correção. — *texto curto*
12. **Qual era a causa do problema e qual evidência (saída de comando, log) mostrou isso?** — *parágrafo*
13. Qual foi o seu primeiro palpite? Ele mudou durante a investigação? O que fez você mudar ou manter? — *parágrafo*
14. O que você fez para confirmar que o serviço voltou? — *parágrafo*
15. Se errou algo (mudança desnecessária, contorno, hipótese errada), o que foi e o que o levou a isso? — *parágrafo*
16. Depois de ler o relatório, o que você faria diferente num incidente real parecido? — *parágrafo*

### D. Raciocínio (de 1 = discordo totalmente a 5 = concordo totalmente)

17. Consegui investigar sem depender das dicas.
18. Entendi o que mostravam os comandos que usei.
19. Consegui separar o que eu tinha comprovado do que era palpite.
20. O relatório me mostrou com clareza onde eu errei e por quê.
21. Eu me sinto mais preparado(a) para um incidente parecido no trabalho ou numa prova.
22. (para quem já usou equipamento real) As saídas e o comportamento pareceram fiéis ao IOS. — *1 a 5 ou "não sei"*
23. Onde a simulação **não** pareceu real? — *parágrafo*

### E. Caso parecido, sem o site (tarefa de transferência)

24. Qual tarefa você fez? — *T1 / T2 / T3 / não fiz*
25. Respostas das quatro perguntas (cole aqui). — *parágrafo*
26. A tarefa foi: — *fácil / razoável / difícil* — e por quê? — *texto curto*

### F. Problemas e sugestões

27. Encontrou algum erro (técnico ou do site)? Descreva o que fez e o que aconteceu. — *parágrafo*
28. O que mais ajudou você a aprender? — *parágrafo*
29. O que mais atrapalhou? — *parágrafo*
30. Você indicaria a um colega do seu nível? Por quê? — *parágrafo*

## Como as respostas são usadas

- As perguntas 12 a 16 e 25 são corrigidas com as rubricas de [`instrumentos/gabarito.md`](instrumentos/gabarito.md) (causa com evidência, correção, validação, aprendizado com o erro). Elas dizem mais sobre aprendizagem do que as escalas da seção D.
- As escalas da seção D são **percepção**; compare com as respostas abertas antes de concluir qualquer coisa (é comum alguém se sentir preparado sem conseguir explicar a causa).
- Resultados e decisões vão para `docs/beta/resultados/`, sem dados pessoais.
