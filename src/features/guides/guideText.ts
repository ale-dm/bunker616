import { Book } from '@shared/types/komga';
import { getComicText } from '@shared/utils/comicNaming';

export type GuideType = 'Evento' | 'Personaje' | 'Época' | 'Etapa';

const GUIDE_TYPE_PATTERN =
  /^\s*(evento|personaje|época|epoca|etapa)(?![a-záéíóúüñ])[\s:·•\-–—|]*([\s\S]*)$/i;

const TYPE_LABELS: Record<string, GuideType> = {
  evento: 'Evento',
  personaje: 'Personaje',
  época: 'Época',
  epoca: 'Época',
  etapa: 'Etapa',
};

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export interface ParsedGuideName {
  name: string;
  type?: GuideType;
}

// El tipo de una guía sale del principio de su nombre («Evento: …»,
// «Personaje - …», «Época …», «Etapa …»). Si no se reconoce, no se pone.
export function parseGuideName(rawName: string | null | undefined): ParsedGuideName {
  const full = (rawName ?? '').trim();
  if (!full) {
    return { name: '' };
  }
  const match = full.match(GUIDE_TYPE_PATTERN);
  if (!match) {
    return { name: full };
  }
  const type = TYPE_LABELS[match[1].toLowerCase()];
  const rest = match[2].trim();
  if (!rest) {
    return { name: full, type };
  }
  return { name: rest, type };
}

export function getGuideReadCount(books: readonly Book[]): number {
  return books.filter(book => book.readProgress?.completed === true).length;
}

// Posición 1-based del primer cómic sin terminar (incluye los que están a medias).
export function getFirstUnreadPosition(books: readonly Book[]): number | undefined {
  const index = books.findIndex(book => book.readProgress?.completed !== true);
  return index >= 0 ? index + 1 : undefined;
}

export function getGuideProgressRatio(books: readonly Book[]): number | undefined {
  if (books.length === 0) {
    return undefined;
  }
  return getGuideReadCount(books) / books.length;
}

function formatReleaseDate(value: string | undefined): string | undefined {
  if (!value) {
    return undefined;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) {
    return undefined;
  }
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const day = Number(match[3]);
  const month = MONTHS[monthIndex];
  if (!month || !Number.isFinite(day) || day <= 0) {
    return undefined;
  }
  return `${day} ${month} ${year}`;
}

export function getGuideBookSubtitle(book: Book): string | undefined {
  const progress = book.readProgress;
  if (progress?.completed) {
    return 'Leído';
  }
  if (progress) {
    const page = typeof progress.page === 'number' && progress.page > 0 ? Math.round(progress.page) : 1;
    return `Vas por la página ${page}`;
  }
  const text = getComicText(book);
  const parts: string[] = [];
  if (text.volumeKind === 'tomo' && text.volumeLabel) {
    parts.push(text.volumeLabel);
  }
  const date = formatReleaseDate(book.metadata?.releaseDate) ?? text.years;
  if (date) {
    parts.push(date);
  }
  const pages = book.media?.pagesCount;
  if (typeof pages === 'number' && Number.isFinite(pages) && pages > 0) {
    parts.push(`${pages} ${pages === 1 ? 'página' : 'páginas'}`);
  }
  return parts.length > 0 ? parts.join(' · ') : undefined;
}

export interface GuideReadGroupRow {
  type: 'readGroup';
  readCount: number;
  expanded: boolean;
}

export interface GuideBookRow {
  type: 'book';
  book: Book;
  position: number;
  read: boolean;
}

export type GuideRow = GuideReadGroupRow | GuideBookRow;

// Los leídos se recogen arriba; los demás conservan el orden de Komga y su
// número de posición dentro de la guía.
export function buildGuideRows(books: readonly Book[], readExpanded: boolean): GuideRow[] {
  const readBooks: GuideBookRow[] = [];
  const unreadBooks: GuideBookRow[] = [];
  books.forEach((book, index) => {
    const read = book.readProgress?.completed === true;
    const row: GuideBookRow = { type: 'book', book, position: index + 1, read };
    if (read) {
      readBooks.push(row);
    } else {
      unreadBooks.push(row);
    }
  });
  const rows: GuideRow[] = [];
  if (readBooks.length > 0) {
    rows.push({ type: 'readGroup', readCount: readBooks.length, expanded: readExpanded });
    if (readExpanded) {
      rows.push(...readBooks);
    }
  }
  rows.push(...unreadBooks);
  return rows;
}

export interface GuideHeroCoverLayout {
  position: number;
  tilt: string;
}

const HERO_COVER_LAYOUTS: Record<number, GuideHeroCoverLayout[]> = {
  1: [{ position: 0, tilt: '0deg' }],
  2: [
    { position: -0.16, tilt: '-12deg' },
    { position: 0.16, tilt: '12deg' },
  ],
  3: [
    { position: -0.28, tilt: '-12deg' },
    { position: 0, tilt: '0deg' },
    { position: 0.28, tilt: '12deg' },
  ],
};

// Coloca las portadas de la cabecera centradas según cuántas haya (1, 2 o 3).
export function getGuideHeroCoverLayout(count: number): GuideHeroCoverLayout[] {
  if (count <= 0) {
    return [];
  }
  const base = HERO_COVER_LAYOUTS[Math.min(count, 3)] ?? HERO_COVER_LAYOUTS[3];
  return base.slice(0, count);
}
