// B5: convierte config/sla.json en thresholds de k6. Núcleo genérico.
// Precedencia: sla.json  <  sla.json.profiles[PROFILE]  <  'sla' del ambiente.
import { settings } from './settings.js';

const base = JSON.parse(open('./sla.json'));

function merge(a, b) {
  const out = { global: { ...(a.global || {}), ...(b.global || {}) }, requests: { ...(a.requests || {}) } };
  Object.entries(b.requests || {}).forEach(([k, v]) => { out.requests[k] = { ...(out.requests[k] || {}), ...v }; });
  return out;
}

const effective = merge(merge(base, (base.profiles || {})[settings.profile] || {}), settings.slaOverrides);

export function buildThresholds() {
  const { global, requests } = effective;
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
