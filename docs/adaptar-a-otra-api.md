# Guía de adaptación a otra API

Este repo es un arquetipo: hoy apunta a QuickPizza, pero la estructura sirve para probar el rendimiento de cualquier API HTTP con k6. Esta guía dice qué se deja intacto y qué se reescribe al llevarlo a otro proyecto. Para el uso diario del repo, ver el [README](../README.md); si difieren, manda el README.

## Para qué sirve

- **Reutilizar sin rediseñar.** Quien lo clone para otra API solo cambia lo que es propio de esa API; las capas, los tags, los checks y los escenarios de carga ya están resueltos.
- **Saber dónde tocar.** Evita editar el núcleo por error y que cada equipo termine con una variante distinta del arquetipo.
- **Mantener la trazabilidad.** El orden de los pasos incluye actualizar `.evidence/`, para que los umbrales y las decisiones del proyecto nuevo queden justificados.

## Zona 1: núcleo genérico (no se edita)

| Archivo | Función |
|---|---|
| `shared/validations.js` | `statusIs`, `hasField`, `fieldEquals` y `checkEndpoint`: cómo validar |
| `shared/handle-summary.js` | Escribe `results/*.json` con `metadata` (testid, env, scenario) |
| `shared/endpoints.js` (función `endpoint()`) | Deriva `name`, `url()`, `tags` y `label` de cada endpoint. Solo cambia la tabla `ENDPOINTS` |
| `shared/utils.js` (`safeJson`, `getDefaultHeaders`, `randomIntBetween`) | Helpers sin relación con la API |
| `workloads/*.js` | Un perfil de carga por escenario (executor, etapas). Solo se ajustan VUs y duraciones |
| `tests/<escenario>/main.js` | Re-export de workload, scenario y `handleSummary`. Solo cambia la ruta del scenario |
| `run-all.sh` y scripts de `package.json` | Orquestación: tags `testid` y `env`, Prometheus opcional |
| `eslint.config.mjs`, `.prettierrc.json`, `.husky/` | Reglas de capas y formato |

## Zona 2: específico de la API (se reescribe)

| Archivo | Qué poner |
|---|---|
| `shared/config.js` | `baseUrl` por defecto y variables de autenticación que use la API |
| `shared/endpoints.js` (tabla `ENDPOINTS`) | Método, path con `{id}` y `step` de cada endpoint |
| `shared/data/data-shares.js` | Enums y constantes del spec de la API |
| `shared/utils.js` (esquema de auth y builders) | `getAuthHeaders` (Token, Bearer, API key), `buildCredentials` y los builders de payload |
| `services/<api>-service.js` | Una función por endpoint: request, checks propios y `return res` |
| `services/auth.js` | Registro, login y refresh de token (o se borra si la API no autentica) |
| `scenarios/<flujo>.js` | El flujo de negocio: orden de pasos, correlación de IDs, esperas |
| `shared/thresholds.js` | Umbrales del Tier, calibrados con la API nueva |
| `.evidence/*.md` | Tier, auth, trazabilidad y escenarios opt-in del proyecto nuevo |
| `README.md`, `docs/arquitectura-*.md`, manual en PDF | Descripción del SUT, flujo de negocio y cómo levantarlo |

## Pasos para migrar a otra API

1. **Renombrar el proyecto.** `name` y `description` en `package.json`, el título del README y el nombre del archivo `services/quickpizza-service.js` (por ejemplo `services/<api>-service.js`).
2. **`shared/config.js` y `run-all.sh`.** Cambiar el `BASE_URL` por defecto (aparece en ambos) y las variables de autenticación que apliquen.
3. **`shared/endpoints.js`.** Reescribir la tabla `ENDPOINTS` con los endpoints reales. La clave es el nombre de la función del servicio; el `step` agrupa los pasos del flujo (`auth`, `catalog`, `rate`, etc.).
4. **`eslint.config.mjs`.** La regla que prohíbe paths escritos a mano busca el texto `/api/`. Si la API usa otro prefijo (`/v1/`, `/rest/`), cambiarlo en las dos líneas `no-restricted-syntax`; si no, la regla deja de proteger.
5. **`shared/data/data-shares.js` y `shared/utils.js`.** Reemplazar los enums y los builders de QuickPizza (`buildRestrictionsBody`, `buildRatingBody`, `randomIngredientType`) por los de la API. Variar los datos en cada iteración para evitar aciertos artificiales de caché. Ajustar `getAuthHeaders` al esquema de autenticación.
6. **`services/<api>-service.js`.** Una función por endpoint, con el mismo patrón de las existentes:
   - Tomar el endpoint de `ENDPOINTS`.
   - Llamar con `ep.url(...)` y `tags: ep.tags`.
   - Validar con `checkEndpoint(res, ep, {...})`: status y al menos un campo del body.
   - Devolver `res`; el scenario extrae los IDs con `safeJson`.
7. **`services/auth.js`.** Adaptar registro y login a la API. Si solo exige un token fijo, basta con `AUTH_TOKEN`. Si no autentica, borrar el archivo, quitar `setup`, `resolveToken` e `isUnauthorized` del scenario y las variables `AUTH_*` de `config.js`.
8. **`scenarios/<flujo>.js`.** Reemplazar `pizza-rating.js` por el flujo nuevo, con la misma forma: un `group`, guard clauses por cada ID dependiente, `think()` entre pasos y `isUnauthorized` tras cada llamada. No define `options` ni llama a `k6/http` (lo hace cumplir el lint). Cambiar el import en los seis `tests/*/main.js`.
9. **`workloads/*.js`.** Dejarlos como están en la primera corrida. Ajustar VUs y duraciones solo cuando se conozca la carga real esperada de la API.
10. **Primera corrida.** `npm run check` y luego `npm run linea-base` (1 VU, 1 iteración). Debe pasar todo antes de subir carga.
11. **Umbrales.** No copiar los valores del Tier Conservative de QuickPizza. Declarar los de la API nueva en `shared/thresholds.js`, o calibrarlos con datos de las primeras corridas, y dejar el criterio en `.evidence/tier-declared.md` y `.evidence/tier-changelog.md`.
12. **Evidencia y documentación.** Reescribir `.evidence/` (borrar `smoke-1-1-*.md`, que es de QuickPizza), el README, el diagrama de `docs/` y el manual de instalación del SUT.

## Tareas frecuentes

| Quiero... | Hago... |
|---|---|
| Otro ambiente | `K6_ENV=qa BASE_URL=https://... npm run carga` |
| Un token ya emitido | `AUTH_TOKEN=... npm run carga` (no registra ni hace login) |
| Correr un solo escenario | `npm run linea-base`, `npm run carga`, etc. |
| Más carga | Editar `stages` o `target` en `workloads/<escenario>.js` |
| Endurecer un umbral | Editar `shared/thresholds.js` y actualizar `.evidence/tier-declared.md` y `tier-changelog.md` |
| Otro escenario de carga | Seguir "Agregar un escenario o perfil nuevo" del README |
| Otro endpoint | Seguir "Agregar un endpoint nuevo" del README |
| Ver las métricas en Grafana | `PROMETHEUS=true npm run carga` con la observabilidad levantada |

## Reglas de buenas prácticas

- Los scenarios no contienen URLs ni `http.*`: solo llaman a `services/`.
- Los paths viven únicamente en `shared/endpoints.js`.
- Ninguna credencial real en el repo: todo llega por variables de entorno (`__ENV`).
- El tag `name` sale del template (`GET /api/pizza/{id}`), sin host ni ID real, para no multiplicar las series en Prometheus.
- Un umbral que falla hace que k6 termine con código 99, útil como compuerta en CI.
- Antes de commitear: `npm run check` (lo ejecuta también el hook de pre-commit sobre los archivos en stage).