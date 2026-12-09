// Breakpoint (opt-in, ver .evidence/scenarios-opt-in.md): sube la tasa de iteraciones sin objetivo de
// negocio hasta encontrar el punto de quiebre. A diferencia de estres (100% -> 300%), no valida un
// objetivo: busca el límite. Puede tumbar el SUT: correrlo solo en el ambiente acordado.
//
// Escala igual que estres: tasa por 10s, una iteración dura ~18s y 100% ~ 5.5 iteraciones cada 10s.
// De 5 a 55 iteraciones/10s (~1000%) en 20 min; a 55 se necesitan ~100 VUs con el SUT sano,
// y maxVUs deja margen para cuando se degrada.
//
// Los umbrales son los del Tier. Solo http_req_failed aborta la corrida (mismo valor del Tier) para no
// seguir castigando al SUT una vez roto; p95/p99 no abortan, el punto donde cruzan se ve en Grafana.
// Si aparece dropped_iterations, k6 se quedó sin VUs: ese límite es del generador, no del SUT.
import { thresholdsBreakpoint } from '../shared/thresholds.js';

export const options = {
  scenarios: {
    breakpoint: {
      executor: 'ramping-arrival-rate',
      startRate: 5,
      timeUnit: '10s',
      preAllocatedVUs: 50,
      maxVUs: 200,
      stages: [
        { duration: '20m', target: 55 },
      ],
      tags: { scenario: 'breakpoint' },
    },
  },
  thresholds: {
    ...thresholdsBreakpoint,
    http_req_failed: thresholdsBreakpoint.http_req_failed.map((threshold) => ({
      threshold,
      abortOnFail: true,
      delayAbortEval: '1m',
    })),
  },
};
