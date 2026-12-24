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

## Accesibilidad y textos

- Todo lo que se toca lleva `accessibilityRole` y, si no tiene texto propio, `accessibilityLabel`. Los iconos pequeños, `hitSlop`.
- Textos en español, cortos y con tildes. Borrar algo pide confirmación con `Alert.alert`.
