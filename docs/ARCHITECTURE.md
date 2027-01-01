# Arquitectura

Bunker616 sigue una estructura **híbrida feature-based**: cada pantalla/flujo vive
en su propia carpeta bajo `src/features/`, y todo lo que es realmente
transversal (API, tipos, componentes genéricos, theming, utilidades) vive en
`src/shared/`. Es el enfoque que recomienda la mayoría de guías de arquitectura
de React Native actuales para apps de tamaño pequeño-mediano: ni todo en
`components/screens/` plano (no escala), ni un monorepo con Nx/Turborepo
(sobra para este tamaño de app).

```
src/
  app/
    Providers.tsx       # composición de providers (gestos, safe area, theme,
                         # react-query, auth) — mantiene App.tsx trivial
  navigation/
    RootNavigator.tsx   # Stack raíz (Tabs / detalle / lector / buscador)
    Tabs.tsx            # barra inferior de cuatro pestañas y su fondo opaco
    TabIcon.tsx         # iconos de la barra inferior, sin librerías externas
    types.ts            # tipos de params de cada navigator
  features/
    auth/               # login (usuario/contraseña o clave de API), sesión multi-servidor con dirección alternativa, Keychain, bloqueo biométrico
    home/               # Inicio: tarjeta, seguir leyendo, novedades, guías, autor y recientes
    library/            # biblioteca, grid/lista, filtros, favoritos, listas, descargas
    guides/             # guías de lectura de Komga (listas de lectura)
    collections/        # colecciones de Komga y sus series
    comic/              # ficha de un cómic: portada, acciones, pestañas
    series/             # detalle de serie, notas, acciones sobre la serie
    people/             # página de personaje y de autor, imagen elegida
    reader/             # lector paginado/webtoon, zoom, ajustes, progreso
    search/             # Explorar: descubrimiento, búsqueda global e historial
    offline/            # descargas, almacenamiento local y modo sin conexión
    sync/               # cola de progreso pendiente de sincronizar
    history/            # estadísticas y registro de lectura
    notifications/      # avisos de números nuevos
    network/            # estado del servidor activo, sondeo y elección entre direcciones del mismo servidor
    settings/           # ajustes, copia de seguridad y gestión de servidores
  shared/
    api/                 # cliente axios + llamadas REST a Komga
    components/          # UI genérica reutilizable (CoverImage, CoverCard,
                         # CoverRow, LargeCard, GuideCard, CharacterCircle,
                         # FichaTabs, ScreenBackground, ...)
    native/              # puentes nativos opcionales (notificaciones, compartir)
    theme/               # paleta, tipografía Geist/Anton, medidas y ThemeProvider
                         # (ver docs/DESIGN.md)
    types/               # tipos de las entidades de Komga
    utils/               # utilidades sin dependencias de UI (base64, ...)
```

## Reglas que se siguen

1. **Las pantallas de un feature no se importan desde otro feature.** Compartir
   `useAuth`, stores locales (`favorites`, `offlineStore`, `readerPrefs`…) o un
   hook estable entre features es aceptable; lo que se evita es que un feature
   dependa de la pantalla o del flujo de navegación de otro. Si una pieza es UI
   reutilizable, se sube a `shared/`.
2. **La lógica de negocio vive en hooks, no en componentes.** Por ejemplo,
   `features/reader/hooks/useReaderProgress.ts` encapsula la mutación de
   progreso de lectura; `ReaderScreen` solo la consume. Esto hace la lógica
   testeable sin montar la UI.
3. **Algo pasa a `shared/` solo cuando lo usan 2+ features.** `CoverImage` lo
   usan `library` y `series`, así que vive en `shared/components`. Evita
   mover cosas "por si acaso" — eso es decision fatigue sin beneficio real.
4. **Alias de imports** (`@app`, `@navigation`, `@features`, `@shared`,
   configurados en `tsconfig.json` + `babel.config.js` vía
   `babel-plugin-module-resolver`) en vez de rutas relativas largas
   (`../../../shared/api/client`). Dentro de un mismo módulo (p. ej. entre
   `shared/api/client.ts` y `shared/types/komga.ts`) se mantienen las rutas
   relativas, ya que son vecinos directos.
5. **Tipos de navegación compuestos cuando hace falta.** `LibraryScreen` vive
   dentro de un `Tab.Navigator`, pero necesita navegar a `Series`, que vive un
   nivel arriba en el `Stack.Navigator` raíz. Para eso existe
   `LibraryScreenProps` en `navigation/types.ts`, combinando
   `BottomTabScreenProps` + `NativeStackScreenProps` con `CompositeScreenProps`
   de `@react-navigation/native`.

## Por qué no se usó Atomic Design ni Clean Architecture

Ambos son razonables para proyectos más grandes o con equipos más numerosos,
pero añaden capas (`atoms/molecules/organisms`, `domain/usecases/repositories`)
que no aportan nada en una app de este tamaño con un único desarrollador y un
dominio simple (un cliente REST + un lector). La regla de "sube a `shared/`
solo cuando lo usen 2+ sitios" ya evita la duplicación sin la ceremonia extra.

## Navegación

```
RootNavigator (Stack)
 ├─ Tabs (Bottom Tabs, barra opaca con degradado o blanca con línea)
 │   ├─ HomeTab    → HomeScreen
 │   ├─ ExploreTab → ExploreScreen
 │   ├─ LibraryTab → LibraryScreen
 │   └─ SettingsTab → SettingsScreen
 ├─ Search     (la misma Explorar desde el Stack, con «Volver» y foco; Inicio ya no lleva botón Buscar)
 ├─ AddServer  (añadir/editar servidor)
 ├─ SettingsServers / SettingsReading / SettingsAppearance / SettingsOffline
 │           / SettingsData / SettingsSecurity / SettingsAbout (subpantallas)
 ├─ Series     (push desde Home/Library/Colección)
 ├─ Comic      (push desde Home/Library/Serie/Guía/Descargas, ficha de un cómic)
 ├─ Guide      (push desde Home/Library, una guía de lectura)
 ├─ Collection (push desde Library, una colección de Komga)
 ├─ Character  (personaje, equipo o lugar: desde ficha, serie o Explorar)
 ├─ Author     (autor: desde ficha, serie o Explorar)
 └─ Reader     (push desde Home/Serie/Guía/Comic, pantalla completa)
```

`Series`, `Comic`, `Guide`, `Collection`, `Character`, `Author` y `Reader` viven en el Stack raíz, no dentro de los Tabs, para que
ocupen toda la pantalla (sin la barra de tabs) y se abran con la animación de
"push" nativa habitual al entrar a un detalle o al lector.
