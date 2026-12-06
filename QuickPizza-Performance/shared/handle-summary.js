// QuickPizza-Performance — shared/handle-summary.js
// handleSummary compartido, re-exportado desde cada tests/{escenario}/main.js.
// Salida: results/{escenario}-{timestamp}-summary.json (la carpeta results/ debe existir: k6 no la crea) + textSummary en stdout.
// SCENARIO_NAME se inyecta con -e SCENARIO_NAME=<escenario> (run-all.sh y scripts npm).

import { textSummary } from 'https://jslib.k6.io/k6-summary/0.0.2/index.js';

export function handleSummary(data) {
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const scenarioName = __ENV.SCENARIO_NAME || 'default';
  return {
    [`results/${scenarioName}-${timestamp}-summary.json`]: JSON.stringify(data, null, 2),
    stdout: textSummary(data, { indent: ' ', enableColors: true }),
  };
}
