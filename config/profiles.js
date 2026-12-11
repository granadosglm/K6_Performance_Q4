// ============================================================================
// B6: PERFILES DE CARGA. Un solo parámetro:  -e PROFILE=<nombre>
//
//  perfil  | executor               | qué simula
//  --------|------------------------|---------------------------------------------
//  smoke   | constant-vus           | 1 usuario, validar que el flujo funciona
//  load    | ramping-vus            | carga normal sostenida (10 VUs)
//  stress  | ramping-vus            | escalones crecientes hasta encontrar el límite
//  spike   | ramping-vus            | salto brusco de usuarios y regreso
//  soak    | constant-arrival-rate  | tasa constante por mucho tiempo (resistencia)
//
// Ajustes opcionales (solo donde aplican):
//   -e VUS=5      constant-vus
//   -e RATE=10    constant-arrival-rate (iteraciones por segundo)
//   -e DURATION=2m  constant-vus y constant-arrival-rate
// Para un perfil nuevo basta agregar una entrada aquí.
// ============================================================================
import { settings } from './settings.js';

const profiles = {
  smoke: { executor: 'constant-vus', vus: 1, duration: '30s' },

  load: { executor: 'ramping-vus', startVUs: 0, gracefulRampDown: '10s', stages: [
    { duration: '1m', target: 10 },   // subida
    { duration: '3m', target: 10 },   // sostenido
    { duration: '1m', target: 0 },    // bajada
  ] },

  stress: { executor: 'ramping-vus', startVUs: 0, gracefulRampDown: '10s', stages: [
    { duration: '1m', target: 10 },
    { duration: '2m', target: 25 },
    { duration: '2m', target: 50 },
    { duration: '1m', target: 0 },
  ] },

  spike: { executor: 'ramping-vus', startVUs: 1, gracefulRampDown: '10s', stages: [
    { duration: '30s', target: 2 },   // base
    { duration: '10s', target: 50 },  // pico
    { duration: '1m',  target: 50 },
    { duration: '10s', target: 2 },   // regreso
    { duration: '1m',  target: 2 },   // recuperación
  ] },

  soak: { executor: 'constant-arrival-rate', rate: 3, timeUnit: '1s', duration: '30m',
          preAllocatedVUs: 10, maxVUs: 50 },
};

export const profileNames = Object.keys(profiles);

export function buildProfile() {
  const p = profiles[settings.profile];
  if (!p) throw new Error(`Perfil desconocido: '${settings.profile}'. Disponibles: ${profileNames.join(', ')}`);
  const sc = { ...p };
  if (sc.executor === 'constant-vus' && settings.vus > 0) sc.vus = settings.vus;
  if (sc.executor === 'constant-arrival-rate' && settings.rate > 0) sc.rate = settings.rate;
  if ((sc.executor === 'constant-vus' || sc.executor === 'constant-arrival-rate') && settings.duration) {
    sc.duration = settings.duration;
  }
  return sc;
}
