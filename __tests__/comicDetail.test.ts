import {
  buildAuthorSearchQuery,
  formatFichaDate,
  getFichaHeaderText,
  getGuidePosition,
  getNotableGroups,
  groupAuthors,
  resolveSwipeBook,
  splitSummary,
} from '../src/shared/utils/comicDetail';
import { offlineRecordToBook } from '../src/features/comic/offlineRecord';
import type { Book } from '../src/shared/types/komga';

function book(overrides: Partial<Book> = {}): Book {
  return {
    id: 'b1',
    seriesId: 's1',
    libraryId: 'lib1',
    name: 'Imperio roto',
    number: 2,
    seriesTitle: 'La Zarpa (2012-2019)',
    media: { status: 'READY', pagesCount: 288 },
    metadata: {
      title: 'Imperio roto',
      number: '2',
      releaseDate: '2013-05-09',
      tags: ['tomo'],
      authors: [{ name: 'Leo Sanz', role: 'writer' }],
    },
    ...overrides,
  };
}

describe('comicDetail', () => {
  it('separa la edición del principio y deja la historia primero', () => {
    expect(
      splitSummary('Edición original: EE.UU. 2012.\n\nLa farera baja al muelle.'),
    ).toEqual({
      edition: 'Edición original: EE.UU. 2012.',
      story: 'La farera baja al muelle.',
    });
    expect(splitSummary('La farera baja al muelle.')).toEqual({
      story: 'La farera baja al muelle.',
    });
    expect(splitSummary('Contiene los números 1 a 6.')).toEqual({
      edition: 'Contiene los números 1 a 6.',
    });
    expect(splitSummary('')).toEqual({});
  });

  it('formatea la fecha y en un tomo usa solo el año', () => {
    expect(formatFichaDate('2012-03-08')).toBe('8 mar 2012');
    expect(formatFichaDate('2012-03-08', true)).toBe('2012');
    expect(formatFichaDate('2013')).toBe('2013');
    expect(formatFichaDate(undefined)).toBeUndefined();
  });

  it('nombra la cabecera de un número y de un tomo', () => {
    const issue = book({
      number: 4,
      seriesTitle: 'Faro Negro',
      media: { status: 'READY', pagesCount: 28 },
      metadata: {
        title: 'Imperio roto',
        number: '4',
        releaseDate: '2012-03-08',
        tags: ['grapa'],
      },
    });
    expect(getFichaHeaderText(issue)).toEqual({
      heading: 'FARO NEGRO Nº 4',
      title: 'Imperio roto',
      meta: '8 mar 2012 · 28 páginas',
    });
    expect(getFichaHeaderText(book(), { issueCount: 6 })).toEqual({
      heading: 'LA ZARPA',
      title: 'Tomo 2 · Imperio roto',
      meta: '2013 · 288 páginas · 6 números dentro',
    });
  });

  it('agrupa personajes y números de notableEntities sin duplicados', () => {
    const groups = getNotableGroups(
      book({
        metadata: {
          title: 'La Zarpa',
          number: '2',
          notableEntities: [
            { kind: 'character', name: 'La Zarpa' },
            { kind: 'team', name: 'Cobra Solar' },
            { kind: 'character', name: 'La Zarpa' },
            { kind: 'issue', name: '#7 El precio' },
            { kind: 'issue', name: '#7 El precio' },
            { kind: 'location', name: 'Reina de Sal' },
          ],
        },
      }),
    );
    expect(groups.characters.map(item => item.name)).toEqual([
      'La Zarpa',
      'Cobra Solar',
      'Reina de Sal',
    ]);
    expect(groups.issues.map(item => item.name)).toEqual(['#7 El precio']);
  });

  it('calcula el puesto en la guía y agrupa autores por papel', () => {
    expect(getGuidePosition({ bookIds: ['a', 'b', 'c'] }, 'b')).toEqual({
      position: 2,
      total: 3,
    });
    expect(getGuidePosition({ bookIds: ['a'] }, 'b')).toBeUndefined();
    expect(
      groupAuthors(
        book({
          metadata: {
            title: 'La Zarpa',
            number: '2',
            authors: [
              { name: 'Leo Sanz', role: 'writer' },
              { name: 'Ana Rius', role: 'writer' },
              { name: 'Marta Gil', role: 'colorist' },
            ],
          },
        }),
      ),
    ).toEqual([
      { role: 'Guion', names: ['Leo Sanz', 'Ana Rius'] },
      { role: 'Color', names: ['Marta Gil'] },
    ]);
  });

  it('decide el vecino al deslizar la portada', () => {
    expect(resolveSwipeBook(-60, 'anterior', 'siguiente')).toBe('siguiente');
    expect(resolveSwipeBook(60, 'anterior', 'siguiente')).toBe('anterior');
    expect(resolveSwipeBook(10, 'anterior', 'siguiente')).toBeUndefined();
    expect(resolveSwipeBook(-60, 'anterior', undefined)).toBeUndefined();
  });

  it('convierte una descarga en un cómic sin conexión y prepara la búsqueda de autor', () => {
    const offline = offlineRecordToBook({
      bookId: 'b1',
      seriesId: 's1',
      title: 'Tomo 2',
      seriesTitle: 'La Zarpa (2012-2019)',
      number: '2',
      tags: ['tomo'],
      pages: [{ number: 1, fileName: '1.jpg', mediaType: 'image/jpeg' }],
      bytes: 100,
      downloadedAt: 1,
    });
    expect(offline.id).toBe('b1');
    expect(offline.seriesId).toBe('s1');
    expect(offline.metadata.title).toBe('Tomo 2');
    expect(offline.media.pagesCount).toBe(1);
    expect(buildAuthorSearchQuery('Ana "Rius"')).toBe('author:("Ana Rius")');
  });
});
