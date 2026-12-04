// B5: validación estándar de respuesta (núcleo genérico).
//   validate(res, 'login', { status: 200, fields: ['token'] })
// Valida el status Y que cada campo (ruta JSON) exista. Devuelve true/false.
import { check } from 'k6';

export function validate(res, label, { status = 200, fields = [] } = {}) {
  const rules = { [`${label}: status ${status}`]: (r) => r.status === status };
  fields.forEach((f) => {
    rules[`${label}: trae ${f}`] = (r) => {
      try { const v = r.json(f); return v !== undefined && v !== null && v !== ''; } catch (e) { return false; }
    };
  });
  return check(res, rules);
}
