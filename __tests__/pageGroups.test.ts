import { buildPageGroups, findGroupIndex } from '../src/features/reader/pageGroups';

describe('buildPageGroups', () => {
  it('returns no groups for an empty book', () => {
    expect(buildPageGroups(0, false)).toEqual([]);
    expect(buildPageGroups(0, true)).toEqual([]);
  });

  it('puts every page alone in single-page mode', () => {
    expect(buildPageGroups(3, false)).toEqual([[0], [1], [2]]);
  });

  it('keeps the cover alone and pairs the rest in double-page mode', () => {
    expect(buildPageGroups(5, true)).toEqual([[0], [1, 2], [3, 4]]);
  });

  it('leaves an odd trailing page alone in double-page mode', () => {
    expect(buildPageGroups(4, true)).toEqual([[0], [1, 2], [3]]);
  });

  it('handles a single page in double-page mode', () => {
    expect(buildPageGroups(1, true)).toEqual([[0]]);
  });
});

describe('findGroupIndex', () => {
  const groups = buildPageGroups(5, true);

  it('finds the group that contains a page', () => {
    expect(findGroupIndex(groups, 0)).toBe(0);
    expect(findGroupIndex(groups, 1)).toBe(1);
    expect(findGroupIndex(groups, 2)).toBe(1);
    expect(findGroupIndex(groups, 4)).toBe(2);
  });

  it('falls back to the first group for an unknown page', () => {
    expect(findGroupIndex(groups, 99)).toBe(0);
  });
});

describe('resolveDoublePage', () => {
  const { resolveDoublePage } = require('../src/features/reader/pageGroups');

  it('respeta las opciones manuales aunque la orientación no coincida', () => {
    expect(resolveDoublePage('single', 1600, 800)).toBe(false);
    expect(resolveDoublePage('double', 800, 1600)).toBe(true);
  });

  it('en automático decide por las dimensiones de la ventana', () => {
    expect(resolveDoublePage('auto', 800, 1200)).toBe(false);
    expect(resolveDoublePage('auto', 1200, 800)).toBe(true);
    expect(resolveDoublePage('auto', 1000, 1000)).toBe(false);
    // Tableta en vertical/horizontal y pantalla dividida.
    expect(resolveDoublePage('auto', 800, 1280)).toBe(false);
    expect(resolveDoublePage('auto', 1280, 800)).toBe(true);
    expect(resolveDoublePage('auto', 600, 900)).toBe(false);
    expect(resolveDoublePage('auto', 900, 600)).toBe(true);
  });
});

describe('findAnchorGroupIndex al girar', () => {
  const {
    buildReadingGroups,
    findAnchorGroupIndex,
  } = require('../src/features/reader/pageGroups');
  const portrait = { width: 800, height: 1200 };
  const spread = { width: 1600, height: 1200 };
  const pages = [portrait, portrait, portrait, portrait, spread];

  it('conserva la página de ida y vuelta entre una y dos páginas', () => {
    const single = buildReadingGroups(pages, false, true, false);
    const double = buildReadingGroups(pages, true, true, false);
    const anchor = { pageIndex: 3 };

    const singleGroup = findAnchorGroupIndex(single, anchor);
    expect(single[singleGroup]).toEqual([{ pageIndex: 3 }]);

    const doubleGroup = findAnchorGroupIndex(double, anchor);
    expect(double[doubleGroup]).toEqual([{ pageIndex: 3 }, { pageIndex: 4 }]);

    expect(single[findAnchorGroupIndex(single, anchor)]).toEqual([{ pageIndex: 3 }]);
  });

  it('deja sola la portada en ambos modos', () => {
    const single = buildReadingGroups(pages, false, true, false);
    const double = buildReadingGroups(pages, true, true, false);
    const anchor = { pageIndex: 0 };
    expect(double[findAnchorGroupIndex(double, anchor)]).toEqual([{ pageIndex: 0 }]);
    expect(single[findAnchorGroupIndex(single, anchor)]).toEqual([{ pageIndex: 0 }]);
  });

  it('conserva la mitad al volver de dos páginas a una página apaisada dividida', () => {
    const single = buildReadingGroups(pages, false, true, false);
    const double = buildReadingGroups(pages, true, true, false);
    const anchor = { pageIndex: 4, half: 'second' };

    expect(single[findAnchorGroupIndex(single, anchor)]).toEqual([
      { pageIndex: 4, half: 'second' },
    ]);
    expect(double[findAnchorGroupIndex(double, anchor)]).toEqual([
      { pageIndex: 3 },
      { pageIndex: 4 },
    ]);
    expect(single[findAnchorGroupIndex(single, anchor)]).toEqual([
      { pageIndex: 4, half: 'second' },
    ]);
  });

  it('respetan el orden de las mitades en manga RTL', () => {
    const single = buildReadingGroups([spread], false, true, true);
    const double = buildReadingGroups([spread], true, true, true);
    const anchor = { pageIndex: 0, half: 'first' };

    expect(single[findAnchorGroupIndex(single, anchor)]).toEqual([
      { pageIndex: 0, half: 'first' },
    ]);
    expect(double[findAnchorGroupIndex(double, anchor)]).toEqual([{ pageIndex: 0 }]);
    expect(single[findAnchorGroupIndex(single, anchor)]).toEqual([
      { pageIndex: 0, half: 'first' },
    ]);
  });
});
