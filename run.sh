#!/usr/bin/env bash
# Ejecuta una prueba y deja el reporte en results/<RUN_ID>/ :
#   report.html  (dashboard nativo de k6)   summary.txt   summary.json
#
# Uso:   ./run.sh [perfil] [ambiente] [argumentos extra de k6]
# Ej.:   ./run.sh smoke
#        ./run.sh load local
#        ./run.sh smoke local -e DURATION=20s
#        ./run.sh load qa -e BASE_URL=https://mi-api
set -uo pipefail
cd "$(dirname "$0")"

PROFILE="${1:-smoke}"
TARGET="${2:-local}"
shift $(( $# > 2 ? 2 : $# ))

command -v k6 >/dev/null || { echo "k6 no está instalado (brew install k6)"; exit 127; }

RUN_ID="${TARGET}-${PROFILE}-$(date +%Y%m%d-%H%M%S)"
mkdir -p "results/${RUN_ID}"

export K6_WEB_DASHBOARD=true
export K6_WEB_DASHBOARD_EXPORT="results/${RUN_ID}/report.html"
export K6_WEB_DASHBOARD_PORT="${K6_WEB_DASHBOARD_PORT:--1}"   # -1 = sin servidor en vivo; 5665 para verlo en vivo

k6 run -e "ENV=${TARGET}" -e "PROFILE=${PROFILE}" -e "RUN_ID=${RUN_ID}" "$@" main.js
code=$?

echo
echo "Reporte: results/${RUN_ID}/"
ls -1 "results/${RUN_ID}" | sed 's/^/  - /'
case $code in
  0)  echo "Resultado: OK (umbrales cumplidos)";;
  99) echo "Resultado: FALLÓ (algún umbral SLA se rompió)";;
  *)  echo "Resultado: error de ejecución (código $code)";;
esac
exit $code
