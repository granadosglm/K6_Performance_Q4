// Copiar a requests/<recurso>.js y reemplazar los <...>.
// 1) Agregar la ruta en requests/endpoints.js
// 2) Agregar el SLA en config/sla.json bajo "requests" (clave = name)
import { get } from '../lib/http-client.js';
import { validate } from '../lib/validate.js';
import { endpoints } from './endpoints.js';
import { authHeaders } from './headers.js';

export function <nombreFuncion>(token, <idEntrada>) {
  const res = get(`${endpoints.<ruta>}/${<idEntrada>}`, {
    name: '<nombre_metrica>',               // sin ids ni variables
    headers: authHeaders(token),
  });
  // status esperado + campos que deben venir
  return validate(res, '<etiqueta>', { status: 200, fields: ['<campo.ruta>'] })
    ? res.json('<campo.a.extraer>')         // valor para la siguiente petición (B4)
    : null;
}
