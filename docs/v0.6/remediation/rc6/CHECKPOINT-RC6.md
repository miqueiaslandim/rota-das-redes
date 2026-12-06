# RC.6 · Registro de checkpoints (M1 e M2)

Branch local `claude/v0.6-rc6`. Baseline `4fd1ccd54429d8925214c7dbbf70646ce54d3840` (código da rc.5 `500d25098424248f32d874876d1139c7376bfbc4`). Nenhum push, merge ou publicação. O SHA de cada checkpoint e o SHA-256 do bundle ficam no arquivo de entrega que acompanha o bundle, porque um commit não pode conter o próprio SHA.

## Ambiente local (06/12/2026)

| Item | Versão | Observação |
|---|---|---|
| Node | v22.23.5 | |
| Python | 3.13 | |
| Playwright (Python) | 1.63.0 | o CI fixa 1.65.3; nada foi atualizado |
| Chromium | Chrome for Testing 158.0.8127.88 (`RR_CHROME_PATH=/usr/bin/google-chrome`) | |
| Firefox, WebKit | indisponíveis | binários não instalados; instalar não está autorizado → **pendência externa** |
| axe-core | 4.14.1 (`npm ci --ignore-scripts`, lockfile idêntico ao da baseline) | dependência de desenvolvimento já declarada |
| Scapy | 2.8.0 local (o CI fixa 2.6.1) | só gera `saudavel.pcap(ng)` ausentes; bytes podem diferir dos do CI |

## Baseline medida (antes de qualquer mudança de código)

| Suíte | Resultado | Log |
|---|---|---|
| Node (`tests/run-node.js`) | 30/30 (evidência anterior, 05/12) | `evidencias/baseline-4fd1ccd-node.log` |
| Interface Chromium (`tests/run-ui.py`) | **22/23**: `desafio_test.py` falha, preexistente | `evidencias/baseline-4fd1ccd-ui-chromium.log` |
| Versões reais na mesma origem (rc5 nova; rc4, rc3, rc2, b05 antigas) | 51/51 | `evidencias/baseline-4fd1ccd-versoes-reais.log` |

**`desafio_test.py` na baseline.** Falha de forma determinística (3 de 3 rodadas, 47 verificações antes do erro). A causa está demonstrada em `evidencias/baseline-desafio-test-diagnostico.txt`: no Chrome 158, o bloqueio do evento `storage` que o teste instala não impede o listener do app. A aba recebe o reset e retira a prova apagada, que é o comportamento seguro, e o clique seguinte do teste expira. É uma falha da técnica do teste neste ambiente, não da aplicação. O teste **não foi alterado**. O caminho que ele pretendia cobrir (ação numa aba desatualizada) recebe cobertura própria em M2.

## M1a · Preservação histórica (sem mudança de comportamento)

- `tests/fixtures/catalogo-r1/`: catálogo r1 congelado (75 itens), vetores da ordem histórica (375) e manifesto de hashes. Gerado por `tools/congelar-catalogo-r1.js` sobre a baseline. O hash do arquivo, `5f035b98…`, é o de `13436c4`.
- `tests/fixtures/stores-antigas/rc5/`: cópia literal do Store da rc.5 (`500d250`), agora versão anterior.
- `tests/fixtures/rc6/`: estados sintéticos gravados pelo código real de b05, rc4 e rc5, com o resultado esperado calculado pela baseline. Inclui três tentativas que **não** podem ser associadas com segurança à r1 (critérios v1.1, questão de outro banco, forma curta).
- Testes de caracterização: `catalogo-r1.test.js` (6/6) e `caracterizacao-rc6.test.js` (15/15), ambos **passando na baseline**.
- Suíte Node com os novos testes: 32/32.

### Retomada a partir do bundle M1a

```
git clone https://github.com/miqueiaslandim/rota-das-redes rdr && cd rdr
git checkout --detach 4fd1ccd54429d8925214c7dbbf70646ce54d3840     # a baseline precisa existir: o bundle NÃO é autocontido
git bundle verify ../rc6-m1a.bundle
git fetch ../rc6-m1a.bundle claude/v0.6-rc6:claude/v0.6-rc6 && git switch claude/v0.6-rc6
npm ci --ignore-scripts && node tests/ensure-fixtures.js && node tests/run-node.js
```
