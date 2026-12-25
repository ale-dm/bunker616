---
name: lector
description: El lector de Bunker616 (src/features/reader/) — modo paginado y webtoon, manga de derecha a izquierda, doble página, división de páginas apaisadas, zoom y gestos, ajustes de lectura y presets, marcadores, precarga y paso al siguiente número. Cárgala siempre que la tarea toque src/features/reader/ o revise un cambio ahí. Si cambia el progreso guardado o las descargas, carga también datos-offline; si toca Kotlin, android-nativo.
---

## Piezas

- `ReaderScreen.tsx` (más de 1.000 líneas): estado, controles y ajustes. Lo nuevo que se pueda separar va a un hook o a `components/`, no aquí.
- `components/PagedReader.tsx` (PagerView) y `WebtoonReader.tsx` (scroll). Se manejan por `ref`.
- `components/ZoomablePage.tsx`: gestos y zoom.
- `pageGroups.ts`: qué páginas van juntas. Funciones puras y con tests: la lógica nueva de agrupación va aquí.
- `readerPrefs.ts` y `readerPresets.ts`: ajustes. Prioridad: serie > biblioteca > globales (`resolvePrefs`).

## Lo que se rompe con facilidad

- **Tres índices distintos**: `pageIndex` (página desde 0), índice de grupo y posición del PagerView. En manga la posición va al revés: `groups.length - 1 - grupo`. Komga cuenta las páginas desde 1.
- **En manga se invierten** la barra de progreso y lo que hacen las flechas; el resto de los controles no cambia de lado (#119).
- **Cambiar de modo a mitad de lectura** (dirección, doble página, división) tiene que dejarte en la misma página.
- **Primera pintura**: no se monta el lector hasta tener los ajustes y el progreso pendiente (`prefsLoaded`); si no, empieza en la página 1.
- **Zoom**: con la imagen ampliada, arrastrar mueve la imagen y no pasa página. Lo que se ejecuta en un gesto necesita `'worklet'`, y para llamar a JavaScript, `runOnJS`.
- **Al salir** hay que deshacer lo que se pidió al sistema: teclas de volumen, pantalla encendida, modo inmersivo y giro (`shared/native/appNative.ts`).
- **Incógnito** no guarda progreso, estadísticas ni sesiones.
- **Fondo del lector**: usa sus colores propios (`READER_ACCENT`…), no los del tema.

## Comprobar

Prueba con 1 página, número impar, portada sola, páginas apaisadas, manga y sin conexión. En la PR, apunta los gestos que hay que probar en el móvil: ningún test los cubre.
