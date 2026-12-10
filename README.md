# code-flow

**Entiende código que no has escrito tú.** Pregúntale a Claude cómo funciona algo
de tu proyecto y obtén un visor interactivo: un árbol con el recorrido real de la
petición, sus bifurcaciones, y al pulsar cada paso, el código exacto de ese
fichero con las líneas clave resaltadas y anotadas.

> _"Explícame con code-flow qué pasa cuando un usuario crea una tarea"_

![code-flow](docs/screenshot.png)

Ejemplos: [flujo completo](examples/todo-api/.code-flow/crear-tarea.html)
([Markdown](examples/todo-api/.code-flow/crear-tarea.md)) ·
[modo foco](examples/todo-api/.code-flow/foco-verify-token.html)
([Markdown](examples/todo-api/.code-flow/foco-verify-token.md))

## Por qué

Cada vez más código lo escribe una IA. Funciona, pero cuando te toca tocarlo no
sabes por dónde pasa una petición. code-flow separa dos cosas:

- **Claude traza** el flujo leyendo tu código: qué pasos importan, qué ramas
  cambian el resultado, qué es asíncrono o lo inyecta el framework.
- **Un script extrae** el código del disco por rangos de líneas y lo valida. El
  código que ves nunca lo ha escrito ni resumido la IA.

## Qué lo hace distinto

| | |
|---|---|
| 🌳 **Árbol con bifurcaciones** | Cada rama lleva su condición (`sin token`, `≥ 100 abiertas`, `fuera de zona`). Los pasos compartidos se enlazan en vez de duplicarse. |
| 🎯 **Código real, líneas exactas** | Al pulsar un paso ves el fragmento del fichero con las líneas clave resaltadas y el scroll ya en ellas. |
| 💬 **Anotaciones en línea** | Notas incrustadas bajo líneas concretas: lo que no es obvio leyendo el código. |
| 🔁 **Entradas y salidas** | Qué datos entran y salen de cada paso (`LoginDto` → `{ user } + cookies`). |
| 🎯 **Modo foco** | Señala una función o una línea y obtén los dos sentidos: todos los caminos que llegan hasta ella (hasta las rutas, crons o eventos de entrada) y todo lo que pasa después. El botón **Centrar aquí** de cada paso te deja pedirlo con un clic. |
| ▶️ **Recorrido guiado** | `N` / `P` avanzan en orden de ejecución, paso a paso. |
| ⚓ **Flujos que sobreviven a los cambios** | Cada paso guarda un ancla. Si el código se desplaza, el rango se reubica solo. |
| 🔶 **Qué cambió desde un commit** | `--since main` marca los pasos afectados y muestra el diff de ese tramo. Ideal para revisar un PR por su impacto en el flujo. |
| ✅ **Documentación viva en CI** | `--check` falla si un flujo versionado ya no describe el código (fichero borrado, función movida, símbolo desaparecido). |
| 🔗 **Permalinks y editores** | Enlaces a GitHub/GitLab/Bitbucket fijados al commit, y apertura en VS Code, Cursor, Windsurf o JetBrains. |
| 📝 **Exporta a Markdown** | El mismo árbol con enlaces, listo para un PR o una wiki. |
| 🔒 **Redacción de secretos** | Claves, tokens y contraseñas literales se ocultan antes de generar el HTML. |
| 📦 **Cero dependencias** | Un único HTML que funciona sin conexión. El script solo necesita Node ≥ 18. |

## Instalación

Como plugin de Claude Code:

```
/plugin marketplace add Jaavier8/code-flow
/plugin install code-flow@code-flow
```

O a mano: copia `skills/code-flow` a `~/.claude/skills/code-flow`.

## Uso

Pídeselo a Claude en lenguaje natural:

- "¿Cómo funciona el login? Usa code-flow."
- "Traza qué pasa cuando se procesa un pago, desde el botón hasta la base de datos."
- "¿Qué ha cambiado en el flujo de checkout respecto a `main`?"
- "¿Quién llama a `calculateTaxes` y qué pasa después? Usa code-flow en modo foco."

Claude escribe una especificación en `.code-flow/<flujo>.json` y genera
`.code-flow/<flujo>.html`, más un `index.html` con todos los flujos.

### El script a mano

```bash
node skills/code-flow/scripts/build-flow.mjs .code-flow/login.json [opciones]
```

| Opción | Qué hace |
|---|---|
| `--pin` | Guarda anclas en la spec y aplica las reubicaciones. |
| `--since <ref>` | Marca los pasos cuyo código cambió desde `<ref>` (con diff). |
| `--md` | Genera también `<flujo>.md`. |
| `--check` | Solo valida; sale con 1 si hay errores o deriva. Para CI. |
| `--context <n>` | Líneas de contexto alrededor de cada rango (2). |
| `--out <f.html>` | Ruta de salida. |
| `--portable` | Quita las rutas absolutas locales del HTML, para compartirlo o publicarlo. |
| `--no-index` / `--no-redact` | Desactivan el índice o la redacción. |

### Flujos como documentación versionada

Versiona los `.json` (no los `.html`) y añade a tu CI:

```yaml
- run: node path/to/build-flow.mjs .code-flow/*.json --check
```

Si alguien refactoriza y el flujo documentado deja de ser cierto, la CI lo dice.

## Ejemplos con proyectos reales

En [`showcase/`](showcase/) hay cinco flujos sobre repositorios open source, en
Java, Python y TypeScript: Spring PetClinic, el tutorial de Flask, RealWorld
(Express + Prisma) y OWASP Juice Shop. En Juice Shop, code-flow sirve de
herramienta de revisión de seguridad: localiza la inyección SQL del login y,
en modo foco, muestra todos los caminos que acaban emitiendo un token de sesión.

![Juice Shop en modo foco](showcase/img/2-juiceshop-foco.png)

## Formato

La especificación está documentada en
[`skills/code-flow/references/schema.md`](skills/code-flow/references/schema.md).
Puedes escribirla tú, generarla con otra herramienta o editar la que produce
Claude.

## Proyectos parecidos

La idea no es única y hay buenas alternativas. Elige la que encaje con tu forma
de trabajar:

- [Windsurf/Devin Codemaps](https://docs.windsurf.com/windsurf/codemaps): integrado en el editor, comercial.
- [benjoox/code-viz](https://github.com/benjoox/code-viz): flujos animados por capas, validación estricta.
- [RahulSolanki1487/code-flow-visualizer](https://github.com/RahulSolanki1487/code-flow-visualizer): diagramas Mermaid y muchos frameworks.
- [plearaj/code-flow-skill](https://github.com/plearaj/code-flow-skill): grafo de llamadas con trazadores estáticos, multi-agente.

## Desarrollo

```bash
npm test
node skills/code-flow/scripts/build-flow.mjs examples/todo-api/.code-flow/crear-tarea.json --md --portable
```

## Licencia

MIT

---

### English

**code-flow** is a Claude Code skill that turns "how does X work?" into an
interactive, offline HTML viewer: a branching tree of the real execution path,
and the exact source of each step with highlighted and annotated lines. Claude
traces the flow; a dependency-free Node script extracts and validates code from
disk, so snippets are never invented. Focus mode shows every path that reaches a chosen function and everything that happens after it. Extras: guided step-through, anchors that
survive refactors, `--since <ref>` change impact with diffs, `--check` for CI,
permalinks, Markdown export and secret redaction. Install with
`/plugin marketplace add Jaavier8/code-flow`.
