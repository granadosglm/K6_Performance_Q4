// ADAPTAR: datos previos que la API necesita antes de la prueba (se omite con -e SEED=false).
import { users } from '../config/data.js';
import { register } from '../requests/auth.js';

export function seed() {
  users.forEach((u) => register(u));
}
