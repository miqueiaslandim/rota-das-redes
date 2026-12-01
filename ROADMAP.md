# Rota das Redes Next Generation

| Prioridade | Evolução | Critério de aceite |
| --- | --- | --- |
| P0 | Revisar a branch experimental e homologar a Central em Chromium, Firefox e WebKit | Fluxos originais, três incidentes e recuperação de progresso executados. Resultados do CI registrados na revisão. |
| P1 | Ampliar o corpus sintético de PCAP | Capturas com script de geração, gabarito e comparação versionada com TShark. Cobrir reordenação, perda, duplicação, captura assimétrica e limites de Window Scale. |
| P1 | Evoluir a avaliação da trilha | Cobertura mínima por objetivo antes da indicação de domínio, histórico de erros, critérios publicados e revisão espaçada determinística. Preservar o histórico anterior na migração. |
| P1 | Evoluir a Central de Operações | Acrescentar DHCP/DNS, MTU/MSS e falha de camada 2. Cada cenário tem referências oficiais, investigação, rollback, verificação e caso de teste. |
| P2 | Ensinar protocolos com visualizadores | Começar com ARP e seleção de caminho BGP. Expor estado e parâmetros, documentar as condições de comparação de MED e testar as transições com exemplos oficiais. |
| P2 | Planejar as especializações | Mapear CCNP ENARSI, Enterprise e Service Provider a pré-requisitos e objetivos verificáveis. Priorizar laboratórios que aproveitam a Central. |
| P3 | Avaliar ferramentas de operação | Medir o benefício de interpretar syslog, comparar configurações e visualizar rotas em exercícios reais. Planejar Data Center, Security e Automation a partir dessas evidências. |

Para cada entrega, registre as regras implementadas, os testes executados e o que exige homologação. O diretório `docs/` contém os registros da primeira versão experimental.
