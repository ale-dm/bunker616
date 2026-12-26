import {
  getAllReadListBooks,
  getAllReadLists,
  getCollectionSeries,
  getCollections,
  getNextBookInReadList,
  getReadListBooks,
  getReadLists,
} from '../src/shared/api/komga';
import { getNextBook, nextReaderParams } from '../src/features/reader/nextBook';
import { Book } from '../src/shared/types/komga';

function makeBook(id: string, seriesId = 'series-1'): Book {
  return {
    id,
    seriesId,
    libraryId: 'library-1',
    name: id,
    number: 1,
    media: { status: 'READY', pagesCount: 24 },
    metadata: { title: `Título ${id}`, number: '1' },
  } as Book;
}

function serialize(...parts: unknown[]): string {
  return parts.map(part => JSON.stringify(part)).join(' ');
}

describe('API de guías y colecciones de Komga', () => {
  it('pide las guías y las colecciones paginadas y normaliza respuestas vacías', async () => {
    const get = jest.fn().mockResolvedValue({ data: null });
    const api = { get } as never;

    expect(await getReadLists(api)).toEqual({
      content: [],
      totalPages: 0,
      totalElements: 0,
      number: 0,
      size: 0,
      first: true,
      last: true,
    });
    expect(get).toHaveBeenLastCalledWith('/api/v1/readlists', { params: { page: 0, size: 100 } });

    await getCollections(api, 2, 24);
    expect(get).toHaveBeenLastCalledWith('/api/v1/collections', { params: { page: 2, size: 24 } });

    await getCollectionSeries(api, 'col-1', 1, 24);
    expect(get).toHaveBeenLastCalledWith('/api/v1/collections/col-1/series', {
      params: { page: 1, size: 24 },
    });
  });

  it('todos los cómics de una guía se piden por páginas, no uno a uno', async () => {
    const get = jest
      .fn()
      .mockResolvedValueOnce({
        data: {
          content: [{ id: 'b1' }, { id: 'b2' }],
          totalPages: 2,
          totalElements: 3,
          number: 0,
          size: 200,
          last: false,
          first: true,
        },
      })
      .mockResolvedValueOnce({
        data: {
          content: [{ id: 'b3' }],
          totalPages: 2,
          totalElements: 3,
          number: 1,
          size: 200,
          last: true,
          first: false,
        },
      });
    const api = { get } as never;

    const books = await getAllReadListBooks(api, 'list-1', 200);
    expect(books.map(book => book.id)).toEqual(['b1', 'b2', 'b3']);
    expect(get).toHaveBeenCalledTimes(2);
    expect(get).toHaveBeenNthCalledWith(1, '/api/v1/readlists/list-1/books', {
      params: { page: 0, size: 200 },
    });
    expect(get).toHaveBeenNthCalledWith(2, '/api/v1/readlists/list-1/books', {
      params: { page: 1, size: 200 },
    });
  });

  it('las páginas de una colección propagan el error en vez de devolver una página vacía', async () => {
    const error = new Error('sin conexión');
    const get = jest.fn().mockRejectedValue(error);
    await expect(getCollectionSeries({ get } as never, 'col-1', 0, 24)).rejects.toBe(error);
    await expect(getCollections({ get } as never)).rejects.toBe(error);
  });

  it('pide solo los leídos para contar el progreso de las tarjetas', async () => {
    const get = jest.fn().mockResolvedValue({ data: { content: [], totalElements: 7, last: true } });
    const page = await getReadListBooks({ get } as never, 'list-1', 0, 1, 'READ');
    expect(page.totalElements).toBe(7);
    expect(get).toHaveBeenCalledWith('/api/v1/readlists/list-1/books', {
      params: { page: 0, size: 1, read_status: 'READ' },
    });
  });

  it('trae todas las páginas de guías cuando hay más de una', async () => {
    const get = jest
      .fn()
      .mockResolvedValueOnce({
        data: {
          content: [{ id: 'g1' }],
          totalPages: 2,
          number: 0,
          last: false,
        },
      })
      .mockResolvedValueOnce({
        data: {
          content: [{ id: 'g2' }],
          totalPages: 2,
          number: 1,
          last: true,
        },
      });
    expect((await getAllReadLists({ get } as never, 100)).map(g => g.id)).toEqual(['g1', 'g2']);
  });

  it('el siguiente de una guía distingue el último cómic (404) de un error del servidor', async () => {
    const get = jest.fn().mockResolvedValue({ data: { id: 'b3' } });
    expect(await getNextBookInReadList({ get } as never, 'list-1', 'b2')).toEqual({ id: 'b3' });
    expect(get).toHaveBeenCalledWith('/api/v1/readlists/list-1/books/b2/next');

    const notFound = Object.assign(new Error('Not found'), {
      isAxiosError: true,
      response: { status: 404 },
    });
    get.mockRejectedValueOnce(notFound);
    expect(await getNextBookInReadList({ get } as never, 'list-1', 'b3')).toBeNull();

    const serverError = Object.assign(new Error('Server error'), {
      isAxiosError: true,
      response: { status: 500 },
    });
    get.mockRejectedValueOnce(serverError);
    await expect(getNextBookInReadList({ get } as never, 'list-1', 'b3')).rejects.toBe(serverError);
  });
});

describe('siguiente cómic del lector', () => {
  it('abierto desde una guía pide el siguiente de la guía y no el de la serie', async () => {
    const get = jest.fn().mockResolvedValue({ data: makeBook('b3') });
    const next = await getNextBook({
      api: { get } as never,
      bookId: 'b2',
      seriesId: 'series-1',
      guide: { readListId: 'list-1', title: 'Evento: La noche sin luz' },
    });
    expect(next?.id).toBe('b3');
    expect(get).toHaveBeenCalledTimes(1);
    expect(get).toHaveBeenCalledWith('/api/v1/readlists/list-1/books/b2/next');
  });

  it('propone el siguiente de la guía aunque ese siguiente ya esté leído', async () => {
    const readNext = {
      ...makeBook('b2'),
      readProgress: { page: 24, completed: true },
    };
    const get = jest.fn().mockResolvedValue({ data: readNext });
    const next = await getNextBook({
      api: { get } as never,
      bookId: 'b1',
      seriesId: 'series-1',
      guide: { readListId: 'g1' },
    });
    expect(next?.id).toBe('b2');
    expect(next?.readProgress?.completed).toBe(true);
    expect(get).toHaveBeenCalledWith('/api/v1/readlists/g1/books/b1/next');
  });

  it('en el último de la guía no propone siguiente y tampoco falla', async () => {
    const notFound = Object.assign(new Error('Not found'), {
      isAxiosError: true,
      response: { status: 404 },
    });
    const get = jest.fn().mockRejectedValue(notFound);
    const next = await getNextBook({
      api: { get } as never,
      bookId: 'last',
      seriesId: 'series-1',
      guide: { readListId: 'list-1' },
    });
    expect(next).toBeUndefined();
    expect(get).toHaveBeenCalledWith('/api/v1/readlists/list-1/books/last/next');
  });

  it('abierto desde fuera de una guía sigue con el siguiente de la serie', async () => {
    const books = [makeBook('b1'), makeBook('b2'), makeBook('b3')];
    const get = jest.fn().mockResolvedValue({
      data: { content: books, last: true, number: 0, totalPages: 1, totalElements: 3 },
    });
    const api = { get } as never;
    expect((await getNextBook({ api, bookId: 'b2', seriesId: 'series-1' }))?.id).toBe('b3');
    expect(get).toHaveBeenCalledWith('/api/v1/series/series-1/books', {
      params: { page: 0, size: 500, sort: 'metadata.numberSort,asc' },
    });
    expect(await getNextBook({ api, bookId: 'b3', seriesId: 'series-1' })).toBeUndefined();
  });

  it('al pasar al siguiente conserva la guía y usa la serie del cómic siguiente', () => {
    const next = makeBook('b3', 'series-2');
    const guide = { readListId: 'list-1', title: 'Evento: La noche sin luz' };
    const params = nextReaderParams(next, guide);
    expect(params).toEqual({
      bookId: 'b3',
      title: 'Título b3',
      seriesId: 'series-2',
      guide,
    });
    expect(params.guide).toBe(guide);
    expect(serialize(params)).toContain('Evento: La noche sin luz');
    expect(nextReaderParams(next)).not.toHaveProperty('guide');
  });
});
