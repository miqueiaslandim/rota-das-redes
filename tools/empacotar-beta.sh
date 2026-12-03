#!/usr/bin/env bash
# Mantido por compatibilidade: a partir da 0.6 o empacotamento é feito por tools/empacotar.js (beta e produção
# a partir do mesmo código). Uso antigo: tools/empacotar-beta.sh [ENDERECO_DO_FORMULARIO]
set -euo pipefail
cd "$(dirname "$0")/.."
if [ -n "${1:-}" ]; then exec node tools/empacotar.js beta --formulario "$1"; else exec node tools/empacotar.js beta; fi
