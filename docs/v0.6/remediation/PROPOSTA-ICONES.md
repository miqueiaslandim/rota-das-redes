# Proposta de ícones da Central para aprovação futura

O catálogo atual de [ícones](../../icones.md) identifica equipamentos com pictogramas leves. A solicitação do mantenedor é aproximar a leitura visual de um laboratório profissional. A proposta usa silhuetas de equipamento e elementos reconhecíveis em escala compacta. Reservar a escolha final de estilo a uma comparação lado a lado com a topologia existente.

| Dispositivo | Proposta de desenho original | Característica em escala pequena |
| --- | --- | --- |
| Roteador | Chassi curto, duas setas de fluxo no tampo e frentes de interface | Setas e chassi |
| Switch | Chassi longo, matriz de portas e marca de uplink | Duas filas de portas |
| Workstation | Monitor com moldura e base curta | Contorno do monitor |
| Servidor | Torre com duas baias, grade e indicador de atividade | Fileiras de baias |
| Firewall | Chassi com padrão segmentado e escudo | Escudo e contorno do equipamento |
| WAN | Nuvem com dois pontos de interconexão | Silhueta de nuvem |
| Access Point, se usado no cenário | Base circular e antena com arcos | Base e arcos de rádio |

Usar SVG original com traço de espessura uniforme e até três áreas tonais. Reusar `js/icones.js` como ponto de integração eventual. Etiqueta, estado, padrão de enlace e foco devem continuar perceptíveis sem cor. Manter o espaço reservado ao nome, interface e status; o desenho interno não carrega indicação da causa raiz. O motivo visual pode dialogar com EVE-NG, GNS3 e CML por convenções de desenho de rede, com autoria própria e revisão de licença antes de redistribuir qualquer recurso externo.

[Abrir a proposta visual em SVG](proposta-visual.svg). O desenho faz parte da documentação deste checkpoint.

## Aceite do refinamento

Apresentar a mesma sessão OSPF em desktop e mobile, nos três temas, com zoom reduzido e maior. Comparar legibilidade da silhueta e dos rótulos com o catálogo atual. Conferir IDs, conectividade, estados, geometria dos enlaces, seleção por teclado/clique, terminal correspondente, zoom, pan e avisos sem depender exclusivamente de cor. Fazer a integração após a decisão do mantenedor e os retestes dos bloqueadores.
