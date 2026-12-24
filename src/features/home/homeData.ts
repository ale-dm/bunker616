import { Book, ReadList } from '@shared/types/komga';

export const IDLE_DAYS_LIMIT = 60;
const DAY_MS = 24 * 60 * 60 * 1000;

// Un cómic con progreso antiguo no debe ocupar la tarjeta ni los primeros
// puestos de Inicio. Sin fecha de lectura (On Deck o datos parciales) se deja.
export function isRecentlyTouched(
  book: Pick<Book, 'readProgress'>,
  now = Date.now(),
  limitDays = IDLE_DAYS_LIMIT,
): boolean {
  const raw = book.readProgress?.readDate;
  if (!raw) {
    return true;
  }
  const time = Date.parse(raw);
  if (Number.isNaN(time)) {
    return true;
  }
  return now - time <= limitDays * DAY_MS;
}

export interface HeroBook {
  book: Book;
  source: 'inProgress' | 'onDeck';
}

// La tarjeta enseña lo último leído; si no hay nada en curso, lo que toca
// después (On Deck). Si no hay ninguno de los dos, no se pinta.
export function selectHeroBook(
  inProgress: readonly Book[],
  onDeck: readonly Book[],
  now = Date.now(),
): HeroBook | undefined {
  const active = inProgress.find(book => isRecentlyTouched(book, now));
  if (active) {
    return { book: active, source: 'inProgress' };
  }
  const next = onDeck.find(book => isRecentlyTouched(book, now));
  if (next) {
    return { book: next, source: 'onDeck' };
  }
  return undefined;
}

export interface ContinueReadingEntry {
  book: Book;
  /** Viene de On Deck: es el siguiente después de lo terminado. */
  next: boolean;
}

// Junta «En curso» y «A continuación» en una sola fila, sin repetir el cómic
// de la tarjeta ni los cómics que ya aparecen en otra lista. Lo que lleva más
// de 60 días sin tocarse no queda fuera: va al final, detrás de lo reciente y
// de los «Siguiente».
export function getContinueReadingBooks(
  inProgress: readonly Book[],
  onDeck: readonly Book[],
  heroId: string | undefined,
  now = Date.now(),
): ContinueReadingEntry[] {
  const seen = new Set<string>();
  if (heroId) {
    seen.add(heroId);
  }
  const recent: ContinueReadingEntry[] = [];
  const stale: ContinueReadingEntry[] = [];
  const addBook = (book: Book, next: boolean) => {
    if (seen.has(book.id)) {
      return;
    }
    seen.add(book.id);
    const entry = { book, next };
    if (isRecentlyTouched(book, now)) {
      recent.push(entry);
    } else {
      stale.push(entry);
    }
  };
  for (const book of inProgress) {
    addBook(book, false);
  }
  for (const book of onDeck) {
    addBook(book, true);
  }
  return [...recent, ...stale];
}

export const MAX_CONTINUE_GUIDE_ATTEMPTS = 3;

export interface HomeGuideEntry {
  guide: ReadList;
  totalCount: number;
  /** La guía contiene algún cómic de lo último leído (en curso o terminado). */
  started: boolean;
  /** Cómics de la guía entre lo último leído. */
  recentCount: number;
  /** Posición (0 = más reciente) del último cómic leído de la guía. */
  recentRank?: number;
  lastReadAt?: number;
  books?: Book[];
  readCount?: number;
}

function parseReadTime(book: Pick<Book, 'readProgress'>): number | undefined {
  const raw = book.readProgress?.readDate;
  if (!raw) {
    return undefined;
  }
  const time = Date.parse(raw);
  return Number.isNaN(time) ? undefined : time;
}

// Cruza los `bookIds` de las guías con lo último leído (en curso y terminado)
// para saber cuáles están empezadas y cuál es la más reciente sin pedir los
// cómics de cada guía. Las más recientes van delante; si lo último leído está
// en varias, gana la que tiene más cómics recientes y, si empatan, la más corta.
export function buildHomeGuideEntries(
  guides: readonly ReadList[],
  recentBooks: readonly Book[],
): HomeGuideEntry[] {
  const seen = new Set<string>();
  const unique: Book[] = [];
  for (const book of recentBooks) {
    if (seen.has(book.id)) {
      continue;
    }
    seen.add(book.id);
    unique.push(book);
  }
  const ordered = unique
    .map((book, index) => ({ book, time: parseReadTime(book), index }))
    .sort((a, b) => {
      if (a.time !== undefined && b.time !== undefined && a.time !== b.time) {
        return b.time - a.time;
      }
      if (a.time !== undefined && b.time === undefined) {
        return -1;
      }
      if (a.time === undefined && b.time !== undefined) {
        return 1;
      }
      return a.index - b.index;
    });
  const recentIndex = new Map<string, { rank: number; time?: number }>();
  ordered.forEach((item, rank) => {
    recentIndex.set(item.book.id, { rank, time: item.time });
  });

  return guides.map(guide => {
    const bookIds = Array.isArray(guide.bookIds) ? guide.bookIds : [];
    const matched: { rank: number; time?: number }[] = [];
    for (const bookId of bookIds) {
      const item = recentIndex.get(bookId);
      if (item) {
        matched.push(item);
      }
    }
    let recentRank: number | undefined;
    let lastReadAt: number | undefined;
    for (const item of matched) {
      if (recentRank === undefined || item.rank < recentRank) {
        recentRank = item.rank;
      }
      if (item.time !== undefined && (lastReadAt === undefined || item.time > lastReadAt)) {
        lastReadAt = item.time;
      }
    }
    return {
      guide,
      totalCount: bookIds.length,
      started: matched.length > 0,
      recentCount: matched.length,
      ...(recentRank !== undefined ? { recentRank } : {}),
      ...(lastReadAt !== undefined ? { lastReadAt } : {}),
    };
  });
}

function compareGuidesByRecent(a: HomeGuideEntry, b: HomeGuideEntry): number {
  if (a.started !== b.started) {
    return a.started ? -1 : 1;
  }
  if (!a.started) {
    return 0;
  }
  const rankA = a.recentRank ?? Number.MAX_SAFE_INTEGER;
  const rankB = b.recentRank ?? Number.MAX_SAFE_INTEGER;
  if (rankA !== rankB) {
    return rankA - rankB;
  }
  const timeA = a.lastReadAt ?? Number.NEGATIVE_INFINITY;
  const timeB = b.lastReadAt ?? Number.NEGATIVE_INFINITY;
  if (timeA !== timeB) {
    return timeB - timeA;
  }
  if (a.recentCount !== b.recentCount) {
    return b.recentCount - a.recentCount;
  }
  if (a.totalCount !== b.totalCount) {
    return a.totalCount - b.totalCount;
  }
  return 0;
}

// Las guías empezadas y más recientes van delante; las que no tienen lecturas
// recientes conservan el orden de Komga.
export function sortGuidesRecentFirst(entries: readonly HomeGuideEntry[]): HomeGuideEntry[] {
  return [...entries].sort(compareGuidesByRecent);
}

export function getContinueGuideCandidates(entries: readonly HomeGuideEntry[]): HomeGuideEntry[] {
  return sortGuidesRecentFirst(entries).filter(entry => entry.started);
}

export function getHomeGuideReadCount(books: readonly Book[]): number {
  return books.filter(book => book.readProgress?.completed === true).length;
}

function isBookStarted(book: Book): boolean {
  return (
    book.readProgress?.completed === true ||
    (typeof book.readProgress?.page === 'number' && book.readProgress.page > 0)
  );
}

export function isGuideStarted(entry: HomeGuideEntry): boolean {
  if (entry.started) {
    return true;
  }
  if ((entry.readCount ?? 0) > 0) {
    return true;
  }
  return (entry.books ?? []).some(isBookStarted);
}

export function isGuideInProgress(entry: HomeGuideEntry): boolean {
  const books = entry.books;
  if (!books || books.length === 0 || !books.some(isBookStarted)) {
    return false;
  }
  return books.some(book => book.readProgress?.completed !== true);
}

export function getContinueGuide(entries: readonly HomeGuideEntry[]): HomeGuideEntry | undefined {
  return sortGuidesRecentFirst(entries).find(isGuideInProgress);
}

export interface ContinueGuideItem {
  book: Book;
  position: number;
  total: number;
  current: boolean;
}

// Desde el primer cómic sin terminar (el de «Vas por aquí») y los siguientes
// pendientes, con su posición dentro de la guía.
export function getContinueGuideItems(
  entry: HomeGuideEntry,
  limit = 10,
): ContinueGuideItem[] {
  const books = entry.books ?? [];
  const startIndex = books.findIndex(book => book.readProgress?.completed !== true);
  if (startIndex < 0) {
    return [];
  }
  const items: ContinueGuideItem[] = [];
  for (let index = startIndex; index < books.length && items.length < limit; index += 1) {
    const book = books[index];
    if (book.readProgress?.completed === true) {
      continue;
    }
    items.push({
      book,
      position: index + 1,
      total: books.length,
      current: index === startIndex,
    });
  }
  return items;
}
