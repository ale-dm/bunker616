# Cómo contribuir a Bunker616

Gracias por echar una mano. Esto es lo que hace falta para que un cambio entre sin sorpresas.

## Avisar de un fallo o proponer algo

Abre una [issue](https://github.com/ale-dm/bunker616/issues/new/choose) con la plantilla que toque. El repositorio es público: no pongas la dirección de tu servidor, correos, contraseñas ni capturas donde se vean.

Etiquetas: `bug` o `enhancement`, prioridad `P1` (urgente) a `P3`, y tamaño `esfuerzo-S`, `esfuerzo-M` o `esfuerzo-L`.

## Preparar el entorno

Hace falta Node 22.11 o superior. Para abrir la app en Android, además, JDK 17 o 21 y Android Studio; para iOS, un Mac con Xcode (todavía sin probar, ver #17).

```bash
git clone https://github.com/ale-dm/bunker616.git
cd bunker616
git switch developer
npm ci
npm run check      # tipos, lint y tests: lo mismo que pasa el CI
npm run android    # con un emulador abierto o un móvil conectado
```

Para usarla necesitas un servidor [Komga](https://komga.org) propio.

## Ramas

| Rama | Para qué |
|---|---|
| `main` | Lo publicado. Cada versión lleva aquí su etiqueta `vX.Y.Z`. |
| `developer` | Integración. Todo el trabajo entra aquí. |
| `feature/`, `fix/`, `refactor/`, `docs/` + `<issue>-algo-corto` | Un cambio cada una, siempre desde `developer`. |

No se hace push directo a `main` ni a `developer`.

## Commits y pull requests

- [Conventional Commits](https://www.conventionalcommits.org/es/) en español: `fix(lector): conservar la página al girar (#82)`. Tipos: `feat`, `fix`, `refactor`, `docs`, `test`, `chore`.
- La PR va a `developer`, con la plantilla rellena y `Closes #<n>`.
- El título de la PR es el commit final y sale en las notas de la versión: que lo entienda quien usa la app.
- Se mergea con **squash** y con el CI en verde.
- Un test para el caso que podría romperse. Lo que solo se ve en un móvil (gestos, giros, permisos), explícalo en la PR y di en qué móvil lo has probado, o que no lo has probado.
- Una dependencia nueva o un permiso de Android nuevo, mejor hablarlo antes en la issue.

Cuando la PR la abre un agente por encargo del dueño del proyecto, la mergea un agente después de leer el diff y con el CI en verde. Si se habla directamente con el `programador`, este pregunta antes de mergear.

## Código

- La estructura y sus reglas están en [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md), y el diseño, en [`docs/DESIGN.md`](docs/DESIGN.md).
- Textos y comentarios en español; nombres del código en inglés.
- ESLint da avisos antiguos, no errores: no añadas nuevos. No pases Prettier a ficheros enteros; mezcla formato con cambios.
- Cuidado con lo que la gente ya tiene guardado en el móvil: una actualización no puede perderlo.

## Probar y publicar

- **APK de prueba**: en Actions, «Build & release APK» → «Run workflow» con tu rama. Queda como artefacto, sin publicarse. Hacen falta permisos de escritura en el repositorio.
- **Versiones**: `vMAYOR.MENOR.PARCHE`. Una función nueva sube el segundo número; solo arreglos, el tercero. Se sube el número en `developer`, se abre la PR `developer → main` con **merge commit** y se etiqueta `main`; la etiqueta compila el APK y crea la Release. Lo hace el mantenedor, o un agente cuando él lo pide.

## Trabajar con agentes

El proyecto está preparado para T3 Code, Claude Code y OpenCode. Las instrucciones están en [`AGENTS.md`](AGENTS.md) y las skills, en `.claude/skills/`. Órdenes útiles: `/tarea <issue>`, `/paquete`, `/fallo <qué pasa>`, `/idea <frase>`, `/probar`, `/apk` y `/release`.
