import { CoverRowItem } from '@shared/components';
import { bookThumbnailUrl } from '@shared/api/komga';
import { Book, Series } from '@shared/types/komga';
import { ComicText, getComicText } from '@shared/utils/comicNaming';
import { getBookProgressRatio, getComicCoverText } from '@shared/utils/coverCardData';
import { localPageUri } from '@features/offline/offlineStore';
import type { OfflineBookRecord } from '@features/offline/offlineStore';

export interface EndNextBookInfo {
  book: Book;
  title: string;
  badge?: string;
  subtitle?: string;
  coverUri: string;
  readLabel: string;
  seriesTitle: string;
}

export function getFinishedLabel(text: Pick<ComicText, 'volumeLabel'>): string {
  return text.volumeLabel ? `${text.volumeLabel} terminado` : 'Terminado';
}

export function getNextReadLabel(volumeLabel?: string): string {
  if (!volumeLabel) {
    return 'Leer';
  }
  const match = volumeLabel.match(/^(Tomo|Nº)\s+(.+)$/);
  if (!match) {
    return 'Leer';
  }
  const kind = match[1] === 'Tomo' ? 'el tomo' : 'el nº';
  return `Leer ${kind} ${match[2]}`;
}

export function getPagesLabel(pageCount?: number): string | undefined {
  if (typeof pageCount !== 'number' || !Number.isFinite(pageCount) || pageCount <= 0) {
    return undefined;
  }
  const count = Math.round(pageCount);
  return `${count} ${count === 1 ? 'página' : 'páginas'}`;
}

export function getNextBookSubtitle(downloaded: boolean, pageCount?: number): string | undefined {
  const pages = getPagesLabel(pageCount);
  const parts = [downloaded ? 'Ya está descargado' : undefined, pages].filter(
    (part): part is string => !!part,
  );
  return parts.length > 0 ? parts.join(' · ') : undefined;
}

export function buildNextBookInfo({
  book,
  series,
  downloaded,
  record,
  baseUrl,
}: {
  book: Book;
  series?: Series | null;
  downloaded: boolean;
  record?: OfflineBookRecord;
  baseUrl: string;
}): EndNextBookInfo {
  const text = getComicText(book, {
    series: series && series.id === book.seriesId ? series : undefined,
  });
  const title = text.seriesName || text.title || book.metadata.title || book.name;
  const pageCount = book.media?.pagesCount ?? record?.pages.length;
  const coverUri =
    record && record.pages[0]
      ? localPageUri(record.bookId, record.pages[0])
      : baseUrl
        ? bookThumbnailUrl(baseUrl, book.id)
        : '';
  return {
    book,
    title,
    ...(text.volumeLabel ? { badge: text.volumeLabel } : {}),
    ...(getNextBookSubtitle(downloaded, pageCount)
      ? { subtitle: getNextBookSubtitle(downloaded, pageCount) }
      : {}),
    coverUri,
    readLabel: getNextReadLabel(text.volumeLabel),
    seriesTitle: text.seriesName || book.seriesTitle || book.metadata.title || book.name,
  };
}

export function makeInProgressCoverItem({
  book,
  record,
  baseUrl,
  onPress,
}: {
  book: Book;
  record?: OfflineBookRecord;
  baseUrl: string;
  onPress: () => void;
}): CoverRowItem {
  const text = getComicCoverText(book);
  const title = text.title || book.metadata.title || book.name;
  const coverUri =
    record && record.pages[0]
      ? localPageUri(record.bookId, record.pages[0])
      : baseUrl
        ? bookThumbnailUrl(baseUrl, book.id)
        : '';
  return {
    id: book.id,
    ...text,
    title,
    coverUri,
    progress: getBookProgressRatio(book),
    read: book.readProgress?.completed === true,
    onPress,
  };
}
