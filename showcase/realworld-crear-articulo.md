# RealWorld (Express + Prisma) · Crear un artículo

> ¿Por dónde pasa POST /api/articles hasta que el artículo queda guardado?

La petición atraviesa los middlewares globales, el router montado en /api y express-jwt, que valida el token y deja el usuario en req.auth. El servicio valida campos obligatorios, construye un slug único por autor y crea el artículo con sus etiquetas en una sola llamada a Prisma. Los errores de cualquier punto acaban en el manejador global, que traduce 401, 422 y 500.

- **Middlewares globales de Express** — [`src/main.ts:13-16`](https://github.com/gothinkster/node-express-realworld-example-app/blob/30b68e1e881462b2f4164ea09ab4c4f5699c7b0b/src/main.ts#L13-L16) · `app.use`
  CORS, parseo del JSON y el árbol de rutas, en este orden.
  - **Router montado en /api** — [`src/app/routes/routes.ts:7-13`](https://github.com/gothinkster/node-express-realworld-example-app/blob/30b68e1e881462b2f4164ea09ab4c4f5699c7b0b/src/app/routes/routes.ts#L7-L13)
    Cada controlador es un Router; todos cuelgan de /api.
  - **Valida el JWT (auth.required)** — [`src/app/routes/auth/auth.ts:4-26`](https://github.com/gothinkster/node-express-realworld-example-app/blob/30b68e1e881462b2f4164ea09ab4c4f5699c7b0b/src/app/routes/auth/auth.ts#L4-L26) · `auth`
    express-jwt verifica firma y algoritmo; si falla, lanza UnauthorizedError.
    - _[token ausente o inválido]_ **401 missing authorization credentials** — [`src/main.ts:26-47`](https://github.com/gothinkster/node-express-realworld-example-app/blob/30b68e1e881462b2f4164ea09ab4c4f5699c7b0b/src/main.ts#L26-L47)
      El manejador global de errores reconoce UnauthorizedError.
  - **POST /api/articles** — [`src/app/routes/article/article.controller.ts:71-78`](https://github.com/gothinkster/node-express-realworld-example-app/blob/30b68e1e881462b2f4164ea09ab4c4f5699c7b0b/src/app/routes/article/article.controller.ts#L71-L78)
    Delega en el servicio; cualquier excepción se pasa a next().
    - **Valida y crea el artículo** — [`src/app/routes/article/article.service.ts:162-192`](https://github.com/gothinkster/node-express-realworld-example-app/blob/30b68e1e881462b2f4164ea09ab4c4f5699c7b0b/src/app/routes/article/article.service.ts#L162-L192) · `createArticle`
      - _[falta title, description o body]_ **422 can't be blank** — [`src/app/routes/article/article.service.ts:166-176`](https://github.com/gothinkster/node-express-realworld-example-app/blob/30b68e1e881462b2f4164ea09ab4c4f5699c7b0b/src/app/routes/article/article.service.ts#L166-L176) · `createArticle`
        - ↪ Manejador global → 422
      - **¿Existe ya ese slug?** — [`src/app/routes/article/article.service.ts:180-191`](https://github.com/gothinkster/node-express-realworld-example-app/blob/30b68e1e881462b2f4164ea09ab4c4f5699c7b0b/src/app/routes/article/article.service.ts#L180-L191) · `createArticle`
        - _[slug repetido]_ **422 must be unique** — [`src/app/routes/article/article.service.ts:189-191`](https://github.com/gothinkster/node-express-realworld-example-app/blob/30b68e1e881462b2f4164ea09ab4c4f5699c7b0b/src/app/routes/article/article.service.ts#L189-L191) · `createArticle`
      - **Crea artículo y etiquetas** — [`src/app/routes/article/article.service.ts:193-239`](https://github.com/gothinkster/node-express-realworld-example-app/blob/30b68e1e881462b2f4164ea09ab4c4f5699c7b0b/src/app/routes/article/article.service.ts#L193-L239) · `createArticle`
  - **Manejador global de errores** — [`src/main.ts:26-47`](https://github.com/gothinkster/node-express-realworld-example-app/blob/30b68e1e881462b2f4164ea09ab4c4f5699c7b0b/src/main.ts#L26-L47)
    Último middleware: traduce UnauthorizedError a 401, HttpException a su código y el resto a 500.

<sub>Generado con code-flow · 11 pasos · 5 ficheros · 30b68e1</sub>
