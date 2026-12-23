---
name: git-pr
description: Ramas, commits y pull requests de Bunker616. Cárgala solo cuando la tarea sea crear una rama, hacer commit, push o abrir, actualizar o mergear una PR. No hagas commit ni push si no te lo han pedido. Para publicar una versión, release.
---

Resumen operativo de `CONTRIBUTING.md`; si hay duda, manda ese fichero.

## Rama

`git status` limpio y `git fetch origin && git switch -c feature/<issue>-<tema> origin/developer` (o `fix/`, `refactor/`, `docs/`). Siempre desde `origin/developer`: la local puede ir por detrás. Si hay cambios que no son tuyos, para y avisa.

## Commit y PR

- Conventional Commits en español: `feat(lector): recordar el zoom (#82)`. Tipo en minúscula, sin punto final. El título de la PR es el commit final y sale en las notas de la versión: escríbelo para quien usa la app.
- Antes: `npm run check` en verde y `git diff origin/developer --stat` solo con lo tuyo.
- PR a `developer` con la plantilla rellena, `Closes #<n>` y **qué probar en el móvil**.
- Espera al CI una vez: `gh pr checks <n> --watch`.

## Merge

`feature → developer`: squash, con el check `checks` en verde. Si encargó el trabajo Claude, mergea él. Después, cierra la issue con el enlace a la PR (GitHub no lo hace al mergear en `developer`) y borra la rama remota con `git push origin --delete <rama>`.

`developer → main` es una versión: solo si se pide, con la skill `release`.
