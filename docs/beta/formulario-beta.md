# Formulário curto da beta (8 perguntas, ~3 minutos)

Este é o formulário para a divulgação aberta (Café com Redes, depois LinkedIn). A versão longa,
com 30 perguntas, continua em `formulario-feedback.md` para sessões guiadas com pré e pós-teste.

Princípios: só três perguntas obrigatórias; nenhuma pede nome, e-mail ou dado de empresa;
uma pergunta aberta (a 4) serve para avaliar se a pessoa **entendeu** o incidente, não só se gostou.

## Texto de abertura (descrição do formulário)

> Leva uns 3 minutos. Só a primeira, a segunda e a quinta pergunta são obrigatórias.
> Não pedimos nome nem e-mail. Por favor, não cole dados reais de empresa (IPs, configurações, nomes de clientes).
> As respostas servem para melhorar o projeto; trechos podem ser citados sem identificar quem escreveu.
> Versão avaliada: 0.5.0-rc.1.

## Perguntas

| # | Pergunta | Tipo | Obrig. | O que mede |
|---|---|---|---|---|
| 1 | Qual é o seu momento em redes? (Começando a estudar · Estudando para o CCNA · Estudando para ENCOR/CCNP ou acima · Trabalho com redes há até 3 anos · Trabalho com redes há mais de 3 anos · Outro) | Múltipla escolha | Sim | Perfil, para separar as respostas |
| 2 | O que você usou? (Trilha e estações · Treinar · Labs · Central de Operações · Analisador de PCAP · Comandos ou Recursos · Só dei uma olhada) | Caixas de seleção | Sim | Alcance de cada área |
| 3 | Na Central de Operações, até onde você chegou? (Não usei · Abri um chamado, mas não resolvi · Resolvi usando dicas · Resolvi sem dicas · Resolvi mais de um chamado) | Múltipla escolha | Não | Autonomia na investigação |
| 4 | Escolha um incidente que você atendeu: qual era a causa e qual comando ou evidência mostrou isso? | Parágrafo | Não | **Compreensão** (causa + evidência) |
| 5 | Depois de usar, você se sente mais capaz de investigar um problema de rede? (1 Nada … 5 Muito) | Escala 1–5 | Sim | Percepção de impacto |
| 6 | Onde você travou ou ficou confuso? | Parágrafo | Não | Dificuldades de uso e de conteúdo |
| 7 | Encontrou algum erro? Conte o que fez e o que aconteceu. (Dica: Sobre > Versão beta > Copiar dados técnicos) | Parágrafo | Não | Bugs de quem não usa GitHub |
| 8 | O que faria você voltar a usar ou recomendar o Rota das Redes? | Parágrafo | Não | Sugestões e valor percebido |

Mensagem de confirmação: "Obrigado! Sua resposta ajuda a decidir o que melhora na próxima versão."

### Como ler a pergunta 4 (impacto educacional)

| Nível | Critério | Exemplo |
|---|---|---|
| 2 | Causa correta **e** evidência que a comprova | "A VLAN 20 não estava permitida no tronco; o `show interfaces trunk` não listava a 20." |
| 1 | Causa correta sem evidência, ou evidência sem causa | "Era o tronco." |
| 0 | Causa errada, vaga ou ausente | "Era problema de rede." |

A pergunta 5 é percepção (o que a pessoa sente); a 4 é evidência (o que ela consegue explicar).
Não trate a média da 5 como prova de aprendizagem.

## Criar no Google Forms

**Opção A: script (2 minutos).** Use `tools/formulario-beta.gs` (instruções no topo do arquivo). Ele cria
o formulário, a planilha de respostas, publica e mostra o link curto. *O script foi escrito a partir da
documentação do Apps Script, mas não foi executado aqui: confira o resultado com a lista abaixo.*

**Opção B: à mão (10 minutos).** forms.google.com > Em branco > copie título, descrição e as 8 perguntas acima. Depois:

1. **Configurações > Respostas > Coletar endereços de e-mail: Não coletar.** ("Verificado" obriga login.)
2. **Configurações > Respostas > Limitar a 1 resposta: desligado.** (Ligado, obriga login.)
3. **Configurações > Apresentação > Ver resumo dos resultados: desligado.** (Ligado, quem responde vê as respostas abertas dos outros.)
4. **Respostas > Vincular ao Planilhas** (cria a planilha de respostas).
5. **Publicar > Gerenciar > Acesso geral: Qualquer pessoa com o link.**
6. **Enviar > Link > Encurtar URL > Copiar.**

## Conferência antes de divulgar (obrigatória nas duas opções)

- [ ] O link curto abre numa **janela anônima** sem pedir login.
- [ ] Uma resposta de teste chega à planilha; depois apague essa linha.
- [ ] A tela final não mostra respostas de outras pessoas.
- [ ] O pacote foi gerado com o link: `tools/empacotar-beta.sh https://forms.gle/...`
      (o botão "Dar minha opinião" aparece em Sobre > Versão beta e abre o formulário).
