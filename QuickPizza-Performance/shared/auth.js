// QuickPizza-Performance — shared/auth.js
// Helper de autenticación (NO es un escenario ejecutable). Estrategia: setup() global
// (auth NO es el SUT), ver .evidence/auth-strategy.md.
//   setup()        -> registra un usuario efímero, hace login y devuelve { token, credentials }.
//   resolveToken() -> token por VU, tomado de la data de setup().
//   isUnauthorized() -> ante un 401 hace login de nuevo y actualiza el token del VU.
// No define options: la carga la decide el workload.

import http from 'k6/http';
import { check } from 'k6';
import { config } from './config.js';
import { ENDPOINTS as E } from './endpoints.js';
import { buildCredentials, getDefaultHeaders, safeJson } from './utils.js';

export function registerUser(credentials) {
  const res = http.post(`${config.baseUrl}${E.register.path()}`, JSON.stringify(credentials), {
    headers: getDefaultHeaders(),
    tags: E.register.tags,
  });
  check(res, {
    [E.register.label('status is 201')]: (r) => r.status === 201,
  }, E.register.checkTags);
  return res;
}

// Devuelve el token (correlación) o null.
export function login(credentials) {
  // set_cookie=false: el token se usa por header, no por cookie.
  const res = http.post(
    `${config.baseUrl}${E.login.path()}?set_cookie=false`,
    JSON.stringify(credentials),
    { headers: getDefaultHeaders(), tags: E.login.tags },
  );
  const ok = check(res, {
    'login status is 200': (r) => r.status === 200,
    'login returns token': (r) => typeof safeJson(r, 'token') === 'string' && safeJson(r, 'token') !== '',
  }, E.login.checkTags);
  return ok ? safeJson(res, 'token') : null;
}

export function setup() {
  if (config.authToken) {
    return { token: config.authToken, credentials: null };
  }
  const credentials = buildCredentials();
  registerUser(credentials);
  const token = login(credentials);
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
    const fresh = login(data.credentials);
    if (fresh) vuToken = fresh;
  }
  return true;
}
