# Sistema de diseño

La app usa el rediseño definido en [diseno/REDISENO.md](diseno/REDISENO.md). Este documento cuenta lo que hay hoy en el tema y cómo se usa; las piezas del rediseño están en `src/shared/components/` (ver «Piezas comunes»).

## Fondo

`ScreenBackground` (`src/shared/components/ScreenBackground.tsx`) es el fondo común de todas las pantallas menos el lector:

- **Oscuro**: degradado vertical fijo con `backgroundImage: 'linear-gradient(180deg, #000000 30%, #030718 48%, #0A1238 66%, #161F63 82%, #283DBA 100%)'`.
- **Claro**: blanco liso (`#FFFFFF`), sin degradado.

Va en la raíz de cada pantalla (no dentro de un `ScrollView`), así el contenido pasa por encima sin mover el fondo ni dar saltos, y ocupa toda la altura en móviles altos y tabletas. Cada pantalla sigue siendo opaca, de modo que en una transición no se ven dos pantallas superpuestas ni un fondo de otro color. En oscuro se pinta con `backgroundImage` de React Native 0.87, sin librería nueva.

## Colores

Todo sale de `src/shared/theme/colors.ts` con `useTheme()`. No hay colores sueltos fuera del lector (lector con colores fijos propios).

| Token | Oscuro | Claro |
|---|---|---|
| `background` / `backgroundGradient` | `#000000` / degradado de arriba | `#FFFFFF` / `undefined` |
| `text` | `#F6F6F7` | `#0B0F24` |
| `textSecondary` | `#C2C5D4` | `#4D5268` |
| `textHighlight` | `#C0C8FF` | `#2F45E0` |
| `buttonPrimary` / `buttonPrimaryText` | `#3A53FF` / blanco | igual |
| `buttonContrast` / `buttonContrastText` (botón blanco) | `#F2F2F5` / `#0A0A0C` | `#0B0F24` / blanco |
| `buttonSecondary` (botón secundario y chips) | blanco al 10 % | `#EEF0FA` |
| `floatingSurface` (hojas, menús y tarjetas que flotan) | `#101736` opaco | `#EEF0FA` opaco |
| `line` | blanco al 14 % | `#D9DCEA` |
| `coverLabelGradient` / `coverLabelText` | `#6A35EE` → `#2F5FFF` / blanco | igual |
| `tabBar` / `tabBarGradient` | `#141D68` / degradado a `#283DBA` | `#FFFFFF` / `undefined` |
| `tabBarActive` / `tabBarInactive` | `#F6F6F7` / `#C2C5D4` | `#2F45E0` / `#4D5268` |

Las hojas y menús modales, las tarjetas de Ajustes y las filas de listas usan `floatingSurface`, que es opaca en claro y en oscuro para que no se lea el texto que queda detrás; el blanco al 10 % de `buttonSecondary` queda para botones, chips, campos y controles, no para superficies que flotan. También hay tokens de superficie y semánticos (`surfaceMuted`, `danger`, `success`, `progress`, `overlay`, `coverProgressTrack`). Ya no quedan alias antiguos: todas las pantallas usan los nombres de esta tabla (los colores fijos del lector son la excepción, en `readerTheme.ts`).

## Tipografía y fuentes

- **Geist** (400, 500 y 600) en toda la app y **Anton** solo en el logotipo (`typography.logo`, de momento el título de la pantalla de conexión).
- Los `.ttf` están en `android/app/src/main/assets/fonts/` con su licencia OFL al lado (`OFL-Geist.txt`, `OFL-Anton.txt`). Son `Geist-Regular`, `Geist-Medium`, `Geist-SemiBold` y `Anton-Regular`.
- En Android cada peso se carga por su nombre de fichero en `fontFamily` (`fontFamilies` en `typography.ts`), sin `fontWeight`: así 400, 500 y 600 son los trazos reales de Geist y no un engrosado sintético. Las pantallas usan los estilos de `typography` en vez de `fontWeight` en línea.
- La barra inferior no escala la etiqueta (`tabBarAllowFontScaling: false`) para que quepan las cuatro pestañas con la letra grande de Android; el resto de textos sí escala.

Escala de la referencia en `src/shared/theme/typography.ts`:

| Estilo | Tamaño y peso |
|---|---|
| `screenTitle` | 28, 600 |
| `seriesTitle` | 24, 600 |
| `sectionTitle` | 19, 600 |
| `button` / `bodyStrong` | 16 / 15, 600 |
| `body` | 15, 400 |
| `bodyMedium` | 15, 500 |
| `cardTitle` / `metaMedium` | 13, 500 (nombre con mayúsculas) |
| `meta` | 13, 400 |
| `metaStrong` | 13, 600 |
| `caption` / `captionStrong` | 11, 500 / 600 |
| `logo` | Anton |

## Márgenes y medidas

- `spacing` mantiene la escala corta (4/8/12/16/24/32) que usan las pantallas actuales.
- `radii` mantiene los radios actuales (8/12/16/pill).
- `layout` (`src/shared/theme/spacing.ts`) guarda las medidas de la referencia que usarán #115 y siguientes: márgenes `screenPadding: 20`, `sectionGap: 30`, `sectionTitleGap: 13`; portada de fila (`coverWidth: 112`, `coverRadius: 6`, `coverGap: 8`); tarjeta grande (`largeCardHeight: 470`, `largeCardRadius: 18`); guía, botones y personajes.

## Barra inferior

`src/navigation/Tabs.tsx` monta cuatro pestañas: **Inicio**, **Explorar**, **Biblioteca** y **Ajustes**. La barra es opaca y lleva `tabBarBackground` con el degradado `#141D68 → #283DBA` en oscuro o blanca con línea superior en claro; deja que `@react-navigation/bottom-tabs` aplique los márgenes seguros de Android (gestos y botones) y se oculta al abrir el teclado para no tapar el buscador. Los iconos están en `src/navigation/TabIcon.tsx` (sin librería externa). «Explorar» abre `ExploreScreen`; como pestaña no enseña «Volver» ni enfoca el campo al entrar; la ruta `Search` del Stack monta la misma pantalla con «Volver» y foco automático (Inicio ya no tiene botón Buscar desde #116).

## Lector

El lector conserva sus colores fijos (no dependen del tema claro u oscuro) en `src/features/reader/readerTheme.ts`: barras `#141316`, hojas `#1C1B1F`, texto `#F6F6F7`, texto secundario `#C2C5D4`, enlace `#C0C8FF`, acento `#3A53FF`, aviso `#FF9F0A` y peligro `#FF453A`. Usa Geist, los márgenes de `layout` (20 más los insets laterales en horizontal) y botones de 44.

Los controles viven en `src/features/reader/components/` y la pantalla `ReaderScreen.tsx` los superpone sin cambiar el tamaño ni la posición de la página:

- `ReaderTopBar`: volver, nombre del cómic, ajuste de página (icono de marco con flechas; alterna Completa/Llenar con el `fitMode` y solo aparece en paginado) y «más».
- `ReaderBottomBar`: barra de progreso con punto arrastrable, botón de cuadrícula, contador (`12 / 28` o `12–13 / 28` en doble página), tiempo restante discreto y anterior/siguiente. En manga RTL se llena de derecha a izquierda y la flecha izquierda avanza. El arrastre no pide páginas intermedias: tras una pausa muestra la miniatura de destino (endpoint de miniatura de página de Komga con autorización o fichero local descargado; si falla, solo el número) y salta al soltar. Es ajustable con el lector de pantalla.
- `PageGridSheet`: cuadrícula con miniaturas de página, `FlatList` virtualizado y más columnas en tableta.
- `MoreSheet`: nombre del cómic, resumen, marcador de la página actual, «Ajustes de lectura», marcadores guardados, descarga y «Guardar página en la galería».
- `SettingsSheet`: todos los ajustes de lectura (modo, dirección, bordes, páginas, dividir dobles, ajuste, márgenes, fondo, brillo, incógnito y presets por serie o biblioteca). El fondo puede ser negro, sepia, blanco o «Dinámico» (#94): toma el color medio de los bordes de la página visible (mezcla las dos en doble página; en apaisada dividida y webtoon la visible; en la página de fin o si falla mantiene el anterior o negro) con una transición suave de 350 ms sobre `ReaderSurface` (`src/features/reader/components/ReaderSurface.tsx`), cuyo fondo animado siempre está aplicado y fija el color sin animación en los fondos fijos, mientras las páginas van transparentes; los controles y la pantalla de fin conservan sus colores fijos/tema para leerse sobre fondos claros. El color se pide a Kotlin (`AppNativeModule.getPageEdgeColor` → `PageBitmap.kt`, bitmap reducido a 48 px en segundo plano) usando el fichero local, el prefetch o la miniatura de Komga con autorización, con caché por página y resultados tardíos descartados. «Recortar márgenes» (apagado por defecto, también en los presets como `fitMode`) quita al pintar los bordes lisos uniformes en `ZoomablePage` y `WebtoonReader` con el rectángulo en fracciones que devuelve `AppNativeModule.getPageMargins` (`PageBitmap.contentRect`, bitmap a 300 px en segundo plano), usando las mismas fuentes locales/miniatura y caché; las páginas dudosas y con el ajuste apagado se pintan enteras, y las miniaturas y la página de fin no se recortan.
- `EndScreen` (#105): una página más tras la última, también en webtoon, manga RTL, doble página y páginas apaisadas divididas. Arriba «Nº 4 terminado» o «Tomo 2 terminado» y la X para cerrar el lector; debajo la tarjeta grande del siguiente (`LargeCard`: portada, páginas, «Ya está descargado» si lo está, «Leer el nº 5» y «Ver serie»), la cuenta atrás cancelable y «O cambia de historia» con una `CoverRow` de lecturas a medias. Si no hay siguiente lo dice y propone otra lectura; el error de carga es distinto del vacío y deja reintentar. Usa `ScreenBackground` y los colores del tema (se lee en claro y en oscuro) y la tarjeta conserva su paleta oscura; la página final no cuenta en barra, miniaturas, marcadores, precarga ni progreso. La cuenta atrás se cancela al salir de la pantalla y no vuelve a arrancar sola al regresar; «Ir a la biblioteca» vuelve con `popTo` a las pestañas que ya están debajo.

## Explorar

`ExploreScreen` (`src/features/search/ExploreScreen.tsx`) es la pestaña Explorar (#122): título «Explorar», caja de búsqueda con lupa y el texto «Personaje, serie, guía o autor», pastillas rápidas (`TabPills`) para «Sin empezar», «A medias» y «Descargado», y el contenido debajo. Si hay historial guardado en `bunker616.searchHistory` (el mismo array de siempre) aparece «Búsquedas recientes» con sus chips y «Borrar». Al escribir espera 300 ms antes de consultar, no pide una vez por letra, descarta los resultados de la búsqueda anterior mientras carga y enseña los resultados agrupados en Personajes (`CharacterCircle`), Guías (`GuideCard`), Series y Cómics (en `CoverGrid` y `CoverRow`) y Autores (pastillas), cada uno a su página. Los filtros «Sin empezar» y «A medias» consultan Komga con `read_status`; «Descargado» busca solo en los registros descargados del móvil sin pedir al servidor, y con el campo vacío enseña todos los descargados. Con un filtro activo no aparecen personajes, guías ni autores.

Sin escribir nada se ve el descubrimiento: personajes con más cómics en círculos (portada del cómic donde salen o imagen elegida), guías por tipo en tarjetas de collage (`ExploreGuideTypeCard`: Eventos, Personajes, Épocas y Etapas, que abren Biblioteca → Guías) y autores con su recuento en pastillas. Los bloques sin datos no aparecen; la primera carga muestra un indicador, un fallo de red deja reintentar (nunca se pinta como «sin resultados») y al tirar para recargar se conservan los datos si falla. La muestra está acotada: como mucho 4 páginas de 500 cómics y 5 páginas de 100 guías, con señal de cancelación y caché de 5 minutos; si la muestra de cómics se corta sin cubrir toda la biblioteca no se enseñan los recuentos de personajes y autores (ni en el lector de pantalla) y se conserva el orden; si cubre toda la biblioteca se enseñan como antes. Sin conexión la pantalla busca solo entre los números descargados y lo explica, sin error.

## Biblioteca

`LibraryScreen` (`src/features/library/LibraryScreen.tsx`) sigue el rediseño de la referencia (#120): título «Biblioteca» arriba, `TabPills` con los cuatro apartados —Series, Guías, Colecciones y Descargas— y debajo el contenido del apartado. Las pastillas se desplazan en horizontal si no caben y la activa usa `buttonContrast`; las inactivas, `buttonSecondary`. Los cuatro paneles se montan a la vez y se ocultan con `opacity`, `pointerEvents="none"` y `accessibilityElementsHidden`, de modo que cada uno conserva su desplazamiento al cambiar de apartado y al volver atrás; el param `section` de la ruta sigue aterrizando en su apartado y, al tocar una serie, se abre la ruta `Series`.

El apartado Series es `SeriesSection` (`src/features/library/components/SeriesSection.tsx`). Arriba, dentro de la lista, la izquierda dice cuántas series hay («8 series») y la derecha enseña el orden elegido como botón que rota los cuatro textos de `LIBRARY_SORT_OPTIONS`; debajo quedan, compactos, el filtro por nombre (envía `search` a Komga y sustituye al buscador que pasará a Explorar), favoritas, vista de cuadrícula/lista, los chips de biblioteca y los de estado de lectura. La cuadrícula es `CoverGrid`: virtualizada, paginada de 24 en 24, de tres columnas en móvil y hasta seis en tableta, con las portadas más anchas en tableta (`getGridCardWidth`); al girar cambia el número de columnas y se vuelve a montar. Cada portada lleva bandas lisas (`stacked`), nombre, la línea «7 de 9» de `getSeriesReadLabel` y, solo si la serie está en `bunker616.favoriteSeriesIds` y tiene cómics creados después de su última visita en `bunker616.seriesLastSeen`, la etiqueta «2 nuevos» / «1 nuevo». `useSeriesNewCounts` pide `getRecentBooksByCreated` por páginas y nunca una serie a una. La vista de lista usa `SeriesListItem`; la de cuadrícula/lista se guarda en `bunker616.libraryViewMode`. El `useFocusEffect` envía el progreso pendiente, invalida guías, colecciones y `['reader','next']` y, solo con orden «Última lectura», la consulta actual de series.

Guías usa `GuidesSection` (rail de guías de Komga y, debajo, «Mis listas» local), Colecciones usa `CollectionsSection` con `CoverGrid` y Descargas sigue con `DownloadsSection`. Guías y Colecciones muestran carga, error con reintento y vacío; si falla un refresco se conservan los datos que había. Con el modo sin conexión activo, Biblioteca abre Descargas y avisa en el resto: Series y Colecciones lo dicen, y Guías conserva «Mis listas» del móvil.

## Ejemplo de uso

```tsx
const { colors, spacing, typography, layout } = useTheme();

<ScreenBackground style={{ paddingHorizontal: layout.screenPadding }}>
  <Text style={[typography.sectionTitle, { color: colors.text }]}>Título</Text>
  <Text style={[typography.meta, { color: colors.textSecondary }]}>Detalle</Text>
</ScreenBackground>
```

## Ajustes, login, menús y avisos

- **Ajustes** (`src/features/settings/`): portada con `screenTitle` y secciones con `SectionLabel` (márgenes 30/13 de `layout`); tarjetas `floatingSurface` con radio 16 y filas con separadores `line`; `SwitchRow` con `Switch` coloreado por el tema. Las subpantallas usan `SettingsPage` (botón redondo de volver de 44, título `screenTitle` y `ScrollView`), `ActionRow` (pastilla de 48) y `SegmentedControl` en pastilla. `ServersScreen` deja las URLs en dos líneas con el final recortado en medio, marca el activo y conserva «Editar», «Quitar» con confirmación nativa y «Usar este servidor» como botón secundario; todos los botones llevan `accessibilityLabel`. Las opciones, textos y claves `bunker616.*` no cambian.
- **Login y bloqueo** (`src/features/auth/`): `LoginScreen` usa `ScreenBackground`, logotipo Anton, campos con `buttonSecondary` y borde `line`, `SegmentedControl` para la forma de entrar y `PillButton` «Conectar» (con estado de carga y `accessibilityLabel` «Conectando»). Los marcadores de posición usan `textSecondary` para leerse en claro y en oscuro. `AppLockGate` usa `PillButton` «Desbloquear».
- **Menús, hojas y avisos**: `MenuSheet` (`src/shared/components/MenuSheet.tsx`) es el menú inferior común de serie, cómic y personaje: fondo `floatingSurface` opaco, respeta los insets y lleva `ScrollView` para caber en horizontal o con letra grande; las acciones llevan `accessibilityLabel` y cierran antes de ejecutarse. `CustomListsModal` comparte el mismo aspecto con fondo opaco, `ScrollView`, `PillButton` para «Crear» y «Cerrar» y campos con `buttonSecondary`. Las confirmaciones y avisos usan `AlertDialogHost` y `showAlert` (`src/shared/components/AlertDialog.tsx`): panel inferior con superficie `floatingSurface`, esquinas de 24 arriba, título, texto desplazable y botones pastilla a lo ancho (destructivo en `danger`, cancelar secundario —blanco en claro— y la acción principal en azul). Mantiene el comportamiento de `Alert.alert`: atrás y tocar fuera descartan solo los avisos descartables, la pulsación doble no repite la acción, caben tres o más botones y el foco del lector de pantalla entra en el panel; `showAlert` encola lo que llega antes de montar el host o con otro aviso abierto, y el host está en `Providers`, por encima de las pantallas y los modales. Los diálogos propios del sistema (permisos, biometría, compartir, selector de ficheros) se quedan como están.
- **Estados**: `EmptyState` y `ErrorState` usan `textSecondary`, `PillButton` «Reintentar» y enlace «Volver»; `ErrorBoundary` usa `ScreenBackground`, `screenTitle` y `PillButton`. Las cargas usan `ActivityIndicator` con `textHighlight` y `OfflineBanner` usa `buttonPrimary` con `buttonPrimaryText`.

## Piezas comunes

- `PillButton` (`src/shared/components/PillButton.tsx`): botón pastilla de 48 alto con variantes `primary` (azul `buttonPrimary`), `contrast` (blanco/oscuro `buttonContrast`) y `secondary` (`buttonSecondary`); admite `disabled`, `loading` y `accessibilityLabel`, y es la base de los botones nuevos de Ajustes, login, avisos y estados.
- `MenuSheet` (`src/shared/components/MenuSheet.tsx`): menú inferior común con título, acciones, cierre al tocar el fondo y `ScrollView` con insets; lo usan serie, cómic y personaje.
- `AlertDialogHost` y `showAlert` (`src/shared/components/AlertDialog.tsx`): avisos y confirmaciones con la misma firma que `Alert.alert` (`title, message?, buttons?, options?`), pintados como panel inferior del rediseño; el host va en la raíz de `Providers` y `showAlert` se puede llamar desde cualquier módulo o componente.
- `CoverCard` (`src/shared/components/CoverCard.tsx`): portada con nombre, años o tomo/número, cuántos o progreso, barra blanca, visto, una sola etiqueta para novedades y bandas lisas (`stacked`) detrás en series. Debajo de «cuántos tiene» añade la línea destacada de sin leer (`colors.textHighlight`) cuando queda alguno; `progressLabel` mete el avance de la barra en la etiqueta accesible de la serie («4 de 9 leídos»). Usa `layout.coverWidth` y toda portada pasa por `CoverImage`.
- `CoverRow` y `SectionTitle`: fila horizontal de portadas con su título y los márgenes de `layout` (20, 30 y 13). En móvil las portadas miden siempre 112 (también en pantallas de 411); solo crecen en tableta, cuando `useGridColumns` da más de 3 columnas. `SectionTitle` sirve también para las rejillas y solo pone chevrón si hay un destino real.
- **Ficha de un cómic** (#117): `ComicScreen` (`src/features/comic/ComicScreen.tsx`) abre al tocar una portada o fila de cómic fuera de «Seguir leyendo» y de la tarjeta grande. Lleva portada central con barra de progreso y las de la anterior/siguiente de la serie (se desliza o se toca), cabecera con serie y tomo/número, fecha, páginas y números dentro si es un tomo, sinopsis desplegable (con la historia antes que la línea técnica de edición), botón principal de leer/seguir, marcar leído/no leído y descargar/borrar descarga; pestañas con `FichaTabs` (`Dentro` con personajes y números de `notableEntities`, `Detalles` con autores, edición y serie completa, `Guías` con el puesto y `Más así` del mismo autor), ocultando las que no tienen datos. Sin conexión usa la descarga guardada y la cola de progreso.
- `LargeCard` (470 de alto, radio 18): la portada va alineada arriba con proporción 2:3 y el texto y los dos botones van sobre un fundido que llega a negro opaco, usando en los dos temas la paleta oscura (texto claro, botón blanco con texto oscuro y secundario blanco al 10 %). Lo usa la tarjeta de Inicio (#116). `GuideCard` (188 × 106, radio 7, portada propia o tres inclinadas 12°, nombre, tipo y leídos) lo usan Inicio y Biblioteca; `CharacterCircle` (84 por defecto o 68 en ficha, con nombre) se usa en «Salen» de la ficha, en la pestaña «Personajes» de una serie y en la cabecera de la página de personaje y de autor (#121).
- **Serie nueva** (#118): `SeriesScreen` (`src/features/series/`) pinta arriba los botones redondos de volver y «más», la portada centrada con las dos bandas lisas, el título en mayúsculas, la línea de años/cuántos/leídos, los botones «Seguir leyendo» (al cómic que toca) y «Siguiendo» (el favorito de siempre) y la sinopsis recortada. Las pestañas usan `FichaTabs` (`src/shared/components/FichaTabs.tsx`, con `trailing` opcional para el cambio de cuadrícula/lista): «Tomos», «Números» o «Cómics» según lo que haya, «Personajes» solo si los cómics traen `notableEntities`, «Guías» solo si hay guías de Komga con algún cómic de la serie y «Detalles» con ficha, géneros, autores, edición y notas. La cuadrícula/listas son un `FlatList` virtualizado que se remonta al cambiar de columnas y salta al cómic actual; `CoverCard` lleva visto, progreso y «Vas por aquí» y la vista de lista conserva el botón de marcar cada cómic.
- **Personaje y autor** (#121): `EntityScreen` (`src/features/people/EntityScreen.tsx`) pinta en `ScreenBackground` los botones redondos de volver y «más», el `CharacterCircle` de 84 centrado (portada del primer cómic o la imagen elegida desde ⋯), el nombre en mayúsculas y la cuenta «Sale en N cómics · M leídos» o «Ha hecho N cómics · M leídos». Debajo salen solo si tienen datos: «Guías de lectura» (tarjetas `GuideCard`, solo en personaje), «Sus series» (fila de `CoverCard` con bandas) y «También sale en» / «Sus cómics» en la cuadrícula virtualizada `CoverGrid`, por fecha y paginada de 48 en 48. Un fallo al refrescar conserva los datos, la primera carga tiene estado de carga y error con reintento, sin conexión dice que no se pueden ver los cómics sin enseñar error, y con un Komga anterior a 1.29 o sin personajes la página queda vacía sin error. Las guías se comprueban en tandas de 4 y se guardan 5 minutos: al volver de un cómic no se repite la ronda, solo al tirar para recargar; la señal de cancelación se pasa a axios para parar al salir. Los textos y la imagen se leen en claro y oscuro, en móvil horizontal y tableta, y los botones nuevos llevan `accessibilityLabel`. La imagen elegida se guarda en `bunker616.customPeopleCovers` (`src/features/people/peopleCoverStore.ts`, en `BACKUP_KEYS`).
- Las filas del rediseño ya usan `CoverCard` y `CoverRow`; la ficha de un cómic y la de una serie usan `FichaTabs` (`src/shared/components/FichaTabs.tsx`), pieza compartida para las pestañas con subrayado de #117, #118 y #121. `comicDetail.ts` vive en `src/shared/utils/comicDetail.ts` para que lo compartan la ficha, Inicio y la serie.
- `TabPills` (`src/shared/components/TabPills.tsx`) son los apartados en pastillas desplazables en horizontal con `accessibilityState.selected`; lo usan Biblioteca y Explorar (los filtros rápidos). `CoverGrid` (`src/shared/components/CoverGrid.tsx`) es la cuadrícula/lista virtualizada con los márgenes del rediseño, que entrega a cada celda `{ cardWidth, columns, viewMode }` y se remonta al cambiar de columnas o vista; `getGridCardWidth` (`src/shared/utils/useGridColumns.ts`) calcula el ancho de cada portada. `TabPills`, `CoverGrid`, `CoverRow`, `GuideCard` y `CharacterCircle` se reutilizan en Explorar. `getSeriesReadLabel` (`src/shared/utils/coverCardData.ts`) da la línea corta «7 de 9». `useSeriesNewCounts` (`src/features/library/useSeriesNewCounts.ts`) calcula los nuevos de las series seguidas con `getRecentBooksByCreated` (`src/shared/api/komga.ts`, `GET /api/v1/books?sort=createdDate,desc` por páginas).
- Los textos salen de `getComicCoverText` / `getSeriesCoverText` y `getSeriesUnreadLabel` / `getSeriesProgressLabel` en `src/shared/utils/coverCardData.ts`, que reutilizan `comicNaming.ts`; en sin conexión, de `getOfflineRecordText`.

## Limitaciones conocidas

- El descubrimiento de Explorar (#122) agrupa como mucho 500 guías y, si la muestra de cómics se corta antes de cubrir toda la biblioteca (más de 2.000 cómics), no enseña los recuentos de personajes y autores para no dar cifras falsas. Biblioteca nueva está hecha (#120), Inicio nuevo (#116) con las secciones de `HOME_SECTIONS`, la ficha de un cómic (#117), la serie nueva (#118), las páginas de personaje y autor (#121) y el aspecto nuevo de Ajustes, login, servidores, menús, modales y avisos (#123).
- **Panel-by-panel** (una viñeta a la vez con zoom automático) no está implementado.
- **Animación de página** tipo page curl: fuera de alcance.
- No hay vista de Mac/escritorio: la app es solo móvil.
- El degradado y las fuentes solo se comprueban de verdad en un móvil Android; este servidor no tiene SDK ni emulador.
