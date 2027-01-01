const mockStore = new Map<string, string>();

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: async (key: string) => (mockStore.has(key) ? mockStore.get(key)! : null),
    setItem: async (key: string, value: string) => {
      mockStore.set(key, value);
    },
    removeItem: async (key: string) => {
      mockStore.delete(key);
    },
  },
}));

const mockUnmetered = jest.fn<Promise<boolean | null>, []>();
jest.mock('../src/shared/native/appNative', () => ({
  isUnmeteredNetwork: () => mockUnmetered(),
}));

jest.mock('react-native-blob-util', () => ({
  __esModule: true,
  default: {
    fs: {
      dirs: { DocumentDir: '/doc', CacheDir: '/cache' },
      exists: jest.fn(async () => true),
      mkdir: jest.fn(async () => undefined),
      unlink: jest.fn(async () => undefined),
      stat: jest.fn(async () => ({ size: 100 })),
    },
    config: jest.fn(() => ({
      fetch: jest.fn(async () => ({ info: () => ({ status: 200 }) })),
    })),
    MediaCollection: { copyToMediaStore: jest.fn(async () => undefined) },
  },
}));

import { AxiosInstance } from 'axios';
import { Book, ServerProfile } from '../src/shared/types/komga';
import { OfflineBookRecord } from '../src/features/offline/offlineStore';

const SERVER_A: ServerProfile = {
  id: 'server-a',
  baseUrl: 'https://komga.example',
  email: 'reader@example.test',
  password: 'secret',
};
const SERVER_B: ServerProfile = { ...SERVER_A, id: 'server-b' };

function makeBook(
  number: number,
  options: { id?: string; completed?: boolean; inProgress?: boolean; progressPage?: number; numberLabel?: string } = {},
): Book {
  const id = options.id ?? `book-${number}`;
  const readProgress = options.completed
    ? { page: 10, completed: true }
    : options.inProgress
      ? { page: options.progressPage ?? 2, completed: false }
      : undefined;
  return {
    id,
    seriesId: 'series-1',
    libraryId: 'lib-1',
    name: `Tomo ${number}`,
    number,
    media: { status: 'READY', pagesCount: 10 },
    metadata: {
      title: `Tomo ${number}`,
      number: options.numberLabel ?? String(number),
      numberSort: number,
    },
    readProgress,
  };
}

function makeRecord(
  bookId: string,
  options: Partial<OfflineBookRecord> = {},
): OfflineBookRecord {
  return {
    bookId,
    seriesId: 'series-1',
    serverId: SERVER_A.id,
    autoDownloaded: true,
    title: bookId,
    pages: [{ number: 1, fileName: '1.jpg', mediaType: 'image/jpeg' }],
    bytes: 100,
    downloadedAt: 1,
    ...options,
  };
}

async function seedRecords(records: OfflineBookRecord[]) {
  mockStore.set('bunker616.offlineBooks', JSON.stringify(records));
}

async function readRecords(): Promise<OfflineBookRecord[]> {
  const raw = mockStore.get('bunker616.offlineBooks');
  return raw ? JSON.parse(raw) : [];
}

interface FakeApiOptions {
  failSeries?: boolean;
  failPagesFor?: string[];
  emptySeries?: boolean;
  onPages?: (bookId: string) => Promise<void> | void;
}

function makeApi(books: Book[], options: FakeApiOptions = {}) {
  let pagesCalls = 0;
  const api = {
    get: jest.fn(async (url: string) => {
      if (url.endsWith('/pages')) {
        pagesCalls += 1;
        const match = url.match(/\/books\/([^/]+)\/pages$/);
        const bookId = match?.[1] ?? '';
        await options.onPages?.(bookId);
        if (options.failPagesFor?.includes(bookId)) {
          throw new Error('sin conexión');
        }
        return { data: [{ number: 1, fileName: '1.jpg', mediaType: 'image/jpeg' }] };
      }
      if (url.includes('/books')) {
        if (options.failSeries) {
          throw new Error('sin conexión');
        }
        return { data: { content: options.emptySeries ? [] : books, totalElements: books.length } };
      }
      return { data: [] };
    }),
  };
  return {
    api: api as unknown as AxiosInstance,
    pagesCalls: () => pagesCalls,
  };
}

beforeEach(() => {
  mockStore.clear();
  mockUnmetered.mockReset();
  mockUnmetered.mockResolvedValue(true);
  const { clearOpenBookId, getOpenBookId } = require('../src/features/offline/openBook');
  const open = getOpenBookId();
  if (open) {
    clearOpenBookId(open);
  }
});

describe('preferencias de descargas automáticas', () => {
  it('arranca apagado, con 3 números y solo wifi', async () => {
    const prefs = require('../src/features/offline/autoDownloadPrefs');
    expect(await prefs.getAutoDownloadCount()).toBe(3);
    expect(await prefs.getAutoDownloadWifiOnly()).toBe(true);
    expect(await prefs.isSeriesAutoDownloadEnabled(SERVER_A.id, 'series-1')).toBe(false);
  });

  it('guarda la serie separada por servidor y respeta los valores corruptos', async () => {
    const prefs = require('../src/features/offline/autoDownloadPrefs');
    await prefs.setSeriesAutoDownload(SERVER_A.id, 'series-1', true);
    expect(await prefs.isSeriesAutoDownloadEnabled(SERVER_A.id, 'series-1')).toBe(true);
    expect(await prefs.isSeriesAutoDownloadEnabled(SERVER_B.id, 'series-1')).toBe(false);

    await prefs.setSeriesAutoDownload(SERVER_A.id, 'series-1', false);
    expect(await prefs.isSeriesAutoDownloadEnabled(SERVER_A.id, 'series-1')).toBe(false);
    expect(mockStore.has(prefs.AUTO_DOWNLOAD_SERIES_KEY)).toBe(false);

    mockStore.set(prefs.AUTO_DOWNLOAD_SERIES_KEY, '{roto');
    expect(await prefs.getEnabledSeriesForServer(SERVER_A.id)).toEqual([]);

    mockStore.set(prefs.AUTO_DOWNLOAD_COUNT_KEY, 'not-a-number');
    expect(await prefs.getAutoDownloadCount()).toBe(3);
  });

  it('incluye los ajustes en la copia de seguridad, pero no las descargas', () => {
    const { BACKUP_KEYS } = require('../src/features/settings/backup');
    const prefs = require('../src/features/offline/autoDownloadPrefs');
    expect(BACKUP_KEYS).toContain(prefs.AUTO_DOWNLOAD_COUNT_KEY);
    expect(BACKUP_KEYS).toContain(prefs.AUTO_DOWNLOAD_WIFI_ONLY_KEY);
    expect(BACKUP_KEYS).toContain(prefs.AUTO_DOWNLOAD_SERIES_KEY);
    expect(BACKUP_KEYS).toContain('bunker616.seriesViewMode');
    expect(BACKUP_KEYS).toContain('bunker616.autoOfflineMode');
    expect(BACKUP_KEYS).not.toContain('bunker616.offlineBooks');
  });
});

describe('planAutoDownloads', () => {
  const { planAutoDownloads } = require('../src/features/offline/autoDownload');

  it('elige los siguientes sin leer después del último leído, respetando especiales y pendientes', () => {
    const books = [
      makeBook(1, { completed: true }),
      makeBook(2),
      makeBook(3),
      makeBook(4),
      makeBook(4.5, { numberLabel: '4.5', id: 'special-4.5' }),
      makeBook(5),
    ];
    // El pendiente local de Komga manda sobre el guardado del servidor.
    const pending = { 'book-3': { page: 10, completed: true } };
    const records = [makeRecord('special-4.5', { autoDownloaded: false })];
    const plan = planAutoDownloads({
      books,
      pending,
      records,
      count: 2,
      seriesId: 'series-1',
      serverId: SERVER_A.id,
    });
    expect(plan.targetIds).toEqual(['book-4', 'special-4.5']);
    expect(plan.toDownload.map((book: Book) => book.id)).toEqual(['book-4']);
    expect(plan.toDelete).toEqual([]);
  });

  it('empieza por los primeros si no hay ninguno leído o en curso, y no baja nada si el último está terminado', () => {
    const firstThirties = Array.from({ length: 35 }, (_, index) => makeBook(index + 1));
    const fromStart = planAutoDownloads({
      books: firstThirties,
      pending: {},
      records: [],
      count: 3,
      seriesId: 'series-1',
      serverId: SERVER_A.id,
    });
    expect(fromStart.targetIds).toEqual(['book-1', 'book-2', 'book-3']);

    const inBook30 = firstThirties.map((book, index) =>
      index === 29 ? makeBook(30, { inProgress: true }) : book,
    );
    const after30 = planAutoDownloads({
      books: inBook30,
      pending: {},
      records: [],
      count: 3,
      seriesId: 'series-1',
      serverId: SERVER_A.id,
    });
    expect(after30.targetIds).toEqual(['book-31', 'book-32', 'book-33']);

    const finished = firstThirties.map((book, index) =>
      index === 34 ? makeBook(35, { completed: true }) : book,
    );
    const nothing = planAutoDownloads({
      books: finished,
      pending: {},
      records: [],
      count: 3,
      seriesId: 'series-1',
      serverId: SERVER_A.id,
    });
    expect(nothing.targetIds).toEqual([]);
    expect(nothing.toDownload).toEqual([]);
  });

  it('no borra números sin leer al bajar N ni al desmarcar un leído', () => {
    const books = [makeBook(1), makeBook(2), makeBook(3), makeBook(4), makeBook(5), makeBook(6)];
    const records = [makeRecord('book-1'), makeRecord('book-2'), makeRecord('book-3'), makeRecord('book-4')];
    const lowered = planAutoDownloads({
      books,
      pending: {},
      records,
      count: 2,
      seriesId: 'series-1',
      serverId: SERVER_A.id,
    });
    expect(lowered.toDelete).toEqual([]);

    // El 2 estaba leído y se ha desmarcado (pendiente local sin completar).
    const unmarkedBooks = [makeBook(1, { completed: true }), makeBook(2), makeBook(3, { completed: true })];
    const unmarked = planAutoDownloads({
      books: unmarkedBooks,
      pending: { 'book-2': { page: 1, completed: false } },
      records: [makeRecord('book-2')],
      count: 3,
      seriesId: 'series-1',
      serverId: SERVER_A.id,
    });
    expect(unmarked.toDelete).toEqual([]);
  });

  it('solo borra automáticos leídos cuando el siguiente también está terminado', () => {
    const books = [makeBook(1, { completed: true }), makeBook(2, { completed: true }), makeBook(3)];
    const records = [
      makeRecord('book-1'),
      makeRecord('book-2'),
      makeRecord('book-3', { autoDownloaded: false }),
      makeRecord('book-4', { autoDownloaded: undefined }),
      makeRecord('book-1', { serverId: SERVER_B.id }),
    ];
    const plan = planAutoDownloads({
      books,
      pending: {},
      records,
      count: 3,
      seriesId: 'series-1',
      serverId: SERVER_A.id,
    });
    expect(plan.toDelete).toEqual(['book-1']);
  });

  it('nunca borra el número abierto ni uno en curso', () => {
    const books = [
      makeBook(1, { completed: true }),
      makeBook(2, { completed: true }),
      makeBook(3, { inProgress: true }),
      makeBook(4),
      makeBook(5),
      makeBook(6),
    ];
    const pending = { 'book-4': { page: 1, completed: false } };
    const records = [
      makeRecord('book-1'),
      makeRecord('book-2'),
      makeRecord('book-3'),
      makeRecord('book-4'),
    ];
    const plan = planAutoDownloads({
      books,
      pending,
      records,
      count: 1,
      seriesId: 'series-1',
      serverId: SERVER_A.id,
      openBookId: 'book-2',
    });
    expect(plan.toDelete).toEqual(['book-1']);
    expect(plan.targetIds).toEqual(['book-5']);
  });

  it('no cuenta el número en curso entre los N sin leer por delante y no lo borra', () => {
    const books = [
      makeBook(1, { completed: true }),
      makeBook(2, { inProgress: true }),
      makeBook(3),
      makeBook(4),
      makeBook(5),
      makeBook(6),
    ];
    const records = [makeRecord('book-1'), makeRecord('book-2')];
    const plan = planAutoDownloads({
      books,
      pending: {},
      records,
      count: 3,
      seriesId: 'series-1',
      serverId: SERVER_A.id,
    });
    expect(plan.targetIds).toEqual(['book-3', 'book-4', 'book-5']);
    expect(plan.toDownload.map((book: Book) => book.id)).toEqual(['book-3', 'book-4', 'book-5']);
    expect(plan.toDelete).toEqual([]);
  });
});

describe('sincronización automática', () => {
  const { syncSeriesAutoDownloads } = require('../src/features/offline/autoDownload');
  const { deleteOfflineBook, downloadBook, markDownloadManual } = require('../src/features/offline/offlineStore');
  const { enqueueProgress } = require('../src/features/sync/progressQueue');
  const prefs = require('../src/features/offline/autoDownloadPrefs');

  async function enableSeries(serverId = SERVER_A.id) {
    await prefs.setSeriesAutoDownload(serverId, 'series-1', true);
  }

  it('descarga los siguientes hasta N y los marca como automáticos del servidor', async () => {
    await enableSeries();
    const books = [makeBook(1, { completed: true }), makeBook(2), makeBook(3), makeBook(4), makeBook(5)];
    await seedRecords([makeRecord('book-2', { autoDownloaded: false })]);
    const { api, pagesCalls } = makeApi(books);

    await syncSeriesAutoDownloads({ api, credentials: SERVER_A, seriesId: 'series-1' });

    expect(pagesCalls()).toBe(2);
    const records = await readRecords();
    expect(records.map(record => record.bookId).sort()).toEqual(['book-2', 'book-3', 'book-4']);
    const auto = records.filter(record => record.autoDownloaded);
    expect(auto.map(record => record.bookId).sort()).toEqual(['book-3', 'book-4']);
    expect(auto.every(record => record.serverId === SERVER_A.id)).toBe(true);
  });

  it('con «solo wifi» no descarga con datos móviles ni si no se sabe la red', async () => {
    await enableSeries();
    const books = [makeBook(1), makeBook(2)];
    for (const unmetered of [false, null]) {
      mockStore.delete('bunker616.offlineBooks');
      mockUnmetered.mockResolvedValue(unmetered);
      const { api, pagesCalls } = makeApi(books);
      await syncSeriesAutoDownloads({ api, credentials: SERVER_A, seriesId: 'series-1' });
      expect(pagesCalls()).toBe(0);
      expect(await readRecords()).toEqual([]);
    }
  });

  it('permite cualquier red si se desactiva «solo wifi»', async () => {
    await enableSeries();
    await prefs.setAutoDownloadWifiOnly(false);
    mockUnmetered.mockResolvedValue(false);
    const books = [makeBook(1)];
    const { api, pagesCalls } = makeApi(books);
    await syncSeriesAutoDownloads({ api, credentials: SERVER_A, seriesId: 'series-1' });
    expect(pagesCalls()).toBe(1);
    expect(await readRecords()).toHaveLength(1);
  });

  it('si falla la lista de la serie o viene vacía no borra nada', async () => {
    await enableSeries();
    const books = [makeBook(1, { completed: true }), makeBook(2, { completed: true })];
    await seedRecords([makeRecord('book-1'), makeRecord('book-2')]);

    const failing = makeApi(books, { failSeries: true });
    await syncSeriesAutoDownloads({ api: failing.api, credentials: SERVER_A, seriesId: 'series-1' });
    expect((await readRecords()).map(record => record.bookId)).toEqual(['book-1', 'book-2']);

    const empty = makeApi(books, { emptySeries: true });
    await syncSeriesAutoDownloads({ api: empty.api, credentials: SERVER_A, seriesId: 'series-1' });
    expect((await readRecords()).map(record => record.bookId)).toEqual(['book-1', 'book-2']);
  });

  it('al terminar el siguiente borra el automático anterior y conserva el último leído y el manual', async () => {
    await enableSeries();
    const books = [makeBook(1, { completed: true }), makeBook(2, { completed: true }), makeBook(3)];
    await seedRecords([
      makeRecord('book-1'),
      makeRecord('book-2'),
      makeRecord('book-3', { autoDownloaded: false }),
    ]);
    const { api, pagesCalls } = makeApi(books);

    await syncSeriesAutoDownloads({ api, credentials: SERVER_A, seriesId: 'series-1' });

    expect(pagesCalls()).toBe(0);
    expect((await readRecords()).map(record => record.bookId).sort()).toEqual(['book-2', 'book-3']);
  });

  it('una descarga fallida conserva las anteriores y no se queda a medias', async () => {
    await enableSeries();
    const books = [makeBook(1), makeBook(2), makeBook(3)];
    await seedRecords([makeRecord('book-1')]);
    const { api } = makeApi(books, { failPagesFor: ['book-2'] });

    await syncSeriesAutoDownloads({ api, credentials: SERVER_A, seriesId: 'series-1' });

    expect((await readRecords()).map(record => record.bookId)).toEqual(['book-1']);
  });

  it('no actúa si la serie está desactivada o se activó en otro servidor', async () => {
    await enableSeries(SERVER_A.id);
    const books = [makeBook(1), makeBook(2), makeBook(3), makeBook(4)];
    await seedRecords([makeRecord('book-1')]);

    const other = makeApi(books);
    await syncSeriesAutoDownloads({ api: other.api, credentials: SERVER_B, seriesId: 'series-1' });
    expect(other.pagesCalls()).toBe(0);
    expect((await readRecords()).map(record => record.bookId)).toEqual(['book-1']);

    await prefs.setSeriesAutoDownload(SERVER_A.id, 'series-1', false);
    const disabled = makeApi(books);
    await syncSeriesAutoDownloads({ api: disabled.api, credentials: SERVER_A, seriesId: 'series-1' });
    expect(disabled.pagesCalls()).toBe(0);
    expect((await readRecords()).map(record => record.bookId)).toEqual(['book-1']);
  });

  it('si el usuario descarga a mano un número automático pasa a manual', async () => {
    await seedRecords([makeRecord('book-1')]);
    await markDownloadManual('book-1');
    const records = await readRecords();
    expect(records[0].autoDownloaded).toBe(false);

    await downloadBook({
      baseUrl: SERVER_A.baseUrl,
      headers: { Authorization: 'Basic x' },
      bookId: 'book-2',
      seriesId: 'series-1',
      serverId: SERVER_A.id,
      title: 'Tomo 2',
      pages: [{ number: 1, fileName: '1.jpg', mediaType: 'image/jpeg' }],
    });
    const after = await readRecords();
    const manual = after.find(record => record.bookId === 'book-2');
    expect(manual?.autoDownloaded).toBe(false);
  });

  it('respeta el número abierto registrado por el lector aunque el disparo no lo pase', async () => {
    await enableSeries();
    const books = [makeBook(1, { completed: true }), makeBook(2, { completed: true }), makeBook(3, { inProgress: true })];
    await seedRecords([makeRecord('book-1'), makeRecord('book-2')]);
    const { clearOpenBookId, setOpenBookId } = require('../src/features/offline/openBook');

    setOpenBookId('book-1');
    await syncSeriesAutoDownloads({ api: makeApi(books).api, credentials: SERVER_A, seriesId: 'series-1' });
    expect((await readRecords()).map(record => record.bookId).sort()).toEqual(['book-1', 'book-2']);

    clearOpenBookId('book-1');
    await syncSeriesAutoDownloads({ api: makeApi(books).api, credentials: SERVER_A, seriesId: 'series-1' });
    expect((await readRecords()).map(record => record.bookId)).toEqual(['book-2']);
  });

  it('comprueba el número abierto justo antes de borrar aunque cambie durante la sincronización', async () => {
    await enableSeries();
    const books = [makeBook(1, { completed: true }), makeBook(2, { completed: true }), makeBook(3, { inProgress: true })];
    await seedRecords([makeRecord('book-1'), makeRecord('book-2')]);
    const AsyncStorage = require('@react-native-async-storage/async-storage').default;
    const { setOpenBookId } = require('../src/features/offline/openBook');
    const originalGet = AsyncStorage.getItem;
    let seriesGets = 0;
    AsyncStorage.getItem = async (key: string) => {
      const value = await originalGet(key);
      if (key === 'bunker616.autoDownloadSeries') {
        seriesGets += 1;
        // Después de planificar pero antes de borrar: el lector abre el 1.
        if (seriesGets === 2) {
          setOpenBookId('book-1');
        }
      }
      return value;
    };
    try {
      await syncSeriesAutoDownloads({ api: makeApi(books).api, credentials: SERVER_A, seriesId: 'series-1' });
    } finally {
      AsyncStorage.getItem = originalGet;
    }
    expect((await readRecords()).map(record => record.bookId).sort()).toEqual(['book-1', 'book-2']);
  });

  it('no vuelve a bajar ni marca automático un número que se descarga a mano mientras tanto', async () => {
    await enableSeries();
    const books = [makeBook(1), makeBook(2), makeBook(3)];
    let manualStarted = false;
    const { api, pagesCalls } = makeApi(books, {
      onPages: async bookId => {
        if (bookId === 'book-1' && !manualStarted) {
          manualStarted = true;
          await downloadBook({
            baseUrl: SERVER_A.baseUrl,
            headers: { Authorization: 'Basic x' },
            bookId: 'book-2',
            seriesId: 'series-1',
            serverId: SERVER_A.id,
            title: 'Tomo 2',
            pages: [{ number: 1, fileName: '1.jpg', mediaType: 'image/jpeg' }],
          });
        }
      },
    });

    await syncSeriesAutoDownloads({ api, credentials: SERVER_A, seriesId: 'series-1' });

    expect(pagesCalls()).toBe(2);
    const records = await readRecords();
    expect(records.find(record => record.bookId === 'book-2')?.autoDownloaded).toBe(false);
    expect(records.filter(record => record.autoDownloaded).map(record => record.bookId).sort()).toEqual([
      'book-1',
      'book-3',
    ]);
  });

  it('una descarga automática no pisa un registro manual ni aunque quede en cola detrás de la manual', async () => {
    const manualTask = downloadBook({
      baseUrl: SERVER_A.baseUrl,
      headers: { Authorization: 'Basic x' },
      bookId: 'book-1',
      seriesId: 'series-1',
      serverId: SERVER_A.id,
      autoDownloaded: false,
      title: 'Tomo 1',
      pages: [{ number: 1, fileName: '1.jpg', mediaType: 'image/jpeg' }],
    });
    const autoTask = downloadBook({
      baseUrl: SERVER_A.baseUrl,
      headers: { Authorization: 'Basic x' },
      bookId: 'book-1',
      seriesId: 'series-1',
      serverId: SERVER_A.id,
      autoDownloaded: true,
      title: 'Tomo 1',
      pages: [{ number: 1, fileName: '1.jpg', mediaType: 'image/jpeg' }],
    });
    await Promise.all([manualTask, autoTask]);
    let records = await readRecords();
    expect(records).toHaveLength(1);
    expect(records[0].autoDownloaded).toBe(false);

    await seedRecords([makeRecord('book-2', { autoDownloaded: false })]);
    await downloadBook({
      baseUrl: SERVER_A.baseUrl,
      headers: { Authorization: 'Basic x' },
      bookId: 'book-2',
      seriesId: 'series-1',
      serverId: SERVER_A.id,
      autoDownloaded: true,
      title: 'Tomo 2',
      pages: [{ number: 1, fileName: '1.jpg', mediaType: 'image/jpeg' }],
    });
    records = await readRecords();
    expect(records.find(record => record.bookId === 'book-2')?.autoDownloaded).toBe(false);
  });

  it('serializa las modificaciones del índice de descargas', async () => {
    await seedRecords([makeRecord('book-1'), makeRecord('book-2')]);
    const AsyncStorage = require('@react-native-async-storage/async-storage').default;
    const originalGet = AsyncStorage.getItem;
    let slowFirst = true;
    AsyncStorage.getItem = async (key: string) => {
      const value = await originalGet(key);
      if (slowFirst && key === 'bunker616.offlineBooks') {
        slowFirst = false;
        await new Promise<void>(resolve => setTimeout(() => resolve(), 20));
      }
      return value;
    };
    try {
      await Promise.all([markDownloadManual('book-1'), deleteOfflineBook('book-2')]);
    } finally {
      AsyncStorage.getItem = originalGet;
    }
    const records = await readRecords();
    expect(records.map(record => record.bookId)).toEqual(['book-1']);
    expect(records[0].autoDownloaded).toBe(false);
  });

  it('vuelve a planificar si llega otro aviso mientras descarga', async () => {
    await enableSeries();
    const books = [makeBook(1), makeBook(2), makeBook(3), makeBook(4), makeBook(5)];
    let releaseGate!: () => void;
    const gate = new Promise<void>(resolve => {
      releaseGate = resolve;
    });
    let notifyStarted!: () => void;
    const started = new Promise<void>(resolve => {
      notifyStarted = resolve;
    });
    let gated = false;
    const { api } = makeApi(books, {
      onPages: async bookId => {
        if (!gated && bookId === 'book-1') {
          gated = true;
          notifyStarted();
          await gate;
        }
      },
    });

    const first = syncSeriesAutoDownloads({ api, credentials: SERVER_A, seriesId: 'series-1' });
    await started;
    await enqueueProgress('book-1', { page: 10, completed: true });
    const second = syncSeriesAutoDownloads({ api, credentials: SERVER_A, seriesId: 'series-1' });
    releaseGate();
    await Promise.all([first, second]);

    expect((await readRecords()).map(record => record.bookId).sort()).toEqual([
      'book-1',
      'book-2',
      'book-3',
      'book-4',
    ]);
  });

  it('vuelve a comprobar la red antes de cada número', async () => {
    await enableSeries();
    mockUnmetered.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    const books = [makeBook(1), makeBook(2)];
    const { api, pagesCalls } = makeApi(books);

    await syncSeriesAutoDownloads({ api, credentials: SERVER_A, seriesId: 'series-1' });

    expect(pagesCalls()).toBe(1);
    expect((await readRecords()).map(record => record.bookId)).toEqual(['book-1']);
  });
});

describe('metadatos de descargas sin conexión', () => {
  it('guarda serie, número, oneshot y etiquetas en una descarga nueva y conserva una antigua', async () => {
    const { downloadBook, getOfflineRecords } = require('../src/features/offline/offlineStore');
    const { getOfflineRecordText } = require('../src/features/offline/offlineNaming');
    await seedRecords([
      {
        bookId: 'book-old',
        seriesId: 'series-1',
        title: 'La Zarpa (2012-2019)',
        pages: [{ number: 1, fileName: '1.jpg', mediaType: 'image/jpeg' }],
        bytes: 100,
        downloadedAt: 1,
      },
    ]);

    await downloadBook({
      baseUrl: SERVER_A.baseUrl,
      headers: { Authorization: 'Basic x' },
      bookId: 'book-new',
      seriesId: 'series-1',
      serverId: SERVER_A.id,
      title: 'Tomo 2',
      seriesTitle: 'La Zarpa (2012-2019)',
      number: '2',
      oneshot: false,
      tags: ['tomo'],
      pages: [
        { number: 1, fileName: '1.jpg', mediaType: 'image/jpeg' },
        { number: 2, fileName: '2.jpg', mediaType: 'image/jpeg' },
      ],
    });

    const stored = await readRecords();
    const old = stored.find(record => record.bookId === 'book-old')!;
    const fresh = stored.find(record => record.bookId === 'book-new')!;
    expect(old).toEqual({
      bookId: 'book-old',
      seriesId: 'series-1',
      title: 'La Zarpa (2012-2019)',
      pages: [{ number: 1, fileName: '1.jpg', mediaType: 'image/jpeg' }],
      bytes: 100,
      downloadedAt: 1,
    });
    expect(fresh).toMatchObject({
      seriesTitle: 'La Zarpa (2012-2019)',
      number: '2',
      oneshot: false,
      tags: ['tomo'],
    });
    expect(getOfflineRecordText(old)).toEqual({ title: 'La Zarpa (2012-2019)' });
    expect(getOfflineRecordText(fresh)).toEqual({
      title: 'La Zarpa',
      subtitle: 'Tomo 2 · 2012 – 2019',
    });
    expect((await getOfflineRecords()).map((record: OfflineBookRecord) => record.bookId).sort()).toEqual([
      'book-new',
      'book-old',
    ]);
  });
});
