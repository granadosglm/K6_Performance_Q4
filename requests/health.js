// ADAPTAR: comprobación de que la API está arriba antes de generar carga.
import { get } from '../lib/http-client.js';
import { endpoints } from './endpoints.js';

export function assertApiIsUp() {
  if (!endpoints.health) return;
  const res = get(endpoints.health, { name: 'health', expected: [200] });
  if (res.status !== 200) {
    throw new Error(`La API no responde (GET ${endpoints.health} -> ${res.status}). ` +
      'Si usas QuickPizza: podman start quickpizza. Ver README, sección "Levantar QuickPizza".');
  }
}
