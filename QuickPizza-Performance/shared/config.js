// QuickPizza-Performance — shared/config.js
// Configuración centralizada. Scenarios, workloads y tests la importan desde aquí.
//
// Reglas:
//   - baseUrl siempre desde __ENV.BASE_URL con fallback local.
//   - Ninguna credencial ni token en el repo: todo llega por __ENV.
//   - Enums tomados del spec (components.schemas / paths).

export const config = {
  baseUrl: __ENV.BASE_URL || 'http://localhost:3333',

  // auth_mode = spec: securitySchemes.authToken (apiKey, header Authorization, formato "Token <valor>").
  // Si AUTH_TOKEN viene definido se usa tal cual y setup() no registra ni hace login.
  authToken: __ENV.AUTH_TOKEN || '',
  // Credenciales opcionales. Si faltan, setup() genera un usuario efímero por corrida.
  authUsername: __ENV.AUTH_USERNAME || '',
  authPassword: __ENV.AUTH_PASSWORD || '',

  // GET /api/ingredients/{type}: enum del spec
  ingredientTypes: ['olive_oil', 'tomato', 'mozzarella', 'topping'],

  // Duración del escenario soak (opt-in). Rango recomendado 2h-8h.
  soakDuration: __ENV.SOAK_DURATION || '2h',
};

// Vocabulario de negocio -> nomenclatura k6 docs (para reportes).
export const SCENARIO_LABELS = {
  'linea-base': 'smoke',
  'carga': 'load',
  'estres': 'stress',
  'spike': 'spike',
  'soak': 'soak',
};
