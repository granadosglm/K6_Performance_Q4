// Línea Base (smoke): ~30% de la carga sostenida (3 de 10 VUs). Valida el flujo y fija el baseline.
import { thresholdsBaseline } from '../shared/thresholds.js';

export const options = {
  scenarios: {
    'linea-base': {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '1m', target: 3 },
        { duration: '3m', target: 3 },
        { duration: '1m', target: 0 },
      ],
      gracefulRampDown: '30s',
      tags: { scenario: 'linea-base' },
    },
  },
  thresholds: thresholdsBaseline,
};
