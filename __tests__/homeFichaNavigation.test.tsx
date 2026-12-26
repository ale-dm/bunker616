import React from 'react';
import renderer, { act } from 'react-test-renderer';

const mockQueries: Record<string, any> = {};
const mockQueryClient = { invalidateQueries: jest.fn() };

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

jest.mock('@tanstack/react-query', () => ({
  useQuery: (options: { queryKey: unknown[] }) =>
    mockQueries[JSON.stringify(options.queryKey)] ?? {
      data: undefined,
      isLoading: false,
      isError: false,
      refetch: jest.fn(),
    },
  useQueryClient: () => mockQueryClient,
}));

jest.mock('@react-navigation/native', () => ({
  useFocusEffect: () => undefined,
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('@features/auth/AuthContext', () => ({
  useAuth: () => ({
    api: {},
    credentials: { id: 'server-1', baseUrl: 'https://example.test', email: 'u', password: 'p' },
  }),
}));

jest.mock('../src/shared/components', () => {
  const mockReact = require('react');
  const { Text, TouchableOpacity, View } = require('react-native');
  return {
    ScreenBackground: ({ children }: { children: React.ReactNode }) =>
      mockReact.createElement(View, null, children),
    CoverImage: () => null,
    CoverCard: ({ title, onPress }: { title: string; onPress?: () => void }) =>
      mockReact.createElement(
        TouchableOpacity,
        { accessibilityLabel: `card ${title}`, onPress },
        mockReact.createElement(Text, null, title),
      ),
    CoverRow: ({ title, items }: { title: string; items: { id: string; onPress?: () => void }[] }) =>
      mockReact.createElement(
        View,
        null,
        items.map(item =>
          mockReact.createElement(
            TouchableOpacity,
            {
              key: item.id,
              accessibilityLabel: `row ${title} ${item.id}`,
              onPress: item.onPress,
            },
            mockReact.createElement(Text, null, title),
          ),
        ),
      ),
    EmptyState: ({ message }: { message: string }) =>
      mockReact.createElement(Text, null, message),
    ErrorState: () => null,
    SectionTitle: ({ title }: { title: string }) =>
      mockReact.createElement(Text, null, title),
    LargeCard: ({
      primaryAction,
      secondaryAction,
    }: {
      primaryAction: { label: string; accessibilityLabel?: string; onPress: () => void };
      secondaryAction?: { label: string; accessibilityLabel?: string; onPress: () => void };
    }) =>
      mockReact.createElement(
        View,
        null,
        [primaryAction, secondaryAction]
          .filter(Boolean)
          .map(action =>
            mockReact.createElement(
              TouchableOpacity,
              {
                key: action!.label,
                accessibilityLabel: action!.accessibilityLabel ?? action!.label,
                onPress: action!.onPress,
              },
              mockReact.createElement(Text, null, action!.label),
            ),
          ),
      ),
  };
});

jest.mock('@shared/api/komga', () => ({
  bookThumbnailUrl: (baseUrl: string, bookId: string) => `${baseUrl}/books/${bookId}.jpg`,
  getBooksInProgress: jest.fn(),
  getBooksRead: jest.fn(),
  getOnDeck: jest.fn(),
  getSeries: jest.fn(),
  getSeriesById: jest.fn(),
  getSeriesBooks: jest.fn(),
}));

jest.mock('@features/library/coverStore', () => ({
  seriesCoverUri: (baseUrl: string, seriesId: string) => `${baseUrl}/series/${seriesId}.jpg`,
}));

jest.mock('@features/library/favorites', () => ({
  getFavoriteIds: jest.fn(() => Promise.resolve([])),
}));

jest.mock('@features/library/seriesSeen', () => ({
  getSeriesLastSeen: jest.fn(() => Promise.resolve({})),
}));

jest.mock('@features/notifications/newIssueAlerts', () => ({
  checkNewIssueAlerts: jest.fn(() => Promise.resolve()),
}));

jest.mock('../src/features/home/homeRefresh', () => ({
  refreshHomeOnFocus: jest.fn(() => Promise.resolve()),
}));

jest.mock('../src/features/home/components/GuidesSection', () => ({
  GuidesSection: () => null,
}));

jest.mock('@features/offline/offlineMode', () => ({
  useOfflineState: () => ({ offline: false, manual: false, auto: true }),
}));

jest.mock('@features/offline/useOfflineBook', () => ({
  useOfflineRecords: () => [],
}));

jest.mock('@features/offline/offlineStore', () => ({
  localPageUri: (bookId: string, page: { number: number }) => `file:///${bookId}/${page.number}`,
}));

jest.mock('@shared/utils/useGridColumns', () => ({
  useGridColumns: () => 3,
}));

import { HomeScreen } from '../src/features/home/HomeScreen';

function book(id: string, seriesId: string, seriesTitle: string, title: string, page?: number) {
  return {
    id,
    seriesId,
    seriesTitle,
    libraryId: 'lib1',
    name: title,
    number: 1,
    media: { status: 'READY', pagesCount: 28 },
    metadata: { title, number: '1', tags: ['grapa'] },
    ...(page !== undefined ? { readProgress: { page, completed: false } } : {}),
  };
}

describe('portadas de Inicio', () => {
  const navigation = { navigate: jest.fn(), goBack: jest.fn() };

  beforeEach(() => {
    for (const key of Object.keys(mockQueries)) {
      delete mockQueries[key];
    }
    mockQueryClient.invalidateQueries.mockClear();
    navigation.navigate.mockClear();
    mockQueries[JSON.stringify(['home', 'in-progress'])] = {
      data: {
        content: [
          book('b1', 's1', 'Serie A', 'El faro', 12),
          book('b2', 's2', 'Serie B', 'En curso', 4),
        ],
      },
      isLoading: false,
      isError: false,
      refetch: jest.fn(),
    };
    mockQueries[JSON.stringify(['home', 'on-deck'])] = {
      data: { content: [book('b3', 's3', 'Serie C', 'A continuación')] },
      isLoading: false,
      isError: false,
      refetch: jest.fn(),
    };
    mockQueries[JSON.stringify(['home', 'recent'])] = {
      data: { content: [] },
      isLoading: false,
      isError: false,
      refetch: jest.fn(),
    };
    mockQueries[JSON.stringify(['home', 'finished'])] = {
      data: { content: [book('b4', 's4', 'Serie D', 'Terminado')] },
      isLoading: false,
      isError: false,
      refetch: jest.fn(),
    };
    mockQueries[JSON.stringify(['home', 'following'])] = {
      data: [],
      isLoading: false,
      isError: false,
      refetch: jest.fn(),
    };
  });

  async function renderHome() {
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <HomeScreen navigation={navigation as never} route={{} as never} />,
      );
    });
    return tree;
  }

  it('la tarjeta abre el lector y la ficha; la fila abre la ficha y no repite la tarjeta', async () => {
    const tree = await renderHome();

    const primary = tree.root
      .findAll(
        node =>
          node.props.accessibilityLabel === 'Seguir leyendo Serie A' &&
          typeof node.props.onPress === 'function',
      )
      .at(-1);
    expect(primary).toBeDefined();
    act(() => primary!.props.onPress());
    expect(navigation.navigate).toHaveBeenCalledWith('Reader', {
      bookId: 'b1',
      title: 'El faro',
      seriesId: 's1',
    });

    const secondary = tree.root
      .findAll(
        node =>
          node.props.accessibilityLabel === 'Ver ficha de Serie A' &&
          typeof node.props.onPress === 'function',
      )
      .at(-1);
    act(() => secondary!.props.onPress());
    expect(navigation.navigate).toHaveBeenLastCalledWith('Comic', {
      bookId: 'b1',
      title: 'El faro',
    });

    expect(
      tree.root.findAll(node => node.props.accessibilityLabel === 'row Seguir leyendo b1'),
    ).toHaveLength(0);

    const row = tree.root
      .findAll(
        node =>
          node.props.accessibilityLabel === 'row Seguir leyendo b2' &&
          typeof node.props.onPress === 'function',
      )
      .at(-1);
    act(() => row!.props.onPress());
    expect(navigation.navigate).toHaveBeenLastCalledWith('Comic', {
      bookId: 'b2',
      title: 'En curso',
    });

    const onDeck = tree.root
      .findAll(
        node =>
          node.props.accessibilityLabel === 'row Seguir leyendo b3' &&
          typeof node.props.onPress === 'function',
      )
      .at(-1);
    act(() => onDeck!.props.onPress());
    expect(navigation.navigate).toHaveBeenLastCalledWith('Comic', {
      bookId: 'b3',
      title: 'A continuación',
    });

    expect(
      tree.root.findAll(node => node.props.accessibilityLabel === 'row Terminadas recientemente b4'),
    ).toHaveLength(0);
    act(() => tree.unmount());
  });
});
