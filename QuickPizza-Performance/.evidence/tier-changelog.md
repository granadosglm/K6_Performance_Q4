# Tier changelog
Sin cambios de valores desde la declaración inicial. Todo cambio de umbrales registra aquí razón y commit.

## 2026-12-09 — Alcance: se agrega breakpoint (sin cambio de valores)
- Razón: nuevo escenario opt-in `breakpoint` (ver scenarios-opt-in.md). Se agrega `thresholdsBreakpoint` en shared/thresholds.js como alias del tier; hereda p95<500, p99<1000, error_rate<0.01 y checks>0.99.
- Particularidad: en workloads/breakpoint.js, http_req_failed se declara con abortOnFail (delayAbortEval 1m), derivado del valor del tier, para no seguir castigando al SUT una vez roto.
- Commit: pendiente