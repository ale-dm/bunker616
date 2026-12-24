import { Book } from '@shared/types/komga';
import type { PendingProgress } from '@features/sync/progressQueue';
import { offlineRecordToBook } from '@features/comic/offlineRecord';
import type { OfflineBookRecord } from './offlineStore';

// Lo que está a medias sin conexión: descargas con progreso pendiente sin
// terminar y, si no hay nada en la cola, lo que quedó en curso en el servidor
// (la caché de Inicio), siempre que el cómic esté descargado. La cola manda
// sobre la caché y lo terminado no sale.
export function getOfflineBooksInProgress(
  records: readonly OfflineBookRecord[],
  pending: Record<string, PendingProgress>,
  excludeBookId?: string,
  cachedInProgress?: readonly Book[],
): Book[] {
  const recordById = new Map(records.map(record => [record.bookId, record]));
  const fromQueue: { record: OfflineBookRecord; progress: PendingProgress }[] = [];
  const handledIds = new Set<string>();

  for (const record of records) {
    if (record.bookId === excludeBookId) {
      continue;
    }
    const progress = pending[record.bookId];
    if (!progress) {
      continue;
    }
    handledIds.add(record.bookId);
    if (progress.completed || progress.page <= 0) {
      continue;
    }
    fromQueue.push({ record, progress });
  }

  const queueBooks = fromQueue
    .sort((a, b) => b.record.downloadedAt - a.record.downloadedAt)
    .map(({ record, progress }) => ({
      ...offlineRecordToBook(record),
      readProgress: { page: progress.page, completed: false },
    }));
  if (!cachedInProgress || cachedInProgress.length === 0) {
    return queueBooks;
  }

  const cachedBooks: Book[] = [];
  for (const book of cachedInProgress) {
    if (
      book.id === excludeBookId ||
      handledIds.has(book.id) ||
      pending[book.id] ||
      !recordById.has(book.id)
    ) {
      continue;
    }
    handledIds.add(book.id);
    const progress = book.readProgress;
    if (!progress || progress.completed || progress.page <= 0) {
      continue;
    }
    cachedBooks.push(book);
  }
  return [...queueBooks, ...cachedBooks];
}
