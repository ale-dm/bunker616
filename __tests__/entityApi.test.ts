import {
  buildAuthorCondition,
  buildNotableEntityCondition,
  buildReadStatusCondition,
  combineConditions,
  getAllBooksByCondition,
  getAllReadLists,
  getAllSeriesByCondition,
  isUnsupportedConditionError,
  listBooksByCondition,
  listSeriesByCondition,
} from '../src/shared/api/komga';
import { Book, Series } from '../src/shared/types/komga';

function page<T>(content: T[], extra: Record<string, unknown> = {}) {
  return {
    content,
    totalPages: 1,
    totalElements: content.length,
    number: 0,
    size: 500,
    first: true,
    last: true,
    ...extra,
  };
}

describe('condiciones de listas de Komga', () => {
  it('construye las condiciones de personaje, autor y leído', () => {
    expect(buildNotableEntityCondition('La Zarpa')).toEqual({
      notableEntity: { operator: 'is', value: { kind: 'character', name: 'La Zarpa' } },
    });
    expect(buildNotableEntityCondition('La Zarpa', 'team')).toEqual({
      notableEntity: { operator: 'is', value: { kind: 'team', name: 'La Zarpa' } },
    });
    expect(buildAuthorCondition('Ana Rius')).toEqual({
      author: { operator: 'is', value: { name: 'Ana Rius' } },
    });
    expect(buildAuthorCondition('Ana Rius', 'writer')).toEqual({
      author: { operator: 'is', value: { name: 'Ana Rius', role: 'writer' } },
    });
    expect(buildReadStatusCondition('READ')).toEqual({
      readStatus: { operator: 'is', value: 'READ' },
    });
    expect(combineConditions([buildReadStatusCondition('READ')])).toEqual(
      buildReadStatusCondition('READ'),
    );
    expect(
      combineConditions([buildNotableEntityCondition('La Zarpa'), buildReadStatusCondition('READ')]),
    ).toEqual({
      allOf: [
        buildNotableEntityCondition('La Zarpa'),
        buildReadStatusCondition('READ'),
      ],
    });
  });

  it('pide los cómics por POST con condición, paginación y orden por fecha', async () => {
    const post = jest.fn().mockResolvedValue({ data: page<Book>([]) });
    const api = { post } as never;
    const condition = buildAuthorCondition('Ana Rius');

    await listBooksByCondition(api, condition, {
      page: 2,
      size: 48,
      sort: 'metadata.releaseDate,asc',
    });

    expect(post).toHaveBeenCalledWith(
      '/api/v1/books/list',
      { condition },
      { params: { page: 2, size: 48, sort: 'metadata.releaseDate,asc' } },
    );
  });

  it('pide las series por POST y normaliza respuestas vacías', async () => {
    const post = jest.fn().mockResolvedValue({ data: null });
    const result = await listSeriesByCondition({ post } as never, buildAuthorCondition('Ana Rius'), {
      page: 1,
      size: 100,
      sort: 'metadata.titleSort,asc',
    });
    expect(result).toEqual({
      content: [],
      totalPages: 0,
      totalElements: 0,
      number: 0,
      size: 0,
      first: true,
      last: true,
    });
    expect(post).toHaveBeenCalledWith(
      '/api/v1/series/list',
      { condition: buildAuthorCondition('Ana Rius') },
      { params: { page: 1, size: 100, sort: 'metadata.titleSort,asc' } },
    );
  });

  it('recorre todas las páginas de cómics y series', async () => {
    const b1 = { id: 'b1' } as Book;
    const b2 = { id: 'b2' } as Book;
    const postBooks = jest
      .fn()
      .mockResolvedValueOnce({ data: page([b1], { totalPages: 2, last: false }) })
      .mockResolvedValueOnce({
        data: page([b2], { totalPages: 2, number: 1, first: false, last: true }),
      });
    expect(
      (await getAllBooksByCondition({ post: postBooks } as never, buildAuthorCondition('Ana'))).map(
        b => b.id,
      ),
    ).toEqual(['b1', 'b2']);
    expect(postBooks).toHaveBeenCalledTimes(2);

    const s1 = { id: 's1' } as Series;
    const s2 = { id: 's2' } as Series;
    const postSeries = jest
      .fn()
      .mockResolvedValueOnce({ data: page([s1], { totalPages: 2, last: false }) })
      .mockResolvedValueOnce({
        data: page([s2], { totalPages: 2, number: 1, first: false, last: true }),
      });
    expect(
      (await getAllSeriesByCondition({ post: postSeries } as never, buildNotableEntityCondition(''))).map(
        s => s.id,
      ),
    ).toEqual(['s1', 's2']);
  });

  it('pasa la señal de cancelación a axios', async () => {
    const signal = new AbortController().signal;
    const post = jest.fn().mockResolvedValue({ data: page<Book>([]) });
    await listBooksByCondition({ post } as never, buildAuthorCondition('Ana Rius'), { signal });
    expect(post).toHaveBeenCalledWith(
      '/api/v1/books/list',
      { condition: buildAuthorCondition('Ana Rius') },
      { params: { page: 0, size: 24 }, signal },
    );

    const get = jest.fn().mockResolvedValue({ data: page([]) });
    await getAllReadLists({ get } as never, 100, signal);
    expect(get).toHaveBeenCalledWith('/api/v1/readlists', {
      params: { page: 0, size: 100 },
      signal,
    });
  });

  it('distingue un 400 de condición no soportada de un error de red o del servidor', () => {
    const badRequest = Object.assign(new Error('Bad Request'), {
      isAxiosError: true,
      response: { status: 400 },
    });
    const serverError = Object.assign(new Error('Server Error'), {
      isAxiosError: true,
      response: { status: 500 },
    });
    const networkError = new Error('Network Error');
    expect(isUnsupportedConditionError(badRequest)).toBe(true);
    expect(isUnsupportedConditionError(serverError)).toBe(false);
    expect(isUnsupportedConditionError(networkError)).toBe(false);
  });
});
