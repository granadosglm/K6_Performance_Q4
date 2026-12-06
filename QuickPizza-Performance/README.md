# QuickPizza-Performance

Suite de performance K6 para la API de QuickPizza (spec OpenAPI 3.0.3 v1.0.0). Generada con el skill `k6-greenfield`.

## Prerequisitos

| Herramienta | Versión | Notas |
|---|---|---|
| k6 | `>= 0.50.0` (probado con 2.2.0) | Los scripts importan `jslib.k6.io` (k6-utils 1.2.0, k6-summary 0.0.2): requiere egress. |
| QuickPizza | local en `http://localhost:3333` | Ver `Manual - Levantar QuickPizza en local.pdf` en la raíz del repo. |
| Docker | opcional | Solo para Prometheus + Grafana (`observability/`). |
| jq o python | opcional | Leer `results/*-summary.json`. |

## Variables de entorno

| Variable | Obligatoria | Descripción |
|---|---|---|
| `BASE_URL` | No (default `http://localhost:3333`) | URL del SUT |
| `AUTH_TOKEN` | No | Token ya emitido. Si se define, `setup()` no registra ni hace login |
| `AUTH_USERNAME` / `AUTH_PASSWORD` | No | Credenciales propias. Sin ellas se crea un usuario efímero `perf_<random>` por corrida |
| `SOAK_DURATION` | No (default `2h`) | Duración del escenario soak |
| `SCENARIO_NAME` | No (lo ponen `run-all.sh` y `npm run`) | Nombre usado en `results/<escenario>-<timestamp>-summary.json` |
| `PROMETHEUS` | No | `true` en `run-all.sh` para exportar métricas |

No hay tokens ni credenciales en el repo.

## Quick start

```bash
k6 version
mkdir -p results     # k6 no crea la carpeta; run-all.sh y npm run ya lo hacen

# 1. Smoke 1:1 (valida el scaffold, no aplica carga)
k6 run tests/linea-base/main.js --vus 1 --iterations 1

# 2. Un escenario
npm run linea-base      # o: carga | estres | spike | soak

# 3. Suite estándar (linea-base -> carga -> estres)
./run-all.sh

# 4. Los 5 escenarios, o una selección
./run-all.sh linea-base carga estres spike soak
./run-all.sh spike
```

## Escenarios

Vocabulario de negocio (decisión única, aplicada a carpetas, scripts npm, `run-all.sh` y reportes). Equivalencia en `SCENARIO_LABELS` de `shared/config.js`.

| Negocio | k6 docs | Carga | Executor | Duración |
|---|---|---|---|---|
| `linea-base` | smoke | 3 VUs (~30% de la sostenida) | `ramping-vus` | 5 min |
| `carga` | load | 10 VUs (100%) | `ramping-vus` | 12 min |
| `estres` | stress | 100% -> 200% -> 300% (6 -> 11 -> 17 iteraciones / 10 s) | `ramping-arrival-rate` | 10 min |
| `spike` (opt-in) | spike | 3 -> 40 VUs en 30 s, sostiene 1 min, vuelve a 3 | `ramping-vus` | 5,5 min |
| `soak` (opt-in) | soak | 10 VUs constantes | `constant-vus` | 2 h (`SOAK_DURATION`) |

Los volúmenes (10 VUs sostenidos, picos de 30-40 VUs) son supuestos: la HU no los declara. Ajustarlos en `workloads/` cuando haya cifras reales. Una iteración dura unos 18 s por las pausas, por eso `estres` controla la tasa de iteraciones y no los VUs.

`spike` y `soak` están activados por pedido explícito del solicitante (`.evidence/scenarios-opt-in.md`).

## Estructura

```
shared/      config.js, utils.js, thresholds.js, handle-summary.js
scenarios/   auth.js (setup + token), pizza-rating.js (flujo de negocio, sin options)
workloads/   un archivo por escenario (executor, stages, tags, thresholds)
tests/       <escenario>/main.js: re-exporta options + flujo + handleSummary
observability/  Prometheus + Grafana (docker compose)
.evidence/   tier, opt-in, estrategia de auth, smoke 1:1
```

## Flujo y correlación dinámica

`scenarios/pizza-rating.js`, con `sleep(randomIntBetween(1, 5))` entre pasos:

1. `GET /api/ingredients/{type}`: `type` aleatorio del enum del spec.
2. `POST /api/pizza`: captura `pizzaId` (`pizza.id`).
3. `GET /api/pizza/{id}`: usa `pizzaId` y verifica que la respuesta devuelva ese mismo id.
4. `POST /api/ratings` con `pizza_id = pizzaId` y `stars` aleatorio 1-5: captura `ratingId`.
5. `GET /api/ratings/{id}`.
6. `DELETE /api/ratings/{id}`: limpieza.

Ningún ID está hardcodeado. Cada ID dependiente tiene guard clause: si falta, la iteración se corta con un `console.warn`.

## Decisiones

- **Auth `spec`.** El spec declara `securitySchemes.authToken` (apiKey, header `Authorization`, formato `Token <valor>`). El header se arma como `Authorization: Token <token>` (no `Bearer`).
- **Token por `setup()`.** Auth no es el SUT: un registro y un login por corrida evitan mezclar la latencia de login con la del flujo. Si un paso devuelve 401, el VU repite el login con las credenciales de `setup()` y retoma en la siguiente iteración. El TTL del token no está en el spec y no se verificó. Detalle en `.evidence/auth-strategy.md`.
- **Tier Conservative según HU-PERF-001** (`.evidence/tier-declared.md`, `shared/thresholds.js`):

  | Métrica | Umbral |
  |---|---|
  | `http_req_duration` | `p(95)<500`, `p(99)<1000` |
  | `http_req_failed` | `rate<0.01` |
  | `checks` | `rate>0.99` |

  `errorRate<0.01` viene de la HU y es más permisivo que el 0.001 del tier Conservative. Los 5 escenarios usan los mismos umbrales: en `estres` y `spike` un umbral que falla es el hallazgo, no se afloja. Son estimaciones sin baseline real; recalibrar tras la primera corrida y registrar cualquier cambio en `.evidence/tier-changelog.md`.
- **Tags.** Cada request lleva `name` fijo (sin ids, evita explosión de series en Prometheus), `endpoint` y `step`; cada workload agrega `scenario`.
- **Checks sin excepciones.** `safeJson()` evita que un timeout o conexión rechazada bajo estrés lance una excepción dentro de `check()`; el check falla y queda contado.
- **Resultados.** `results/<escenario>-<timestamp>-summary.json` (ignorado por git). Sirven de insumo para calibrar thresholds.

## Métricas a Grafana / Prometheus

k6 usa el output `experimental-prometheus-rw` (remote write). Se envían p(95), p(99), avg y max de las métricas Trend.

```bash
docker compose -f observability/docker-compose.yml up -d     # Prometheus :9090, Grafana :3000
PROMETHEUS=true ./run-all.sh carga
# o sin run-all.sh:
K6_PROMETHEUS_RW_SERVER_URL=http://localhost:9090/api/v1/write \
K6_PROMETHEUS_RW_TREND_STATS="p(95),p(99),avg,max" \
  k6 run -o experimental-prometheus-rw --tag testid=carga-manual tests/carga/main.js
```

Grafana (http://localhost:3000, admin/admin) ya trae el datasource `Prometheus`. Importar el dashboard oficial "k6 Prometheus" (ID 19665) y filtrar por `testid`. `run-all.sh` pone `testid=<escenario>-<fecha>` en cada corrida.

## Estado de verificación

- `k6 inspect` válido para los 5 `tests/*/main.js`.
- Smoke 1:1 contra QuickPizza real: **no ejecutado** (SUT apagado, sin Docker en el equipo). Con un mock descartable construido desde el spec, 15/15 checks pasan (`.evidence/smoke-1-1-20261206.md`).
- Los escenarios `carga`, `estres`, `spike` y `soak` no se ejecutaron. Requieren ventana coordinada.
- Riesgo a confirmar en la primera corrida real: `GET /api/pizza/{id}` está en el spec con 200; si el SUT no persiste pizzas devolverá 404 y el paso 3 fallará.
- Prometheus/Grafana: el output se validó en la CLI de k6; el compose no se levantó (sin Docker).

## Calibración

Los umbrales vienen de la HU, no de un baseline medido. Después de la primera corrida real, calibrar con el workflow `calibrate-k6-thresholds` usando `results/*-summary.json`.
