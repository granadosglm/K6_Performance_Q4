// Soak (opt-in, ver .evidence/scenarios-opt-in.md): carga sostenida prolongada (10 VUs).
// Duración por defecto 2h; se cambia con -e SOAK_DURATION=4h.
import { config } from '../shared/config.js';
import { thresholdsSoak } from '../shared/thresholds.js';

export const options = {
  scenarios: {
    soak: {
      executor: 'constant-vus',
      vus: 10,
      duration: config.soakDuration,
      gracefulStop: '30s',
      tags: { scenario: 'soak' },
    },
  },
  thresholds: thresholdsSoak,
};
