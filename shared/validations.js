// QuickPizza-Performance — shared/validations.js
// Validaciones transversales: responden CÓMO se valida, no QUÉ se valida. El contrato de cada endpoint
// (nombre del check, selectores y valores esperados) se queda en services/quickpizza-service.js.
//
// Los predicados (statusIs, hasField, fieldEquals) devuelven (r) => boolean.
// checkEndpoint() los ejecuta con check() de k6, poniendo siempre el prefijo y los tags del endpoint:
//
//   checkEndpoint(res, ep, { 'status is 200': statusIs(200), 'returns id': hasField('id') });
//
// genera los checks "<ep.name> status is 200" y "<ep.name> returns id" con ep.checkTags.

import { check } from 'k6';
import { safeJson } from './utils.js';

// El status de la respuesta es exactamente `code`.
export const statusIs = (code) => (r) => r.status === code;

// El campo existe y tiene un valor "truthy" (p. ej. un id).
export const hasField = (selector) => (r) => !!safeJson(r, selector);

// El campo coincide con `expected` (correlación: el id devuelto es el que se envió).
export const fieldEquals = (selector, expected) => (r) => safeJson(r, selector) === expected;

// Ejecuta `checks` ({ texto: predicado }) con check() de k6. `ep` es un endpoint de shared/endpoints.js.
// Devuelve true solo si todos pasan, igual que check().
export function checkEndpoint(res, ep, checks) {
  const named = Object.fromEntries(Object.entries(checks).map(([text, fn]) => [ep.label(text), fn]));
  return check(res, named, ep.checkTags);
}
