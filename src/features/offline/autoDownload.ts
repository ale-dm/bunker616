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
import { getOpenBookId } from './openBook';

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
 * descargados los primeros `count` números sin leer posteriores al último
 * número leído o en curso (por Komga o por la cola local pendiente); si no hay
 * ninguno leído ni en curso, los primeros. Solo se borran registros marcados
 * como automáticos del mismo servidor y serie, y solo si ya están leídos: se
 * conserva el último leído y un leído se borra cuando el siguiente de la serie
 * también está terminado. Nunca se borran números sin leer, el número abierto
 * en el lector ni los que están en curso.
 */
export function planAutoDownloads(params: {
  books: Book[];
  pending: Record<string, PendingProgress>;
  records: OfflineBookRecord[];
  count: number;
  seriesId: string;
  serverId: string;
  openBookId?: string | null;
}): AutoDownloadPlan {
  const { books, pending, records, count, seriesId, serverId, openBookId } = params;
  const downloadedIds = new Set(records.map(record => record.bookId));
  const progressById = new Map(books.map(book => [book.id, effectiveProgress(book, pending)]));
  const isCompleted = (book: Book | undefined) => (book ? progressById.get(book.id)?.completed === true : false);

  let lastProgressIndex = -1;
  books.forEach((book, index) => {
    const progress = progressById.get(book.id);
    if (progress?.completed || progress?.inProgress) {
      lastProgressIndex = index;
    }
  });
  const candidates = lastProgressIndex >= 0 ? books.slice(lastProgressIndex + 1) : books;
  const unread = candidates.filter(book => {
    const progress = progressById.get(book.id);
    return !progress?.completed && !progress?.inProgress;
  });
  const target = unread.slice(0, Math.max(0, count));
  const targetIds = target.map(book => book.id);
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
    if (!progress || !progress.completed) {
      // Solo se borran los ya leídos.
      continue;
    }
    const next = books[index + 1];
    if (next && isCompleted(next)) {
      toDelete.push(record.bookId);
    }
  }

  return { targetIds, toDownload, toDelete };
}

const inFlight = new Map<string, Promise<void>>();
const rerunRequested = new Set<string>();
const latestParams = new Map<
  string,
  { api: AxiosInstance; credentials: ServerProfile; seriesId: string; openBookId?: string }
>();

export function syncSeriesAutoDownloads(params: {
  api: AxiosInstance;
  credentials: ServerProfile;
  seriesId: string;
  openBookId?: string;
}): Promise<void> {
  const key = `${params.credentials.id}:${params.seriesId}`;
  latestParams.set(key, params);
  const existing = inFlight.get(key);
  if (existing) {
    // Llegó otro aviso mientras esta serie se estaba sincronizando: al acabar
    // hay que volver a planificar en vez de perderlo.
    rerunRequested.add(key);
    return existing;
  }
  const task = (async () => {
    try {
      do {
        rerunRequested.delete(key);
        await runSeriesSync(latestParams.get(key) ?? params);
      } while (rerunRequested.has(key));
    } finally {
      inFlight.delete(key);
      latestParams.delete(key);
      rerunRequested.delete(key);
    }
  })();
  inFlight.set(key, task);
  return task;
}

async function runSeriesSync({
  api,
  credentials,
  seriesId,
  openBookId: explicitOpenBookId,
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

  const [pending, records, count] = await Promise.all([
    getAllPendingProgress(),
    getOfflineRecords(),
    getAutoDownloadCount(),
  ]);

  const protectedOpenBookId = getOpenBookId() ?? explicitOpenBookId;
  const plan = planAutoDownloads({
    books,
    pending,
    records,
    count,
    seriesId,
    serverId: credentials.id,
    openBookId: protectedOpenBookId,
  });

  // Si se desactivó mientras se pedía la lista, no se borra nada.
  if (!(await isSeriesAutoDownloadEnabled(credentials.id, seriesId))) {
    return;
  }

  for (const bookId of plan.toDelete) {
    // El lector pudo abrir este número mientras se sincronizaba.
    if (bookId === getOpenBookId() || bookId === explicitOpenBookId) {
      continue;
    }
    await deleteOfflineBook(bookId).catch(() => undefined);
  }

  if (plan.toDownload.length === 0) {
    return;
  }

  const authHeader = getAuthHeader(credentials);
  for (const book of plan.toDownload) {
    if (!(await isSeriesAutoDownloadEnabled(credentials.id, seriesId))) {
      break;
    }
    if (isDownloadActive(book.id)) {
      continue;
    }
    // Los registros pueden haber cambiado mientras se descargaba el anterior
    // (por ejemplo, una descarga manual del usuario).
    const currentRecords = await getOfflineRecords();
    if (currentRecords.some(record => record.bookId === book.id)) {
      continue;
    }
    const wifiOnlyNow = await getAutoDownloadWifiOnly();
    if (wifiOnlyNow) {
      const unmetered = await isUnmeteredNetwork();
      if (unmetered !== true) {
        break;
      }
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
        seriesTitle: book.seriesTitle || books[0]?.seriesTitle,
        number: book.metadata.number,
        oneshot: book.oneshot === true,
        tags: book.metadata.tags ?? [],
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
