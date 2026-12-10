// QuickPizza-Performance — services/quickpizza-service.js
// Capa de acceso a la API: una función por endpoint. Cada una arma la URL desde shared/endpoints.js,
// envía el request con sus tags, ejecuta los checks propios de ese endpoint y devuelve la respuesta.
// NO decide el flujo, los tiempos de espera ni el refresh de token: eso es de scenarios/.
//
// Los checks de correlación (id devuelto == id enviado) viven aquí porque el id llega como parámetro.
// También están aquí registro y login. La sesión (token por VU y refresh ante 401) la maneja services/auth.js.

import http from 'k6/http';
import { ENDPOINTS } from '../shared/endpoints.js';
import { getDefaultHeaders, safeJson } from '../shared/utils.js';
import { statusIs, hasField, fieldEquals, checkEndpoint } from '../shared/validations.js';

export function registerUser(credentials) {
  const ep = ENDPOINTS.register;
  const res = http.post(ep.url(), JSON.stringify(credentials), {
    headers: getDefaultHeaders(),
    tags: ep.tags,
  });
  checkEndpoint(res, ep, { 'status is 201': statusIs(201) });
  return res;
}

export function login(credentials) {
  const ep = ENDPOINTS.login;
  // set_cookie=false: el token se usa por header, no por cookie.
  const res = http.post(`${ep.url()}?set_cookie=false`, JSON.stringify(credentials), {
    headers: getDefaultHeaders(),
    tags: ep.tags,
  });
  checkEndpoint(res, ep, {
    'status is 200': statusIs(200),
    'returns token': (r) => typeof safeJson(r, 'token') === 'string' && safeJson(r, 'token') !== '',
  });
  return res;
}

export function getIngredients(headers, type) {
  const ep = ENDPOINTS.getIngredients;
  const res = http.get(ep.url(type), { headers, tags: ep.tags });
  checkEndpoint(res, ep, {
    'status is 200': statusIs(200),
    'returns ingredients': (r) => Array.isArray(safeJson(r, 'ingredients')),
  });
  return res;
}

export function createPizza(headers, restrictions) {
  const ep = ENDPOINTS.createPizza;
  const res = http.post(ep.url(), JSON.stringify(restrictions), { headers, tags: ep.tags });
  checkEndpoint(res, ep, {
    'status is 200': statusIs(200),
    'returns pizza.id': hasField('pizza.id'),
  });
  return res;
}

export function getPizzaById(headers, pizzaId) {
  const ep = ENDPOINTS.getPizzaById;
  const res = http.get(ep.url(pizzaId), { headers, tags: ep.tags });
  checkEndpoint(res, ep, {
    'status is 200': statusIs(200),
    'returns the correlated id': fieldEquals('id', pizzaId),
  });
  return res;
}

export function createRating(headers, rating) {
  const ep = ENDPOINTS.createRating;
  const res = http.post(ep.url(), JSON.stringify(rating), { headers, tags: ep.tags });
  checkEndpoint(res, ep, {
    'status is 201': statusIs(201),
    'returns the correlated pizza_id': fieldEquals('pizza_id', rating.pizza_id),
    'returns id': hasField('id'),
  });
  return res;
}

export function getRatingById(headers, ratingId) {
  const ep = ENDPOINTS.getRatingById;
  const res = http.get(ep.url(ratingId), { headers, tags: ep.tags });
  checkEndpoint(res, ep, {
    'status is 200': statusIs(200),
    'returns the correlated id': fieldEquals('id', ratingId),
  });
  return res;
}

export function deleteRating(headers, ratingId) {
  const ep = ENDPOINTS.deleteRating;
  const res = http.del(ep.url(ratingId), null, { headers, tags: ep.tags });
  checkEndpoint(res, ep, { 'status is 204': statusIs(204) });
  return res;
}
