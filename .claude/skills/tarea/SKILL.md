---
name: tarea
description: Lleva una tarea de Bunker616 de principio a fin como orquestador (encargo al programador, revisión, merge y resumen). Solo para Claude. Cárgala cuando el usuario escriba /tarea, dé un número de issue para hacer, pida un cambio, pida revisar una PR o pregunte qué toca ahora. No la cargues si eres el programador, para varias issues seguidas (paquete) ni para preguntas que no cambian nada.
argument-hint: '[nº de issue o descripción; vacío = qué toca ahora]'
---

Aplica «Si eres Claude» de `AGENTS.md`. Pedir la tarea autoriza la issue, la rama, la PR a `developer` y su merge con el CI en verde. No autoriza publicar una versión ni crear etiquetas.

## 0. Sin número ni descripción

La siguiente es la primera fila que quede en «Orden» de `docs/SIGUIENTES_PASOS.md`. Comprueba con `gh pr list` que no está ya en marcha, di cuál es y qué deja para las siguientes, y espera a que diga que sí. Si ha pedido seguir con el plan («sigue», «la siguiente»), empieza sin preguntar.

## 1. Entender

- Empieza con una línea: «Lo preparo y se lo encargo al `programador`». Tú no editas ficheros del proyecto, ni aunque el cambio sea pequeño.
- Con número: `gh issue view <n> --comments`. Si está cerrada o ya tiene PR, dilo y para. Sin número: crea la issue con la skill `idea`.
- Si está en el plan, lee su fila de `docs/SIGUIENTES_PASOS.md` y «Lo que ya está hecho». Si le falta algo que va antes, dilo y propone esa primero.
- Pregunta, en un solo mensaje, solo lo que cambie el resultado: lo que la fila marque con «Preguntar». En lo demás vale la «Propuesta» de la issue. Si no cabe en una PR, para y usa la skill `planear`.

## 2. Encargar

Plantilla (quita lo que no aplique):

```
Objetivo: <qué debe pasar, visto por quien usa la app>. Issue #<n>.
Contexto: <decisiones tomadas, dónde empezar y piezas que ya existen, con su fichero>
Después viene: #<siguiente>, que usará <qué>. Déjalo preparado, sin hacerlo
Skills: <pantallas, lector, datos-offline, android-nativo>, git-pr
Hecho cuando:
- <criterio comprobable>
- Casos, los que toquen: primera carga lenta y fallo al refrescar · sin conexión · nombre muy largo, móvil en horizontal y tableta · uno o ningún elemento · cancelar, o salir a otra pantalla y volver
- Hay un test del caso que podría romperlo y `npm run check` pasa
No toques: <límites>
Plan: en esta misma PR, borra la fila de #<n> en docs/SIGUIENTES_PASOS.md y apunta en «Lo que ya está hecho» qué dejas, en qué fichero y cómo se usa
Entrega: rama desde origin/developer y PR a developer con «Closes #<n>» y qué probar en el móvil. Espera al CI. No mergees.
```

## 3. Revisar

Compara el diff con «Hecho cuando» y mira:

- Claves `bunker616.*`: las publicadas siguen leyéndose; las nuevas que sean ajustes o datos de la persona están en `BACKUP_KEYS`.
- Credenciales fuera de registros, errores y copias. Nada personal en tests ni textos.
- Error, vacío y sin conexión tratados en cada carga nueva.
- Sin dependencias ni permisos de Android que no se hayan pedido.
- `package-lock.json` y ficheros nativos cambian solo si hacía falta.
- El plan está al día: sin la fila de la tarea y con lo que deja para la siguiente.

Una ronda de correcciones, al mismo hilo. **Pregunta antes de mergear** si puede perder datos de quien ya usa la app, pide un permiso nuevo o se sale de lo pedido.

## 4. Mergear

Con el check `checks` en verde: squash, cierra la issue (GitHub no lo hace al mergear en `developer`), borra la rama remota y deja la carpeta en `developer` al día. Si la tarea sale en #125, marca su casilla.

**Limpia lo tuyo**: con la PR en `MERGED`, `git worktree remove <ruta>` si el encargo usó copia de trabajo y `git branch -D` de sus dos ramas locales, la de la PR y la `t3/…` que crea T3. Si la copia tiene cambios sin guardar, no la fuerces: dilo. No toques ramas ni copias de otras tareas.

## 5. Resumen al usuario

Breve: qué cambia, PR, qué probar en el móvil, qué queda sin comprobar y la siguiente del plan (`/tarea <n>`), en un hilo nuevo. Si con esta termina una fase, haz antes lo que dice el plan al final de esa fase. Si hay cosas que solo se ven en el móvil, ofrece un APK de prueba (skill `apk`).
