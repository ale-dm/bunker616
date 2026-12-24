import AsyncStorage from '@react-native-async-storage/async-storage';
import RNBlobUtil from 'react-native-blob-util';
import { bookPageUrl } from '@shared/api/komga';
import { BookPage } from '@shared/types/komga';

const RECORDS_KEY = 'bunker616.offlineBooks';
const OFFLINE_ROOT = `${RNBlobUtil.fs.dirs.DocumentDir}/offline`;
// Las descargas de página completa son más pesadas que las peticiones de la
// API: un timeout corto haría fallar capítulos enteros (ver Koharia#94).
const PAGE_TIMEOUT_MS = 60_000;
const PAGE_ATTEMPTS = 3;

export interface OfflineBookRecord {
  bookId: string;
  seriesId?: string;
  // Servidor del que salió la descarga y, si la hizo la app sola, la marca
  // para poder limpiarla después. Las descargas manuales o antiguas (sin
  // marca) nunca se borran automáticamente.
  serverId?: string;
  autoDownloaded?: boolean;
  title: string;
  // Datos para nombrar el número sin conexión. Las descargas antiguas no los
  // traen y se siguen leyendo como antes.
  seriesTitle?: string;
  number?: string;
  oneshot?: boolean;
  tags?: string[];
  pages: BookPage[];
  bytes: number;
  downloadedAt: number;
}

export interface DownloadProgress {
  done: number;
  total: number;
}

type Listener = () => void;
const listeners = new Set<Listener>();
const progressByBook = new Map<string, DownloadProgress>();
let queue: Promise<unknown> = Promise.resolve();

function notify() {
  listeners.forEach(listener => listener());
}

export function subscribeOffline(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getDownloadProgress(bookId: string): DownloadProgress | undefined {
  return progressByBook.get(bookId);
}

function bookDir(bookId: string) {
  return `${OFFLINE_ROOT}/${bookId}`;
}

export function extensionFor(mediaType: string): string {
  switch (mediaType) {
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    case 'image/gif':
      return 'gif';
    default:
      return 'jpg';
  }
}

export function localPagePath(bookId: string, page: BookPage): string {
  return `${bookDir(bookId)}/${page.number}.${extensionFor(page.mediaType)}`;
}

export function localPageUri(bookId: string, page: BookPage): string {
  return `file://${localPagePath(bookId, page)}`;
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) {
    return '0 KB';
  }
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

let recordsChain: Promise<unknown> = Promise.resolve();

// Todas las lecturas-modificaciones-escrituras del índice de descargas pasan
// por aquí para que la cola de descargas y las acciones del usuario no se
// pisen al guardar.
function withRecordsLock<T>(task: () => Promise<T>): Promise<T> {
  const run = recordsChain.then(task, task);
  recordsChain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

async function writeRecords(records: OfflineBookRecord[]) {
  await AsyncStorage.setItem(RECORDS_KEY, JSON.stringify(records));
}

async function readRecordsUnlocked(): Promise<OfflineBookRecord[]> {
  const raw = await AsyncStorage.getItem(RECORDS_KEY);
  const records: OfflineBookRecord[] = raw ? JSON.parse(raw) : [];
  // Si el usuario limpió el almacenamiento de la app, el índice queda huérfano.
  const existing: OfflineBookRecord[] = [];
  for (const record of records) {
    if (await RNBlobUtil.fs.exists(bookDir(record.bookId))) {
      existing.push(record);
    }
  }
  if (existing.length !== records.length) {
    await writeRecords(existing);
  }
  return existing;
}

export function getOfflineRecords(): Promise<OfflineBookRecord[]> {
  return withRecordsLock(readRecordsUnlocked);
}

async function saveRecord(record: OfflineBookRecord) {
  await withRecordsLock(async () => {
    const records = (await readRecordsUnlocked()).filter(r => r.bookId !== record.bookId);
    records.push(record);
    await writeRecords(records);
  });
}

async function fetchPageWithRetry(url: string, authHeader: string, destination: string) {
  let lastError: unknown;
  for (let attempt = 1; attempt <= PAGE_ATTEMPTS; attempt++) {
    try {
      const response = await RNBlobUtil.config({ path: destination, timeout: PAGE_TIMEOUT_MS }).fetch(
        'GET',
        url,
        { Authorization: authHeader },
      );
      if (response.info().status !== 200) {
        throw new Error(`HTTP ${response.info().status}`);
      }
      return;
    } catch (error) {
      lastError = error;
      await new Promise<void>(resolve => setTimeout(resolve, attempt * 2000));
    }
  }
  throw lastError;
}

interface DownloadParams {
  baseUrl: string;
  authHeader: string;
  bookId: string;
  seriesId: string;
  serverId?: string;
  autoDownloaded?: boolean;
  title: string;
  seriesTitle?: string;
  number?: string;
  oneshot?: boolean;
  tags?: string[];
  pages: BookPage[];
}

const activeDownloads = new Map<string, number>();

export function isDownloadActive(bookId: string): boolean {
  return (activeDownloads.get(bookId) ?? 0) > 0;
}

export function downloadBook(params: DownloadParams): Promise<void> {
  activeDownloads.set(params.bookId, (activeDownloads.get(params.bookId) ?? 0) + 1);
  const task = queue.then(() => runDownload(params)).finally(() => {
    const remaining = (activeDownloads.get(params.bookId) ?? 1) - 1;
    if (remaining <= 0) {
      activeDownloads.delete(params.bookId);
    } else {
      activeDownloads.set(params.bookId, remaining);
    }
  });
  queue = task.catch(() => undefined);
  return task;
}

async function runDownload({
  baseUrl,
  authHeader,
  bookId,
  seriesId,
  serverId,
  autoDownloaded,
  title,
  seriesTitle,
  number,
  oneshot,
  tags,
  pages,
}: DownloadParams) {
  // Una descarga automática nunca debe pisar (ni borrar si falla) una manual
  // que haya quedado guardada o encolada antes.
  if (autoDownloaded === true) {
    const existing = await getOfflineRecords();
    if (existing.some(record => record.bookId === bookId)) {
      return;
    }
  }

  const dir = bookDir(bookId);
  await RNBlobUtil.fs.mkdir(dir).catch(() => undefined);
  progressByBook.set(bookId, { done: 0, total: pages.length });
  notify();

  try {
    for (const page of pages) {
      await fetchPageWithRetry(bookPageUrl(baseUrl, bookId, page.number), authHeader, localPagePath(bookId, page));
      progressByBook.set(bookId, { done: page.number, total: pages.length });
      notify();
    }

    let bytes = 0;
    for (const page of pages) {
      const stat = await RNBlobUtil.fs.stat(localPagePath(bookId, page));
      bytes += stat.size;
    }

    await saveRecord({
      bookId,
      seriesId,
      serverId,
      autoDownloaded: autoDownloaded === true,
      title,
      seriesTitle,
      number: number ?? '',
      oneshot: oneshot === true,
      tags: tags ?? [],
      pages,
      bytes,
      downloadedAt: Date.now(),
    });
  } catch (error) {
    await RNBlobUtil.fs.unlink(dir).catch(() => undefined);
    throw error;
  } finally {
    progressByBook.delete(bookId);
    notify();
  }
}

export async function deleteOfflineBook(bookId: string) {
  await withRecordsLock(async () => {
    await RNBlobUtil.fs.unlink(bookDir(bookId)).catch(() => undefined);
    const records = (await readRecordsUnlocked()).filter(r => r.bookId !== bookId);
    await writeRecords(records);
  });
  notify();
}

// Si el usuario descarga a mano un número que había descargado la app sola,
// pasa a manual y ya no se borra automáticamente.
export async function markDownloadManual(bookId: string) {
  let changed = false;
  await withRecordsLock(async () => {
    const records = await readRecordsUnlocked();
    const index = records.findIndex(record => record.bookId === bookId);
    if (index < 0 || !records[index].autoDownloaded) {
      return;
    }
    records[index] = { ...records[index], autoDownloaded: false };
    await writeRecords(records);
    changed = true;
  });
  if (changed) {
    notify();
  }
}
