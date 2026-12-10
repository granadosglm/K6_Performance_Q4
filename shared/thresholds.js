// QuickPizza-Performance — shared/thresholds.js
// Tier declarado: Conservative, ajustado por HU-PERF-001 (ver .evidence/tier-declared.md).
//
//   http_req_duration  p(95)<500ms, p(99)<1000ms
//   http_req_failed    rate<0.01
//   checks             rate>0.99
//
// Los mismos umbrales aplican a los 5 escenarios. En estres y spike un umbral que falla
// es el hallazgo (punto de quiebre), no un motivo para aflojarlo.
// Cualquier cambio requiere actualizar .evidence/tier-declared.md y .evidence/tier-changelog.md.

export const thresholds = {
  http_req_duration: ['p(95)<500', 'p(99)<1000'],
  http_req_failed: ['rate<0.01'],
  checks: ['rate>0.99'],
};

export const thresholdsBaseline = thresholds;
export const thresholdsCarga = thresholds;
export const thresholdsEstres = thresholds;
export const thresholdsSpike = thresholds;
export const thresholdsSoak = thresholds;
export const thresholdsBreakpoint = thresholds;
