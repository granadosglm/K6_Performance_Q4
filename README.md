# K6_Performance_Q4: arquetipo base K6

Arquetipo de pruebas de performance con [Grafana k6](https://k6.io). Viene configurado contra **QuickPizza** (aplicación de práctica de Grafana Labs, en local) y está pensado para cambiarse a otra API tocando pocos archivos (ver [ADAPTING.md](ADAPTING.md)).

> Genera carga solo contra tu copia local (`localhost`), nunca contra ambientes de clientes.

## 1. Requisitos
- k6 (`brew install k6`). Probado con v0.56.
- Podman o Docker para QuickPizza.

## 2. Levantar QuickPizza
```bash
podman machine start        # solo macOS, si la máquina está apagada
podman run -d --name quickpizza -p 3333:3333 ghcr.io/grafana/quickpizza-local:latest
```
Con Docker o Rancher Desktop cambia `podman` por `docker`. La primera vez descarga la imagen.

Verificar: `curl localhost:3333/ready` responde 200 (o abre http://localhost:3333).

| Para | Comando |
|---|---|
| Detener | `podman stop quickpizza` |
| Volver a iniciar | `podman start quickpizza` |
| Ver si corre | `podman ps` |
| Empezar de cero | `podman rm -f quickpizza` y repetir `run` |

## 3. Ejecutar
```bash
./run.sh smoke              # prueba rápida de 30 s (perfil smoke, ambiente local)
./run.sh load               # carga normal, ~5 min
./run.sh stress local       # perfil y ambiente explícitos
./run.sh smoke local -e DURATION=20s -e VUS=2     # parámetros extra de k6
```
`run.sh` valida que k6 exista, ejecuta la prueba y deja el reporte. Equivale a `k6 run -e PROFILE=smoke main.js` más el reporte HTML.

### Ejecutar con `k6` directo (sin `run.sh`) y ver el dashboard en vivo
Sirve en cualquier sistema donde no se pueda usar el script. El dashboard es una página web que k6 abre mientras corre la prueba, con gráficas que se actualizan en tiempo real. Se activa con variables de entorno, que hay que definir **antes** de ejecutar `k6`.

**macOS / Linux (bash o zsh):**
```bash
# 1. Variables de entorno del dashboard
export K6_WEB_DASHBOARD=true                                   # activa el dashboard
export K6_WEB_DASHBOARD_EXPORT=results/manual/report.html      # guarda el HTML al terminar (opcional)
mkdir -p results/manual                                        # k6 no crea la carpeta

# 2. Ejecutar
k6 run -e PROFILE=smoke main.js
```

**Windows (PowerShell):**
```powershell
$env:K6_WEB_DASHBOARD = "true"
$env:K6_WEB_DASHBOARD_EXPORT = "results/manual/report.html"
New-Item -ItemType Directory -Force results/manual | Out-Null
k6 run -e PROFILE=smoke main.js
```

Al iniciar, k6 imprime `web dashboard: http://127.0.0.1:5665`. Abre esa dirección en el navegador **mientras la prueba corre**. Al terminar, el servidor se cierra y queda el archivo `report.html`.

| Variable | Para qué sirve |
|---|---|
| `K6_WEB_DASHBOARD=true` | Activa el dashboard en vivo (obligatoria) |
| `K6_WEB_DASHBOARD_EXPORT=<ruta>` | Guarda el reporte HTML al terminar |
| `K6_WEB_DASHBOARD_PORT=<puerto>` | Cambia el puerto (por defecto 5665). `-1` desactiva la página en vivo y deja solo el archivo |
| `K6_WEB_DASHBOARD_PERIOD=<tiempo>` | Cada cuánto actualiza (por defecto `10s`) |

Notas:
- Las variables `K6_*` son de la terminal. Los parámetros de la prueba (`PROFILE`, `ENV`, `DURATION`...) van con `-e`, como en el resto de este README.
- Sin `RUN_ID`, `summary.txt` y `summary.json` se guardan planos en `results/`, con la fecha en el nombre. `run.sh` los agrupa en una carpeta.
- Para quitar el dashboard en esa terminal: `unset K6_WEB_DASHBOARD K6_WEB_DASHBOARD_EXPORT`.
- Si el puerto 5665 está ocupado, usa `K6_WEB_DASHBOARD_PORT=5666`.
- Si la prueba dura menos de unos 10 s, el HTML no se genera.

Antes de generar carga, la prueba consulta `GET /ready`. Si la API no responde, se detiene con un mensaje claro.

### Perfiles de carga (B6): un solo parámetro `PROFILE`
| Perfil | Executor | Qué hace | Duración |
|---|---|---|---|
| `smoke` | constant-vus | 1 usuario, verifica que el flujo funciona | 30 s |
| `load` | ramping-vus | sube a 10 usuarios, sostiene, baja | 5 min |
| `stress` | ramping-vus | escalones de 10, 25 y 50 usuarios | 6 min |
| `spike` | ramping-vus | salta de 2 a 50 usuarios en 10 s y vuelve | ~3 min |
| `soak` | constant-arrival-rate | 3 iteraciones por segundo sostenidas | 30 min |

Ajustes opcionales: `-e VUS=` (smoke), `-e RATE=` y `-e DURATION=` (soak y smoke). Los perfiles con rampas se cambian en `config/profiles.js`.

### Configuración por parámetro o archivo (B1)
Prioridad: `-e VARIABLE` > `config/env/<ENV>.json` > valor por defecto.

| Variable | Qué cambia | Ejemplo |
|---|---|---|
| `ENV` | archivo `config/env/<ENV>.json` | `-e ENV=qa` |
| `BASE_URL` | URL de la API | `-e BASE_URL=http://localhost:3333` |
| `PROFILE` | perfil de carga | `-e PROFILE=load` |
| `SCENARIO` | flujos a correr, separados por coma | `-e SCENARIO=pizza-flow` |
| `VUS`, `RATE`, `DURATION` | ajustes del perfil | `-e DURATION=2m` |
| `THINK_TIME` | pausa entre iteraciones (s) | `-e THINK_TIME=2` |
| `SEED` | `false` para no crear usuarios previos | `-e SEED=false` |

## 4. Reporte (B7) y cómo leerlo
Cada ejecución con `run.sh` crea `results/<ambiente>-<perfil>-<fecha>/`:

| Archivo | Contenido |
|---|---|
| `report.html` | Reporte nativo de k6 (dashboard). Ábrelo en el navegador, trae gráficas en el tiempo |
| `summary.txt` | El mismo resumen que se ve en la terminal |
| `summary.json` | Datos completos para procesar o comparar corridas |

Con `k6 run` directo (sin `run.sh`) se guardan `summary.txt` y `summary.json` en `results/`, y el HTML solo si defines las variables de la sección 3.
Para ver el dashboard en vivo con `run.sh`: `K6_WEB_DASHBOARD_PORT=5665 ./run.sh load` y abrir http://localhost:5665.
El HTML no se genera en corridas de menos de unos 10 s (el dashboard necesita al menos un período de datos).

### Qué mirar en el resumen
| Métrica | Cómo leerla |
|---|---|
| `✓` / `✗` junto a una métrica | Su umbral SLA se cumplió o se rompió |
| `checks` | % de validaciones correctas. Debe estar sobre 99% |
| `http_req_failed` | % de peticiones con error. Debe estar bajo 1% |
| `http_req_duration` p(95), p(99) | El 95% (o 99%) de las peticiones fue más rápido que ese valor |
| `{ name:login }` | Lo mismo, pero solo para esa petición |
| `iterations` | Cuántas veces se completó el flujo completo |
| `vus_max` | Máximo de usuarios simultáneos alcanzado |

### Código de salida
| Código | Significa |
|---|---|
| 0 | Todos los umbrales se cumplieron |
| 99 | Algún umbral SLA se rompió: la ejecución se considera fallida |
| otro | Error de ejecución (script, configuración, API caída) |

Los umbrales (SLA) se editan en `config/sla.json`: valores globales, por petición y por perfil.

## 5. Estructura
```
main.js            punto de entrada (genérico)
run.sh             ejecuta y arma el reporte
config/            settings, profiles, sla (+ sla.json), data, env/<ENV>.json
lib/               cliente HTTP y validación (genérico)
requests/          una función por petición de la API (específico)
scenarios/         flujos de negocio, registro de flujos y seed (específico)
data/              CSV de prueba
templates/         plantillas para nuevas peticiones y flujos
results/           reportes (ignorado por git)
```

## 6. Criterios cubiertos
| ID | Criterio | Dónde |
|---|---|---|
| B1 | Configuración por ambiente | `config/settings.js`, `config/env/`, variables `__ENV` |
| B2 | Estructura reutilizable | `lib/`, `requests/`, `scenarios/`, `config/` |
| B3 | Datos externos | `data/users.csv` con SharedArray (`config/data.js`) |
| B4 | Correlación | `login()` devuelve el token y `createPizza()` el id, usados en las peticiones siguientes |
| B5 | Validaciones y umbrales | `lib/validate.js` + `config/sla.json` (exit 99 si falla) |
| B6 | Perfiles por parámetro | `config/profiles.js` (`-e PROFILE=`) |
| B7 | Reporte y guía | `handleSummary()` + dashboard nativo (`run.sh`) + este README |

## 7. Usarlo con otra API
Ver [ADAPTING.md](ADAPTING.md): qué archivos son genéricos, cuáles se reescriben y los pasos de migración.

## 8. Problemas frecuentes
| Síntoma | Causa y solución |
|---|---|
| `La API no responde (GET /ready ...)` | QuickPizza apagada. `podman machine start` y `podman start quickpizza` |
| `Cannot connect to Podman` | La máquina de Podman está apagada: `podman machine start` |
| `No existe config/env/<ENV>.json` | El valor de `ENV` no tiene archivo. Créalo o usa `local` |
| `baseUrl no configurada` | `config/env/qa.json` tiene el marcador `CAMBIAR`. Pon la URL real |
| Sale 99 | Un umbral se rompió. Mira las líneas con `✗` en `summary.txt` |
| No aparece `report.html` | La corrida duró menos de ~10 s |
