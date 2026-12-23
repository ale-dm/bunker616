import { AxiosInstance } from 'axios';
import { getAuthHeader } from '@shared/api/client';
import { getBookPages, getSeriesBooks } from '@shared/api/komga';
import { isUnmeteredNetwork } from '@shared/native/appNative';
import { Book, ServerProfile } from '@shared/types/komga';
import { getAllPendingProgress, PendingProgress } from '@features/sync/progressQueue';
import {
  deleteOfflineBook,
  downloadBook,
  getOfflineRecords,
  isDownloadActive,
  OfflineBookRecord,
} from './offlineStore';
import {
  getAutoDownloadCount,
  getAutoDownloadWifiOnly,
  getEnabledSeriesForServer,
  isSeriesAutoDownloadEnabled,
} from './autoDownloadPrefs';

interface EffectiveProgress {
  completed: boolean;
  inProgress: boolean;
}

function effectiveProgress(book: Book, pending: Record<string, PendingProgress>): EffectiveProgress {
  const local = pending[book.id];
  if (local) {
    return { completed: local.completed, inProgress: !local.completed };
  }
  const remote = book.readProgress;
  return {
    completed: !!remote?.completed,
    inProgress: !!remote && !remote.completed,
  };
}

export interface AutoDownloadPlan {
  targetIds: string[];
  toDownload: Book[];
  toDelete: string[];
}

/**
 * Decide qué números descargar y cuáles de los descargados por la app se
 * pueden borrar. Función pura para poder probarla sin red ni almacenamiento.
 *
 * El orden de `books` es el de la serie (incluidos especiales). Se mantienen
 * descargados los primeros `count` números sin leer de verdad (sin progreso ni
 * pendiente local; los que están en curso no cuentan como «por delante» y se
 * protegen). Solo se borran registros marcados como automáticos del mismo
 * servidor y serie: se conserva el último leído y un leído solo se borra
 * cuando el siguiente de la serie también está terminado. Se protegen también
 * el número abierto en el lector y los que están en curso.
 */
export function planAutoDownloads(params: {
  books: Book[];
  pending: Record<string, PendingProgress>;
  records: OfflineBookRecord[];
  count: number;
  seriesId: string;
  serverId: string;
  openBookId?: string;
}): AutoDownloadPlan {
  const { books, pending, records, count, seriesId, serverId, openBookId } = params;
  const downloadedIds = new Set(records.map(record => record.bookId));
  const progressById = new Map(books.map(book => [book.id, effectiveProgress(book, pending)]));
  const isCompleted = (book: Book | undefined) => (book ? progressById.get(book.id)?.completed === true : false);

  const unread = books.filter(book => {
    const progress = progressById.get(book.id);
    return !progress?.completed && !progress?.inProgress;
  });
  const target = unread.slice(0, Math.max(0, count));
  const targetIds = target.map(book => book.id);
  const targetSet = new Set(targetIds);
  const toDownload = target.filter(book => !downloadedIds.has(book.id));

  const bookIndexById = new Map(books.map((book, index) => [book.id, index]));
  const toDelete: string[] = [];
  for (const record of records) {
    if (
      record.autoDownloaded !== true ||
      record.seriesId !== seriesId ||
      record.serverId !== serverId ||
      record.bookId === openBookId
    ) {
      continue;
    }
    const index = bookIndexById.get(record.bookId);
    if (index === undefined) {
      continue;
    }
    const book = books[index];
    const progress = progressById.get(book.id);
    if (!progress) {
      continue;
    }
    if (progress.completed) {
      const next = books[index + 1];
      if (next && isCompleted(next)) {
        toDelete.push(record.bookId);
      }
    } else if (!targetSet.has(book.id) && !progress.inProgress) {
      toDelete.push(record.bookId);
    }
  }

  return { targetIds, toDownload, toDelete };
}

const inFlight = new Map<string, Promise<void>>();

export function syncSeriesAutoDownloads(params: {
  api: AxiosInstance;
  credentials: ServerProfile;
  seriesId: string;
  openBookId?: string;
}): Promise<void> {
  const key = `${params.credentials.id}:${params.seriesId}`;
  const existing = inFlight.get(key);
  if (existing) {
    return existing;
  }
  const task = runSeriesSync(params).finally(() => {
    inFlight.delete(key);
  });
  inFlight.set(key, task);
  return task;
}

async function runSeriesSync({
  api,
  credentials,
  seriesId,
  openBookId,
}: {
  api: AxiosInstance;
  credentials: ServerProfile;
  seriesId: string;
  openBookId?: string;
}): Promise<void> {
  if (!(await isSeriesAutoDownloadEnabled(credentials.id, seriesId))) {
    return;
  }

  let books: Book[];
  try {
    const page = await getSeriesBooks(api, seriesId, 0, 500);
    books = page.content;
  } catch {
    // Sin conexión, servidor caído o error de la API: no se toca nada.
    return;
  }
  if (books.length === 0) {
    return;
  }

  const [pending, records, count, wifiOnly] = await Promise.all([
    getAllPendingProgress(),
    getOfflineRecords(),
    getAutoDownloadCount(),
    getAutoDownloadWifiOnly(),
  ]);

  const plan = planAutoDownloads({
    books,
    pending,
    records,
    count,
    seriesId,
    serverId: credentials.id,
    openBookId,
  });

  // Si se desactivó mientras se pedía la lista, no se borra nada.
  if (!(await isSeriesAutoDownloadEnabled(credentials.id, seriesId))) {
    return;
  }

  for (const bookId of plan.toDelete) {
    await deleteOfflineBook(bookId).catch(() => undefined);
  }

  if (plan.toDownload.length === 0) {
    return;
  }
  if (wifiOnly) {
    const unmetered = await isUnmeteredNetwork();
    if (unmetered !== true) {
      return;
    }
  }

  const authHeader = getAuthHeader(credentials);
  for (const book of plan.toDownload) {
    if (!(await isSeriesAutoDownloadEnabled(credentials.id, seriesId))) {
      break;
    }
    if (isDownloadActive(book.id)) {
      continue;
    }
    try {
      const pages = await getBookPages(api, book.id);
      if (!pages.length) {
        continue;
      }
      await downloadBook({
        baseUrl: credentials.baseUrl,
        authHeader,
        bookId: book.id,
        seriesId,
        serverId: credentials.id,
        autoDownloaded: true,
        title: book.metadata.title || book.name,
        pages,
      });
    } catch {
      // Se conservan las descargas anteriores; se reintentará en el próximo
      // arranque, vuelta a la app o al terminar otro número.
      break;
    }
  }
}

export async function syncAllAutoDownloads(params: {
  api: AxiosInstance;
  credentials: ServerProfile;
}): Promise<void> {
  const seriesIds = await getEnabledSeriesForServer(params.credentials.id);
  for (const seriesId of seriesIds) {
    try {
      await syncSeriesAutoDownloads({
        api: params.api,
        credentials: params.credentials,
        seriesId,
      });
    } catch {
      // Una serie que falla no debe frenar al resto.
    }
  }
}
