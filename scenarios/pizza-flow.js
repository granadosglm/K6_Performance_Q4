// ADAPTAR: flujo de negocio = composición de funciones de requests/.
// Regla: aquí NO hay http.get/post directos ni URLs; solo orquestación.
import { sleep, group } from 'k6';
import { settings } from '../config/settings.js';
import { users, rowForVU } from '../config/data.js';
import { login } from '../requests/auth.js';
import { createPizza } from '../requests/pizza.js';
import { ratePizza } from '../requests/ratings.js';

export function pizzaFlow() {
  const user = rowForVU(users);
  group('pizza-flow', () => {
    const token = login(user);
    if (!token) return;                 // sin token no se continúa
    const pizzaId = createPizza(token);
    if (pizzaId === null) return;
    ratePizza(token, pizzaId);
  });
  sleep(settings.thinkTime);
}
