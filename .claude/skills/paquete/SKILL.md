---
name: paquete
description: Agrupa issues relacionadas de Bunker616 y las lleva de una en una hasta `developer`, sin sacar versión, con un resumen y las pruebas al final. Solo para Claude. Cárgala cuando el usuario escriba /paquete, pida hacer varias issues seguidas o pregunte qué paquete toca. No la cargues para una sola issue (tarea) ni para publicar (release).
argument-hint: '[issues o tema; vacío = propón paquetes]'
---

Elegir un paquete autoriza cada una de sus issues como en la skill `tarea`, sin volver a preguntar entre una y otra. No autoriza sacar versión ni desplegar.

## 1. Elegir

- El orden lo marca «Orden» en `docs/SIGUIENTES_PASOS.md`: sin números, el paquete son las siguientes filas, de dos a cuatro y de la misma fase. Enséñalas y espera a que diga que sí.
- Con números: ese es el paquete. Si a alguna le falta algo que va antes, dilo.
- Una fila con «Preguntar» entra solo si ya ha contestado en el paso 2.

## 2. Antes de empezar

- Lee todas las issues (`gh issue view <n> --comments`). Quita las cerradas o con PR y dilo.
- Pregunta en **un solo mensaje** lo que cambie el resultado de cualquiera de ellas. En lo demás, elige y dilo en el encargo.
- Di el orden: primero la que deja piezas para las otras. Si dos son el mismo cambio, van en una PR.

## 3. Hacer

- De una en una, con la skill `tarea` desde «Encargar» hasta «Mergear». La siguiente sale de `developer` con la anterior ya dentro.
- En cada encargo, di qué viene después y qué ha dejado la anterior.
- Tras cada merge, una línea al usuario. El resumen, al final.
- Si una se atasca (sigue mal tras la ronda de correcciones, o la skill `tarea` manda preguntar antes de mergear), deja su PR abierta, dilo y sigue con las que no dependan de ella.

## 4. Cerrar

Un solo resumen: qué cambia, las PR, lo que se ha quedado a medias y una sola lista de qué probar (`/probar`). Di cuánto hay sin publicar (`git log origin/main..origin/developer --oneline`) y si ya hay bastante para una versión; proponla, no la saques.

Termina con el mensaje para el hilo siguiente, listo para copiar y con las decisiones ya tomadas:

```
/paquete #<a>, #<b> y #<c>. <decisiones>
```

Si con el paquete termina una fase, haz antes lo que dice el plan al final de esa fase. Ofrece el APK de prueba (skill `apk`).
