# Escenarios opt-in
Vocabulario: negocio (linea-base, carga, estres). spike, soak y breakpoint conservan el nombre k6.

| Escenario | Estado | Justificación |
|---|---|---|
| spike | activado | Solicitud explícita del usuario: "Implementar los 5 escenarios: linea-base, carga, estres, spike, soak". |
| soak | activado | Solicitud explícita del usuario (misma cita). Duración por defecto 2h, configurable con SOAK_DURATION. |
| breakpoint | activado | Solicitud explícita del usuario (2026-12-09, mejora M7 del checklist del arquetipo): encontrar el límite real del SUT, más allá del 300% de estres. ramping-arrival-rate 5→55 iteraciones/10s (~1000%) en 20 min, preAllocatedVUs 50 y maxVUs 200. No entra en la corrida por defecto de run-all.sh. Puede tumbar el SUT: ejecutar solo en el ambiente acordado. Umbrales del tier; solo http_req_failed aborta la corrida (la tasa es acumulada, así que el aborto llega con retraso: ubicar el punto exacto en Grafana por testid). Si aparece dropped_iterations, el límite es del generador, no del SUT. |