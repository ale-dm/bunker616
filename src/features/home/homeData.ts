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

export interface HomeGuideEntry {
  guide: ReadList;
  books?: Book[];
  readCount?: number;
  totalCount: number;
  hasOwnCover: boolean;
}

export function getHomeGuideReadCount(books: readonly Book[]): number {
  return books.filter(book => book.readProgress?.completed === true).length;
}

export function isGuideStarted(entry: HomeGuideEntry): boolean {
  if ((entry.readCount ?? 0) > 0) {
    return true;
  }
  return (entry.books ?? []).some(
    book =>
      book.readProgress?.completed === true ||
      (typeof book.readProgress?.page === 'number' && book.readProgress.page > 0),
  );
}

export function isGuideInProgress(entry: HomeGuideEntry): boolean {
  if (!entry.books || entry.books.length === 0 || !isGuideStarted(entry)) {
    return false;
  }
  return entry.books.some(book => book.readProgress?.completed !== true);
}

// Las guías empezadas van delante; dentro de cada grupo se conserva el orden
// que devuelve Komga.
export function sortGuidesStartedFirst(entries: readonly HomeGuideEntry[]): HomeGuideEntry[] {
  return [
    ...entries.filter(isGuideStarted),
    ...entries.filter(entry => !isGuideStarted(entry)),
  ];
}

export function getContinueGuide(entries: readonly HomeGuideEntry[]): HomeGuideEntry | undefined {
  return sortGuidesStartedFirst(entries).find(isGuideInProgress);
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
