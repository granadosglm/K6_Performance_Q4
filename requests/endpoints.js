// ADAPTAR: catálogo de rutas de la API. Un solo lugar para cambiarlas.
export const endpoints = {
  health:   '/ready',            // se consulta antes de la prueba; poner null si la API no tiene
  register: '/api/users',
  login:    '/api/users/token/login?set_cookie=false',
  pizza:    '/api/pizza',
  ratings:  '/api/ratings',
};
