// QuickPizza-Performance — scenarios/pizza-rating.js
// Flujo de negocio: catálogo -> pizza recomendada -> consulta -> calificación -> limpieza.
// NO define options: la curva de carga la decide el workload.
// NO llama a la API directamente: cada paso usa una función de services/quickpizza-service.js.
// Aquí solo se decide el orden, la correlación de IDs, los tiempos de espera y el refresh de token.
//
// Correlación dinámica (sin IDs hardcodeados):
//   token    <- setup() (login)            -> header Authorization de todos los pasos
//   pizzaId  <- createPizza                -> getPizzaById y createRating
//   ratingId <- createRating               -> getRatingById y deleteRating
// Cada ID dependiente tiene guard clause. Sleep variable entre pasos.

import { group, sleep } from 'k6';
import {
  randomIntBetween,
  getAuthHeaders,
  safeJson,
  buildRestrictionsBody,
  buildRatingBody,
  randomIngredientType,
} from '../shared/utils.js';
import { resolveToken, isUnauthorized } from '../services/auth.js';
import {
  getIngredients,
  createPizza,
  getPizzaById,
  createRating,
  getRatingById,
  deleteRating,
} from '../services/quickizza-service.js';

export { setup } from '../services/auth.js';

const think = () => sleep(randomIntBetween(1, 5));

export default function (data) {
  const headers = getAuthHeaders(resolveToken(data));

  group('pizza-rating', () => {
    // Paso 1: catálogo
    const ingredientsRes = getIngredients(headers, randomIngredientType());
    if (isUnauthorized(ingredientsRes, data)) return;
    think();

    // Paso 2: pizza recomendada (captura pizzaId)
    const pizzaRes = createPizza(headers, buildRestrictionsBody());
    if (isUnauthorized(pizzaRes, data)) return;
    const pizzaId = safeJson(pizzaRes, 'pizza.id');
    if (!pizzaId) {
      console.warn(
        'pizza-rating: sin pizza.id en la respuesta de createPizza, se omiten los pasos dependientes',
      );
      return;
    }
    think();

    // Paso 3: consulta de la pizza recién creada
    const pizzaByIdRes = getPizzaById(headers, pizzaId);
    if (isUnauthorized(pizzaByIdRes, data)) return;
    think();

    // Paso 4: calificación (usa pizzaId, captura ratingId)
    const ratingRes = createRating(headers, buildRatingBody(pizzaId));
    if (isUnauthorized(ratingRes, data)) return;
    const ratingId = safeJson(ratingRes, 'id');
    if (!ratingId) {
      console.warn('pizza-rating: sin id en la respuesta de createRating, se omiten los pasos dependientes');
      return;
    }
    think();

    // Paso 5: consulta de la calificación
    const ratingByIdRes = getRatingById(headers, ratingId);
    if (isUnauthorized(ratingByIdRes, data)) return;
    think();

    // Paso 6: limpieza (cierra el ciclo y evita acumular ratings)
    const deleteRes = deleteRating(headers, ratingId);
    isUnauthorized(deleteRes, data);
  });

  think();
}
