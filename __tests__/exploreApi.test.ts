import type { Book, ReadList, Series } from '../src/shared/types/komga';
import {
  searchBooks,
  searchNotableEntities,
} from '../src/shared/api/komga';
import {
  fetchExplorePeople,
  fetchGuideTypeGroups,
  searchExplore,
} from '../src/features/search/exploreApi';

function page<T>(content: T[], extra: Record<string, unknown> = {}) {
  return {
    content,
    totalPages: 1,
    totalElements: content.length,
    number: 0,
    size: content.length,
    first: true,
    last: true,
    ...extra,
  };
}

function makeBook(id: string, entities: { kind: string; name: string }[] = [], authors: { name: string; role: string }[] = []): Book {
  return {
    id,
    seriesId: 's1',
    libraryId: 'lib1',
    name: id,
    number: 1,
    media: { status: 'READY', pagesCount: 24 },
    metadata: { title: id, number: '1', notableEntities: entities, authors },
  };
}

function makeGuide(id: string, name: string, bookIds: string[] = []): ReadList {
  return { id, name, ordered: false, bookIds };
}

function makeSeries(id: string): Series {
  return {
    id,
    libraryId: 'lib1',
    name: id,
    booksCount: 1,
    booksReadCount: 0,
    booksUnreadCount: 1,
    booksInProgressCount: 0,
    metadata: { title: id },
  };
}

function httpError(status: number) {
  return Object.assign(new Error(`HTTP ${status}`), {
    isAxiosError: true,
    response: { status },
  });
}

describe('descubrimiento acotado de Explorar', () => {
  it('pide como mucho 4 páginas de 500 cómics y agrega personajes y autores', async () => {
    const get = jest.fn(async (_url: string, config: { params: { page: number; size: number } }) => {
      const index = config.params.page;
      return {
        data: page(
          [
            makeBook(
              `b${index}`,
              [{ kind: 'character', name: 'La Zarpa' }],
              [{ name: 'Ana Rius', role: 'writer' }],
            ),
          ],
          { number: index, totalPages: 20, last: false, size: config.params.size },
        ),
      };
    });
    const result = await fetchExplorePeople({ get } as never);
    expect(get).toHaveBeenCalledTimes(4);
    expect(get.mock.calls[0][0]).toBe('/api/v1/books');
    expect(get.mock.calls[0][1].params).toMatchObject({
      page: 0,
      size: 500,
      sort: 'createdDate,desc',
    });
    expect(get.mock.calls[3][1].params.page).toBe(3);
    expect(result.truncated).toBe(true);
    expect(result.characters[0]).toMatchObject({ name: 'La Zarpa', count: 4 });
    expect(result.authors[0]).toMatchObject({ name: 'Ana Rius', count: 4 });
  });

  it('marca la muestra como completa si la última página llega antes del tope', async () => {
    const get = jest.fn(async (_url: string, config: { params: { page: number; size: number } }) => ({
      data:
        config.params.page === 0
          ? page(
              [
                makeBook(
                  'b1',
                  [{ kind: 'character', name: 'La Zarpa' }],
                  [{ name: 'Ana Rius', role: 'writer' }],
                ),
              ],
              { number: 0, totalPages: 3, last: false, size: 500 },
            )
          : page([], { number: 1, totalPages: 3, last: true, size: 500 }),
    }));
    const result = await fetchExplorePeople({ get } as never);
    expect(get).toHaveBeenCalledTimes(2);
    expect(result.truncated).toBe(false);
    expect(result.characters[0].count).toBe(1);
  });

  it('se para al cancelar y no lanza la siguiente página', async () => {
    const controller = new AbortController();
    const get = jest.fn(async (_url: string, config: { params: { page: number }; signal?: AbortSignal }) => {
      expect(config.signal).toBe(controller.signal);
      controller.abort();
      return { data: page([makeBook('b1')], { totalPages: 5, last: false, size: 500 }) };
    });
    await expect(
      fetchExplorePeople({ get } as never, { signal: controller.signal }),
    ).rejects.toMatchObject({ name: 'AbortError' });
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('pide como mucho 5 páginas de 100 guías y las agrupa por tipo', async () => {
    const get = jest.fn(async (_url: string, config: { params: { page: number; size: number } }) => ({
      data: page(
        [
          makeGuide(`g${config.params.page}a`, 'Evento: uno', ['b1']),
          makeGuide(`g${config.params.page}b`, 'Etapa dos', ['b2']),
        ],
        {
          number: config.params.page,
          totalPages: 30,
          last: false,
          size: config.params.size,
        },
      ),
    }));
    const groups = await fetchGuideTypeGroups({ get } as never, { pageSize: 2, maxPages: 3 });
    expect(get).toHaveBeenCalledTimes(3);
    expect(get.mock.calls[0][0]).toBe('/api/v1/readlists');
    expect(get.mock.calls[0][1].params).toMatchObject({ page: 0, size: 2 });
    expect(groups.map(group => [group.type, group.count])).toEqual([
      ['Evento', 3],
      ['Etapa', 3],
    ]);
  });
});

describe('búsqueda de Explorar', () => {
  it('busca en los cinco tipos a la vez con la señal de cancelación', async () => {
    const controller = new AbortController();
    const get = jest.fn(async (url: string, config: { params?: Record<string, unknown>; signal?: AbortSignal }) => {
      expect(config.signal).toBe(controller.signal);
      if (url === '/api/v1/series') {
        return { data: page([makeSeries('s1')]) };
      }
      if (url === '/api/v1/books') {
        return { data: page([makeBook('b1')]) };
      }
      if (url === '/api/v1/readlists') {
        return { data: page([makeGuide('g1', 'Evento: uno', ['b1'])]) };
      }
      if (url === '/api/v3/notable-entities') {
        return {
          data: {
            content: [
              { kind: 'character', name: 'La Zarpa' },
              { kind: 'issue', name: 'Serie Vol 1 #1' },
            ],
            page: 0,
            size: 40,
            totalElements: 2,
            totalPages: 1,
            first: true,
            last: true,
          },
        };
      }
      if (url === '/api/v2/authors') {
        return {
          data: page([
            { name: 'Ana Rius', role: 'writer' },
            { name: 'ana rius', role: 'penciller' },
            { name: 'Leo Sanz', role: 'writer' },
          ]),
        };
      }
      throw new Error(`URL inesperada: ${url}`);
    });

    const result = await searchExplore({ get } as never, '  zarpa  ', {
      signal: controller.signal,
      includePeopleAndGuides: true,
    });

    expect(get).toHaveBeenCalledTimes(5);
    expect(get).toHaveBeenCalledWith('/api/v1/series', {
      params: expect.objectContaining({ search: 'zarpa', size: 12 }),
      signal: controller.signal,
    });
    expect(get).toHaveBeenCalledWith('/api/v1/books', {
      params: expect.objectContaining({ search: 'zarpa', size: 12 }),
      signal: controller.signal,
    });
    expect(get).toHaveBeenCalledWith('/api/v1/readlists', {
      params: expect.objectContaining({ search: 'zarpa', size: 12 }),
      signal: controller.signal,
    });
    expect(get).toHaveBeenCalledWith('/api/v3/notable-entities', {
      params: expect.objectContaining({ search: 'zarpa', size: 40 }),
      signal: controller.signal,
    });
    expect(get).toHaveBeenCalledWith('/api/v2/authors', {
      params: expect.objectContaining({ search: 'zarpa', size: 24 }),
      signal: controller.signal,
    });
    expect(result.series.map(item => item.id)).toEqual(['s1']);
    expect(result.books.map(item => item.id)).toEqual(['b1']);
    expect(result.guides.map(item => item.id)).toEqual(['g1']);
    expect(result.characters).toEqual([{ name: 'La Zarpa', kind: 'character' }]);
    expect(result.authors).toEqual(['Ana Rius', 'Leo Sanz']);
  });

  it('con filtro de lectura solo pide series y cómics con read_status', async () => {
    const get = jest.fn(async () => ({ data: page([]) }));
    const result = await searchExplore({ get } as never, 'faro', {
      readStatus: 'UNREAD',
      includePeopleAndGuides: false,
    });
    expect(get).toHaveBeenCalledTimes(2);
    expect(get).toHaveBeenCalledWith('/api/v1/series', {
      params: expect.objectContaining({ search: 'faro', read_status: 'UNREAD' }),
    });
    expect(get).toHaveBeenCalledWith('/api/v1/books', {
      params: expect.objectContaining({ search: 'faro', read_status: 'UNREAD' }),
    });
    expect(result).toEqual({ characters: [], series: [], books: [], guides: [], authors: [] });
  });

  it('en un Komga sin notable-entities ni authors deja esos bloques vacíos sin error', async () => {
    const get = jest.fn(async (url: string) => {
      if (url === '/api/v1/series') {
        return { data: page([makeSeries('s1')]) };
      }
      if (url === '/api/v1/books') {
        return { data: page([]) };
      }
      if (url === '/api/v1/readlists') {
        return { data: page([]) };
      }
      if (url === '/api/v3/notable-entities' || url === '/api/v2/authors') {
        throw httpError(404);
      }
      throw new Error(url);
    });
    const result = await searchExplore({ get } as never, 'faro', {
      includePeopleAndGuides: true,
    });
    expect(result.series.map(item => item.id)).toEqual(['s1']);
    expect(result.characters).toEqual([]);
    expect(result.authors).toEqual([]);
  });

  it('un fallo de red no se convierte en resultados vacíos', async () => {
    const get = jest.fn(async (url: string) => {
      if (url === '/api/v1/series') {
        return { data: page([]) };
      }
      if (url === '/api/v1/books') {
        return { data: page([]) };
      }
      if (url === '/api/v1/readlists') {
        return { data: page([]) };
      }
      if (url === '/api/v3/notable-entities') {
        throw new Error('Network Error');
      }
      if (url === '/api/v2/authors') {
        return { data: page([]) };
      }
      throw new Error(url);
    });
    await expect(
      searchExplore({ get } as never, 'faro', { includePeopleAndGuides: true }),
    ).rejects.toThrow('Network Error');
  });
});

describe('endpoints nuevos de la API de Komga', () => {
  it('normaliza PageResponse de notable-entities y pasa la búsqueda', async () => {
    const get = jest.fn().mockResolvedValue({
      data: {
        content: [{ kind: 'character', name: 'La Zarpa' }],
        page: 2,
        size: 20,
        totalElements: 41,
        totalPages: 3,
        first: false,
        last: true,
      },
    });
    const result = await searchNotableEntities({ get } as never, {
      search: 'zarpa',
      page: 2,
      size: 20,
    });
    expect(get).toHaveBeenCalledWith('/api/v3/notable-entities', {
      params: { page: 2, size: 20, search: 'zarpa' },
    });
    expect(result).toEqual({
      content: [{ kind: 'character', name: 'La Zarpa' }],
      totalPages: 3,
      totalElements: 41,
      number: 2,
      size: 20,
      first: false,
      last: true,
    });
  });

  it('searchBooks admite read_status y señal de cancelación', async () => {
    const controller = new AbortController();
    const get = jest.fn().mockResolvedValue({ data: page([makeBook('b1')]) });
    await searchBooks({ get } as never, 'faro', 12, {
      readStatus: 'IN_PROGRESS',
      signal: controller.signal,
    });
    expect(get).toHaveBeenCalledWith('/api/v1/books', {
      params: { search: 'faro', size: 12, read_status: 'IN_PROGRESS' },
      signal: controller.signal,
    });
  });
});
