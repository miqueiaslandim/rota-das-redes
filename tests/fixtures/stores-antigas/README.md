# Armazenamento das versões anteriores (cópias literais)

Arquivos copiados sem alteração (`git show <sha>:js/store.js` e `js/gamify.js`) para testar, em Node e no CI, como cada versão antiga trata os dados gravados pela versão atual na mesma origem (`tests/node/integridade-rc5.test.js`). Não são carregados pelo site.

| Pasta | Versão | Commit |
|---|---|---|
| `b05/` | 0.5.0-rc.2 (beta publicada) | `aaac2e036cdc4aebbf05e6d050c9b4adacfa294a` |
| `rc2/` | 0.6.0-rc.2 | `ae05359130467302d2ec1a4a29a35713f23a6936` |
| `rc3/` | 0.6.0-rc.3 | `62595e34919de7279ed715f7f768916b4b834b57` |
| `rc4/` | 0.6.0-rc.4 | `700dd2053f93146e7c72780ba83dda01bc284c8e` |
| `rc5/` | 0.6.0-rc.5 (incluída na RC.6, quando a rc.5 passou a ser versão anterior) | `500d25098424248f32d874876d1139c7376bfbc4` |

Conferência: `git show <commit>:js/store.js | cmp - <pasta>/store.js`.
