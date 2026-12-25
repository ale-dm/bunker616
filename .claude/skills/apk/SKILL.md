---
name: apk
description: Consigue el APK de prueba de Bunker616 y dice qué mirar en el móvil; no publica nada. Solo para Claude. Cárgala cuando el usuario escriba /apk, pida un APK («dame el apk», «cuando termine, pásame el APK») o quiera probar algo en el móvil. No la cargues para sacar una versión (release) ni para repasar las pruebas pendientes (probar).
argument-hint: '[rama; vacío = developer]'
---

1. **Encontrar la compilación.** Lo que entra en `developer` se compila solo: `gh run list --workflow release.yml --branch developer --limit 3`. Usa la más nueva; una cancelada significa que hay otra después. Un cambio solo de documentación no compila: vale la última que haya.
   - Para otra rama, o si no hay ninguna: `gh workflow run release.yml --ref <rama>`.
   - Si lo pide «cuando termine» una tarea, espera a su merge y usa la compilación de ese commit.
2. **Esperar** en segundo plano: `gh run watch <id> --exit-status`. Si falla, enseña el error y para.
3. **Darlo**: enlace de la ejecución y nombre del fichero, `bunker616-X.Y.Z-prueba.N.apk`. Está abajo, en «Artifacts», sin zip, y pide tener la sesión de GitHub iniciada. Ajustes enseña ese mismo número. Se instala encima de la versión que haya, sin perder datos.
4. **Qué probar**: lista corta de lo que cambia desde el último APK que se le dio (o desde la última versión) y lo que se podría haber roto, con el camino exacto en la app. Para apuntar resultados, `/probar`.
