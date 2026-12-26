import { AxiosInstance } from 'axios';
import { getNextBookInReadList, getSeriesBooks } from '@shared/api/komga';
import { Book } from '@shared/types/komga';
import { GuideContext, RootStackParamList } from '@navigation/types';
import type { OfflineBookRecord } from '@features/offline/offlineStore';
import { offlineRecordToBook } from '@features/comic/offlineRecord';

export interface NextBookInput {
  api: AxiosInstance | null;
  bookId: string;
  seriesId: string;
  guide?: GuideContext;
  offline?: boolean;
  records?: readonly OfflineBookRecord[];
  // Orden de la guía si está en caché (para encadenar sin conexión).
  guideBookIds?: readonly string[];
}

function parseBookNumber(record: OfflineBookRecord): number | undefined {
  const raw = (record.number ?? '').trim().replace(',', '.');
  const match = raw.match(/-?\d+(?:\.\d+)?/);
  if (!match) {
    return undefined;
  }
  const value = Number(match[0]);
  return Number.isFinite(value) ? value : undefined;
}

function compareSeriesRecords(a: OfflineBookRecord, b: OfflineBookRecord): number {
  const numberA = parseBookNumber(a);
  const numberB = parseBookNumber(b);
  if (numberA !== undefined && numberB !== undefined && numberA !== numberB) {
    return numberA - numberB;
  }
  if (numberA !== undefined && numberB === undefined) {
    return -1;
  }
  if (numberA === undefined && numberB !== undefined) {
    return 1;
  }
  const labelA = a.number ?? a.title;
  const labelB = b.number ?? b.title;
  return labelA.localeCompare(labelB, 'es') || a.downloadedAt - b.downloadedAt;
}

// Siguiente cómic sin conexión: solo entre los descargados. Con guía manda el
// orden de la guía (si se conoce); si no, el de la serie por número.
export function findNextOfflineBook({
  records,
  bookId,
  seriesId,
  guideBookIds,
}: {
  records: readonly OfflineBookRecord[];
  bookId: string;
  seriesId: string;
  guideBookIds?: readonly string[];
}): Book | undefined {
  const byId = new Map(records.map(record => [record.bookId, record]));
  if (guideBookIds && guideBookIds.length > 0) {
    const index = guideBookIds.indexOf(bookId);
    if (index >= 0) {
      for (let nextIndex = index + 1; nextIndex < guideBookIds.length; nextIndex++) {
        const record = byId.get(guideBookIds[nextIndex]);
        if (record) {
          return offlineRecordToBook(record);
        }
      }
      return undefined;
    }
  }

  let effectiveSeriesId = seriesId;
  if (!effectiveSeriesId) {
    const current = byId.get(bookId);
    effectiveSeriesId = current?.seriesId ?? '';
  }
  if (!effectiveSeriesId) {
    return undefined;
  }
  const seriesRecords = records
    .filter(record => record.seriesId === effectiveSeriesId)
    .sort(compareSeriesRecords);
  const currentIndex = seriesRecords.findIndex(record => record.bookId === bookId);
  if (currentIndex < 0) {
    return undefined;
  }
  const next = seriesRecords[currentIndex + 1];
  return next ? offlineRecordToBook(next) : undefined;
}

async function loadOfflineRecords(): Promise<readonly OfflineBookRecord[]> {
  const { getOfflineRecords } = await import('@features/offline/offlineStore');
  return getOfflineRecords();
}

// Si el cómic se abrió desde una guía, el siguiente es el de la guía; si no,
// se mantiene el siguiente de la serie. Sin conexión sale de lo descargado.
export async function getNextBook({
  api,
  bookId,
  seriesId,
  guide,
  offline,
  records,
  guideBookIds,
}: NextBookInput): Promise<Book | undefined> {
  if (offline || !api) {
    const available = records ?? (await loadOfflineRecords());
    return findNextOfflineBook({ records: available, bookId, seriesId, guideBookIds });
  }
  if (guide) {
    return (await getNextBookInReadList(api, guide.readListId, bookId)) ?? undefined;
  }
  const page = await getSeriesBooks(api, seriesId, 0, 500);
  const index = page.content.findIndex(book => book.id === bookId);
  return index >= 0 ? page.content[index + 1] : undefined;
}

export function nextReaderParams(
  book: Book,
  guide?: GuideContext,
): RootStackParamList['Reader'] {
  return {
    bookId: book.id,
    title: book.metadata.title || book.name,
    seriesId: book.seriesId,
    ...(guide ? { guide } : {}),
  };
}
