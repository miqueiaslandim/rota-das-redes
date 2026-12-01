# Central de Operações — avaliação de uso por perfil

**Como esta avaliação foi feita.** Percurso heurístico (eu, no papel de cada perfil), com tarefas definidas, roteiros automatizados no navegador (Playwright, Chromium, 1366×900 e celular 390×844 claro/escuro) e capturas de tela em `docs/evidencias/central/consolidacao/`. **Não houve teste com pessoas reais.** As dificuldades abaixo são hipóteses fundamentadas, não medições; o primeiro item do checklist beta é justamente um teste curto com usuários de cada perfil.

Tarefas usadas nos três perfis:

1. Atender o INC-4821 (OSPF) no modo treino até encerrar.
2. No meio do atendimento, recarregar a página e continuar.
3. Atender o INC-6114 (BGP) no modo avaliação às cegas.
4. Encontrar uma saída que pareça diferente do IOS e relatar.

## 1. Estudante sem experiência profissional

Sabe a teoria do CCNA, usou pouco a linha de comando, não tem rotina de atendimento.

| Dificuldade | Evidência | O que foi feito |
|---|---|---|
| Não sabe por onde começar um chamado. | O caderno tem cinco abas e o terminal abre vazio. | Guia "Como trabalhar neste atendimento" aberto no primeiro atendimento (depois lembra a escolha); o terminal já abre no equipamento de quem reclama. |
| Digita `show running-config` (ou outro comando privilegiado) sem `enable` e recebe "% Invalid input", sem entender por quê. | Captura 02. | No treino, aviso abaixo da saída: "este comando exige o modo privilegiado. Digite enable e tente de novo." |
| Digita comando de roteador (`show`, `enable`, `configure`) no host Linux. | Tropeço frequente em laboratórios. | No treino: "este é um terminal Linux. Para comandos de rede, escolha um roteador ou switch na barra acima ou na topologia." |
| Perde tudo ao recarregar ou fechar a aba sem querer. | Antes da consolidação o atendimento ficava só na memória. | Retomada: o atendimento volta com terminal, evidências, hipóteses e anotações (captura 03). A página agora começa do topo ao recarregar, onde está o "Continuar". |
| Medo de quebrar a rede e ser punido. | — | Desfazer/reverter continuam; no treino, tentativa e erro não tira pontos (o relatório só avisa). |
| Saídas longas num terminal pequeno, principalmente em notebook. | — | Expandir (tela cheia, Esc para sair), alça de altura, letra A−/A+ (captura 04). |
| Encerra sem querer e perde o atendimento. | — | Encerrar pede confirmação. |
| Abre "Evidências associadas" numa hipótese e o quadro fecha sozinho. | Falha intermitente do teste de interface: o relógio de 1 s refazia o caderno logo depois de trocar de aba. | Corrigido: o caderno só é refeito quando algo que ele mostra muda, e lembra os detalhes abertos (teste de regressão no `noc2_test.py`). |
| Vocabulário do caderno (evidência, hipótese, contorno) pouco familiar. | — | Textos de estado vazio explicam o que fazer em cada aba. **Proposta:** glossário curto no caderno (ver seção 4). |

## 2. Analista de redes júnior

Usa IOS no dia a dia, conhece os `show` principais, tende a corrigir rápido e documentar pouco.

| Dificuldade | Evidência | O que foi feito |
|---|---|---|
| Comandos que funcionam no IOS e falhavam aqui quebram a confiança: `no ip mtu 1400`, `no switchport trunk allowed vlan 10,30`, `no router ospf 1`. | Teste no terminal. | A forma `no` aceita os argumentos como no IOS; `no router ospf/bgp` e `no hostname` implementados. |
| A idade das rotas enganava: uma rota que acabou de entrar aparecia com 7 a 12 minutos. | Saída de `show ip route` depois da correção. | Idade real (segundos após a correção; dias para rotas antigas, no formato do IOS). |
| `copy running-config startup-config` sem a pergunta do destino parecia "outro equipamento". | — | Mostra "Destination filename [startup-config]?" e assume o padrão. |
| `show ip route summary` e `show cdp neighbors detail` davam "% Invalid input", como se não existissem. | Teste no terminal. | Respondem que existem no IOS mas não são simulados. |
| `ping ... df-bit` / `source` sem as linhas que o IOS imprime. | — | "Packet sent with the DF bit set" e "Packet sent with a source address of ..." aparecem. O teste de MTU com DF (M.M.M.) já funcionava. |
| Corrige no chute e acha que acertou. | — | O relatório separa "resolveu" de "compreendeu"; XP de resolução exige causa raiz corrigida (contorno não ganha). |
| Documentação mínima ("ok", "resolvido"). | Testes adversariais. | Campos com menos de 20 caracteres ou 4 palavras, ou repetidos, não contam; o relatório diz por quê. |
| Comparar as duas pontas de um enlace exige trocar de equipamento várias vezes. | — | Clique na topologia ou nas abas de equipamento; histórico (↑) por equipamento. **Proposta:** terminal dividido em dois equipamentos (seção 4, prioridade baixa). |

## 3. Analista de redes experiente

Faz troubleshooting com método, desconfia de simuladores, quer ser avaliado sem pistas.

| Dificuldade | Evidência | O que foi feito |
|---|---|---|
| O treino entrega a tecnologia antes da investigação (área "OSPF" no título, hipóteses do incidente, dicas). | Fila e cabeçalho do treino. | Modo avaliação às cegas: textos neutros, catálogo geral de 18 hipóteses, diagnóstico estruturado, sem dicas, sem validação assistida, sem camada de vizinhanças (capturas 07 a 11). Teste automático procura palavras proibidas. |
| Desconfiança na fidelidade das saídas. | — | Revisão técnica com fontes e nível de confiança (`docs/central-validacao-tecnica.md`); 10 correções de fidelidade nesta etapa; roteiros para reproduzir em CML/EVE-NG/GNS3 (`docs/roteiros/`). |
| Encontra uma divergência e não tem como avisar. | — | "Reportar problema": texto revisável com o contexto do chamado e os últimos comandos, aberto como issue no GitHub ou copiado; nada sai do site sem ação da pessoa (captura 06). |
| Quer velocidade. | — | Abreviações, Tab, `?`, ↑, `do` no modo de configuração, filtros `| include/section`, terminal expandido e atalhos (Esc). |
| Comandos avançados ausentes (`show ip ospf database`, `show ip arp`, `show ip cef`). | Teste no terminal. | Respondem que não são simulados (não fingem). **Proposta:** listar os comandos simulados em "Limites da simulação". |
| Avaliação que premia quantidade de cliques. | Testes adversariais. | Brechas fechadas (fixar tudo, associar tudo, descartar tudo, documentação de enchimento). |

## 4. Propostas não implementadas nesta etapa

Fora do escopo combinado (sem reformulação visual nem módulos grandes), ordenadas por impacto esperado:

| Prioridade | Proposta | Para quem | Por quê |
|---|---|---|---|
| Alta | Teste com 3 a 5 pessoas de cada perfil (tarefas acima, pensando em voz alta), medindo: tempo até a primeira evidência, taxa de "resolveu sem compreender", desistências e uma escala SUS. | Todos | Esta avaliação é heurística; números reais orientam o que mudar. |
| Alta | Rodada dos roteiros em IOS real e correção do que divergir. | Experiente, júnior | Transforma "fundamentado em documentação" em "confirmado em laboratório". |
| Média | Glossário de 6 a 8 termos no caderno (evidência, hipótese, contorno, causa raiz, validação, proteção). | Estudante | Reduz a barreira do vocabulário de atendimento. |
| Média | Lista dos comandos simulados em "Limites da simulação" (gerada da gramática do terminal, para não desatualizar). | Experiente | Evita tentativa e erro com comandos não simulados. |
| Média | Versão para impressão do relatório (CSS de impressão). | Professores | Permite usar a avaliação em aula sem conta nem servidor. |
| Baixa | Botões com comandos frequentes no celular. | Estudante no celular | Digitar comandos longos no celular é lento. |
| Baixa | Terminal dividido (duas pontas lado a lado). | Júnior, experiente | Comparação das pontas sem trocar de aba; exige trabalho de layout. |

## 5. Acessibilidade e dispositivos

- axe-core sem violações nos novos estados: fila com atendimento em andamento, terminal e topologia expandidos, diálogo de relato, atendimento e relatório no modo avaliação, celular claro e escuro (`tests/ui/noc2_test.py`).
- Teclado: Esc sai do modo expandido (sem fechar diálogos abertos), foco vai para a linha de comando ao expandir o terminal, foco volta para a página ao fechar o diálogo.
- Celular (390 px): sem rolagem horizontal; terminal expandido ocupa a tela e continua aceitando comandos.
- Não verificado: leitor de tela real (NVDA, VoiceOver) e navegadores Firefox/Safari fora do CI. Estão no checklist beta.
