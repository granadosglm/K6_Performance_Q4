// Copiar a scenarios/<nombre>-flow.js y registrar en scenarios/index.js
import { sleep, group } from 'k6';
import { settings } from '../config/settings.js';
import { users, rowForVU } from '../config/data.js';
import { login } from '../requests/auth.js';
// import { <nombreFuncion> } from '../requests/<recurso>.js';

export function <nombre>Flow() {
  const user = rowForVU(users);
  group('<nombre>-flow', () => {
    const token = login(user);
    if (!token) return;
    // const x = <nombreFuncion>(token, ...);
    // if (x === null) return;
  });
  sleep(settings.thinkTime);
}
