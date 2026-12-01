/* Rota das Redes — plano de estudo por estação.
   Para cada estação: o que estudar (curso ou módulo específico), o que mede o progresso automático e um aprofundamento opcional.
   Conferido em 30/11/2026 e 01/12/2026 (fontes gratuitas do ENCOR): página do curso do Gustavo Kalau, páginas oficiais da Cisco (CCST, CCIE Enterprise Infrastructure,
   Graded Labs, Cisco Press). Onde a fonte não detalha as aulas, o texto diz isso em vez de inventar. */
(function () {
  'use strict';
  var R = window.RES;
  var add = {
    kalau: { t: 'Redes de Computadores para Iniciantes (Gustavo Kalau)', u: 'https://gustavokalau.com.br/redes-para-iniciantes/' },
    ccstCurso: { t: 'Treinamento CCST Networking (Cisco)', u: 'https://www.cisco.com/site/us/en/learn/training-certifications/training/courses/ccst-networking.html' },
    ccstProva: { t: 'Prova CCST Networking 100-150 (Cisco)', u: 'https://www.cisco.com/site/us/en/learn/training-certifications/exams/ccst-networking.html' },
    nacRedes: { t: 'Cisco Networking Academy: cursos de redes', u: 'https://www.netacad.com/courses/networking' },
    ciscoU: { t: 'Cisco U. (parte gratuita com conta Cisco; a trilha completa do ENCOR é paga)', u: 'https://u.cisco.com/certifications/ccnp-enterprise' },
    encorNac: { t: 'Networking Academy: CCNP Enterprise: Core Networking (ENCOR), gratuito', u: 'https://www.netacad.com/courses/networking/ccnp-enterprise-core-networking' },
    encorJeremy: { t: "Jeremy's IT Lab: curso ENCOR 350-401 (vídeos gratuitos no YouTube, em inglês)", u: 'https://www.youtube.com/c/JeremysITLab/playlists' },
    encorJeremyFiles: { t: "Jeremy's IT Lab: flashcards e laboratórios do ENCOR (gratuitos, cadastro por e-mail)", u: 'https://jeremysitlab.com/encor-files' },
    encorBombal: { t: 'David Bombal: curso ENCOR 350-401 gratuito (9 h, YouTube, em inglês)', u: 'https://www.classcentral.com/course/youtube-free-ccnp-350-401-encor-complete-course-80201' },
    encorH: { t: 'Networking with H: série ENCOR 350-401 v1.2 (YouTube, em andamento)', u: 'https://www.youtube.com/playlist?list=PLCDpf1W6pOhrjAjLZ0ycQ0tvd18ZXHiGo' },
    encorGuia: { t: 'Livro oficial ENCOR 350-401, 2ª ed. (Cisco Press) · PAGO, opcional', u: 'https://www.ciscopress.com/store/ccnp-and-ccie-enterprise-core-encor-350-401-official-9780138216764' },
    encorTopicos: { t: 'Tópicos oficiais do ENCOR (Cisco Learning Network)', u: 'https://learningnetwork.cisco.com/s/encor-exam-topics' },
    ccieHome: { t: 'CCIE Enterprise Infrastructure (página oficial da Cisco)', u: 'https://www.cisco.com/site/us/en/learn/training-certifications/certifications/enterprise/ccie-enterprise-infrastructure/index.html' },
    ccieExames: { t: 'Exames e treinamento do CCIE Enterprise Infrastructure (Cisco)', u: 'https://www.cisco.com/site/us/en/learn/training-certifications/certifications/enterprise/ccie-enterprise-infrastructure/exams-and-training.html' },
    ccieTopicos: { t: 'Tópicos oficiais do lab CCIE Enterprise Infrastructure v1.1', u: 'https://learningnetwork.cisco.com/s/ccie-enterpr-infrastructure-exam-topics' },
    ccieEquip: { t: 'Lista oficial de equipamentos e software do lab v1.1 (PDF)', u: 'https://learningcontent.cisco.com/documents/marketing/exam-topics/CCIEEIv1.1-equipment_and_SW.pdf' },
    ccieMatriz: { t: 'Matriz de aprendizagem do CCIE Enterprise Infrastructure (XLSX oficial)', u: 'https://www.cisco.com/c/dam/en_us/training-events/le31/le46/cln/marketing/learning-matrix/CCIE-Enterprise-Infrastructure-v1-Learning-Matrix.xlsx' },
    cieGraded: { t: 'Graded Labs da Cisco U.', u: 'https://www.cisco.com/site/us/en/learn/training-certifications/certifications/expert/graded-labs.html' },
    ciePratica: { t: 'CCIE Practice Labs (Cisco)', u: 'https://www.cisco.com/site/us/en/learn/training-certifications/certifications/expert/practice-labs.html' },
    ciscoLive: { t: 'Cisco Live: biblioteca de sessões on-demand (gratuita, com conta Cisco)', u: 'https://www.ciscolive.com/on-demand.html' },
    ccieFoundation: { t: 'CCIE Enterprise Infrastructure Foundation, 2ª ed. (Narbik Kocharians, Cisco Press)', u: 'https://www.ciscopress.com/store/ccie-enterprise-infrastructure-foundation-9780137374243' },
    dcloud: { t: 'Cisco dCloud (demos e laboratórios hospedados pela Cisco)', u: 'https://dcloud.cisco.com' },
    ccieGrupo: { t: 'Comunidade Café com Redes (WhatsApp): peça entrada no grupo CCIE', u: 'https://chat.whatsapp.com/ElkidNpopmK5wWNcgm2O0b' }
  };
  Object.keys(add).forEach(function (k) { R[k] = add[k]; });

  var K1 = 'Passo 01 · Redes para Idiotas (6 aulas, sem pré-requisito).';
  var K2 = 'Passo 02 · Redes Mão na Massa 2.0 (13 aulas, prática e cenários reais). Pré-requisito: Passo 01.';
  var NOTA_K = ' A página do curso lista só a quantidade de aulas, não os títulos: siga a ordem do autor e use o quiz daqui para medir.';
  var N = function (curso, mods) { return ['nacRedes', 'Curso ' + curso + '. Módulos: ' + mods + '.']; };

  /* skills: q = tópicos do banco de perguntas (lv filtra os níveis), trainer = acertos no treino de subnetting,
     labs = checkpoints de laboratório, tk = tickets resolvidos, pcap = capturas analisadas */
  window.PLANO = {
    f1: { exam: 'CCST: Standards and Concepts', study: [['kalau', K1 + NOTA_K]], deep: ['wireshark'],
      skills: { q: ['Modelo OSI', 'Encapsulamento', 'Transporte', 'Portas e serviços'], lv: [1] } },
    f2: { exam: 'CCST: Endpoints and Media Types', study: [['kalau', K1 + NOTA_K]], deep: [],
      skills: { q: ['Camada 1/2', 'Dispositivos', 'Domínios'], lv: [1], tk: ['t4'] } },
    f3: { exam: 'CCST: Addressing and Subnet Formats', study: [['kalau', K1 + NOTA_K]], deep: ['rfc1918'],
      skills: { q: ['Endereçamento', 'Subnetting', 'Gateway'], lv: [1], trainer: { lv: [1], n: 12 } } },
    f4: { exam: 'CCST: Addressing and Subnet Formats', study: [['kalau', K1 + ' Depois, treine aqui até sair no automático.' + NOTA_K]], deep: [],
      skills: { q: ['Subnetting'], lv: [1], trainer: { lv: [2, 3], n: 15 } } },
    f5: { exam: 'CCST: Infrastructure', study: [['kalau', K2 + NOTA_K]], deep: ['cml'],
      skills: { q: ['Switching', 'VLAN', 'Domínios'], lv: [1], labs: ['lab2'] } },
    f6: { exam: 'CCST: Infrastructure', study: [['kalau', K2 + NOTA_K]], deep: ['cml'],
      skills: { q: ['Roteamento'], lv: [1], tk: ['t6'] } },
    f7: { exam: 'CCST: Diagnosing Problems', study: [['kalau', K2 + NOTA_K]], deep: ['wireshark', 'rfc826', 'rfc2131'],
      skills: { q: ['ARP', 'DHCP', 'Diagnóstico', 'Ferramentas'], lv: [1], pcap: true } },
    f8: { exam: 'CCST: Infrastructure', study: [['kalau', K2 + NOTA_K]], deep: ['cml'],
      skills: { q: ['IOS'], lv: [1], labs: ['lab1'] } },

    c1: { study: [N('CCNA: Introduction to Networks', 'IPv6 Addressing'), N('CCNA: Switching, Routing, and Wireless Essentials', 'SLAAC and DHCPv6')], deep: ['rfc4291', 'rfc4862'],
      skills: { q: ['IPv6'], lv: [2] } },
    c2: { study: [N('CCNA: Switching, Routing, and Wireless Essentials', 'VLANs, Inter-VLAN Routing e EtherChannel')], deep: ['cml'],
      skills: { q: ['Trunk', 'EtherChannel'], lv: [2], labs: ['lab3'], tk: ['t3'] } },
    c3: { study: [N('CCNA: Switching, Routing, and Wireless Essentials', 'STP Concepts')], deep: ['cml'],
      skills: { q: ['STP'], lv: [2], labs: ['lab3'] } },
    c4: { study: [N('CCNA: Enterprise Networking, Security, and Automation', 'Single-Area OSPFv2 (conceitos e configuração)')], deep: ['rfc2328'],
      skills: { q: ['OSPF'], lv: [2], labs: ['lab4'] } },
    c5: { study: [N('CCNA: Switching, Routing, and Wireless Essentials', 'Routing Concepts, IP Static Routing e Troubleshoot Static and Default Routes')], deep: ['cml'],
      skills: { q: ['Roteamento'], lv: [2] } },
    c6: { study: [N('CCNA: Switching, Routing, and Wireless Essentials', 'FHRP Concepts')], deep: ['rfc5798'],
      skills: { q: ['HSRP', 'FHRP'], lv: [2], labs: ['lab5'] } },
    c7: { study: [N('CCNA: Enterprise Networking, Security, and Automation', 'NAT for IPv4'), N('CCNA: Switching, Routing, and Wireless Essentials', 'DHCPv4')], deep: ['rfc3022', 'rfc2131'],
      skills: { q: ['NAT', 'DNS'], lv: [2], labs: ['lab6'] } },
    c8: { study: [N('CCNA: Enterprise Networking, Security, and Automation', 'ACL Concepts e ACLs for IPv4 Configuration'), N('CCNA: Switching, Routing, and Wireless Essentials', 'LAN Security Concepts e Switch Security Configuration')], deep: [],
      skills: { q: ['ACL', 'Segurança L2'], lv: [2], labs: ['lab7'], tk: ['t5'] } },
    c9: { study: [N('CCNA: Enterprise Networking, Security, and Automation', 'VPN and IPsec Concepts e Network Management')], deep: [],
      skills: { q: ['AAA', 'SNMP', 'Syslog', 'Acesso remoto'], lv: [2] } },
    c10: { study: [N('CCNA: Switching, Routing, and Wireless Essentials', 'WLAN Concepts e WLAN Configuration'), N('CCNA: Enterprise Networking, Security, and Automation', 'Network Virtualization e Network Automation')], deep: ['ccna'],
      skills: { q: ['Wireless', 'Automação'], lv: [2] } },

    e1: { exam: 'ENCOR v1.2: Architecture (15%)', study: [['encorTopicos', 'Comece por aqui: o item a item do domínio, gratuito e oficial.'], ['encorNac', 'Módulo "Examining Cisco Enterprise Network Architecture" e, para SD-Access, os módulos "Exploring Cisco DNA Center" e "Examining the Cisco SD-Access Solution".']], deep: ['ciscoU', 'encorGuia'],
      skills: { q: ['Arquitetura', 'SD-Access'], lv: [3] } },
    e2: { exam: 'ENCOR v1.2: Virtualization (10%)', study: [['encorNac', 'Módulo "Exploring the Working Principles of the Cisco SD-WAN" e os módulos de virtualização do curso.'], ['encorTopicos', 'Confira o item a item do domínio no blueprint.']], deep: ['rfc2784', 'rfc7348', 'encorGuia'],
      skills: { q: ['VXLAN', 'GRE', 'SD-WAN'], lv: [3] } },
    e3: { exam: 'ENCOR v1.2: Infrastructure (30%)', study: [['encorJeremy', 'Aulas confirmadas na lista do curso: Layer 2 Forwarding, VLANs, DTP, EtherChannel, STP, MSTP e PVST+.'], ['encorJeremyFiles', 'Flashcards e laboratórios de Layer 2 para praticar.'], ['encorNac', 'Módulos "Cisco Switching Paths" e "Implementing Campus LAN Connectivity".']], deep: ['cml', 'encorGuia'],
      skills: { q: ['MST'], lv: [3], labs: ['lab3'] } },
    e4: { exam: 'ENCOR v1.2: Infrastructure (30%)', study: [['encorJeremy', 'Aulas confirmadas na lista do curso: OSPF Basics, OSPF Adjacencies e OSPF Authentication.'], ['encorNac', 'Módulos de roteamento do curso.']], deep: ['rfc2328', 'rfc5340', 'encorGuia'],
      skills: { q: ['OSPF'], lv: [3], labs: ['lab8'], tk: ['t2'] } },
    e5: { exam: 'ENCOR v1.2: Infrastructure (30%)', study: [['encorJeremy', 'O curso está em andamento: procure EIGRP na lista e, se ainda não saiu, use o módulo do curso da Networking Academy.'], ['encorNac', 'Módulo de EIGRP do curso.']], deep: ['cml', 'encorGuia'],
      skills: { q: ['EIGRP'], lv: [3] } },
    e6: { exam: 'ENCOR v1.2: Infrastructure (30%)', study: [['encorNac', 'Módulos de BGP e de controle de rotas do curso.'], ['encorJeremy', 'Procure BGP na lista; o curso está em andamento e o tema pode ainda não ter saído.']], deep: ['rfc4271', 'encorGuia'],
      skills: { q: ['BGP'], lv: [3], labs: ['lab9'], tk: ['t7'] } },
    e7: { exam: 'ENCOR v1.2: Infrastructure (30%)', study: [['encorNac', 'Módulos de serviços IP (NTP, NAT, FHRP, multicast) e QoS do curso.'], ['encorJeremy', 'Procure esses temas na lista; o curso está em andamento.']], deep: ['rfc4601', 'encorGuia'],
      skills: { q: ['NTP', 'FHRP', 'Multicast', 'QoS'], lv: [3], labs: ['lab5', 'lab6'], tk: ['t8'] } },
    e8: { exam: 'ENCOR v1.2: Network Assurance (10%)', study: [['encorNac', 'Módulos de monitoramento e diagnóstico do curso.'], ['encorTopicos', 'Confira o item a item do domínio no blueprint.']], deep: ['wireshark', 'encorGuia'],
      skills: { q: ['Assurance'], lv: [3], pcap: true } },
    e9: { exam: 'ENCOR v1.2: Security (20%)', study: [['encorNac', 'Módulos de segurança do curso.'], ['encorH', 'Série em andamento, alinhada à v1.2: procure os temas de segurança na lista.']], deep: ['ciscoLive', 'encorGuia'],
      skills: { q: ['AAA', 'MACsec', 'CoPP'], lv: [3] } },
    e10: { exam: 'ENCOR v1.2: Automation and AI (15%)', study: [['encorBombal', 'Automação, JSON, Python e REST APIs, em vídeo. O curso segue o blueprint anterior: confira o domínio da v1.2 no blueprint.'], ['encorNac', 'Módulos de automação e SDN do curso.'], ['devnet', 'Ambientes gratuitos para praticar APIs.']], deep: ['rfc8040', 'rfc6241', 'rfc7950', 'encorGuia'],
      skills: { q: ['NETCONF', 'REST', 'JSON', 'Python', 'EEM', 'Orquestração'], lv: [3], labs: ['lab10'] } },

    x1: { exam: 'Documentos oficiais do CCIE Enterprise Infrastructure', study: [['ccieExames', 'Exames exigidos, preço e formato.'], ['ccieTopicos', 'Os tópicos do lab. Imprima e marque o que você já executa sem consultar.'], ['ccieEquip', 'Plataformas e versões de software nas quais você pode ser cobrado.']], deep: ['ccieMatriz', 'ccieHome'],
      skills: { q: ['Prova e laboratório'], lv: [4] } },
    x2: { exam: 'CCIE EI: tópicos de BGP e política de rotas', study: [['ccieTopicos', 'Procure a seção de BGP e treine cada item na CLI.'], ['ccieFoundation', 'Parte de BGP do índice do livro.']], deep: ['rfc4271', 'ciscoLive'],
      skills: { q: ['BGP'], lv: [4], tk: ['t9'] } },
    x3: { exam: 'CCIE EI: IGPs e redistribuição', study: [['ccieTopicos', 'Itens de OSPF, EIGRP e redistribuição.'], ['ccieFoundation', 'Partes de OSPF, EIGRP e redistribuição do índice do livro.']], deep: ['rfc2328', 'ciscoLive'],
      skills: { q: ['OSPF', 'EIGRP', 'Roteamento'], lv: [4] } },
    x4: { exam: 'CCIE EI: tecnologias de transporte', study: [['ccieTopicos', 'Itens de MPLS, Segment Routing e VXLAN/EVPN.'], ['ciscoLive', 'Busque sessões sobre MPLS L3VPN, Segment Routing e EVPN. Os arquivos em PDF costumam ter mais detalhes que o vídeo.']], deep: ['rfc7348'],
      skills: { q: ['MPLS L3VPN', 'Segment Routing', 'VXLAN / EVPN'], lv: [4], tk: ['t10'] } },
    x5: { exam: 'CCIE EI: infraestrutura definida por software', study: [['ccieTopicos', 'Itens de SD-Access e SD-WAN.'], ['ccieEquip', 'Confira as versões de SD-WAN e do controlador que a prova usa.']], deep: ['dcloud', 'ciscoLive'],
      skills: { q: ['SD-WAN', 'SD-Access'], lv: [3, 4] } },
    x6: { exam: 'CCIE EI: multicast, QoS e segurança de infraestrutura', study: [['ccieTopicos', 'Itens de multicast, QoS e segurança de infraestrutura.']], deep: ['rfc4601', 'ciscoLive'],
      skills: { q: ['Multicast', 'QoS', 'Segurança'], lv: [4], tk: ['t11'] } },
    x7: { exam: 'CCIE EI: automação e programabilidade', study: [['ccieTopicos', 'Itens de automação e scripting, e programabilidade com APIs.']], deep: ['devnet', 'rfc8040', 'rfc7950'],
      skills: { q: ['Automação'], lv: [4] } },
    x8: { exam: 'CCIE EI: Deploy, Operate, Optimize', study: [['ciePratica', 'Sessões de prática de 4 horas em ambiente hospedado pela Cisco.'], ['cieGraded', 'Simulado com nota: módulos Design (3 h) e Deploy, Operate, Optimize (5 h). Exige a prova escrita aprovada.']], deep: ['cml'],
      skills: { tk: ['t7', 't8', 't9', 't10', 't11'], pcap: true } }
  };

  /* texto de abertura de cada linha: o caminho principal (menos é mais) */
  window.SPINE = {
    L1: { title: 'Seu caminho principal: Redes de Computadores para Iniciantes', by: 'Gustavo Kalau · gratuito · YouTube',
      text: 'Para não se perder em mil links, siga uma só trilha de três cursos gratuitos, na ordem. Esta página mede o que você aprendeu com quiz, treino, laboratório e tickets, e o progresso sobe sozinho.',
      steps: [['Passo 01 · Redes para Idiotas', 'Fundamentos do zero. 6 aulas, sem pré-requisito.'],
        ['Passo 02 · Redes Mão na Massa 2.0', 'Prática, configuração e cenários reais. 13 aulas.'],
        ['Passo 03 · Treinamento gratuito Cisco CCST Networking', 'Prepara para a prova CCST Networking (100-150). 6 aulas.']],
      link: ['Abrir a trilha do Gustavo Kalau', 'https://gustavokalau.com.br/redes-para-iniciantes/'],
      foot: 'A prova CCST Networking dura 50 minutos, custa US$ 125 e é um primeiro passo rumo ao CCNA, segundo a página da Cisco. Cada estação abaixo diz qual domínio do CCST ela cobre.',
      link2: ['Ver a prova CCST na Cisco', 'https://www.cisco.com/site/us/en/learn/training-certifications/exams/ccst-networking.html'] },
    L2: { title: 'Seu caminho principal: os três cursos CCNA da Cisco Networking Academy', by: 'Cisco · gratuito · no seu ritmo',
      text: 'A Networking Academy divide o CCNA em três cursos. Cada estação abaixo aponta o curso e o módulo certo. Se você aprende melhor em vídeo, o curso completo de CCNA do Jeremy\'s IT Lab (gratuito no YouTube, organizado por dias) cobre os mesmos temas da versão 1.1.',
      steps: [['CCNA: Introduction to Networks', 'Fundamentos, endereçamento IPv4 e IPv6, camadas de enlace e rede.'],
        ['CCNA: Switching, Routing, and Wireless Essentials', 'VLAN, STP, EtherChannel, DHCP, FHRP, segurança de L2, wireless e rotas estáticas.'],
        ['CCNA: Enterprise Networking, Security, and Automation', 'OSPF, ACL, NAT, VPN, QoS, gerência, virtualização e automação.']],
      link: ['Abrir os cursos da Networking Academy', 'https://www.netacad.com/courses/networking'],
      foot: 'Os nomes dos módulos seguem o currículo CCNA atual dos cursos. A numeração e os nomes podem mudar quando a Cisco atualizar o material para a v2.0 (prova em 03/02/2027). Em caso de dúvida, o PDF oficial dos tópicos manda.',
      link2: ['Tópicos oficiais do CCNA v2.0 (PDF)', 'https://learningcontent.cisco.com/documents/marketing/exam-topics/200-301_CCNA_v2.0_Exam_Topics_PDF.pdf'] },
    L3: { title: 'Seu caminho principal: ENCOR com conteúdo gratuito, sem precisar comprar livro', by: 'Gratuito · Networking Academy · YouTube · Cisco',
      text: 'O ENCOR 350-401 v1.2 tem seis domínios. Dá para estudar sem pagar: o blueprint oficial manda no que estudar, o curso ENCOR da Networking Academy e os vídeos gratuitos ensinam, e esta plataforma mede o que você aprendeu. O livro da Cisco Press é só um extra para quem puder comprar.',
      steps: [['Tópicos oficiais do ENCOR', 'A lista que a Cisco usa para montar a prova. Gratuita.'],
        ['Curso ENCOR da Networking Academy', 'Gratuito, no seu ritmo. Confirme na página se a matrícula é aberta ou feita por uma Academia parceira.'],
        ['Vídeos gratuitos', "Jeremy's IT Lab (curso em andamento, com flashcards e labs gratuitos), David Bombal e Networking with H, em inglês."],
        ['Prática sem custo', 'CML-Free (até 5 nós), DevNet Sandbox e os laboratórios, tickets e treinos desta plataforma.']],
      link: ['Abrir o curso ENCOR da Networking Academy', 'https://www.netacad.com/courses/networking/ccnp-enterprise-core-networking'],
      foot: 'Sem rodeios: cada fonte tem um limite. O curso do Jeremy ainda está em andamento, o do David Bombal segue o blueprint anterior e o da Networking Academy pode depender de matrícula por uma Academia. Por isso cada estação diz qual aula ou módulo usar e o blueprint é a referência final. A versão 1.2 está em vigor desde 19/03/2026 e não cobre mais wireless, que migrou para a certificação CCNP Wireless. O estudo é gratuito; só a prova de certificação é paga, e as condições dela ficam na página oficial da Cisco.',
      link2: ['Tópicos oficiais do ENCOR', 'https://learningnetwork.cisco.com/s/encor-exam-topics'] },
    L4: { title: 'Seu caminho principal: documentos e laboratórios oficiais do CCIE Enterprise Infrastructure', by: 'Cisco · Cisco Press · Cisco Live',
      text: 'Para ser CCIE Enterprise Infrastructure, a Cisco exige a prova escrita ENCOR 350-401 e o laboratório prático v1.1, de 8 horas. Estude pelos tópicos oficiais, treine em ambiente que reproduza as versões da prova e meça-se com os laboratórios da própria Cisco.',
      steps: [['Tópicos oficiais do lab v1.1', 'A lista de tudo que pode ser cobrado.'],
        ['Lista de equipamentos e software', 'Plataformas e versões nas quais você será avaliado.'],
        ['Practice Labs e Graded Labs (Cisco U.)', 'Ambiente hospedado pela Cisco, com simulado em dois módulos: Design e Deploy, Operate, Optimize.']],
      link: ['Abrir os tópicos oficiais do lab', 'https://learningnetwork.cisco.com/s/ccie-enterpr-infrastructure-exam-topics'],
      foot: 'Os laboratórios e os tópicos mudam. A página oficial da Cisco é sempre a fonte de verdade.',
      link2: ['Página oficial do CCIE Enterprise Infrastructure', 'https://www.cisco.com/site/us/en/learn/training-certifications/certifications/enterprise/ccie-enterprise-infrastructure/index.html'],
      group: true }
  };

  /* aplica o plano às estações */
  (window.LINES || []).forEach(function (l) { l.stations.forEach(function (s) {
    var p = window.PLANO[s.id]; if (!p) return;
    s.exam = p.exam || ''; s.study = p.study; s.res = p.deep; s.skills = p.skills;
  }); });
})();
