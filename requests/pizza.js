// ADAPTAR: peticiones del recurso "pizza".
import { post } from '../lib/http-client.js';
import { validate } from '../lib/validate.js';
import { endpoints } from './endpoints.js';
import { authHeaders } from './headers.js';

// Datos de entrada de la petición. Si crece, muévelo a un builder en requests/payloads.js.
const restrictions = {
  maxCaloriesPerSlice: 1000, mustBeVegetarian: false,
  excludedIngredients: [], excludedTools: [],
  maxNumberOfToppings: 5, minNumberOfToppings: 2,
};

// Devuelve el id de la pizza (correlación) o null.
export function createPizza(token) {
  const res = post(endpoints.pizza, { name: 'create_pizza', body: restrictions, headers: authHeaders(token) });
  return validate(res, 'pizza', { status: 200, fields: ['pizza.id', 'pizza.name'] }) ? res.json('pizza.id') : null;
}
