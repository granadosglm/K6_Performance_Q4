// Carga (load): 100% de la carga sostenida esperada (10 VUs).
import { thresholdsCarga } from '../shared/thresholds.js';

export const options = {
  scenarios: {
    carga: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '2m', target: 10 },
        { duration: '8m', target: 10 },
        { duration: '2m', target: 0 },
      ],
      gracefulRampDown: '30s',
      tags: { scenario: 'carga' },
    },
  },
  thresholds: thresholdsCarga,
};
