// Estrés (stress): 100% -> 200% -> 300% de la carga sostenida, controlando la tasa de iteraciones.
// Una iteración dura ~18s (5 pausas de 1-5s + pausa final), así que 10 VUs ~ 5.5 iteraciones cada 10s.
// preAllocatedVUs ~ tasa x duración de iteración; maxVUs deja margen cuando el SUT se degrada.
import { thresholdsEstres } from '../shared/thresholds.js';

export const options = {
  scenarios: {
    estres: {
      executor: 'ramping-arrival-rate',
      startRate: 5,
      timeUnit: '10s',
      preAllocatedVUs: 30,
      maxVUs: 80,
      stages: [
        { duration: '2m', target: 6 },   // ~100%
        { duration: '3m', target: 11 },  // ~200%
        { duration: '3m', target: 17 },  // ~300%
        { duration: '2m', target: 0 },
      ],
      tags: { scenario: 'estres' },
    },
  },
  thresholds: thresholdsEstres,
};
