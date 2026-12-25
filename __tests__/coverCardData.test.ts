import {
  getBookProgressRatio,
  getComicCoverText,
  getSeriesCoverText,
  getSeriesProgressLabel,
  getSeriesProgressRatio,
  getSeriesReadLabel,
  getSeriesUnreadLabel,
} from '../src/shared/utils/coverCardData';

describe('coverCardData', () => {
  it('saca de comicNaming la serie, el tomo o número y el progreso', () => {
    const data = getComicCoverText({
      metadata: { title: 'Tomo 2', number: '2', tags: ['tomo'] },
      seriesTitle: 'La Zarpa (2012-2019)',
      media: { pagesCount: 120 },
      readProgress: { page: 72, completed: false },
    });
    expect(data).toEqual({
      title: 'La Zarpa',
      meta: 'Tomo 2',
      detail: '60 %',
    });
  });

  it('marca «Sin leer» un número sin progreso y no inventa nada si está leído', () => {
    expect(
      getComicCoverText({ metadata: { title: 'Nº 4', number: '4' }, media: { pagesCount: 30 } }),
    ).toEqual({ title: 'Nº 4', meta: 'Nº 4', detail: 'Sin leer', detailTone: 'highlight' });
    expect(
      getComicCoverText({
        metadata: { title: 'Tomo 2', number: '2', tags: ['tomo'] },
        media: { pagesCount: 120 },
        readProgress: { page: 120, completed: true },
      }),
    ).toEqual({ title: 'Tomo 2', meta: 'Tomo 2' });
  });

  it('enseña los años y cuántos tiene en una serie', () => {
    expect(
      getSeriesCoverText({
        name: 'La Zarpa (2012-2019)',
        booksCount: 6,
        booksMetadata: { tags: ['tomo'] },
      }),
    ).toEqual({ title: 'La Zarpa', meta: '2012 – 2019', detail: '6 tomos' });
  });

  it('tolera datos incompletos sin escribir undefined', () => {
    expect(getComicCoverText({})).toEqual({ title: '', detail: 'Sin leer', detailTone: 'highlight' });
    expect(getSeriesCoverText({})).toEqual({ title: '' });
    expect(JSON.stringify(getSeriesCoverText({}))).not.toContain('undefined');
  });

  it('calcula el progreso acotado entre 0 y 1', () => {
    expect(
      getBookProgressRatio({ media: { pagesCount: 100 }, readProgress: { page: 62 } }),
    ).toBeCloseTo(0.62);
    expect(
      getBookProgressRatio({ media: { pagesCount: 100 }, readProgress: { page: 200 } }),
    ).toBe(1);
    expect(
      getBookProgressRatio({ media: { pagesCount: 100 }, readProgress: { page: -3 } }),
    ).toBe(0);
    expect(
      getBookProgressRatio({ media: { pagesCount: 100 }, readProgress: { page: 10, completed: true } }),
    ).toBe(1);
    expect(getBookProgressRatio({ media: { pagesCount: 0 } })).toBeUndefined();
    expect(getSeriesProgressRatio({ booksCount: 10, booksReadCount: 3 })).toBeCloseTo(0.3);
    expect(getSeriesProgressRatio({ booksCount: 0, booksReadCount: 3 })).toBeUndefined();
  });

  it('prepara la línea destacada de sin leer y el progreso accesible de la serie', () => {
    expect(getSeriesUnreadLabel({ booksUnreadCount: 2 })).toBe('2 sin leer');
    expect(getSeriesUnreadLabel({ booksInProgressCount: 2, booksUnreadCount: 0 })).toBeUndefined();
    expect(getSeriesProgressLabel({ booksCount: 9, booksReadCount: 4 })).toBe('4 de 9 leídos');
    expect(getSeriesProgressLabel({ booksCount: 1, booksReadCount: 1 })).toBe('1 de 1 leído');
    expect(getSeriesProgressLabel({ booksCount: 0, booksReadCount: 4 })).toBeUndefined();
  });

  it('prepara la línea corta «7 de 9» de la cuadrícula de Biblioteca', () => {
    expect(getSeriesReadLabel({ booksCount: 9, booksReadCount: 7 })).toBe('7 de 9');
    expect(getSeriesReadLabel({ booksCount: 1, booksReadCount: 0 })).toBe('0 de 1');
    expect(getSeriesReadLabel({ booksCount: 9, booksReadCount: 20 })).toBe('9 de 9');
    expect(getSeriesReadLabel({ booksCount: 0, booksReadCount: 2 })).toBeUndefined();
  });
});
