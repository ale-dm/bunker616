import React from 'react';
import * as ReactNative from 'react-native';
import renderer, { act } from 'react-test-renderer';

const mockState = { width: 500, viewMode: 'grid' };

const mockSeries = [{ id: 's1', name: 'Serie de prueba', metadata: { title: 'Serie de prueba' } }];

jest.mock('../src/shared/theme', () => ({
  useTheme: () => ({
    colors: {
      background: '#000',
      card: '#111',
      label: '#fff',
      secondaryLabel: '#ccc',
      secondaryBackground: '#222',
      tertiaryBackground: '#333',
      tertiaryLabel: '#999',
      accent: '#08f',
      progress: '#0f8',
      separator: '#444',
    },
    spacing: { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 },
    radii: { md: 8, lg: 12, pill: 999 },
    layout: {
      screenPadding: 20,
      sectionGap: 30,
      sectionTitleGap: 13,
      coverWidth: 112,
      coverRadius: 6,
      coverGap: 8,
      largeCardHeight: 470,
      largeCardRadius: 18,
      guideWidth: 188,
      guideHeight: 106,
      guideRadius: 7,
      buttonHeight: 48,
      roundButtonSize: 44,
      characterSize: 84,
      characterSmallSize: 68,
    },
    typography: { largeTitle: {}, headline: {}, body: {}, footnote: {}, caption: {} },
  }),
}));

jest.mock('../src/shared/components', () => {
  const { CoverGrid } = jest.requireActual('../src/shared/components/CoverGrid');
  return {
    CoverImage: () => null,
    CoverCard: () => null,
    CoverGrid,
    CoverRow: () => null,
    EmptyState: () => null,
    ErrorState: () => null,
    ScreenBackground: ({ children }: { children: React.ReactNode }) => {
      const { View: MockView } = require('react-native');
      return require('react').createElement(MockView, null, children);
    },
    SectionTitle: () => null,
    Chip: () => null,
    SegmentedControl: () => null,
    TabPills: () => null,
  };
});

jest.mock('@react-navigation/native', () => ({
  useFocusEffect: () => undefined,
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn((key: string) =>
    Promise.resolve(key === 'bunker616.libraryViewMode' ? mockState.viewMode : null),
  ),
  setItem: jest.fn(() => Promise.resolve()),
}));

jest.mock('../src/features/auth/AuthContext', () => ({
  useAuth: () => ({
    api: {},
    credentials: { id: 'server-1', baseUrl: 'https://example.test', email: 'user', password: 'secret' },
  }),
}));

jest.mock('@tanstack/react-query', () => ({
  useQuery: (options: { queryKey?: unknown[] }) => {
    const key = options.queryKey?.[1];
    if (key === 'recent') {
      return { data: { content: mockSeries }, isError: false };
    }
    if (key === 'following') {
      return { data: [], isError: false };
    }
    return { data: { content: [] }, isError: false, refetch: jest.fn() };
  },
  useInfiniteQuery: () => ({
    data: { pages: [{ content: mockSeries }] },
    isLoading: false,
    isRefetching: false,
    hasNextPage: false,
    isFetchingNextPage: false,
    refetch: jest.fn(),
  }),
  useQueryClient: () => ({ invalidateQueries: jest.fn() }),
}));

jest.mock('../src/features/offline/offlineMode', () => ({
  useOfflineState: () => ({ offline: false, manual: false, auto: true }),
}));

jest.mock('../src/features/offline/offlineStore', () => ({
  localPageUri: () => '',
}));

jest.mock('../src/features/offline/useOfflineBook', () => ({
  useOfflineRecords: () => [],
}));

jest.mock('../src/features/library/favorites', () => ({
  getFavoriteIds: jest.fn(() => Promise.resolve([])),
}));

jest.mock('../src/features/library/seriesSeen', () => ({
  getSeriesLastSeen: jest.fn(() => Promise.resolve({})),
}));

jest.mock('../src/features/library/coverStore', () => ({
  seriesCoverUri: () => '',
}));

jest.mock('../src/features/notifications/newIssueAlerts', () => ({
  checkNewIssueAlerts: jest.fn(() => Promise.resolve()),
}));

jest.mock('../src/features/home/homeRefresh', () => ({
  refreshHomeOnFocus: jest.fn(() => Promise.resolve()),
}));

jest.mock('../src/features/library/components/SeriesListItem', () => ({
  SeriesListItem: () => null,
}));

jest.mock('../src/features/library/components/DownloadsSection', () => ({
  DownloadsSection: () => null,
}));

jest.mock('../src/features/library/components/ListsSection', () => ({
  ListsSection: () => null,
}));

jest.mock('../src/shared/api/komga', () => ({
  bookThumbnailUrl: () => '',
  collectionThumbnailUrl: () => '',
  getBooksInProgress: jest.fn(),
  getBooksRead: jest.fn(),
  getOnDeck: jest.fn(),
  getSeries: jest.fn(),
  getSeriesById: jest.fn(),
  getSeriesBooks: jest.fn(),
  getLibraries: jest.fn(),
}));

import { HomeScreen } from '../src/features/home/HomeScreen';
import { LibraryScreen } from '../src/features/library/LibraryScreen';

const navigation = { navigate: jest.fn() } as never;

function renderHome() {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(<HomeScreen navigation={navigation} route={{} as never} />);
  });
  return tree;
}

async function renderLibrary() {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(<LibraryScreen navigation={navigation} route={{} as never} />);
  });
  return tree;
}

function changeWidthAndRerender(tree: renderer.ReactTestRenderer, render: () => React.ReactElement) {
  mockState.width = 600;
  act(() => {
    tree.update(render());
  });
}

describe('rejillas al cambiar el ancho de la ventana', () => {
  beforeEach(() => {
    mockState.width = 500;
    mockState.viewMode = 'grid';
    jest.spyOn(ReactNative, 'useWindowDimensions').mockImplementation(() => ({
      width: mockState.width,
      height: 800,
      scale: 1,
      fontScale: 1,
    }));
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('Inicio vuelve a montar la lista al cambiar el número de columnas', () => {
    const tree = renderHome();
    expect(() =>
      changeWidthAndRerender(tree, () => <HomeScreen navigation={navigation} route={{} as never} />),
    ).not.toThrow();
    act(() => tree.unmount());
  });

  it('Biblioteca en cuadrícula vuelve a montar la lista al cambiar el número de columnas', async () => {
    const tree = await renderLibrary();
    expect(() =>
      changeWidthAndRerender(tree, () => <LibraryScreen navigation={navigation} route={{} as never} />),
    ).not.toThrow();
    act(() => tree.unmount());
  });

  it('Biblioteca en lista no cambia el número de columnas al girar', async () => {
    mockState.viewMode = 'list';
    const tree = await renderLibrary();
    mockState.width = 600;
    expect(() =>
      act(() => {
        tree.update(<LibraryScreen navigation={navigation} route={{} as never} />);
      }),
    ).not.toThrow();
    act(() => tree.unmount());
  });
});
