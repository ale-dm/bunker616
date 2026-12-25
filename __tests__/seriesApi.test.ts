import { getAllSeriesBooks, getRecentBooksByCreated, getSeries } from '../src/shared/api/komga';
import {
  filterAndSortSeriesBooks,
  getScrollTargetRowIndex,
  getSeriesCurrentBook,
  getSeriesGuides,
  hasSeriesReadingProgress,
} from '../src/features/series/seriesData';
import { Book, ReadList } from '../src/shared/types/komga';

function makeBook(id: string, number: number, overrides: Partial<Book> = {}): Book {
  return {
    id,
    seriesId: 's1',
    libraryId: 'lib1',
    name: `Número ${number}`,
    number,
    media: { status: 'READY', pagesCount: 28 },
    metadata: {
      title: `Historia ${number}`,
      number: String(number),
      tags: ['grapa'],
    },
    ...overrides,
  };
}

describe('API de la serie', () => {
  it('pide todos los cómics de una serie por páginas', async () => {
    const get = jest
      .fn()
      .mockResolvedValueOnce({
        data: {
          content: [makeBook('b1', 1), makeBook('b2', 2)],
          totalPages: 2,
          totalElements: 3,
          number: 0,
          size: 2,
          first: true,
          last: false,
        },
      })
      .mockResolvedValueOnce({
        data: {
          content: [makeBook('b3', 3)],
          totalPages: 2,
          totalElements: 3,
          number: 1,
          size: 2,
          first: false,
          last: true,
        },
      });
    const api = { get } as never;

    const books = await getAllSeriesBooks(api, 's1', 2);
    expect(books.map(book => book.id)).toEqual(['b1', 'b2', 'b3']);
    expect(get).toHaveBeenCalledTimes(2);
    expect(get).toHaveBeenNthCalledWith(1, '/api/v1/series/s1/books', {
      params: { page: 0, size: 2, sort: 'metadata.numberSort,asc' },
    });
    expect(get).toHaveBeenNthCalledWith(2, '/api/v1/series/s1/books', {
      params: { page: 1, size: 2, sort: 'metadata.numberSort,asc' },
    });
  });
});

describe('cómics recientes para novedades', () => {
  it('pide los cómics por fecha de creación de más nuevo a más viejo', async () => {
    const get = jest.fn().mockResolvedValue({ data: null });
    const page = await getRecentBooksByCreated({ get } as never, 2, 300);
    expect(page.content).toEqual([]);
    expect(get).toHaveBeenCalledWith('/api/v1/books', {
      params: { page: 2, size: 300, sort: 'createdDate,desc' },
    });
  });
});

describe('orden de la Biblioteca en la API', () => {
  it('traduce cada orden al parámetro de Komga sin cambiar Recientes para Inicio', async () => {
    const get = jest.fn().mockResolvedValue({
      data: { content: [], number: 0, size: 24, totalElements: 0, totalPages: 0, first: true, last: true },
    });
    const api = { get } as never;

    await getSeries(api, { sort: 'title' });
    await getSeries(api, { sort: 'recent' });
    await getSeries(api, { sort: 'readDate' });
    await getSeries(api, { sort: 'modified' });

    expect(get.mock.calls.map(call => call[1].params.sort)).toEqual([
      'metadata.titleSort,asc',
      'createdDate,desc',
      'readDate,desc',
      'lastModifiedDate,desc',
    ]);
  });
});

describe('datos de la serie', () => {
  it('elige el primer cómic empezado o, si no, el primero sin leer', () => {
    const books = [
      makeBook('b1', 1, { readProgress: { page: 28, completed: true } }),
      makeBook('b2', 2, { readProgress: { page: 4, completed: false } }),
      makeBook('b3', 3, { readProgress: { page: 8, completed: false } }),
    ];
    expect(getSeriesCurrentBook(books)?.id).toBe('b2');
    expect(
      getSeriesCurrentBook([
        makeBook('b1', 1, { readProgress: { page: 28, completed: true } }),
        makeBook('b2', 2),
      ])?.id,
    ).toBe('b2');
    expect(
      getSeriesCurrentBook([
        makeBook('b1', 1, { readProgress: { page: 28, completed: true } }),
      ]),
    ).toBeUndefined();
    expect(hasSeriesReadingProgress([makeBook('b1', 1)])).toBe(false);
    expect(
      hasSeriesReadingProgress([makeBook('b1', 1, { readProgress: { page: 0, completed: false } })]),
    ).toBe(false);
    expect(
      hasSeriesReadingProgress([
        makeBook('b1', 1, { readProgress: { page: 4, completed: false } }),
      ]),
    ).toBe(true);
    expect(
      hasSeriesReadingProgress([
        makeBook('b1', 1, { readProgress: { page: 28, completed: true } }),
      ]),
    ).toBe(true);
  });

  it('filtra por estado y ordena por fecha', () => {
    const books = [
      makeBook('b1', 1, {
        readProgress: { page: 28, completed: true },
        metadata: { title: 'Uno', number: '1', releaseDate: '2013-01-01' },
      }),
      makeBook('b2', 2, {
        metadata: { title: 'Dos', number: '2', releaseDate: '2011-01-01' },
      }),
      makeBook('b3', 3, {
        readProgress: { page: 5, completed: false },
        metadata: { title: 'Tres', number: '3', releaseDate: '2012-01-01' },
      }),
    ];
    expect(filterAndSortSeriesBooks(books, 'unread', 'number').map(b => b.id)).toEqual(['b2']);
    expect(filterAndSortSeriesBooks(books, 'inProgress', 'number').map(b => b.id)).toEqual(['b3']);
    expect(filterAndSortSeriesBooks(books, 'read', 'number').map(b => b.id)).toEqual(['b1']);
    expect(filterAndSortSeriesBooks(books, 'all', 'date').map(b => b.id)).toEqual([
      'b2',
      'b3',
      'b1',
    ]);
  });

  it('deja solo las guías con algún cómic de la serie y calcula la fila actual', () => {
    const guides: ReadList[] = [
      { id: 'g1', name: 'Evento', ordered: true, bookIds: ['x', 'b2'] },
      { id: 'g2', name: 'Otra', ordered: true, bookIds: ['x'] },
    ];
    expect(getSeriesGuides(guides, new Set(['b1', 'b2'])).map(guide => guide.id)).toEqual([
      'g1',
    ]);
    expect(getSeriesGuides(guides, new Set())).toEqual([]);

    const books = [makeBook('b1', 1), makeBook('b2', 2), makeBook('b3', 3), makeBook('b4', 4)];
    expect(getScrollTargetRowIndex(books, 'b4', 3)).toBe(1);
    expect(getScrollTargetRowIndex(books, 'b4', 1)).toBe(3);
    expect(getScrollTargetRowIndex(books, 'missing', 3)).toBe(-1);
    expect(getScrollTargetRowIndex(books, undefined, 3)).toBe(-1);
  });
});
