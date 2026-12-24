import { Book, ReadList } from '../src/shared/types/komga';
import {
  buildHomeGuideEntries,
  getContinueGuide,
  getContinueGuideCandidates,
  getContinueGuideItems,
  getContinueReadingBooks,
  HomeGuideEntry,
  isRecentlyTouched,
  selectHeroBook,
  sortGuidesRecentFirst,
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
  it('pone primero las guías más recientes y elige la de lo último leído aunque vaya después', () => {
    const guides = [
      guide('alfabetica', ['a', 'b']),
      guide('ultima', ['c', 'd']),
      guide('sin-empezar', ['e']),
    ];
    const recent = [
      book('d', { page: 5, readDate: daysAgo(1) }),
      book('a', { completed: true, readDate: daysAgo(5) }),
    ];
    const entries = buildHomeGuideEntries(guides, recent);
    const sorted = sortGuidesRecentFirst(entries);
    expect(sorted.map(entry => entry.guide.id)).toEqual([
      'ultima',
      'alfabetica',
      'sin-empezar',
    ]);
    expect(getContinueGuideCandidates(entries).map(entry => entry.guide.id)).toEqual([
      'ultima',
      'alfabetica',
    ]);

    const withBooks = entries.map(entry =>
      entry.guide.id === 'ultima'
        ? {
            ...entry,
            books: [
              book('c', { completed: true, readDate: daysAgo(10) }),
              book('d', { page: 5, readDate: daysAgo(1) }),
            ],
          }
        : entry,
    );
    expect(getContinueGuide(withBooks)?.guide.id).toBe('ultima');
  });

  it('si lo último leído está en varias guías a medias gana la de más cómics recientes y, si empatan, la más corta', () => {
    const guides = [
      guide('larga', ['x', 'z']),
      guide('corta', ['x']),
      guide('mas-reciente', ['x', 'y', 'w']),
    ];
    const recent = [
      book('x', { page: 3, readDate: daysAgo(1) }),
      book('y', { completed: true, readDate: daysAgo(2) }),
    ];
    const sorted = sortGuidesRecentFirst(buildHomeGuideEntries(guides, recent));
    expect(sorted.map(entry => entry.guide.id)).toEqual([
      'mas-reciente',
      'corta',
      'larga',
    ]);
  });

  it('una guía terminada no se elige y sin ninguna a medias no hay candidata', () => {
    const finished: HomeGuideEntry = {
      guide: guide('terminada', ['c', 'd']),
      totalCount: 2,
      started: true,
      recentCount: 2,
      books: [
        book('c', { completed: true, readDate: daysAgo(2) }),
        book('d', { completed: true, readDate: daysAgo(1) }),
      ],
    };
    expect(getContinueGuide([finished])).toBeUndefined();

    const inProgress: HomeGuideEntry = {
      guide: guide('empezada', ['c', 'd', 'e']),
      totalCount: 3,
      started: true,
      recentCount: 1,
      books: [
        book('c', { completed: true, readDate: daysAgo(10) }),
        book('d', { page: 5, readDate: daysAgo(1) }),
        book('e'),
      ],
    };
    expect(getContinueGuide([finished, inProgress])?.guide.id).toBe('empezada');
  });

  it('«Sigue con» empieza en el primer sin terminar y conserva la posición en la guía', () => {
    const selected: HomeGuideEntry = {
      guide: guide('empezada', ['c', 'd', 'e']),
      totalCount: 3,
      started: true,
      recentCount: 2,
      books: [
        book('c', { completed: true, readDate: daysAgo(10) }),
        book('d', { page: 5, readDate: daysAgo(1) }),
        book('e'),
      ],
    };
    const items = getContinueGuideItems(selected);
    expect(items.map(item => [item.book.id, item.position, item.total, item.current])).toEqual([
      ['d', 2, 3, true],
      ['e', 3, 3, false],
    ]);
  });
});
