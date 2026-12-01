# Formulário da beta (oficial)

Endereço: https://docs.google.com/forms/d/e/1FAIpQLSeo8rkZP3-FXoLO3NzOweFTBU8hu70VC8luq4tu-McniWsbXw/viewform

Ligado ao botão **Dar minha opinião** (Sobre > Versão beta), pela constante `FORMULARIO_BETA` em `js/app.js`.
A versão longa, de 30 perguntas, continua em `formulario-feedback.md` para sessões guiadas com pré e pós-teste.

## Estrutura conferida (01/12/2026)

Lida da própria página do formulário, sem login e **sem enviar nenhuma resposta**: a página abriu sem pedir
conta Google e não tem campo de e-mail. Título: "Rota das Redes — Feedback da comunidade | Beta". A descrição diz que é
voluntário, não pede identificação, leva cerca de 3 minutos e pede para não incluir dados pessoais ou corporativos.

| # | Pergunta | Tipo | Obrig. | Opções / escala |
|---|---|---|---|---|
| 1 | Qual opção melhor representa seu perfil atual na área de redes? | Múltipla escolha | Sim | Iniciante, sem experiência profissional · Estudante de redes ou TI · Profissional de suporte ou NOC · Analista de redes júnior · pleno · sênior · Especialista ou arquiteto de redes · Outro |
| 2 | Quais funcionalidades você utilizou? | Caixas de seleção | Sim | Trilha de aprendizado · Treinamento e quizzes · Laboratórios · Central de Operações (troubleshooting) · Recursos de estudo · Comandos de redes · Analisador PCAP · Calculadoras e ferramentas · Métodos de estudo · Apenas explorei a plataforma |
| 3 | Quanto a plataforma contribuiu para seu aprendizado ou revisão de conhecimentos? | Múltipla escolha | Sim | 1 — Não contribuiu … 5 — Contribuiu muito · Ainda não utilizei o suficiente para avaliar |
| 4 | Caso tenha utilizado a Central de Operações, qual incidente investigou, qual foi sua conclusão e quais evidências sustentaram seu diagnóstico? | Parágrafo | Não | Aberta |
| 5 | Como você avalia a facilidade de utilização da plataforma? | Escala linear | Não | 1 (Muito difícil) a 5 (Muito fácil) |
| 6 | Encontrou algum erro técnico, bug ou dificuldade durante a utilização? | Parágrafo | Não | Pede funcionalidade, dispositivo, navegador, versão (em Sobre) e passos |
| 7 | Qual melhoria deveria receber prioridade nas próximas versões? | Múltipla escolha | Não | 10 opções · Outro |
| 8 | O que faria você voltar a utilizar o Rota das Redes? | Parágrafo | Não | Aberta, com críticas e sugestões |

### Observações da conferência

- As oito perguntas cobrem o que a beta precisa medir: perfil (1), alcance (2), percepção (3, 5), **compreensão** (4),
  problemas (6), prioridades (7) e retenção (8). Nada a mudar antes da divulgação.
- A pergunta 3 é percepção. A melhor evidência de aprendizagem é a 4, classificada na triagem (abaixo).
- A pergunta 2 tem "Métodos de estudo": é onde aparece quem usou a Fixação Ativa com IA.
- Não foi possível conferir de fora duas configurações. Confira em **Configurações**: "Coletar endereços de e-mail"
  deve estar em **Não coletar** e **Ver resumo dos resultados** deve estar **desligado** (ligado, quem responde vê as respostas abertas dos outros).

## Como ler a pergunta 4 (na aba Respostas da planilha de triagem, coluna J)

| Nível | Critério | Exemplo |
|---|---|---|
| 2 · causa e evidência | Causa correta **e** evidência que a comprova | "A VLAN 20 não estava permitida no tronco; o `show interfaces trunk` não listava a 20." |
| 1 · parcial | Causa correta sem evidência, ou evidência sem causa | "Era o tronco." |
| 0 · não explica | Causa errada, vaga ou ausente | "Era problema de rede." |
| – não respondeu | Pulou a pergunta (não usou a Central) | |

Compare com a pergunta 3: contribuição alta com nível 0 indica sensação de aprendizado sem compreensão.
As respostas são voluntárias: não generalize para todos os usuários.

## Trocar o formulário

Mude `FORMULARIO_BETA` em `js/app.js` (ou passe outro endereço para `tools/empacotar-beta.sh`). Vazio, o botão some.
