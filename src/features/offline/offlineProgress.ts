import { Book } from '@shared/types/komga';
import type { PendingProgress } from '@features/sync/progressQueue';
import { offlineRecordToBook } from '@features/comic/offlineRecord';
import type { OfflineBookRecord } from './offlineStore';

// Lo que está a medias sin conexión: descargas con progreso pendiente sin
// terminar. El orden es del más reciente descargado al más antiguo (no hay
// fecha de lectura guardada aparte).
export function getOfflineBooksInProgress(
  records: readonly OfflineBookRecord[],
  pending: Record<string, PendingProgress>,
  excludeBookId?: string,
): Book[] {
  const entries: { record: OfflineBookRecord; progress: PendingProgress }[] = [];
  for (const record of records) {
    if (record.bookId === excludeBookId) {
      continue;
    }
    const progress = pending[record.bookId];
    if (!progress || progress.completed || progress.page <= 0) {
      continue;
    }
    entries.push({ record, progress });
  }
  return entries
    .sort((a, b) => b.record.downloadedAt - a.record.downloadedAt)
    .map(({ record, progress }) => ({
      ...offlineRecordToBook(record),
      readProgress: { page: progress.page, completed: false },
    }));
}
