// Perfiles de carga. Se elige con -e PROFILE=smoke|load|stress. Núcleo genérico.
// Para un perfil nuevo agrega una entrada aquí.
import { settings } from './settings.js';

const profiles = {
  smoke:  { executor: 'constant-vus', vus: 1, duration: '30s' },
  load:   { executor: 'ramping-vus', startVUs: 0, stages: [
            { duration: '1m', target: 10 }, { duration: '3m', target: 10 }, { duration: '1m', target: 0 } ] },
  stress: { executor: 'ramping-vus', startVUs: 0, stages: [
            { duration: '2m', target: 20 }, { duration: '3m', target: 50 }, { duration: '2m', target: 0 } ] },
};

export function buildProfile() {
  const p = profiles[settings.profile];
  if (!p) throw new Error(`Perfil desconocido: ${settings.profile}. Disponibles: ${Object.keys(profiles).join(', ')}`);
  const sc = { ...p };
  if (sc.executor === 'constant-vus') {
    if (settings.vus > 0) sc.vus = settings.vus;
    if (settings.duration) sc.duration = settings.duration;
  }
  return sc;
}
