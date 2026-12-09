// QuickPizza-Performance — shared/endpoints.js
// Única fuente de los paths del SUT (spec QuickPizza). Ningún otro archivo escribe un path.
//
// De cada endpoint se deriva todo lo que antes se repetía a mano:
//   path(param) -> ruta con el ID ya resuelto
//   name        -> tag `name`/`endpoint` y prefijo de los checks. Usa el template ({id}),
//                  nunca el ID real: evita explosión de series en Prometheus.
//   tags        -> tags del request: { name, endpoint, step }
//   checkTags   -> tags del check:   { endpoint, step }
//   label(text) -> nombre de un check: "<name> <text>"
//
// Si el spec cambia un path, se edita aquí y el resto sigue en sincronía.

function endpoint(method, template, step) {
  const name = `${method} ${template}`;
  return {
    name,
    step,
    path: (param) => template.replace(/\{[^}]+\}/, () => String(param)),
    tags: { name, endpoint: name, step },
    checkTags: { endpoint: name, step },
    label: (text) => `${name} ${text}`,
  };
}

export const ENDPOINTS = {
  // Auth (setup)
  register: endpoint('POST', '/api/users', 'auth'),
  login: endpoint('POST', '/api/users/token/login', 'auth'),
  // Flujo de negocio (scenarios/pizza-rating.js)
  ingredients: endpoint('GET', '/api/ingredients/{type}', 'catalog'),
  createPizza: endpoint('POST', '/api/pizza', 'recommend'),
  getPizza: endpoint('GET', '/api/pizza/{id}', 'recommend'),
  createRating: endpoint('POST', '/api/ratings', 'rate'),
  getRating: endpoint('GET', '/api/ratings/{id}', 'rate'),
  deleteRating: endpoint('DELETE', '/api/ratings/{id}', 'cleanup'),
};