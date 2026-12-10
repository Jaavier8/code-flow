# Esquema de la especificación de flujo

```jsonc
{
  "title": "Crear una tarea",                     // obligatorio
  "question": "¿Qué pasa al crear una tarea?",    // la pregunta del usuario
  "root": "..",                                   // raíz del código; relativa a la carpeta del JSON o absoluta
  "summary": "Resumen del flujo completo en 2-4 frases.",
  "entry": { /* Nodo */ }                         // obligatorio: nodo raíz
}
```

Usa `"root": ".."` cuando el JSON vive en `<repo>/.code-flow/`: así la spec es
portable y se puede versionar.

## Nodo

| Campo         | Tipo                        | Notas |
|---------------|-----------------------------|-------|
| `id`          | string                      | Opcional; se genera si falta. Necesario si otro nodo lo referencia con `ref`. |
| `title`       | string                      | Obligatorio. Corto. |
| `kind`        | string                      | `entry`, `call` (por defecto), `framework`, `branch`, `async`, `inferred`, `db`, `external`, `error`. |
| `branch`      | string                      | Condición bajo la que se ejecuta este nodo respecto a su padre (`"sin permiso"`, `"ok"`). |
| `file`        | string                      | Ruta relativa a `root`. Omitir solo en nodos sin código. |
| `symbol`      | string                      | Función/método/clase. El script comprueba que el último segmento aparece en el rango o antes en el fichero. |
| `lines`       | `[inicio, fin]`             | 1-based, inclusivo. Obligatorio si hay `file`. |
| `highlight`   | `(n \| [a, b])[]`           | Líneas a resaltar, dentro de `lines`. |
| `annotations` | `{ "<línea>": "texto" }`    | Notas incrustadas bajo líneas concretas del código. |
| `io`          | `{ "in": str, "out": str }` | Datos que entran y salen del paso (tipos, DTOs, forma del objeto). |
| `summary`     | string                      | 1–2 frases. |
| `notes`       | string                      | Detalle extra, advertencias, efectos secundarios. |
| `anchor`      | string                      | Texto de la primera línea no vacía del rango. Lo añade `--pin`; si el código se mueve, el nodo se reubica a la ocurrencia más cercana. |
| `children`    | Nodo[]                      | Pasos siguientes, en orden de ejecución. |
| `ref`         | string                      | En lugar de todo lo anterior (salvo `branch`/`title`): enlaza a un nodo existente por `id`. |

## Modo foco

En lugar de `entry`, la raíz es `focus` y se añade `callers`:

```jsonc
{
  "title": "Foco: verifyToken",
  "root": "..",
  "focus": {                 // el punto elegido; children = lo que pasa después
    "id": "verify", "title": "verifyToken", "file": "src/auth/tokens.js", "lines": [6, 9],
    "children": [ /* … */ ]
  },
  "callers": [               // quién llama al foco directamente
    {
      "id": "requireAuth", "title": "requireAuth", "file": "src/middleware/auth.js",
      "lines": [3, 14], "highlight": [9],              // la línea de la llamada
      "children": [                                    // quién llama a requireAuth
        { "kind": "entry", "title": "POST /tasks", "file": "src/server.js", "lines": [12, 12] }
      ]
    }
  ]
}
```

Los nodos de `callers` admiten los mismos campos que cualquier nodo.

## Ejemplo mínimo

```json
{
  "title": "Login",
  "question": "¿Cómo funciona el login?",
  "root": "..",
  "summary": "El controlador valida el body, el servicio comprueba la contraseña y emite cookies.",
  "entry": {
    "id": "ctrl",
    "kind": "entry",
    "title": "POST /auth/login",
    "file": "src/auth/auth.controller.ts",
    "symbol": "AuthController.login",
    "lines": [40, 58],
    "highlight": [[44, 45]],
    "io": { "in": "LoginDto { email, password }", "out": "{ user } + cookies" },
    "summary": "Recibe credenciales y delega en AuthService.",
    "children": [
      {
        "id": "svc",
        "title": "Comprueba credenciales",
        "file": "src/auth/auth.service.ts",
        "symbol": "login",
        "lines": [120, 170],
        "highlight": [131, [140, 142]],
        "annotations": { "131": "Busca por email normalizado (minúsculas)." },
        "summary": "Busca el usuario y compara el hash.",
        "children": [
          { "branch": "contraseña incorrecta", "kind": "error", "title": "401 Unauthorized",
            "file": "src/auth/auth.service.ts", "lines": [133, 136] },
          { "branch": "ok", "ref": "ctrl", "title": "Vuelve al controlador" }
        ]
      }
    ]
  }
}
```
