/* Rota das Redes — recursos externos (cursos, canais, ferramentas).
   Regra do projeto: só entra o que foi conferido. Cada item traz o campo "ok":
   true  = conferi em fonte oficial ou em página do próprio recurso em 30/11/2026;
   false = orientação geral de mercado, não reconferida nesta revisão.
   Ofertas de inscrição mudam: sempre confirme no site oficial antes de se programar. */
window.AUTHOR = { name: 'Miqueias Landim', url: 'https://www.linkedin.com/in/miqueias-landim-507817291', role: 'Profissional de redes, CCNA, estudando o ENCOR' };
window.RECURSOS_DATA = '30/11/2026';

/* Vocabulário do catálogo de cursos (0.6). "nao-confirmado" é um estado próprio: não vira "sim" nem "não" por suposição.
   Os níveis indicam o momento de estudo, não equivalência com certificações. */
window.CURSO_NIVEIS = [['iniciante', 'Iniciante'], ['associado', 'Associado'], ['profissional', 'Profissional'], ['especialista', 'Especialista']];
window.CURSO_CERT = [['com', 'Com certificado de conclusão'], ['sem', 'Sem certificado'], ['nao-confirmado', 'Certificado não confirmado']];
window.CURSO_VOUCHER = [['integral', 'Voucher integral'], ['desconto', 'Com desconto em prova'], ['nao', 'Sem voucher'], ['nao-confirmado', 'Voucher não confirmado']];
/* filtros combináveis: cada campo vazio significa "qualquer" */
window.filtrarCursos = function (lista, f) {
  f = f || {};
  return lista.filter(function (c) {
    if (f.nivel && (c.niveis || []).indexOf(f.nivel) < 0) return false;
    if (f.cert && c.certStatus !== f.cert) return false;
    if (f.voucher && c.voucher !== f.voucher) return false;
    return true;
  });
};

window.CURSOS = [
  { id: 'nicbr', niveis: ['iniciante', 'associado'], certStatus: 'com', conferido: '30/11/2026', name: 'NIC.br + Cisco: CCNAv7 em 3 módulos', by: 'NIC.br (Comitê Gestor da Internet no Brasil)', cost: 'Gratuito', ok: true,
    cert: 'Certificado de conclusão. Exige nota final de 70% ou mais.',
    voucher: 'nao-confirmado', voucherTxt: 'Não encontrei informação de voucher ou desconto de exame. Trate como curso com certificado, sem voucher.',
    desc: 'Três cursos em sequência (Introdução às Redes; Switching, Routing and Wireless Essentials; Enterprise Networking, Security and Automation). Aulas em português na plataforma NetAcad, práticas no Packet Tracer e acompanhamento por um instrutor do NIC.br no fórum de dúvidas. Carga estimada de 70 horas por módulo. O custeio vem dos recursos do registro de domínios .br.',
    note: 'As turmas abrem por janelas de inscrição. Veja no site quais estão abertas. O conteúdo é o do CCNAv7: compare com o blueprint atual do exame antes de provar.',
    links: [['Cursos online do NIC.br', 'https://cursoseventos.nic.br/cursos/cursosonline/'], ['Módulo 1: Introdução às Redes', 'https://cursoseventos.nic.br/curso/curso-ccna-intro-cisco-nicbr/'], ['Módulo 3: Enterprise Networking, Security and Automation', 'https://cursoseventos.nic.br/curso/curso-ccna-ensa-cisco-nicbr/']] },
  { id: 'netacad', niveis: ['iniciante', 'associado'], certStatus: 'com', conferido: '30/11/2026', name: 'Cisco Networking Academy (NetAcad)', by: 'Cisco', cost: 'Gratuito (cursos self-paced)', ok: true,
    cert: 'Certificado de conclusão e, na maioria dos cursos, selo digital (badge). Não é uma certificação Cisco.',
    voucher: 'desconto', voucherTxt: 'Existe um processo oficial de pedido de desconto em exame Cisco pelo próprio NetAcad. Regras e percentual variam conforme o curso e a época: confira no portal. Não é voucher gratuito.',
    desc: 'Cursos oficiais de redes, segurança, programação e mais, no seu ritmo, com atividades no Packet Tracer. É a porta de entrada do Packet Tracer gratuito.',
    note: 'No Brasil, a ABRedes é parceira do programa e faz aulas ao vivo de apresentação.',
    links: [['NetAcad', 'https://www.netacad.com'], ['Cursos de redes no NetAcad (o antigo Skills for All foi incorporado em 2024)', 'https://www.netacad.com/networking']] },
  { id: 'encor-gratis', niveis: ['profissional'], certStatus: 'nao-confirmado', conferido: '30/11/2026', name: "ENCOR gratuito: Networking Academy + vídeos no YouTube", by: "Cisco · Jeremy's IT Lab · David Bombal", cost: 'Gratuito (conteúdo). A prova ENCOR é paga.', ok: true,
    cert: 'A Networking Academy costuma emitir certificado de conclusão: confira no curso. A certificação Cisco só vem com a prova.',
    voucher: 'nao-confirmado', voucherTxt: 'Não confirmei voucher gratuito para o ENCOR. O NetAcad tem um processo oficial de pedido de desconto em exame; confira as regras no portal.',
    desc: 'Para estudar o ENCOR sem comprar livro: o curso CCNP Enterprise: Core Networking da Networking Academy, o curso ENCOR do Jeremy\'s IT Lab (vídeos, flashcards e labs gratuitos), o curso de 9 horas do David Bombal e os tópicos oficiais da Cisco.',
    note: 'Limites: o curso do Jeremy está em andamento, o do David Bombal segue o blueprint anterior e a matrícula no curso da Networking Academy pode depender de uma Academia parceira. Confira sempre o blueprint v1.2.',
    links: [['Curso ENCOR na Networking Academy', 'https://www.netacad.com/courses/networking/ccnp-enterprise-core-networking'], ["Jeremy's IT Lab (YouTube)", 'https://www.youtube.com/c/JeremysITLab/playlists'], ['Flashcards e labs do Jeremy', 'https://jeremysitlab.com/encor-files'], ['Curso do David Bombal', 'https://www.classcentral.com/course/youtube-free-ccnp-350-401-encor-complete-course-80201'], ['Tópicos oficiais do ENCOR', 'https://learningnetwork.cisco.com/s/encor-exam-topics']] },
  { id: 'juniper', niveis: ['associado'], certStatus: 'nao-confirmado', conferido: '02/12/2026', fonte: ['Juniper: opções de treinamento (Open Learning)', 'https://www.juniper.net/us/en/training/purchase-options.html'], name: 'Juniper Open Learning', by: 'Juniper Networks', cost: 'Gratuito (treinamento)', ok: true,
    cert: 'O treinamento é gratuito. A certificação (por exemplo JNCIA-Junos) exige passar na prova, que é paga.',
    voucher: 'desconto', voucherTxt: 'Segundo a Juniper, quem conclui os módulos do Open Learning e passa no teste de avaliação do voucher (70% ou mais) recebe um voucher de 75% de desconto na prova de certificação, válido para a prova on-line supervisionada e limitado a um por certificação. Não é voucher integral.',

    desc: 'Treinamento gratuito de nível associado e depois de especialista, com desconto no exame. Há uma série gratuita de 7 horas para quem já tem CCNA ou conhecimento equivalente migrar para o Junos. Boa para quem quer um segundo fabricante no currículo.',
    note: 'Regras do desconto mudam por programa. Leia as condições no portal antes de começar.',
    links: [['Treinamento e certificação Juniper', 'https://www.juniper.net/us/en/training/'], ['Migrando do CCNA para o JNCIA-Junos (7 h)', 'https://learningportal.juniper.net/juniper/user_activity_info.aspx?id=12097']] },
  { id: 'fortinet', niveis: ['iniciante'], certStatus: 'com', conferido: '02/12/2026', fonte: ['Fortinet: programa de certificação NSE', 'https://www.fortinet.com/nse-training'], name: 'Fortinet: Certified Fundamentals e Certified Associate (NSE 1 a 3)', by: 'Fortinet', cost: 'Gratuito (cursos self-paced)', ok: true,
    cert: 'Os níveis NSE 1 e 2 levam ao Fortinet Certified Fundamentals e o NSE 3 (FortiGate Operator) ao Fortinet Certified Associate, segundo a Fortinet. Exige criar conta. Os laboratórios práticos são vendidos à parte.',
    voucher: 'nao-confirmado', voucherTxt: 'Os níveis iniciais são gratuitos por si só. Não confirmei voucher para níveis superiores.',
    desc: 'Segurança de rede e firewall: do conceito ao FortiGate Operator. Complementa bem a trilha de redes para quem trabalha com perímetro.',
    note: '',
    links: [['Treinamento gratuito Fortinet', 'https://www.fortinet.com/training/cybersecurity-professionals.html']] },
  { id: 'ciscou', niveis: ['associado', 'profissional'], certStatus: 'nao-confirmado', conferido: '30/11/2026', name: 'Cisco U. (conteúdos gratuitos)', by: 'Cisco', cost: 'Parte gratuita, parte paga', ok: true,
    cert: 'Conteúdos gratuitos selecionados, com trilhas e laboratórios. A trilha completa de preparação para o CCNA fica em planos pagos.',
    voucher: 'nao-confirmado', voucherTxt: 'Há pacotes pagos de trilha com voucher incluso. O que é gratuito não dá voucher.',
    desc: 'Plataforma oficial da Cisco com trilhas alinhadas aos blueprints dos exames, vídeos e laboratórios. Vale usar a parte gratuita para testar o formato.',
    note: 'O que é gratuito muda com o tempo. Veja o selo "Free" em cada título.',
    links: [['Cisco U.', 'https://u.cisco.com']] },
  { id: 'jeremy', niveis: ['associado'], certStatus: 'sem', conferido: '30/11/2026', name: "Jeremy's IT Lab: curso de CCNA completo", by: "Jeremy's IT Lab", cost: 'Gratuito', ok: true,
    cert: 'Sem certificado.',
    voucher: 'nao', voucherTxt: 'Sem voucher.',
    desc: 'Curso de CCNA completo em inglês, em vídeo, muito usado por quem estuda para a prova.',
    note: 'Confirme no site se o curso já foi atualizado para o blueprint vigente.',
    links: [['jeremysitlab.com', 'https://www.jeremysitlab.com']] },
  { id: 'practical', niveis: ['iniciante', 'associado'], certStatus: 'sem', conferido: '30/11/2026', name: 'Practical Networking (Ed Harmoush)', by: 'Practical Networking', cost: 'Gratuito (artigos e vídeos)', ok: true,
    cert: 'Sem certificado.', voucher: 'nao', voucherTxt: 'Sem voucher.',
    desc: 'Explica fundamentos (modelo OSI na prática, como o tráfego atravessa a internet, switching) com clareza. Em inglês, ótimo para quem sente que decorou sem entender.',
    note: '', links: [['practicalnetworking.net', 'https://www.practicalnetworking.net']] },
  { id: 'ipspace', niveis: ['profissional', 'especialista'], certStatus: 'sem', conferido: '30/11/2026', name: 'ipSpace.net: conteúdo gratuito', by: 'Ivan Pepelnjak', cost: 'Gratuito (blog, artigos e vídeos selecionados)', ok: true,
    cert: 'Sem certificado.', voucher: 'nao', voucherTxt: 'Sem voucher.',
    desc: 'Arquitetura, BGP, data center, automação e nuvem, independente de fabricante. Material para quem já passou do CCNA e quer entender o porquê das decisões de projeto.',
    note: 'O site também tem cursos pagos. A parte gratuita é grande.', links: [['Conteúdo gratuito', 'https://www.ipspace.net/Content'], ['Blog', 'https://blog.ipspace.net']] }
];

window.CANAIS = {
  br: [
    { name: 'Gustavo Kalau', desc: 'Professor de redes. Canal com cursos completos, workshops de OSPF, BGP e IPv6 e preparatórios para CCST e CCNA, segundo a lista da comunidade Guia de Redes. Ele mesmo informou, em apresentação no Fórum IX de Fortaleza 2025, que o canal existe desde 2015.', note: 'O número de vídeos e inscritos muda. As playlists mais antigas podem estar defasadas: confira a data. Ele também vende cursos, o gratuito está no canal.', url: 'https://www.youtube.com/@gustavokalau', ok: true, tag: 'Curso completo' },
    { name: 'Café com Redes', desc: 'Comunidade brasileira de redes, segurança e nuvem, com conteúdo gratuito e avisos de oportunidades de capacitação. Tem lista sobre emuladores e simuladores.', note: '', url: 'https://www.youtube.com/channel/UCjPK1ErH3nK4fOgJ8oMIj0Q', ok: true, tag: 'Comunidade' },
    { name: 'ABRedes (Moisés Nisenbaum)', desc: '100 videoaulas da formação CCNA produzidas a pedido da Cisco, de uso gratuito. Também conduz aulas ao vivo do programa NetAcad.', note: 'O material é de uma versão anterior do CCNA. Ótimo para conceitos, confira o blueprint atual.', url: 'https://www.youtube.com/watch?v=J2nxmkPzpQM', ok: true, tag: 'CCNA' },
    { name: 'Netfinders Brasil', desc: 'Redes, certificações Cisco e Huawei, Juniper, Mikrotik, BGP, MPLS e QoS, com foco em provedores.', note: '', url: 'https://www.youtube.com/channel/UCb6yTRhs-uwbeFnBf2-hlmw', ok: true, tag: 'Provedores' },
    { name: 'Bóson Treinamentos: Curso de Redes', desc: 'Curso de redes do básico ao avançado, em playlist.', note: 'A playlist tem alguns anos. Confira a data dos vídeos.', url: 'https://www.youtube.com/playlist?list=PLucm8g_ezqNpGh95n-OdEk06ity7YYfvU', ok: true, tag: 'Fundamentos' },
    { name: 'Simplificando Redes: do zero ao domínio técnico', desc: 'Playlist para entender como a internet funciona, sem decoreba.', note: '', url: 'https://www.youtube.com/playlist?list=PLigQ9zMmlIqJk-c92NnMWLEJnma-1n6mF', ok: true, tag: 'Fundamentos' },
    { name: 'Prof. Luiz Arthur Feitosa dos Santos', desc: 'Redes de computadores, sistemas operacionais e cibersegurança, em aulas de professor universitário.', note: '', url: 'https://www.youtube.com/channel/UCZ8CxnmDckt4tbIbLAC0rag', ok: true, tag: 'Academia' },
    { name: 'DlteC: canal no YouTube', desc: 'Escola especializada em Cisco. Os cursos são pagos, mas o canal oficial tem vídeos gratuitos.', note: 'É uma empresa de treinamento: o conteúdo gratuito convive com oferta comercial. O antigo blog saiu do ar.', url: 'https://www.youtube.com/@DLTECdobrasil', ok: true, tag: 'Cisco' },
    { name: 'NIC.br: cursos e notícias de redes', desc: 'Divulga os cursos gratuitos e as turmas abertas.', note: '', url: 'https://www.nic.br/noticia/na-midia/curso-gratuito-ccnav7-enterprise-networking-security-and-automation-parceria-nic-br-e-cisco-a-distancia/', ok: true, tag: 'Cursos' }
  ],
  brMore: { text: 'Outros nomes brasileiros citados no Guia de Redes, uma lista mantida pela comunidade (não conferi esses canais um a um): Hardware Redes Brasil.', url: 'https://github.com/arthurspk/guiaderedes', label: 'Abrir o Guia de Redes' },
  en: [
    { name: "Jeremy's IT Lab", desc: 'Curso de CCNA completo, gratuito, com laboratórios no Packet Tracer.', note: '', url: 'https://www.jeremysitlab.com', ok: true, tag: 'CCNA' },
    { name: 'Practical Networking', desc: 'Fundamentos explicados com cuidado: OSI, switching, roteamento, NAT.', note: '', url: 'https://www.youtube.com/channel/UCKmU-GKiukM8LYjkJFb8oBQ', ok: true, tag: 'Fundamentos' },
    { name: 'Chris Greer (Packet Pioneer)', desc: 'Análise de pacotes com Wireshark: TCP, retransmissões, comportamentos estranhos, varreduras e malware no tráfego. Combina com a aba PCAP.', note: '', url: 'https://www.youtube.com/@ChrisGreer', ok: true, tag: 'Wireshark' },
    { name: 'David Bombal', desc: 'Entrevistas e tutoriais de redes, segurança e carreira, com convidados da área.', note: '', url: 'https://www.youtube.com/@davidbombal', ok: true, tag: 'Carreira' },
    { name: 'ipSpace.net (Ivan Pepelnjak)', desc: 'Blog e vídeos de arquitetura de redes, automação e BGP, sem foco em fabricante.', note: '', url: 'https://blog.ipspace.net', ok: true, tag: 'Avançado' }
  ],
  pod: [
    { name: 'Packet Pushers: Heavy Networking', desc: 'O programa mais antigo da rede Packet Pushers (desde 2010). Redes corporativas, nuvem e segurança.', url: 'https://podcasts.apple.com/podcast/id370842767', ok: true },
    { name: 'Network Collective', desc: 'Podcast comunitário de engenharia de redes, com especialistas e pioneiros.', url: 'https://tunein.com/podcasts/p983520', ok: true },
    { name: 'The Art of Network Engineering', desc: 'Histórias e carreira de engenheiros de rede. Procure o título no seu aplicativo de podcast.', url: '', ok: true },
    { name: 'Software Gone Wild (ipSpace.net)', desc: 'Entrevistas técnicas sobre arquitetura e automação de redes.', url: 'https://blog.ipspace.net/tag/podcast/', ok: true }
  ]
};

window.FERRAMENTAS = {
  labs: [
    { name: 'Cisco Packet Tracer', kind: 'Simulador', cost: 'Gratuito (com conta NetAcad)', desc: 'Simula equipamentos Cisco com um conjunto limitado de comandos. É o jeito mais leve de começar e é o usado nos cursos do NetAcad.', limit: 'Não roda o IOS real: alguns comandos e comportamentos avançados não existem. Não serve para treinar BGP e automação em profundidade.', url: 'https://www.netacad.com', ok: true },
    { name: 'Cisco Modeling Labs Free (CML-Free)', kind: 'Emulador oficial', cost: 'Gratuito, até 5 nós', desc: 'Emula com imagens reais de equipamentos Cisco, de forma oficial e licenciada. É o melhor caminho para treinar o que cai no CCNA e no ENCOR sem se preocupar com licença.', limit: 'Limite de 5 nós. Exige máquina com bom volume de memória.', url: 'https://developer.cisco.com/docs/modeling-labs/cml-free/', ok: true },
    { name: 'EVE-NG Community', kind: 'Emulador', cost: 'Gratuito (edição Community)', desc: 'Emulador pelo navegador, que aceita vários fabricantes. Você fornece as imagens dos equipamentos.', limit: 'Imagens têm licença própria: use as que você tem direito de usar. A edição paga tem mais recursos.', url: 'https://www.eve-ng.net', ok: true },
    { name: 'GNS3', kind: 'Emulador', cost: 'Gratuito e de código aberto', desc: 'Cliente que roda na sua máquina, com muitos fabricantes e integração com máquinas virtuais. O download pede cadastro.', limit: 'A configuração inicial dá mais trabalho. As imagens também são suas.', url: 'https://www.gns3.com', ok: true },
    { name: 'PNETLab', kind: 'Emulador', cost: 'Gratuito', desc: 'Plataforma parecida com o EVE-NG, com loja de laboratórios compartilhados pela comunidade.', limit: 'Suporte só da comunidade. Atenção a laboratórios e imagens de origem duvidosa: respeite as licenças.', url: 'https://pnetlab.com', ok: true },
    { name: 'Containerlab', kind: 'Emulação com containers', cost: 'Gratuito e de código aberto', desc: 'Sobe topologias de rede definidas em arquivo texto, com sistemas operacionais de rede em container. Combina com automação e CI.', limit: 'Exige Linux e conforto com linha de comando. Nem todo fabricante tem imagem em container.', url: 'https://containerlab.dev', ok: true },
    { name: 'DevNet Sandbox', kind: 'Laboratório online', cost: 'Gratuito', desc: 'Ambientes prontos da Cisco na nuvem para APIs, automação e equipamentos reais ou virtuais. Ideal para o Lab 10 desta plataforma.', limit: 'A reserva tem prazo e a disponibilidade varia.', url: 'https://developer.cisco.com/site/sandbox/', ok: true }
  ],
  tools: [
    { name: 'Wireshark', does: 'Captura e analisa pacotes. É a ferramenta de verdade de quem investiga rede.', when: 'Quando o equipamento diz que está tudo certo e o usuário diz que não está.', url: 'https://www.wireshark.org', ok: true },
    { name: 'tcpdump', does: 'Captura de pacotes pela linha de comando, em qualquer servidor Linux.', when: 'Para gravar um .pcap em um servidor ou roteador Linux e abrir depois no Wireshark.', url: 'https://www.tcpdump.org', ok: false },
    { name: 'iperf3', does: 'Mede a vazão entre dois pontos (TCP e UDP) e mostra perda e jitter.', when: 'Para provar se o enlace entrega a banda contratada.', url: 'https://iperf.fr', ok: false },
    { name: 'nmap', does: 'Descobre hosts e portas abertas.', when: 'Para auditar a sua própria rede. Só use em redes que você tem autorização para testar.', url: 'https://nmap.org', ok: false },
    { name: 'mtr', does: 'Mistura traceroute e ping, mostrando perda e latência por salto.', when: 'Para achar em qual salto a perda começa.', url: 'https://github.com/traviscross/mtr', ok: false },
    { name: 'Netmiko', does: 'Biblioteca Python para falar com roteadores e switches por SSH.', when: 'Para sair do copiar e colar e começar a automatizar.', url: 'https://github.com/ktbyers/netmiko', ok: false },
    { name: 'NetBox', does: 'Fonte de verdade da infraestrutura: IPs, VLANs, racks, cabos.', when: 'Quando a planilha de endereçamento começa a mentir.', url: 'https://github.com/netbox-community/netbox', ok: false },
    { name: 'Oxidized', does: 'Faz backup automático das configurações dos equipamentos.', when: 'Para saber o que mudou e quando.', url: 'https://github.com/ytti/oxidized', ok: false },
    { name: 'LibreNMS', does: 'Monitoramento de rede com SNMP e descoberta automática.', when: 'Para ter gráficos e alertas sem pagar licença.', url: 'https://www.librenms.org', ok: false },
    { name: 'Batfish', does: 'Analisa configurações e responde o que acontece antes de aplicar a mudança.', when: 'Para revisar uma mudança de ACL ou de rota sem risco.', url: 'https://www.batfish.org', ok: false }
  ],
  samples: { name: 'Capturas de exemplo do Wireshark', url: 'https://wiki.wireshark.org/SampleCaptures', note: 'Qualquer pessoa pode enviar capturas para essa página. Abra arquivos de origem desconhecida com cuidado e nunca com privilégios de administrador. A aba PCAP desta plataforma lê o arquivo no navegador, sem executá-lo.' }
};
