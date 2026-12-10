# Arquitectura QuickPizza-Performance

Detalle de cada componente de la suite. Para uso, variables y convenciones, ver el [README](../README.md); si difieren, manda el README.

```text
┌─────────────────────────────────────────────────────────────────────────────────────────────┐
│                                    QuickPizza-Performance                                   │
│                                     K6 Performance Suite                                    │
└─────────────────────────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────────────────────────┐
│  COMPONENTES GENERALES (Compartidos)                                                        │
├─────────────────────────────────────────────────────────────────────────────────────────────┤
│  shared/                                                                                    │
│  ├── config.js          ← Configuración centralizada (baseUrl, credenciales, soakDuration)  │
│  ├── data/                                                                                  │
│  │   └── data-shared.js ← Datos estáticos del spec (INGREDIENT_TYPES)                       │
│  ├── endpoints.js       ← Paths del SUT (única fuente); de ahí salen tags y nombres de check│
│  ├── utils.js           ← Helpers: headers, builders de payload, credenciales efímeras      │
│  ├── validations.js     ← Validaciones: statusIs, hasField, fieldEquals, checkEndpoint      │
│  ├── thresholds.js      ← Tier Conservador único para los 6 escenarios:                     │
│  │                        p95<500ms, p99<1000ms, error<1%, checks>99%                       │
│  ├── handle-summary.js  ← Exporta results/{escenario}-{ts}-summary.json (+ metadata)        │
│  └── schema.json        ← Validación de schemas OpenAPI (si existe)                         │
└─────────────────────────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────────────────────────┐
│  ESCENARIOS (Flujos de Negocio)                                                             │
├─────────────────────────────────────────────────────────────────────────────────────────────┤
│  scenarios/                                                                                 │
│  └── pizza-rating.js     ← Flujo crítico: catálogo → pizza → consulta → calificación        │
│      │                                                                                      │
│      ├── Paso 1: GET /api/ingredients/{type} → Catálogo (tipo aleatorio)   [catalog]        │
│      ├── Paso 2: POST /api/pizza             → Pizza con restricciones     [recommend]      │
│      │                             └─ Captura pizzaId                                       │
│      ├── Paso 3: GET /api/pizza/{id}         → Consulta (verifica pizzaId) [recommend]      │
│      ├── Paso 4: POST /api/ratings           → Calificación (stars 1-5)    [rate]           │
│      │                             └─ Captura ratingId                                      │
│      ├── Paso 5: GET /api/ratings/{id}       → Consulta calificación       [rate]           │
│      └── Paso 6: DELETE /api/ratings/{id}    → Limpieza                    [cleanup]        │
│                                                                                             │
│  Correlación dinámica: token, pizzaId, ratingId (NINGÚN ID HARDCODEADO)                     │
│  Tags por request: name, endpoint, step. Checks nombrados por endpoint (mismos tags).       │
│  Cada paso llama a una función de services/. Sin k6/http ni endpoints.js en el scenario.    │
│  Think time: sleep(randomIntBetween(1, 5)). Ante 401: refresh de token y return.            │
└─────────────────────────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────────────────────────┐
│  SERVICIOS (Acceso a la API)                                                                │
├─────────────────────────────────────────────────────────────────────────────────────────────┤
│  services/                                                                                  │
│  ├── quickpizza-service.js   ← Una función por endpoint: request + tags + checks propios    │
│  │   ├── registerUser(credentials)             POST   /api/users                 [auth]     │
│  │   ├── login(credentials)                    POST   /api/users/token/login     [auth]     │
│  │   ├── getIngredients(headers, type)         GET    /api/ingredients/{type}    [catalog]  │
│  │   ├── createPizza(headers, restrictions)    POST   /api/pizza                 [recommend]│
│  │   ├── getPizzaById(headers, pizzaId)        GET    /api/pizza/{id}            [recommend]│
│  │   ├── createRating(headers, rating)         POST   /api/ratings               [rate]     │
│  │   ├── getRatingById(headers, ratingId)      GET    /api/ratings/{id}          [rate]     │
│  │   └── deleteRating(headers, ratingId)       DELETE /api/ratings/{id}          [cleanup]  │
│  └── auth.js                 ← Sesión (no es un escenario); usa registerUser y login        │
│      ├── setup()             → Genera usuario efímero, registra y hace login                │
│      ├── resolveToken()      → Token por VU                                                 │
│      └── isUnauthorized()    → Ante 401 hace login de nuevo y actualiza el token del VU     │
│                                                                                             │
│  Único lugar que importa k6/http. Paths, tags y checks: desde shared/endpoints.js.          │
│  Cómo validar: shared/validations.js (checkEndpoint usa check de k6 con tags del endpoint). │
│  Qué validar (texto, selectores, valores): cada función.                                    │
│  Las funciones devuelven la respuesta; el scenario decide flujo, correlación y refresh.     │
└─────────────────────────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────────────────────────┐
│  WORKLOADS (Perfiles de Carga)                                                              │
├─────────────────────────────────────────────────────────────────────────────────────────────┤
│  workloads/   (un archivo por perfil: options + thresholds del Tier)                        │
│  │                                                                                          │
│  ├── linea-base.js   ← Smoke: 3 VUs (1m ramp-up) + sostener 3 VUs (3m) + ramp-down (1m)     │
│  │                   → ~30% carga sostenida, baseline                                       │
│  ├── carga.js        ← Load: 0→10 VUs (2m) + sostener 10 VUs (8m) + ramp-down (2m)          │
│  │                   → 100% carga sostenida esperada                                        │
│  ├── estres.js       ← Stress: tasa 5→6→11→17 iteraciones/10s (ramping-arrival-rate)        │
│  │                   → 100%→200%→300% (controla la tasa); preAllocatedVUs 30, maxVUs 80     │
│  ├── spike.js        ← Spike (opt-in): 3→40 VUs en 30s, sostiene 1m, vuelve a 3             │
│  │                   → Pico súbito de tráfico                                               │
│  ├── soak.js         ← Soak (opt-in): 10 VUs constantes por SOAK_DURATION (default 2h)      │
│  │                   → Estabilidad sostenida                                                │
│  └── breakpoint.js   ← Breakpoint (opt-in): tasa 5→55 iteraciones/10s en 20m (~1000%)       │
│                      → Busca el límite del SUT; aborta si http_req_failed rompe el Tier     │
│                      → Puede tumbar el SUT: solo en el ambiente acordado                    │
└─────────────────────────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────────────────────────┐
│  TESTS (Scripts Ejecutables)                                                                │
├─────────────────────────────────────────────────────────────────────────────────────────────┤
│  tests/                                                                                     │
│  ├── linea-base/main.js  ← Re-exporta: options + pizza-rating + handleSummary               │
│  ├── carga/main.js       ← Re-exporta: options + pizza-rating + handleSummary               │
│  ├── estres/main.js      ← Re-exporta: options + pizza-rating + handleSummary               │
│  ├── spike/main.js       ← Re-exporta: options + pizza-rating + handleSummary               │
│  ├── soak/main.js        ← Re-exporta: options + pizza-rating + handleSummary               │
│  └── breakpoint/main.js  ← Re-exporta: options + pizza-rating + handleSummary               │
│                                                                                             │
│  Nota: cada test importa el workload correspondiente (executor, stages, thresholds).        │
│        El setup() viene de pizza-rating, que lo re-exporta desde services/auth.js.          │
└─────────────────────────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────────────────────────┐
│  ORQUESTACIÓN                                                                               │
├─────────────────────────────────────────────────────────────────────────────────────────────┤
│  run-all.sh   ← Script Bash que ejecuta los escenarios (único punto de entrada)             │
│  │                                                                                          │
│  ├── Uso: ./run-all.sh [escenarios...]                                                      │
│  │   • ./run-all.sh                    → linea-base → carga → estres                        │
│  │   • ./run-all.sh spike soak breakpoint → solo los opt-in indicados                       │
│  │                                                                                          │
│  ├── Variables de entorno:                                                                  │
│  │   • BASE_URL       → URL del SUT (default: http://localhost:3333)                        │
│  │   • AUTH_TOKEN     → Token ya emitido (opcional; sin refresh ante 401)                   │
│  │   • PROMETHEUS     → true para exportar a Prometheus/Grafana                             │
│  │   • SOAK_DURATION  → Duración de soak (default: 2h)                                      │
│  │   • K6_ENV         → Ambiente del SUT: local | qa | ... (default: local) → tag env       │
│  │   • BUILD_ID       → Id de la corrida (default: local-<timestamp>, una vez por ejecución)│
│  │                                                                                          │
│  ├── Trazabilidad: tags testid=<escenario>-<BUILD_ID> y env (ver .evidence/traceability.md) │
│  │                                                                                          │
│  └── set -e → Detiene en el primer fallo (linea-base debe pasar antes que carga)            │
│                                                                                             │
│  package.json ← Scripts npm (todos pasan por run-all.sh)                                    │
│  │                                                                                          │
│  ├── npm run linea-base | carga | estres | spike | soak | breakpoint                        │
│  └── npm run all         → bash run-all.sh                                                  │
│                                                                                             │
│  En Windows, run-all.sh requiere Git Bash o WSL.                                            │
└─────────────────────────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────────────────────────┐
│  OBSERVABILIDAD (Prometheus + Grafana)                                                      │
├─────────────────────────────────────────────────────────────────────────────────────────────┤
│  observability/                                                                             │
│  │                                                                                          │
│  ├── docker-compose.yml  ← levanta Prometheus (:9090) + Grafana (:3000)                     │
│  │                                                                                          │
│  ├── prometheus.yml      ← Configuración de remote write receiver                           │
│  │                                                                                          │
│  └── grafana/            ← Provisioning de datasource (Prometheus)                          │
│      └── provisioning/                                                                      │
│          ├── datasources/                                                                   │
│          └── dashboards/                                                                    │
│                                                                                             │
│  Uso:                                                                                       │
│  • docker compose -f observability/docker-compose.yml up -d                                 │
│  • PROMETHEUS=true ./run-all.sh carga                                                       │
│  • Grafana: http://localhost:3000 (admin/admin primera vez)                                 │
│  • Importar dashboard "k6 Prometheus" (ID 19665), filtrar por testid y env                  │
└─────────────────────────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────────────────────────┐
│  CALIDAD DE CÓDIGO (lint, formato, pre-commit)                                              │
├─────────────────────────────────────────────────────────────────────────────────────────────┤
│  Raíz del repo                                                                              │
│  ├── eslint.config.mjs      ← Globals k6, no-undef y reglas de paths y de capas             │
│  ├── .prettierrc.json       ← Formato (.prettierignore excluye md, txt, docs/ y .evidence/) │
│  ├── .editorconfig          ← Indentación, fin de línea y charset para el editor            │
│  ├── .lintstagedrc.json     ← Qué corre sobre los archivos en stage                         │
│  └── .husky/pre-commit      ← npx lint-staged en cada git commit (se activa con npm install)│
│                                                                                             │
│  npm run check  → lint + format:check (CI)   |   npm run lint:fix · npm run format          │
│  Pre-commit: eslint --fix + prettier --write sobre lo staged; si queda un error, bloquea.   │
└─────────────────────────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────────────────────────┐
│  DOCUMENTACIÓN (docs/)                                                                      │
├─────────────────────────────────────────────────────────────────────────────────────────────┤
│  Raíz del repo                                                                              │
│  ├── README.md                    ← Fuente de verdad: uso, variables, estructura y reglas   │
│  ├── Manual - Levantar QuickPizza en local.pdf   ← Cómo levantar el SUT (requisito)         │
│  └── docs/                                                                                  │
│      ├── arquitectura-quickpizza-k6.md  ← Este documento: detalle de cada componente        │
│      └── adaptar-a-otra-api.md          ← Qué se reescribe y qué no al llevarlo a otra API  │
│                                                                                             │
│  Si el README y este documento difieren, manda el README.                                   │
│  Prettier no formatea docs/ ni *.md: tablas y diagramas se mantienen a mano.                │
└─────────────────────────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────────────────────────┐
│  EVIDENCIA (.evidence/)                                                                     │
├─────────────────────────────────────────────────────────────────────────────────────────────┤
│  .evidence/                                                                                 │
│  ├── auth-strategy.md        ← Estrategia de autenticación (setup global, helper en shared/)│
│  ├── scenarios-opt-in.md     ← spike, soak y breakpoint: solicitados explícitamente         │
│  ├── tier-declared.md        ← Tier Conservative (p95<500ms, p99<1000ms, error<1%)          │
│  ├── tier-changelog.md       ← Historial de cambios en thresholds                           │
│  ├── traceability.md         ← Decisión de tags: testid y env (sin version ni tier)         │
│  └── smoke-1-1-*.md          ← Reporte de smoke 1 VU / 1 iteración (mock)                   │
└─────────────────────────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────────────────────────┐
│  EJECUCIÓN Y RESULTADOS                                                                     │
├─────────────────────────────────────────────────────────────────────────────────────────────┤
│  results/                                                                                   │
│  ├── linea-base-2026-12-06T14-00-00-000Z-summary.json  ← Resultados smoke                   │
│  ├── carga-2026-12-06T14-15-00-000Z-summary.json       ← Resultados load                    │
│  ├── estres-2026-12-06T14-30-00-000Z-summary.json      ← Resultados stress                  │
│  ├── spike-2026-12-06T14-45-00-000Z-summary.json       ← Resultados spike                   │
│  ├── soak-2026-12-06T15-30-00-000Z-summary.json        ← Resultados soak (2h)               │
│  └── breakpoint-2026-12-06T18-00-00-000Z-summary.json  ← Resultados breakpoint              │
│                                                                                             │
│  Cada JSON trae `metadata` (testid, env, scenario, generatedAt) y las métricas de k6.       │
│  Nota: results/ está en .gitignore (no se versiona).                                        │
└─────────────────────────────────────────────────────────────────────────────────────────────┘
```