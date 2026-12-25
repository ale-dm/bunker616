import {
  BookTextInput,
  ComicTextOptions,
  getComicText,
  getSeriesText,
  SeriesTextInput,
} from './comicNaming';

export type CoverDetailTone = 'secondary' | 'highlight';

export interface CoverTextData {
  title: string;
  meta?: string;
  detail?: string;
  detailTone?: CoverDetailTone;
}

export interface CoverSeriesInput extends SeriesTextInput {
  booksCount?: number | null;
  booksReadCount?: number | null;
  booksUnreadCount?: number | null;
  booksInProgressCount?: number | null;
}

// Convierte la salida de comicNaming en las tres líneas de la portada. Así
// las pantallas no rehacen las reglas de «Tomo N», «Nº N», años o cuántos.
export function getComicCoverText(book: BookTextInput, options?: ComicTextOptions): CoverTextData {
  const text = getComicText(book, options);
  const title = text.seriesName || text.title;
  const meta = text.volumeLabel ?? text.years;
  if (book.readProgress?.completed === true) {
    return { title, ...(meta ? { meta } : {}) };
  }
  if (text.progress) {
    return {
      title,
      ...(meta ? { meta } : {}),
      detail: text.progress,
    };
  }
  if (!book.readProgress) {
    return {
      title,
      ...(meta ? { meta } : {}),
      detail: 'Sin leer',
      detailTone: 'highlight',
    };
  }
  return { title, ...(meta ? { meta } : {}) };
}

export function getSeriesCoverText(
  series: CoverSeriesInput,
  books?: readonly BookTextInput[] | null,
): CoverTextData {
  const text = getSeriesText(series, books);
  return {
    title: text.name,
    ...(text.years ? { meta: text.years } : {}),
    ...(text.count ? { detail: text.count } : {}),
  };
}

export function getBookProgressRatio(book: BookTextInput): number | undefined {
  const total = book.media?.pagesCount ?? book.pagesCount;
  const progress = book.readProgress;
  if (!progress || typeof total !== 'number' || !Number.isFinite(total) || total <= 0) {
    return undefined;
  }
  if (progress.completed === true) {
    return 1;
  }
  const page =
    typeof progress.page === 'number' && Number.isFinite(progress.page) ? progress.page : 0;
  return Math.min(1, Math.max(0, page / total));
}

export function getSeriesProgressRatio(series: CoverSeriesInput): number | undefined {
  const total = series.booksCount;
  if (typeof total !== 'number' || !Number.isFinite(total) || total <= 0) {
    return undefined;
  }
  const read =
    typeof series.booksReadCount === 'number' && Number.isFinite(series.booksReadCount)
      ? series.booksReadCount
      : 0;
  return Math.min(1, Math.max(0, read / total));
}

export function getSeriesUnreadLabel(series: CoverSeriesInput): string | undefined {
  const unread = series.booksUnreadCount ?? 0;
  return unread > 0 ? `${unread} sin leer` : undefined;
}

export function getSeriesProgressLabel(series: CoverSeriesInput): string | undefined {
  const total = series.booksCount;
  if (typeof total !== 'number' || !Number.isFinite(total) || total <= 0) {
    return undefined;
  }
  const read =
    typeof series.booksReadCount === 'number' && Number.isFinite(series.booksReadCount)
      ? Math.min(total, Math.max(0, series.booksReadCount))
      : 0;
  return `${read} de ${total} ${total === 1 ? 'leído' : 'leídos'}`;
}

// Línea corta de la cuadrícula: «7 de 9» (leídos de total), sin «leídos».
export function getSeriesReadLabel(series: CoverSeriesInput): string | undefined {
  const total = series.booksCount;
  if (typeof total !== 'number' || !Number.isFinite(total) || total <= 0) {
    return undefined;
  }
  const read =
    typeof series.booksReadCount === 'number' && Number.isFinite(series.booksReadCount)
      ? Math.min(total, Math.max(0, series.booksReadCount))
      : 0;
  return `${read} de ${total}`;
}
