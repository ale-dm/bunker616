import { AxiosInstance, isAxiosError } from 'axios';
import {
  Author,
  Book,
  BookPage,
  Collection,
  Library,
  NotableEntity,
  Page,
  ReadList,
  Series,
  ThumbnailPoster,
  UserInfo,
} from '../types/komga';

// Komga siempre devuelve `content`, pero una respuesta vacía o un proxy
// intermedio pueden dejar el campo sin definir. Normalizamos aquí para que
// las pantallas no tengan que defenderse de ello.
function toPage<T>(data: Page<T> | null | undefined): Page<T> {
  return {
    content: data?.content ?? [],
    totalPages: data?.totalPages ?? 0,
    totalElements: data?.totalElements ?? 0,
    number: data?.number ?? 0,
    size: data?.size ?? 0,
    first: data?.first ?? true,
    last: data?.last ?? true,
  };
}

export async function getCurrentUser(
  api: AxiosInstance,
  timeoutMs?: number,
): Promise<UserInfo> {
  const { data } = await api.get<UserInfo>(
    '/api/v2/users/me',
    timeoutMs !== undefined ? { timeout: timeoutMs } : undefined,
  );
  return data;
}

export async function getLibraries(api: AxiosInstance): Promise<Library[]> {
  const { data } = await api.get<Library[]>('/api/v1/libraries');
  return data ?? [];
}

export async function getCollections(
  api: AxiosInstance,
  page = 0,
  size = 100,
): Promise<Page<Collection>> {
  const { data } = await api.get<Page<Collection>>('/api/v1/collections', {
    params: { page, size },
  });
  return toPage(data);
}

export async function getCollectionSeries(
  api: AxiosInstance,
  collectionId: string,
  page = 0,
  size = 24,
): Promise<Page<Series>> {
  const { data } = await api.get<Page<Series>>(
    `/api/v1/collections/${collectionId}/series`,
    { params: { page, size } },
  );
  return toPage(data);
}

export function collectionThumbnailUrl(baseUrl: string, collectionId: string): string {
  return `${baseUrl}/api/v1/collections/${collectionId}/thumbnail`;
}

export async function getReadLists(
  api: AxiosInstance,
  page = 0,
  size = 100,
  signal?: AbortSignal,
  search?: string,
): Promise<Page<ReadList>> {
  const { data } = await api.get<Page<ReadList>>('/api/v1/readlists', {
    params: {
      page,
      size,
      ...(search?.trim() ? { search: search.trim() } : {}),
    },
    ...(signal ? { signal } : {}),
  });
  return toPage(data);
}

export async function searchReadLists(
  api: AxiosInstance,
  term: string,
  size = 12,
  signal?: AbortSignal,
): Promise<Page<ReadList>> {
  return getReadLists(api, 0, size, signal, term);
}

export async function getAllReadLists(
  api: AxiosInstance,
  pageSize = 100,
  signal?: AbortSignal,
): Promise<ReadList[]> {
  const lists: ReadList[] = [];
  let page = 0;
  let totalPages = 1;
  while (page < totalPages) {
    if (signal?.aborted) {
      throw abortError();
    }
    const result = await getReadLists(api, page, pageSize, signal);
    lists.push(...result.content);
    totalPages = result.totalPages || page + 1;
    if (result.content.length === 0) {
      break;
    }
    if (result.last) {
      break;
    }
    page += 1;
  }
  return lists;
}

export async function getReadListBooks(
  api: AxiosInstance,
  readListId: string,
  page = 0,
  size = 200,
  readStatus?: 'READ' | 'UNREAD' | 'IN_PROGRESS',
): Promise<Page<Book>> {
  const { data } = await api.get<Page<Book>>(
    `/api/v1/readlists/${readListId}/books`,
    {
      params: {
        page,
        size,
        ...(readStatus ? { read_status: readStatus } : {}),
      },
    },
  );
  return toPage(data);
}

export async function getAllReadListBooks(
  api: AxiosInstance,
  readListId: string,
  pageSize = 200,
): Promise<Book[]> {
  const books: Book[] = [];
  let page = 0;
  let totalPages = 1;
  while (page < totalPages) {
    const result = await getReadListBooks(api, readListId, page, pageSize);
    books.push(...result.content);
    totalPages = result.totalPages || page + 1;
    if (result.content.length === 0) {
      break;
    }
    if (result.last) {
      break;
    }
    page += 1;
  }
  return books;
}

export async function getNextBookInReadList(
  api: AxiosInstance,
  readListId: string,
  bookId: string,
): Promise<Book | null> {
  try {
    const { data } = await api.get<Book>(
      `/api/v1/readlists/${readListId}/books/${bookId}/next`,
    );
    return data ?? null;
  } catch (error) {
    if (isAxiosError(error) && error.response?.status === 404) {
      return null;
    }
    throw error;
  }
}

export async function getReadListThumbnails(
  api: AxiosInstance,
  readListId: string,
): Promise<ThumbnailPoster[]> {
  const { data } = await api.get<ThumbnailPoster[]>(
    `/api/v1/readlists/${readListId}/thumbnails`,
  );
  return data ?? [];
}

export async function getReadListsByBookId(
  api: AxiosInstance,
  bookId: string,
): Promise<ReadList[]> {
  const { data } = await api.get<ReadList[]>(`/api/v1/books/${bookId}/readlists`);
  return data ?? [];
}

export function readListThumbnailUrl(baseUrl: string, readListId: string): string {
  return `${baseUrl}/api/v1/readlists/${readListId}/thumbnail`;
}

// Komga soporta filtros de campo dentro del propio parámetro `search`
// (ver https://komga.org/docs/guides/search), p. ej. "batman author:(sean
// murphy) genre:action status:ongoing". No hace falta ningún parámetro
// nuevo en la API: basta con construir bien el string de búsqueda.
export interface SeriesSearchFilters {
  title?: string;
  author?: string;
  genre?: string;
  status?: 'ongoing' | 'ended' | 'hiatus' | 'abandoned';
}

export function buildSeriesSearchQuery(filters: SeriesSearchFilters): string {
  const parts: string[] = [];
  if (filters.title?.trim()) {
    parts.push(filters.title.trim());
  }
  if (filters.author?.trim()) {
    parts.push(`author:(${filters.author.trim()})`);
  }
  if (filters.genre?.trim()) {
    const genre = filters.genre.trim();
    parts.push(genre.includes(' ') ? `genre:"${genre}"` : `genre:${genre}`);
  }
  if (filters.status) {
    parts.push(`status:${filters.status}`);
  }
  return parts.join(' ');
}

export type SeriesSort = 'title' | 'recent' | 'readDate' | 'modified';

const SERIES_SORT_PARAMS: Record<SeriesSort, string> = {
  title: 'metadata.titleSort,asc',
  recent: 'createdDate,desc',
  readDate: 'readDate,desc',
  modified: 'lastModifiedDate,desc',
};

export async function getSeriesById(api: AxiosInstance, seriesId: string): Promise<Series> {
  const { data } = await api.get<Series>(`/api/v1/series/${seriesId}`);
  return data;
}

export async function getSeries(
  api: AxiosInstance,
  opts: {
    libraryId?: string;
    search?: string;
    page?: number;
    size?: number;
    sort?: SeriesSort;
    readStatus?: 'UNREAD' | 'IN_PROGRESS' | 'READ';
    signal?: AbortSignal;
  },
): Promise<Page<Series>> {
  const { data } = await api.get<Page<Series>>('/api/v1/series', {
    params: {
      library_id: opts.libraryId,
      search: opts.search || undefined,
      page: opts.page ?? 0,
      size: opts.size ?? 24,
      sort: SERIES_SORT_PARAMS[opts.sort ?? 'title'],
      read_status: opts.readStatus,
    },
    ...(opts.signal ? { signal: opts.signal } : {}),
  });
  return toPage(data);
}

export async function getBooksInProgress(api: AxiosInstance, size = 10): Promise<Page<Book>> {
  const { data } = await api.get<Page<Book>>('/api/v1/books', {
    params: { read_status: 'IN_PROGRESS', sort: 'readProgress.readDate,desc', size },
  });
  return toPage(data);
}

export async function getBooksRead(api: AxiosInstance, size = 10): Promise<Page<Book>> {
  const { data } = await api.get<Page<Book>>('/api/v1/books', {
    params: { read_status: 'READ', sort: 'readProgress.readDate,desc', size },
  });
  return toPage(data);
}

// Primera lectura pendiente de las series que ya se han empezado (On Deck de Komga).
export async function getOnDeck(api: AxiosInstance, size = 10): Promise<Page<Book>> {
  const { data } = await api.get<Page<Book>>('/api/v1/books/ondeck', {
    params: { page: 0, size },
  });
  return toPage(data);
}

// Cómics más recientes por fecha de creación, para contar novedades de las
// series seguidas sin una petición por serie (#120).
export async function getRecentBooksByCreated(
  api: AxiosInstance,
  page = 0,
  size = 500,
  signal?: AbortSignal,
): Promise<Page<Book>> {
  const { data } = await api.get<Page<Book>>('/api/v1/books', {
    params: { page, size, sort: 'createdDate,desc' },
    ...(signal ? { signal } : {}),
  });
  return toPage(data);
}

export async function searchBooks(
  api: AxiosInstance,
  term: string,
  size = 20,
  options: { readStatus?: 'UNREAD' | 'IN_PROGRESS' | 'READ'; signal?: AbortSignal } = {},
): Promise<Page<Book>> {
  const { data } = await api.get<Page<Book>>('/api/v1/books', {
    params: {
      search: term,
      size,
      ...(options.readStatus ? { read_status: options.readStatus } : {}),
    },
    ...(options.signal ? { signal: options.signal } : {}),
  });
  return toPage(data);
}

interface RawNotableEntityPage {
  content?: NotableEntity[];
  page?: number;
  size?: number;
  totalElements?: number;
  totalPages?: number;
  first?: boolean;
  last?: boolean;
}

// GET /api/v3/notable-entities (Komga 1.29+). Devuelve PageResponse con
// `page` en vez de `number`; se normaliza a Page para el resto de la app.
export async function searchNotableEntities(
  api: AxiosInstance,
  opts: {
    search?: string;
    kind?: string;
    page?: number;
    size?: number;
    signal?: AbortSignal;
  } = {},
): Promise<Page<NotableEntity>> {
  const page = opts.page ?? 0;
  const { data } = await api.get<RawNotableEntityPage>('/api/v3/notable-entities', {
    params: {
      page,
      size: opts.size ?? 20,
      ...(opts.search?.trim() ? { search: opts.search.trim() } : {}),
      ...(opts.kind?.trim() ? { kind: opts.kind.trim() } : {}),
    },
    ...(opts.signal ? { signal: opts.signal } : {}),
  });
  const totalPages = data?.totalPages ?? 0;
  const number = typeof data?.page === 'number' ? data.page : page;
  return {
    content: Array.isArray(data?.content) ? data!.content : [],
    totalPages,
    totalElements: data?.totalElements ?? 0,
    number,
    size: data?.size ?? 0,
    first: data?.first ?? number === 0,
    last: data?.last ?? (totalPages === 0 || number >= totalPages - 1),
  };
}

// GET /api/v2/authors (Komga 1.20+): devuelve nombre y papel; la pantalla
// quita los nombres repetidos.
export async function searchAuthors(
  api: AxiosInstance,
  term: string,
  size = 20,
  signal?: AbortSignal,
): Promise<Page<Author>> {
  const { data } = await api.get<Page<Author>>('/api/v2/authors', {
    params: {
      page: 0,
      size,
      ...(term.trim() ? { search: term.trim() } : {}),
    },
    ...(signal ? { signal } : {}),
  });
  return toPage(data);
}

// Condiciones de POST /api/v1/books/list y /api/v1/series/list (Komga 1.19+;
// notableEntity necesita 1.29). Se construyen aquí para que las pantallas no
// repitan la forma del cuerpo.
export type SearchCondition = Record<string, unknown>;

export function buildNotableEntityCondition(name: string, kind = 'character'): SearchCondition {
  return { notableEntity: { operator: 'is', value: { kind, name } } };
}

// Sin rol, Komga busca al autor en cualquier papel (guion, dibujo, tinta…)
// y devuelve cada cómic una sola vez aunque tenga varios.
export function buildAuthorCondition(name: string, role?: string): SearchCondition {
  return {
    author: {
      operator: 'is',
      value: { name, ...(role ? { role } : {}) },
    },
  };
}

export function buildReadStatusCondition(
  status: 'READ' | 'UNREAD' | 'IN_PROGRESS',
): SearchCondition {
  return { readStatus: { operator: 'is', value: status } };
}

export function combineConditions(conditions: readonly SearchCondition[]): SearchCondition {
  if (conditions.length === 1) {
    return conditions[0];
  }
  return { allOf: [...conditions] };
}

export interface ConditionPageOptions {
  page?: number;
  size?: number;
  sort?: string;
  signal?: AbortSignal;
}

export function isUnsupportedConditionError(error: unknown): boolean {
  return isAxiosError(error) && error.response?.status === 400;
}

export function isNotFoundError(error: unknown): boolean {
  return isAxiosError(error) && error.response?.status === 404;
}

function abortError(): Error {
  const error = new Error('Consulta cancelada');
  error.name = 'AbortError';
  return error;
}

export async function listBooksByCondition(
  api: AxiosInstance,
  condition: SearchCondition,
  opts: ConditionPageOptions = {},
): Promise<Page<Book>> {
  if (opts.signal?.aborted) {
    throw abortError();
  }
  const { data } = await api.post<Page<Book>>(
    '/api/v1/books/list',
    { condition },
    {
      params: {
        page: opts.page ?? 0,
        size: opts.size ?? 24,
        ...(opts.sort ? { sort: opts.sort } : {}),
      },
      ...(opts.signal ? { signal: opts.signal } : {}),
    },
  );
  return toPage(data);
}

export async function listSeriesByCondition(
  api: AxiosInstance,
  condition: SearchCondition,
  opts: ConditionPageOptions = {},
): Promise<Page<Series>> {
  if (opts.signal?.aborted) {
    throw abortError();
  }
  const { data } = await api.post<Page<Series>>(
    '/api/v1/series/list',
    { condition },
    {
      params: {
        page: opts.page ?? 0,
        size: opts.size ?? 100,
        ...(opts.sort ? { sort: opts.sort } : {}),
      },
      ...(opts.signal ? { signal: opts.signal } : {}),
    },
  );
  return toPage(data);
}

export async function getAllBooksByCondition(
  api: AxiosInstance,
  condition: SearchCondition,
  opts: { pageSize?: number; sort?: string; signal?: AbortSignal } = {},
): Promise<Book[]> {
  const pageSize = opts.pageSize ?? 500;
  const books: Book[] = [];
  let page = 0;
  let totalPages = 1;
  while (page < totalPages) {
    const result = await listBooksByCondition(api, condition, {
      page,
      size: pageSize,
      sort: opts.sort,
      signal: opts.signal,
    });
    books.push(...result.content);
    totalPages = result.totalPages || page + 1;
    if (result.content.length === 0 || result.last) {
      break;
    }
    page += 1;
  }
  return books;
}

export async function getAllSeriesByCondition(
  api: AxiosInstance,
  condition: SearchCondition,
  opts: { pageSize?: number; sort?: string; signal?: AbortSignal } = {},
): Promise<Series[]> {
  const pageSize = opts.pageSize ?? 500;
  const series: Series[] = [];
  let page = 0;
  let totalPages = 1;
  while (page < totalPages) {
    const result = await listSeriesByCondition(api, condition, {
      page,
      size: pageSize,
      sort: opts.sort,
      signal: opts.signal,
    });
    series.push(...result.content);
    totalPages = result.totalPages || page + 1;
    if (result.content.length === 0 || result.last) {
      break;
    }
    page += 1;
  }
  return series;
}

export async function getBook(
  api: AxiosInstance,
  bookId: string,
): Promise<Book> {
  const { data } = await api.get<Book>(`/api/v1/books/${bookId}`);
  return data;
}

export async function getSeriesBooks(
  api: AxiosInstance,
  seriesId: string,
  page = 0,
  size = 100,
): Promise<Page<Book>> {
  const { data } = await api.get<Page<Book>>(
    `/api/v1/series/${seriesId}/books`,
    { params: { page, size, sort: 'metadata.numberSort,asc' } },
  );
  return toPage(data);
}

// Todos los cómics de una serie, página a página (una serie de varios cientos
// no se queda en los primeros 500).
export async function getAllSeriesBooks(
  api: AxiosInstance,
  seriesId: string,
  pageSize = 500,
): Promise<Book[]> {
  const books: Book[] = [];
  let page = 0;
  let totalPages = 1;
  while (page < totalPages) {
    const result = await getSeriesBooks(api, seriesId, page, pageSize);
    books.push(...result.content);
    totalPages = result.totalPages || page + 1;
    if (result.content.length === 0 || result.last) {
      break;
    }
    page += 1;
  }
  return books;
}

export async function getBookPages(
  api: AxiosInstance,
  bookId: string,
): Promise<BookPage[]> {
  const { data } = await api.get<BookPage[]>(
    `/api/v1/books/${bookId}/pages`,
  );
  return data ?? [];
}

export async function updateReadProgress(
  api: AxiosInstance,
  bookId: string,
  payload: { page: number; completed: boolean },
): Promise<void> {
  // Komga exige page > 0 en el PATCH: desmarcar sin página es borrar el
  // progreso con DELETE (sirve también para pendientes antiguos de la cola).
  if (payload.completed === false && payload.page <= 0) {
    await api.delete(`/api/v1/books/${bookId}/read-progress`);
    return;
  }
  await api.patch(`/api/v1/books/${bookId}/read-progress`, payload);
}

export function seriesThumbnailUrl(baseUrl: string, seriesId: string): string {
  return `${baseUrl}/api/v1/series/${seriesId}/thumbnail`;
}

export function bookThumbnailUrl(baseUrl: string, bookId: string): string {
  return `${baseUrl}/api/v1/books/${bookId}/thumbnail`;
}

export function bookPageUrl(
  baseUrl: string,
  bookId: string,
  pageNumber: number,
): string {
  return `${baseUrl}/api/v1/books/${bookId}/pages/${pageNumber}`;
}

// Miniatura de una página (Komga la recorta a 300 px por el lado mayor).
export function bookPageThumbnailUrl(
  baseUrl: string,
  bookId: string,
  pageNumber: number,
): string {
  return `${baseUrl}/api/v1/books/${bookId}/pages/${pageNumber}/thumbnail`;
}
