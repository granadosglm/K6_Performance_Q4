// ============================================================================
// PUNTO DE ENTRADA (núcleo genérico). Normalmente NO se edita al cambiar de API.
// Qué cambiar según el caso: ver ADAPTING.md
// ============================================================================
import { settings } from './config/settings.js';
import { buildProfile } from './config/profiles.js';
import { buildThresholds } from './config/sla.js';
import { flows } from './scenarios/index.js';
import { seed } from './scenarios/seed.js';
import { textSummary } from 'https://jslib.k6.io/k6-summary/0.0.1/index.js';

// Un escenario k6 por cada flujo pedido; todos entran por default() y se despachan por FLOW.
const scenarios = {};
settings.scenarios.forEach((name) => {
  if (!flows[name]) throw new Error(`Flujo desconocido: '${name}'. Disponibles: ${Object.keys(flows).join(', ')}`);
  scenarios[name] = { ...buildProfile(), env: { FLOW: name } };
});

export const options = { scenarios, thresholds: buildThresholds() };

export function setup() {
  if (settings.seed) seed();
}

export default function () {
  flows[__ENV.FLOW]();
}

export function handleSummary(data) {
  return {
    stdout: textSummary(data, { indent: ' ', enableColors: true }),
    [`results/${settings.env}-${settings.profile}-summary.json`]: JSON.stringify(data, null, 2),
  };
}
