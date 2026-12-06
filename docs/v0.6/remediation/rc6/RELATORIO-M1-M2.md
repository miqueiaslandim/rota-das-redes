# RC.6 · Relatório de encerramento dos marcos M1 e M2

Branch local `claude/v0.6-rc6`, a partir de `4fd1ccd54429d8925214c7dbbf70646ce54d3840`. Commits só locais, sem push, merge, PR ou publicação. **Autorrevisão:** Claude implementou e verificou, o que não equivale a revisão independente. Os SHAs de cada checkpoint e os SHA-256 dos bundles estão nos arquivos de entrega (`CHECKPOINT-m1.txt`, `CHECKPOINT-m2.txt`), porque um commit não contém o próprio SHA.

## 1. Pareceres

| Marco | Quality Gate | Motivo (regra) | Avanço interno |
|---|---|---|---|
| Antes da migração (M1a) | PRONTO COM RESSALVAS | ressalvas: Firefox/WebKit indisponíveis; `desafio_test.py` preexistente | migração iniciada depois do checkpoint entregue e reconstruído |
| M1 | **INCONCLUSIVO** | regra 2: compatibilidade Firefox/WebKit bloqueada; intermitência preexistente de `progress_storage_test.py` | atendido no ambiente local aplicável (Node + Chromium) |
| M2 | **INCONCLUSIVO** | regra 2: Firefox/WebKit bloqueados; T-ALT-4/5 aguardam confirmação (D-17) | atendido no ambiente local aplicável |

Nenhum dos pareceres declara a RC.6 consolidada, homologada ou pronta para a segunda beta ou para o lançamento.

## 2. Classificação dos itens autorizados

**Corrigidos e validados no ambiente local (Node + Chromium):**
- AD-A: catálogo r1 e ordem histórica.
- Esquema 4 e migração com cópia bruta.
- Associação de revisão (6.2).
- AD-F: bytes UTF-8.
- INT-04: retenção da Central com orçamento.
- Recusa de combinação acima do contrato.
- INT-03: correção e retomada por revisão.
- INT-02: lacunas por revisão e Central.
- AD-E1: conflitos explícitos.
- CON-01: resíduos de backups datados e legados e importações repetidas.
- CON-02, CON-03, TEC-01 e D-02.
- M1-REG-1 e M2-REG-1: defeitos introduzidos e corrigidos.

**Corrigidos com validação externa pendente:**
- Todos os itens acima em Firefox, WebKit, Safari real, aparelhos e leitor de tela.
- AD-G: o caminho real sem Web Locks fora do Chromium.
- CI remoto (não executado; o CI da rc.5 não vale para a RC.6).

**Não reproduzidos:** nenhum item autorizado ficou sem reprodução. Os [R] falham na baseline: `m1-migracao-na-baseline-4fd1ccd.log`, `m2-versionamento-na-baseline-4fd1ccd.log` e `m2-ui-integridade-na-baseline-4fd1ccd.log`.

**Inconclusivos:**
- `progress_storage_test.py`: intermitência preexistente, baseline 3/6 falhas; passou na rodada final.
- Desempenho: sem meta definida; `save()` com estado de 571 KB passou de 4,3–6,1 ms para 8,7–9,3 ms.

**Persistentes (não são da RC.6 ou não podem ser corrigidos aqui):**
- `desafio_test.py`: falha local da técnica do teste no Chrome 158, idêntica na baseline. O caminho que ele pretendia cobrir agora tem cobertura própria.
- Exceção do reset forçado da beta 0.5 na mesma origem (limitação arquitetural; D-01 a reduz operacionalmente).
- Sem Web Locks, não há exclusão mútua.

**Dependentes de decisão do mantenedor:**
- D-16: poda de cópias sob quota × adendo F.
- D-17: confirmar T-ALT-4 e T-ALT-5.
- Conferir T-ALT-1 a T-ALT-3 (contratos autorizados).

## 3. Revisão crítica final (aprovação §14)

| Confirmação | Resultado | Evidência |
|---|---|---|
| Catálogo histórico preservado | sim | `data-desafios.js` byte a byte igual (`5f035b98…`); `catalogo-r1.test.js` 8/8 |
| Ausência de modificações educacionais indevidas | sim | banco, gabaritos, critérios, XP, incidentes e `sim-session.js` sem diff desde `4fd1ccd` |
| Notas e aprovações legítimas preservadas; nenhuma fabricada | sim | `caracterizacao-rc6` 15/15; `versionamento-rc6` (sem recorreção; conflito exige todas as cópias) |
| Integridade da migração | sim, no Chromium | `migracao-rc6` 25/25; `migracao_rc6.py` 16/16 |
| Reset e Replace preservados | sim | caracterização; `versionamento-rc6` (Replace legítimo) |
| Limites de armazenamento respeitados | sim | maior estado orgânico 837.722 bytes de 1.048.576 |
| Tratamento de conflitos | sim | AD-E1 [R] ×4 + [N] |
| Confirmação de persistência | sim | TEC-01 [R]; `persist_test.py` com asserções mais estritas |
| Compatibilidade demonstrada | **parcial** | Chromium sim (62/62); Firefox e WebKit não executados; exceção b05 declarada |
| Sem dependências novas | sim | `package.json` e `package-lock.json` sem diff |
| Checkpoints recuperáveis | sim | 3 bundles cumulativos, verificados e reconstruídos em diretório isolado |
| Referências remotas preservadas; sem publicação | sim | `git ls-remote` igual ao registrado pela auditoria; nada publicado |

Contestações feitas a mim mesmo durante a execução:
- Uma verificação de cópia passava sem testar nada (seletor do título em vez da seção). Foi corrigida, com controle positivo.
- Uma verificação foi rotulada [R] por engano, porque já valia na baseline. O rótulo foi corrigido e os logs regenerados.
- Duas falhas de interface pareciam regressões. Uma (`progress_storage_test.py`) é intermitência preexistente, medida dos dois lados. A outra (`persist_test.py` e `ui2_test.py`) é consequência direta do TEC-01 e virou T-ALT-4/5.

## 4. Validações externas pendentes

Firefox e WebKit (Playwright 1.65.3 do CI); CI remoto; Safari real; aparelhos físicos; leitor de tela; revisão independente (Codex) a partir dos bundles; homologação humana.

## 5. Próximo passo recomendado

1. Decidir D-16 e D-17.
2. Mandar o bundle M2 para revisão independente (o Codex reconstrói com a baseline `4fd1ccd`).
3. Se autorizado, iniciar o M3: NT-01 com AD-C (rascunhos pelo mecanismo de exportação, D-04), NT-02 (nenhum XP no final), NT-03 e a matriz completa da errata (D-03).
