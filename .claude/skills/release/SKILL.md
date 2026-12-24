---
name: release
description: Genera un APK de prueba de Bunker616 o publica una versión (número, PR developer → main, etiqueta, APK y GitHub Release). Solo para Claude. Cárgala cuando el usuario pida un APK, probar algo en el móvil, sacar una versión, subir a main o una etiqueta. No la cargues para mergear PR normales a developer (git-pr).
argument-hint: '[prueba | X.Y.Z]'
---

## APK de prueba (no publica nada)

1. Lo que hay en `developer` ya se compila solo al mezclarlo: usa esa ejecución. Para otra rama, o si no hay ninguna, `gh workflow run release.yml --ref <rama>`.
2. Busca el número con `gh run list --workflow release.yml --limit 1` y espera con `gh run watch <id> --exit-status`.
3. Da el enlace de la ejecución: el APK está abajo, en «Artifacts», como `bunker616-X.Y.Z-prueba.N.apk`, sin zip (hay que tener sesión en GitHub). Ajustes enseña ese mismo número. Se instala encima de la versión que haya, sin perder datos.
4. Di qué probar, en una lista corta: lo que cambia desde la última versión y lo que se podría haber roto.

## Publicar una versión

Solo si se pide. La etiqueta publica el APK para todo el mundo. **PARA y pregunta** si el CI de `developer` no está en verde, si quedan PR abiertas hacia `developer` o si nadie ha probado en el móvil lo que cambia.

1. **Número**: `git fetch origin --tags`; con `git log origin/main..origin/developer --oneline`: algo nuevo (`feat`) sube el segundo número; solo arreglos, el tercero. Propónlo antes de seguir.
2. **Subirlo**, en `chore/release-vX.Y.Z` desde `origin/developer`. Son cinco ficheros:
   - `package.json` y `package-lock.json`: `npm version X.Y.Z --no-git-tag-version`.
   - `android/app/build.gradle`: `versionName` y `versionCode` **+1** (Android no instala uno menor).
   - `ios/ComicReader.xcodeproj/project.pbxproj`: `MARKETING_VERSION` y `CURRENT_PROJECT_VERSION`, dos veces cada uno.
   - `README.md`: el ejemplo de `git tag`.

   Commit `chore(release): vX.Y.Z`, PR a `developer`, CI en verde y squash.
3. **A `main`**: PR `developer → main` titulada `release: vX.Y.Z — <resumen>`, con lo que cambia para la gente y lo probado. CI en verde y **merge commit**, nunca squash.
4. **Etiqueta**, sobre el `main` ya actualizado: `git fetch origin && git tag vX.Y.Z origin/main && git push origin vX.Y.Z`.
5. **Comprobar**: `gh run watch` de `release.yml` y `gh release view vX.Y.Z`, con el APK adjunto. No la des por buena antes.
6. **Contarlo**: enlace a la Release, qué cambia y qué no se ha probado.

Si falla la compilación, enseña el error y para. No muevas ni borres una etiqueta publicada: se arregla y sale la siguiente versión.
