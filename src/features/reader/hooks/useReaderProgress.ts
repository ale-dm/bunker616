import { AxiosInstance } from 'axios';
import { updateReadProgress } from '@shared/api/komga';
import {
  discardPendingProgress,
  enqueueProgress,
  PendingProgress,
  trackProgressSave,
} from '@features/sync/progressQueue';

export function saveBookProgress(
  api: AxiosInstance,
  bookId: string,
  progress: PendingProgress,
): Promise<void> {
  const saved = updateReadProgress(api, bookId, progress)
    .then(() => discardPendingProgress(bookId))
    .catch(() => enqueueProgress(bookId, progress));
  trackProgressSave(bookId, saved);
  return saved;
}

export function useReaderProgress(
  api: AxiosInstance | null,
  bookId: string,
  totalPages: number,
  onCompleted?: () => void,
) {
  function reportPage(index: number) {
    if (!api || totalPages === 0) {
      return;
    }
    const page = index + 1;
    const progress = { page, completed: page >= totalPages };
    const saved = saveBookProgress(api, bookId, progress);
    if (progress.completed) {
      saved.finally(() => onCompleted?.());
    }
  }

  return { reportPage };
}
