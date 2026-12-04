// ADAPTAR: esquema de autenticación de la API.
// QuickPizza: "Authorization: token <t>". Otras APIs: "Bearer <t>", API key, etc.
export const authHeaders = (token) => ({ Authorization: `token ${token}` });
