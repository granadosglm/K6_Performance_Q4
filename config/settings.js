// ============================================================================
// CONFIGURACIÓN (B1). Núcleo genérico: no depende de la API bajo prueba.
// Prioridad:  -e VARIABLE  >  config/env/<ENV>.json  >  valor por defecto
//
//   ENV        ambiente (local, qa, ...)  -> archivo config/env/<ENV>.json
//   BASE_URL   URL base de la API
//   PROFILE    smoke | load | stress      -> config/profiles.js
//   SCENARIO   flujos a correr, separados por coma (ver scenarios/index.js)
//   VUS        usuarios virtuales (perfil constant-vus)
//   RATE       iteraciones por segundo (perfil constant-arrival-rate)
//   DURATION   duración (constant-vus y constant-arrival-rate), ej. 30s
//   RUN_ID     nombre de la carpeta de resultados (lo pone run.sh)
//   THINK_TIME segundos de pausa entre iteraciones
//   SEED       false para no crear datos previos en setup()
// ============================================================================
const ENV = __ENV.ENV || 'local';

let file;
try {
  file = JSON.parse(open(`./env/${ENV}.json`));
} catch (e) {
  throw new Error(`No existe config/env/${ENV}.json (ENV=${ENV}). Crea el archivo o usa un ENV válido.`);
}

const pick = (name, fallback) => (__ENV[name] !== undefined && __ENV[name] !== '' ? __ENV[name] : fallback);

export const settings = {
  env: ENV,
  baseUrl: pick('BASE_URL', file.baseUrl),
  profile: pick('PROFILE', file.profile || 'smoke'),
  scenarios: pick('SCENARIO', file.scenario || 'pizza-flow').split(',').map((s) => s.trim()),
  vus: Number(pick('VUS', 0)),
  rate: Number(pick('RATE', 0)),
  duration: pick('DURATION', ''),
  thinkTime: Number(pick('THINK_TIME', 1)),
  seed: pick('SEED', 'true') !== 'false',
  runId: pick('RUN_ID', ''),
  slaOverrides: file.sla || {},
};

if (!settings.baseUrl || settings.baseUrl.includes('CAMBIAR')) {
  throw new Error(`baseUrl no configurada para ENV=${ENV}. Edita config/env/${ENV}.json o pasa -e BASE_URL=...`);
}
