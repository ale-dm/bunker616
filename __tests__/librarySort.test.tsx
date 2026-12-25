import React from 'react';
import { Text, TextInput } from 'react-native';
import renderer, { act } from 'react-test-renderer';

let mockFocusCallbacks: Array<() => void> = [];
let mockInfiniteOptions: any;
const mockInvalidateQueries = jest.fn();
const mockGetSeries = jest.fn();

const mockSeriesQuery = {
  data: { pages: [{ content: [], totalElements: 8 }] },
  isLoading: false,
  isError: false,
  isRefetching: false,
  hasNextPage: false,
  isFetchingNextPage: false,
  refetch: jest.fn(),
  fetchNextPage: jest.fn(),
};

const mockCollectionsQuery = {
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

jest.mock('../src/shared/theme', () => {
  const { darkColors } = require('../src/shared/theme/colors');
  const { typography } = require('../src/shared/theme/typography');
  const { radii, spacing, layout } = require('../src/shared/theme/spacing');
  return {
    useTheme: () => ({
      colors: darkColors,
      spacing,
      radii,
      layout,
      typography,
      isDark: true,
    }),
  };
});

jest.mock('../src/shared/components', () => {
  const mockReact = require('react');
  const { ScrollView, Text: MockText, TextInput: MockInput, TouchableOpacity, View } = require('react-native');
  return {
    ScreenBackground: ({ children }: { children: React.ReactNode }) =>
      mockReact.createElement(View, null, children),
    TabPills: ({
      options,
      value,
      onChange,
    }: {
      options: { value: string; label: string }[];
      value: string;
      onChange: (value: string) => void;
    }) =>
      mockReact.createElement(
        ScrollView,
        { horizontal: true },
        options.map(option =>
          mockReact.createElement(
            TouchableOpacity,
            {
              key: option.value,
              accessibilityLabel: `pill ${option.label}`,
              accessibilityState: { selected: value === option.value },
              onPress: () => onChange(option.value),
            },
            mockReact.createElement(MockText, null, option.label),
          ),
        ),
      ),
    CoverGrid: ({
      data,
      renderItem,
      header,
      empty,
      viewMode = 'grid',
    }: {
      data: any[];
      renderItem: (item: any, index: number, layout: any) => React.ReactElement;
      header?: React.ReactElement | null;
      empty?: React.ReactElement | null;
      viewMode?: 'grid' | 'list';
    }) =>
      mockReact.createElement(
        View,
        null,
        header ?? null,
        data.length > 0
          ? data.map((item, index) =>
              mockReact.createElement(
                mockReact.Fragment,
                { key: item.id ?? index },
                renderItem(item, index, { cardWidth: 112, columns: 3, viewMode }),
              ),
            )
          : empty ?? null,
      ),
    SegmentedControl: () => null,
    ErrorState: ({ message }: { message?: string }) =>
      mockReact.createElement(MockText, null, message ?? 'Error al cargar'),
    EmptyState: ({ message }: { message: string }) =>
      mockReact.createElement(MockText, null, message),
    CoverCard: (props: { title: string; detail?: string; label?: string }) =>
      mockReact.createElement(
        View,
        { accessibilityLabel: [props.title, props.detail, props.label].filter(Boolean).join(', ') },
        mockReact.createElement(MockText, null, props.title),
      ),
    Chip: ({ label, active, onPress }: { label: string; active?: boolean; onPress: () => void }) =>
      mockReact.createElement(
        TouchableOpacity,
        {
          accessibilityLabel: label,
          accessibilityState: { selected: !!active },
          onPress,
        },
        mockReact.createElement(MockText, null, label),
      ),
    TextInput: MockInput,
  };
});

jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (callback: () => void) => {
    mockFocusCallbacks.push(callback);
  },
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
  removeItem: jest.fn(() => Promise.resolve()),
}));

jest.mock('@features/auth/AuthContext', () => ({
  useAuth: () => ({
    api: {},
    credentials: { id: 'server-1', baseUrl: 'https://example.test', email: 'u', password: 'p' },
  }),
}));

jest.mock('@features/sync/progressQueue', () => ({
  flushPendingProgress: jest.fn(() => Promise.resolve()),
}));

jest.mock('@features/offline/offlineMode', () => ({
  useOfflineState: () => ({ offline: false, manual: false, auto: true }),
}));

jest.mock('@shared/api/komga', () => ({
  getLibraries: jest.fn(),
  getSeries: (...args: unknown[]) => mockGetSeries(...args),
  getSeriesById: jest.fn(),
  collectionThumbnailUrl: () => '',
}));

jest.mock('../src/features/library/favorites', () => ({
  getFavoriteIds: jest.fn(() => Promise.resolve([])),
}));

jest.mock('../src/features/library/coverStore', () => ({
  seriesCoverUri: () => '',
}));

jest.mock('../src/features/library/components/DownloadsSection', () => ({
  DownloadsSection: () => null,
}));

jest.mock('../src/features/library/components/GuidesSection', () => ({
  GuidesSection: () => null,
}));

jest.mock('../src/features/library/components/SeriesListItem', () => ({
  SeriesListItem: () => null,
}));

jest.mock('@tanstack/react-query', () => ({
  useInfiniteQuery: (options: any) => {
    if (options.queryKey?.[0] === 'series') {
      mockInfiniteOptions = options;
    }
    return options.queryKey?.[0] === 'collections' ? mockCollectionsQuery : mockSeriesQuery;
  },
  useQuery: (options: { queryKey?: unknown[] }) =>
    options.queryKey?.[0] === 'libraries'
      ? {
          data: [{ id: 'lib1', name: 'Mi biblioteca' }],
          isLoading: false,
          isError: false,
          isRefetching: false,
          refetch: jest.fn(),
        }
      : {
          data: [],
          isLoading: false,
          isError: false,
          isRefetching: false,
          refetch: jest.fn(),
        },
  useQueryClient: () => ({ invalidateQueries: mockInvalidateQueries }),
}));

import { LibraryScreen } from '../src/features/library/LibraryScreen';
import { LIBRARY_SORT_OPTIONS } from '../src/features/library/sortOptions';

const navigation = {
  navigate: jest.fn(),
  setParams: jest.fn(),
};

async function renderLibrary() {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <LibraryScreen navigation={navigation as never} route={{ params: undefined } as never} />,
    );
  });
  return tree;
}

function pressByLabel(tree: renderer.ReactTestRenderer, label: string) {
  const button = tree.root
    .findAll(
      node =>
        node.props.accessibilityLabel === label && typeof node.props.onPress === 'function',
    )
    .at(-1);
  if (!button) {
    throw new Error(`No se encontró el botón ${label}`);
  }
  return button;
}

describe('orden de la Biblioteca', () => {
  beforeEach(() => {
    mockInvalidateQueries.mockClear();
    mockGetSeries.mockReset();
    mockGetSeries.mockResolvedValue({
      content: [],
      number: 0,
      size: 24,
      totalElements: 0,
      totalPages: 0,
      first: true,
      last: true,
    });
    mockInfiniteOptions = undefined;
    mockFocusCallbacks = [];
    mockSeriesQuery.data = { pages: [{ content: [], totalElements: 8 }] };
  });

  it('ofrece Título, Llegada, Última lectura y Actualizadas', () => {
    expect(LIBRARY_SORT_OPTIONS).toEqual([
      { value: 'title', label: 'Título' },
      { value: 'recent', label: 'Llegada' },
      { value: 'readDate', label: 'Última lectura' },
      { value: 'modified', label: 'Actualizadas' },
    ]);
  });

  it('muestra el recuento y cambia el orden al tocar, aplicado con biblioteca, búsqueda y filtro', async () => {
    const tree = await renderLibrary();

    const texts = tree.root.findAllByType(Text).map(node => node.props.children);
    expect(texts).toContain('8 series');
    expect(texts).toContain('Título');

    await act(async () => {
      pressByLabel(tree, 'Mi biblioteca').props.onPress();
      pressByLabel(tree, 'En curso').props.onPress();
      tree.root
        .findAllByType(TextInput)
        .find(input => input.props.placeholder === 'Filtrar por nombre')!
        .props.onChangeText('lobo');
    });

    await act(async () => {
      pressByLabel(tree, 'Orden: Título').props.onPress();
    });
    expect(
      tree.root.findAllByType(Text).map(node => node.props.children),
    ).toContain('Llegada');

    await act(async () => {
      pressByLabel(tree, 'Orden: Llegada').props.onPress();
    });

    expect(mockInfiniteOptions.queryKey).toEqual([
      'series',
      'lib1',
      'lobo',
      'readDate',
      'IN_PROGRESS',
    ]);
    expect(
      tree.root.findAllByType(Text).map(node => node.props.children),
    ).toContain('Última lectura');

    await mockInfiniteOptions.queryFn({ pageParam: 1 });
    expect(mockGetSeries).toHaveBeenCalledWith(expect.anything(), {
      libraryId: 'lib1',
      search: 'lobo',
      sort: 'readDate',
      readStatus: 'IN_PROGRESS',
      page: 1,
      size: 24,
    });
    act(() => tree.unmount());
  });

  it('al volver a la pestaña solo refresca la lista si ordena por Última lectura', async () => {
    const tree = await renderLibrary();
    mockInvalidateQueries.mockClear();

    await act(async () => {
      mockFocusCallbacks.forEach(callback => callback());
      await new Promise<void>(resolve => setTimeout(() => resolve(), 0));
    });
    expect(
      mockInvalidateQueries.mock.calls.some(
        ([options]) => options?.queryKey?.[0] === 'series',
      ),
    ).toBe(false);
    expect(
      mockInvalidateQueries.mock.calls.some(
        ([options]) =>
          options?.queryKey?.[0] === 'library' &&
          options?.queryKey?.[1] === 'recent-created-books',
      ),
    ).toBe(false);

    await act(async () => {
      pressByLabel(tree, 'Orden: Título').props.onPress();
    });
    await act(async () => {
      pressByLabel(tree, 'Orden: Llegada').props.onPress();
    });
    mockInvalidateQueries.mockClear();

    await act(async () => {
      mockFocusCallbacks.forEach(callback => callback());
      await new Promise<void>(resolve => setTimeout(() => resolve(), 0));
    });
    expect(mockInvalidateQueries).toHaveBeenCalledWith({
      queryKey: ['series', undefined, '', 'readDate', 'all'],
    });
    act(() => tree.unmount());
  });

  it('el orden antiguo Recientes ya no se muestra', async () => {
    const tree = await renderLibrary();
    expect(tree.root.findAllByType(Text).map(node => node.props.children)).not.toContain('Recientes');
    act(() => tree.unmount());
  });
});
