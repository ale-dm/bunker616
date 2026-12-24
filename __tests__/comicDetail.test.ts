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

  it('no repite la serie en el título cuando el cómic se llama igual', () => {
    const tomo = book({
      name: 'La sombra de Batman',
      number: 1,
      seriesTitle: 'LA SOMBRA DE BATMAN',
      media: { status: 'READY', pagesCount: 120 },
      metadata: { title: 'La sombra de Batman', number: '1', tags: ['tomo'] },
    });
    expect(getFichaHeaderText(tomo)).toMatchObject({
      heading: 'LA SOMBRA DE BATMAN',
      title: 'Tomo 1',
    });
    const numero = book({
      name: 'Vengadores: Armagedón nº 1',
      number: 1,
      seriesTitle: 'VENGADORES: ARMAGEDÓN',
      media: { status: 'READY', pagesCount: 28 },
      metadata: { title: 'Vengadores: Armagedón nº 1', number: '1', tags: ['grapa'] },
    });
    expect(getFichaHeaderText(numero)).toMatchObject({
      heading: 'VENGADORES: ARMAGEDÓN Nº 1',
      title: '',
    });
  });

  it('no repite la serie cuando el título es la serie y el número del cómic sin marca', () => {
    const numero = book({
      name: 'Punisher 2099 1',
      number: 1,
      seriesTitle: 'Punisher 2099',
      media: { status: 'READY', pagesCount: 28 },
      metadata: { title: 'Punisher 2099 1', number: '1', tags: ['grapa'] },
    });
    expect(getFichaHeaderText(numero)).toMatchObject({
      heading: 'PUNISHER 2099 Nº 1',
      title: '',
    });
    const tomo = book({
      name: 'Punisher 2099 1',
      number: 1,
      seriesTitle: 'Punisher 2099',
      media: { status: 'READY', pagesCount: 120 },
      metadata: { title: 'Punisher 2099 1', number: '1', tags: ['tomo'] },
    });
    expect(getFichaHeaderText(tomo)).toMatchObject({
      heading: 'PUNISHER 2099',
      title: 'Tomo 1',
    });
    const serieNumerica = book({
      name: '52 1',
      number: 1,
      seriesTitle: '52',
      media: { status: 'READY', pagesCount: 28 },
      metadata: { title: '52 1', number: '1', tags: ['grapa'] },
    });
    expect(getFichaHeaderText(serieNumerica)).toMatchObject({
      heading: '52 Nº 1',
      title: '',
    });
  });

  it('conserva el número final si no es el del cómic', () => {
    const otroNumero = book({
      name: 'Punisher 2099 2',
      number: 1,
      seriesTitle: 'Punisher 2099',
      media: { status: 'READY', pagesCount: 28 },
      metadata: { title: 'Punisher 2099 2', number: '1', tags: ['grapa'] },
    });
    expect(getFichaHeaderText(otroNumero).title).toBe('Punisher 2099 2');
    const serieConNumero = book({
      name: 'Punisher 2099',
      number: 1,
      seriesTitle: 'Punisher',
      media: { status: 'READY', pagesCount: 28 },
      metadata: { title: 'Punisher 2099', number: '1', tags: ['grapa'] },
    });
    expect(getFichaHeaderText(serieConNumero)).toMatchObject({
      heading: 'PUNISHER Nº 1',
      title: 'Punisher 2099',
    });
  });

  it('compara sin tildes, signos, años ni número final, pero conserva lo que dice más', () => {
    for (const title of [
      'La Zarpa (2012-2019) nº 2',
      'La Zarpa Tomo 2',
      'La Zarpa Vol. 2',
      'La Zarpa #2',
    ]) {
      const numero = book({
        name: title,
        number: 2,
        seriesTitle: 'La Zarpa (2012-2019)',
        media: { status: 'READY', pagesCount: 28 },
        metadata: { title, number: '2', tags: ['grapa'] },
      });
      expect(getFichaHeaderText(numero)).toMatchObject({
        heading: 'LA ZARPA Nº 2',
        title: '',
      });
    }
    const serieNumerica = book({
      name: '52 nº 1',
      number: 1,
      seriesTitle: '52',
      media: { status: 'READY', pagesCount: 28 },
      metadata: { title: '52 nº 1', number: '1', tags: ['grapa'] },
    });
    expect(getFichaHeaderText(serieNumerica)).toMatchObject({
      heading: '52 Nº 1',
      title: '',
    });
    const conMasTexto = book({
      name: '52 Volumen uno',
      number: 1,
      seriesTitle: '52',
      media: { status: 'READY', pagesCount: 28 },
      metadata: { title: '52 Volumen uno', number: '1', tags: ['grapa'] },
    });
    expect(getFichaHeaderText(conMasTexto).title).toBe('52 Volumen uno');
    const otroTitulo = book({
      name: 'Regreso al Vecindario',
      number: 1,
      seriesTitle: 'Regreso',
      media: { status: 'READY', pagesCount: 28 },
      metadata: { title: 'Regreso al Vecindario', number: '1', tags: ['grapa'] },
    });
    expect(getFichaHeaderText(otroTitulo).title).toBe('Regreso al Vecindario');
  });

  it('deja título a un cómic sin serie, un one-shot y uno descargado sin conexión', () => {
    const sinSerie = book({
      name: 'La sombra de Batman',
      number: 1,
      seriesTitle: undefined,
      media: { status: 'READY', pagesCount: 28 },
      metadata: { title: 'La sombra de Batman', number: '1', tags: ['grapa'] },
    });
    expect(getFichaHeaderText(sinSerie).title).toBe('La sombra de Batman');
    const oneShot = book({
      name: 'Única',
      number: 1,
      oneshot: true,
      seriesTitle: 'Única',
      media: { status: 'READY', pagesCount: 40 },
      metadata: { title: 'Única', number: '1', tags: ['oneshot'] },
    });
    expect(getFichaHeaderText(oneShot)).toMatchObject({
      heading: 'ÚNICA',
      title: 'Única',
    });
    const offline = offlineRecordToBook({
      bookId: 'b1',
      seriesId: 's1',
      title: 'Imperio roto',
      seriesTitle: 'La Zarpa',
      number: '4',
      tags: ['grapa'],
      pages: [{ number: 1, fileName: '1.jpg', mediaType: 'image/jpeg' }],
      bytes: 100,
      downloadedAt: 1,
    });
    expect(getFichaHeaderText(offline)).toMatchObject({
      heading: 'LA ZARPA Nº 4',
      title: 'Imperio roto',
    });
    const offlineAntiguo = offlineRecordToBook({
      bookId: 'b2',
      title: 'Número descargado (2008)',
      pages: [{ number: 1, fileName: '1.jpg', mediaType: 'image/jpeg' }],
      bytes: 100,
      downloadedAt: 1,
    });
    expect(getFichaHeaderText(offlineAntiguo).title).toBe('Número descargado');
  });

  it('nunca deja la línea de arriba vacía', () => {
    const vacio = book({
      name: '',
      seriesTitle: '',
      number: 0,
      media: { status: 'READY', pagesCount: 0 },
      metadata: { title: '', number: '' },
    });
    expect(getFichaHeaderText(vacio).heading).toBe('CÓMIC');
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
