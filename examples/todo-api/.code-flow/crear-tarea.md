# Crear una tarea (POST /tasks)

> ¿Qué pasa desde que llega POST /tasks hasta que se guarda la tarea?

La petición pasa por el middleware de autenticación y la validación Zod, el controlador delega en el servicio, que comprueba la propiedad de la lista y el límite de tareas abiertas antes de insertar. Tras guardar se emite task.created, que notifica por webhook sin bloquear la respuesta.

- **POST /tasks** — [`src/server.js:7-18`](../src/server.js#L7) · `app.post`
  Registro de la ruta con su cadena de middlewares.
  - **Autenticación** — [`src/middleware/auth.js:3-14`](../src/middleware/auth.js#L3) · `requireAuth`
    Exige un token Bearer válido y deja el usuario en req.user.
    - **Verifica el JWT** — [`src/auth/tokens.js:3-9`](../src/auth/tokens.js#L3) · `verifyToken`
      Firma comprobada con JWT_SECRET (o un valor de desarrollo).
    - _[sin token o token inválido]_ **401** — [`src/middleware/auth.js:5-13`](../src/middleware/auth.js#L5) · `requireAuth`
      El error llega al manejador global de server.js, que responde con su status.
  - **Valida el body** — [`src/middleware/validate.js:1-11`](../src/middleware/validate.js#L1) · `validate`
    Aplica createTaskSchema y sustituye el body por la versión limpia.
    - **Esquema de la tarea** — [`src/schemas.js:3-7`](../src/schemas.js#L3) · `createTaskSchema`
      Título obligatorio (1–120), fecha opcional, lista por UUID.
    - _[body inválido]_ **400 con los mensajes de Zod** — [`src/middleware/validate.js:4-7`](../src/middleware/validate.js#L4) · `validate`
  - **Controlador create** — [`src/tasks/tasks.controller.js:3-10`](../src/tasks/tasks.controller.js#L3) · `create`
    Delega en el servicio y responde 201; los errores van a next().
    - **Crea la tarea** — [`src/tasks/tasks.service.js:6-26`](../src/tasks/tasks.service.js#L6) · `createTask`
      Reglas de negocio: la lista debe ser del usuario y no puede superar 100 tareas abiertas.
      - **Busca la lista** — [`src/tasks/tasks.repository.js:3-5`](../src/tasks/tasks.repository.js#L3) · `findList`
        - _[no existe o es de otro]_ **404 Lista no encontrada** — [`src/tasks/tasks.service.js:8-10`](../src/tasks/tasks.service.js#L8) · `createTask`
      - **Cuenta tareas abiertas** — [`src/tasks/tasks.repository.js:7-11`](../src/tasks/tasks.repository.js#L7) · `countOpenTasks`
        - _[≥ 100 abiertas]_ **409 Demasiadas tareas** — [`src/tasks/tasks.service.js:12-15`](../src/tasks/tasks.service.js#L12) · `createTask`
      - **Inserta la tarea** — [`src/tasks/tasks.repository.js:13-21`](../src/tasks/tasks.repository.js#L13) · `insertTask`
      - **Evento task.created** — [`src/events.js:6-9`](../src/events.js#L6) · `events.on`
        El listener notifica sin bloquear; un fallo solo se registra en consola.
        - **Webhook externo** — [`src/notifications.js:1-7`](../src/notifications.js#L1) · `notifyTaskCreated`

<sub>Generado con code-flow · 16 pasos · 10 ficheros</sub>
