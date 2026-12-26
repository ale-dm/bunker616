import { seriesCoverUri } from '@features/library/coverStore';
import { bookThumbnailUrl } from '@shared/api/komga';
import { CoverRowItem } from '@shared/components';
import { Book, Series } from '@shared/types/komga';
import {
  getBookProgressRatio,
  getComicCoverText,
  getSeriesCoverText,
  getSeriesProgressLabel,
  getSeriesProgressRatio,
  getSeriesUnreadLabel,
} from '@shared/utils/coverCardData';

interface BookCoverItemOptions {
  book: Book;
  baseUrl: string;
  onPress: () => void;
  label?: string;
  detail?: string;
  detailTone?: 'secondary' | 'highlight';
}

export function makeBookCoverItem({
  book,
  baseUrl,
  onPress,
  label,
  detail,
  detailTone,
}: BookCoverItemOptions): CoverRowItem {
  const text = getComicCoverText(book);
  const title = text.title || book.metadata.title || book.name;
  return {
    id: book.id,
    ...text,
    ...(detail !== undefined ? { detail, detailTone: detailTone ?? 'secondary' } : {}),
    title,
    coverUri: bookThumbnailUrl(baseUrl, book.id),
    progress: getBookProgressRatio(book),
    read: book.readProgress?.completed === true,
    ...(label ? { label } : {}),
    onPress,
  };
}

interface SeriesCoverItemOptions {
  series: Series;
  baseUrl: string;
  onPress: () => void;
  label?: string;
}

export function makeSeriesCoverItem({
  series,
  baseUrl,
  onPress,
  label,
}: SeriesCoverItemOptions): CoverRowItem {
  const text = getSeriesCoverText(series);
  const title = text.title || series.metadata.title || series.name;
  return {
    id: series.id,
    ...text,
    title,
    coverUri: seriesCoverUri(baseUrl, series.id),
    stacked: true,
    progress: getSeriesProgressRatio(series),
    progressLabel: getSeriesProgressLabel(series),
    highlight: getSeriesUnreadLabel(series),
    ...(label ? { label } : {}),
    onPress,
  };
}
