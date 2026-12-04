// B5: convierte config/sla.json (+ overrides del ambiente) en thresholds de k6.
// Núcleo genérico. Para cambiar números edita el JSON, no este archivo.
import { settings } from './settings.js';

const base = JSON.parse(open('./sla.json'));
const o = settings.slaOverrides;

const global = { ...base.global, ...(o.global || {}) };
const requests = { ...base.requests };
Object.entries(o.requests || {}).forEach(([k, v]) => { requests[k] = { ...(requests[k] || {}), ...v }; });

export function buildThresholds() {
  const t = {
    http_req_failed: [`rate<${global.errorRate}`],
    http_req_duration: [`p(95)<${global.p95}`, `p(99)<${global.p99}`],
    checks: [`rate>${global.checksRate}`],
  };
  // Un umbral por petición, usando el tag `name` que pone lib/http-client.js
  Object.entries(requests).forEach(([name, sla]) => {
    const rules = [];
    if (sla.p95) rules.push(`p(95)<${sla.p95}`);
    if (sla.p99) rules.push(`p(99)<${sla.p99}`);
    if (rules.length) t[`http_req_duration{name:${name}}`] = rules;
  });
  return t;
}
