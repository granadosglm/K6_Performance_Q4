// ADAPTAR: peticiones de autenticación. Cada función = una petición + validación + valor extraído (B4).
import { post } from '../lib/http-client.js';
import { validate } from '../lib/validate.js';
import { endpoints } from './endpoints.js';

export function register(user) {
  // 201 creado; 400/409 si ya existe: ambos son esperados en el seed.
  return post(endpoints.register, { name: 'register', body: user, expected: [201, 400, 409] });
}

// Devuelve el token (correlación) o null si falló.
export function login(user) {
  const res = post(endpoints.login, { name: 'login', body: user });
  return validate(res, 'login', { status: 200, fields: ['token'] }) ? res.json('token') : null;
}
