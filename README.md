# K6_Performance_Q4
Arquetipo base Grafana K6. Hoy apunta a QuickPizza; para usarlo con otra API ver **[ADAPTING.md](ADAPTING.md)**.

## Estructura
```
main.js                  punto de entrada (genérico)
config/                  settings, profiles, sla (+ sla.json), data, env/<ENV>.json
lib/                     cliente HTTP y validación (genérico)
requests/                una función por petición de la API (específico)
scenarios/               flujos de negocio, registro y seed (específico)
data/                    CSV de prueba
templates/               plantillas para nuevas peticiones y flujos
results/                 resúmenes JSON (ignorado por git)
```

## Ejecución
```
k6 run main.js                                         # local + smoke
k6 run -e ENV=qa -e PROFILE=load main.js               # otro ambiente y perfil
k6 run -e BASE_URL=http://host:3333 -e VUS=5 -e DURATION=1m main.js
k6 run -e SCENARIO=pizza-flow -e SEED=false main.js
```
Prioridad de configuración: `-e` > `config/env/<ENV>.json` > default.

## Criterios
| ID | Dónde |
|---|---|
| B1 Config por ambiente | `config/settings.js`, `config/env/` |
| B2 Estructura reutilizable | `lib/`, `requests/`, `scenarios/`: un flujo nuevo compone funciones existentes |
| B3 Datos externos | `data/*.csv` + SharedArray en `config/data.js` |
| B4 Correlación | `login()` devuelve el token, `createPizza()` devuelve el id |
| B5 Validaciones y SLA | `lib/validate.js` en cada petición + `config/sla.json` (exit 99 si falla) |
