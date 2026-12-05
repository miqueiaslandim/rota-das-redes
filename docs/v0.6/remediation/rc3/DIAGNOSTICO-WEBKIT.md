# Diagnóstico QG-01/QG-02 — análise PCAP offline no WebKit

**Situação: causa demonstrada.** A falha vem do ambiente de teste: a emulação offline do WebKit empacotado no Playwright 1.62.0 impede a leitura de Blobs. A aplicação não é a causa, e não houve vazamento.

## Histórico confirmado nos logs do CI

| Run | Commit | Playwright / WebKit | `privacy_test.py` no WebKit |
|---|---|---|---|
| 47006094576 | `ad99981809a51fb9e127e92b5c5acd5b84ce1d4c` | 1.65.3 (sem fixação) / WebKit 27.2, revisão 2388 | PASS |
| 47029726945 | `a1370d17f0771e5f1fc7f457979a81f4371de4ba` (**último verde**) | 1.65.3 / 2388 | PASS |
| 47178823858 | `ae8c784` (fixa `playwright==1.62.0` e `scapy==2.6.1`) | 1.62.0 / 2336 | cancelada (concorrência) |
| 47179142318 | `8f36072` (**primeira rodada concluída com falha**) | 1.62.0 / WebKit 26.5, revisão 2336 | FAIL (timeout na linha 59) |
| 47187257018 | `b131bb4` (código de `ae05359`) | 1.62.0 / 2336 | FAIL ("Não consegui ler ou processar o arquivo.") |

A fixação da dependência (`ae8c784`) e as mudanças da remediação no caminho PCAP (`7a3f5db`, `dc5c743`) entraram na mesma janela. Só o histórico não separava as duas causas possíveis.

## Experimento controlado

Run [47530716891](https://github.com/miqueiaslandim/rota-das-redes/actions/runs/47530716891), workflow temporário `diag-webkit.yml`, commit `8b72f61`. Condições comuns a todas as combinações:

- `ubuntu-latest`, Python 3.12, Node 22;
- fixtures sintéticas geradas pelo próprio commit avaliado;
- site servido por `http.server`;
- `privacy_test.py` original do commit, sem alteração;
- script de diagnóstico instrumentado só do lado do teste.

O script cobre:

- online e offline;
- seleção por `set_input_files` e por seletor de arquivos real (`filechooser`);
- `File.arrayBuffer`, `slice`, `FileReader`, `Response(blob)` e `File` sintético;
- parser (`open`/`next`/`finish`), analisador e renderização das views;
- erros não tratados.

| Commit | Playwright | Navegador | scapy | Teste original | Online | Offline (input e seletor) |
|---|---|---|---|---|---|---|
| `ae05359` | 1.62.0 | WebKit 26.5 | 2.6.1 | **FAIL** | analisado | **erro** |
| `ae05359` | 1.65.3 | WebKit 27.2 | 2.6.1 | PASS | analisado | analisado |
| `a1370d1` | 1.62.0 | WebKit 26.5 | 2.6.1 | **FAIL** | analisado | **erro** ("Não consegui ler o arquivo.") |
| `a1370d1` | 1.65.3 | WebKit 27.2 | 2.6.1 | PASS | analisado | analisado |
| `ae05359` | 1.62.0 | WebKit 26.5 | 2.8.0 | **FAIL** | analisado | **erro** |
| `ae05359` | 1.62.0 | Chromium (controle) | 2.6.1 | PASS | analisado | analisado |

## Etapa exata da falha (WebKit 26.5, offline)

- `change` dispara com o arquivo correto (`tudo-junto.pcap`, 33.082 bytes).
- `File.arrayBuffer()` é **rejeitado** com `NotReadableError: The I/O read operation failed.` cerca de 5 ms depois. O parser nunca é chamado (`open` ausente do traço), e não há exceção na renderização.
- Sondas no mesmo estado:
  - `slice().arrayBuffer`, `FileReader` e um `new File([1,2,3,4])` **sintético** falham com `NotReadableError`;
  - `Response(blob)` falha com `TypeError: Blob loading failed`;
  - o console registra "Failed to load resource: WebKit encountered an internal error";
  - o Playwright registra um pedido interno `GET blob:http://127.0.0.1:8000/…`. É leitura de Blob pela camada de rede do WebKit, não tráfego para fora do navegador.
- Com 1.65.3, as mesmas sondas leem tudo, a análise termina (171 e 117 pacotes) e o teste original passa com "zero requisições".

## Conclusão

1. **Causa:** limitação do WebKit 26.5 do Playwright 1.62.0 sob `set_offline(True)`. Toda leitura de Blob falha, inclusive de dados criados na própria página.
2. **Não é regressão:** o código anterior à remediação (`a1370d1`) falha da mesma forma nessa versão e passa na 1.65.3. A versão do scapy não influencia.
3. **Não é vazamento:** nas combinações bem-sucedidas, a análise terminou offline sem requisições, chamadas de rede nem Service Worker.
4. **Limite:** o WebKit do Playwright não é o Safari. A validação em Safari real (macOS ou iOS) continua pendente.

## Correção aplicada

- `.github/workflows/test.yml` e `links.yml`: `playwright==1.65.3`, a versão das últimas rodadas verdes, com o motivo registrado no workflow. `scapy==2.6.1` continua como está, porque não influencia.
- `TESTING.md`: a mesma versão na instrução local.
- `tests/ui/privacy_test.py`: nova verificação "ambiente: o navegador lê um Blob local com a página offline". Ela distingue limitação do ambiente de defeito do site, e continua sendo **falha**, nunca salto. A medição de rede começa logo depois dela e cobre toda a análise. Nenhuma asserção foi removida e nenhum timeout foi alterado.
- O workflow e o script temporários foram removidos depois do uso. Os trechos dos logs estão em `evidencias/diag-webkit-run-47530716891.txt`. Os artefatos JSON do run expiram em 7 dias e não puderam ser baixados deste ambiente (o host de armazenamento estava bloqueado no proxy).
