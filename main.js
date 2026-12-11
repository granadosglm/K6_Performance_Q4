// ============================================================================
// PUNTO DE ENTRADA (núcleo genérico). Normalmente NO se edita al cambiar de API.
// Qué cambiar según el caso: ver ADAPTING.md
// ============================================================================
import { settings } from './config/settings.js';
import { buildProfile } from './config/profiles.js';
import { buildThresholds } from './config/sla.js';
import { flows } from './scenarios/index.js';
import { seed } from './scenarios/seed.js';
import { assertApiIsUp } from './requests/health.js';
import { textSummary } from 'https://jslib.k6.io/k6-summary/0.0.1/index.js';

// Un escenario k6 por cada flujo pedido; todos entran por default() y se despachan por FLOW.
const scenarios = {};
settings.scenarios.forEach((name) => {
  if (!flows[name]) throw new Error(`Flujo desconocido: '${name}'. Disponibles: ${Object.keys(flows).join(', ')}`);
  scenarios[name] = { ...buildProfile(), env: { FLOW: name } };
});

export const options = { scenarios, thresholds: buildThresholds() };

export function setup() {
  assertApiIsUp();
  if (settings.seed) seed();
}

export default function () {
  flows[__ENV.FLOW]();
}

// B7: cada ejecución deja su reporte en results/ (summary.txt + summary.json).
// Con run.sh quedan en results/<RUN_ID>/ junto a report.html (dashboard nativo de k6).
// Sin run.sh (k6 run directo) k6 no crea carpetas, así que se guardan planos en results/.
export function handleSummary(data) {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const prefix = settings.runId ? `results/${settings.runId}/` : `results/${settings.env}-${settings.profile}-${stamp}-`;
  return {
    stdout: textSummary(data, { indent: ' ', enableColors: true }),
    [`${prefix}summary.txt`]: textSummary(data, { indent: ' ', enableColors: false }),
    [`${prefix}summary.json`]: JSON.stringify(data, null, 2),
  };
}
