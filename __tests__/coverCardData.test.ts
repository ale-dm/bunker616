import {
  getBookProgressRatio,
  getComicCoverText,
  getSeriesCoverText,
  getSeriesProgressRatio,
  getSeriesStatusLabel,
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

  it('pone una sola etiqueta de estado en la serie', () => {
    expect(getSeriesStatusLabel({ booksInProgressCount: 2, booksUnreadCount: 5 })).toBe('2 en curso');
    expect(getSeriesStatusLabel({ booksUnreadCount: 1 })).toBe('1 sin leer');
    expect(getSeriesStatusLabel({ booksInProgressCount: 0, booksUnreadCount: 0 })).toBeUndefined();
  });
});
