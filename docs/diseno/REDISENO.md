# Rediseño de la app

Referencia para las issues del rediseño (#125 lleva el orden). Lo que hay hoy en la app está en [DESIGN.md](../DESIGN.md); cada issue pasa allí lo que deje hecho.

Decidido el 2026-12-23: fondo negro que baja a azul, una tarjeta grande arriba y filas de portadas iguales con tres líneas de texto. Las portadas y los nombres de las imágenes son inventados.

## Colores y letra

Van en `src/shared/theme/`, nunca sueltos en una pantalla.

| Uso | Oscuro | Claro |
|---|---|---|
| Fondo | degradado vertical fijo: `#000` 30 %, `#030718` 48 %, `#0A1238` 66 %, `#161F63` 82 %, `#283DBA` 100 % | `#FFFFFF` liso |
| Texto | `#F6F6F7` | `#0B0F24` |
| Texto secundario | `#C2C5D4` | `#4D5268` |
| Texto destacado («4 sin leer») | `#C0C8FF` | `#2F45E0` |
| Botón principal de una ficha | `#3A53FF`, texto blanco | igual |
| Botón blanco | `#F2F2F5`, texto `#0A0A0C` | `#0B0F24`, texto blanco |
| Botón secundario y chips | blanco al 10 % | `#EEF0FA` |
| Líneas | blanco al 14 % | `#D9DCEA` |
| Etiqueta sobre la portada | degradado horizontal `#6A35EE` → `#2F5FFF`, texto blanco | igual |
| Barra inferior | degradado `#141D68` → `#283DBA`, opaca | `#FFFFFF` con línea arriba |

El gris y el azul claro son algo más claros que en las imágenes para que se lean bien sobre la parte azul (contraste de 4,5 o más).

El degradado no se mueve al desplazar: el contenido pasa por encima. React Native 0.87 ya admite `backgroundImage: 'linear-gradient(...)'`, así que no hace falta otra librería; hay que comprobarlo en el móvil.

Letra **Geist** (400, 500 y 600) en todo y **Anton** solo en el logotipo. Las dos son libres (OFL) y van dentro de la app con su licencia.

| Texto | Tamaño y peso |
|---|---|
| Título de pantalla | 28, 600 |
| Título de serie, cómic o personaje | 23–26, 600, mayúsculas, centrado |
| Título de sección | 19, 600 |
| Botón | 15–16, 600 |
| Cuerpo | 15, 400 |
| Nombre bajo la portada | 13, 500, mayúsculas, dos líneas como mucho |
| Líneas bajo el nombre | 13, 400 |

## Piezas

- **Márgenes**: 20 a los lados; 30 antes de cada sección y 13 entre su título y las portadas.
- **Portada en una fila**: 112 de ancho, proporción 2:3, esquinas de 6, separación de 8. En tabletas crece como la cuadrícula de `useGridColumns`.
- **Debajo de la portada**, tres líneas: nombre de la serie; tomo o número, o los años si es una serie; y el progreso o los sin leer.
- **Serie**: dos bandas de color asoman 4 y 7 por arriba. Son color liso: ya no se piden las portadas siguientes al servidor.
- **Progreso**: barra blanca de 5 dentro de la portada, abajo.
- **Leído**: la portada oscurecida con una marca de visto.
- **Etiqueta**: abajo a la izquierda de la portada. Solo una: «Vas por aquí», «Siguiente», «Serie nueva», «2 nuevos»…
- **Tarjeta grande**: márgenes de 20, 470 de alto, esquinas de 18. La portada llena la tarjeta, alineada arriba, y se funde a negro donde van el texto y los dos botones.
- **Tarjeta de guía**: 188 × 106, esquinas de 7. Usa la portada propia de la lista o, si no tiene, tres portadas de sus cómics inclinadas 12°. Debajo: nombre, tipo y «12 de 46 leídos».
- **Botones**: pastilla de 48–50 de alto. Los redondos de volver y «más», de 44.
- **Personaje**: círculo de 84 (68 dentro de una ficha) con el nombre debajo.

## Cómo se nombra un cómic

- **Tomo o número**: manda la etiqueta `tomo` o `grapa` de Komga; si no hay, es tomo a partir de 81 páginas. Se escribe «Tomo 2» o «Nº 4». Un número suelto (`oneshot`) no lleva nada.
- **Serie**: se quitan los años que van entre paréntesis al final, «La Zarpa (2012-2019)» → «La Zarpa», y se enseñan aparte: «2012 – 2019». `(2024-Actual)` se escribe «2024 – hoy».
- **Cuántos tiene**: «6 tomos» o «9 números» si se sabe por las etiquetas (`booksMetadata.tags`) o porque los cómics ya están cargados; si no, «6 cómics». No se hace una petición por serie solo para esto.
- **Progreso**: en un tomo, porcentaje («62 %»); en un número, «Quedan 8 págs.».
- **Sinopsis**: si el primer párrafo solo dice la edición o lo que contiene, se enseña primero la historia y ese párrafo va a «Detalles».

## Datos de Komga

- Las listas de lectura se llaman **«Guías»** en la app. Su tipo (evento, personaje, época, etapa) sale del principio del nombre; si no se reconoce, no se pone.
- Personajes, equipos, lugares y demás vienen en `metadata.notableEntities` de cada cómic, como `{ kind, name }` (Komga 1.29 o posterior). Tipos: `character`, `team` y `location`, que son los que rellena Komga desde ComicInfo, y además `event`, `issue` (números que contiene un tomo, como «Serie Vol 4 #1»), `arc` (arcos argumentales) y `debut` (personajes que aparecen por primera vez en ese cómic).
- `metadata.links` puede traer enlaces a fichas externas, y `metadata.alternateTitles` de una serie, el título original con la etiqueta «Original».
- Muchos servidores no tendrán nada de eso. **Lo que falta no se enseña**: ni secciones vacías ni pestañas vacías.

## Pantallas

| Pantalla | Imagen |
|---|---|
| Inicio, de arriba abajo | ![Inicio](pantallas/inicio.webp) |
| Ficha de un número y de un tomo | ![Ficha](pantallas/ficha.webp) |
| Serie de números y de tomos | ![Serie](pantallas/serie.webp) |
| Guía de lectura | ![Guía](pantallas/guia.webp) |
| Biblioteca | ![Biblioteca](pantallas/biblioteca.webp) |
| Explorar | ![Explorar](pantallas/explorar.webp) |
| Personaje | ![Personaje](pantallas/personaje.webp) |
| Lector y final | ![Lector](pantallas/lector.webp) |
