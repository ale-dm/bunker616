import { Book } from '../src/shared/types/komga';
import {
  buildGuideRows,
  getFirstUnreadPosition,
  getGuideBookSubtitle,
  getGuideHeroCoverLayout,
  getGuideProgressRatio,
  getGuideReadCount,
  parseGuideName,
} from '../src/features/guides/guideText';

function book(
  id: string,
  options: {
    completed?: boolean;
    page?: number;
    pages?: number;
    number?: string;
    tags?: string[];
    releaseDate?: string;
  } = {},
): Book {
  return {
    id,
    seriesId: 'series-1',
    libraryId: 'library-1',
    name: id,
    number: 1,
    media: { status: 'READY', pagesCount: options.pages ?? 24 },
    metadata: {
      title: id,
      number: options.number ?? '1',
      tags: options.tags ?? [],
      releaseDate: options.releaseDate,
    },
    readProgress:
      options.completed || options.page
        ? { completed: options.completed === true, page: options.page ?? 0 }
        : undefined,
  } as Book;
}

describe('parseGuideName', () => {
  it('saca el tipo del principio y quita el prefijo del nombre', () => {
    expect(parseGuideName('Evento: La noche sin luz')).toEqual({
      name: 'La noche sin luz',
      type: 'Evento',
    });
    expect(parseGuideName('personaje - Farewell')).toEqual({
      name: 'Farewell',
      type: 'Personaje',
    });
    expect(parseGuideName('Época: Edad de oro')).toEqual({
      name: 'Edad de oro',
      type: 'Época',
    });
    expect(parseGuideName('epoca 90')).toEqual({ name: '90', type: 'Época' });
    expect(parseGuideName('Etapa: Inicios')).toEqual({
      name: 'Inicios',
      type: 'Etapa',
    });
  });

  it('si el tipo no se reconoce no lo pone ni toca el nombre', () => {
    expect(parseGuideName('La Zarpa')).toEqual({ name: 'La Zarpa' });
    expect(parseGuideName('')).toEqual({ name: '' });
  });
});

describe('orden y primer sin leer de una guía', () => {
  const books = [
    book('b1', { completed: true }),
    book('b2'),
    book('b3', { completed: true }),
    book('b4', { page: 12 }),
  ];

  it('el primer sin leer incluye los que están a medias', () => {
    expect(getFirstUnreadPosition(books)).toBe(2);
    expect(getGuideReadCount(books)).toBe(2);
    expect(getGuideProgressRatio(books)).toBe(0.5);
  });

  it('recoge los leídos arriba y conserva el orden y la posición de Komga', () => {
    expect(buildGuideRows(books, false)).toMatchObject([
      { type: 'readGroup', readCount: 2, expanded: false },
      { type: 'book', book: { id: 'b2' }, position: 2, read: false },
      { type: 'book', book: { id: 'b4' }, position: 4, read: false },
    ]);

    expect(buildGuideRows(books, true)).toMatchObject([
      { type: 'readGroup', readCount: 2, expanded: true },
      { type: 'book', book: { id: 'b1' }, position: 1, read: true },
      { type: 'book', book: { id: 'b3' }, position: 3, read: true },
      { type: 'book', book: { id: 'b2' }, position: 2, read: false },
      { type: 'book', book: { id: 'b4' }, position: 4, read: false },
    ]);
  });

  it('sin cómics sin leer no hay posición para seguir', () => {
    const read = [book('b1', { completed: true }), book('b2', { completed: true })];
    expect(getFirstUnreadPosition(read)).toBeUndefined();
    expect(getFirstUnreadPosition([])).toBeUndefined();
    expect(getGuideProgressRatio([])).toBeUndefined();
    expect(buildGuideRows([], false)).toEqual([]);
  });
});

describe('subtítulo de un cómic en la guía', () => {
  it('distingue leído, a medias, tomo y número con fecha', () => {
    expect(getGuideBookSubtitle(book('a', { completed: true }))).toBe('Leído');
    expect(getGuideBookSubtitle(book('b', { page: 12 }))).toBe('Vas por la página 12');
    expect(
      getGuideBookSubtitle(book('c', { number: '3', tags: ['tomo'], pages: 264 })),
    ).toBe('Tomo 3 · 264 páginas');
    expect(
      getGuideBookSubtitle(
        book('d', { releaseDate: '2013-04-03', tags: ['grapa'], pages: 24 }),
      ),
    ).toBe('3 abr 2013 · 24 páginas');
  });

  it('con datos incompletos no escribe undefined', () => {
    const incomplete = { metadata: { title: 'x', number: '1' } } as Book;
    expect(getGuideBookSubtitle(incomplete)).toBeUndefined();
  });
});

describe('portadas de la cabecera de una guía', () => {
  it('con un cómic queda centrada y sin inclinar', () => {
    expect(getGuideHeroCoverLayout(1)).toEqual([{ position: 0, tilt: '0deg' }]);
  });

  it('con dos cómics quedan centradas y simétricas', () => {
    const layout = getGuideHeroCoverLayout(2);
    expect(layout).toHaveLength(2);
    expect(layout.map(slot => slot.position)).toEqual([-0.16, 0.16]);
    expect(layout.map(slot => slot.tilt)).toEqual(['-12deg', '12deg']);
    expect(layout[0].position + layout[1].position).toBe(0);
  });

  it('con tres mantiene el abanico y sin cómics no coloca nada', () => {
    expect(getGuideHeroCoverLayout(3)).toHaveLength(3);
    expect(getGuideHeroCoverLayout(0)).toEqual([]);
  });
});
