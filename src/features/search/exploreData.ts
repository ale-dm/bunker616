import type { TabPillOption } from '@shared/components';
import type { Book, NotableEntity, ReadList } from '@shared/types/komga';
import { parseGuideName } from '@features/guides/guideText';
import type { OfflineBookRecord } from '@features/offline/offlineStore';

export type QuickFilter = '' | 'unread' | 'inprogress' | 'downloaded';

export const QUICK_FILTER_OPTIONS: readonly TabPillOption<QuickFilter>[] = [
  { value: 'unread', label: 'Sin empezar' },
  { value: 'inprogress', label: 'A medias' },
  { value: 'downloaded', label: 'Descargado' },
];

export function toggleQuickFilter(current: QuickFilter, value: QuickFilter): QuickFilter {
  return current === value ? '' : value;
}

export function getReadStatusForFilter(
  filter: QuickFilter,
): 'UNREAD' | 'IN_PROGRESS' | undefined {
  if (filter === 'unread') {
    return 'UNREAD';
  }
  if (filter === 'inprogress') {
    return 'IN_PROGRESS';
  }
  return undefined;
}

export function isQuickFilterActive(filter: QuickFilter): boolean {
  return filter !== '';
}

export const DISCOVERY_BOOK_PAGE_SIZE = 500;
export const DISCOVERY_BOOK_MAX_PAGES = 4;
export const DISCOVERY_GUIDE_PAGE_SIZE = 100;
export const DISCOVERY_GUIDE_MAX_PAGES = 5;
export const DISCOVERY_PEOPLE_LIMIT = 12;
export const SEARCH_RESULT_LIMIT = 12;

const CHARACTER_KINDS = ['character', 'team', 'location'] as const;

export interface ExplorePerson {
  key: string;
  name: string;
  kind?: string;
  count: number;
  coverBookId?: string;
}

export interface ExplorePeople {
  characters: ExplorePerson[];
  authors: ExplorePerson[];
}

// Personajes y autores con más cómics dentro de la muestra acotada de cómics
// (las primeras páginas que se piden, nunca la biblioteca entera). Cuenta un
// cómic una sola vez por persona aunque tenga varios papeles.
export function collectDiscoveryPeople(
  books: readonly Book[],
  limit = DISCOVERY_PEOPLE_LIMIT,
): ExplorePeople {
  const characters = new Map<string, ExplorePerson>();
  const authors = new Map<string, ExplorePerson>();

  for (const book of books) {
    if (!book?.id) {
      continue;
    }
    const seenCharacters = new Set<string>();
    for (const entity of book.metadata?.notableEntities ?? []) {
      const kind = (entity?.kind ?? '').trim().toLowerCase();
      const name = typeof entity?.name === 'string' ? entity.name.trim() : '';
      if (!name || !(CHARACTER_KINDS as readonly string[]).includes(kind)) {
        continue;
      }
      const key = `${kind}|${name.toLocaleLowerCase()}`;
      if (seenCharacters.has(key)) {
        continue;
      }
      seenCharacters.add(key);
      const existing = characters.get(key);
      if (existing) {
        existing.count += 1;
        existing.coverBookId = existing.coverBookId ?? book.id;
      } else {
        characters.set(key, { key, name, kind, count: 1, coverBookId: book.id });
      }
    }

    const seenAuthors = new Set<string>();
    for (const author of book.metadata?.authors ?? []) {
      const name = typeof author?.name === 'string' ? author.name.trim() : '';
      if (!name) {
        continue;
      }
      const key = name.toLocaleLowerCase();
      if (seenAuthors.has(key)) {
        continue;
      }
      seenAuthors.add(key);
      const existing = authors.get(key);
      if (existing) {
        existing.count += 1;
        existing.coverBookId = existing.coverBookId ?? book.id;
      } else {
        authors.set(key, { key, name, count: 1, coverBookId: book.id });
      }
    }
  }

  const top = (map: Map<string, ExplorePerson>) =>
    Array.from(map.values())
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
      .slice(0, Math.max(0, limit));

  return { characters: top(characters), authors: top(authors) };
}

export interface CharacterResult {
  name: string;
  kind: string;
}

// Resultados de /api/v3/notable-entities: se queda solo con personajes,
// equipos y lugares, sin repetir kind+nombre.
export function filterNotableCharacters(
  entities: readonly NotableEntity[],
  limit = SEARCH_RESULT_LIMIT,
): CharacterResult[] {
  const seen = new Set<string>();
  const result: CharacterResult[] = [];
  for (const entity of entities) {
    const kind = (entity?.kind ?? '').trim().toLowerCase();
    const name = typeof entity?.name === 'string' ? entity.name.trim() : '';
    if (!name || !(CHARACTER_KINDS as readonly string[]).includes(kind)) {
      continue;
    }
    const key = `${kind}|${name.toLocaleLowerCase()}`;
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    result.push({ name, kind });
    if (result.length >= limit) {
      break;
    }
  }
  return result;
}

export function dedupeAuthorNames(
  authors: readonly { name?: string | null }[],
  limit = SEARCH_RESULT_LIMIT,
): string[] {
  const seen = new Set<string>();
  const names: string[] = [];
  for (const author of authors) {
    const name = typeof author?.name === 'string' ? author.name.trim() : '';
    if (!name) {
      continue;
    }
    const key = name.toLocaleLowerCase();
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    names.push(name);
    if (names.length >= limit) {
      break;
    }
  }
  return names;
}

export type GuideType = 'Evento' | 'Personaje' | 'Época' | 'Etapa';

const GUIDE_TYPES: readonly GuideType[] = ['Evento', 'Personaje', 'Época', 'Etapa'];

const GUIDE_TYPE_PLURAL: Record<GuideType, string> = {
  Evento: 'Eventos',
  Personaje: 'Personajes',
  'Época': 'Épocas',
  Etapa: 'Etapas',
};

export interface GuideTypeGroup {
  type: GuideType;
  label: string;
  count: number;
  countLabel: string;
  coverBookIds: string[];
}

export function getGuideTypePlural(type: GuideType): string {
  return GUIDE_TYPE_PLURAL[type];
}

export function getGuideCountLabel(count: number): string {
  return `${Math.max(0, count)} ${count === 1 ? 'guía' : 'guías'}`;
}

// Agrupa las guías por su tipo (Eventos, Personajes, Épocas y Etapas) y toma
// hasta tres portadas de sus cómics para la tarjeta, sin pedir nada más.
export function buildGuideTypeGroups(guides: readonly ReadList[]): GuideTypeGroup[] {
  const groups = new Map<GuideType, { count: number; coverBookIds: string[] }>();
  for (const guide of guides) {
    const parsed = parseGuideName(guide?.name);
    if (!parsed.type) {
      continue;
    }
    const type = parsed.type as GuideType;
    let entry = groups.get(type);
    if (!entry) {
      entry = { count: 0, coverBookIds: [] };
      groups.set(type, entry);
    }
    entry.count += 1;
    for (const bookId of guide.bookIds ?? []) {
      if (entry.coverBookIds.length >= 3) {
        break;
      }
      if (typeof bookId === 'string' && bookId && !entry.coverBookIds.includes(bookId)) {
        entry.coverBookIds.push(bookId);
      }
    }
  }
  return GUIDE_TYPES.filter(type => groups.has(type)).map(type => {
    const entry = groups.get(type)!;
    return {
      type,
      label: getGuideTypePlural(type),
      count: entry.count,
      countLabel: getGuideCountLabel(entry.count),
      coverBookIds: entry.coverBookIds,
    };
  });
}

export interface DownloadedIds {
  bookIds: Set<string>;
  seriesIds: Set<string>;
}

export function getDownloadedIds(records: readonly OfflineBookRecord[]): DownloadedIds {
  const bookIds = new Set<string>();
  const seriesIds = new Set<string>();
  for (const record of records) {
    if (typeof record?.bookId === 'string' && record.bookId) {
      bookIds.add(record.bookId);
    }
    if (typeof record?.seriesId === 'string' && record.seriesId) {
      seriesIds.add(record.seriesId);
    }
  }
  return { bookIds, seriesIds };
}

export function filterBooksByDownloaded<T extends { id: string }>(
  books: readonly T[],
  downloaded: DownloadedIds,
  limit = SEARCH_RESULT_LIMIT,
): T[] {
  return books.filter(book => downloaded.bookIds.has(book.id)).slice(0, limit);
}

export function filterSeriesByDownloaded<T extends { id: string }>(
  series: readonly T[],
  downloaded: DownloadedIds,
  limit = SEARCH_RESULT_LIMIT,
): T[] {
  return series.filter(item => downloaded.seriesIds.has(item.id)).slice(0, limit);
}

export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase()
    .trim();
}

export function matchesOfflineTerm(record: OfflineBookRecord, term: string): boolean {
  const needle = normalizeSearchText(term);
  if (!needle) {
    return true;
  }
  const haystack = [record.title, record.seriesTitle, record.number]
    .filter((value): value is string => typeof value === 'string' && value.trim().length > 0)
    .map(normalizeSearchText);
  return haystack.some(value => value.includes(needle));
}

export function filterOfflineRecordsByTerm(
  records: readonly OfflineBookRecord[],
  term: string,
): OfflineBookRecord[] {
  if (!term.trim()) {
    return [...records];
  }
  return records.filter(record => matchesOfflineTerm(record, term));
}
