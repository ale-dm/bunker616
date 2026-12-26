---
name: pantallas
description: Pantallas, navegación, componentes compartidos y tema de Bunker616 (React Native). Cárgala siempre que la tarea cree o cambie lo que se ve fuera del lector, añada una pantalla, una ruta, un botón, una lista, un modal o un ajuste, o revise un cambio ahí. Para el lector, carga lector; para datos y API, también datos-offline.
---

## Pantalla o ruta nueva

1. Tipo en `RootStackParamList` (`src/navigation/types.ts`) y `Stack.Screen` en `RootNavigator.tsx`. Detalle, lector y subpantallas de Ajustes van en el Stack raíz, no dentro de las pestañas.
2. Desde una pestaña hacia el Stack raíz, el tipo es un `CompositeScreenProps`, como `LibraryScreenProps`.
3. Un ajuste va en la subpantalla `Settings*` que toque, con las piezas de `settings/components/SettingsUI.tsx`. No amplíes la portada de Ajustes.
4. Actualiza el árbol de navegación de `docs/ARCHITECTURE.md`.

## Tema y componentes

- `const { colors, spacing, radii, typography } = useTheme()`. Nada de colores sueltos: la app tiene modo claro y oscuro.
- Mira antes `src/shared/components/index.ts`: `CoverImage`, `MediaCard`, `MediaRail`, `Chip`, `SegmentedControl`, `Badge`, `SectionHeader`, `EmptyState`, `ErrorState`.
- Estilos fijos en `StyleSheet.create`; en línea, solo lo que depende del tema.
- Cuadrículas con `useGridColumns()`: hay móviles y tabletas. Listas largas, con `FlatList`.
- Una función que dibuja un componente (`tabBarIcon`, `ListEmptyComponent`) no se define dentro del render si se puede sacar fuera.

## Cargar datos

- Siempre `useQuery`, con `enabled: !!api`: sin servidor activo, `api` es `null`.
- Tres estados distintos: cargando, **error** (`ErrorState` con `onRetry`) y **vacío** (`EmptyState`). Un fallo de red nunca se enseña como «no hay resultados» (#65, #66).
- Después de cambiar algo, `invalidateQueries` con la misma `queryKey`; busca dónde más se usa ese dato (Inicio, Biblioteca y Serie comparten varios).
- Con el modo sin conexión activado, la pantalla enseña lo descargado, no un error.
- **Si falla al refrescar, se queda lo que había**: enseña `data` aunque haya `isError`; el error, solo cuando no hay nada (#116).
- **Lo que se decide con dos consultas espera a que acaben las dos**, bien o mal: si no, enseña una cosa y salta a otra (#116, #142).
- **Una `queryKey`, una sola forma de pedirlo**: si pides menos elementos, usa otra clave o recortarás los datos de otra pantalla (#118).
- No copies datos del servidor a un `useState`: al volver de leer se quedan viejos (#117).

## Casos que se olvidan

Han salido en casi todas las revisiones. Comprueba los que toquen y di en la PR cuáles has mirado.

- **Textos largos**: con un nombre de serie de dos líneas o la letra al máximo, lo importante («Tomo N») sigue a la vista, en su propio `Text` (#113).
- **Móvil en horizontal y tableta**: una hoja o menú se puede desplazar entero y respeta los insets; las portadas crecen con `useGridColumns()` (#115, #119).
- **Ninguno, uno y muchos**: un apartado vacío no aparece y con uno solo no queda descolocado (#103).
- **Cancelar no cambia nada**: lo que guarda o borra va después de confirmar (#103).
- **Salir y volver**: una cuenta atrás o un temporizador se para al perder el foco. Desde el Stack se vuelve a una pestaña con `popTo`, no con `navigate`; una pestaña no lleva «Volver» (#105, #114).
- **Lo que flota** (menús, hojas) lleva fondo opaco, `colors.surface` (#114).

## Accesibilidad y textos

- Todo lo que se toca lleva `accessibilityRole` y, si no tiene texto propio, `accessibilityLabel`. Los iconos pequeños, `hitSlop`.
- Textos en español, cortos y con tildes. Borrar algo pide confirmación con `Alert.alert`.
