# Checkpoint da remediação

Base autorizada: `a1370d17f0771e5f1fc7f457979a81f4371de4ba`. As referências originais seguem no [registro](README.md).

| Etapa | Implementação preservada | Evidência |
|---|---|---|
| B · migração | `750dcef`, domínio registrado preservado sem alterar a meta atual | Antes: f4 a 61% sem indicar o domínio. Depois: 13 verificações Node e seis no Chromium, incluindo descrição da régua anterior e saldo após recarga. |
| D · acessibilidade | `595e161` e `a9f93b2`, foco, salto, teclado e contraste | 54 verificações de regressão e dez varreduras axe no Chromium. |
| E · embalagem | `c4968b3`, fontes, avisos e ZIP reproduzível | 11 verificações Node, comparação de duas umasks e seis fontes HTTP 200 em subdiretório. Os pacotes de etapa são 0.6.0-rc.1 locais. |
| F · PCAP | `7a3f5db`, validação de contêiner e limites | 11 verificações de formatos e 19 grupos funcionais de PCAP executados em recorte defensivo. |

A, B (XP e rubricas), C e F (workflows e runners) ainda requerem integração e validação. A cópia recuperada tem alterações de agente que serão incorporadas em commits depois dos retestes. O primeiro push preserva somente os commits acima e este checkpoint. A homologação permanece aberta.

## Integração de persistência, XP e avaliação

- Store e XP foram integrados com a Central porque o encerramento grava a tentativa e o prêmio sob o mesmo lock de progresso. Restauração e exclusão passam a confirmar a gravação antes de trocar a geração ativa.
- Reproduções de origem preservadas nos logs da auditoria e em `ab-antes-store.log`, `ab-antes-xp.log`, `noc-history-ui-red.log` e `pcap-merit-red.log`. Reteste local: 16 verificações Store/XP, quatro cenários no Chromium com abas da mesma origem, sete de rubrica/privacidade e quatro de mérito PCAP. Testes específicos da Central e de Conquistas também passaram.
- F · workflows: `ae8c784` preservado remotamente. O gate requer push de main no próprio repositório, SHA conferido e permissões separadas. Filtros vazios e falhas detectadas agora resultam em erro. Gate estático, actionlint e testes do runner passaram.
- G · a candidata ainda era 0.6.0-rc.1 nesse marco. Próximo passo: preparar 0.6.0-rc.2 e exercitar os ZIPs extraídos, com o parecer condicionado ao resultado. O relatório vai distinguir os testes locais do CI.

## Validação local da candidata

O commit `8f36072307e3adaca28a56a3c933543ebdb4d897` marcou a rc.2. Os dois ZIPs extraídos passaram no recorte local em Chromium. Veja [proveniência, comandos e hashes](VALIDACAO.md). O recorte local confirma 19 arquivos de teste da beta e oito da produção simulada, mais os testes de domínio e migração.

A primeira execução remota da interface falhou. A reprodução local em recorte de persistência isolou um aviso de dados ilegíveis encoberto pelo aviso do espelho v1. O commit `6ce0b34` corrige e testa a combinação, identifica os arquivos reprovados nas anotações do CI e é a base dos ZIPs finais.

A repetição no GitHub avançou com Node aprovado, mas a interface Chromium ainda falhou em `progress_storage_test.py` e `persist_test.py`. As anotações identificaram os arquivos, sem a exceção completa; o download dos logs completos foi recusado pelo proxy. `10d68ea` executa esses cenários antes da bateria longa e inclui a exceção nas anotações. Esse commit só altera CI e testes, sem mudar os arquivos embalados. Os dois perfis da rc.2 passaram localmente no Chromium após extração. Até fechar a regressão remota, o parecer permanece **Necessita de correções antes da homologação**. Próximo passo: consultar as anotações do gate, corrigir a causa observada e retestar.

O gate mostrou duas leituras prematuras. A prévia já continha “40 XP” antes da confirmação de Replace e o teste de rollback lia v2 antes da gravação assíncrona do quiz. `f913d65` passou a aguardar confirmação da restauração e o saldo persistido. Com atraso sintético de 800 ms no Web Lock, a asserção anterior falha e a nova passa no ZIP. O recorte de armazenamento no Chromium passou 70 de 70 verificações. O conteúdo dos ZIPs de `6ce0b34` é idêntico ao conteúdo versionado após as correções dos testes. O [CI do gate integral](https://github.com/miqueiaslandim/rota-das-redes/actions/runs/47182143344) continua pendente neste checkpoint.

O CI de `f913d65` aprovou Node e Chromium, e o Firefox passou na suíte de interface. No smoke do ZIP em Firefox, a emulação de tema do sistema resultou em fundo claro. `dc2b5bb` usa o seletor real de tema para o smoke e verifica preferência aplicada e fundo, mantendo os casos dedicados de tema do sistema em `tema_test.py`. O smoke revisado passou 53 de 53 verificações no Chromium local. Os ZIPs mantêm o mesmo SHA-256. A [nova rodada do CI](https://github.com/miqueiaslandim/rota-das-redes/actions/runs/47183463014) está em acompanhamento.

## Exibição do resultado PCAP durante gravação concorrente

O Firefox passou no ZIP em `dc2b5bb`. No WebKit, `privacy_test.py` expirou ao aguardar o resultado de uma captura offline. Em Chromium, a regressão controlada reproduziu um resultado invisível quando outra tarefa mantinha o Web Lock de progresso. `dc5c743` entrega o resultado de imediato e enfileira o registro no progresso da mesma geração. Duas análises concluídas enquanto o lock estava ocupado foram registradas após a liberação, com o bônus concedido uma única vez. Mérito PCAP (5/5), privacidade offline (7/7) e interface geral (98/98) passaram localmente. O teste offline agora identifica precisamente a captura renderizada e registra o estado da interface em caso de falha. O CI exercita ambos os testes também no ZIP. O reteste no WebKit é necessário para fechar a causa observada lá. [CI de `dc5c743`](https://github.com/miqueiaslandim/rota-das-redes/actions/runs/47185515607)

Os dois ZIPs foram reconstruídos com `dc5c743`, extraídos em diretórios limpos e verificados por manifesto. Seus novos hashes estão em [Validação](VALIDACAO.md). Próximo passo: concluir as baterias dos ZIPs e o CI nos três navegadores antes do parecer.

## Clique no quiz durante uma atualização de outra aba

O CI de `dc5c743` passou em Node e no Chromium, incluindo o ZIP. No Firefox, o teste de duas abas expirou aguardando o feedback do quiz. O cenário controlado reproduziu localmente a perda do clique. Ao gravar em outra aba entre pressionar e soltar o botão do quiz, a página substituía o botão. `b131bb4` atualiza o XP no quiz em curso sem desmontar a pergunta. No reteste, a mesma interação registrou a resposta e somou os 40 XP do laboratório aos 10 do quiz. As cinco verificações de integração de progresso passaram no Chromium. O WebKit da rodada anterior estava na instalação quando o novo push o substituiu. [CI de `b131bb4`](https://github.com/miqueiaslandim/rota-das-redes/actions/runs/47187257018)

Os ZIPs de `b131bb4` foram reconstruídos, extraídos e verificados pelos manifestos. Os hashes vigentes estão em [Validação](VALIDACAO.md). O ponto de retomada é o reteste do CI, com atenção ao PCAP offline no WebKit e ao quiz em duas abas no Firefox. O parecer depende dos resultados.

## 0.6.0-rc.3 (05/12/2026)

Remediação técnica pontual na branch `claude/v0.6-rc3`, a partir de `ae05359`. SHA testado `62595e3`, CI verde nos três motores. Ver [rc3/CHECKPOINT-RC3.md](rc3/CHECKPOINT-RC3.md).

## 0.6.0-rc.4 (05/12/2026)

Desafio final RDR v1.2 na mesma branch. SHA testado `51bfdba` (código = `700dd20`), CI verde nos três motores. Ver [rc4/CHECKPOINT-RC4.md](rc4/CHECKPOINT-RC4.md). Propostas visuais não integradas em [rc4/PROPOSTAS-VISUAIS.md](rc4/PROPOSTAS-VISUAIS.md).

Para retomar: `git switch claude/v0.6-rc3`. Próximas decisões do mantenedor:

- homologação humana (Safari real incluso);
- RDR-NT às cegas;
- revisão pedagógica independente do banco;
- aprovação das propostas UX-01 e de ícones;
- ativação do relato privado.

## 0.6.0-rc.5 (05/12/2026)

Remediação da integridade das avaliações na branch `claude/v0.6-rc5-integrity`, a partir de `81e8830`. A branch `claude/v0.6-rc3` ficou intacta.

- SHA testado: `500d250`, com CI verde nos três motores.
- Detalhes: [rc5/CHECKPOINT-RC5.md](rc5/CHECKPOINT-RC5.md).
