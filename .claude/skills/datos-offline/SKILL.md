---
name: datos-offline
description: Datos de Bunker616 — API de Komga (src/shared/api/), sesión y servidores (features/auth), lo que se guarda en el móvil (AsyncStorage, Keychain), descargas, modo sin conexión, cola de progreso, estadísticas, favoritos, listas y copia de seguridad. Cárgala siempre que la tarea llame a Komga, guarde o lea algo en el móvil, toque credenciales, descargas o progreso, o revise un cambio ahí.
---

## API de Komga

- Todas las llamadas, en `src/shared/api/komga.ts`, con tipos en `shared/types/komga.ts`. Las pantallas no usan axios directamente.
- El cliente sale de `useAuth()` (`api`); es `null` sin servidor activo. Un 401 ya abre el aviso de sesión caducada: no lo trates aparte.
- Antes de usar un endpoint nuevo, compruébalo en la documentación de Komga; no lo supongas.
- Un error **sin** `response` es de red; con `response`, del servidor (`features/network/serverStatus.ts`).
- Imágenes y páginas también necesitan la cabecera `Authorization`.

## Guardar en el móvil

- AsyncStorage, clave `bunker616.<nombre>`, en un fichero pequeño del feature con sus funciones de leer y guardar. En lo nuevo, las pantallas no llaman a AsyncStorage directamente.
- Puede no haber nada guardado o ser de una versión anterior: lee siempre con un valor por defecto.
- No cambies el nombre ni la forma de una clave publicada. Si hace falta, lee también la antigua y conviértela, con un test que parta del dato antiguo.
- **Clave nueva con ajustes o datos de la persona → añádela a `BACKUP_KEYS`** (`settings/backup.ts`). Las cachés, la cola de progreso y las descargas no van.
- La copia es `version: 1`: las que la gente ya tiene exportadas deben poder importarse siempre.

## Credenciales

Solo en el Keychain (`bunker616.servers`, desde `AuthContext`). Un servidor se valida contra Komga **antes** de guardarlo. Nunca en AsyncStorage, copias, `console.log` ni mensajes de error.

## Descargas y progreso

- `offlineStore.ts` descarga de una en una, reintenta cada página y, si falla, borra la carpeta: no debe quedar un número a medias dado por bueno.
- Una cola tarda minutos: antes de cada descarga vuelve a mirar los registros y si sigue habiendo wifi (#89).
- Leer, cambiar y guardar los registros va dentro de `withRecordsLock`: sin él, dos a la vez se pisan (#89).
- Lo que una pantalla enseña sin conexión tiene que estar en `OfflineBookRecord`; un campo nuevo es opcional, porque las descargas antiguas no lo tienen (#113).
- Quien enseña descargas se suscribe con `useOfflineBook` o `useOfflineRecords`.
- El progreso se envía al momento; si falla, va a `sync/progressQueue.ts`, que guarda solo el último de cada número. Al abrir uno, el pendiente manda sobre el de Komga (#64).
- Enviar uno bueno descarta el pendiente: si no, un progreso viejo pisaría al nuevo.

## Tests

En `__tests__/`, con AsyncStorage simulado en memoria como en `localStores.test.ts`. Casos: nada guardado, dato antiguo, sin conexión y repetir la operación. Datos inventados.
