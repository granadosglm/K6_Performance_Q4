# Auth strategy
- auth_mode: spec (components.securitySchemes.authToken: apiKey, header Authorization, formato "Token {16 chars}")
- Estrategia: setup() global + refresh ante 401
- Justificación: auth no es el SUT. Un solo login por corrida evita mezclar la latencia de /api/users/token/login con la del flujo y evita generar carga artificial en el endpoint de login. Si una respuesta devuelve 401 (token vencido en corridas largas, p. ej. soak), el VU repite el login con las credenciales de setup() y continúa en la siguiente iteración.
- Credenciales: AUTH_USERNAME / AUTH_PASSWORD por __ENV; si faltan, setup() genera un usuario efímero (perf_<random>) y registra con POST /api/users. AUTH_TOKEN por __ENV omite registro y login.
- TTL del token: no declarado en el spec; no verificado.
