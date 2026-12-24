import React from 'react';
import { Text } from 'react-native';
import renderer, { act } from 'react-test-renderer';

const mockThemeState = { dark: true };

jest.mock('../src/shared/theme', () => {
  const { darkColors, lightColors } = require('../src/shared/theme/colors');
  const { typography } = require('../src/shared/theme/typography');
  const { radii, spacing, layout } = require('../src/shared/theme/spacing');
  return {
    useTheme: () => ({
      colors: mockThemeState.dark ? darkColors : lightColors,
      spacing,
      radii,
      layout,
      typography,
      isDark: mockThemeState.dark,
    }),
  };
});

jest.mock('../src/shared/components/CoverImage', () => {
  const mockReact = require('react');
  const { View } = require('react-native');
  return {
    CoverImage: (props: { uri: string; style?: unknown }) =>
      mockReact.createElement(View, { testID: 'cover-image', uri: props.uri, style: props.style }),
  };
});

jest.mock('../src/features/offline/offlineStore', () => ({
  localPageUri: (bookId: string, page: { number: number }) => `file:///${bookId}/${page.number}`,
  getOfflineRecords: jest.fn(async () => []),
}));

import { Book } from '../src/shared/types/komga';
import { getComicText } from '../src/shared/utils/comicNaming';
import {
  buildNextBookInfo,
  getFinishedLabel,
  getNextReadLabel,
  getPagesLabel,
  makeInProgressCoverItem,
} from '../src/features/reader/endData';
import {
  clampRealPageIndex,
  isReaderEndIndex,
  resolveReaderMove,
} from '../src/features/reader/readerEnd';
import { buildReadingGroups } from '../src/features/reader/pageGroups';
import { findNextOfflineBook, getNextBook } from '../src/features/reader/nextBook';
import { getOfflineBooksInProgress } from '../src/features/offline/offlineProgress';
import { EndScreen } from '../src/features/reader/components/EndScreen';
import type { OfflineBookRecord } from '../src/features/offline/offlineStore';

function makeBook(overrides: Partial<Book> = {}): Book {
  return {
    id: 'b1',
    seriesId: 's1',
    seriesTitle: 'Faro Negro',
    libraryId: 'lib1',
    name: 'Faro Negro',
    number: 5,
    media: { status: 'READY', pagesCount: 28 },
    metadata: { title: 'Faro Negro', number: '5', tags: ['grapa'] },
    ...overrides,
  };
}

function makeRecord(overrides: Partial<OfflineBookRecord> = {}): OfflineBookRecord {
  return {
    bookId: 'b1',
    seriesId: 's1',
    title: 'Faro Negro',
    seriesTitle: 'Faro Negro',
    number: '1',
    oneshot: false,
    tags: ['grapa'],
    pages: [{ number: 1, fileName: '1.jpg', mediaType: 'image/jpeg' }],
    bytes: 1024,
    downloadedAt: 1,
    ...overrides,
  };
}

function render(tree: React.ReactElement) {
  let result!: renderer.ReactTestRenderer;
  act(() => {
    result = renderer.create(tree);
  });
  return result;
}

function texts(tree: renderer.ReactTestRenderer): string[] {
  return tree.root.findAllByType(Text).map(node =>
    Array.isArray(node.props.children)
      ? node.props.children.join('')
      : String(node.props.children),
  );
}

function pressable(tree: renderer.ReactTestRenderer, label: string) {
  return tree.root
    .findAll(node => node.props.accessibilityLabel === label && typeof node.props.onPress === 'function')
    .at(-1);
}

describe('página final del lector', () => {
  it('solo es índice final con páginas y queda fuera de la página real', () => {
    expect(isReaderEndIndex(0, 0)).toBe(false);
    expect(isReaderEndIndex(3, 3)).toBe(true);
    expect(isReaderEndIndex(2, 3)).toBe(false);
    expect(clampRealPageIndex(3, 3)).toBe(2);
    expect(clampRealPageIndex(1, 3)).toBe(1);
    expect(clampRealPageIndex(1, 0)).toBe(0);
  });

  it('al llegar a la página final guarda la última página real como terminada', () => {
    expect(
      resolveReaderMove({
        previousIndex: 2,
        nextIndex: 3,
        pageCount: 3,
        lastReportedIndex: 1,
        incognito: false,
      }),
    ).toEqual({ countTurn: false, reportPageIndex: 2 });
    expect(
      resolveReaderMove({
        previousIndex: 2,
        nextIndex: 3,
        pageCount: 3,
        lastReportedIndex: 2,
        incognito: false,
      }),
    ).toEqual({ countTurn: false });
    // Un número de una sola página: al llegar al final se marca leído en la página 1.
    expect(
      resolveReaderMove({
        previousIndex: 0,
        nextIndex: 1,
        pageCount: 1,
        lastReportedIndex: null,
        incognito: false,
      }),
    ).toEqual({ countTurn: false, reportPageIndex: 0 });
    expect(
      resolveReaderMove({
        previousIndex: 2,
        nextIndex: 3,
        pageCount: 3,
        lastReportedIndex: 1,
        incognito: true,
      }),
    ).toEqual({ countTurn: false });
  });

  it('al pasar de página real cuenta el giro y notifica la página nueva', () => {
    expect(
      resolveReaderMove({
        previousIndex: 0,
        nextIndex: 1,
        pageCount: 3,
        lastReportedIndex: 0,
        incognito: false,
      }),
    ).toEqual({ countTurn: true, reportPageIndex: 1 });
    expect(
      resolveReaderMove({
        previousIndex: 1,
        nextIndex: 1,
        pageCount: 3,
        lastReportedIndex: 0,
        incognito: false,
      }),
    ).toEqual({ countTurn: false });
  });

  it('la página final es un grupo propio al final, también en doble página y RTL', () => {
    const pages = Array.from({ length: 5 }, () => ({ width: 800, height: 1200 }));
    const single = buildReadingGroups(pages, false, true, false, true);
    expect(single[single.length - 1]).toEqual([{ pageIndex: 5, end: true }]);
    const double = buildReadingGroups(pages, true, true, false, true);
    expect(double.map(group => group.map(slot => slot.pageIndex))).toEqual([
      [0],
      [1, 2],
      [3, 4],
      [5],
    ]);
    expect(double[double.length - 1][0].end).toBe(true);
    const rtl = buildReadingGroups(pages, false, true, true, true);
    expect(rtl[rtl.length - 1]).toEqual([{ pageIndex: 5, end: true }]);
    expect(buildReadingGroups([], false, true, false, true)).toEqual([]);
  });
});

describe('textos y tarjeta del siguiente', () => {
  it('dice «Nº 4 terminado» o «Tomo 2 terminado» según el cómic', () => {
    const numero = getComicText(
      makeBook({ metadata: { title: 'Faro', number: '4', tags: ['grapa'] } }),
    );
    const tomo = getComicText(
      makeBook({
        media: { status: 'READY', pagesCount: 120 },
        metadata: { title: 'Faro', number: '2', tags: ['tomo'] },
      }),
    );
    expect(getFinishedLabel(numero)).toBe('Nº 4 terminado');
    expect(getFinishedLabel(tomo)).toBe('Tomo 2 terminado');
    expect(getFinishedLabel({})).toBe('Terminado');
  });

  it('compone la etiqueta de leer, las páginas y si está descargado', () => {
    expect(getNextReadLabel('Nº 5')).toBe('Leer el nº 5');
    expect(getNextReadLabel('Tomo 2')).toBe('Leer el tomo 2');
    expect(getNextReadLabel(undefined)).toBe('Leer');
    expect(getPagesLabel(1)).toBe('1 página');
    expect(getPagesLabel(28)).toBe('28 páginas');
    expect(getPagesLabel(0)).toBeUndefined();

    const next = makeBook({
      metadata: { title: 'Faro Negro', number: '5', tags: ['grapa'] },
    });
    const info = buildNextBookInfo({
      book: next,
      downloaded: true,
      record: makeRecord({ bookId: 'b1', pages: [{ number: 1, fileName: '1.jpg', mediaType: 'image/jpeg' }] }),
      baseUrl: 'https://example.test',
    });
    expect(info.title).toBe('Faro Negro');
    expect(info.badge).toBe('Nº 5');
    expect(info.subtitle).toBe('Ya está descargado · 28 páginas');
    expect(info.readLabel).toBe('Leer el nº 5');
    expect(info.coverUri).toBe('file:///b1/1');

    const online = buildNextBookInfo({
      book: makeBook({ id: 'b2' }),
      downloaded: false,
      baseUrl: 'https://example.test',
    });
    expect(online.subtitle).toBe('28 páginas');
    expect(online.coverUri).toBe('https://example.test/api/v1/books/b2/thumbnail');
  });

  it('prepara la portada de lo que está a medias con su progreso', () => {
    const item = makeInProgressCoverItem({
      book: makeBook({
        readProgress: { page: 5, completed: false },
      }),
      baseUrl: 'https://example.test',
      onPress: jest.fn(),
    });
    expect(item.title).toBe('Faro Negro');
    expect(item.meta).toBe('Nº 5');
    expect(item.progress).toBeCloseTo(5 / 28);
    expect(item.coverUri).toBe('https://example.test/api/v1/books/b1/thumbnail');
  });
});

describe('siguiente cómic sin conexión', () => {
  const records = [
    makeRecord({ bookId: 'b1', number: '1', downloadedAt: 1 }),
    makeRecord({ bookId: 'b3', number: '3', downloadedAt: 3 }),
    makeRecord({ bookId: 'b2', number: '2', downloadedAt: 2 }),
  ];

  it('sigue con el siguiente descargado por número de la serie', () => {
    expect(findNextOfflineBook({ records, bookId: 'b1', seriesId: 's1' })?.id).toBe('b2');
    expect(findNextOfflineBook({ records, bookId: 'b2', seriesId: 's1' })?.id).toBe('b3');
    expect(findNextOfflineBook({ records, bookId: 'b3', seriesId: 's1' })).toBeUndefined();
  });

  it('salta los que no están descargados y respeta el orden de la guía', () => {
    const somente = [records[0], records[1]];
    expect(findNextOfflineBook({ records: somente, bookId: 'b1', seriesId: 's1' })?.id).toBe('b3');
    expect(
      findNextOfflineBook({
        records: somente,
        bookId: 'b1',
        seriesId: 's1',
        guideBookIds: ['b1', 'b2', 'b3'],
      })?.id,
    ).toBe('b3');
    expect(
      findNextOfflineBook({
        records: somente,
        bookId: 'b3',
        seriesId: 's1',
        guideBookIds: ['b1', 'b2', 'b3'],
      }),
    ).toBeUndefined();
  });

  it('no llama a Komga sin conexión y distingue el último', async () => {
    const get = jest.fn();
    const api = { get } as never;
    const next = await getNextBook({
      api,
      bookId: 'b1',
      seriesId: 's1',
      offline: true,
      records,
    });
    expect(next?.id).toBe('b2');
    expect(get).not.toHaveBeenCalled();
    expect(
      await getNextBook({ api, bookId: 'b3', seriesId: 's1', offline: true, records }),
    ).toBeUndefined();
  });

  it('lo a medias sin conexión sale de las descargas con progreso pendiente', () => {
    const pending = {
      b1: { page: 4, completed: false },
      b2: { page: 28, completed: true },
      b3: { page: 2, completed: false },
      b9: { page: 2, completed: false },
    };
    const list = getOfflineBooksInProgress(records, pending, 'b1');
    expect(list.map(book => book.id)).toEqual(['b3']);
    expect(list[0].readProgress).toEqual({ page: 2, completed: false });
    expect(list[0].metadata.number).toBe('3');
    expect(getOfflineBooksInProgress(records, pending, 'b3').map(book => book.id)).toEqual(['b1']);
    expect(getOfflineBooksInProgress(records, {}, 'b1')).toEqual([]);
  });
});

describe('pantalla de fin', () => {
  const baseProps = {
    finishedLabel: 'Nº 4 terminado',
    topInset: 0,
    bottomInset: 0,
    leftInset: 0,
    rightInset: 0,
    onClose: jest.fn(),
    nextStatus: 'ready' as const,
    nextBook: {
      book: makeBook(),
      title: 'Faro Negro',
      badge: 'Nº 5',
      subtitle: 'Ya está descargado · 28 páginas',
      coverUri: 'https://example.test/cover.jpg',
      readLabel: 'Leer el nº 5',
      seriesTitle: 'Faro Negro',
    },
    noNextMessage: 'No hay más cómics en esta serie.',
    onRetryNext: jest.fn(),
    onReadNext: jest.fn(),
    onViewSeries: jest.fn(),
    countdown: 5,
    onCancelCountdown: jest.fn(),
    inProgressStatus: 'ready' as const,
    inProgressItems: [
      {
        id: 'b9',
        coverUri: 'https://example.test/other.jpg',
        title: 'Otra historia',
        meta: 'Nº 2',
        accessibilityLabel: 'Otra historia, Nº 2',
        onPress: jest.fn(),
      },
    ],
    onRetryInProgress: jest.fn(),
    onOpenLibrary: jest.fn(),
  };

  beforeEach(() => {
    mockThemeState.dark = true;
  });

  it('muestra lo terminado, la tarjeta del siguiente con cuenta atrás y lo a medias', () => {
    const tree = render(<EndScreen {...baseProps} />);
    const all = texts(tree);
    expect(all).toContain('Nº 4 terminado');
    expect(all).toContain('Faro Negro');
    expect(all).toContain('Nº 5');
    expect(all).toContain('Ya está descargado · 28 páginas');
    expect(all).toContain('Leer el nº 5');
    expect(all).toContain('Ver serie');
    expect(all).toContain('Siguiente en 5 s');
    expect(all).toContain('O cambia de historia');
    expect(all).toContain('Otra historia');

    act(() => pressable(tree, 'Cerrar lector')!.props.onPress());
    act(() => pressable(tree, 'Leer el nº 5')!.props.onPress());
    act(() => pressable(tree, 'Ver serie')!.props.onPress());
    act(() => pressable(tree, 'Otra historia, Nº 2')!.props.onPress());
    act(() => pressable(tree, 'Cancelar apertura automática del siguiente cómic')!.props.onPress());
    expect(baseProps.onClose).toHaveBeenCalledTimes(1);
    expect(baseProps.onReadNext).toHaveBeenCalledTimes(1);
    expect(baseProps.onViewSeries).toHaveBeenCalledTimes(1);
    expect(baseProps.inProgressItems[0].onPress).toHaveBeenCalledTimes(1);
    expect(baseProps.onCancelCountdown).toHaveBeenCalledTimes(1);
  });

  it('en el último lo dice y propone otra lectura; sin a medias, abre la biblioteca', () => {
    const props = {
      ...baseProps,
      nextStatus: 'none' as const,
      nextBook: undefined,
      countdown: null,
      inProgressItems: [],
    };
    const tree = render(<EndScreen {...props} />);
    const all = texts(tree);
    expect(all).toContain('No hay más cómics en esta serie.');
    expect(all).toContain('No tienes otras lecturas a medias.');
    expect(all).not.toContain('No se pudo cargar el siguiente.');
    act(() => pressable(tree, 'Ir a la biblioteca')!.props.onPress());
    expect(props.onOpenLibrary).toHaveBeenCalledTimes(1);
  });

  it('distingue el error del vacío y deja reintentar las dos cargas', () => {
    const props = {
      ...baseProps,
      nextStatus: 'error' as const,
      nextBook: undefined,
      countdown: null,
      inProgressStatus: 'error' as const,
      inProgressItems: [],
    };
    const tree = render(<EndScreen {...props} />);
    const all = texts(tree);
    expect(all).toContain('No se pudo cargar el siguiente.');
    expect(all).toContain('No se pudo cargar lo que tienes a medias.');
    expect(all).not.toContain('No hay más cómics en esta serie.');
    act(() => pressable(tree, 'Reintentar cargar el siguiente')!.props.onPress());
    act(() => pressable(tree, 'Reintentar cargar lo que tienes a medias')!.props.onPress());
    expect(props.onRetryNext).toHaveBeenCalledTimes(1);
    expect(props.onRetryInProgress).toHaveBeenCalledTimes(1);
  });

  it('sin guía o sin serie oculta «Ver serie» y se adapta al tema claro', () => {
    mockThemeState.dark = false;
    const props = { ...baseProps, onViewSeries: undefined, countdown: null };
    const tree = render(<EndScreen {...props} />);
    expect(texts(tree)).not.toContain('Ver serie');
    expect(tree.root.findAllByType(Text).some(node => node.props.children === 'Nº 4 terminado')).toBe(true);
  });

  it('en paginado deja volver con los toques de los bordes', () => {
    const onEdgeTap = jest.fn();
    const tree = render(<EndScreen {...baseProps} onEdgeTap={onEdgeTap} countdown={null} />);
    const zones = tree.root.findAll(
      node => typeof node.props.onPress === 'function' && node.props.accessible === false,
    );
    expect(zones).toHaveLength(2);
    act(() => zones[0].props.onPress());
    act(() => zones[1].props.onPress());
    expect(onEdgeTap.mock.calls).toEqual([[0], [1]]);
  });
});
