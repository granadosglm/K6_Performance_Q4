// ADAPTAR: peticiones del recurso "ratings".
import { post } from '../lib/http-client.js';
import { validate } from '../lib/validate.js';
import { endpoints } from './endpoints.js';
import { authHeaders } from './headers.js';

export function ratePizza(token, pizzaId) {
  const res = post(endpoints.ratings, {
    name: 'rate_pizza', body: { pizza_id: pizzaId, stars: 5 }, headers: authHeaders(token),
  });
  const ok = validate(res, 'rating', { status: 201, fields: ['pizza_id'] });
  // Correlación: la respuesta debe referenciar el id que enviamos.
  return ok && res.json('pizza_id') === pizzaId;
}
