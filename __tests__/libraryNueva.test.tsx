import React from 'react';
import { Dimensions, FlatList, ScrollView, StyleSheet, Text } from 'react-native';
import renderer, { act } from 'react-test-renderer';

const mockApi = {};
const mockCredentials = {
  id: 'server-1',
  baseUrl: 'https://example.test',
  email: 'u',
  password: 'p',
};
const mockStorage: Record<string, string | null> = {};
let mockFavoriteIds = ['s1', 's2'];
let mockOfflineState = { offline: false, manual: false, auto: true };
let mockWindowWidth = 390;

const mockSeries = [
  {
    id: 's1',
    name: 'La Zarpa',
    booksCount: 9,
    booksReadCount: 7,
    booksUnreadCount: 2,
    booksInProgressCount: 0,
    metadata: { title: 'La Zarpa' },
  },
  {
    id: 's2',
    name: 'Faro Negro',
    booksCount: 12,
    booksReadCount: 3,
    booksUnreadCount: 9,
    booksInProgressCount: 0,
    metadata: { title: 'Faro Negro' },
  },
  {
    id: 's3',
    name: 'Una serie con un nombre larguísimo que ocupa dos líneas enteras',
    booksCount: 5,
    booksReadCount: 0,
    booksUnreadCount: 5,
    booksInProgressCount: 0,
    metadata: { title: 'Una serie con un nombre larguísimo que ocupa dos líneas enteras' },
  },
];

let mockSeriesState: any;
let mockCollectionsState: any;
let mockLibrariesState: any;
let mockNewCountsState: any;
let mockGuidesState: any;
let mockFavoritesState: any;
const mockQueryClient = { invalidateQueries: jest.fn() };

jest.mock('../src/shared/theme', () => {
  const { darkColors, lightColors } = require('../src/shared/theme/colors');
  const { typography } = require('../src/shared/theme/typography');
  const { radii, spacing, layout } = require('../src/shared/theme/spacing');
  return {
    useTheme: () => ({
      colors: darkColors ?? lightColors,
      spacing,
      radii,
      layout,
      typography,
      isDark: true,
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

jest.mock('@react-navigation/native', () => {
  const mockReact = require('react');
  return {
    useFocusEffect: (callback: () => void) => {
      mockReact.useEffect(callback, [callback]);
    },
  };
});

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn((key: string) => Promise.resolve(mockStorage[key] ?? null)),
  setItem: jest.fn((key: string, value: string) => {
    mockStorage[key] = value;
    return Promise.resolve();
  }),
  removeItem: jest.fn((key: string) => {
    delete mockStorage[key];
    return Promise.resolve();
  }),
}));

jest.mock('@features/auth/AuthContext', () => ({
  useAuth: () => ({ api: mockApi, credentials: mockCredentials }),
}));

jest.mock('@features/sync/progressQueue', () => ({
  flushPendingProgress: jest.fn(() => Promise.resolve()),
}));

jest.mock('@features/offline/offlineMode', () => ({
  useOfflineState: () => mockOfflineState,
}));

jest.mock('../src/features/library/favorites', () => ({
  getFavoriteIds: jest.fn(() => Promise.resolve(mockFavoriteIds)),
}));

jest.mock('../src/features/library/coverStore', () => ({
  seriesCoverUri: (baseUrl: string, seriesId: string) =>
    `${baseUrl}/series/${seriesId}.jpg`,
}));

jest.mock('../src/features/library/components/DownloadsSection', () => {
  const mockReact = require('react');
  const { Text: MockText } = require('react-native');
  return {
    DownloadsSection: () => mockReact.createElement(MockText, null, 'Panel de descargas'),
  };
});

jest.mock('@features/guides/components/GuideCardItem', () => {
  const mockReact = require('react');
  const { Text: MockText, TouchableOpacity } = require('react-native');
  return {
    GuideCardItem: ({ guide, onPress }: { guide: { id: string; name: string }; onPress: () => void }) =>
      mockReact.createElement(
        TouchableOpacity,
        { accessibilityLabel: `guía ${guide.id}`, onPress },
        mockReact.createElement(MockText, null, guide.name),
      ),
  };
});

jest.mock('@shared/api/komga', () => ({
  getLibraries: jest.fn(),
  getSeries: jest.fn(),
  getSeriesById: jest.fn(),
  getRecentBooksByCreated: jest.fn(),
  collectionThumbnailUrl: () => '',
  getAllReadLists: jest.fn(),
  getCollections: jest.fn(),
  getReadListBooks: jest.fn(),
  getReadListThumbnails: jest.fn(),
  readListThumbnailUrl: () => '',
  bookThumbnailUrl: () => '',
}));

jest.mock('@tanstack/react-query', () => ({
  useInfiniteQuery: (options: { queryKey?: unknown[] }) =>
    options.queryKey?.[0] === 'collections' ? mockCollectionsState : mockSeriesState,
  useQuery: (options: { queryKey?: unknown[] }) => {
    const key = options.queryKey ?? [];
    if (key[0] === 'libraries') {
      return mockLibrariesState;
    }
    if (key[0] === 'library' && key[1] === 'recent-created-books') {
      return mockNewCountsState;
    }
    if (key[0] === 'readlists') {
      return mockGuidesState;
    }
    if (key[0] === 'favorites') {
      return mockFavoritesState;
    }
    return mockLibrariesState;
  },
  useQueryClient: () => mockQueryClient,
}));

import { CoverCard } from '../src/shared/components/CoverCard';
import { TabPills } from '../src/shared/components/TabPills';
import { layout } from '../src/shared/theme/spacing';
import { LibraryScreen } from '../src/features/library/LibraryScreen';

const navigation = {
  navigate: jest.fn(),
  setParams: jest.fn(),
};

async function flush() {
  await act(async () => {
    await Promise.resolve();
    await new Promise<void>(resolve => setTimeout(resolve, 0));
  });
}

async function renderLibrary() {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <LibraryScreen navigation={navigation as never} route={{ params: undefined } as never} />,
    );
  });
  await flush();
  return tree;
}

function texts(tree: renderer.ReactTestRenderer): string[] {
  return tree.root
    .findAllByType(Text)
    .map(node => node.props.children)
    .flat()
    .filter((value): value is string => typeof value === 'string');
}

function panel(tree: renderer.ReactTestRenderer, name: string) {
  const panelNode = tree.root
    .findAll(instance => instance.props.testID === `library-panel-${name}`)
    .at(-1);
  if (!panelNode) {
    throw new Error(`No se encontró el panel ${name}`);
  }
  return panelNode;
}

async function clickButton(tree: renderer.ReactTestRenderer, label: string) {
  const button = tree.root
    .findAll(
      node =>
        node.props.accessibilityLabel === label && typeof node.props.onPress === 'function',
    )
    .at(-1);
  if (!button) {
    throw new Error(`No se encontró el botón ${label}`);
  }
  await act(async () => {
    button.props.onPress();
  });
  await flush();
}

describe('Biblioteca nueva', () => {
  beforeEach(() => {
    for (const key of Object.keys(mockStorage)) {
      delete mockStorage[key];
    }
    mockFavoriteIds = ['s1', 's2'];
    mockOfflineState = { offline: false, manual: false, auto: true };
    mockWindowWidth = 390;
    Dimensions.set({
      window: { width: 390, height: 800, scale: 1, fontScale: 1 },
      screen: { width: 390, height: 800, scale: 1, fontScale: 1 },
    });
    mockQueryClient.invalidateQueries.mockClear();
    navigation.navigate.mockClear();
    navigation.setParams.mockClear();

    mockSeriesState = {
      data: { pages: [{ content: mockSeries, totalElements: 8 }] },
      isLoading: false,
      isError: false,
      isRefetching: false,
      hasNextPage: false,
      isFetchingNextPage: false,
      refetch: jest.fn(),
      fetchNextPage: jest.fn(),
    };
    mockCollectionsState = {
      data: { pages: [{ content: [] }] },
      isSuccess: true,
      isLoading: false,
      isError: false,
      isRefetching: false,
      hasNextPage: false,
      isFetchingNextPage: false,
      refetch: jest.fn(),
      fetchNextPage: jest.fn(),
    };
    mockLibrariesState = {
      data: [{ id: 'lib1', name: 'Mi biblioteca' }],
      isLoading: false,
      isError: false,
      isRefetching: false,
      refetch: jest.fn(),
    };
    mockStorage['bunker616.seriesLastSeen'] = JSON.stringify({
      s1: '2026-01-10T00:00:00Z',
      s2: '2026-01-05T00:00:00Z',
    });
    mockNewCountsState = {
      data: [
        { seriesId: 's1', created: '2026-01-12T10:00:00Z' },
        { seriesId: 's1', created: '2026-01-11T09:00:00Z' },
        { seriesId: 's2', created: '2026-01-11T10:00:00Z' },
      ],
      isLoading: false,
      isError: false,
      refetch: jest.fn(),
    };
    mockGuidesState = {
      data: [],
      isLoading: false,
      isError: false,
      refetch: jest.fn(),
    };
    mockFavoritesState = {
      data: [],
      isLoading: false,
      isError: false,
      isRefetching: false,
      refetch: jest.fn(),
    };

  });

  it('pinta los cuatro apartados en pastillas, el recuento y el orden', async () => {
    mockCollectionsState = {
      ...mockCollectionsState,
      data: { pages: [{ content: [{ id: 'c1', name: 'Colección', ordered: true, seriesIds: ['s1'] }] }] },
    };
    const tree = await renderLibrary();
    for (const label of ['Series', 'Guías', 'Colecciones', 'Descargas']) {
      const pill = tree.root
        .findAll(
          node =>
            node.props.accessibilityLabel === label &&
            node.props.accessibilityRole === 'button',
        )
        .at(-1);
      expect(pill).toBeDefined();
      expect(pill!.props.accessibilityState).toEqual({ selected: label === 'Series' });
    }
    expect(texts(tree)).toContain('Biblioteca');
    expect(texts(tree)).toContain('8 series');
    expect(texts(tree)).toContain('Título');
    act(() => tree.unmount());
  });

  it('las pastillas no crecen en vertical en ningún apartado, con o sin aviso de sin conexión', async () => {
    mockCollectionsState = {
      ...mockCollectionsState,
      data: { pages: [{ content: [{ id: 'c1', name: 'Colección', ordered: true, seriesIds: ['s1'] }] }] },
    };
    for (const offline of [false, true]) {
      mockOfflineState = { offline, manual: offline, auto: false };
      const tree = await renderLibrary();
      for (const label of ['Series', 'Guías', 'Colecciones', 'Descargas']) {
        await clickButton(tree, label);
        const pills = tree.root.findByType(TabPills);
        const scroll = pills.findByType(ScrollView);
        const scrollStyle = StyleSheet.flatten(scroll.props.style);
        expect(scrollStyle.flexGrow).toBe(0);
        expect(scrollStyle.flexShrink).toBe(0);
        const pill = pills
          .findAll(
            node =>
              node.props.accessibilityLabel === label &&
              node.props.accessibilityRole === 'button' &&
              typeof node.props.onPress === 'function',
          )
          .at(-1);
        expect(StyleSheet.flatten(pill!.props.style).minHeight).toBe(layout.buttonHeight);
      }
      act(() => tree.unmount());
    }
  });

  it('la cuadrícula enseña nombre, leídos de total y los nuevos solo en las series seguidas', async () => {
    const tree = await renderLibrary();
    const coverCards = tree.root.findAllByType(CoverCard);
    const byTitle = Object.fromEntries(coverCards.map(card => [card.props.title, card.props]));

    expect(byTitle['La Zarpa']).toMatchObject({
      detail: '7 de 9',
      label: '2 nuevos',
      stacked: true,
    });
    expect(byTitle['Faro Negro']).toMatchObject({
      detail: '3 de 12',
      label: '1 nuevo',
      stacked: true,
    });
    expect(byTitle['Una serie con un nombre larguísimo que ocupa dos líneas enteras']).toBeDefined();
    expect(
      byTitle['Una serie con un nombre larguísimo que ocupa dos líneas enteras'].label,
    ).toBeUndefined();
    expect(
      byTitle['Una serie con un nombre larguísimo que ocupa dos líneas enteras'].detail,
    ).toBe('0 de 5');

    const allTexts = texts(tree);
    expect(allTexts).toEqual(
      expect.arrayContaining(['La Zarpa', '7 de 9', '2 nuevos', '1 nuevo']),
    );
    expect(allTexts.join(' ')).not.toContain('undefined');

    const card = coverCards.find(node => node.props.title === 'La Zarpa')!;
    expect(card.props.progressLabel).toBe('7 de 9 leídos');
    expect(card.props.progress).toBeCloseTo(7 / 9);
    act(() => tree.unmount());
  });

  it('conserva la vista de lista y la recuerda entre aperturas', async () => {
    const tree = await renderLibrary();
    expect(
      panel(tree, 'series').findByType(FlatList).props.numColumns,
    ).toBe(3);

    await clickButton(tree, 'Ver en lista');

    const AsyncStorage = require('@react-native-async-storage/async-storage');
    expect(AsyncStorage.setItem).toHaveBeenCalledWith(
      'bunker616.libraryViewMode',
      'list',
    );
    expect(
      panel(tree, 'series').findByType(FlatList).props.numColumns,
    ).toBe(1);
    act(() => tree.unmount());
  });

  it('en tableta aprovecha el ancho y al girar cambia de columnas sin romper la rejilla', async () => {
    mockWindowWidth = 900;
    Dimensions.set({
      window: { width: 900, height: 800, scale: 1, fontScale: 1 },
      screen: { width: 900, height: 800, scale: 1, fontScale: 1 },
    });
    const tree = await renderLibrary();
    const grid = panel(tree, 'series').findByType(FlatList);
    expect(grid.props.numColumns).toBe(6);
    const widths = tree.root.findAllByType(CoverCard).map(card => card.props.width);
    expect(Math.min(...widths)).toBeGreaterThan(112);

    mockWindowWidth = 390;
    expect(() => {
      act(() => {
        Dimensions.set({
          window: { width: mockWindowWidth, height: 800, scale: 1, fontScale: 1 },
          screen: { width: mockWindowWidth, height: 800, scale: 1, fontScale: 1 },
        });
        tree.update(
          <LibraryScreen navigation={navigation as never} route={{ params: undefined } as never} />,
        );
      });
    }).not.toThrow();
    expect(panel(tree, 'series').findByType(FlatList).props.numColumns).toBe(3);
    act(() => tree.unmount());
  });

  it('si falla al refrescar mantiene las series y distingue el error del vacío', async () => {
    mockSeriesState = { ...mockSeriesState, isError: true };
    const tree = await renderLibrary();
    expect(texts(tree)).toContain('La Zarpa');
    expect(texts(tree)).not.toContain('No se pudieron cargar las series.');
    act(() => tree.unmount());

    mockSeriesState = {
      ...mockSeriesState,
      data: { pages: [{ content: [], totalElements: 0 }] },
      isError: true,
    };
    const errorTree = await renderLibrary();
    expect(texts(errorTree)).toContain('No se pudieron cargar las series.');
    await clickButton(errorTree, 'Reintentar');
    expect(mockSeriesState.refetch).toHaveBeenCalledTimes(1);
    act(() => errorTree.unmount());

    mockSeriesState = {
      ...mockSeriesState,
      data: { pages: [{ content: [], totalElements: 0 }] },
      isError: false,
    };
    const emptyTree = await renderLibrary();
    expect(texts(emptyTree)).toContain('No se encontraron series.');
    expect(texts(emptyTree)).not.toContain('Reintentar');
    act(() => emptyTree.unmount());
  });

  it('las favoritas con error dejan reintentar y no se confunden con no tener ninguna', async () => {
    mockFavoritesState = {
      data: undefined,
      isLoading: false,
      isError: true,
      isRefetching: false,
      refetch: jest.fn(),
    };
    const tree = await renderLibrary();
    await clickButton(tree, 'Mostrar solo favoritas');
    expect(texts(tree)).toContain('No se pudieron cargar las series favoritas.');
    expect(texts(tree)).not.toContain('Todavía no tienes series favoritas.');
    await clickButton(tree, 'Reintentar');
    expect(mockFavoritesState.refetch).toHaveBeenCalledTimes(1);
    await clickButton(tree, 'Mostrar todas las series');
    expect(texts(tree)).toContain('La Zarpa');
    act(() => tree.unmount());
  });

  it('al cambiar de apartado sus paneles siguen montados y ocultos', async () => {
    mockGuidesState = {
      data: [{ id: 'g1', name: 'Evento: La noche sin luz', bookIds: ['b1'] }],
      isLoading: false,
      isError: false,
      refetch: jest.fn(),
    };
    mockCollectionsState = {
      ...mockCollectionsState,
      data: { pages: [{ content: [{ id: 'c1', name: 'Colección', ordered: true, seriesIds: ['s1'] }] }] },
    };
    const tree = await renderLibrary();
    const seriesGrid = panel(tree, 'series').findByType(FlatList);

    await clickButton(tree, 'Guías');
    expect(panel(tree, 'series').props.accessibilityElementsHidden).toBe(true);
    expect(panel(tree, 'guides').props.accessibilityElementsHidden).toBe(false);
    expect(panel(tree, 'series').findByType(FlatList)).toBe(seriesGrid);
    expect(texts(tree)).toContain('Evento: La noche sin luz');
    expect(texts(tree)).toContain('Mis listas');

    await clickButton(tree, 'Colecciones');
    expect(panel(tree, 'guides').props.accessibilityElementsHidden).toBe(true);
    expect(panel(tree, 'collections').props.accessibilityElementsHidden).toBe(false);
    act(() => tree.unmount());
  });

  it('Guías guía en error y sin conexión conserva Mis listas del móvil', async () => {
    mockGuidesState = {
      data: undefined,
      isLoading: false,
      isError: true,
      refetch: jest.fn(),
    };
    const tree = await renderLibrary();
    await clickButton(tree, 'Guías');
    expect(texts(tree)).toContain('No se pudieron cargar las guías.');
    await clickButton(tree, 'Reintentar');
    expect(mockGuidesState.refetch).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());

    mockStorage['bunker616.customLists'] = JSON.stringify([
      { id: 'l1', name: 'Para este mes', seriesIds: [] },
    ]);
    mockGuidesState = { data: [], isLoading: false, isError: false, refetch: jest.fn() };
    mockCollectionsState = {
      ...mockCollectionsState,
      data: undefined,
      isSuccess: false,
    };
    mockOfflineState = { offline: true, manual: true, auto: false };
    const offlineTree = await renderLibrary();
    expect(panel(offlineTree, 'downloads').props.accessibilityElementsHidden).toBe(false);
    expect(texts(offlineTree)).toContain(
      'Modo sin conexión: solo se muestran los números descargados.',
    );

    await clickButton(offlineTree, 'Guías');
    expect(texts(offlineTree)).toContain(
      'Sin conexión: las guías de Komga no están disponibles.',
    );
    expect(texts(offlineTree)).toContain('Mis listas');
    expect(texts(offlineTree)).toContain('Para este mes');

    await clickButton(offlineTree, 'Colecciones');
    expect(texts(offlineTree)).toContain(
      'Sin conexión: las colecciones no están disponibles.',
    );
    act(() => offlineTree.unmount());
  });
});
