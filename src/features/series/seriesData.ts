import { Book, ReadList } from '@shared/types/komga';
import { getComicCoverText, type CoverSeriesInput } from '@shared/utils/coverCardData';
import { getComicText, getSeriesText } from '@shared/utils/comicNaming';
import { formatFichaDate } from '@shared/utils/comicDetail';

export type SeriesStatusFilter = 'all' | 'unread' | 'inProgress' | 'read';
export type SeriesSortMode = 'number' | 'date';

export const SERIES_SORT_OPTIONS: { value: SeriesSortMode; label: string }[] = [
  { value: 'number', label: 'Por número' },
  { value: 'date', label: 'Por fecha' },
];

export const SERIES_STATUS_FILTERS: { value: SeriesStatusFilter; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'unread', label: 'Sin leer' },
  { value: 'inProgress', label: 'En progreso' },
  { value: 'read', label: 'Leídos' },
];

// Lo que toca ahora: el primer cómic empezado y sin terminar o, si no hay,
// el primer cómic sin leer. Si ya está todo leído no hay siguiente.
export function getSeriesCurrentBook(books: readonly Book[]): Book | undefined {
  return (
    books.find(book => book.readProgress && !book.readProgress.completed) ??
    books.find(book => !book.readProgress?.completed)
  );
}

// Si la serie no tiene nada leído ni empezado, el botón principal es
// «Empezar» y no se salta al primer cómic al entrar.
export function hasSeriesReadingProgress(books: readonly Book[]): boolean {
  return books.some(book => {
    const progress = book.readProgress;
    if (!progress) {
      return false;
    }
    if (progress.completed) {
      return true;
    }
    return typeof progress.page === 'number' && progress.page > 0;
  });
}

export function filterAndSortSeriesBooks(
  books: readonly Book[],
  statusFilter: SeriesStatusFilter,
  sortMode: SeriesSortMode,
): Book[] {
  const filtered = books.filter(book => {
    const progress = book.readProgress;
    switch (statusFilter) {
      case 'unread':
        return !progress;
      case 'inProgress':
        return !!progress && !progress.completed;
      case 'read':
        return !!progress?.completed;
      default:
        return true;
    }
  });
  if (sortMode === 'date') {
    return [...filtered].sort((a, b) =>
      (a.metadata.releaseDate ?? '').localeCompare(b.metadata.releaseDate ?? ''),
    );
  }
  return filtered;
}

export function getSeriesMetaLine(
  series: CoverSeriesInput,
  books?: readonly Book[] | null,
): string | undefined {
  const text = getSeriesText(series, books);
  const read =
    typeof series.booksReadCount === 'number' && Number.isFinite(series.booksReadCount)
      ? Math.max(0, Math.round(series.booksReadCount))
      : undefined;
  const parts = [
    text.years,
    text.count,
    read !== undefined ? `${read} ${read === 1 ? 'leído' : 'leídos'}` : undefined,
  ].filter((part): part is string => !!part);
  return parts.length > 0 ? parts.join(' · ') : undefined;
}

// Guías de Komga que contienen al menos un cómic de la serie. Se filtra por
// `bookIds` de la propia lista: no hace falta una petición por cómic.
export function getSeriesGuides(
  guides: readonly ReadList[] | null | undefined,
  seriesBookIds: ReadonlySet<string>,
): ReadList[] {
  if (!Array.isArray(guides) || seriesBookIds.size === 0) {
    return [];
  }
  return guides.filter(
    guide =>
      Array.isArray(guide.bookIds) &&
      guide.bookIds.some((id: string) => seriesBookIds.has(id)),
  );
}

export interface SeriesComicCardData {
  title: string;
  meta?: string;
  detail?: string;
  detailTone?: 'secondary' | 'highlight';
}

// Texto de la tarjeta de un cómic dentro de una serie: el tomo o número manda
// como nombre y debajo van el año (o los años de la serie) y el progreso.
export function getSeriesComicCardData(book: Book): SeriesComicCardData {
  const comic = getComicText(book);
  const cover = getComicCoverText(book);
  const title = comic.volumeLabel ?? comic.title;
  const meta = formatFichaDate(book.metadata?.releaseDate, true) ?? comic.years;
  return {
    title,
    ...(meta ? { meta } : {}),
    ...(cover.detail ? { detail: cover.detail } : {}),
    ...(cover.detailTone ? { detailTone: cover.detailTone } : {}),
  };
}

// Índice de fila que hay que enseñar para llegar al cómic actual en una
// cuadrícula (`columns` > 1) o en una lista.
export function getScrollTargetRowIndex(
  visibleBooks: readonly Book[],
  currentBookId: string | undefined,
  columns: number,
): number {
  if (!currentBookId) {
    return -1;
  }
  const index = visibleBooks.findIndex(book => book.id === currentBookId);
  if (index < 0) {
    return -1;
  }
  return columns > 1 ? Math.floor(index / columns) : index;
}
