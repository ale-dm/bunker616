# Changelog — Bunker616

Cambios por fecha, lo más nuevo arriba. Lo publicado en cada versión está en las [Releases](https://github.com/ale-dm/bunker616/releases).

## 2026-12-23 (descargas automáticas por serie)

- Nueva opción por serie «Descargar solos los siguientes números», apagada por defecto: mantiene descargados los próximos números sin leer (Komga y progreso local pendiente), respeta especiales y números en curso, y borra solo los leídos que descargó ella, conservando el último leído y sin tocar descargas manuales ni las antiguas.
- Ajustes de descarga automática en Sin conexión y descargas: cuántos números mantener (3 por defecto, de 1 a 10) y descargar solo por wifi (red no medida) por defecto, con opción de cualquier red. Las descargas manuales no se ven afectadas.
- Tipo de red comprobado en Kotlin (`AppNative`) con el permiso `ACCESS_NETWORK_STATE`; si no se puede saber (iOS o módulo ausente) con «solo wifi» no se descarga. En este entorno no se ha compilado Android.
- Se ejecuta con la app en uso (al abrir o volver, al recuperar el servidor, al abrir o activar la serie y al terminar un número); sin servicio en segundo plano.
- Ajustes nuevos incluidos en la copia de seguridad; las descargas no se exportan y los registros existentes sin marca siguen siendo manuales.
- Tests nuevos en `__tests__/autoDownload.test.ts`; `nice -n 19 npm run check -- --maxWorkers=2` en verde.

## 2026-12-23 («A continuación» en Inicio)

- Nuevo raíl «A continuación» en Inicio con el On Deck de Komga: tras terminar un número propone el siguiente de la serie. Si la petición falla o viene vacía, no se muestra y el resto de Inicio sigue igual.
- Al volver a Inicio se envía antes el progreso pendiente y se refrescan «Sigue leyendo», «A continuación» y «Siguiendo».
- Tests nuevos en `__tests__/homeOnDeck.test.ts`; `npm run check` en verde.

## 2026-12-23 (siguientes pasos, planificación y skills)

- `docs/SIGUIENTES_PASOS.md` y `docs/planificacion/` (errores, deuda y tareas a mano), con el mismo formato que el resto de proyectos.
- Skills `docs-proyecto` (qué documento toca) y `probar` (pruebas a mano).
