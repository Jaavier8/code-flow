---
name: code-flow
description: >
  Explica el flujo de una petición, funcionalidad o caso de uso generando un visor
  HTML interactivo: un árbol de pasos (entrada → controlador → servicio → BBDD…)
  con sus bifurcaciones, y al pulsar cada paso se muestra al lado el código EXACTO
  del fichero con las líneas implicadas resaltadas y anotadas. También marca qué
  pasos cambiaron desde un commit y valida en CI que un flujo documentado sigue
  vigente. Úsala cuando el usuario pida "explícame el flujo de…", "cómo funciona X
  por dentro", "por dónde pasa la petición…", "traza…", "sigue la llamada…",
  "qué ha cambiado en el flujo de…", "code-flow", o quiera entender código que no
  escribió.
---

# code-flow — Visor de flujos de código

Objetivo: que alguien que no escribió el código pueda **seguir una petición paso a
paso**, viendo en cada paso el fragmento real del fichero.

Tú (Claude) haces el **trazado**: lees el código y decides qué pasos y
bifurcaciones importan. El script `scripts/build-flow.mjs` (Node ≥ 18, sin
dependencias) hace la **extracción**: saca el código del disco por rangos de
líneas, lo valida y genera el HTML. El código que ve el usuario nunca lo escribes
tú.

`<skill>` es la carpeta de este fichero.

## Flujo de trabajo

1. **Acota la pregunta.** Identifica el punto de entrada concreto: ruta HTTP,
   página, comando CLI, evento, cron, botón… Si es ambiguo, elige el principal y
   dilo; pregunta solo si de verdad no se puede decidir. Si el usuario pide "qué
   cambió" en un flujo, averigua la referencia de comparación (rama base, tag,
   `HEAD~n`) para el paso 5.

2. **Localiza rápido.** Si el repo tiene `graphify-out/graph.json`, empieza por
   `graphify query "<pregunta>" --budget 1200` y `graphify path "<A>" "<B>"` para
   encontrar la entrada y la cadena de llamadas sin leer ficheros enteros. Si no,
   usa Grep sobre rutas, decoradores, nombres de handler, etc. Si hay
   `.code-flow/*.json` previos, reutiliza los nodos que sirvan.

3. **Traza leyendo código real.** Desde la entrada, sigue las llamadas. Para cada
   paso relevante anota fichero, símbolo y **rango de líneas verificado leyendo el
   fichero con números de línea** (nunca de memoria).
   - Si empieza en el frontend, incluye el componente/hook y la llamada HTTP, y
     salta al backend.
   - Incluye los pasos implícitos del framework que cambian el resultado (guards,
     middlewares, interceptores, validación, permisos) con `kind: "framework"`.
   - Bifurcaciones: las que cambian el resultado (validación que falla, sin
     permisos, early return, error, caché hit/miss, feature flag). No cada `if`.
     Cada rama es un hijo con `branch: "<condición>"`.
   - Llamadas no resolubles estáticamente (DI por token, eventos, colas,
     reflexión): resuélvelas leyendo el código y márcalas `inferred` o `async`.
   - Para en librerías externas y utilidades triviales.
   - Orden de los hijos = orden de ejecución (el recorrido guiado lo usa).
   - 8–40 nodos. Si sale más, corta profundidad y dilo en `summary`.

4. **Escribe la especificación** en `<raíz-del-repo>/.code-flow/<slug>.json`
   según `<skill>/references/schema.md`. Lo que más aporta:
   - `highlight`: las líneas exactas que importan (la llamada al siguiente paso,
     la condición, el `throw`, la query).
   - `annotations`: 1–3 notas por paso en líneas concretas, explicando lo que no
     es obvio ("un admin se salta la comprobación de propietario"). Se ven
     incrustadas en el código.
   - `io`: qué datos entran y salen del paso (`CreateTaskInput` → `Task`).
   - `summary`: 1–2 frases en el idioma del usuario.

5. **Genera el visor:**
   ```bash
   node <skill>/scripts/build-flow.mjs .code-flow/<slug>.json --pin --md
   ```
   - `--pin` guarda un ancla (texto de la primera línea) en cada nodo: si el
     código se desplaza más adelante, el script reubica los rangos solo.
   - `--md` crea además un Markdown con enlaces (permalinks si hay remoto git),
     útil para PRs y wikis.
   - `--since <ref>` marca los pasos cuyo código cambió desde esa referencia y
     añade la pestaña "Cambios" con el diff de ese rango.
   - Se regenera `.code-flow/index.html` con todos los flujos.

   **Corrige todos los avisos** (normalmente rangos desplazados o símbolos que no
   aparecen) y vuelve a ejecutarlo hasta que salga limpio.

6. **Entrega.** Abre el HTML para el usuario (o compártelo con SendUserFile en
   modo render) y responde con un resumen corto del flujo (3–6 líneas) y la ruta.
   Si `.code-flow/` no está en `.gitignore`, menciónalo una vez: puede querer
   versionar los `.json` como documentación viva e ignorar los `.html`.

## Modo foco: quién llega aquí y qué pasa después

Úsalo cuando el usuario señale un punto concreto (una función, un método, una
línea: "¿quién llama a X?", "¿desde dónde se llega a esta línea?", "si cambio X,
¿qué se ve afectado?", o el texto que copia el botón **Centrar aquí** del visor).

- La spec usa `focus` (el punto elegido) en lugar de `entry`. Sus `children` son
  lo que pasa después, como en un flujo normal.
- `callers` lista quién llama al foco **directamente**. Los `children` de cada
  caller son quién lo llama a él, y así hacia arriba hasta los puntos de entrada
  (rutas, crons, CLI, eventos, consumidores de cola) con `kind: "entry"`.
- Busca los callers de verdad: Grep del nombre (llamadas, referencias,
  `this.x.metodo`, inyección por token, `emit`/`on` del evento, decoradores),
  descartando definiciones, imports y tests salvo que el usuario los quiera. Si
  hay graphify, `graphify path` ayuda. Cada caller apunta a la línea de la llamada
  (`highlight`), no solo a la función.
- Hacia arriba crece rápido: hasta 3–4 niveles o hasta el punto de entrada. Si una
  rama sube a muchos sitios, agrupa (`"title": "12 handlers de informes"` sin
  fichero) y menciónalo en `summary`.
- Un mismo caller que aparece en varias ramas: usa `ref` la segunda vez.

## Documentación viva (CI)

Si el usuario quiere mantener flujos versionados, sugiere en CI:
```bash
node <skill>/scripts/build-flow.mjs .code-flow/*.json --check
```
Sale con código 1 si un fichero desapareció, un ancla se perdió, un rango se
movió o un símbolo ya no está: el flujo documentado ya no describe el código.

## Reglas

- Nunca inventes código ni líneas: todo rango sale de una lectura real.
- Precisión antes que exhaustividad.
- Títulos de nodo cortos y descriptivos (`Valida permisos`); el nombre técnico va
  en `symbol`.
- Paso reutilizado desde otra rama: `"ref": "<id>"` en lugar de repetirlo.
- El script oculta valores que parecen secretos (claves, tokens, contraseñas
  literales). No uses `--no-redact` salvo que el usuario lo pida.
