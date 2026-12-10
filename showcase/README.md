# Showcase: code-flow sobre proyectos open source reales

Cinco flujos generados con code-flow sobre cuatro repositorios públicos, en
cuatro lenguajes y frameworks distintos. Cada visor es un HTML autocontenido:
descárgalo y ábrelo en el navegador. Todos se generaron con `--portable`, así
que no contienen rutas locales, y el botón «Ver en el repositorio» enlaza a la
línea exacta del commit analizado.

| Flujo | Proyecto | Stack | Nodos |
|---|---|---|---|
| [Login y su inyección SQL](juiceshop-login-sqli.html) · [md](juiceshop-login-sqli.md) | OWASP Juice Shop | TypeScript · Express · Sequelize | 9 |
| [Foco: ¿quién puede emitir tokens de sesión?](juiceshop-foco-authorize.html) · [md](juiceshop-foco-authorize.md) | OWASP Juice Shop | TypeScript · Express · JWT | 18 |
| [Buscar propietarios](petclinic-buscar-propietarios.html) · [md](petclinic-buscar-propietarios.md) | Spring PetClinic | Java · Spring Boot · JPA | 12 |
| [Publicar un post](flask-publicar-post.html) · [md](flask-publicar-post.md) | Flask (tutorial Flaskr) | Python · Flask · SQLite | 10 |
| [Crear un artículo](realworld-crear-articulo.html) · [md](realworld-crear-articulo.md) | RealWorld Express | TypeScript · Express · Prisma | 11 |

## Seguridad: OWASP Juice Shop

Juice Shop es una aplicación deliberadamente vulnerable de OWASP para formación.
Dos flujos muestran code-flow como herramienta de revisión:

- **Login:** el árbol lleva de la ruta a la consulta SQL que concatena el email
  (inyección SQL), al MD5 sin sal y a la firma del JWT con una clave privada que
  está en el código. code-flow redacta esa clave al generar el visor.
- **Modo foco sobre `security.authorize()`:** en vez de seguir una petición, se
  centra en la función que firma los tokens y sube por todos los caminos que
  llegan a ella: 7 llamadas desde 6 endpoints. En un solo árbol queda la
  superficie de autenticación completa, incluido el login con passkey que emite
  sesión aunque la firma no sea válida.

![Juice Shop: login con inyección SQL](img/1-juiceshop-sqli.png)

![Juice Shop: modo foco sobre authorize()](img/2-juiceshop-foco.png)

## Otros stacks

![Spring PetClinic: buscar propietarios](img/3-petclinic.png)

![Flask: publicar un post](img/4-flask.png)

![RealWorld Express + Prisma: crear un artículo](img/5-realworld.png)

## Cómo reproducirlo

Las specs (`*.json`) apuntan a clones locales en `../.demos/` (ignorado por git):

```bash
mkdir -p .demos && cd .demos
git clone https://github.com/spring-projects/spring-petclinic.git
git clone https://github.com/pallets/flask.git
git clone https://github.com/gothinkster/node-express-realworld-example-app.git realworld-express
git clone https://github.com/juice-shop/juice-shop.git
cd ..
node skills/code-flow/scripts/build-flow.mjs showcase/*.json --md --portable
```

Si los repositorios han cambiado desde entonces, `--pin` reubica los rangos
desplazados gracias a las anclas guardadas en cada spec, y `--check` avisa de
lo que ya no cuadra.

## Atribución

Los visores incluyen fragmentos de código de estos proyectos, bajo sus licencias:

- [OWASP Juice Shop](https://github.com/juice-shop/juice-shop) (commit `9fdb1f8`): MIT, © Bjoern Kimminich y colaboradores.
- [Spring PetClinic](https://github.com/spring-projects/spring-petclinic) (commit `1a87d29`): Apache-2.0.
- [Flask](https://github.com/pallets/flask) (commit `49943b5`): BSD-3-Clause, © Pallets.
- [node-express-realworld-example-app](https://github.com/gothinkster/node-express-realworld-example-app) (commit `30b68e1`): MIT.

Las explicaciones y anotaciones de los flujos son de code-flow; no están
respaldadas por esos proyectos.
