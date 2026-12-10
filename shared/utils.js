// QuickPizza-Performance — shared/utils.js
// Helpers cross-cutting: headers de autenticación, builders de payload y credenciales efímeras.
//
// Los payloads varían en cada iteración para evitar hits artificiales de caché.

import { randomIntBetween, randomString } from 'https://jslib.k6.io/k6-utils/1.2.0/index.js';
import { config } from './config.js';
import { INGREDIENT_TYPES } from './data/data-shared.js';

export { randomIntBetween };

// securitySchemes.authToken: apiKey en header Authorization, formato "Token <valor>".
export function getAuthHeaders(token) {
  return {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    Authorization: `Token ${token || config.authToken}`,
  };
}

// r.json() lanza si no hay body (timeout, conexión rechazada bajo estrés). Los checks deben fallar, no lanzar.
export function safeJson(res, selector) {
  try {
    return res.json(selector);
  } catch (_e) {
    return undefined;
  }
}

export function getDefaultHeaders() {
  return { 'Content-Type': 'application/json', Accept: 'application/json' };
}

// POST /api/users y POST /api/users/token/login (username maxLength 32).
export function buildCredentials() {
  return {
    username: config.authUsername || `perf_${randomString(10)}`,
    password: config.authPassword || randomString(16),
  };
}

// POST /api/pizza (schema Restrictions). Todos los campos son opcionales en el spec.
export function buildRestrictionsBody() {
  return {
    maxCaloriesPerSlice: randomIntBetween(800, 1000),
    mustBeVegetarian: false,
    excludedIngredients: [],
    excludedTools: [],
    minNumberOfToppings: randomIntBetween(2, 3),
    maxNumberOfToppings: randomIntBetween(5, 6),
  };
}

// POST /api/ratings (schema Rating: stars 1-5, pizza_id requerido). pizza_id llega correlacionado.
export function buildRatingBody(pizzaId) {
  return { stars: randomIntBetween(1, 5), pizza_id: pizzaId };
}

export function randomIngredientType() {
  return INGREDIENT_TYPES[randomIntBetween(0, INGREDIENT_TYPES.length - 1)];
}
