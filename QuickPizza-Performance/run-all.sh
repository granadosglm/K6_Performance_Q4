#!/usr/bin/env bash
# QuickPizza-Performance — orquestador de la suite K6.
#
# Uso:
#   ./run-all.sh                       # linea-base -> carga -> estres
#   ./run-all.sh linea-base carga      # solo los escenarios indicados
#   ./run-all.sh linea-base carga estres spike soak
#
# Variables:
#   BASE_URL     URL del SUT (default http://localhost:3333)
#   AUTH_TOKEN   token ya emitido (opcional; si falta, setup() registra y hace login)
#   PROMETHEUS   true para enviar métricas a Prometheus/Grafana (ver observability/)
#   SOAK_DURATION duración de soak (default 2h)
#
# set -e detiene en el primer fallo: linea-base debe pasar antes que carga, etc.
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:3333}"
AUTH_TOKEN="${AUTH_TOKEN:-}"
PROMETHEUS="${PROMETHEUS:-false}"

SCENARIOS=("$@")
if [ ${#SCENARIOS[@]} -eq 0 ]; then
  SCENARIOS=(linea-base carga estres)
fi

if [ "$PROMETHEUS" = "true" ]; then
  export K6_PROMETHEUS_RW_SERVER_URL="${K6_PROMETHEUS_RW_SERVER_URL:-http://localhost:9090/api/v1/write}"
  export K6_PROMETHEUS_RW_TREND_STATS="${K6_PROMETHEUS_RW_TREND_STATS:-p(95),p(99),avg,max}"
  OUT_ARGS=(--out experimental-prometheus-rw)
else
  OUT_ARGS=()
fi

mkdir -p results

for scenario in "${SCENARIOS[@]}"; do
  echo "==> Running $scenario"
  k6 run \
    "${OUT_ARGS[@]+"${OUT_ARGS[@]}"}" \
    --tag "testid=${scenario}-$(date +%Y%m%d-%H%M%S)" \
    -e BASE_URL="$BASE_URL" \
    -e AUTH_TOKEN="$AUTH_TOKEN" \
    -e SCENARIO_NAME="$scenario" \
    "tests/$scenario/main.js"
done

echo "==> QuickPizza-Performance: all scenarios completed"
