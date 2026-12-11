# Guía de adaptación a otra API

El arquetipo tiene dos zonas. Al cambiar de proyecto solo se toca la zona 2.

## Zona 1: núcleo genérico (no se edita)
| Archivo | Función |
|---|---|
| `main.js` | Arma escenarios, thresholds, setup y resumen |
| `run.sh` | Ejecuta y deja el reporte HTML, texto y JSON en `results/` |
| `lib/http-client.js` | Cliente HTTP: baseUrl, JSON, tag `name` obligatorio |
| `lib/validate.js` | Valida status + campos de la respuesta |
| `config/settings.js` | Lee `-e` y `config/env/<ENV>.json` |
| `config/profiles.js` | Perfiles smoke / load / stress / spike / soak |
| `config/sla.js` | Convierte `config/sla.json` en thresholds |
| `config/data.js` | Carga CSV con SharedArray |

## Zona 2: específico de la API (se reescribe)
| Archivo | Qué poner |
|---|---|
| `config/env/<ENV>.json` | `baseUrl`, perfil por defecto, overrides de SLA |
| `config/sla.json` | Tiempos y tasas aceptables: global, por petición y por perfil |
| `data/*.csv` | Datos de prueba |
| `requests/endpoints.js` | Rutas, incluida `health` (`null` si la API no tiene) |
| `requests/headers.js` | Esquema de autenticación (token, Bearer, API key) |
| `requests/*.js` | Una función por petición: llama, valida, devuelve lo correlacionado |
| `scenarios/*-flow.js` | Flujos de negocio (solo orquestan funciones de `requests/`) |
| `scenarios/index.js` | Registro de flujos |
| `scenarios/seed.js` | Datos previos requeridos (o dejar vacío) |

## Pasos para migrar a otra API
1. Crear `config/env/<ENV>.json` con la `baseUrl` real.
2. Reemplazar `data/users.csv` con las columnas que use la nueva API.
3. Reescribir `requests/endpoints.js` y `requests/headers.js`.
4. Reescribir `requests/auth.js` (login y token). Si la API no autentica, borrar auth y los `token` de los flujos.
5. Crear una función por petición con `templates/new-request.template.js`. Reglas:
   - `name` fijo, sin ids (es la etiqueta de la métrica).
   - Usar `validate()` con status y al menos un campo del body.
   - Devolver el valor que la siguiente petición necesite (token, id).
6. Crear el flujo con `templates/new-flow.template.js` y registrarlo en `scenarios/index.js`.
7. Ajustar `scenarios/seed.js` y el valor de `scenario` por defecto en `config/settings.js` (`'pizza-flow'`).
8. Primera corrida: `k6 run -e PROFILE=smoke main.js`. Con los tiempos reales, ajustar `config/sla.json`.
9. Borrar los archivos de QuickPizza que ya no apliquen (`requests/pizza.js`, `requests/ratings.js`, `scenarios/pizza-flow.js`).

## Tareas frecuentes
| Quiero... | Hago... |
|---|---|
| Otro ambiente | Nuevo `config/env/<ENV>.json` y `-e ENV=<ENV>` |
| Cambiar la URL sin editar archivos | `-e BASE_URL=...` |
| Más carga | `-e PROFILE=load` o un perfil nuevo en `config/profiles.js` |
| Endurecer un SLA | Editar `config/sla.json` (o `sla` en el env) |
| SLA propio para una petición | Agregar su `name` bajo `requests` en `config/sla.json` |
| Otro flujo | Archivo en `scenarios/`, registrarlo en `index.js`, correr con `-e SCENARIO=...` |
| Varios flujos a la vez | `-e SCENARIO=flujo1,flujo2` |
| Otro dataset | CSV en `data/` y una línea `loadCsv(...)` en `config/data.js` |

## Reglas de buenas prácticas
- Los flujos no contienen URLs ni `http.*`; solo llaman a `requests/`.
- Ninguna credencial real en el repo. Para secretos usar `-e TOKEN=...` y leerlo con `__ENV`.
- `name` fijo en cada petición. Si falta, el cliente lanza error.
- Un fallo de umbral hace que k6 termine con código 99, útil para CI.
