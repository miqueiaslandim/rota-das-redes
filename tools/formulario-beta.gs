/**
 * Rota das Redes: cria o formulário curto da beta (8 perguntas, ~3 minutos) no Google Forms.
 *
 * Como usar (uma vez, na sua conta Google):
 *   1. Abra https://script.google.com > Novo projeto. Apague o conteúdo e cole este arquivo inteiro.
 *   2. Salve, escolha a função criarFormularioBeta e clique em Executar. Autorize o acesso pedido
 *      (Formulários e Planilhas da sua própria conta).
 *   3. Em "Registro de execução" aparecem: o link para responder (curto), o link de edição e a planilha.
 *   4. Abra o link para responder numa janela anônima: tem que abrir SEM pedir login.
 *   5. Gere o pacote com o link curto: tools/empacotar-beta.sh https://forms.gle/...
 *
 * O formulário não coleta e-mail, não exige login, não limita a uma resposta e não mostra
 * o resumo das respostas de outras pessoas. Texto das perguntas: docs/beta/formulario-beta.md.
 */
function criarFormularioBeta() {
  var VERSAO = '0.5.0-rc.1';
  var form = FormApp.create('Rota das Redes: sua opinião sobre a beta');
  form.setDescription(
    'Leva uns 3 minutos. Só a primeira, a segunda e a quinta pergunta são obrigatórias.\n\n' +
    'Não pedimos nome nem e-mail. Por favor, não cole dados reais de empresa (IPs, configurações, nomes de clientes). ' +
    'As respostas servem para melhorar o projeto; trechos podem ser citados sem identificar quem escreveu. ' +
    'Versão avaliada: ' + VERSAO + '.');
  form.setCollectEmail(false);
  form.setLimitOneResponsePerUser(false);   // limitar exigiria login
  form.setAllowResponseEdits(false);
  form.setPublishingSummary(false);         // ninguém vê as respostas dos outros
  form.setShowLinkToRespondAgain(false);
  form.setProgressBar(false);
  form.setConfirmationMessage('Obrigado! Sua resposta ajuda a decidir o que melhora na próxima versão.');

  form.addMultipleChoiceItem()
    .setTitle('1. Qual é o seu momento em redes?')
    .setChoiceValues(['Começando a estudar', 'Estudando para o CCNA', 'Estudando para ENCOR/CCNP ou acima',
      'Trabalho com redes há até 3 anos', 'Trabalho com redes há mais de 3 anos'])
    .showOtherOption(true)
    .setRequired(true);

  form.addCheckboxItem()
    .setTitle('2. O que você usou?')
    .setChoiceValues(['Trilha e estações', 'Treinar (subnetting, quiz, tickets)', 'Labs', 'Central de Operações',
      'Analisador de PCAP', 'Comandos ou Recursos', 'Só dei uma olhada'])
    .setRequired(true);

  form.addMultipleChoiceItem()
    .setTitle('3. Na Central de Operações, até onde você chegou?')
    .setChoiceValues(['Não usei', 'Abri um chamado, mas não resolvi', 'Resolvi usando dicas',
      'Resolvi sem dicas', 'Resolvi mais de um chamado']);

  form.addParagraphTextItem()
    .setTitle('4. Escolha um incidente que você atendeu: qual era a causa e qual comando ou evidência mostrou isso?')
    .setHelpText('Uma ou duas frases. Pode pular se não atendeu nenhum.');

  form.addScaleItem()
    .setTitle('5. Depois de usar, você se sente mais capaz de investigar um problema de rede?')
    .setBounds(1, 5)
    .setLabels('Nada', 'Muito')
    .setRequired(true);

  form.addParagraphTextItem()
    .setTitle('6. Onde você travou ou ficou confuso?');

  form.addParagraphTextItem()
    .setTitle('7. Encontrou algum erro? Conte o que fez e o que aconteceu.')
    .setHelpText('Se puder, cole os dados técnicos: Sobre > Versão beta > Copiar dados técnicos.');

  form.addParagraphTextItem()
    .setTitle('8. O que faria você voltar a usar ou recomendar o Rota das Redes?');

  var planilha = SpreadsheetApp.create('Rota das Redes: respostas da beta ' + VERSAO);
  form.setDestination(FormApp.DestinationType.SPREADSHEET, planilha.getId());

  // formulários criados por script podem nascer não publicados: publica e passa a aceitar respostas
  form.setPublished(true);
  form.setAcceptingResponses(true);

  var link = form.getPublishedUrl();
  var curto = link;
  try { curto = form.shortenFormUrl(link); } catch (e) { /* sem encurtador: usa o link longo */ }
  Logger.log('Publicado: ' + form.isPublished() + ' · aceitando respostas: ' + form.isAcceptingResponses());
  Logger.log('Link para responder (use este no site): ' + curto);
  Logger.log('Editar o formulário: ' + form.getEditUrl());
  Logger.log('Planilha de respostas: ' + planilha.getUrl());
  Logger.log('Confira em janela anônima se o link abre sem pedir login (Publicado > Gerenciar > "Qualquer pessoa com o link").');
}
