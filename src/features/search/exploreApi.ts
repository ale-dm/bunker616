import type { AxiosInstance } from 'axios';
import {
  getReadLists,
  getRecentBooksByCreated,
  getSeries,
  isNotFoundError,
  isUnsupportedConditionError,
  searchAuthors,
  searchBooks,
  searchNotableEntities,
  searchReadLists,
} from '@shared/api/komga';
import type { Book, ReadList, Series } from '@shared/types/komga';
import {
  buildGuideTypeGroups,
  CharacterResult,
  collectDiscoveryPeople,
  dedupeAuthorNames,
  DISCOVERY_BOOK_MAX_PAGES,
  DISCOVERY_BOOK_PAGE_SIZE,
  DISCOVERY_GUIDE_MAX_PAGES,
  DISCOVERY_GUIDE_PAGE_SIZE,
  ExplorePeopleSample,
  filterNotableCharacters,
  GuideTypeGroup,
  SEARCH_RESULT_LIMIT,
} from './exploreData';

function abortError(): Error {
  const error = new Error('Consulta cancelada');
  error.name = 'AbortError';
  return error;
}

function isUnavailableEndpoint(error: unknown): boolean {
  return isNotFoundError(error) || isUnsupportedConditionError(error);
}

export interface ExplorePeopleOptions {
  pageSize?: number;
  maxPages?: number;
  signal?: AbortSignal;
}

// Los personajes y autores con más cómics salen de una muestra acotada de
// cómics (como mucho 4 páginas de 500): Komga no tiene un endpoint que cuente
// por personaje o autor, y pedir uno a uno sería demasiado. Nunca se descarga
// la biblioteca entera sin límite. Si la muestra se corta, `truncated` avisa
// para no enseñar recuentos falsos.
export async function fetchExplorePeople(
  api: AxiosInstance,
  options: ExplorePeopleOptions = {},
): Promise<ExplorePeopleSample> {
  const pageSize = Math.max(1, options.pageSize ?? DISCOVERY_BOOK_PAGE_SIZE);
  const maxPages = Math.max(1, options.maxPages ?? DISCOVERY_BOOK_MAX_PAGES);
  const books: Book[] = [];
  let truncated = false;
  for (let page = 0; page < maxPages; page += 1) {
    if (options.signal?.aborted) {
      throw abortError();
    }
    const result = await getRecentBooksByCreated(api, page, pageSize, options.signal);
    const content = Array.isArray(result?.content) ? result.content : [];
    books.push(...content);
    if (
      content.length === 0 ||
      result?.last === true ||
      result?.totalPages === page + 1
    ) {
      break;
    }
    if (page === maxPages - 1) {
      truncated = true;
    }
  }
  return { ...collectDiscoveryPeople(books), truncated };
}

// Guías por tipo: se piden como mucho 5 páginas de 100 listas de lectura.
export async function fetchGuideTypeGroups(
  api: AxiosInstance,
  options: ExplorePeopleOptions = {},
): Promise<GuideTypeGroup[]> {
  const pageSize = Math.max(1, options.pageSize ?? DISCOVERY_GUIDE_PAGE_SIZE);
  const maxPages = Math.max(1, options.maxPages ?? DISCOVERY_GUIDE_MAX_PAGES);
  const guides: ReadList[] = [];
  for (let page = 0; page < maxPages; page += 1) {
    if (options.signal?.aborted) {
      throw abortError();
    }
    const result = await getReadLists(api, page, pageSize, options.signal);
    const content = Array.isArray(result?.content) ? result.content : [];
    guides.push(...content);
    if (
      content.length === 0 ||
      result?.last === true ||
      result?.totalPages === page + 1
    ) {
      break;
    }
  }
  return buildGuideTypeGroups(guides);
}

export interface ExploreSearchOptions {
  signal?: AbortSignal;
  readStatus?: 'UNREAD' | 'IN_PROGRESS';
  /** Personajes, guías y autores solo se piden en la búsqueda sin filtros. */
  includePeopleAndGuides: boolean;
  limit?: number;
}

export interface ExploreSearchData {
  characters: CharacterResult[];
  series: Series[];
  books: Book[];
  guides: ReadList[];
  authors: string[];
}

export async function searchExplore(
  api: AxiosInstance,
  term: string,
  options: ExploreSearchOptions,
): Promise<ExploreSearchData> {
  const trimmed = term.trim();
  const limit = options.limit ?? SEARCH_RESULT_LIMIT;
  const seriesPromise = getSeries(api, {
    search: trimmed,
    size: limit,
    readStatus: options.readStatus,
    signal: options.signal,
  }).then(result => result.content ?? []);
  const booksPromise = searchBooks(api, trimmed, limit, {
    readStatus: options.readStatus,
    signal: options.signal,
  }).then(result => result.content ?? []);

  if (!options.includePeopleAndGuides) {
    const [series, books] = await Promise.all([seriesPromise, booksPromise]);
    return { characters: [], series, books, guides: [], authors: [] };
  }

  const guidesPromise = searchReadLists(api, trimmed, limit, options.signal).then(
    result => result.content ?? [],
  );
  // Komga anterior a 1.29 no tiene /api/v3/notable-entities y los anteriores
  // a 1.20 no tienen /api/v2/authors: esos bloques quedan vacíos sin error.
  const charactersPromise = searchNotableEntities(api, {
    search: trimmed,
    size: 40,
    signal: options.signal,
  })
    .then(result => filterNotableCharacters(result.content))
    .catch(error => {
      if (isUnavailableEndpoint(error)) {
        return [] as CharacterResult[];
      }
      throw error;
    });
  const authorsPromise = searchAuthors(api, trimmed, 24, options.signal)
    .then(result => dedupeAuthorNames(result.content))
    .catch(error => {
      if (isUnavailableEndpoint(error)) {
        return [] as string[];
      }
      throw error;
    });

  const [series, books, guides, characters, authors] = await Promise.all([
    seriesPromise,
    booksPromise,
    guidesPromise,
    charactersPromise,
    authorsPromise,
  ]);
  return { characters, series, books, guides, authors };
}
