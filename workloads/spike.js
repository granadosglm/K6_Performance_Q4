// Spike (opt-in, ver .evidence/scenarios-opt-in.md): pico súbito de 3 a 40 VUs y recuperación.
import { thresholdsSpike } from '../shared/thresholds.js';

export const options = {
  scenarios: {
    spike: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '1m', target: 3 },
        { duration: '30s', target: 40 },
        { duration: '1m', target: 40 },
        { duration: '30s', target: 3 },
        { duration: '2m', target: 3 },
        { duration: '30s', target: 0 },
      ],
      gracefulRampDown: '30s',
      tags: { scenario: 'spike' },
    },
  },
  thresholds: thresholdsSpike,
};
