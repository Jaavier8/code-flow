# Foco: verifyToken

> ¿Desde dónde se llega a verifyToken y qué pasa después?

verifyToken solo se llama desde el middleware requireAuth, que protege las dos rutas de tareas. Después verifica la firma del JWT y devuelve el usuario; si falla, requireAuth responde 401.

## ↑ Cómo se llega aquí

_Cada nivel de sangría es quién llama al de encima._

- **requireAuth (middleware)** — [`src/middleware/auth.js:3-14`](../src/middleware/auth.js#L3) · `requireAuth`
  Middleware de Express que exige un token Bearer.
  - **POST /tasks** — [`src/server.js:12-12`](../src/server.js#L12) · `app.post`
    Crear tarea.
  - **GET /tasks** — [`src/server.js:13-13`](../src/server.js#L13) · `app.get`
    Listar tareas.

## ◉ Foco y ↓ qué pasa después

- **verifyToken** — [`src/auth/tokens.js:6-9`](../src/auth/tokens.js#L6) · `verifyToken`
  Verifica la firma del JWT y lo traduce al usuario de la petición.
  - **jwt.verify (jsonwebtoken)**
    Librería externa: comprueba firma y caducidad; lanza si no son válidas.
  - _[firma o caducidad inválida]_ **401 Token no válido** — [`src/middleware/auth.js:8-13`](../src/middleware/auth.js#L8) · `requireAuth`
    La excepción la captura requireAuth, no verifyToken.
  - _[ok]_ **Usuario en req.user** — [`src/middleware/auth.js:8-10`](../src/middleware/auth.js#L8) · `requireAuth`
    Los handlers siguientes leen req.user.

<sub>Generado con code-flow · 7 pasos · 3 ficheros</sub>
