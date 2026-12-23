---
name: fallo
description: Investiga un fallo de la app Bunker616 (cierres, pantallas en blanco, progreso o descargas que no van), explica la causa y prepara el arreglo. Solo para Claude. Cárgala cuando el usuario escriba /fallo o cuente que algo de la app no funciona, va lento o hace algo raro. No la cargues para fallos del CI ni para ideas nuevas (idea).
argument-hint: '<qué falla y, si se sabe, en qué pantalla>'
---

Investigar es solo lectura: no cambies código ni toques el servidor Komga.

1. **Datos**: qué se hizo, qué pasó, qué se esperaba, versión (Ajustes → Acerca de), móvil y versión de Android, y si había conexión. Pregunta solo lo que falte y cambie la búsqueda. Mira si ya hay una issue y si el arreglo ya está en `developer` sin publicar: `git log origin/main..origin/developer --oneline`.
2. **Registros**: la app no los envía a ningún sitio. Si se cierra sola, lo que más ayuda es `adb logcat -b crash` desde un ordenador. Si parece del servidor y Komga corre aquí: `docker logs --since 1h komga 2>&1 | grep -iE 'error|warn' | tail -30`. No copies correos, direcciones ni tokens.
3. **Causa**: 2 o 3 ficheros; si hace falta más, encarga la búsqueda al `programador` en solo lectura. Separa lo comprobado (`fichero:línea`) de lo probable. Si no la encuentras, dilo.
4. **Responde**, breve: qué pasa, por qué, a quién afecta y cómo se arregla. Pregunta si lo arreglas. Con el sí, crea la issue (etiqueta `bug`, esfuerzo y prioridad; sin datos personales) con un test que falle antes del arreglo entre los criterios, y sigue con la skill `tarea`.
