/* Rota das Redes — guia de provas Cisco (CCNA, CCNP Enterprise, CCIE Enterprise Infrastructure).
   Só informação de páginas oficiais da Cisco, conferidas em 02/12/2026. Preços em dólares (US$), "mais impostos",
   como a própria Cisco publica. Não convertemos para reais: o valor final depende de câmbio, impostos, país e forma
   de pagamento. Material independente, sem vínculo com a Cisco. Nada aqui vende, reserva ou cobra exame. */
window.PROVAS_CISCO = {
  conferido: '02/12/2026',
  certificacoes: [
    { id: 'ccna', nome: 'CCNA', nivel: 'Associado', trilha: 'ccna',
      estrutura: 'Um exame.',
      exames: [{ codigo: '200-301', nome: 'Implementing and Administering Cisco Solutions (CCNA)', papel: 'Exame único', duracao: '120 minutos', idiomas: 'inglês e japonês', preco: 'US$ 300 mais impostos (ou Cisco Learning Credits)' }],
      notas: ['A página do exame não lista pré-requisitos formais.', 'Versão: a 1.1 segue vigente; a Cisco anunciou a 2.0 para 03/02/2027. Confira os tópicos na página oficial antes de marcar a prova.'],
      links: [['Página do exame 200-301 (Cisco)', 'https://www.cisco.com/site/us/en/learn/training-certifications/exams/ccna.html']] },
    { id: 'ccnp', nome: 'CCNP Enterprise', nivel: 'Profissional', trilha: 'ccnp',
      estrutura: 'Dois exames: o exame núcleo (Core) ENCOR e um exame de concentração (Concentration) à sua escolha.',
      exames: [
        { codigo: '350-401', nome: 'ENCOR: Implementing and Operating Cisco Enterprise Network Core Technologies', papel: 'Core (núcleo)', duracao: '120 minutos', idiomas: 'inglês e japonês', preco: 'US$ 400 mais impostos (ou Cisco Learning Credits)' },
        { codigo: '300-xxx', nome: 'Exame de concentração à escolha (por exemplo, 300-410 ENARSI)', papel: 'Concentration', duracao: 'varia por exame', idiomas: 'varia por exame', preco: 'US$ 300 mais impostos (tabela oficial para concentrações 300-xxx)' }],
      notas: ['A Cisco informa que não há pré-requisito formal.', 'Cada exame aprovado também dá uma certificação Specialist (o ENCOR dá a Specialist - Enterprise Core).', 'O ENCOR também é o exame de qualificação do CCIE Enterprise Infrastructure.'],
      links: [['CCNP Enterprise: exames e treinamento (Cisco)', 'https://www.cisco.com/site/us/en/learn/training-certifications/certifications/enterprise/ccnp-enterprise/exams-and-training.html'], ['Página do exame 350-401 ENCOR (Cisco)', 'https://www.cisco.com/c/en/us/training-events/training-certifications/exams/current-list/encor-350-401.html']] },
    { id: 'ccie', nome: 'CCIE Enterprise Infrastructure', nivel: 'Expert', trilha: 'ccie',
      estrutura: 'Exame de qualificação (o mesmo ENCOR 350-401) e um laboratório prático de 8 horas.',
      exames: [
        { codigo: '350-401', nome: 'ENCOR (exame de qualificação)', papel: 'Qualificação', duracao: '120 minutos', idiomas: 'inglês e japonês', preco: 'US$ 400 mais impostos', validade: 'A Cisco informa validade de 3 anos para o exame de qualificação.' },
        { codigo: 'Lab v1.1', nome: 'CCIE Enterprise Infrastructure Lab Exam v1.1', papel: 'Laboratório', duracao: '8 horas', idiomas: 'consulte a página oficial', preco: 'US$ 1.600 mais impostos em centros da Cisco ou laboratório móvel com equipamento próprio (BYOD); US$ 1.900 no laboratório móvel com equipamento da Cisco' }],
      notas: ['O laboratório não é aplicado pela Pearson VUE: é agendado no portal de laboratórios CCIE da Cisco, com conta Cisco e o número de registro do exame escrito.', 'A Cisco oferece sessões pagas de prática em laboratório (CCIE Practice Labs); confira valor e disponibilidade no site oficial.'],
      links: [['CCIE Enterprise Infrastructure: exames e treinamento (Cisco)', 'https://www.cisco.com/site/us/en/learn/training-certifications/certifications/enterprise/ccie-enterprise-infrastructure/exams-and-training.html'], ['Locais e agendamento dos laboratórios expert (Cisco)', 'https://www.cisco.com/c/en/us/training-events/training-certifications/certifications/pop-exam-locations.html']] }
  ],
  geral: [
    ['Preços', 'A Cisco publica os valores em dólares americanos, "mais impostos", e diz que os preços variam por tipo de exame. A Pearson VUE mantém a lista por país e moeda.'],
    ['Quem aplica', 'A Pearson VUE aplica todos os exames da Cisco, exceto os laboratórios CCIE.'],
    ['Conta e agendamento', 'Para exames de nível associado, profissional e o exame escrito do CCIE: crie uma conta em Cisco.com e o perfil de candidato no Certification Tracking System, e agende por ele. Em geral dá para marcar com até seis semanas de antecedência e até no mesmo dia.'],
    ['Pagamento', 'Cartão no momento do agendamento, ou voucher comprado com Cisco Learning Credits. Descontos de programas educacionais (como o da Networking Academy) têm regras próprias: veja Recursos › Cursos gratuitos.'],
    ['Validade', 'A maioria das certificações da Cisco fica ativa por 3 anos. A recertificação pode ser feita por exame, por créditos de Educação Continuada ou pela combinação dos dois.']
  ],
  links: [['Tabela oficial de preços de exames (Cisco)', 'https://www.cisco.com/site/us/en/learn/training-certifications/exams.html'], ['Perguntas frequentes sobre certificações (Cisco)', 'https://cisco.com/site/us/en/learn/training-certifications/certifications/faq.html'], ['Recertificação (Cisco)', 'https://www.cisco.com/c/en/us/training-events/training-certifications/certifications/recertification.html']]
};
