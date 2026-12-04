// ============================================================================
// CLIENTE HTTP (núcleo genérico, no tocar al cambiar de API).
// - Antepone baseUrl.
// - EXIGE `name`: etiqueta la métrica. Sin ella k6 crea una serie por cada URL
//   (ids distintos) y los umbrales por petición no funcionan.
// - Serializa el body a JSON.
// ============================================================================
import http from 'k6/http';
import { settings } from '../config/settings.js';

export function request(method, path, { name, body, headers = {}, expected } = {}) {
  if (!name) throw new Error(`request(${method} ${path}): falta 'name' (tag de la métrica)`);
  const params = {
    headers: { 'Content-Type': 'application/json', ...headers },
    tags: { name },
  };
  if (expected) params.responseCallback = http.expectedStatuses(...expected);
  const payload = body === undefined ? null : JSON.stringify(body);
  return http.request(method, `${settings.baseUrl}${path}`, payload, params);
}

export const get  = (path, opts) => request('GET', path, opts);
export const post = (path, opts) => request('POST', path, opts);
export const put  = (path, opts) => request('PUT', path, opts);
export const del  = (path, opts) => request('DELETE', path, opts);
