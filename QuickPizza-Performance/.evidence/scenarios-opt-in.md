# Escenarios opt-in
Vocabulario: negocio (linea-base, carga, estres). spike y soak conservan el nombre k6.

| Escenario | Estado | Justificación |
|---|---|---|
| spike | activado | Solicitud explícita del usuario: "Implementar los 5 escenarios: linea-base, carga, estres, spike, soak". |
| soak | activado | Solicitud explícita del usuario (misma cita). Duración por defecto 2h, configurable con SOAK_DURATION. |
