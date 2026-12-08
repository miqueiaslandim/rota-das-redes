# Reconhecimentos RDR — catálogo e critérios (versão 1.0, vigentes desde 02/12/2026)

Fonte única: `js/rdr.js`. Páginas públicas de critérios: `#conquistas/rdr-nf`, `#conquistas/rdr-np`,
`#conquistas/rdr-an`, `#conquistas/rdr-nt`.

> Reconhecimento educacional local da Rota das Redes. Não é certificação, não tem verificação independente e não
> equivale a nenhuma certificação da Cisco ou de outro fabricante. O progresso fica só no navegador.

Regras gerais:
- A elegibilidade é **recalculada** a partir das atividades toda vez; nada é guardado como "conquistado".
- XP e medalhas **nunca** bastam. Laboratórios contam como participação (são concluídos por pergunta de
  verificação); só a Central de Operações conta como resolução prática (estado real do simulador).
- A palavra "Certified" não é usada. Os nomes em inglês descrevem o tema, não um título.
- Mudança de critério = nova versão (1.1, 2.0...), registrada aqui e na página do reconhecimento.

| Sigla | Nome | Cor | Critérios (todos obrigatórios) |
|---|---|---|---|
| RDR-NF | Network Foundations | verde `#12875A` | Quiz de Fundamentos ≥ 80% · 6 de 8 estações da trilha Fundamentos dominadas · 25 acertos no treino de subnetting · 1 laboratório da trilha Fundamentos |
| RDR-NP | Network Practitioner | azul `#1F63D6` | Quiz de nível CCNA ≥ 75% · 8 de 10 estações da trilha CCNA · 3 laboratórios da trilha CCNA · 2 tickets de nível CCNA · 1 incidente da Central resolvido e com a causa demonstrada |
| RDR-AN | Advanced Networking | âmbar `#B45309` | Quiz de nível CCNP ≥ 70% · 7 de 10 estações da trilha CCNP Enterprise · incidentes de OSPF e BGP da Central resolvidos e com a causa demonstrada. *Cobertura parcial: não inclui exames de concentração nem o nível especialista.* |
| RDR-NT | Network Troubleshooting | roxo `#6D3FC0` | Todos os incidentes da Central resolvidos e com a causa demonstrada · 1 avaliação às cegas com nota ≥ 70 · 8 tickets (qualquer nível) · 1 captura analisada no PCAP |

"Quiz ≥ X%": perguntas do nível cuja última resposta registrada está certa, sobre o total do nível.
"Estação dominada": progresso da estação ≥ 80% no cálculo da trilha (quiz, treino, labs, tickets, PCAP conforme a estação).

## O que a pessoa pode gerar (só quando todos os critérios estão cumpridos)

- **Selo PNG** 1080 × 1080, desenhado no navegador: sigla, nome, "Reconhecimento educacional local", data de
  geração, versão dos critérios e a frase "Sem verificação independente. Não é certificação...". Nome opcional.
- **Texto para compartilhar**, sem nome e sem dados pessoais, com o mesmo aviso e (se configurado) o endereço da
  página pública de critérios.
- **PDF**: implementado, **desligado** (`pdf: false` em todos os ambientes). Recomendação registrada na revisão
  crítica: não emitir documento PDF enquanto não houver verificação independente.

## Privacidade do nome

Campo opcional, sem `name`, `autocomplete="off"`. O valor é lido só no clique e desenhado na imagem. Não vai para
`localStorage`, `sessionStorage`, IndexedDB, backup, URL, console, rede, nome do arquivo nem texto de
compartilhamento. Some ao sair da página ou recarregar. Testado em `tests/ui/conquistas_test.py` com nome fictício.
