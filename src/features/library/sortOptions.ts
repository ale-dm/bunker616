import type { SeriesSort } from '@shared/api/komga';

export interface LibrarySortOption {
  value: SeriesSort;
  label: string;
}

// Órdenes de la pestaña Series de Biblioteca; #120 los reutiliza.
export const LIBRARY_SORT_OPTIONS: LibrarySortOption[] = [
  { value: 'title', label: 'Título' },
  { value: 'recent', label: 'Llegada' },
  { value: 'readDate', label: 'Última lectura' },
  { value: 'modified', label: 'Actualizadas' },
];
