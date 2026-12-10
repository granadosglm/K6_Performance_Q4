// QuickPizza-Performance — shared/handle-summary.js
// handleSummary compartido, re-exportado desde cada tests/{escenario}/main.js.
// Salida: results/{escenario}-{timestamp}-summary.json (la carpeta results/ debe existir: k6 no la crea) + textSummary en stdout.
// SCENARIO_NAME, TESTID y K6_ENV se inyectan con -e desde run-all.sh (scripts npm incluidos).
// El JSON incluye un bloque `metadata` (testid, env, scenario) para ligar el resultado con la
// corrida en Grafana. El nombre del archivo no cambia.

import { textSummary } from 'https://jslib.k6.io/k6-summary/0.0.2/index.js';

export function handleSummary(data) {
  const now = new Date();
  const timestamp = now.toISOString().replace(/[:.]/g, '-');
  const scenarioName = __ENV.SCENARIO_NAME || 'default';
  const metadata = {
    testid: __ENV.TESTID || 'adhoc',
    env: __ENV.K6_ENV || 'local',
    scenario: scenarioName,
    generatedAt: now.toISOString(),
  };
  return {
    [`results/${scenarioName}-${timestamp}-summary.json`]: JSON.stringify({ metadata, ...data }, null, 2),
    stdout: textSummary(data, { indent: ' ', enableColors: true }),
  };
}
