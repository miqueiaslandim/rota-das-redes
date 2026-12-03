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
- G · a candidata ainda é 0.6.0-rc.1 neste checkpoint. Próximo passo: preparar 0.6.0-rc.2 e exercitar os ZIPs extraídos, com o parecer condicionado ao resultado. O relatório vai distinguir os testes locais do CI.
