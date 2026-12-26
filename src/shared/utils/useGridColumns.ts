import { useWindowDimensions } from 'react-native';

const MIN_CARD_WIDTH = 150;
const MIN_COLUMNS = 3;
const MAX_COLUMNS = 6;

export function useGridColumns(): number {
  const { width } = useWindowDimensions();
  return Math.min(MAX_COLUMNS, Math.max(MIN_COLUMNS, Math.floor(width / MIN_CARD_WIDTH)));
}

// Ancho de cada portada en una cuadrícula de `columns` columnas con los
// márgenes del rediseño. En tabletas crece con las columnas; en móvil da el
// ancho disponible de la pantalla. Lo comparten las cuadrículas (#120, #121).
export function getGridCardWidth(
  windowWidth: number,
  columns: number,
  screenPadding: number,
  coverGap: number,
): number {
  return Math.max(
    1,
    (windowWidth - screenPadding * 2 - coverGap * (columns - 1)) / columns,
  );
}
