// QuickPizza-Performance — scenarios/pizza-rating.js
// Flujo de negocio: catálogo -> pizza recomendada -> consulta -> calificación -> limpieza.
// NO define options: la curva de carga la decide el workload.
//
// Correlación dinámica (sin IDs hardcodeados):
//   token    <- setup() (login)            -> header Authorization de todos los pasos
//   pizzaId  <- POST /api/pizza            -> GET /api/pizza/{id} y POST /api/ratings
//   ratingId <- POST /api/ratings          -> GET y DELETE /api/ratings/{id}
// Cada ID dependiente tiene guard clause. Sleep variable entre pasos.

import http from 'k6/http';
import { group, check, sleep } from 'k6';
import { config } from '../shared/config.js';
import {
  randomIntBetween, getAuthHeaders, safeJson, buildRestrictionsBody, buildRatingBody, randomIngredientType,
} from '../shared/utils.js';
import { resolveToken, isUnauthorized } from './auth.js';

export { setup } from './auth.js';

const think = () => sleep(randomIntBetween(1, 5));
const tags = (endpoint, step) => ({ name: endpoint, endpoint, step });

export default function (data) {
  const headers = getAuthHeaders(resolveToken(data));

  group('pizza-rating', () => {
    // Paso 1: catálogo
    const ingredientsRes = http.get(`${config.baseUrl}/api/ingredients/${randomIngredientType()}`, {
      headers, tags: tags('GET /api/ingredients/{type}', 'catalog'),
    });
    check(ingredientsRes, {
      'GET /api/ingredients/{type} status is 200': (r) => r.status === 200,
      'GET /api/ingredients/{type} returns ingredients': (r) => Array.isArray(safeJson(r, 'ingredients')),
    }, { endpoint: 'GET /api/ingredients/{type}', step: 'catalog' });
    if (isUnauthorized(ingredientsRes, data)) return;
    think();

    // Paso 2: pizza recomendada (captura pizzaId)
    const pizzaRes = http.post(`${config.baseUrl}/api/pizza`, JSON.stringify(buildRestrictionsBody()), {
      headers, tags: tags('POST /api/pizza', 'recommend'),
    });
    check(pizzaRes, {
      'POST /api/pizza status is 200': (r) => r.status === 200,
      'POST /api/pizza returns pizza.id': (r) => !!safeJson(r, 'pizza.id'),
    }, { endpoint: 'POST /api/pizza', step: 'recommend' });
    if (isUnauthorized(pizzaRes, data)) return;
    const pizzaId = safeJson(pizzaRes, 'pizza.id');
    if (!pizzaId) {
      console.warn('pizza-rating: sin pizza.id en POST /api/pizza, se omiten los pasos dependientes');
      return;
    }
    think();

    // Paso 3: consulta de la pizza recién creada
    const pizzaByIdRes = http.get(`${config.baseUrl}/api/pizza/${pizzaId}`, {
      headers, tags: tags('GET /api/pizza/{id}', 'recommend'),
    });
    check(pizzaByIdRes, {
      'GET /api/pizza/{id} status is 200': (r) => r.status === 200,
      'GET /api/pizza/{id} returns the correlated id': (r) => safeJson(r, 'id') === pizzaId,
    }, { endpoint: 'GET /api/pizza/{id}', step: 'recommend' });
    if (isUnauthorized(pizzaByIdRes, data)) return;
    think();

    // Paso 4: calificación (usa pizzaId, captura ratingId)
    const ratingRes = http.post(`${config.baseUrl}/api/ratings`, JSON.stringify(buildRatingBody(pizzaId)), {
      headers, tags: tags('POST /api/ratings', 'rate'),
    });
    check(ratingRes, {
      'POST /api/ratings status is 201': (r) => r.status === 201,
      'POST /api/ratings returns the correlated pizza_id': (r) => safeJson(r, 'pizza_id') === pizzaId,
      'POST /api/ratings returns id': (r) => !!safeJson(r, 'id'),
    }, { endpoint: 'POST /api/ratings', step: 'rate' });
    if (isUnauthorized(ratingRes, data)) return;
    const ratingId = safeJson(ratingRes, 'id');
    if (!ratingId) {
      console.warn('pizza-rating: sin id en POST /api/ratings, se omiten los pasos dependientes');
      return;
    }
    think();

    // Paso 5: consulta de la calificación
    const ratingByIdRes = http.get(`${config.baseUrl}/api/ratings/${ratingId}`, {
      headers, tags: tags('GET /api/ratings/{id}', 'rate'),
    });
    check(ratingByIdRes, {
      'GET /api/ratings/{id} status is 200': (r) => r.status === 200,
      'GET /api/ratings/{id} returns the correlated id': (r) => safeJson(r, 'id') === ratingId,
    }, { endpoint: 'GET /api/ratings/{id}', step: 'rate' });
    if (isUnauthorized(ratingByIdRes, data)) return;
    think();

    // Paso 6: limpieza (cierra el ciclo y evita acumular ratings)
    const deleteRes = http.del(`${config.baseUrl}/api/ratings/${ratingId}`, null, {
      headers, tags: tags('DELETE /api/ratings/{id}', 'cleanup'),
    });
    check(deleteRes, {
      'DELETE /api/ratings/{id} status is 204': (r) => r.status === 204,
    }, { endpoint: 'DELETE /api/ratings/{id}', step: 'cleanup' });
    isUnauthorized(deleteRes, data);
  });

  think();
}
