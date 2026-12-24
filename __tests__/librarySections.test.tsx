import React from 'react';
import { Text, TextInput } from 'react-native';
import renderer, { act } from 'react-test-renderer';

let mockCollectionsQuery: any = null;
const mockSeriesQuery: any = {
  data: { pages: [{ content: [] }] },
  isLoading: false,
  isError: false,
  isRefetching: false,
  hasNextPage: false,
  isFetchingNextPage: false,
  refetch: jest.fn(),
  fetchNextPage: jest.fn(),
};

function emptyCollectionsQuery() {
  return {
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
}

function errorCollectionsQuery() {
  return {
    data: undefined,
    isSuccess: false,
    isLoading: false,
    isError: true,
    isRefetching: false,
    hasNextPage: false,
    isFetchingNextPage: false,
    refetch: jest.fn(),
    fetchNextPage: jest.fn(),
  };
}

function nonEmptyCollectionsQuery() {
  return {
    ...emptyCollectionsQuery(),
    data: {
      pages: [
        {
          content: [{ id: 'c1', name: 'Colección', ordered: true, seriesIds: ['s1'] }],
        },
      ],
    },
  };
}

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
  const { Text: MockText, TouchableOpacity, View } = require('react-native');
  return {
    ScreenBackground: ({ children }: { children: React.ReactNode }) =>
      mockReact.createElement(View, null, children),
    SegmentedControl: ({
      options,
      value,
      onChange,
    }: {
      options: { value: string; label: string }[];
      value: string;
      onChange: (value: string) => void;
    }) =>
      mockReact.createElement(
        View,
        null,
        options.map(option =>
          mockReact.createElement(
            TouchableOpacity,
            {
              key: option.value,
              accessibilityLabel: `segmento ${option.label}`,
              accessibilityState: { selected: value === option.value },
              onPress: () => onChange(option.value),
            },
            mockReact.createElement(MockText, null, option.label),
          ),
        ),
      ),
    ErrorState: ({ message }: { message?: string }) =>
      mockReact.createElement(MockText, null, message ?? 'Error al cargar'),
    EmptyState: ({ message }: { message: string }) =>
      mockReact.createElement(MockText, null, message),
    CoverCard: () => null,
    Chip: () => null,
  };
});

jest.mock('@react-navigation/native', () => ({
  useFocusEffect: () => undefined,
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

jest.mock('@shared/api/komga', () => ({
  getLibraries: jest.fn(),
  getSeries: jest.fn(),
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
  useInfiniteQuery: (options: { queryKey?: unknown[] }) =>
    options.queryKey?.[0] === 'collections' ? mockCollectionsQuery : mockSeriesQuery,
  useQuery: () => ({
    data: [],
    isLoading: false,
    isError: false,
    isRefetching: false,
    refetch: jest.fn(),
  }),
  useQueryClient: () => ({ invalidateQueries: jest.fn() }),
}));

import { LibraryScreen } from '../src/features/library/LibraryScreen';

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

function textLabels(tree: renderer.ReactTestRenderer): string[] {
  return tree.root.findAllByType(Text).map(node => node.props.children);
}

async function clickSegment(tree: renderer.ReactTestRenderer, label: string) {
  const button = tree.root
    .findAll(
      node =>
        node.props.accessibilityLabel === `segmento ${label}` &&
        typeof node.props.onPress === 'function',
    )
    .at(-1);
  await act(async () => {
    button!.props.onPress();
  });
}

describe('segmento Colecciones de Biblioteca', () => {
  beforeEach(() => {
    mockCollectionsQuery = emptyCollectionsQuery();
    navigation.navigate.mockClear();
    navigation.setParams.mockClear();
  });

  it('se oculta cuando el servidor no tiene colecciones', async () => {
    const tree = await renderLibrary();
    const labels = textLabels(tree);
    expect(labels).toContain('Series');
    expect(labels).not.toContain('Colecciones');
    act(() => tree.unmount());
  });

  it('si falla la carga sigue viéndose y dice el error al entrar', async () => {
    mockCollectionsQuery = errorCollectionsQuery();
    const tree = await renderLibrary();
    expect(textLabels(tree)).toContain('Colecciones');
    await clickSegment(tree, 'Colecciones');
    expect(textLabels(tree)).toContain('Error al cargar');
    act(() => tree.unmount());
  });

  it('se ve cuando hay colecciones', async () => {
    mockCollectionsQuery = nonEmptyCollectionsQuery();
    const tree = await renderLibrary();
    expect(textLabels(tree)).toContain('Colecciones');
    act(() => tree.unmount());
  });

  it('si estaba seleccionado y desaparece vuelve a Series', async () => {
    mockCollectionsQuery = nonEmptyCollectionsQuery();
    const tree = await renderLibrary();
    await clickSegment(tree, 'Colecciones');
    expect(tree.root.findAllByType(TextInput)).toHaveLength(0);

    mockCollectionsQuery = emptyCollectionsQuery();
    await act(async () => {
      tree.update(
        <LibraryScreen navigation={navigation as never} route={{ params: undefined } as never} />,
      );
    });
    expect(textLabels(tree)).not.toContain('Colecciones');
    expect(
      tree.root.findAllByType(TextInput).some(input => input.props.placeholder === 'Buscar series'),
    ).toBe(true);
    act(() => tree.unmount());
  });
});
