// QuickPizza-Performance — scenarios/auth.js
// Autenticación reutilizable. Estrategia: setup() global (auth NO es el SUT), ver .evidence/auth-strategy.md.
//   setup()        -> registra un usuario efímero, hace login y devuelve { token, credentials }.
//   resolveToken() -> token por VU, tomado de la data de setup().
//   refreshToken() -> nuevo login cuando un request devuelve 401 (token vencido en corridas largas).
// No define options: la carga la decide el workload.

import http from 'k6/http';
import { check } from 'k6';
import { config } from '../shared/config.js';
import { buildCredentials, getDefaultHeaders, safeJson } from '../shared/utils.js';

const authTags = (endpoint) => ({ name: endpoint, endpoint, step: 'auth' });

export function registerUser(credentials) {
  const res = http.post(`${config.baseUrl}/api/users`, JSON.stringify(credentials), {
    headers: getDefaultHeaders(),
    tags: authTags('POST /api/users'),
  });
  check(res, {
    'POST /api/users status is 201': (r) => r.status === 201,
  }, { endpoint: 'POST /api/users', step: 'auth' });
  return res;
}

// Devuelve el token (correlación) o null.
export function login(credentials) {
  const res = http.post(
    `${config.baseUrl}/api/users/token/login?set_cookie=false`,
    JSON.stringify(credentials),
    { headers: getDefaultHeaders(), tags: authTags('POST /api/users/token/login') },
  );
  const ok = check(res, {
    'login status is 200': (r) => r.status === 200,
    'login returns token': (r) => typeof safeJson(r, 'token') === 'string' && safeJson(r, 'token') !== '',
  }, { endpoint: 'POST /api/users/token/login', step: 'auth' });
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
