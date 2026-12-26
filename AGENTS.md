# Bunker616 — instrucciones del proyecto

Lector de cómics y manga para servidores [Komga](https://komga.org). React Native 0.87 (CLI, sin Expo), TypeScript, React Navigation 7, TanStack Query 5, axios, Reanimated 4 y Jest. Se publica para Android; iOS está sin compilar ni probar (#17). Textos de la app, comentarios, documentación y commits, en español; nombres del código, en inglés.

- `src/features/`: una carpeta por flujo (`auth`, `home`, `library`, `series`, `reader`, `offline`, `sync`, `settings`…).
- `src/shared/`: API de Komga, componentes, tema, puente nativo y utilidades.
- `src/navigation/`: rutas y sus tipos. `android/`: proyecto nativo y módulo Kotlin.

## Quién hace qué

Se trabaja desde T3 Code con dos papeles:

- **Claude, orquestador**: habla con el usuario, decide y encarga. No escribe código de la app.
- **DeepSeek, `programador`** (`.opencode/agents/programador.md`, en OpenCode Go): hace la tarea entera, de buscar a abrir la PR. Si eres tú, salta a [Skills](#skills).

Para un cambio evidente, el usuario puede hablar directamente con el `programador`, sin Claude.

### Si eres Claude

Para hacer una tarea o elegir la siguiente, carga la skill `tarea` (`/tarea 82`): trae el orden y la plantilla del encargo.

1. **Gasta poco contexto.** Abre como mucho 2 o 3 ficheros; si hace falta buscar más, que lo haga el `programador`. No cargues las skills técnicas: nómbralas en el encargo.
2. **Encarga con `delegate_task`**, con `target`: `{ "providerInstanceId": "opencode", "model": "opencode-go/deepseek-v4.1-flash", "options": { "variant": "high" } }`. Una tarea, un encargo; en paralelo solo si son independientes y con `isolation: "worktree"`. No uses subagentes de Claude salvo que el usuario los pida.
3. **El encargo se entiende solo**: el `programador` no ve la conversación. T3 ya lo arranca con su rol (`default_agent` en `opencode.json`), pero en `full-access` no cuentes con los permisos de su cabecera.
4. **Espera el aviso de T3**, sin consultar el estado. Al terminar, lee el diff una vez: entero si toca sesión y contraseñas, datos guardados en el móvil, código nativo o dependencias; si es enorme, las partes delicadas. No repitas sus pruebas si el CI está verde.
5. **Si hay fallos, una ronda de correcciones** con la lista completa. Si sigue mal, replantea el encargo.
6. Si OpenCode Go falla o se queda sin cuota, dilo y pregunta; no cambies de modelo ni programes tú.
7. Al cerrar una tarea, sugiere abrir un hilo nuevo para la siguiente.

## Skills

Viven en `.claude/skills/` y las leen Claude Code y OpenCode. Quien hace el trabajo carga las que toquen antes de editar, y solo esas.

| Tema | Skill |
|---|---|
| Encargar una tarea de principio a fin (solo Claude) | `tarea` |
| Varias issues seguidas, sin sacar versión (solo Claude) | `paquete` |
| Investigar un fallo de la app (solo Claude) | `fallo` |
| Apuntar una idea como issue o buscar ideas nuevas (solo Claude) | `idea` |
| APK de prueba para el móvil (solo Claude) | `apk` |
| Publicar una versión (solo Claude) | `release` |
| Pantallas, navegación, componentes y tema | `pantallas` |
| Lector: páginas, gestos, zoom, ajustes de lectura | `lector` |
| API de Komga, sesión, datos guardados, descargas, progreso, copia de seguridad | `datos-offline` |
| Kotlin, permisos, Gradle y dependencias con código nativo | `android-nativo` |
| Pruebas manuales pendientes (solo Claude) | `probar` |
| Documentación (y al cerrar cualquier cambio) | `docs-proyecto` |
| Rama, commit y PR | `git-pr` |

## Dónde mirar

- `docs/SIGUIENTES_PASOS.md`: el plan, con el orden de las tareas, lo que cada una necesita saber y lo que ya está hecho. `docs/planificacion/`: errores, deuda técnica y tareas a mano.
- `docs/CHANGELOG.md`: qué ha cambiado.
- `docs/ARCHITECTURE.md`: estructura, reglas entre carpetas y navegación. `docs/DESIGN.md`: diseño y tema.
- `README.md`: qué hace la app. `CONTRIBUTING.md`: ramas, PR y versiones.

Si un dato importa, compruébalo en el código: la documentación puede ir por detrás.

## Reglas

- Un feature no importa la pantalla de otro. Algo pasa a `shared/` cuando lo usan dos o más.
- Colores, tipografía y espaciado, de `useTheme()`; los colores fijos del lector son la excepción.
- Una clave de guardado ya publicada (`bunker616.*`) no cambia de nombre ni de formato sin leer también el anterior: al actualizar, la gente perdería sus datos.
- Las credenciales van solo en el Keychain: nunca en AsyncStorage, registros, copias de seguridad ni textos de error.
- No añadas avisos de ESLint nuevos ni pases Prettier a ficheros enteros: hay deuda antigua y ensuciaría el diff.
- Una dependencia nueva, sobre todo con código nativo, se pregunta antes.
- `npm run check` pasa tipos, lint y tests. En este servidor: `nice -n 19 npm run check -- --maxWorkers=2`.

## Antes de dar un cambio por terminado

- ¿Qué pasa sin conexión, con el servidor caído o con una respuesta vacía?
- ¿Y quien ya tiene la app instalada, con sus datos y descargas?
- ¿Se ve bien en claro y en oscuro, y en móvil y tableta?
- ¿Los botones nuevos tienen `accessibilityLabel`?
- Un test del caso que puede romperlo y `npm run check` en verde.
- Aquí no hay SDK de Android ni emulador: en la PR, di **qué hay que probar en el móvil** y no des por probado lo que nadie ha visto.

## Seguridad

- **El repositorio es público**: ni direcciones de servidores, correos, contraseñas o capturas con datos personales en commits, issues, PR o tests.
- No toques `android/app/debug.keystore`: firma todas las versiones, y con otra clave la gente no podría actualizar.
- Nada de `git reset --hard`, `git clean`, borrados recursivos ni `npm publish` sin permiso explícito.
- Nunca push directo a `main` ni a `developer`. Ni etiquetas `v*` ni versiones si no se piden: publican un APK.
