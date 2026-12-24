# Changelog — Bunker616

Cambios por fecha, lo más nuevo arriba. Lo publicado en cada versión está en las [Releases](https://github.com/ale-dm/bunker616/releases).

## 2026-12-24 (modo sin conexión automático)

- Cuando no hay red o el servidor Komga no responde, la app pasa sola a mostrar lo descargado: Inicio y la ficha de serie usan el estado efectivo, con textos que distinguen el modo activado a mano del cambio automático. Al recuperarse el servidor vuelve sola al modo normal, envía el progreso pendiente (`flushPendingProgress`) y refresca las consultas con error de Biblioteca y Explorar; el lector no se remonta ni pierde la página.
- Nuevo ajuste en Ajustes → Sin conexión para activar o desactivar el cambio automático, activado por defecto (clave nueva `bunker616.autoOfflineMode`, en `BACKUP_KEYS`). El modo activado a mano (`bunker616.offlineMode`, sin cambios de formato) manda: nunca se desactiva solo y el automático no escribe en esa clave.
- La detección vive en `src/features/network/serverStatus.ts`: un fallo de red suelto o un 502/503/504 se confirma con `checkServerReachable` antes de dar el servidor por caído; un 401 u otro error de API cuenta como servidor disponible. El estado se reinicia al cambiar o editar el servidor y `ServerStatusWatcher` comprueba el servidor caído cada 10 s en primer plano y al volver a primer plano, con un tiempo límite corto. El tiempo límite del cliente de API baja de 15 s a 5 s y los fallos sin respuesta del servidor ya no se reintentan.
- Tests nuevos en `__tests__/serverStatus.test.tsx` (respuesta HTTP, confirmación de fallo suelto, 401/502, cambio de servidor, modo manual frente a automático, ajuste apagado y recuperación) y `__tests__/serverStatusWatcher.test.tsx` (sondeo periódico, primer plano, recuperación con envío de progreso e invalidación y cambio de servidor); actualizados los mocks de Inicio y serie con el nuevo aviso automático y la copia de seguridad. `nice -n 19 npm run check -- --maxWorkers=2` en verde: tipos, lint sin errores (quedan 71 avisos antiguos) y 278 tests.
- En [SIGUIENTES_PASOS.md](SIGUIENTES_PASOS.md) se borra la fila de #91 y la fase 2 vacía, se renumeran las fases siguientes y se apunta la pieza para #93.

## 2026-12-24 (se descartan las pruebas de la app en GitHub)

- Se quita lo que añadió #152: el flujo `pruebas-app.yml`, `pruebas/` y su test. #148 queda descartada y sale del plan.
- Se conservan las etiquetas de accesibilidad de los campos de URL, email y contraseña de la pantalla de entrada.

## 2026-12-24 (la ficha no repite la serie con número suelto)

- La ficha de un cómic ya no repite el nombre de la serie cuando el título es la serie seguida del número del cómic sin «nº», «Tomo», «Vol.» ni «#»: «Punisher 2099 1» de la serie «Punisher 2099» deja solo «PUNISHER 2099 Nº 1» arriba, y en un tomo queda «Tomo N» debajo. El número final solo se quita si coincide con el del cómic: «Punisher 2099» en la serie «Punisher» o «Punisher 2099 2» en «Punisher 2099» se conservan, y las series que acaban en número siguen bien (#150).
- Tests nuevos en `__tests__/comicDetail.test.ts` (número suelto en número y tomo, serie que acaba en número y número final distinto al del cómic); `nice -n 19 npm run check -- --maxWorkers=2` en verde: tipos, lint sin errores (quedan 71 avisos antiguos) y 263 tests.

## 2026-12-24 (la ficha deja de repetir la serie)

- La ficha de un cómic ya no repite el nombre de la serie en el título cuando el cómic se llama igual, sin tener en cuenta mayúsculas, tildes, signos, años entre paréntesis ni el número final («nº 1», «Tomo 1», «Vol. 1», «#1»): en un tomo queda «Tomo N» debajo y en un número solo la línea de arriba. Un título que dice algo más se conserva entero; sin serie, en un one-shot o en una descarga sin conexión sigue habiendo título y la línea de arriba nunca queda vacía (#143).
- Al compartir se usa la misma cabecera de la ficha para no repetir la serie; sin título debajo no queda hueco y el lector de pantalla lee la serie y el número en la cabecera.
- Tests nuevos en `__tests__/comicDetail.test.ts` y `__tests__/comicScreen.test.tsx` (los dos casos de la tabla, variantes del número final, años y series que acaban en número, títulos con más texto, sin serie, one-shot, descarga sin conexión, cabecera no vacía, compartir sin repetir y lector de pantalla); `nice -n 19 npm run check -- --maxWorkers=2` en verde: tipos, lint sin errores (quedan 71 avisos antiguos) y 261 tests.

## 2026-12-24 (Inicio sin pedir todas las guías)

- Inicio pide una sola vez la lista de guías y cruza sus `bookIds` con lo último leído (`getBooksInProgress` y `getBooksRead` con hasta 50 leídos recientes, este último añadido a `useHomeReading`) para ordenar «Guías de lectura» (las más recientes primero) y elegir «Sigue con…» sin pedir los cómics de todas (#142). Espera a que la lista y lo último leído hayan terminado (bien o mal) antes de pedir los cómics solo de la guía elegida; en Inicio se enseñan como mucho 10 guías (el título lleva a todas en Biblioteca) y sus tarjetas usan la petición ligera de `GuideCardItem`. En la lista de 100 guías solo se piden los cómics completos de la guía elegida, y el número de peticiones no crece con el total de guías.
- «Sigue con…» elige la guía de lo último leído aunque vaya después en la lista; si lo último leído está en varias guías a medias, gana la que tiene más cómics recientes y, si empatan, la más corta. Si la candidata resulta terminada al pedir sus cómics se prueba la siguiente con un máximo fijo de 3 intentos; una guía terminada no sale y sin ninguna a medias la sección no aparece. Al volver de leer se actualizan «Vas por aquí» y «N de M» sin que la pantalla salte, tampoco si cambia la guía elegida; `homeRefresh` invalida también `['home', 'read']`. Si falla la carga de una guía o de lo último leído, el resto de Inicio sigue igual; sin guías o con respuestas vacías no se rompe nada.
- Tests nuevos en `__tests__/homeGuides.test.tsx` (100 guías con las mismas peticiones que 5 y solo los cómics de una, elección de la guía de lo último leído aunque vaya después, espera a los leídos antes de pedir cómics y seguir si falla una de las dos consultas, candidata terminada y siguiente con intentos acotados, guía terminada y sección ausente, fallos de guía y de lo último leído, sin guías o respuestas vacías, y refresco sin desaparecer al volver o al cambiar de guía) y actualizados `homeData.test.ts`, `homeNew.test.tsx`, `guidesScreen.test.tsx` y `homeOnDeck.test.ts`; `nice -n 19 npm run check -- --maxWorkers=2` en verde: tipos, lint sin errores (quedan 71 avisos antiguos) y 255 tests.

## 2026-12-24 (serie nueva)

- Nueva pantalla de serie (#118) con el aspecto del rediseño, para números y tomos: arriba los botones redondos de volver y «más», portada centrada con las dos bandas lisas, título en mayúsculas, línea de años/cuántos/leídos, botón principal «Seguir leyendo» si hay algo leído o empezado o «Empezar» si no (abre el lector en el cómic que toca) y «Siguiendo» (el favorito de ahora, con la misma clave `bunker616.favoriteSeriesIds`), y sinopsis recortada que se despliega al tocar.
- Pestañas con `FichaTabs`: «Tomos», «Números» o «Cómics» según lo que haya, «Guías» (solo las guías de Komga que contienen algún cómic de la serie, filtradas por `bookIds` sin pedir nada por cómic) y «Detalles» (ficha, géneros, autores, edición y notas). Se conserva todo lo de antes: notas, favorito, compartir, añadir a lista, cambiar o quitar portada, descargar la serie (con cancelar), descarga automática, marcar toda la serie leída o sin leer, ordenar por número o fecha y filtrar por estado; la vista de lista mantiene el botón para marcar cada cómic. Los avisos y vacíos hablan de «cómics», que vale para números y tomos.
- La cuadrícula y la lista son un `FlatList` virtualizado (sin meter cientos de cómics en un `ScrollView`), se remontan al girar o cambiar de columnas y usan su propia clave de vista (`bunker616.seriesViewMode`, en la copia de seguridad; no toca la de Biblioteca). Al entrar en una serie larga saltan al cómic actual en cuadrícula y lista, pero no si el cómic actual está al principio, si no hay nada leído ni empezado ni al tocar los chips de orden o filtro; cada tarjeta lleva visto, progreso y «Vas por aquí». La serie se pide por páginas con `getAllSeriesBooks` (ya no se queda en los primeros 500) y usa su propia caché `['series', id, 'books', 'all']`, que las invalidaciones por prefijo existentes siguen refrescando. Sin conexión se ven los cómics descargados de la serie; con error deja reintentar y una serie vacía lo dice.
- `SeriesScreen` se divide en `SeriesHeader`, `SeriesDetails`, `SeriesComicCard`, `BookListItem` y `seriesData.ts` dentro de `src/features/series/`; `comicDetail.ts` pasa a `src/shared/utils/comicDetail.ts` (compartido por ficha, Inicio y serie) y `offlineRecordToBook` queda en `src/features/comic/offlineRecord.ts`; `FichaTabs` admite un accesorio a la derecha (`trailing`). No cambia el formato de ninguna clave publicada.
- Tests nuevos en `__tests__/seriesScreen.test.tsx` (nombres de pestaña y sin «Personajes», cómic actual y salto en cuadrícula y lista, no saltar al principio/sin progreso/al tocar orden o filtro, rejilla al girar, clave propia de vista, guías de la serie sin peticiones por cómic, notas/favorito/portada/descargas/descarga automática/marcar serie/orden/filtro, sin conexión, error y serie vacía) y `__tests__/seriesApi.test.ts` (paginado de `getAllSeriesBooks` y datos de la serie); actualizados `comicDetail.test.ts`, `autoDownload.test.ts` (copia de seguridad) y los imports de la ficha e Inicio; `nice -n 19 npm run check -- --maxWorkers=2` en verde: tipos, lint sin errores (quedan 71 avisos antiguos) y 240 tests.

## 2026-12-24 (Inicio nuevo)

- Nueva pantalla de Inicio (#116) con cabecera `BUNKER616` en Anton y sin botón «Buscar» (el buscador vive en Explorar). De arriba abajo: tarjeta grande con lo último leído (`LargeCard`, con «Seguir leyendo» al lector y «Ver ficha» a la ficha), «Seguir leyendo» (junta En curso y On Deck con la etiqueta «Siguiente» y no repite la tarjeta), «Novedades en lo que sigues», «Guías de lectura» con las empezadas primero, «Sigue con…» con «Vas por aquí» y la posición «N de M», «Más de…» con otras series del autor de lo último leído y «Recién llegadas a tu Komga» en fila horizontal. Se quita «Terminadas recientemente» de Inicio (sigue en el historial).
- Cada sección es un componente propio con id en `HOME_SECTIONS` (`src/features/home/homeSections.ts`), lista que reordenará #111. Lo que lleva más de 60 días sin tocarse no ocupa la tarjeta ni los primeros puestos, pero sigue al final de «Seguir leyendo», detrás de lo reciente y de los «Siguiente»; si no hay nada en curso la tarjeta muestra lo que toca después, y un servidor sin nada leído sigue teniendo sentido. Las secciones vacías no aparecen, las que fallan lo dicen sin tapar a las demás y las que tienen datos no desaparecen mientras recargan al volver de leer: si falla el refresco se usan los datos que ya había y el error solo sale cuando no hay ninguno. En la primera carga la tarjeta y «Más de» esperan a que En curso y On Deck hayan terminado (bien o mal), para no enseñar un cómic y saltar a otro ni pedir un autor de más. Sin conexión se ven las descargas como antes, con la cabecera nueva.
- Peticiones al abrir Inicio sin aumentar: antes 4 listas (En curso, A continuación, Recientes y Terminadas) + 1 de guías + 2 por guía + 2 por favorita; ahora 3 listas (se quita Terminadas), 1 de guías + 2 por guía (cómics completos y portada en vez de solo el conteo y portada), 1 de autor y 2 por favorita: mismo total en el caso normal, con «Sigue con» reutilizando los cómics de las guías. En una guía de más de 500 cómics se añade alguna página más al pedirla completa. `CoverRow` mide 112 en móvil (también en 411 de ancho) y solo crece en tableta; `GuideCardItem` acepta `details` para no repetir peticiones desde Inicio.
- Tests nuevos en `__tests__/homeData.test.ts` y `__tests__/homeNew.test.tsx` (no repetir cómic, regla de 60 días con lo viejo al final de la fila, secciones vacías y con fallo, refresco fallido con datos cacheados, espera de las dos consultas en la primera carga, servidor sin nada leído, «Sigue con…», «Más de…» y sin conexión) y actualizados `homeFichaNavigation.test.tsx`, `guidesScreen.test.tsx` y `redesignPieces.test.tsx`; `nice -n 19 npm run check -- --maxWorkers=2` en verde: tipos, lint sin errores (quedan 81 avisos antiguos) y 228 tests.

## 2026-12-24 (arreglos de la ficha de un cómic)

- Arreglo: `updateReadProgress` (`src/shared/api/komga.ts`) envía `DELETE /api/v1/books/{bookId}/read-progress` cuando `completed: false` y `page <= 0`, en vez del PATCH que Komga rechazaba con 400. Vale para la serie y para pendientes antiguos de `bunker616.pendingProgress` sin cambiar su formato.
- Arreglo: la ficha relee el progreso pendiente y refresca la consulta del cómic al recuperar el foco, deja de tapar al servidor con un progreso local tras enviar con éxito, y espera los envíos en vuelo del lector (`trackProgressSave`/`waitForProgressSaves`) para no pisar la página recién leída. Al pasar a la anterior/siguiente conserva `guide` solo si el cómic destino está en la guía; `FichaTabs` se pinta también con una sola pestaña; `splitSummary` queda sin la rama duplicada.
- Tests nuevos en `__tests__/readProgressApi.test.ts` y `__tests__/readerProgress.test.ts` y ampliados en `__tests__/comicScreen.test.tsx`; `nice -n 19 npm run check -- --maxWorkers=2` en verde: tipos, lint sin errores (quedan 82 avisos antiguos) y 215 tests.

## 2026-12-24 (ficha de un cómic)

- Nueva ficha de cada cómic (`ComicScreen`, `src/features/comic/`, ruta `Comic`): portada central con barra de progreso y la anterior y la siguiente de la serie asomando (se desliza o se toca), serie y tomo/número, título, fecha, páginas y números dentro, sinopsis desplegable con la historia antes que la línea técnica de la edición, botón de leer/seguir por la página, marcar leído o no leído y descargar o borrar la descarga. Tocar cualquier portada o fila de cómic en Inicio, Biblioteca (descargas), Serie, Buscador o Guía abre la ficha; «Seguir leyendo» y los botones explícitos de leer/«Seguir por el N» siguen abriendo el lector, y la ficha abierta desde una guía le pasa su `guide` al lector.
- Pestañas con `FichaTabs` (`src/shared/components/`): «Detalles» (autores, edición y serie completa que lleva a la serie), «Guías» (en cuáles está y en qué puesto, con `getReadListsByBookId`), «Más así» (del mismo autor) y, en un tomo, «Dentro» (personajes y números de `notableEntities` de tipo `issue`, solo con su nombre); una pestaña o sección sin datos no aparece y los personajes de «Salen» aún no navegan. No se añade el botón «A una guía».
- Sin conexión, la ficha de un cómic descargado se monta con el registro de la descarga y la cola de progreso pendiente: se puede leer, marcar y borrar la descarga. No cambia el formato de nada guardado.
- Tests nuevos en `__tests__/comicScreen.test.tsx`, `__tests__/comicDetail.test.ts` y `__tests__/homeFichaNavigation.test.tsx` (tocar portada → ficha y «Seguir leyendo» → lector, pestañas sin datos ocultas, guías y «Más así», lectura y guía, marcar leído, descargar y borrar, deslizar/vecinos y ficha descargada sin conexión); `__tests__/guidesScreen.test.tsx` actualizado. `nice -n 19 npm run check -- --maxWorkers=2` en verde: tipos, lint sin errores (quedan 82 avisos antiguos) y 206 tests.

## 2026-12-24 (guías y colecciones de Komga)

- Vuelven las listas de lectura de Komga como **Guías** y las colecciones. En Inicio aparece el rail «Guías de lectura» (si hay guías; si falla la carga lo dice) y en Biblioteca los apartados «Guías» (con «Mis listas», que siguen solo en el móvil y se distinguen) y «Colecciones», que solo aparece si el servidor tiene alguna (si falla la carga se sigue viendo y avisa; si desaparece estando seleccionado vuelve a «Series»); una colección abre sus series en una cuadrícula paginada. Las tarjetas de guía muestran la portada propia o tres portadas inclinadas de sus cómics, tipo (evento, personaje, época o etapa) y leídos, con una petición ligera por guía.
- Nueva pantalla de guía (`GuideScreen`): cabecera con portadas centradas según cuántas haya, botón de volver de 44, progreso, «Seguir por el N» con el primer cómic sin leer, los cómics en el orden de Komga y el grupo de leídos arriba (desplegable). Se pide la guía por páginas de 200 (no un cómic a una) y la lista está virtualizada. «Descargar» avisa de cuántos cómics faltan (sin contar los ya descargados o en cola) antes de empezar, solo al confirmar convierte las descargas automáticas en manuales y reutiliza las descargas actuales; la descarga individual también está disponible.
- El lector recibe el contexto de guía (`guide: { readListId, title? }`) y al terminar un cómic pide el siguiente a `/api/v1/readlists/{id}/books/{bookId}/next`, conservándolo en los siguientes de la cadena; abierto desde fuera de una guía sigue con el siguiente de la serie. Sin servidor activo o sin conexión se muestra el error con reintento, nunca una carga infinita.
- Tests nuevos en `__tests__/guideText.test.ts`, `__tests__/guidesApi.test.ts`, `__tests__/guidesScreen.test.tsx` y `__tests__/librarySections.test.tsx` (orden y primer sin leer, leídos agrupados, cabecera con 1 y 2 cómics, siguiente de la guía y último, aviso de descarga sin duplicar y solo al confirmar, sin guías o con error, segmento de colecciones que se oculta y vuelve a Series y sin servidor activo). `nice -n 19 npm run check -- --maxWorkers=2` en verde: tipos, lint sin errores (quedan 82 avisos antiguos) y 193 tests.

## 2026-12-24 (portadas, filas y tarjeta grande)

- Nuevas piezas en `src/shared/components/`: `CoverCard` (portada con nombre, años o tomo/número, cuántos o progreso, línea destacada de sin leer si queda alguno, barra blanca, visto, una sola etiqueta para novedades y bandas lisas de serie), `CoverRow` y `SectionTitle` (fila horizontal con título), `LargeCard` (tarjeta grande con portada alineada arriba, fundido a negro opaco, texto y dos botones con la paleta oscura en ambos temas), `GuideCard` (188 × 106, portada propia o tres inclinadas, nombre, tipo y leídos) y `CharacterCircle` (84 o 68 con nombre). Las tres últimas quedan con sus props y tests, sin pantalla todavía.
- Inicio y la cuadrícula de Biblioteca usan ya `CoverCard` y `CoverRow`; se borran `MediaCard`, `MediaRail`, `StackedCover`, `SectionHeader` y `SeriesGridItem`. Las filas de seguir leyendo no llevan etiqueta; en series, los sin leer van como cuarta línea en color destacado y las etiquetas quedan para novedades como «2 nuevos» en Siguiendo. Las series llevan dos bandas de color liso: desaparece la petición de hasta 500 cómics por portada. `CoverRow` mantiene 112 de ancho en móvil y crece en tabletas como la cuadrícula de `useGridColumns`.
- Los textos salen de `comicNaming.ts` mediante `coverCardData.ts` y las portadas siguen pasando por `CoverImage`; el lector de pantalla anuncia serie, años o tomo/número, cuántos o progreso, el avance de la barra en series («4 de 9 leídos»), los sin leer y la etiqueta si la hay.
- Las rejillas conservan `useGridColumns` y se vuelven a montar al girar; en claro/oscuro y con datos parciales o sin conexión usan los tokens del tema y no rompen. Tests nuevos en `__tests__/redesignPieces.test.tsx` y `__tests__/coverCardData.test.ts`, más `__tests__/gridColumnsKey.test.tsx` actualizado; `nice -n 19 npm run check -- --maxWorkers=2` en verde: tipos, lint sin errores (quedan avisos antiguos) y 156 tests.

## 2026-12-24 (base del rediseño)

- Nuevo tema en `src/shared/theme/`: paleta clara y oscura de la referencia (degradado vertical en oscuro, blanco liso en claro, textos, botones, líneas, etiqueta de portada y barra inferior), escala tipográfica con Geist 400/500/600 y Anton solo para el logotipo, y medidas de márgenes y piezas en `layout`. Se añade `floatingSurface` opaca (oscuro `#101736`, claro `#EEF0FA`) para menús, hojas modales, tarjetas de Ajustes y filas que flotan, de modo que no se lea el texto de detrás; los botones, chips y campos siguen con el blanco al 10 % de `buttonSecondary`. Se mantienen alias de los nombres anteriores mientras #123 unifica las pantallas, y los colores sueltos fuera del lector pasan al tema.
- Fuentes Geist y Anton incluidas en `android/app/src/main/assets/fonts/` con sus licencias OFL. Cada peso carga su propio fichero por `fontFamily`, sin `fontWeight`, para que Android aplique de verdad 400, 500 y 600; la barra inferior no escala la etiqueta y el resto respeta la letra grande del sistema.
- `ScreenBackground` (`src/shared/components/`) pinta el fondo común fijo en la raíz de las pantallas: el contenido se desplaza por encima sin moverlo ni cortarlo en móviles altos o tabletas, y cada pantalla sigue siendo opaca en las transiciones. En oscuro usa `backgroundImage: 'linear-gradient(...)'` de React Native 0.87, sin librería nueva; el lector conserva sus colores fijos.
- Barra inferior en `src/navigation/Tabs.tsx` con cuatro pestañas: Inicio, Explorar, Biblioteca y Ajustes. Es opaca (degradado `#141D68` → `#283DBA` en oscuro; blanca con línea arriba en claro) y respeta los márgenes seguros de Android, ocultándose al abrir el teclado; «Explorar» abre el buscador actual hasta #122 sin «Volver» ni foco automático como pestaña. El botón Buscar de Inicio sigue abriendo la pantalla de búsqueda del Stack, que conserva «Volver» y el foco.
- Tests nuevos en `__tests__/theme.test.ts` (incluye que `floatingSurface` sea opaca), `__tests__/screenBackground.test.tsx`, `__tests__/tabs.test.tsx` y `__tests__/searchScreenModes.test.tsx` (buscador en Stack y como pestaña Explorar); `nice -n 19 npm run check -- --maxWorkers=2` en verde: tipos, lint sin errores (quedan avisos antiguos) y 132 tests.

## 2026-12-24 (serie y «Tomo N» o «Nº N»)

- Nueva pieza común en `src/shared/utils/comicNaming.ts`: separa los años entre paréntesis del nombre de una serie (también `(2024-Actual)` → «2024 – hoy» y respeta otros paréntesis), decide «Tomo N» o «Nº N» según las etiquetas `tomo` / `grapa` o, sin ellas, a partir de 81 páginas, deja sin número los `oneshot`, cuenta tomos, números o cómics y calcula el progreso («62 %» en tomos, «Quedan 8 págs.» en números). Tolera datos parciales de descargas antiguas sin enseñar «undefined» (#113).
- Se aplica en Inicio y en la tarjeta del siguiente número al final del lector (serie y «Tomo N» / «Nº N» en textos separados para que el número no se pierda), sin peticiones nuevas al servidor. Los años se enseñan aparte debajo del nombre en las series de la rejilla y junto al número o año en el resto. Los tipos de Komga aceptan ya `metadata.tags`, `seriesTitle`, `oneshot` y `booksMetadata.tags` como opcionales.
- Las descargas nuevas guardan serie, número, `oneshot` y etiquetas en el registro de `bunker616.offlineBooks` para que Inicio sin conexión muestre la serie y el tomo o número; las antiguas sin esos campos se siguen leyendo y enseñan su título tal cual, sin cambiar claves ni la copia de seguridad.
- Tests nuevos en `__tests__/comicNaming.test.ts`, `__tests__/offlineNaming.test.ts` y `__tests__/autoDownload.test.ts` (descarga nueva y descarga antigua); `nice -n 19 npm run check -- --maxWorkers=2` en verde: tipos, lint sin errores (quedan avisos antiguos) y 121 tests.

## 2026-12-24 (plan con contexto)

- `docs/SIGUIENTES_PASOS.md` pasa a ser el plan completo: todas las issues abiertas por orden, qué deja cada una para las siguientes, dónde empieza y qué hay que preguntar. La ficha (#117) va ahora antes que Inicio (#116), porque Inicio lleva el botón «Ver ficha».
- La skill `tarea` sigue ese plan: coge la primera fila, pasa el contexto al programador y lo deja al día en la misma PR. Solo documentación.

## 2026-12-24 (rejillas al girar)

- Girar el móvil o cambiar el ancho de la ventana ya no muestra «Algo ha fallado» con «Changing numColumns on the fly is not supported» (#128). La rejilla de Inicio y la de Biblioteca se vuelven a montar cuando cambia el número de columnas; la vista de lista de Biblioteca no se remonta al girar. El lector mantiene sus cuatro columnas fijas y no cambia.
- Test nuevo en `__tests__/gridColumnsKey.test.tsx` que cambia el ancho de la ventana en Inicio y en Biblioteca (cuadrícula y lista); `nice -n 19 npm run check -- --maxWorkers=2` en verde: tipos, lint sin errores (quedan avisos antiguos) y 89 tests.

## 2026-12-24 (datos del rediseño)

- `docs/diseno/REDISENO.md`: la app puede recibir también arcos (`arc`), primeras apariciones (`debut`), enlaces externos y el título original de la serie. Solo documentación.

## 2026-12-23 (referencia del rediseño)

- `docs/diseno/REDISENO.md`: colores, letra, piezas, textos y pantallas del rediseño, con sus imágenes. Es la referencia de sus issues (#125). Solo documentación.

## 2026-12-23 (portadas sin parpadeos)

- El componente compartido `CoverImage` pinta desde el principio el hueco de cada portada con su tamaño final y el color `tertiaryBackground` del tema, también si la portada está vacía o aún no hay credenciales. Las pantallas de Inicio, Biblioteca, Serie y el resto que lo usan ya no saltan ni colapsan al cargar las imágenes.
- Las portadas nuevas entran con un fundido corto de 180 ms hecho con Reanimated en el hilo de UI, sin re-renderizados extra por celda; se desactiva el fundido nativo de Android (`fadeDuration={0}`) para que no se duplique.
- Las portadas que ya estaban cargadas se muestran al momento y sin fundido, incluido volver a una pantalla, reciclar celdas de listas o cambiar la portada de una celda reciclada (la imagen nueva se monta con una clave por URL para no ver la anterior). Si el aviso de carga llega casi al instante (ya estaba en la caché nativa) tampoco hay fundido.
- Con las animaciones reducidas o desactivadas en Android no hay fundido. Si la portada falla o no hay conexión queda el color liso; las portadas locales de descargas y personalizadas (`file://`) siguen funcionando igual.
- Tests nuevos en `__tests__/coverImage.test.tsx`; `nice -n 19 npm run check -- --maxWorkers=2` en verde: tipos, lint sin errores (quedan avisos antiguos) y 86 tests.

## 2026-12-23 (páginas automáticas al girar)

- Nueva opción «Automático» en las páginas del lector, junto a «1 página» y «2 páginas»: en vertical muestra una página y en horizontal dos, según las dimensiones de la ventana (vale en móvil, tableta y pantalla dividida). No bloquea la orientación; al girar conserva la página (y la mitad si era una página apaisada dividida) sin registrar progreso ni marcar páginas como leídas por el cambio de disposición.
- «1 página» y «2 páginas» mantienen el comportamiento manual anterior, incluido el bloqueo horizontal con «2 páginas». El valor predeterminado sigue siendo «1 página», también para instalaciones nuevas.
- Los presets guardados con el antiguo `doublePage` booleano (por serie o biblioteca) se siguen leyendo: `true` = «2 páginas» y `false` = «1 página». Los nuevos guardan `pageLayout` (`single`, `double` o `auto`). `bunker616.readerPresets` no está en la copia de seguridad (ya pasaba antes), así que importar una copia no lo modifica.
- Tests nuevos en `__tests__/pageGroups.test.ts` y `__tests__/localStores.test.ts`; `nice -n 19 npm run check -- --maxWorkers=2` en verde: tipos, lint sin errores (quedan avisos antiguos) y 78 tests.

## 2026-12-23 (APK de prueba más rápido)

- Cada cambio que entra en `developer` compila solo su APK de prueba, y se reutiliza lo ya compilado (ccache y caché de Gradle).
- Los APK de prueba se identifican en Ajustes y en el nombre del fichero (`0.4.1-prueba.13`) y se descargan sin zip.

## 2026-12-23 (zonas de toque en el lector)

- Nuevo ajuste global de lectura «Bordes» con tres disposiciones: «Normal» (la de siempre y predeterminada), «Invertida» (intercambia lo que hace cada borde, también en manga RTL) y «Ambos avanzan» (los dos bordes pasan a la página siguiente). El centro sigue mostrando u ocultando los controles.
- Solo afecta al modo paginado (incluye doble página y división de dobles); en webtoon tocar en cualquier zona sigue mostrando u ocultando los controles sin cambios. Zoom, gestos de deslizar y botones de volumen no cambian.
- Se guarda en `bunker616.readerTapZones` (añadida a la copia de seguridad), no forma parte de los presets por serie o biblioteca y un valor desconocido o corrupto vuelve a «Normal».
- Tests nuevos en `__tests__/localStores.test.ts`; `nice -n 19 npm run check -- --maxWorkers=2` en verde.

## 2026-12-23 (descargas automáticas por serie)

- Nueva opción por serie «Descargar solos los siguientes números», apagada por defecto: mantiene descargados los N números sin leer posteriores al último leído o en curso (Komga y progreso local pendiente); si no hay ninguno leído ni en curso empieza por los primeros y si después del último no queda ninguno no descarga nada. Respeta especiales y números en curso.
- Solo borra los ya leídos que descargó ella y únicamente cuando el siguiente de la serie también está terminado, conservando el último leído; no borra números sin leer al bajar N o desmarcar uno, ni descargas manuales o antiguas, ni el número abierto en el lector (registrado por el lector para todos los disparos).
- Ajustes de descarga automática en Sin conexión y descargas: cuántos números mantener (3 por defecto, de 1 a 10) y descargar solo por wifi (red no medida) por defecto, con opción de cualquier red. Las descargas manuales no se ven afectadas y la red se comprueba antes de cada número.
- Tipo de red comprobado en Kotlin (`AppNative`) con el permiso `ACCESS_NETWORK_STATE`; si no se puede saber (iOS o módulo ausente) con «solo wifi» no se descarga. En este entorno no se ha compilado Android.
- Se ejecuta con la app en uso (al abrir o volver, al recuperar el servidor, al abrir o activar la serie y al terminar un número); si llega un aviso mientras descarga, vuelve a planificar al acabar. Sin servicio en segundo plano.
- Las modificaciones del índice de descargas se serializan para no perder registros y una descarga automática nunca pisa ni borra una manual, aunque estuviera en cola detrás.
- Ajustes nuevos incluidos en la copia de seguridad; las descargas no se exportan y los registros existentes sin marca siguen siendo manuales.
- Tests nuevos en `__tests__/autoDownload.test.ts`; `nice -n 19 npm run check -- --maxWorkers=2` en verde.

## 2026-12-23 («A continuación» en Inicio)

- Nuevo raíl «A continuación» en Inicio con el On Deck de Komga: tras terminar un número propone el siguiente de la serie. Si la petición falla o viene vacía, no se muestra y el resto de Inicio sigue igual.
- Al volver a Inicio se envía antes el progreso pendiente y se refrescan «Sigue leyendo», «A continuación» y «Siguiendo».
- Tests nuevos en `__tests__/homeOnDeck.test.ts`; `npm run check` en verde.

## 2026-12-23 (siguientes pasos, planificación y skills)

- `docs/SIGUIENTES_PASOS.md` y `docs/planificacion/` (errores, deuda y tareas a mano), con el mismo formato que el resto de proyectos.
- Skills `docs-proyecto` (qué documento toca) y `probar` (pruebas a mano).
