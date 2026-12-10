// QuickPizza-Performance — services/auth.js
// Sesión de autenticación (NO es un escenario ejecutable). Estrategia: setup() global
// (auth NO es el SUT), ver .evidence/auth-strategy.md.
// No llama a la API directamente: registro y login vienen de quickpizza-service.js.
//   setup()          -> registra un usuario efímero, hace login y devuelve { token, credentials }.
//   resolveToken()   -> token por VU, tomado de la data de setup().
//   isUnauthorized() -> ante un 401 hace login de nuevo y actualiza el token del VU.
// No define options: la carga la decide el workload.

import { config } from '../shared/config.js';
import { buildCredentials, safeJson } from '../shared/utils.js';
import { registerUser, login } from './quickizza-service.js';

// Devuelve el token (correlación) o null si el login no fue exitoso.
function fetchToken(credentials) {
  const res = login(credentials);
  const token = safeJson(res, 'token');
  return res.status === 200 && typeof token === 'string' && token !== '' ? token : null;
}

export function setup() {
  if (config.authToken) {
    return { token: config.authToken, credentials: null };
  }
  const credentials = buildCredentials();
  registerUser(credentials);
  const token = fetchToken(credentials);
  if (!token) {
    throw new Error('setup auth: login no devolvió token. Verificar BASE_URL y que el SUT esté arriba.');
  }
  return { token, credentials };
}

// Estado por VU (cada VU tiene su propio contexto JS).
let vuToken = null;

export function resolveToken(data) {
  if (!vuToken) vuToken = data.token;
  return vuToken;
}

// true si la respuesta es 401: refresca el token para la próxima iteración.
export function isUnauthorized(res, data) {
  if (res.status !== 401) return false;
  if (data.credentials) {
    const fresh = fetchToken(data.credentials);
    if (fresh) vuToken = fresh;
  }
  return true;
}
