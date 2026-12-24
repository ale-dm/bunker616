# Siguientes pasos

El plan: qué toca, en qué orden y qué necesita saber quien lo encarga. Actualizado el 2026-12-24. Lo hecho se borra de aquí y se apunta en el [CHANGELOG](CHANGELOG.md).

## 1. Dónde estamos

- Última versión publicada: v0.5.0 (2026-12-24). `developer` lleva sin publicar la fase 1 entera: #113, #114, #115, #103, #117, #116 y #118.
- El rediseño (#125) está en marcha. La referencia es [diseno/REDISENO.md](diseno/REDISENO.md): colores, medidas, textos y pantallas.
- Quedan casos sueltos de T-05 y T-06 en [TAREAS.md](planificacion/TAREAS.md). No frenan nada.

## 2. Cómo se sigue este plan

- **La siguiente tarea es siempre la primera fila que quede en «Orden».** Una por hilo y sin saltar: casi todas usan piezas de la anterior.
- **Al encargarla**, pasa al programador lo que dice su fila, lo que haya en «Lo que ya está hecho» y qué tarea viene después, para que no le cierre la puerta.
- **En la misma PR** se borra la fila y se apunta en «Lo que ya está hecho» lo que la siguiente necesita: nombre de la pieza, fichero y cómo se usa, en una o dos líneas.
- **Decisiones**: vale la «Propuesta» de cada issue, salvo donde la fila dice «Preguntar».
- Si cambia el orden, se cambia aquí y en #125.

## 3. Orden

### Fase 1 · Lo que más se ve

Las pantallas están hechas y no quedan tareas.

**Al terminar la fase 1:** APK de prueba, pruebas T-07 a T-11 de [TAREAS.md](planificacion/TAREAS.md) y proponer al usuario publicar versión. Lo que falle en esas pruebas se arregla antes de publicar.

### Fase 2 · Pruebas solas y sin conexión

Se empieza al publicar la fase 1. Primero las pruebas, para que todo lo que venga después salga ya comprobado.

| Issue | Qué deja para las siguientes | Dónde empieza | A tener en cuenta |
|---|---|---|---|
| #148 Probar la app sola en GitHub | La parte 1 y el primer trozo de la 2 ya están: Entrar e Inicio troceado en recorridos cortos repartidos en dos matrix, con APK y AVD en caché y un resumen único. Falta el resto de recorridos (Ficha, Serie, Guía, Lector, Sin conexión, Aspecto), las skills `probar` y `release`, separar en TAREAS.md lo del simulador y la estabilidad en varias ejecuciones seguidas | `.github/workflows/pruebas-app.yml`, `pruebas/flujos/`, `pruebas/ejecutar.sh` y `pruebas/resumen.js` | Un recorrido nuevo es un YAML de primer nivel en `pruebas/flujos/` (con su captura); los subflujos como `comun/entrar.yaml` van aparte y se llaman con `runFlow`. El reparto por partes es automático (módulo). Los datos son inventados y los recorridos no deben dejar el progreso cambiado: `pruebas/datos/restablecer.js` lo restaura antes de cada uno. Todo inventado: el repositorio es público. Nada en el NAS |
| #91 Modo sin conexión automático | Un solo sitio que dice si hay servidor | `src/features/network/serverStatus.ts` y `src/features/offline/offlineMode.ts` | Ya se detecta el servidor caído: se puede hacer sin dependencia nueva. No pelear con el modo activado a mano |

### Fase 3 · Lector

| Issue | Qué deja para las siguientes | Dónde empieza | A tener en cuenta |
|---|---|---|---|
| #119 Barras y controles | Los controles del lector en piezas aparte | `src/features/reader/ReaderScreen.tsx` (1.142 líneas: sacar los controles antes de cambiarlos) | Es lo más delicado: se conservan ajustes, marcadores, presets y zonas de toque |
| #105 Fin del cómic | La página final | La cuenta atrás ya está en `ReaderScreen` | Si se abrió desde una guía, el siguiente es el de la guía (#103) |
| #94 Fondo del color de la página | | `src/features/reader/readerBackground.ts` | **Preguntar** si pide código nativo o una dependencia: valorarlo antes de encargarla |
| #96 Recortar márgenes | | `src/features/reader/components/` | **Preguntar**, igual que #94. Antes, una prueba de rendimiento |

### Fase 4 · Biblioteca y explorar

| Issue | Qué deja para las siguientes | Dónde empieza | A tener en cuenta |
|---|---|---|---|
| #78 Ordenar por última lectura o llegada | Los órdenes que enseña la Biblioteca nueva | `getSeries` en `src/shared/api/komga.ts` | Comprobar en la API qué órdenes admite Komga |
| #120 Biblioteca nueva | Apartados de series, guías y colecciones | `src/features/library/` | Se conserva «Mis listas», que vive solo en el móvil, al lado de las guías |
| #121 Personaje y autor | Las páginas a las que llevan los buscadores y la ficha | `metadata.notableEntities` y autores | Si el servidor no tiene personajes, no aparece nada de personajes |
| #122 Explorar | | `src/features/search/` | Sustituye al buscador que dejó #114 en la pestaña |

### Fase 5 · Ajustes y servidores

Las tres primeras añaden opciones a pantallas que #123 cambia de aspecto: por eso van antes.

| Issue | Qué deja para las siguientes | Dónde empieza | A tener en cuenta |
|---|---|---|---|
| #82 Caché de imágenes | Una opción nueva en Ajustes | `src/features/settings/OfflineSettingsScreen.tsx` | Puede necesitar código nativo para saber cuánto ocupa. **Preguntar** si es así |
| #92 Entrar con clave de API | Dos formas de entrar en un servidor | `src/features/auth/` | Toca contraseñas: revisar el diff entero. Los servidores guardados siguen entrando |
| #93 Segunda dirección | | `src/features/auth/`, `ServersScreen` | Usa la detección de #91. Mismos datos guardados con las dos direcciones |
| #123 Lo que queda, con el aspecto nuevo | La app entera con un solo aspecto | `src/features/settings/` | Borrar las piezas y los colores viejos |
| #124 Seguir a un personaje | | Páginas de #121 e Inicio (#116) | Se guarda en el móvil: tiene que entrar en `BACKUP_KEYS` |

**Al terminar la fase 5:** repasar la app entera en el móvil con los criterios de #125, cerrarla y proponer publicar versión.

### Fase 6 · Remates

| Issue | A tener en cuenta |
|---|---|
| #104 Menú rápido | Primero, porque sus acciones las usa #107 |
| #107 Deslizar un número | Las mismas acciones que el menú |
| #108 Vibración | Sin permisos que la persona tenga que aceptar |
| #111 Ordenar Inicio | Usa las secciones de #116 |
| #109 Transición desde la portada | Empezar con una prueba en Inicio; seguir solo si va fluida |
| #95 Atajo en el icono | Código nativo. Abre la última lectura en su página |
| #110 Widget | Código nativo. **Preguntar** antes de empezar |

### Sin fecha

iOS (#17), EPUB (#19) y más tests (#20). Cada tarea ya añade los suyos.

## 4. Lo que ya está hecho

Lo que las tareas de arriba pueden usar. Cada PR añade aquí lo suyo.

- **Pruebas de la app más rápidas y repartidas** (#148, primer trozo de la parte 2): `.github/workflows/pruebas-app.yml` tiene un job `compilar` que guarda el APK `x86_64` en caché con una clave exacta = hash de `App.tsx`, `index.js`, `app.json`, `package.json`, `package-lock.json`, `babel.config.js`, `metro.config.js`, `src/**`, `types/**`, `android/**` y el propio workflow; sin `restore-keys`, si acierta se salta Node, `npm ci`, JDK, SDK de compilación, Gradle, ccache y la compilación, y `workflow_dispatch` tiene `forzar_compilacion` para saltársela. El emulador, la imagen de sistema y el AVD con snapshot se guardan en la caché `android-emulador-35-google_apis-x86_64-pixel_6-v1`. Los filtros `paths` de push y PR excluyen `**/*.md`, `**/*.test.*`, `**/*.spec.*` y `__tests__`, y no incluyen `docs/`, `.claude/` ni `.opencode/`. En `release.yml` Gradle y ccache usan claves estables (sin `run_id`) y se guardan solo si cambian sus ficheros, para no llenar el límite de 10 GB del repositorio.
- **Recorridos cortos y matrix de pruebas** (#148): `pruebas/flujos/` tiene un YAML por recorrido (`entrar.yaml`, `inicio-tarjeta.yaml`, `inicio-seguir-leyendo.yaml`, `inicio-guias.yaml`, `inicio-sigue-con.yaml`, `inicio-leer.yaml`); el inicio de sesión compartido vive en `pruebas/flujos/comun/entrar.yaml` y se llama con `runFlow`, fuera de la lista que se ejecuta. `pruebas/ejecutar.sh <parte> <total>` lista solo los YAML de primer nivel, los reparte por módulo (añadir un recorrido no obliga a tocar el workflow), restablece el progreso de Komga antes de cada uno con `pruebas/datos/restablecer.js` (lee los `bookId` de `pruebas/salida/komga/data/resumen.json`) y sigue con los demás si uno falla. El workflow tiene una matrix de 2 jobs (`fail-fast: false`), cada uno con su Komga y su simulador, y un job `resumen` que descarga las partes, junta las capturas en `capturas/`, los registros en `pruebas/salida/`, deja un solo resumen y el artefacto `pruebas-app`, y sale en rojo si falla un recorrido o falta una parte (`pruebas/resumen.js` lee los JUnit por partes y apunta recorrido y paso fallido).
- **Pruebas de la app en GitHub, parte 1** (#148): `.github/workflows/pruebas-app.yml` levanta `gotson/komga:1.30.3`, compila el APK `x86_64` solo en ese flujo y ejecuta con Maestro los YAML de `pruebas/flujos/` en `ReactiveCircus/android-emulator-runner`; un recorrido nuevo es añadir un fichero ahí. `pruebas/datos/generar.js` (sin dependencias; `node pruebas/datos/generar.js <dir_datos> [url]` con Komga en marcha) crea los 110 CBZ inventados, biblioteca, guías, progreso y `notableEntities` de todo el punto 2 de #148; `pruebas/resumen.js` copia las capturas a `capturas/` y escribe el resumen, y `pruebas/ejecutar.sh` instala el APK, guarda logcat y devuelve el estado de Maestro.
- **Ficha sin repetir la serie** (#143, #150): `getFichaHeaderText` (`src/shared/utils/comicDetail.ts`) compara el título con la serie sin mayúsculas, tildes, signos, años ni número final (`TRAILING_VOLUME`) y, si coinciden y hay «Tomo N» o «Nº N», deja solo «Tomo N» en un tomo u oculta el título en un número. También quita un número suelto al final (sin «nº», «Tomo», «Vol.» ni «#») solo si coincide con el número del cómic que da `getComicText` en `volumeLabel`: así «Punisher 2099 1» no repite en «Punisher 2099», mientras «Punisher 2099» en «Punisher» o «Punisher 2099 2» en «Punisher 2099» se conservan y las series que acaban en número siguen bien. `ComicScreen` usa esa misma cabecera al compartir para no repetir la serie.
- **Inicio sin pedir todas las guías** (#142): `useHomeGuides` (`src/features/home/useHomeGuides.ts`) cruza `getAllReadLists` (`bookIds`) con lo último leído (`getBooksInProgress` y `getBooksRead` con hasta 50 leídos recientes, en `useHomeReading`) usando `buildHomeGuideEntries`, `sortGuidesRecentFirst` y `getContinueGuideCandidates` (`src/features/home/homeData.ts`) para ordenar las guías y elegir la candidata sin pedir sus cómics; espera a que la lista y lo último leído hayan terminado (bien o mal) antes de pedir los cómics solo de la guía elegida (hasta `MAX_CONTINUE_GUIDE_ATTEMPTS` si resulta terminada) y `GuidesSection` enseña como mucho `HOME_GUIDES_LIMIT` (10) tarjetas. `homeRefresh` invalida también `['home', 'read']`.
- **Serie nueva** (#118): `SeriesScreen` (`src/features/series/SeriesScreen.tsx`) se divide en `SeriesHeader` (portada centrada con bandas, título, años/cuántos/leídos, «Seguir leyendo» y «Siguiendo», sinopsis), `SeriesDetails` (ficha, géneros, autores, edición y notas), `SeriesComicCard`/`BookListItem` (cuadrícula y lista con visto, progreso y «Vas por aquí») y `seriesData.ts` (cómic actual, filtro y orden, guías de la serie por `bookIds` sin peticiones por cómic y fila actual para el salto). La pestaña de cómics se llama «Tomos», «Números» o «Cómics» con `getSeriesTabLabel` (`src/shared/utils/comicNaming.ts`). Las pestañas usan `FichaTabs` (`src/shared/components/FichaTabs.tsx`), ahora con `trailing` opcional para el cambio cuadrícula/lista: #121 solo tiene que añadir su `FichaTabOption` al array `tabs` de `SeriesScreen` y su contenido para «Personajes» (y autores); las pestañas sin datos no se pasan. `comicDetail.ts` pasa a `src/shared/utils/comicDetail.ts` para que ficha, Inicio y serie lo compartan (`offlineRecordToBook` queda en `src/features/comic/offlineRecord.ts`); la API añade `getAllSeriesBooks` (`src/shared/api/komga.ts`, pagina la serie entera). La lista es un `FlatList` virtualizado con `key` por columnas/vista (se remonta al girar), usa `bunker616.seriesViewMode` (en `BACKUP_KEYS`, separada de la de Biblioteca) y en caché `['series', id, 'books', 'all']`; salta al cómic actual en cuadrícula y lista salvo al principio, sin progreso o al tocar orden/filtro; «Siguiendo» guarda en `bunker616.favoriteSeriesIds`; sin conexión enseña los cómics descargados de la serie. «Guías» solo aparece si Komga tiene guías que contengan algún cómic de la serie y abre la ruta `Guide`.
- **Inicio nuevo** (#116): `HomeScreen` (`src/features/home/HomeScreen.tsx`) pinta la cabecera `HomeHeader` (logotipo BUNKER616 en Anton, sin «Buscar») y recorre `HOME_SECTIONS` (`src/features/home/homeSections.ts`, ids `hero`, `continue-reading`, `following-updates`, `guides`, `continue-guide`, `author` y `recent`) para que #111 solo tenga que reordenar esa lista. Cada sección está en `src/features/home/components/`; la tarjeta usa `LargeCard` y abre lector o ruta `Comic`, «Seguir leyendo» junta En curso y A continuación con la etiqueta «Siguiente» sin repetir la tarjeta, «Recién llegadas a tu Komga» es una `CoverRow` y «Terminadas recientemente» ya no está en Inicio. Los datos puros y la regla de 60 días están en `src/features/home/homeData.ts` (`selectHeroBook`, `getContinueReadingBooks`, `sortGuidesRecentFirst`, `getContinueGuideCandidates`, `getContinueGuideItems`); `useHomeReading` y `useHomeGuides` (`src/features/home/`) comparten las consultas para no repetir peticiones; `useHomeReading.ready` espera a que terminen En curso y On Deck antes de elegir tarjeta/autor, y lo de más de 60 días queda al final de «Seguir leyendo». «Guías de lectura» y «Sigue con» leen de `useHomeGuides` (lista y candidatas por `bookIds`; los cómics solo de la guía elegida, ver #142), `GuideCardItem` acepta `details` para no volver a pedir lo cargado y «Más de» usa `getPrimaryAuthor` de `src/shared/utils/comicDetail.ts`. Una sección vacía no aparece; una que falla muestra su error sin tapar las demás y las secciones con datos no desaparecen mientras recargan. `CoverRow` mide 112 en móvil y solo crece en tableta (cuando `useGridColumns` da más de 3 columnas).
- **Ficha de un cómic** (#117): `ComicScreen` (`src/features/comic/ComicScreen.tsx`) se abre con la ruta `Comic` (`{ bookId, title?, guide? }` en `src/navigation/types.ts`, en el Stack raíz) desde cualquier portada o fila de cómic; «Seguir leyendo» y los botones explícitos de leer/«Seguir por el N» siguen abriendo `Reader` directamente y la ficha le pasa su `guide` al lector. Usa `FichaTabs` (`src/shared/components/FichaTabs.tsx`, pestañas con subrayado y desplazamiento) y `comicDetail.ts` (`src/shared/utils/comicDetail.ts`: cabecera, fecha/páginas con años o números dentro, separación de la historia y la edición, `notableEntities`, autores y posición en la guía; `offlineRecordToBook` sigue en `src/features/comic/offlineRecord.ts`). La API añade `getReadListsByBookId` (`GET /api/v1/books/{bookId}/readlists`), lee `metadata.notableEntities` y reutiliza descargas y la cola de progreso; `Comic` sirve para «Ver ficha» de #116 y `FichaTabs`/`comicDetail` para #121.
- **Guías y colecciones de Komga** (#103): `src/shared/api/komga.ts` añade `getReadLists`/`getAllReadLists`, `getReadListBooks` (paginado y con `readStatus`), `getAllReadListBooks` (pide la guía por páginas, nunca un cómic a una), `getNextBookInReadList` (el siguiente o `null` en el último), `getCollections`, `getCollectionSeries`, URLs de miniatura y `getReadListThumbnails`. La pantalla de una guía es `GuideScreen` (`src/features/guides/GuideScreen.tsx`, ruta `Guide` con `readListId` y `title`) y muestra cabecera, progreso, `Seguir por el N` (primer sin leer) y los leídos recogidos arriba. Las secciones están separadas en `src/features/home/components/GuidesSection.tsx`, `src/features/library/components/GuidesSection.tsx` (con «Mis listas» al lado) y `CollectionsSection.tsx`; se ocultan sin datos y dicen el error si falla la carga. El lector recibe el contexto con `Reader` → `guide: { readListId, title? }` (`RootStackParamList`), lo conserva al encadenar el siguiente con `nextReaderParams` (`src/features/reader/nextBook.ts`) y pide `/api/v1/readlists/{id}/books/{bookId}/next`; la ficha de #117 ya le pasa ese mismo `guide` al lector.
- **Tema del rediseño** (#114): `src/shared/theme/` tiene la paleta de la referencia en `colors.ts` (nombres nuevos como `text`, `textSecondary`, `textHighlight`, `buttonPrimary`, `buttonContrast`, `buttonSecondary`, `line`, `coverLabelGradient` y `tabBar`, y alias de los antiguos), la escala Geist 400/500/600 y `logo` Anton en `typography.ts` (sin `fontWeight`, un fichero por peso), y `layout` con los márgenes 20/30/13 y medidas de piezas en `spacing.ts`. El fondo común es `ScreenBackground` (`src/shared/components/`), que pinta el degradado fijo en oscuro o blanco liso en claro, y `floatingSurface` es la superficie opaca para modales, hojas, menús y tarjetas. Las fuentes van en `android/app/src/main/assets/fonts/` con su OFL. Las cuatro pestañas están en `src/navigation/Tabs.tsx`; «Explorar» monta `SearchScreen` hasta #122, sin «Volver» ni foco automático como pestaña.
- **Portadas, filas y tarjetas del rediseño** (#115): `CoverCard` (`src/shared/components/CoverCard.tsx`) pinta portada, nombre, años o tomo/número, cuántos o progreso, línea destacada de sin leer, barra, visto, una etiqueta solo para novedades y bandas lisas (`stacked`); `progressLabel` añade el avance de la barra al lector de pantalla. Los textos salen de `getComicCoverText`/`getSeriesCoverText` y `getSeriesUnreadLabel`/`getSeriesProgressLabel` (`src/shared/utils/coverCardData.ts`, sobre `comicNaming.ts`); `CoverRow` + `SectionTitle` montan la fila horizontal con título y crecen en tabletas como la cuadrícula. Inicio y la cuadrícula de Biblioteca ya lo usan; se borraron `MediaCard`, `MediaRail`, `StackedCover`, `SectionHeader` y `SeriesGridItem`, y `CoverCard` no pide cómics al servidor.
- **Tarjeta grande, guía y personaje** (#115): `LargeCard.tsx` (portada alineada arriba, fundido a negro opaco y paleta oscura en los dos temas, texto, dos botones y barra opcional), `GuideCard.tsx` (188 × 106 con portada propia o tres inclinadas) y `CharacterCircle.tsx` (84 o 68) están en `src/shared/components/`, con sus props y tests; `GuideCard` ya se usa en #103, `LargeCard` en la tarjeta de Inicio (#116), `CharacterCircle` en «Salen» de la ficha (#117) y espera una pantalla de personaje #121.
- **Nombres de cómic y serie** (#113): `src/shared/utils/comicNaming.ts` (`getComicText`, `getSeriesText`, `splitNameYears`) devuelve nombre sin años, años aparte, «Tomo N» / «Nº N», cuántos tiene y progreso. Acepta datos parciales; ya se usa en Inicio y en la tarjeta del siguiente número del lector. En sin conexión, `getOfflineRecordText` (`src/features/offline/offlineNaming.ts`) usa los campos opcionales del registro de descarga.
- **Portadas** (#106): `CoverImage`, en `src/shared/components/`, reserva el hueco y entra con un fundido. Toda portada nueva pasa por ella.
- **Rejillas** (#128): el número de columnas sale de `useGridColumns`; la rejilla se vuelve a montar cuando cambia, y hay un test que lo vigila.
- **Sigue leyendo** (#87): `getOnDeck` y `getBooksInProgress`, en `src/shared/api/komga.ts`.
- **Progreso sin conexión**: se guarda en `src/features/sync/progressQueue.ts` y se envía al volver. `updateReadProgress` (`src/shared/api/komga.ts`) usa `DELETE /api/v1/books/{bookId}/read-progress` si `completed: false` y `page <= 0`; `waitForProgressSaves` espera los envíos en vuelo del lector (la ficha refresca al volver sin pisar la página recién leída).
- **Datos ricos de Komga**: un servidor puede traer personajes, equipos, lugares, eventos, arcos, primeras apariciones y los números que contiene un tomo. Los tipos están en «Datos de Komga» de la referencia. La ficha (#117) ya lee `metadata.notableEntities` para «Dentro» y «Salen»; #121 usará el resto.
