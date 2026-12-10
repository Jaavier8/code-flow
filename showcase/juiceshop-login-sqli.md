# OWASP Juice Shop · Login (y su inyección SQL)

> ¿Cómo funciona el login de Juice Shop y dónde está la vulnerabilidad?

POST /rest/user/login construye la consulta SQL concatenando el email tal cual: con «' OR 1=1--» la condición de contraseña desaparece y se entra como el primer usuario (el admin). Si la consulta devuelve usuario, se emite un JWT RS256 firmado con una clave privada que está en el propio código, y la sesión se guarda en un mapa en memoria. Juice Shop es una aplicación deliberadamente vulnerable de OWASP para formación.

- **POST /rest/user/login** — [`server.ts:632-633`](https://github.com/juice-shop/juice-shop/blob/9fdb1f8f09d13bf12b18219ace3d8f7c3d77222f/server.ts#L632-L633)
  - **Consulta el usuario** — [`routes/login.ts:32-55`](https://github.com/juice-shop/juice-shop/blob/9fdb1f8f09d13bf12b18219ace3d8f7c3d77222f/routes/login.ts#L32-L55) · `login`
    Una sola consulta SQL en crudo con Sequelize busca email + hash de contraseña.
    - **Hash de la contraseña** — [`lib/insecurity.ts:41-41`](https://github.com/juice-shop/juice-shop/blob/9fdb1f8f09d13bf12b18219ace3d8f7c3d77222f/lib/insecurity.ts#L41-L41) · `hash`
    - _[usuario con 2FA activado]_ **Pide el segundo factor** — [`routes/login.ts:37-46`](https://github.com/juice-shop/juice-shop/blob/9fdb1f8f09d13bf12b18219ace3d8f7c3d77222f/routes/login.ts#L37-L46) · `login`
      Devuelve 401 con un token temporal que solo sirve para /rest/2fa/verify.
      - ↪ Token temporal firmado con la misma clave
    - _[usuario encontrado]_ **Abre sesión** — [`routes/login.ts:19-30`](https://github.com/juice-shop/juice-shop/blob/9fdb1f8f09d13bf12b18219ace3d8f7c3d77222f/routes/login.ts#L19-L30) · `afterLogin`
      Crea o recupera la cesta, firma el JWT y registra la sesión.
      - **Firma el JWT (RS256, 6 h)** — [`lib/insecurity.ts:52-55`](https://github.com/juice-shop/juice-shop/blob/9fdb1f8f09d13bf12b18219ace3d8f7c3d77222f/lib/insecurity.ts#L52-L55) · `authorize`
        - **Clave privada en el código fuente** — [`lib/insecurity.ts:20-21`](https://github.com/juice-shop/juice-shop/blob/9fdb1f8f09d13bf12b18219ace3d8f7c3d77222f/lib/insecurity.ts#L20-L21) · `privateKey`
      - **Sesión en memoria** — [`lib/insecurity.ts:70-79`](https://github.com/juice-shop/juice-shop/blob/9fdb1f8f09d13bf12b18219ace3d8f7c3d77222f/lib/insecurity.ts#L70-L79) · `authenticatedUsers`
    - _[sin coincidencias]_ **401 Invalid email or password** — [`routes/login.ts:47-51`](https://github.com/juice-shop/juice-shop/blob/9fdb1f8f09d13bf12b18219ace3d8f7c3d77222f/routes/login.ts#L47-L51) · `login`

<sub>Generado con code-flow · 9 pasos · 3 ficheros · 9fdb1f8</sub>
