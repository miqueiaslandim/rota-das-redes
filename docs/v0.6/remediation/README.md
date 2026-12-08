# Remediação da candidata 0.6

Esta etapa parte de `a1370d17f0771e5f1fc7f457979a81f4371de4ba` em `codex/v0.6-remediation`. O commit `a1370d1` adicionou quatro documentos ao código auditado em `ad99981809a51fb9e127e92b5c5acd5b84ce1d4c`. A baseline beta anterior é `aaac2e036cdc4aebbf05e6d050c9b4adacfa294a`. O SHA-256 de [MASTER_PLAN.md](../MASTER_PLAN.md) é `f4fcf44034efd1cb597dab444c65d0889e0eed77f5181352f3bfaffbd65210c2`.

O [checkpoint do Claude](../PROGRESS.md) e sua [matriz](../MATRIZ_REQUISITOS.md) registram o estado anterior. O CI verde do commit de código e os testes independentes que revelaram regressões são compatíveis. A remediação tem seus próprios testes de aceitação. Os relatórios da entrega são revisão e autoteste das correções.

| Documento | Uso |
| --- | --- |
| [Matriz independente atualizada](MATRIZ.md) | Estado anterior dos 64 tópicos e impacto da remediação |
| [Backlog](BACKLOG.md) | Bloqueadores, verificação e decisões pendentes |
| [Migração e rollback](MIGRACAO-ROLLBACK.md) | Proteção do progresso e procedimento em homologação |
| [Validação e reprodução](VALIDACAO.md) | Evidências, commits e hashes da candidata |
| [Checklist](HOMOLOGACAO.md) | Testes e decisão sobre o pacote |
| [Resposta a incidentes](INCIDENTES.md) | Triagem, mitigação e divulgação responsável |
| [Proposta visual](PROPOSTA-ICONES.md) | Comparação para aprovação futura dos ícones |
| [Prompt de revisão](REVISAO-INDEPENDENTE.md) | Segunda revisão, sem alterações de produção |

O relatório de entrega acompanha os registros de teste, o histórico da branch, o parecer e, se gerados e verificados, os ZIPs e respectivos hashes. Relações de confiança, campos do progresso e política de hospedagem permanecem condicionados ao comportamento observado em cada ambiente.
