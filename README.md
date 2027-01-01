# Bunker616

Lector de cómics/manga para servidores [Komga](https://komga.org), hecho con React Native (CLI, sin Expo). La interfaz está inspirada en [Panels](https://www.panels.app/) y en la Home de Marvel Unlimited (ver [`docs/DESIGN.md`](docs/DESIGN.md)).

## Funcionalidad

### Servidores y sesión

- Varios servidores Komga: añadir, editar, cambiar el activo y quitar.
- Dirección alternativa opcional por servidor (casa y fuera): se comprueba la salud de las dos y que son del mismo usuario de Komga, y si la principal no responde la app usa la otra sola sin duplicar el servidor; con las dos disponibles gana la principal y sin alternativa todo funciona como antes.
- Login con URL + email + contraseña (HTTP Basic) o solo URL + clave de API de Komga (`X-API-Key`, desde Komga 1.20); al editar se puede cambiar de una forma a otra sin conservar el secreto anterior.
- Credenciales y claves guardadas solo con `react-native-keychain` (nunca en copias, cachés ni errores) y bloqueo opcional con biometría.
- Detección de servidor caído y paso automático al modo sin conexión para leer solo lo descargado, con ajuste en Ajustes → Sin conexión; el modo activado a mano manda y no se desactiva solo.

### Inicio

- Cabecera con el logotipo BUNKER616 y, debajo, una tarjeta grande con lo último leído (o lo que toca después si no hay nada en curso): «Seguir leyendo» abre el lector y «Ver ficha» la ficha del cómic.
- **Seguir leyendo** junta lo que está a medias y lo que toca después de lo terminado (etiqueta «Siguiente»), sin repetir el cómic de la tarjeta.
- **Novedades en lo que sigues** (series favoritas con números nuevos), **Guías de lectura** (primero las más recientes; en Inicio, como mucho 10 y el título lleva a todas), **Sigue con…** (la guía a medias de lo último leído, con «Vas por aquí» y la posición), **Más de…** (otras series del autor de lo último leído) y **Recién llegadas a tu Komga** en fila horizontal.
- Las secciones sin datos no aparecen; lo que lleva más de 60 días sin tocarse no ocupa la tarjeta ni los primeros puestos, pero sigue al final de «Seguir leyendo»; las que fallan no tapan a las demás y no desaparecen mientras recargan.
- Sin conexión se muestran los números descargados.
- Avisos locales de números nuevos de tus favoritos al abrir la app.

### Explorar

- Buscador de personajes, series, cómics, guías y autores con resultados agrupados por tipo; cada uno abre su página. Espera antes de buscar, no enseña resultados de la búsqueda anterior y guarda las búsquedas recientes en el móvil.
- Filtros rápidos **Sin empezar**, **A medias** y **Descargado**; con un filtro activo se muestran solo series y cómics que correspondan. «Descargado» busca solo en las descargas del móvil sin pedir al servidor, y sin escribir enseña todas. Sin conexión busca solo entre los números descargados.
- Sin escribir nada propone **personajes** con más cómics, **guías de lectura por tipo** (eventos, personajes, épocas y etapas) y **autores** con más cómics, sin enseñar bloques vacíos. Los recuentos de personajes y autores salen de una muestra acotada del servidor; si no cubre toda la biblioteca no se muestran los números (ni en el lector de pantalla), aunque se conserva el orden. Un fallo de red deja reintentar y no se confunde con «sin resultados».

### Ficha de un cómic

- Tocar cualquier portada o fila de un cómic (fuera de «Sigue leyendo», que abre el lector) abre su ficha: portada con progreso y la anterior/siguiente de la serie deslizando o tocando, título, fecha, páginas, sinopsis desplegable, «Seguir por la página N», marcar leído/no leído y descargar o borrar la descarga.
- Pestañas **Detalles** (autores, edición y serie completa), **Guías** (en cuáles está y su puesto), **Más así** (del mismo autor) y, en un tomo, **Dentro** (personajes y números que contiene); las que no tienen datos no aparecen. Los personajes de «Salen» y los autores llevan a sus páginas.
- Sin conexión funciona con el cómic descargado (leer, progreso pendiente y borrar descarga).

### Biblioteca

- Arriba «Biblioteca» y cuatro apartados en pastillas desplazables en horizontal: **Series**, **Guías**, **Colecciones** y **Descargas**. Cada apartado recuerda su sitio al cambiar o volver atrás.
- **Series**: recuento y orden que cambia al tocarlo (título, llegada, última lectura o actualizadas), filtro por nombre, filtros por biblioteca y por lectura, favoritas, vista de cuadrícula o lista y cuadrícula virtualizada con bandas de serie, nombre, «7 de 9» leídos y la etiqueta «2 nuevos» / «1 nuevo» en las series que sigues. En móvil tres columnas y en tableta crece hasta seis.
- **Guías de lectura** y **colecciones** de Komga (solo lectura): una guía muestra su progreso, «Seguir por el N» y los cómics en orden para leer sagas; las colecciones agrupan series. Las vacías no aparecen y los errores dejan reintentar.
- **Mis listas** personalizadas, que viven solo en el móvil y comparten sitio con las guías.
- **Descargas** por número para leer sin conexión. Con el modo sin conexión activo, Biblioteca abre Descargas y los demás apartados lo explican; Guías conserva «Mis listas».
- Portadas personalizadas por serie; filtros, favoritas y vista de cuadrícula o lista se conservan entre aperturas.

### Series

- Ficha nueva con portada centrada y bandas, título, años, cuántos tiene y cuántos leídos, «Seguir leyendo» al cómic que toca y «Siguiendo» (el favorito de siempre).
- Pestañas «Tomos», «Números» o «Cómics» según lo que haya, «Personajes» (solo si Komga tiene `notableEntities` en sus cómics), «Guías» (solo si Komga tiene guías con algún cómic de la serie) y «Detalles», con cuadrícula o lista; en la cuadrícula cada cómic lleva visto, progreso y «Vas por aquí» en el actual, y en una serie larga se salta a él al entrar. Los personajes y autores abren sus páginas.
- Ordenar por número o fecha, filtrar por estado, notas propias, sinopsis, géneros y autores; compartir, añadir a lista, cambiar o quitar la portada propia, marcar la serie como leída o sin leer y descargar la serie completa (o cancelar la descarga).
- Descargas automáticas por serie: mantiene descargados los siguientes números sin leer tras el último leído o en curso y borra solo los ya leídos que descargó ella, conservando el último leído.
- Sin conexión se muestran los números descargados de la serie.

### Personajes y autores

- La página de un personaje o de un autor reúne todos sus cómics, de cualquier serie, ordenados por fecha: imagen circular (la portada de su primer cómic o una elegida desde ⋯), nombre, «Sale en N cómics · M leídos» / «Ha hecho N cómics · M leídos», guías de lectura (solo en personajes), sus series y «También sale en» / «Sus cómics».
- Los cómics cargan por partes al desplazar; si falla la primera carga deja reintentar, si falla al refrescar se quedan los que había y sin conexión explica que no se pueden ver (sin error). Con un Komga anterior a 1.29 o sin personajes apuntados no aparece nada de personajes y no da error; cuando el autor tiene varios papeles sale una sola vez.
- La imagen elegida se guarda en el móvil en `bunker616.customPeopleCovers` y entra en la copia de seguridad.

### Lector

- Modo **paginado** o **webtoon** (scroll vertical continuo).
- Dirección occidental o **manga RTL**, una, dos o **automático** páginas (una en vertical y dos en horizontal al girar, sin bloquear la orientación) y división de páginas dobles (con bloqueo horizontal en el modo manual de dos páginas).
- Zoom con pinch y doble toque, desplazamiento con la imagen ampliada.
- Toque en los bordes para pasar página (normal, invertido o avanzar con ambos bordes) y en el centro para mostrar/ocultar controles.
- Controles superpuestos con volver, título, ajuste de página y «más» arriba; barra de progreso con salto directo y vista previa de la página, cuadrícula de miniaturas, contador, tiempo restante y anterior/siguiente abajo (en manga RTL la barra y las flechas se invierten). El marcador y «Ajustes de lectura» están en «más».
- Precarga de páginas.
- Ajuste «Recortar márgenes», apagado por defecto: quita los bordes lisos y uniformes de páginas escaneadas (blancos o negros) para que la viñeta se vea más grande en paginado y webtoon, con o sin conexión, sin tocar la imagen original (guardar en la galería guarda la página original), y deja enteras las páginas dudosas.
- Marcadores, guardar página en la galería, fondo de lectura (negro, sepia, blanco o dinámico del color de la página), brillo, atenuación nocturna y modo incógnito.
- Ajustes de lectura guardables por serie o por biblioteca.
- Pantalla de fin tras la última página con «Nº 4 terminado» o «Tomo 2 terminado», la tarjeta grande del siguiente cómic (portada, páginas, si está descargado, «Leer el nº 4» y «Ver serie») y «O cambia de historia» con lo que está a medias; en el último lo dice y propone otra lectura. Funciona también sin conexión con lo descargado y en webtoon.
- Auto-siguiente número con cuenta atrás de 5 s (se puede cancelar y se para al volver atrás) y paso de página con los botones de volumen. Si el cómic se abrió desde una guía, el siguiente es el de la guía.
- Lectura sin conexión y cola de progreso pendiente que se sincroniza al volver la red.

### Ajustes

- Tema del sistema, claro u oscuro y dirección de lectura por defecto.
- Estadísticas: páginas hoy, racha, últimos 7 días y sesiones de lectura.
- Exportar e importar copia de seguridad de ajustes, marcadores, favoritos, listas, notas e imágenes elegidas de personajes y autores.
- Gestión de descargas, descarga automática (cuántos números y solo wifi), cambio automático al modo sin conexión, caché de imágenes (cuánto ocupa y borrarla con confirmación sin tocar las descargas), caché de precarga y servidores.

## Stack

- React Native CLI (bare, TypeScript)
- `@react-navigation/native` + `native-stack` + `bottom-tabs`
- `@tanstack/react-query` para fetching/cache
- `axios` como cliente HTTP
- `react-native-gesture-handler` + `react-native-reanimated` para el zoom del lector
- `react-native-pager-view` para el paginado
- `react-native-keychain` para guardar credenciales de forma segura
- `babel-plugin-module-resolver` para los alias de imports (`@app`, `@navigation`, `@features`, `@shared`)

## Estructura

Arquitectura feature-based + capa compartida — detalle completo en [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md):

```
src/
  app/          Providers.tsx (composición de providers)
  navigation/   RootNavigator + tipos de rutas
  features/     auth, home, library, series, reader, search, collections,
                settings, offline, sync, history, notifications, network
  shared/       api, components, native, theme, types, utils
```

## Requisitos para ejecutar

- Node 22.11+ (ver `engines` en `package.json`), un JDK 17/21 y Android Studio (SDK + emulador o un dispositivo) para Android.
- Para iOS: un Mac con Xcode (este proyecto no se puede compilar para iOS desde Linux/Windows).

## Primeros pasos

```bash
npm install

# Calidad: tipos, lint y tests
npm run check

# Android (con un emulador corriendo o un dispositivo conectado)
npx react-native run-android

# iOS (solo en macOS)
cd ios && pod install && cd ..
npx react-native run-ios
```

## CI y releases (GitHub Actions)

- **`.github/workflows/ci.yml`** ejecuta typecheck, lint y tests en cada push o PR a `main` y `developer`.
- **`.github/workflows/release.yml`** compila el APK release (`arm64-v8a`, minificado con R8) al pushear un tag `vX.Y.Z` y lo adjunta a un GitHub Release con notas generadas automáticamente:

```bash
git tag v0.6.0
git push origin v0.6.0
```

También se puede lanzar manualmente desde la pestaña Actions (`workflow_dispatch`) sin crear un tag; en ese caso el APK queda como artefacto del run, sin adjuntarse a ningún Release.

La firma usa la keystore de debug incluida en el repo (`android/app/debug.keystore`), así que Android seguirá avisando de "desarrollador no verificado" al instalar — es el mismo APK que si lo compilaras en local, solo que generado en CI.

## Notas sobre la API de Komga

La app manda la autenticación en cada petición (no usa sesión/cookie): con usuario y contraseña envía `Authorization: Basic`, y con clave de API envía `X-API-Key` (soportado por Komga desde la 1.20; la app no crea la clave a partir de la contraseña, se pega la que genera Komga). Si tu servidor usa HTTP (no HTTPS) en tu red local, está habilitado el tráfico "cleartext" en Android para que funcione sin configuración adicional. Con dos direcciones, antes de mandar credenciales a una se comprueba sin autenticación `GET /actuator/health` de Komga (cualquier JSON de salud con `status` de texto, también 503 `DOWN`) y luego que el usuario coincide; al guardar se exige lo mismo que en marcha.

Si tu versión de Komga cambia algún endpoint (p. ej. `/api/v2/users/me`), ajusta `src/shared/api/komga.ts`.

## Contribuir

- `main`: lo publicado; cada versión se etiqueta aquí.
- `developer`: rama de trabajo; las PR van a esta.

Ramas, PR, pruebas y versiones, en [`CONTRIBUTING.md`](CONTRIBUTING.md). Instrucciones para agentes, en [`AGENTS.md`](AGENTS.md).
