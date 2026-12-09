// QuickPizza-Performance — scenarios/pizza-rating.js
// Flujo de negocio: catálogo -> pizza recomendada -> consulta -> calificación -> limpieza.
// NO define options: la curva de carga la decide el workload.
// Los paths, tags y nombres de check salen de shared/endpoints.js.
//
// Correlación dinámica (sin IDs hardcodeados):
//   token    <- setup() (login)            -> header Authorization de todos los pasos
//   pizzaId  <- POST /api/pizza            -> GET /api/pizza/{id} y POST /api/ratings
//   ratingId <- POST /api/ratings          -> GET y DELETE /api/ratings/{id}
// Cada ID dependiente tiene guard clause. Sleep variable entre pasos.

import http from 'k6/http';
import { group, check, sleep } from 'k6';
import { config } from '../shared/config.js';
import { ENDPOINTS as E } from '../shared/endpoints.js';
import {
  randomIntBetween, getAuthHeaders, safeJson, buildRestrictionsBody, buildRatingBody, randomIngredientType,
} from '../shared/utils.js';
import { resolveToken, isUnauthorized } from '../shared/auth.js';

export { setup } from '../shared/auth.js';

const think = () => sleep(randomIntBetween(1, 5));
const url = (ep, param) => `${config.baseUrl}${ep.path(param)}`;

export default function (data) {
  const headers = getAuthHeaders(resolveToken(data));

  group('pizza-rating', () => {
    // Paso 1: catálogo
    const ingredientsRes = http.get(url(E.ingredients, randomIngredientType()), {
      headers, tags: E.ingredients.tags,
    });
    check(ingredientsRes, {
      [E.ingredients.label('status is 200')]: (r) => r.status === 200,
      [E.ingredients.label('returns ingredients')]: (r) => Array.isArray(safeJson(r, 'ingredients')),
    }, E.ingredients.checkTags);
    if (isUnauthorized(ingredientsRes, data)) return;
    think();

    // Paso 2: pizza recomendada (captura pizzaId)
    const pizzaRes = http.post(url(E.createPizza), JSON.stringify(buildRestrictionsBody()), {
      headers, tags: E.createPizza.tags,
    });
    check(pizzaRes, {
      [E.createPizza.label('status is 200')]: (r) => r.status === 200,
      [E.createPizza.label('returns pizza.id')]: (r) => !!safeJson(r, 'pizza.id'),
    }, E.createPizza.checkTags);
    if (isUnauthorized(pizzaRes, data)) return;
    const pizzaId = safeJson(pizzaRes, 'pizza.id');
    if (!pizzaId) {
      console.warn(`pizza-rating: sin pizza.id en ${E.createPizza.name}, se omiten los pasos dependientes`);
      return;
    }
    think();

    // Paso 3: consulta de la pizza recién creada
    const pizzaByIdRes = http.get(url(E.getPizza, pizzaId), {
      headers, tags: E.getPizza.tags,
    });
    check(pizzaByIdRes, {
      [E.getPizza.label('status is 200')]: (r) => r.status === 200,
      [E.getPizza.label('returns the correlated id')]: (r) => safeJson(r, 'id') === pizzaId,
    }, E.getPizza.checkTags);
    if (isUnauthorized(pizzaByIdRes, data)) return;
    think();

    // Paso 4: calificación (usa pizzaId, captura ratingId)
    const ratingRes = http.post(url(E.createRating), JSON.stringify(buildRatingBody(pizzaId)), {
      headers, tags: E.createRating.tags,
    });
    check(ratingRes, {
      [E.createRating.label('status is 201')]: (r) => r.status === 201,
      [E.createRating.label('returns the correlated pizza_id')]: (r) => safeJson(r, 'pizza_id') === pizzaId,
      [E.createRating.label('returns id')]: (r) => !!safeJson(r, 'id'),
    }, E.createRating.checkTags);
    if (isUnauthorized(ratingRes, data)) return;
    const ratingId = safeJson(ratingRes, 'id');
    if (!ratingId) {
      console.warn(`pizza-rating: sin id en ${E.createRating.name}, se omiten los pasos dependientes`);
      return;
    }
    think();

    // Paso 5: consulta de la calificación
    const ratingByIdRes = http.get(url(E.getRating, ratingId), {
      headers, tags: E.getRating.tags,
    });
    check(ratingByIdRes, {
      [E.getRating.label('status is 200')]: (r) => r.status === 200,
      [E.getRating.label('returns the correlated id')]: (r) => safeJson(r, 'id') === ratingId,
    }, E.getRating.checkTags);
    if (isUnauthorized(ratingByIdRes, data)) return;
    think();

    // Paso 6: limpieza (cierra el ciclo y evita acumular ratings)
    const deleteRes = http.del(url(E.deleteRating, ratingId), null, {
      headers, tags: E.deleteRating.tags,
    });
    check(deleteRes, {
      [E.deleteRating.label('status is 204')]: (r) => r.status === 204,
    }, E.deleteRating.checkTags);
    isUnauthorized(deleteRes, data);
  });

  think();
}
