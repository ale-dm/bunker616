import { Book, NotableEntity } from '@shared/types/komga';
import { getComicText } from '@shared/utils/comicNaming';
import type { OfflineBookRecord } from '@features/offline/offlineStore';

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

const EDITION_START =
  /^(?:edici[oó]n(?:\s+original)?|contenido|contiene|recopila|incluye|re[cúu]ne|este\s+(?:tomo|volumen|n[uú]mero|libro)|publicado\s+originalmente|originally\s+published|collects|contains|this\s+(?:volume|book|issue))\b/i;

const ROLE_LABELS: Record<string, string> = {
  writer: 'Guion',
  penciller: 'Dibujo',
  inker: 'Tinta',
  colorist: 'Color',
  letterer: 'Rotulación',
  editor: 'Edición',
  cover: 'Portada',
};

export interface FichaSummary {
  story?: string;
  edition?: string;
}

export interface NotableGroups {
  characters: NotableEntity[];
  issues: NotableEntity[];
}

export interface AuthorGroup {
  role: string;
  names: string[];
}

// Separa el párrafo técnico de edición (si lo hay y va primero) de la
// historia, para que la sinopsis enseñe primero la historia y la línea de
// edición pase a «Detalles».
export function splitSummary(summary: string | null | undefined): FichaSummary {
  const raw = (summary ?? '').trim();
  if (!raw) {
    return {};
  }
  const paragraphs = raw
    .split(/\r?\n\s*\r?\n/)
    .map(paragraph => paragraph.trim())
    .filter(Boolean);
  if (paragraphs.length > 1 && EDITION_START.test(paragraphs[0])) {
    const edition = paragraphs[0];
    const story = paragraphs.slice(1).join('\n\n').trim();
    return story ? { edition, story } : { edition };
  }
  if (paragraphs.length === 1 && /\r?\n/.test(paragraphs[0])) {
    const lines = paragraphs[0]
      .split(/\r?\n/)
      .map(line => line.trim())
      .filter(Boolean);
    if (lines.length > 1 && EDITION_START.test(lines[0])) {
      const edition = lines[0];
      const story = lines.slice(1).join('\n\n').trim();
      return story ? { edition, story } : { edition };
    }
  }
  if (paragraphs.length >= 1 && EDITION_START.test(paragraphs[0])) {
    const edition = paragraphs[0];
    const story = paragraphs.slice(1).join('\n\n').trim();
    return story ? { edition, story } : { edition };
  }
  return { story: raw };
}

export function formatFichaDate(value: string | null | undefined, yearOnly = false): string | undefined {
  const raw = (value ?? '').trim();
  if (!raw) {
    return undefined;
  }
  const full = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(raw);
  if (full) {
    const year = Number(full[1]);
    if (yearOnly) {
      return String(year);
    }
    const monthIndex = Number(full[2]) - 1;
    const day = Number(full[3]);
    const month = MONTHS[monthIndex];
    if (month && Number.isFinite(day) && day > 0) {
      return `${day} ${month} ${year}`;
    }
    return String(year);
  }
  const year = /^(\d{4})/.exec(raw);
  if (year) {
    return year[1];
  }
  return undefined;
}

export interface FichaHeaderText {
  heading: string;
  title: string;
  meta?: string;
}

export function getFichaHeaderText(
  book: Book,
  options: { issueCount?: number } = {},
): FichaHeaderText {
  const text = getComicText(book);
  const seriesHeading = [text.seriesName || text.title, text.volumeKind === 'numero' ? text.volumeLabel : undefined]
    .filter(Boolean)
    .join(' ');
  const heading = seriesHeading.toUpperCase();
  const title =
    text.volumeKind === 'tomo' && text.volumeLabel
      ? `${text.volumeLabel} · ${text.title}`
      : text.title || text.seriesName || '';
  const pages = book.media?.pagesCount;
  const date = formatFichaDate(book.metadata?.releaseDate, text.volumeKind === 'tomo');
  const metaParts: string[] = [];
  if (date) {
    metaParts.push(date);
  }
  if (typeof pages === 'number' && Number.isFinite(pages) && pages > 0) {
    metaParts.push(`${pages} ${pages === 1 ? 'página' : 'páginas'}`);
  }
  if (text.volumeKind === 'tomo' && options.issueCount && options.issueCount > 0) {
    metaParts.push(
      `${options.issueCount} ${options.issueCount === 1 ? 'número' : 'números'} dentro`,
    );
  }
  return {
    heading,
    title,
    ...(metaParts.length > 0 ? { meta: metaParts.join(' · ') } : {}),
  };
}

export function getNotableGroups(book: Book | undefined): NotableGroups {
  const characters: NotableEntity[] = [];
  const issues: NotableEntity[] = [];
  const seenCharacters = new Set<string>();
  const seenIssues = new Set<string>();
  for (const entity of book?.metadata?.notableEntities ?? []) {
    if (!entity || typeof entity.name !== 'string' || !entity.name.trim()) {
      continue;
    }
    const kind = (entity.kind ?? '').trim().toLowerCase();
    const name = entity.name.trim();
    if (kind === 'issue') {
      const key = name.toLowerCase();
      if (!seenIssues.has(key)) {
        seenIssues.add(key);
        issues.push({ kind, name });
      }
    } else if (kind === 'character' || kind === 'team' || kind === 'location') {
      const key = name.toLowerCase();
      if (!seenCharacters.has(key)) {
        seenCharacters.add(key);
        characters.push({ kind, name });
      }
    }
  }
  return { characters, issues };
}

export function getPrimaryAuthor(book: Book | undefined): string | undefined {
  const authors = book?.metadata?.authors ?? [];
  const named = authors.filter(author => typeof author?.name === 'string' && author.name.trim());
  const writer = named.find(author => author.role?.toLowerCase() === 'writer');
  return (writer ?? named[0])?.name.trim() || undefined;
}

export function buildAuthorSearchQuery(name: string): string {
  const clean = name.replace(/["()]/g, ' ').replace(/\s+/g, ' ').trim();
  return `author:("${clean}")`;
}

export function groupAuthors(book: Book | undefined): AuthorGroup[] {
  const groups = new Map<string, string[]>();
  for (const author of book?.metadata?.authors ?? []) {
    const name = typeof author?.name === 'string' ? author.name.trim() : '';
    if (!name) {
      continue;
    }
    const roleKey = (author.role ?? '').trim();
    const role = ROLE_LABELS[roleKey.toLowerCase()] ?? roleKey;
    const names = groups.get(role) ?? [];
    if (!names.includes(name)) {
      names.push(name);
    }
    groups.set(role, names);
  }
  return [...groups.entries()].map(([role, names]) => ({ role, names }));
}

export function getGuidePosition(
  guide: { bookIds?: readonly string[] | null },
  bookId: string,
): { position: number; total: number } | undefined {
  const ids = guide.bookIds ?? [];
  const index = ids.indexOf(bookId);
  if (index < 0 || ids.length === 0) {
    return undefined;
  }
  return { position: index + 1, total: ids.length };
}

export function resolveSwipeBook<T>(dx: number, previous: T | undefined, next: T | undefined): T | undefined {
  if (dx <= -48) {
    return next;
  }
  if (dx >= 48) {
    return previous;
  }
  return undefined;
}

// Convierte una descarga antigua o nueva en un cómic mínimo para la ficha
// sin conexión. Los campos que falten se omiten.
export function offlineRecordToBook(record: OfflineBookRecord): Book {
  const numericNumber = Number(record.number);
  return {
    id: record.bookId,
    seriesId: record.seriesId ?? '',
    libraryId: '',
    name: record.title,
    number: Number.isFinite(numericNumber) && numericNumber > 0 ? numericNumber : 1,
    oneshot: record.oneshot,
    media: {
      status: 'READY',
      pagesCount: record.pages.length,
    },
    metadata: {
      title: record.title,
      number: record.number ?? '',
      tags: record.tags ?? [],
    },
    ...(record.seriesTitle ? { seriesTitle: record.seriesTitle } : {}),
  };
}
