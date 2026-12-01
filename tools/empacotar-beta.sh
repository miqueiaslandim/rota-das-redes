#!/usr/bin/env bash
# Monta o pacote da versão beta para envio manual a um host estático (Cloudflare Pages, Netlify...).
# NÃO publica nada: só gera a pasta e o .zip em dist/.
#
# Uso:   tools/empacotar-beta.sh [ENDERECO_DO_FORMULARIO]
# Ex.:   tools/empacotar-beta.sh https://forms.gle/AbCdEf123
#
# O pacote leva somente o site (index.html, css/, js/) e acrescenta, só na beta:
#   - <meta name="robots" content="noindex"> no index.html (a beta não compete com o site oficial nas buscas);
#   - _headers (Cloudflare Pages/Netlify): X-Robots-Tag: noindex e X-Content-Type-Options: nosniff;
#   - o endereço do formulário, se informado (sem ele, o botão "Dar minha opinião" não aparece).
# O .zip é reprodutível: mesmo commit + mesmo formulário = mesmos bytes (datas fixadas na data do commit).
set -euo pipefail
cd "$(dirname "$0")/.."

FORM="${1:-}"
VER=$(node -p "require('./package.json').version")
NOME="rota-das-redes-beta-$VER"
OUT="dist/$NOME"

grep -q "var VERSAO = '$VER';" js/app.js || { echo "ERRO: a versão em js/app.js difere de package.json ($VER)"; exit 1; }
case "$VER" in *-rc*|*-beta*) ;; *) echo "ERRO: $VER não é versão de teste (-rc/-beta); o selo beta não apareceria"; exit 1;; esac
if [ -n "$(git status --porcelain -- index.html css js)" ]; then
  echo "AVISO: há mudanças não commitadas em index.html, css/ ou js/; o pacote não corresponderá a um commit."
fi

rm -rf "$OUT" "dist/$NOME.zip"
mkdir -p "$OUT"
cp index.html "$OUT/"
cp -r css js "$OUT/"

python3 - "$OUT" "$FORM" <<'PY'
import sys, re, pathlib
out, form = pathlib.Path(sys.argv[1]), sys.argv[2]
idx = out / "index.html"
s = idx.read_text(encoding="utf-8")
assert s.count('<meta charset="utf-8">') == 1, "index.html: não achei <meta charset>"
s = s.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n  <meta name="robots" content="noindex">', 1)
idx.write_text(s, encoding="utf-8")
if form:
    if not re.fullmatch(r"https://[A-Za-z0-9.\-]+(/[A-Za-z0-9._~:/?#\[\]@!$&()*+,;=%\-]*)?", form) or "'" in form:
        sys.exit("ERRO: endereço do formulário inválido (use https://... sem aspas nem espaços)")
    app = out / "js" / "app.js"
    a = app.read_text(encoding="utf-8")
    assert a.count("var FORMULARIO_BETA = '';") == 1, "js/app.js: não achei FORMULARIO_BETA"
    app.write_text(a.replace("var FORMULARIO_BETA = '';", "var FORMULARIO_BETA = '%s';" % form), encoding="utf-8")
PY

printf '/*\n  X-Robots-Tag: noindex\n  X-Content-Type-Options: nosniff\n' > "$OUT/_headers"

# zip reprodutível: datas fixas (data do commit), ordem fixa, sem atributos extras
DATA=$(git log -1 --format=%cI)
find "$OUT" -exec touch -h -d "$DATA" {} +
# index.html fica na raiz do .zip (sem pasta intermediária), como os hosts esperam
( cd "$OUT" && find . -type f | sed 's|^\./||' | LC_ALL=C sort | TZ=UTC zip -X -D -q "../$NOME.zip" -@ )
( cd "$OUT" && find . -type f | LC_ALL=C sort | xargs sha256sum ) > "dist/$NOME.sha256"

echo "Pacote: dist/$NOME.zip ($(du -h "dist/$NOME.zip" | cut -f1), $(find "$OUT" -type f | wc -l) arquivos)"
echo "SHA-256: $(sha256sum "dist/$NOME.zip" | cut -d' ' -f1)"
echo "Commit:  $(git rev-parse --short HEAD)"
echo "Formulário: ${FORM:-(não configurado: o botão 'Dar minha opinião' fica oculto)}"
