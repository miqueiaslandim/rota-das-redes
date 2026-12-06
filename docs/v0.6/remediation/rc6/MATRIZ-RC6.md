# RC.6 · Matriz única de rastreabilidade

Fonte principal de acompanhamento da RC.6 (adendo I). Baseline `4fd1ccd54429d8925214c7dbbf70646ce54d3840` (código testado da rc.5: `500d25098424248f32d874876d1139c7376bfbc4`). Autorização vigente: **M1 e M2** (aprovação de 06/12/2026). Autorrevisão: Claude implementa e verifica; não equivale a revisão independente.

**Tipos de teste:** C = caracterização (passa na baseline) · R = regressão de defeito (falha na baseline, passa depois) · N = nova capacidade · K = compatibilidade.

**Situação:** a fazer · em andamento · implementado (aguarda verificação) · validado local · validado local com pendência externa · persistente · dependente de decisão.

| ID | Requisito (origem) | Marco | Implementação | Testes (tipo) | Evidência | Situação |
|---|---|---|---|---|---|---|
| AD-A.1 | Catálogo histórico r1 preservado: 75 itens, enunciados, alternativas, gabaritos, explicações, IDs, cortes (adendo A; aprovação 6.1) | M1 | `tests/fixtures/catalogo-r1/` (gerado por `tools/congelar-catalogo-r1.js` sobre a baseline) | `catalogo-r1.test.js` (C) | 6/6 na baseline | validado local |
| AD-A.2 | Ordem histórica das alternativas reconstruível (adendo B; aprovação 6.1) | M1 | vetores congelados de `ordemOpcoes` (375) | `catalogo-r1.test.js` (C) | 6/6 na baseline | validado local |
| AD-A.3 | Interpretação das tentativas existentes preservada em carga, recarga, Merge, Replace, Reset e recuperação (aprovação 6.1, 6.5) | M1 | fixtures sintéticas gravadas pelo código real de b05, rc4 e rc5 (`tests/fixtures/rc6/`) | `caracterizacao-rc6.test.js` (C) | 15/15 na baseline | validado local na baseline; reexecutar a cada marco |
