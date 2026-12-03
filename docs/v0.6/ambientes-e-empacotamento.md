# Ambientes, empacotamento, SEO, migração e volta atrás (0.6)

## Configuração por ambiente

`js/config.js` é a única fonte de: versão, ambiente, selo beta, indexação, endereço público, formulário da beta,
repositório e a chave `pdf` (documento PDF dos reconhecimentos, desligado). O código **não** decide nada pelo
endereço da página. A cópia do repositório é a de desenvolvimento; o empacotamento gera uma por ambiente.

## Gerar os pacotes

```
node tools/empacotar.js beta --url https://rota-das-redes-beta.pages.dev
node tools/empacotar.js producao                      # sem endereço: sem canonical, og:url e sitemap
node tools/empacotar.js producao --url https://<domínio-validado>
```

Saída em `dist/`: pasta, `.zip` reprodutível (mesmo código e mesma configuração geram os mesmos bytes) e manifesto
`.sha256` por arquivo. `tools/empacotar-beta.sh` continua existindo e chama o novo empacotador.

| Item | Beta | Produção |
|---|---|---|
| `js/config.js` | `ambiente: 'beta'`, `beta: true`, `indexacao: false`, formulário da beta | `ambiente: 'producao'`, `beta: false`, `indexacao: true`, sem formulário |
| `index.html` | `<meta name="robots" content="noindex">` + Open Graph | `index, follow` + Open Graph; canonical e `og:url` só com `--url` |
| `_headers` | segurança + `X-Robots-Tag: noindex` | segurança |
| `robots.txt` | não gera (o `noindex` precisa ser lido pelos buscadores) | `Allow: /`; `Sitemap:` só com `--url` |
| `sitemap.xml` | não gera | só com `--url` |
| `.well-known/security.txt` | sim | sim (`Canonical:` só com `--url`) |

O resto (HTML, CSS, JS, fontes) é byte a byte igual nos dois (testado em `tests/node/empacotar.test.js`).

## Testar um pacote como ele seria servido

```
python3 tools/servir-pacote.py dist/rota-das-redes-beta-0.6.0-rc.1 8790 &
RR_URL=http://127.0.0.1:8790/ python3 tests/run-ui.py
```

`servir-pacote.py` aplica o `_headers` e redireciona `/index.html` para `/`, como o Cloudflare Pages. Os testes que
injetam o axe-core ignoram a CSP; o `csp_test.py` não ignora e é ele que verifica a CSP. No CI, a cada push, o pacote
beta é gerado e testado assim nos três navegadores.

## SEO (produção)

- Título e descrição; Open Graph (`og:title`, `og:description`, `og:type`, `og:locale`, `og:site_name`) e `twitter:card`.
- Canonical, `og:url`, `robots.txt` com `Sitemap:` e `sitemap.xml` exigem o endereço oficial validado (`--url`).
- As rotas internas usam `#` e não viram páginas separadas para buscadores; o sitemap lista só a raiz.
- `noindex` na beta **não é controle de acesso**: a beta continua pública para quem tem o link.

## Fontes locais

Archivo (variável) e IBM Plex Mono em `fonts/`, licença SIL OFL 1.1 (arquivos de licença junto). A página não faz
pedidos a terceiros para carregar. `css/fonts.css` traz as regras `@font-face`.

## Migração de dados (0.5 → 0.6)

- O formato do progresso **não mudou** (`rota-das-redes:v2`, esquema 2). Nada é migrado.
- Chaves novas, só neste navegador: `rota-das-redes:ultima` (rota e hora da última atividade, para "Continue de onde
  parou"), `rota-das-redes:tema` e `rota-das-redes:movimento` (aparência). "Apagar meu progresso" não apaga a aparência.
- Atendimentos da Central em andamento salvos na 0.5 continuam: os quatro campos antigos de documentação viram um
  comentário com os rótulos novos; a nota passa a seguir a rubrica 2. Resultados já registrados ficam como estão e
  são marcados como "rubrica anterior" em Meu progresso.
- XP: nada é tirado. Na Central, a 0.6 concede só a diferença entre a meta nova (5 ou 55 por chamado) e o que a
  pessoa já ganhou com as chaves antigas.
- Beta e produção têm endereços diferentes, portanto armazenamentos diferentes: para levar o progresso, Baixar e
  Restaurar em Meu progresso.

## Volta atrás (rollback)

1. O pacote anterior continua em `dist/` e é reprodutível: `rota-das-redes-beta-0.5.0-rc.2.zip`
   (SHA-256 `7ec86438fcec2eea396900d479b91c06e19ba38e545739527fbeb5ee559d0f07`), gerado a partir de `aaac2e0`.
2. No Cloudflare Pages, reenviar esse `.zip` (ou usar "Rollback" para a implantação anterior no histórico do projeto).
3. Conferir com `curl -sSI` e com o manifesto `.sha256`.
4. O progresso das pessoas não é afetado: o formato é o mesmo nas duas versões. As chaves novas da 0.6 são ignoradas
   pela 0.5.
5. A branch `claude/evolution` (rc.2) e o GitHub Pages original (`main`, `d26cf7a`) continuam intactos.
