import { Book, ReadList } from '../src/shared/types/komga';
import {
  getContinueGuide,
  getContinueGuideItems,
  getContinueReadingBooks,
  HomeGuideEntry,
  isRecentlyTouched,
  selectHeroBook,
  sortGuidesStartedFirst,
} from '../src/features/home/homeData';

const NOW = Date.parse('2026-12-24T12:00:00.000Z');
const DAY_MS = 24 * 60 * 60 * 1000;

function daysAgo(days: number): string {
  return new Date(NOW - days * DAY_MS).toISOString();
}

function book(
  id: string,
  options: { page?: number; completed?: boolean; readDate?: string } = {},
): Book {
  return {
    id,
    seriesId: `series-${id}`,
    libraryId: 'lib',
    name: id,
    number: 1,
    media: { status: 'READY', pagesCount: 28 },
    metadata: { title: id, number: '1', tags: ['grapa'] },
    ...(options.page !== undefined || options.completed || options.readDate
      ? {
          readProgress: {
            page: options.page ?? 0,
            completed: options.completed === true,
            ...(options.readDate ? { readDate: options.readDate } : {}),
          },
        }
      : {}),
  };
}

function guide(id: string, bookIds: string[]): ReadList {
  return { id, name: `Evento: ${id}`, ordered: true, bookIds };
}

describe('regla de 60 días y tarjeta de Inicio', () => {
  it('considera reciente hasta 60 días y descarta lo que lleva más', () => {
    expect(isRecentlyTouched(book('a', { page: 3, readDate: daysAgo(60) }), NOW)).toBe(true);
    const justOver = new Date(NOW - 60 * DAY_MS - 1).toISOString();
    expect(isRecentlyTouched(book('b', { page: 3, readDate: justOver }), NOW)).toBe(false);
    expect(isRecentlyTouched(book('c', { page: 3 }), NOW)).toBe(true);
  });

  it('la tarjeta elige lo último en curso y salta lo que lleva más de 60 días', () => {
    const stale = book('viejo', { page: 5, readDate: daysAgo(90) });
    const recent = book('reciente', { page: 12, readDate: daysAgo(2) });
    const next = book('siguiente');

    expect(selectHeroBook([stale, recent], [next], NOW)).toEqual({
      book: recent,
      source: 'inProgress',
    });
    expect(selectHeroBook([stale], [next], NOW)).toEqual({ book: next, source: 'onDeck' });
    expect(selectHeroBook([stale], [], NOW)).toBeUndefined();
  });

  it('la fila «Seguir leyendo» junta las listas, no repite la tarjeta y deja lo viejo al final', () => {
    const hero = book('hero', { page: 12, readDate: daysAgo(1) });
    const active = book('active', { page: 4, readDate: daysAgo(3) });
    const stale = book('stale', { page: 4, readDate: daysAgo(100) });
    const next = book('next');
    const duplicate = book('active', { page: 4, readDate: daysAgo(3) });

    const entries = getContinueReadingBooks([hero, active, stale], [next, duplicate], hero.id, NOW);
    expect(entries.map(entry => [entry.book.id, entry.next])).toEqual([
      ['active', false],
      ['next', true],
      ['stale', false],
    ]);
  });
});

describe('guías de Inicio', () => {
  const entries: HomeGuideEntry[] = [
    {
      guide: guide('sin-empezar', ['a', 'b']),
      books: [book('a'), book('b')],
      readCount: 0,
      totalCount: 2,
      hasOwnCover: false,
    },
    {
      guide: guide('empezada', ['c', 'd', 'e']),
      books: [
        book('c', { completed: true, readDate: daysAgo(10) }),
        book('d', { page: 5, readDate: daysAgo(1) }),
        book('e'),
      ],
      readCount: 1,
      totalCount: 3,
      hasOwnCover: false,
    },
  ];

  it('pone primero las empezadas y elige la que está a medias', () => {
    const sorted = sortGuidesStartedFirst(entries);
    expect(sorted.map(entry => entry.guide.id)).toEqual(['empezada', 'sin-empezar']);
    expect(getContinueGuide(entries)?.guide.id).toBe('empezada');
  });

  it('«Sigue con» empieza en el primer sin terminar y conserva la posición en la guía', () => {
    const selected = getContinueGuide(entries)!;
    const items = getContinueGuideItems(selected);
    expect(items.map(item => [item.book.id, item.position, item.total, item.current])).toEqual([
      ['d', 2, 3, true],
      ['e', 3, 3, false],
    ]);
  });
});
