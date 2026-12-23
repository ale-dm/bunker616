---
name: tarea
description: Lleva una tarea de Bunker616 de principio a fin como orquestador (encargo al programador, revisión, merge y resumen). Solo para Claude. Cárgala cuando el usuario escriba /tarea, dé un número de issue para hacer, pida un cambio, pida revisar una PR o pregunte qué toca ahora. No la cargues si eres el programador ni para preguntas que no cambian nada.
argument-hint: '[nº de issue o descripción; vacío = qué toca ahora]'
---

Aplica «Si eres Claude» de `AGENTS.md`. Pedir la tarea autoriza la issue, la rama, la PR a `developer` y su merge con el CI en verde. No autoriza publicar una versión ni crear etiquetas.

## 0. Sin número ni descripción

Mira `docs/SIGUIENTES_PASOS.md` y las issues y PR abiertas (`gh issue list`, `gh pr list`). Propón hasta tres tareas con tu recomendación y espera a que elija.

## 1. Entender

- Con número: `gh issue view <n> --comments`. Si está cerrada o ya tiene PR, dilo y para. Sin número: crea la issue con la skill `idea`.
- Pregunta, en un solo mensaje, solo lo que cambie el resultado. Si no cabe en una PR, propón las partes.

## 2. Encargar

Plantilla (quita lo que no aplique):

```
Objetivo: <qué debe pasar, visto por quien usa la app>. Issue #<n>.
Contexto: <decisiones tomadas y dónde empezar>
Skills: <pantallas, lector, datos-offline, android-nativo>, git-pr
Hecho cuando:
- <criterio comprobable>
- Hay un test del caso que podría romperlo y `npm run check` pasa
No toques: <límites>
Entrega: rama desde origin/developer y PR a developer con «Closes #<n>» y qué probar en el móvil. Espera al CI. No mergees.
```

## 3. Revisar

Compara el diff con «Hecho cuando» y mira:

- Claves `bunker616.*`: las publicadas siguen leyéndose; las nuevas que sean ajustes o datos de la persona están en `BACKUP_KEYS`.
- Credenciales fuera de registros, errores y copias. Nada personal en tests ni textos.
- Error, vacío y sin conexión tratados en cada carga nueva.
- Sin dependencias ni permisos de Android que no se hayan pedido.
- `package-lock.json` y ficheros nativos cambian solo si hacía falta.

Una ronda de correcciones, al mismo hilo. **Pregunta antes de mergear** si puede perder datos de quien ya usa la app, pide un permiso nuevo o se sale de lo pedido.

## 4. Mergear

Con el check `checks` en verde: squash, cierra la issue (GitHub no lo hace al mergear en `developer`), borra la rama y deja la carpeta en `developer` al día.

## 5. Resumen al usuario

Breve: qué cambia, PR, qué probar en el móvil, qué queda sin comprobar y la siguiente tarea recomendada, en un hilo nuevo. Si hay cosas que solo se ven en el móvil, ofrece un APK de prueba (skill `release`).
