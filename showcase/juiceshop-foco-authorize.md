# OWASP Juice Shop · Foco: ¿quién puede emitir tokens de sesión?

> ¿Desde qué endpoints se llega a security.authorize() y qué hace después?

authorize() firma un JWT con la clave privada del servidor: es la puerta de cualquier sesión. Se llega desde 7 sitios en 6 endpoints: login con contraseña (y su token temporal de 2FA), verificación y estado de 2FA, login con passkey, alta en Deluxe y cambio de nombre de usuario. Revisarlos juntos es una auditoría de autenticación en un solo árbol; dos de ellos tienen vulnerabilidades intencionadas.

## ↑ Cómo se llega aquí

_Cada nivel de sangría es quién llama al de encima._

- **Sesión tras login con contraseña** — [`routes/login.ts:19-30`](https://github.com/juice-shop/juice-shop/blob/9fdb1f8f09d13bf12b18219ace3d8f7c3d77222f/routes/login.ts#L19-L30) · `afterLogin`
  - **Handler de login** — [`routes/login.ts:32-55`](https://github.com/juice-shop/juice-shop/blob/9fdb1f8f09d13bf12b18219ace3d8f7c3d77222f/routes/login.ts#L32-L55) · `login`
    - **POST /rest/user/login** — [`server.ts:633-633`](https://github.com/juice-shop/juice-shop/blob/9fdb1f8f09d13bf12b18219ace3d8f7c3d77222f/server.ts#L633-L633)
- **Token temporal de 2FA** — [`routes/login.ts:37-46`](https://github.com/juice-shop/juice-shop/blob/9fdb1f8f09d13bf12b18219ace3d8f7c3d77222f/routes/login.ts#L37-L46) · `login`
  - ↪ Handler de login
- **Verifica el código TOTP** — [`routes/2fa.ts:16-51`](https://github.com/juice-shop/juice-shop/blob/9fdb1f8f09d13bf12b18219ace3d8f7c3d77222f/routes/2fa.ts#L16-L51) · `verify`
  - **POST /rest/2fa/verify** — [`server.ts:487-491`](https://github.com/juice-shop/juice-shop/blob/9fdb1f8f09d13bf12b18219ace3d8f7c3d77222f/server.ts#L487-L491)
- **Token de alta de 2FA** — [`routes/2fa.ts:58-77`](https://github.com/juice-shop/juice-shop/blob/9fdb1f8f09d13bf12b18219ace3d8f7c3d77222f/routes/2fa.ts#L58-L77) · `status`
  - **GET /rest/2fa/status** — [`server.ts:493-493`](https://github.com/juice-shop/juice-shop/blob/9fdb1f8f09d13bf12b18219ace3d8f7c3d77222f/server.ts#L493-L493)
- **Sesión tras login con passkey** — [`routes/passkey.ts:61-69`](https://github.com/juice-shop/juice-shop/blob/9fdb1f8f09d13bf12b18219ace3d8f7c3d77222f/routes/passkey.ts#L61-L69) · `issuePasskeySession`
  - **Verifica la firma del passkey** — [`routes/passkey.ts:180-223`](https://github.com/juice-shop/juice-shop/blob/9fdb1f8f09d13bf12b18219ace3d8f7c3d77222f/routes/passkey.ts#L180-L223) · `loginVerify`
    - **POST /rest/passkey/login-verify** — [`server.ts:510-510`](https://github.com/juice-shop/juice-shop/blob/9fdb1f8f09d13bf12b18219ace3d8f7c3d77222f/server.ts#L510-L510)
- **Alta en Deluxe (token con nuevo rol)** — [`routes/deluxe.ts:42-50`](https://github.com/juice-shop/juice-shop/blob/9fdb1f8f09d13bf12b18219ace3d8f7c3d77222f/routes/deluxe.ts#L42-L50) · `upgradeToDeluxe`
  - **POST /rest/deluxe-membership** — [`server.ts:667-667`](https://github.com/juice-shop/juice-shop/blob/9fdb1f8f09d13bf12b18219ace3d8f7c3d77222f/server.ts#L667-L667)
- **Cambio de nombre de usuario** — [`routes/updateUserProfile.ts:15-44`](https://github.com/juice-shop/juice-shop/blob/9fdb1f8f09d13bf12b18219ace3d8f7c3d77222f/routes/updateUserProfile.ts#L15-L44) · `updateUserProfile`
  - **POST /profile** — [`server.ts:705-705`](https://github.com/juice-shop/juice-shop/blob/9fdb1f8f09d13bf12b18219ace3d8f7c3d77222f/server.ts#L705-L705)

## ◉ Foco y ↓ qué pasa después

- **security.authorize()** — [`lib/insecurity.ts:52-55`](https://github.com/juice-shop/juice-shop/blob/9fdb1f8f09d13bf12b18219ace3d8f7c3d77222f/lib/insecurity.ts#L52-L55) · `authorize`
  Firma lo que reciba como payload, sin filtrar campos.
  - **Usa la clave privada hardcodeada** — [`lib/insecurity.ts:20-21`](https://github.com/juice-shop/juice-shop/blob/9fdb1f8f09d13bf12b18219ace3d8f7c3d77222f/lib/insecurity.ts#L20-L21) · `privateKey`
  - **jsonwebtoken.sign**
    Librería externa.

<sub>Generado con code-flow · 18 pasos · 7 ficheros · 9fdb1f8</sub>
