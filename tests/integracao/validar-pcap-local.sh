#!/usr/bin/env bash
# Rota das Redes 0.6.0-rc.6 · analisador PCAP com o TShark real (PCAP-V6 CA-7) e linha do tshark em bash e zsh (D-06).
# Uso, na raiz do repositório (Node e tshark instalados; zsh opcional, obrigatório com RR_EXIGIR_ZSH=1):
#   bash tests/integracao/validar-pcap-local.sh
# Gera as 12 capturas sintéticas da investigação (endereços de documentação/privados), pede ao analisador os filtros
# de cada achado e executa, em cada shell, a MESMA linha de comando que o site exibe.
# Aprova só se: houver exatamente RR_CASOS_ESPERADOS casos (padrão 26), todos com linha do tshark; cada execução
# terminar sem erro e selecionar pelo menos 1 pacote; e, com zsh, a contagem for igual à do bash.
set -u
ESPERADOS=${RR_CASOS_ESPERADOS:-26}
command -v node >/dev/null || { echo "REPROVADO: node não encontrado"; exit 2; }
command -v tshark >/dev/null || { echo "REPROVADO: tshark não encontrado"; exit 2; }
[ -f js/pcap.js ] && [ -f tests/gen/pcap_ipv6.js ] || { echo "REPROVADO: rode na raiz do repositório"; exit 2; }
SHELLS="bash"
if command -v zsh >/dev/null; then SHELLS="bash zsh"; elif [ "${RR_EXIGIR_ZSH:-0}" = 1 ]; then echo "REPROVADO: zsh exigido e ausente"; exit 2; fi
D=$(mktemp -d); trap 'rm -rf "$D"' EXIT
node tests/gen/pcap_ipv6.js "$D/caps" || { echo "REPROVADO: capturas não geradas"; exit 2; }
node -e '
  const fs = require("fs"), P = require("./js/pcap.js"), dir = process.argv[1];
  for (const f of fs.readdirSync(dir).sort()) {
    const R = P.analyze(new Uint8Array(fs.readFileSync(dir + "/" + f)));
    for (const a of (R.findings || [])) if (a.filter) process.stdout.write(f + "\t" + a.id + "\t" + (P.comandoTshark(a.filter) || "SEM-LINHA") + "\n");
  }' "$D/caps" > "$D/casos.tsv" || { echo "REPROVADO: analisador falhou"; exit 2; }
casos=$(wc -l < "$D/casos.tsv" | tr -d " ")
execucoes=0; ok=0; falhas=0
while IFS=$'\t' read -r cap id cmd; do
  if [ "$cmd" = "SEM-LINHA" ]; then echo "FALHA $cap $id: o site não gerou linha do tshark"; falhas=$((falhas+1)); continue; fi
  cp "$D/caps/$cap" "$D/captura.pcap"; ref=""
  for sh in $SHELLS; do
    execucoes=$((execucoes+1))
    (cd "$D" && $sh -c "$cmd" > "$D/out" 2> "$D/erro"); st=$?; n=$(wc -l < "$D/out" | tr -d " ")
    if [ "$st" -ne 0 ] || [ "$n" -eq 0 ]; then echo "FALHA [$sh] $cap $id: saída $st, $n pacotes · $cmd · $(head -c 300 "$D/erro")"; falhas=$((falhas+1))
    elif [ -n "$ref" ] && [ "$n" != "$ref" ]; then echo "FALHA [$sh] $cap $id: $n pacotes, bash deu $ref"; falhas=$((falhas+1))
    else ref=$n; ok=$((ok+1)); echo "OK    [$sh] $cap $id: $n pacotes · $cmd"; fi
  done
done < "$D/casos.tsv"
n_sh=$(echo $SHELLS | wc -w); esperadas=$((ESPERADOS * n_sh))
echo; echo "tshark: $(tshark --version 2>/dev/null | head -1)"; echo "shells: $SHELLS"
echo "casos: $casos (esperados $ESPERADOS) · execuções: $execucoes (esperadas $esperadas) · OK: $ok · falhas: $falhas"
if [ "$casos" -ne "$ESPERADOS" ] || [ "$execucoes" -ne "$esperadas" ] || [ "$ok" -ne "$esperadas" ] || [ "$falhas" -ne 0 ]; then echo "REPROVADO"; exit 1; fi
echo "APROVADO"
