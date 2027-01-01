import React from 'react';
import { Text, TextInput } from 'react-native';
import * as ReactNative from 'react-native';
import renderer, { act } from 'react-test-renderer';

jest.mock('../src/shared/components/AlertDialog', () => {
  const actual = jest.requireActual('../src/shared/components/AlertDialog');
  return { ...actual, showAlert: jest.fn() };
});

const mockThemeState = { dark: true };
const mockQueries: Record<string, any> = {};
const mockQueryClient = { invalidateQueries: jest.fn() };
const mockAuth: any = {
  api: {},
  credentials: { id: 'server-1', baseUrl: 'https://example.test', email: 'u', password: 'p' },
};
const mockOffline = { enabled: false, manual: false, records: [] as any[] };
const mockCover = { custom: false };
const mockGrid = { columns: 3 };
const mockStore = new Map<string, string>();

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
      mockReact.createElement(View, { testID: 'cover-image', style: props.style }),
  };
});

jest.mock('@tanstack/react-query', () => ({
  useQuery: (options: { queryKey: unknown[] }) =>
    mockQueries[JSON.stringify(options.queryKey)] ?? {
      data: undefined,
      isLoading: false,
      isError: false,
      isRefetching: false,
      refetch: jest.fn(),
    },
  useQueryClient: () => mockQueryClient,
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn((key: string) => Promise.resolve(mockStore.get(key) ?? null)),
    setItem: jest.fn((key: string, value: string) => {
      mockStore.set(key, value);
      return Promise.resolve();
    }),
    removeItem: jest.fn((key: string) => {
      mockStore.delete(key);
      return Promise.resolve();
    }),
  },
}));

jest.mock('@features/auth/AuthContext', () => ({
  useAuth: () => mockAuth,
}));

jest.mock('@shared/api/komga', () => ({
  getAllReadLists: jest.fn(),
  getAllSeriesBooks: jest.fn(),
  getBookPages: jest.fn(() => Promise.resolve([])),
  getReadListsByBookId: jest.fn(),
  getSeriesBooks: jest.fn(),
  getSeriesById: jest.fn(),
  updateReadProgress: jest.fn(() => Promise.resolve()),
  bookThumbnailUrl: (baseUrl: string, bookId: string) => `${baseUrl}/books/${bookId}.jpg`,
}));

jest.mock('@shared/api/client', () => ({
  getAuthHeaders: () => ({ Authorization: 'Basic mock' }),
}));

jest.mock('../src/features/offline/offlineStore', () => ({
  downloadBook: jest.fn(() => Promise.resolve()),
  getOfflineRecords: jest.fn(() => Promise.resolve([])),
  localPageUri: (bookId: string, page: { number: number }) =>
    `file:///${bookId}/${page.number}`,
  markDownloadManual: jest.fn(() => Promise.resolve()),
}));

jest.mock('../src/features/offline/autoDownloadPrefs', () => ({
  isSeriesAutoDownloadEnabled: jest.fn(() => Promise.resolve(false)),
  setSeriesAutoDownload: jest.fn(() => Promise.resolve()),
}));

jest.mock('../src/features/offline/autoDownload', () => ({
  syncSeriesAutoDownloads: jest.fn(() => Promise.resolve()),
}));

jest.mock('../src/features/offline/offlineMode', () => ({
  useOfflineState: () => ({
    offline: mockOffline.enabled,
    manual: mockOffline.manual,
    auto: true,
  }),
}));

jest.mock('../src/features/offline/useOfflineBook', () => ({
  useOfflineRecords: () => mockOffline.records,
}));

jest.mock('@features/library/seriesSeen', () => ({
  markSeriesSeen: jest.fn(() => Promise.resolve()),
}));

jest.mock('@features/library/coverStore', () => ({
  hasCustomCover: () => mockCover.custom,
  pickCustomCover: jest.fn(async () => {
    mockCover.custom = true;
    return true;
  }),
  removeCustomCover: jest.fn(async () => {
    mockCover.custom = false;
  }),
  seriesCoverUri: (baseUrl: string, seriesId: string) => `${baseUrl}/series/${seriesId}.jpg`,
}));

jest.mock('@features/library/favorites', () => ({
  getFavoriteIds: jest.fn(() => Promise.resolve([])),
  toggleFavorite: jest.fn(() => Promise.resolve(['s1'])),
}));

jest.mock('@features/library/components/CustomListsModal', () => ({
  CustomListsModal: () => null,
}));

jest.mock('../src/features/series/seriesNotes', () => ({
  getSeriesNote: jest.fn(() => Promise.resolve('')),
  setSeriesNote: jest.fn(() => Promise.resolve()),
}));

jest.mock('@shared/utils/useGridColumns', () => ({
  useGridColumns: () => mockGrid.columns,
}));

jest.mock('../src/features/guides/components/GuideCardItem', () => {
  const mockReact = require('react');
  const { TouchableOpacity: MockTouchable, Text: MockText } = require('react-native');
  return {
    GuideCardItem: ({ guide, onPress }: { guide: { id: string; name: string }; onPress: () => void }) =>
      mockReact.createElement(
        MockTouchable,
        { accessibilityLabel: `abrir ${guide.id}`, onPress },
        mockReact.createElement(MockText, null, guide.name),
      ),
  };
});

import { SeriesScreen } from '../src/features/series/SeriesScreen';
import { downloadBook, getOfflineRecords } from '../src/features/offline/offlineStore';
import { setSeriesAutoDownload } from '../src/features/offline/autoDownloadPrefs';
import { syncSeriesAutoDownloads } from '../src/features/offline/autoDownload';
import { getReadListsByBookId, updateReadProgress } from '../src/shared/api/komga';
import { toggleFavorite } from '../src/features/library/favorites';
import { pickCustomCover } from '../src/features/library/coverStore';
import { getSeriesNote, setSeriesNote } from '../src/features/series/seriesNotes';
import type { Book, ReadList, Series } from '../src/shared/types/komga';

function makeSeries(overrides: Partial<Series> = {}): Series {
  return {
    id: 's1',
    libraryId: 'lib1',
    name: 'Faro Negro',
    booksCount: 3,
    booksReadCount: 1,
    booksUnreadCount: 2,
    booksInProgressCount: 0,
    booksMetadata: { tags: ['grapa'] },
    metadata: {
      title: 'Faro Negro (2011-2015)',
      status: 'ONGOING',
      publisher: 'Editorial Única',
      genres: ['Aventura'],
    },
    ...overrides,
  };
}

function makeBook(
  id: string,
  number: number,
  overrides: Partial<Book> = {},
): Book {
  return {
    id,
    seriesId: 's1',
    seriesTitle: 'Faro Negro',
    libraryId: 'lib1',
    name: `Número ${number}`,
    number,
    media: { status: 'READY', pagesCount: 28 },
    metadata: {
      title: `Historia ${number}`,
      number: String(number),
      releaseDate: `2011-0${Math.min(9, Math.max(1, number))}-01`,
      tags: ['grapa'],
      authors: [{ name: 'Ana Rius', role: 'writer' }],
    },
    ...overrides,
  };
}

function makeBooks(count: number): Book[] {
  return Array.from({ length: count }, (_, index) => makeBook(`b${index + 1}`, index + 1));
}

function queryResult(data: unknown, extra: Record<string, unknown> = {}) {
  return {
    data,
    isLoading: false,
    isError: false,
    isRefetching: false,
    refetch: jest.fn(),
    ...extra,
  };
}

function setSeriesQueries(series: Series | undefined, books: Book[] | undefined, guides: ReadList[] = []) {
  if (series !== undefined) {
    mockQueries[JSON.stringify(['series', 's1'])] = queryResult(series);
  }
  if (books !== undefined) {
    mockQueries[JSON.stringify(['series', 's1', 'books', 'all'])] = queryResult({ content: books });
  }
  mockQueries[JSON.stringify(['readlists'])] = queryResult(guides);
}

async function flush() {
  await act(async () => {
    await new Promise<void>(resolve => setTimeout(resolve, 0));
  });
}

async function renderSeries(
  params: { seriesId: string; title: string } = {
    seriesId: 's1',
    title: 'Faro Negro (2011-2015)',
  },
) {
  const navigation = {
    navigate: jest.fn(),
    goBack: jest.fn(),
    setParams: jest.fn(),
  };
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <SeriesScreen
        navigation={navigation as never}
        route={{ params } as never}
      />,
    );
  });
  await flush();
  return { tree, navigation };
}

function findPressable(tree: renderer.ReactTestRenderer, label: string) {
  return tree.root
    .findAll(node => node.props.accessibilityLabel === label && typeof node.props.onPress === 'function')
    .at(-1) as renderer.ReactTestInstance | undefined;
}

function texts(tree: renderer.ReactTestRenderer): string[] {
  return tree.root
    .findAllByType(Text)
    .map(node =>
      Array.isArray(node.props.children)
        ? node.props.children.join('')
        : String(node.props.children),
    );
}

function cardLabels(tree: renderer.ReactTestRenderer): string[] {
  return tree.root
    .findAll(
      node =>
        typeof node.props.accessibilityLabel === 'string' &&
        node.props.accessibilityLabel.startsWith('Nº ') &&
        typeof node.props.onPress === 'function',
    )
    .map(node => node.props.accessibilityLabel as string);
}

describe('SeriesScreen', () => {
  let scrollSpy: jest.SpyInstance;
  const alertSpy = require('../src/shared/components/AlertDialog').showAlert as jest.Mock;

  beforeEach(() => {
    mockThemeState.dark = true;
    mockAuth.api = {};
    mockAuth.credentials = {
      id: 'server-1',
      baseUrl: 'https://example.test',
      email: 'u',
      password: 'p',
    };
    mockOffline.enabled = false;
    mockOffline.manual = false;
    mockOffline.records = [];
    mockCover.custom = false;
    mockGrid.columns = 3;
    mockStore.clear();
    for (const key of Object.keys(mockQueries)) {
      delete mockQueries[key];
    }
    mockQueryClient.invalidateQueries.mockReset();
    mockQueryClient.invalidateQueries.mockResolvedValue(undefined);
    alertSpy.mockClear();
    (downloadBook as jest.Mock).mockClear();
    (getOfflineRecords as jest.Mock).mockReset();
    (getOfflineRecords as jest.Mock).mockResolvedValue([]);
    (setSeriesAutoDownload as jest.Mock).mockClear();
    (syncSeriesAutoDownloads as jest.Mock).mockClear();
    (getReadListsByBookId as jest.Mock).mockClear();
    (updateReadProgress as jest.Mock).mockClear();
    (toggleFavorite as jest.Mock).mockReset();
    (toggleFavorite as jest.Mock).mockResolvedValue(['s1']);
    (pickCustomCover as jest.Mock).mockClear();
    (getSeriesNote as jest.Mock).mockReset();
    (getSeriesNote as jest.Mock).mockResolvedValue('');
    (setSeriesNote as jest.Mock).mockClear();
    scrollSpy = jest
      .spyOn(ReactNative.FlatList.prototype as any, 'scrollToIndex')
      .mockImplementation(() => undefined);
  });

  afterEach(() => {
    scrollSpy.mockRestore();
  });

  afterAll(() => {
    alertSpy.mockReset();
  });

  it('llama a la pestaña Tomos, Números o Cómics según lo que haya y no añade Personajes', async () => {
    setSeriesQueries(makeSeries({ booksCount: 2 }), [makeBook('b1', 1), makeBook('b2', 2)]);
    const numbers = await renderSeries();
    expect(findPressable(numbers.tree, 'Números')).toBeDefined();
    expect(findPressable(numbers.tree, 'Guías')).toBeUndefined();
    expect(findPressable(numbers.tree, 'Detalles')).toBeDefined();
    expect(findPressable(numbers.tree, 'Personajes')).toBeUndefined();
    expect(texts(numbers.tree)).toContain('2011 – 2015 · 2 números · 1 leído');
    act(() => numbers.tree.unmount());

    mockQueries[JSON.stringify(['series', 's1'])] = queryResult(
      makeSeries({
        booksMetadata: { tags: ['tomo'] },
        metadata: { ...makeSeries().metadata, title: 'La Zarpa (2012-2019)' },
      }),
    );
    mockQueries[JSON.stringify(['series', 's1', 'books', 'all'])] = queryResult({
      content: [
        makeBook('t1', 1, {
          media: { status: 'READY', pagesCount: 200 },
          metadata: { ...makeBook('t1', 1).metadata, tags: ['tomo'] },
        }),
      ],
    });
    const volumes = await renderSeries({ seriesId: 's1', title: 'La Zarpa' });
    expect(findPressable(volumes.tree, 'Tomos')).toBeDefined();
    act(() => volumes.tree.unmount());

    mockQueries[JSON.stringify(['series', 's1'])] = queryResult(
      makeSeries({
        booksMetadata: { tags: [] },
        metadata: { ...makeSeries().metadata, title: 'Una sola' },
      }),
    );
    mockQueries[JSON.stringify(['series', 's1', 'books', 'all'])] = queryResult({
      content: [
        makeBook('x1', 1, {
          media: { status: 'READY', pagesCount: 0 },
          metadata: { ...makeBook('x1', 1).metadata, tags: [] },
        }),
      ],
    });
    const comics = await renderSeries({ seriesId: 's1', title: 'Una sola' });
    expect(findPressable(comics.tree, 'Cómics')).toBeDefined();
    act(() => comics.tree.unmount());
  });

  it('muestra Personajes si los cómics los traen y lleva a la página del personaje y del autor', async () => {
    const book = makeBook('b1', 1, {
      metadata: {
        ...makeBook('b1', 1).metadata,
        notableEntities: [{ kind: 'team', name: 'La Zarpa' }],
        authors: [{ name: 'Ana Rius', role: 'writer' }],
      },
    });
    setSeriesQueries(makeSeries({ booksCount: 1, booksReadCount: 0 }), [book]);
    const { tree, navigation } = await renderSeries();

    expect(findPressable(tree, 'Personajes')).toBeDefined();
    act(() => findPressable(tree, 'Personajes')!.props.onPress());
    const character = findPressable(tree, 'Ver personaje La Zarpa');
    expect(character).toBeDefined();
    act(() => character!.props.onPress());
    expect(navigation.navigate).toHaveBeenCalledWith('Character', {
      name: 'La Zarpa',
      kind: 'team',
    });

    act(() => findPressable(tree, 'Detalles')!.props.onPress());
    const author = findPressable(tree, 'Ver autor Ana Rius');
    expect(author).toBeDefined();
    act(() => author!.props.onPress());
    expect(navigation.navigate).toHaveBeenCalledWith('Author', { name: 'Ana Rius' });
    act(() => tree.unmount());
  });

  it('señala cuál toca ahora y se desplaza a él en cuadrícula y en lista', async () => {
    const books = makeBooks(30);
    books[14] = makeBook('b15', 15, {
      readProgress: { page: 5, completed: false },
    });
    setSeriesQueries(makeSeries({ booksCount: 30, booksReadCount: 0 }), books);
    const { tree, navigation } = await renderSeries();

    expect(scrollSpy).toHaveBeenCalledWith({ index: 4, animated: false, viewPosition: 0.3 });
    expect(texts(tree).filter(text => text === 'Vas por aquí')).toHaveLength(1);
    act(() => findPressable(tree, 'Seguir leyendo Historia 15')!.props.onPress());
    expect(navigation.navigate).toHaveBeenCalledWith('Reader', {
      bookId: 'b15',
      title: 'Historia 15',
      seriesId: 's1',
    });
    act(() => tree.unmount());

    mockStore.set('bunker616.seriesViewMode', 'list');
    scrollSpy.mockClear();
    const list = await renderSeries();
    expect(scrollSpy).toHaveBeenCalledWith({ index: 14, animated: false, viewPosition: 0.3 });
    act(() => list.tree.unmount());
  });

  it('no salta si el cómic actual está al principio, si no hay progreso ni al tocar orden o filtro', async () => {
    setSeriesQueries(makeSeries({ booksCount: 30, booksReadCount: 0 }), makeBooks(30));
    const untouched = await renderSeries();
    expect(scrollSpy).not.toHaveBeenCalled();
    expect(findPressable(untouched.tree, 'Empezar Historia 1')).toBeDefined();
    expect(texts(untouched.tree)).toContain('Empezar');
    expect(texts(untouched.tree)).not.toContain('Seguir leyendo');
    act(() => findPressable(untouched.tree, 'Leídos')!.props.onPress());
    expect(texts(untouched.tree)).toContain('No hay cómics con este filtro.');
    act(() => untouched.tree.unmount());

    const startBooks = makeBooks(30);
    startBooks[1] = makeBook('b2', 2, { readProgress: { page: 3, completed: false } });
    setSeriesQueries(makeSeries({ booksCount: 30, booksReadCount: 0 }), startBooks);
    const atStart = await renderSeries();
    expect(scrollSpy).not.toHaveBeenCalled();
    act(() => atStart.tree.unmount());

    mockStore.set('bunker616.seriesViewMode', 'list');
    scrollSpy.mockClear();
    const atListStart = await renderSeries();
    expect(scrollSpy).not.toHaveBeenCalled();
    act(() => atListStart.tree.unmount());

    mockStore.delete('bunker616.seriesViewMode');
    const books = makeBooks(30);
    books[8] = makeBook('b9', 9, { readProgress: { page: 3, completed: false } });
    setSeriesQueries(makeSeries({ booksCount: 30, booksReadCount: 0 }), books);
    scrollSpy.mockClear();
    const filtered = await renderSeries();
    expect(scrollSpy).toHaveBeenCalledWith({ index: 2, animated: false, viewPosition: 0.3 });
    scrollSpy.mockClear();
    act(() => findPressable(filtered.tree, 'Por fecha')!.props.onPress());
    act(() => findPressable(filtered.tree, 'En progreso')!.props.onPress());
    expect(scrollSpy).not.toHaveBeenCalled();
    act(() => filtered.tree.unmount());
  });

  it('la cuadrícula se vuelve a montar al cambiar de columnas', async () => {
    const books = makeBooks(20);
    books[8] = makeBook('b9', 9, { readProgress: { page: 4, completed: false } });
    setSeriesQueries(makeSeries({ booksCount: 20, booksReadCount: 0 }), books);
    const navigation = { navigate: jest.fn(), goBack: jest.fn(), setParams: jest.fn() };
    const element = () => (
      <SeriesScreen
        navigation={navigation as never}
        route={{ params: { seriesId: 's1', title: 'Faro Negro' } } as never}
      />
    );
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(element());
    });
    await flush();
    expect(scrollSpy).toHaveBeenLastCalledWith({ index: 2, animated: false, viewPosition: 0.3 });

    mockGrid.columns = 6;
    scrollSpy.mockClear();
    expect(() =>
      act(() => {
        tree.update(element());
      }),
    ).not.toThrow();
    await flush();
    expect(scrollSpy).toHaveBeenLastCalledWith({ index: 1, animated: false, viewPosition: 0.3 });
    act(() => tree.unmount());
  });

  it('muestra solo las guías de Komga con algún cómic de la serie y las abre', async () => {
    setSeriesQueries(makeSeries(), [makeBook('b1', 1), makeBook('b2', 2)], [
      {
        id: 'g1',
        name: 'Evento: La noche sin luz',
        ordered: true,
        bookIds: ['x', 'b1'],
      },
      {
        id: 'g2',
        name: 'Otra guía',
        ordered: true,
        bookIds: ['x', 'y'],
      },
    ]);
    const { tree, navigation } = await renderSeries();

    act(() => findPressable(tree, 'Guías')!.props.onPress());
    expect(findPressable(tree, 'abrir g1')).toBeDefined();
    expect(findPressable(tree, 'abrir g2')).toBeUndefined();
    expect(getReadListsByBookId).not.toHaveBeenCalled();
    act(() => findPressable(tree, 'abrir g1')!.props.onPress());
    expect(navigation.navigate).toHaveBeenCalledWith('Guide', {
      readListId: 'g1',
      title: 'Evento: La noche sin luz',
    });
    act(() => tree.unmount());
  });

  it('conserva notas, favorito, portada propia, descarga, descarga automática, marcar toda la serie, orden y filtro', async () => {
    (getSeriesNote as jest.Mock).mockResolvedValue('Nota guardada');
    const books = [
      makeBook('b1', 1, {
        readProgress: { page: 28, completed: true },
        metadata: {
          ...makeBook('b1', 1).metadata,
          releaseDate: '2013-01-01',
        },
      }),
      makeBook('b2', 2, {
        metadata: { ...makeBook('b2', 2).metadata, releaseDate: '2011-01-01' },
      }),
    ];
    setSeriesQueries(
      makeSeries({
        booksCount: 2,
        metadata: {
          ...makeSeries().metadata,
          summary: 'Edición original: EE.UU. 2013.\n\nLa farera baja al muelle.',
        },
      }),
      books,
    );
    (getSeriesNote as jest.Mock).mockResolvedValue('Nota guardada');
    const { tree } = await renderSeries();
    await flush();

    // Favorito (Siguiendo) con la misma clave guardada.
    await act(async () => {
      await findPressable(tree, 'Seguir, añadir a favoritos')!.props.onPress();
    });
    await flush();
    expect(toggleFavorite).toHaveBeenCalledWith('s1');
    expect(findPressable(tree, 'Siguiendo, quitar de favoritos')).toBeDefined();
    expect(texts(tree)).toContain('Siguiendo');

    // Detalles: sinopsis de edición, metadatos y notas.
    act(() => findPressable(tree, 'Detalles')!.props.onPress());
    expect(texts(tree)).toContain('En curso');
    expect(texts(tree)).toContain('Editorial Única');
    expect(texts(tree)).toContain('Aventura');
    expect(texts(tree)).toContain('Ana Rius');
    expect(texts(tree)).toContain('Edición original: EE.UU. 2013.');
    const noteInput = tree.root
      .findAllByType(TextInput)
      .find(node => node.props.accessibilityLabel === 'Notas de la serie')!;
    expect(noteInput.props.value).toBe('Nota guardada');
    act(() => {
      noteInput.props.onChangeText('Mi nota');
      noteInput.props.onBlur();
    });
    expect(setSeriesNote).toHaveBeenCalledWith('s1', 'Mi nota');

    // Menú: portada, descarga automática, descarga y marcar serie.
    act(() => findPressable(tree, 'Más opciones de la serie')!.props.onPress());
    expect(findPressable(tree, 'Compartir')).toBeDefined();
    expect(findPressable(tree, 'Añadir a lista')).toBeDefined();
    expect(findPressable(tree, 'Cambiar portada')).toBeDefined();
    expect(findPressable(tree, 'Descargar solos los siguientes cómics')).toBeDefined();
    expect(findPressable(tree, 'Descargar serie')).toBeDefined();
    expect(findPressable(tree, 'Marcar serie leída')).toBeDefined();
    expect(findPressable(tree, 'Marcar serie sin leer')).toBeDefined();

    await act(async () => {
      findPressable(tree, 'Cambiar portada')!.props.onPress();
    });
    await flush();
    expect(pickCustomCover).toHaveBeenCalledWith('s1');
    act(() => findPressable(tree, 'Más opciones de la serie')!.props.onPress());
    expect(findPressable(tree, 'Quitar portada')).toBeDefined();

    await act(async () => {
      findPressable(tree, 'Descargar solos los siguientes cómics')!.props.onPress();
    });
    expect(setSeriesAutoDownload).toHaveBeenCalledWith('server-1', 's1', true);
    expect(syncSeriesAutoDownloads).toHaveBeenCalledWith(
      expect.objectContaining({ seriesId: 's1' }),
    );
    await flush();
    act(() => findPressable(tree, 'Más opciones de la serie')!.props.onPress());
    expect(findPressable(tree, 'Descargas automáticas: activadas (quitar)')).toBeDefined();

    await act(async () => {
      findPressable(tree, 'Descargar serie')!.props.onPress();
    });
    await flush();
    await flush();
    expect(downloadBook).toHaveBeenCalledTimes(2);

    act(() => findPressable(tree, 'Más opciones de la serie')!.props.onPress());
    await act(async () => {
      findPressable(tree, 'Marcar serie leída')!.props.onPress();
    });
    const alertCall = alertSpy.mock.calls.at(-1) as [
      string,
      string,
      Array<{ text: string; onPress?: () => Promise<void> }>,
    ];
    expect(alertCall[1]).toContain('cómics');
    await act(async () => {
      await alertCall[2].find(button => button.text === 'Aceptar')!.onPress?.();
    });
    expect(updateReadProgress).toHaveBeenCalledWith({}, 'b2', {
      page: 28,
      completed: true,
    });

    // Orden y filtro en la pestaña de cómics.
    act(() => findPressable(tree, 'Números')!.props.onPress());
    expect(cardLabels(tree)[0]).toContain('Nº 1');
    act(() => findPressable(tree, 'Por fecha')!.props.onPress());
    expect(cardLabels(tree)[0]).toContain('Nº 2');
    act(() => findPressable(tree, 'Leídos')!.props.onPress());
    expect(cardLabels(tree).some(label => label.includes('Nº 2'))).toBe(false);
    expect(cardLabels(tree).some(label => label.includes('Nº 1'))).toBe(true);

    // La vista de lista conserva el botón de marcar un cómic y usa su propia clave.
    (updateReadProgress as jest.Mock).mockClear();
    mockQueryClient.invalidateQueries.mockClear();
    act(() => findPressable(tree, 'Ver en lista')!.props.onPress());
    await flush();
    expect(mockStore.get('bunker616.seriesViewMode')).toBe('list');
    expect(mockStore.has('bunker616.libraryViewMode')).toBe(false);
    const markBook =
      findPressable(tree, 'Marcar Nº 1 como leído') ??
      findPressable(tree, 'Marcar Nº 1 como no leído');
    expect(markBook).toBeDefined();
    await act(async () => {
      await markBook!.props.onPress();
    });
    expect(updateReadProgress).toHaveBeenCalledWith({}, 'b1', {
      page: 0,
      completed: false,
    });
    expect(mockQueryClient.invalidateQueries).toHaveBeenCalledWith({
      queryKey: ['series', 's1', 'books', 'all'],
    });
    act(() => tree.unmount());
  });

  it('sin conexión enseña los cómics descargados y abre su ficha', async () => {
    mockAuth.api = {};
    mockOffline.enabled = true;
    mockOffline.manual = true;
    mockOffline.records = [
      {
        bookId: 'b1',
        seriesId: 's1',
        title: 'Tomo 1',
        seriesTitle: 'La Zarpa',
        number: '1',
        tags: ['tomo'],
        pages: [{ number: 1, fileName: '1.jpg', mediaType: 'image/jpeg' }],
        bytes: 100,
        downloadedAt: 1,
      },
      {
        bookId: 'other',
        seriesId: 's2',
        title: 'Otro',
        pages: [],
        bytes: 100,
        downloadedAt: 1,
      },
    ];
    setSeriesQueries(makeSeries(), undefined);
    const { tree, navigation } = await renderSeries({ seriesId: 's1', title: 'La Zarpa' });

    expect(texts(tree)).toContain('Modo sin conexión: solo se muestran los cómics descargados.');
    expect(texts(tree)).toContain('La Zarpa');
    expect(texts(tree)).toContain('1 descargado');
    expect(texts(tree)).not.toContain('Otro');
    const card = tree.root
      .findAll(
        node =>
          typeof node.props.accessibilityLabel === 'string' &&
          node.props.accessibilityLabel.includes('La Zarpa') &&
          node.props.accessibilityLabel.includes('Tomo 1') &&
          typeof node.props.onPress === 'function',
      )
      .at(-1);
    act(() => card!.props.onPress());
    expect(navigation.navigate).toHaveBeenCalledWith('Comic', {
      bookId: 'b1',
      title: 'Tomo 1',
    });
    act(() => tree.unmount());
  });

  it('sin conexión automática explica que es el servidor y no un modo manual', async () => {
    mockAuth.api = {};
    mockOffline.enabled = true;
    mockOffline.manual = false;
    mockOffline.records = [];
    setSeriesQueries(undefined, undefined);
    const { tree } = await renderSeries({ seriesId: 's1', title: 'La Zarpa' });

    expect(texts(tree)).toContain(
      'Sin conexión con el servidor: solo se muestran los cómics descargados.',
    );
    expect(texts(tree)).not.toContain(
      'Modo sin conexión: solo se muestran los cómics descargados.',
    );
    expect(texts(tree)).toContain('No tienes cómics descargados de esta serie.');
    act(() => tree.unmount());
  });

  it('con error deja reintentar y con la serie vacía lo dice', async () => {
    const refetch = jest.fn();
    mockQueries[JSON.stringify(['series', 's1'])] = queryResult(makeSeries());
    mockQueries[JSON.stringify(['series', 's1', 'books', 'all'])] = queryResult(undefined, {
      isError: true,
      refetch,
    });
    mockQueries[JSON.stringify(['readlists'])] = queryResult([]);
    const error = await renderSeries();
    expect(texts(error.tree)).not.toContain('Esta serie no tiene cómics.');
    act(() => findPressable(error.tree, 'Reintentar')!.props.onPress());
    expect(refetch).toHaveBeenCalledTimes(1);
    act(() => error.tree.unmount());

    mockQueries[JSON.stringify(['series', 's1', 'books', 'all'])] = queryResult({ content: [] });
    const empty = await renderSeries();
    expect(texts(empty.tree)).toContain('Esta serie no tiene cómics.');
    act(() => empty.tree.unmount());
  });
});
