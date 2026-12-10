# Flask (tutorial Flaskr) · Publicar un post

> ¿Qué ocurre cuando un usuario publica un post en la app del tutorial de Flask?

POST /create entra por el blueprint del blog. Antes de la vista, un hook global carga el usuario de la sesión en g.user y el decorador login_required corta si no hay sesión. La vista valida el título y, si todo va bien, inserta con la conexión SQLite que vive en g durante la petición; al terminar, un teardown la cierra.

- **La app registra blueprints y BBDD** — [`flaskr/__init__.py:30-46`](https://github.com/pallets/flask/blob/49943b5a94413a530761350f04e896f76e8d620e/examples/tutorial/flaskr/__init__.py#L30-L46) · `create_app`
  Application factory: aquí se enganchan el hook de usuario (vía auth.bp) y el cierre de la conexión (vía db.init_app).
  - **Carga el usuario de la sesión** — [`flaskr/auth.py:32-43`](https://github.com/pallets/flask/blob/49943b5a94413a530761350f04e896f76e8d620e/examples/tutorial/flaskr/auth.py#L32-L43) · `load_logged_in_user`
    Lee user_id de la cookie de sesión y deja la fila del usuario en g.user para el resto de la petición.
  - **Exige sesión (login_required)** — [`flaskr/auth.py:19-29`](https://github.com/pallets/flask/blob/49943b5a94413a530761350f04e896f76e8d620e/examples/tutorial/flaskr/auth.py#L19-L29) · `login_required`
    Decorador que envuelve la vista: depende de que el hook anterior ya haya rellenado g.user.
    - _[sin sesión]_ **Redirige al login** — [`flaskr/auth.py:24-25`](https://github.com/pallets/flask/blob/49943b5a94413a530761350f04e896f76e8d620e/examples/tutorial/flaskr/auth.py#L24-L25) · `login_required`
  - **POST /create** — [`flaskr/blog.py:60-83`](https://github.com/pallets/flask/blob/49943b5a94413a530761350f04e896f76e8d620e/examples/tutorial/flaskr/blog.py#L60-L83) · `create`
    Valida el título y guarda el post a nombre de g.user.
    - _[sin título]_ **Mensaje flash y vuelve al formulario** — [`flaskr/blog.py:69-83`](https://github.com/pallets/flask/blob/49943b5a94413a530761350f04e896f76e8d620e/examples/tutorial/flaskr/blog.py#L69-L83) · `create`
      - **Plantilla del formulario** — [`flaskr/templates/blog/create.html:8-14`](https://github.com/pallets/flask/blob/49943b5a94413a530761350f04e896f76e8d620e/examples/tutorial/flaskr/templates/blog/create.html#L8-L14)
    - _[título correcto]_ **Obtiene la conexión de la petición** — [`flaskr/db.py:9-20`](https://github.com/pallets/flask/blob/49943b5a94413a530761350f04e896f76e8d620e/examples/tutorial/flaskr/db.py#L9-L20) · `get_db`
      - **INSERT y redirección** — [`flaskr/blog.py:74-81`](https://github.com/pallets/flask/blob/49943b5a94413a530761350f04e896f76e8d620e/examples/tutorial/flaskr/blog.py#L74-L81) · `create`
      - **Cierra la conexión al final** — [`flaskr/db.py:23-30`](https://github.com/pallets/flask/blob/49943b5a94413a530761350f04e896f76e8d620e/examples/tutorial/flaskr/db.py#L23-L30) · `close_db`

<sub>Generado con code-flow · 10 pasos · 5 ficheros · 49943b5</sub>
