import { getComicText, getSeriesText, splitNameYears } from '../src/shared/utils/comicNaming';

describe('splitNameYears', () => {
  it.each([
    ['La Zarpa (2012-2019)', 'La Zarpa', '2012 – 2019'],
    ['Otra serie (2008)', 'Otra serie', '2008'],
    ['Serie nueva (2024-Actual)', 'Serie nueva', '2024 – hoy'],
    ['Serie nueva (2024 - actual)', 'Serie nueva', '2024 – hoy'],
    ['Con espacios (2010 – 2011)', 'Con espacios', '2010 – 2011'],
  ])('separa los años de %p', (input, name, years) => {
    expect(splitNameYears(input)).toEqual({ name, years });
  });

  it('respeta unos paréntesis que no son años', () => {
    expect(splitNameYears('La Zarpa (Edición especial)')).toEqual({ name: 'La Zarpa (Edición especial)' });
  });

  it('solo quita los años si están al final', () => {
    expect(splitNameYears('La Zarpa (2012-2019) Tomo 1')).toEqual({ name: 'La Zarpa (2012-2019) Tomo 1' });
  });

  it('tolera nombres vacíos o nulos', () => {
    expect(splitNameYears(undefined)).toEqual({ name: '' });
    expect(splitNameYears('   ')).toEqual({ name: '' });
  });
});

describe('getComicText: tomo o número', () => {
  const base = {
    metadata: { title: 'La Zarpa', number: '2' },
    media: { pagesCount: 40 },
  };

  it('usa la etiqueta tomo aunque tenga pocas páginas', () => {
    const text = getComicText({ ...base, metadata: { ...base.metadata, tags: ['tomo'] } });
    expect(text.volumeLabel).toBe('Tomo 2');
  });

  it('usa la etiqueta grapa aunque tenga muchas páginas', () => {
    const text = getComicText({
      ...base,
      media: { pagesCount: 200 },
      metadata: { ...base.metadata, number: '4', tags: ['grapa'] },
    });
    expect(text.volumeLabel).toBe('Nº 4');
  });

  it('sin etiqueta, es número por debajo de 81 páginas', () => {
    expect(getComicText({ ...base, media: { pagesCount: 80 } }).volumeLabel).toBe('Nº 2');
  });

  it('sin etiqueta, es tomo a partir de 81 páginas', () => {
    expect(getComicText({ ...base, media: { pagesCount: 81 } }).volumeLabel).toBe('Tomo 2');
  });

  it('conserva un número con letra', () => {
    const text = getComicText({
      ...base,
      metadata: { title: 'La Zarpa', number: '7b' },
    });
    expect(text.volumeLabel).toBe('Nº 7b');
  });

  it('no escribe nada si no hay número', () => {
    const text = getComicText({
      metadata: { title: 'La Zarpa', number: '' },
      media: { pagesCount: 120 },
    });
    expect(text.volumeLabel).toBeUndefined();
    expect(text.progress).toBeUndefined();
  });

  it('no escribe nada para un oneshot por etiqueta o por campo', () => {
    const byTag = getComicText({
      ...base,
      metadata: { ...base.metadata, tags: ['oneshot', 'tomo'] },
    });
    expect(byTag.volumeLabel).toBeUndefined();
    const byField = getComicText({ ...base, oneshot: true });
    expect(byField.volumeLabel).toBeUndefined();
    const bySeries = getComicText(base, {
      series: { name: 'Única', metadata: { tags: ['oneshot'] } },
    });
    expect(bySeries.volumeLabel).toBeUndefined();
  });

  it('funciona con datos parciales de una descarga antigua y nunca enseña undefined', () => {
    const text = getComicText({ title: 'Número descargado (2008)' });
    expect(text).toEqual({ title: 'Número descargado', volumeKind: 'numero', years: '2008' });
    expect(JSON.stringify(text)).not.toContain('undefined');
  });
});

describe('getComicText: serie y años', () => {
  it('toma el nombre de la serie sin años y los devuelve aparte', () => {
    const text = getComicText(
      {
        metadata: { title: 'Tomo 2', number: '2' },
        media: { pagesCount: 120 },
        seriesTitle: 'La Zarpa (2012-2019)',
      },
    );
    expect(text.seriesName).toBe('La Zarpa');
    expect(text.years).toBe('2012 – 2019');
    expect(text.volumeLabel).toBe('Tomo 2');
  });

  it('prefiere la serie completa cuando se la pasan', () => {
    const text = getComicText(
      {
        metadata: { title: 'Nº 4', number: '4' },
        media: { pagesCount: 30 },
        seriesTitle: 'Nombre viejo',
      },
      {
        series: {
          name: 'Serie completa (2024-Actual)',
          booksCount: 9,
          booksMetadata: { tags: ['grapa'] },
        },
      },
    );
    expect(text.seriesName).toBe('Serie completa');
    expect(text.years).toBe('2024 – hoy');
    expect(text.count).toBe('9 números');
    expect(text.volumeLabel).toBe('Nº 4');
  });
});

describe('getComicText: progreso', () => {
  it('en un tomo enseña el porcentaje', () => {
    const text = getComicText({
      metadata: { title: 'Tomo', number: '2', tags: ['tomo'] },
      media: { pagesCount: 100 },
      readProgress: { page: 62, completed: false },
    });
    expect(text.progress).toBe('62 %');
  });

  it('en un número enseña las páginas que quedan', () => {
    const text = getComicText({
      metadata: { title: 'Número', number: '4', tags: ['grapa'] },
      media: { pagesCount: 20 },
      readProgress: { page: 12, completed: false },
    });
    expect(text.progress).toBe('Quedan 8 págs.');
  });

  it('la etiqueta decide también el formato del progreso', () => {
    const text = getComicText({
      metadata: { title: 'Número', number: '4', tags: ['grapa'] },
      media: { pagesCount: 120 },
      readProgress: { page: 112, completed: false },
    });
    expect(text.progress).toBe('Quedan 8 págs.');
  });
});

describe('getSeriesText', () => {
  it('cuenta tomos y números según las etiquetas de la serie', () => {
    expect(
      getSeriesText({ name: 'La Zarpa', booksCount: 6, booksMetadata: { tags: ['tomo'] } }).count,
    ).toBe('6 tomos');
    expect(
      getSeriesText({ name: 'La Zarpa', booksCount: 9, metadata: { tags: ['grapa'] } }).count,
    ).toBe('9 números');
  });

  it('sin etiquetas ni cómics cargados, dice cómics', () => {
    expect(getSeriesText({ name: 'La Zarpa', booksCount: 6 }).count).toBe('6 cómics');
  });

  it('si los cómics ya están cargados, sabe si son tomos o números', () => {
    const tomos = [
      { metadata: { number: '1' }, media: { pagesCount: 120 } },
      { metadata: { number: '2' }, media: { pagesCount: 130 } },
    ];
    expect(getSeriesText({ name: 'La Zarpa', booksCount: 2 }, tomos).count).toBe('2 tomos');
    const numeros = [
      { metadata: { number: '1' }, media: { pagesCount: 24 } },
      { metadata: { number: '2' }, media: { pagesCount: 28 } },
    ];
    expect(getSeriesText({ name: 'La Zarpa', booksCount: 2 }, numeros).count).toBe('2 números');
  });

  it('con tomos y números mezclados, dice cómics', () => {
    const mixed = [
      { metadata: { number: '1', tags: ['tomo'] }, media: { pagesCount: 120 } },
      { metadata: { number: '1', tags: ['grapa'] }, media: { pagesCount: 24 } },
    ];
    expect(getSeriesText({ name: 'La Zarpa', booksCount: 2 }, mixed).count).toBe('2 cómics');
    expect(
      getSeriesText({ name: 'La Zarpa', booksCount: 2, booksMetadata: { tags: ['tomo', 'grapa'] } }).count,
    ).toBe('2 cómics');
  });

  it('separa los años y usa singular cuando toca', () => {
    expect(getSeriesText({ name: 'La Zarpa (2008)', booksCount: 1, metadata: { tags: ['tomo'] } })).toEqual({
      name: 'La Zarpa',
      years: '2008',
      count: '1 tomo',
    });
    expect(getSeriesText({ name: 'Corta', booksCount: 1, metadata: { tags: ['grapa'] } }).count).toBe('1 número');
    expect(getSeriesText({ name: 'Única', booksCount: 1 }).count).toBe('1 cómic');
  });

  it('tolera una serie sin nombre ni número de cómics', () => {
    expect(getSeriesText({})).toEqual({ name: '' });
  });
});
