import { Book } from '@shared/types/komga';
import type { OfflineBookRecord } from '@features/offline/offlineStore';

// Convierte una descarga antigua o nueva en un cómic mínimo para la ficha
// sin conexión. Los campos que falten se omiten.
export function offlineRecordToBook(record: OfflineBookRecord): Book {
  const numericNumber = Number(record.number);
  return {
    id: record.bookId,
    seriesId: record.seriesId ?? '',
    libraryId: '',
    name: record.title,
    number: Number.isFinite(numericNumber) && numericNumber > 0 ? numericNumber : 1,
    oneshot: record.oneshot,
    media: {
      status: 'READY',
      pagesCount: record.pages.length,
    },
    metadata: {
      title: record.title,
      number: record.number ?? '',
      tags: record.tags ?? [],
    },
    ...(record.seriesTitle ? { seriesTitle: record.seriesTitle } : {}),
  };
}
