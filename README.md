# QuickPizza-Performance — Suite K6

Arquetipo de pruebas de performance con [k6](https://k6.io) para la API de QuickPizza (spec OpenAPI 3.0.3 v1.0.0), propuesto al chapter de calidad. Un solo flujo de negocio (catálogo → pizza → consulta → calificación → limpieza) ejecutado con distintos perfiles de carga.

## Requisitos

| Herramienta | Versión | Notas |
|-------------|---------|-------|
| k6 | `>= 0.50` (probado con 2.2.0) | Los scripts importan `jslib.k6.io` (k6-utils, k6-summary): requiere salida a internet |
| QuickPizza | local en `http://localhost:3333` | Ver `Manual - Levantar QuickPizza en local.pdf` en la raíz del repo |
| bash | | En Windows: Git Bash o WSL |
| Node.js | `>= 22.22.1` | Solo para lint, formato y hooks de git (k6 no usa Node). Corre `npm run setup` (o `npm install`) una vez tras clonar |
| Docker | opcional | Solo para Prometheus + Grafana (`observability/`) |
| jq o python | opcional | Leer `results/*-summary.json` |

## Inicio rápido

```bash
k6 version
k6 run tests/linea-base/main.js --vus 1 --iterations 1   # smoke 1:1: valida el scaffold sin aplicar carga

npm run linea-base     # smoke
npm run carga          # load
npm run estres         # stress

./run-all.sh                          # linea-base → carga → estres
./run-all.sh spike soak breakpoint    # escenarios opt-in
```

Si ejecutas `k6 run` directo, crea antes la carpeta con `mkdir -p results` (k6 no la crea; `run-all.sh` sí).

Todos los scripts de npm pasan por `run-all.sh`, así que comparten tags y salida a Prometheus. Duraciones y perfiles: ver la tabla de escenarios.

`run-all.sh` se detiene en el primer fallo: si un umbral se rompe, k6 termina con código distinto de 0 y no corre los escenarios siguientes (por eso `linea-base` debe pasar antes de `carga`).

## Escenarios

Los nombres en español son el vocabulario de negocio y se usan igual en carpetas, scripts de npm, `run-all.sh` y reportes.

| Escenario | En k6 docs | Perfil | Executor | Duración | Opt-in |
|-----------|-----------|--------|----------|----------|--------|
| `linea-base` | smoke | 3 VUs (~30% de la carga) | `ramping-vus` | ~5 min | No |
| `carga` | load | 0→10 VUs, sostiene 10 | `ramping-vus` | ~12 min | No |
| `estres` | stress | tasa 5→6→11→17 iteraciones/10s (100%→300%) | `ramping-arrival-rate` | ~10 min | No |
| `spike` | spike | 3→40 VUs en 30s y vuelve a 3 | `ramping-vus` | ~5,5 min | Sí |
| `soak` | soak | 10 VUs constantes | `constant-vus` | `SOAK_DURATION` (2h) | Sí |
| `breakpoint` | breakpoint | tasa 5→55 iteraciones/10s (~1000%) | `ramping-arrival-rate` | 20 min | Sí |

Los volúmenes (10 VUs sostenidos, picos de 30-40 VUs) son supuestos: la HU no los declara. Ajústalos en `workloads/` cuando haya cifras reales. Una iteración dura unos 18 s por las pausas de 1 a 5 s entre pasos, por eso `estres` y `breakpoint` controlan la tasa de iteraciones y no los VUs.

`spike`, `soak` y `breakpoint` están activados por pedido explícito del solicitante (`.evidence/scenarios-opt-in.md`). `breakpoint` busca el límite del SUT y puede tumbarlo: correrlo solo en el ambiente acordado.

## Flujo de negocio

Cada iteración ejecuta estos pasos en orden:

1. `GET /api/ingredients/{type}`: `type` aleatorio del enum del spec.
2. `POST /api/pizza`: captura `pizzaId`.
3. `GET /api/pizza/{id}`: verifica que la respuesta devuelva ese mismo id.
4. `POST /api/ratings` con `pizza_id` y `stars` aleatorio 1-5: captura `ratingId`.
5. `GET /api/ratings/{id}`.
6. `DELETE /api/ratings/{id}`: limpieza.

## Variables de entorno

| Variable | Uso | Default |
|----------|-----|---------|
| `BASE_URL` | URL del SUT | `http://localhost:3333` |
| `AUTH_TOKEN` | Token ya emitido. Si existe, no se registra usuario y **no hay refresh** ante 401 | vacío |
| `AUTH_USERNAME` / `AUTH_PASSWORD` | Credenciales opcionales; si faltan se crea un usuario efímero `perf_<random>` por corrida | vacío |
| `PROMETHEUS` | `true` envía las métricas a Prometheus por remote write | `false` |
| `K6_PROMETHEUS_RW_SERVER_URL` | Endpoint de remote write | `http://localhost:9090/api/v1/write` |
| `SOAK_DURATION` | Duración del soak | `2h` |
| `K6_ENV` | Ambiente del SUT (`local`, `qa`, …); tag `env` | `local` |
| `BUILD_ID` | Id de la corrida; define el `testid` (`<escenario>-<BUILD_ID>`) | `local-<timestamp>` |
| `SCENARIO_NAME` / `TESTID` | Los define `run-all.sh`. Si ejecutas `k6 run` directo, el JSON usa los valores por defecto | `default` / `adhoc` |

No hay tokens ni credenciales en el repo.

En CI usa un `BUILD_ID` único, por ejemplo `${GITHUB_RUN_ID}-${GITHUB_RUN_ATTEMPT}`. Con un valor fijo, dos corridas distintas se mezclan en Grafana.

## Estructura

```
QuickPizza-Performance/
├── shared/                     Código reutilizable por todos los escenarios
│   ├── config.js               Lo que varía por ambiente o corrida (URL, credenciales, soak)
│   ├── data/
│   │   └── data-shared.js      Datos estáticos del spec: enums y constantes
│   ├── endpoints.js            Paths del SUT; de ahí salen los tags y nombres de check
│   ├── utils.js                Funciones: headers, builders de payload, random
│   ├── validations.js          Validaciones genéricas: statusIs, hasField, fieldEquals y checkEndpoint
│   ├── thresholds.js           Tier Conservative único
│   └── handle-summary.js       Escribe results/*.json con metadata
│
├── scenarios/                  QUÉ flujo: orden, correlación y pausas (sin options ni requests)
│   └── pizza-rating.js         catálogo → pizza → consulta → calificación → limpieza
│
├── services/                   CÓMO se habla con el SUT (único lugar que importa k6/http)
│   ├── quickpizza-service.js   Una función por endpoint: getIngredients · createPizza · getPizzaById · createRating · getRatingById · deleteRating · registerUser · login
│   └── auth.js                 Sesión: setup(), token por VU y refresh ante 401 (no es un escenario)
│
├── workloads/                  CUÁNTA carga (executor, stages y thresholds)
│   ├── linea-base.js           smoke
│   ├── carga.js                load
│   ├── estres.js               stress
│   ├── spike.js                opt-in
│   ├── soak.js                 opt-in
│   └── breakpoint.js           opt-in
│
├── tests/                      Puntos de entrada que ejecuta k6
│   └── <escenario>/main.js     Re-exporta options + flujo + handleSummary
│
├── observability/              Prometheus + Grafana (opcional)
│   ├── docker-compose.yml
│   ├── prometheus.yml
│   └── grafana/provisioning/
│
├── docs/                       Arquitectura detallada y guía para adaptar el arquetipo a otra API
├── .evidence/                  Decisiones y evidencia (tier, auth, opt-in, trazabilidad)
├── results/                    JSON de cada corrida (en .gitignore)
├── run-all.sh                  Orquestador: tags, Prometheus y orden de ejecución
├── package.json                Atajos npm que llaman a run-all.sh
├── eslint.config.mjs           Reglas de lint (globals de k6; reglas de paths y de capas)
├── .prettierrc.json            Formato (+ .prettierignore, .editorconfig)
└── .husky/ · .lintstagedrc.json   Hook pre-commit: lint y formato de lo que vas a commitear
```

El detalle de cada componente (checks, tags y correlación por paso, parámetros de cada workload, contenido de `.evidence/`) está en [`docs/arquitectura-quickpizza-k6.md`](docs/arquitectura-quickpizza-k6.md). Si ambos difieren, manda este README.

**Quién importa a quién** (nunca al revés):

```
tests/<escenario>/main.js ──► workloads/<escenario>.js ──► shared/thresholds.js
                          ├─► scenarios/pizza-rating.js ──► services/quickpizza-service.js ──► shared/{config,endpoints,utils,validations}.js
                          │                             └─► services/auth.js ──► services/quickpizza-service.js
                          └─► shared/handle-summary.js
```

`scenarios/` no sabe cuánta carga se aplica y `workloads/` no sabe qué flujo corre. Por eso el mismo flujo se reutiliza en los 6 perfiles sin duplicar código. Del mismo modo, `scenarios/` decide el orden de los pasos y `services/` sabe cómo se llama cada endpoint: el scenario no importa `k6/http` ni `endpoints.js`.

## Convenciones

### Dónde va cada cosa

| Si es… | Va en | Ejemplo |
|--------|-------|---------|
| Un valor que cambia por ambiente o corrida | `shared/config.js`, siempre vía `__ENV` | `BASE_URL`, `SOAK_DURATION` |
| Un dato fijo del spec que casi no cambia | `shared/data/data-shared.js` | `INGREDIENT_TYPES` |
| El path de un endpoint | `shared/endpoints.js`, nunca escrito a mano en otro archivo | `ENDPOINTS.getPizzaById` |
| Una función reutilizable | `shared/utils.js` | `randomIngredientType()` |
| Una validación genérica de respuesta (cómo validar) | `shared/validations.js` | `statusIs(200)`, `fieldEquals('id', pizzaId)` |
| Token por VU, setup de sesión y refresh ante 401 | `services/auth.js` | `setup()`, `isUnauthorized()` |
| Un request a un endpoint, con sus checks | `services/quickpizza-service.js`, una función por endpoint | `createPizza()` |
| El orden del flujo, la correlación de IDs y las pausas | `scenarios/` | `pizza-rating.js` |
| Executor, stages o thresholds | `workloads/` | `carga.js` |
| Un entry point para k6 | `tests/<escenario>/main.js` | `tests/carga/main.js` |

Regla práctica: si el valor cambia entre corridas es config; si solo cambia cuando cambia el contrato de la API es data.

### Al agregar o modificar un escenario

- **Nombre único en todas partes.** El escenario se llama igual en `workloads/`, `tests/`, el script de npm y el tag `scenario`. Si difiere, se rompe el filtro de Grafana.
- **Sin credenciales en el repo.** Todo llega por `__ENV`.
- **Correlación dinámica.** `token`, `pizzaId` y `ratingId` salen de las respuestas, nunca hardcodeados. Cada ID dependiente tiene guard clause: si el paso anterior falló, el flujo corta en vez de encadenar errores.
- **Endpoints en un solo lugar.** Un endpoint nuevo se declara en `shared/endpoints.js` (método, path y `step`) y ningún otro archivo escribe un path. De esa definición salen la URL, los tags del request (`name`, `endpoint`, `step`) y el nombre de sus checks, así no pueden desincronizarse.
- **El scenario no llama a la API.** Cada endpoint, incluidos registro y login, tiene una función en `services/quickpizza-service.js` con el mismo nombre que su clave en `ENDPOINTS`; la función hace el request, ejecuta los checks de ese endpoint y devuelve la respuesta. Es el único archivo que importa `k6/http`. El scenario la usa, extrae los IDs y decide qué sigue.
- **Pasa lint y formato.** El hook de pre-commit lo exige (ver [Calidad de código](#calidad-de-código)).
- **Validaciones.** El cómo es transversal (`shared/validations.js`) y el qué es del endpoint: el texto del check, el selector (`'pizza.id'`) y el valor esperado se quedan en `services/quickpizza-service.js`. Los checks se ejecutan con `checkEndpoint(res, ep, { 'status is 200': statusIs(200) })`, que llama a `check()` de k6 y pone siempre el prefijo y los tags del endpoint. Una validación que se usa una sola vez se escribe inline (como predicado); se extrae a `validations.js` cuando aparece una segunda.
- **Tags y checks.** Los `step` son `catalog`, `recommend`, `rate`, `cleanup` y `auth`. `name` es fijo, sin IDs, para no explotar las series en Prometheus. Los dashboards filtran por ellos, por ejemplo `http_req_duration{step:recommend}`.

### Thresholds

Un único Tier Conservative (HU-PERF-001) para todos los escenarios, declarado en `.evidence/tier-declared.md`:

| Métrica | Umbral |
|---------|--------|
| `http_req_duration` | `p(95)<500`, `p(99)<1000` |
| `http_req_failed` | `rate<0.01` |
| `checks` | `rate>0.99` |

`rate<0.01` viene de la HU y es más permisivo que el 0.001 del tier Conservative estándar.

En estrés, spike y breakpoint un umbral roto es el hallazgo, no un motivo para aflojarlo. Son estimaciones sin baseline real: tras la primera corrida, recalibra con el workflow `calibrate-k6-thresholds` sobre `results/*-summary.json`. Cualquier cambio exige actualizar `tier-declared.md` y `tier-changelog.md`.

## Decisiones de diseño

- **Auth con esquema `spec`.** El spec declara `authToken` (apiKey, header `Authorization`, formato `Token <valor>`). El header es `Authorization: Token <token>`, no `Bearer`.
- **Un login por corrida.** Auth no es el SUT: registrar y hacer login una vez en `setup()` evita mezclar la latencia de login con la del flujo. Ante un 401 el VU repite el login y retoma en la siguiente iteración. El TTL del token no está en el spec y no se verificó. Detalle en `.evidence/auth-strategy.md`.
- **Checks sin excepciones.** `safeJson()` evita que un timeout o una conexión rechazada bajo estrés lance una excepción dentro de `check()`: el check falla y queda contado.

## Calidad de código

Lint con ESLint, formato con Prettier y un hook de pre-commit con Husky + lint-staged. Se activan con `npm run setup` (equivale a `npm install`), que ejecuta `prepare` y registra el hook.

```bash
npm run check        # lint + verificación de formato (útil en CI)
npm run lint:fix     # corrige lo que ESLint puede arreglar solo
npm run format       # formatea todo con Prettier
```

**Qué hace el pre-commit.** En cada `git commit` corre `eslint --fix` y `prettier --write` solo sobre los `.js` en stage (y `prettier --write` sobre `.json`, `.yml`). Si queda un error que no se corrige solo, el commit se bloquea y muestra qué línea falló. Los archivos corregidos se vuelven a agregar al commit.

**Reglas que importan en este repo.**

- `no-undef` activo: los scripts corren en k6, no en Node, así que `process`, `require` o `Buffer` fallan. Solo están declarados los globals de k6 (`__ENV`, `__VU`, `__ITER`, `open`, `console`, …).
- Ningún path `/api/...` escrito fuera de `shared/endpoints.js` (ver Convenciones).
- Los archivos de `scenarios/` no pueden importar `k6/http` ni `shared/endpoints.js`: llaman a `services/`.
- Los archivos de `shared/` no pueden importar de `services/`, `scenarios/`, `workloads/` ni `tests/`: `shared/` es la capa base.
- `no-console` permite `console.warn` y `console.error`; un `console.log` suelto falla.
- Además: `eqeqeq`, `no-var`, `prefer-const` y `no-unused-vars` (un parámetro sin usar se escribe con `_` al inicio).

Prettier no formatea `*.md`, `*.txt`, `.evidence/`, `docs/` ni `*.sh`: las tablas y el diagrama de cajas se mantienen a mano.

`git commit --no-verify` salta el hook. Úsalo solo en una emergencia, porque el mismo `npm run check` debe pasar en CI.

## Trazabilidad y observabilidad

Cada corrida lleva los tags `testid` y `env` en todas sus métricas, y `metadata` (`testid`, `env`, `scenario`, `generatedAt`) en el JSON de resultados, que queda en `results/<escenario>-<timestamp>-summary.json` (la carpeta no se versiona).

```bash
docker compose -f observability/docker-compose.yml up -d
PROMETHEUS=true K6_ENV=qa ./run-all.sh linea-base carga
# Grafana: http://localhost:3000 (admin/admin la primera vez)
# Importar el dashboard "k6 Prometheus" (ID 19665) y filtrar por testid y env
```

El datasource `Prometheus` ya viene provisionado en Grafana. Se envían p(95), p(99), avg y max de las métricas Trend (`K6_PROMETHEUS_RW_TREND_STATS`). Sin `run-all.sh`:

```bash
K6_PROMETHEUS_RW_SERVER_URL=http://localhost:9090/api/v1/write \
K6_PROMETHEUS_RW_TREND_STATS="p(95),p(99),avg,max" \
  k6 run -o experimental-prometheus-rw --tag testid=carga-manual --tag env=local tests/carga/main.js
```

## Agregar un escenario o perfil nuevo

1. Crear `workloads/<nombre>.js` con `options` (incluye `tags: { scenario: '<nombre>' }`) y agregar su alias en `shared/thresholds.js`.
2. Crear `tests/<nombre>/main.js` con el mismo re-export de los demás tests.
3. Agregar el script `"<nombre>": "bash run-all.sh <nombre>"` en `package.json`.
4. Si es opt-in, documentarlo en `.evidence/scenarios-opt-in.md` y actualizar el diagrama de arquitectura.

## Agregar un endpoint nuevo

1. Declararlo en `shared/endpoints.js` con método, path y `step`.
2. Crear en `services/quickpizza-service.js` una función con el mismo nombre que su clave: request, checks propios y `return res`.
3. Usarla desde el scenario, extraer los IDs que necesite con `safeJson` y mantener las guard clauses.
4. Si el endpoint es de un `step` nuevo, agregarlo a la lista de la convención de tags.

## Reutilizar el arquetipo con otra API

Qué se deja intacto, qué se reescribe y en qué orden: [`docs/adaptar-a-otra-api.md`](docs/adaptar-a-otra-api.md).

## Estado de verificación

Actualizar tras la corrida integral.

- Smoke 1:1 contra QuickPizza real: no ejecutado. Contra un mock construido desde el spec, 15/15 checks pasan (`.evidence/smoke-1-1-20261206.md`).
- `carga`, `estres`, `spike`, `soak` y `breakpoint` no se han ejecutado: requieren ventana coordinada.
- Riesgo a confirmar en la primera corrida real: `GET /api/pizza/{id}` está en el spec con 200; si el SUT no persiste pizzas devolverá 404 y el paso 3 fallará.
- Prometheus y Grafana: el output se validó en la CLI de k6; el compose no se ha levantado.