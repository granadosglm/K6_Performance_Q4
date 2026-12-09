# Trazabilidad de corridas
- tags: testid y env en todas las métricas (--tag desde run-all.sh). El mismo valor viaja con -e (TESTID, K6_ENV) y handleSummary lo escribe en `metadata` del JSON de resultados.
- testid: <escenario>-<BUILD_ID>. run-all.sh calcula BUILD_ID una sola vez por ejecución (local-<timestamp> si no viene del entorno): los escenarios de una misma corrida comparten BUILD_ID.
- env: K6_ENV (default local; en CI, qa).
- Sin tag version: nadie inyecta hoy la versión desplegada y QA se despliega de forma continua, así que quedaría en unknown. Si se necesita, registrarla solo en `metadata`, sin tag.
- Sin tag tier: k6 ya etiqueta cada métrica con scenario y el testid empieza con el nombre del escenario.
- CI: BUILD_ID único por ejecución (p. ej. ${GITHUB_RUN_ID}-${GITHUB_RUN_ATTEMPT}); con un valor fijo, dos corridas comparten testid y se mezclan en Grafana. Solo [A-Za-z0-9._-]: termina como label en Prometheus.
- Grafana: dashboard "k6 Prometheus" (ID 19665), filtrar por testid y env.
- Estado: verificado en código y con k6 simulado; pendiente confirmar los labels en Grafana en la primera corrida integral.