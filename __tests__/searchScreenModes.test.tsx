import React from 'react';
import { Text, TextInput } from 'react-native';
import renderer, { act } from 'react-test-renderer';

let mockRouteName = 'Search';

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn() }),
  useRoute: () => ({ name: mockRouteName }),
}));

jest.mock('@tanstack/react-query', () => ({
  useQuery: () => ({
    data: undefined,
    isLoading: false,
    isError: false,
    isFetching: false,
    isRefetching: false,
    refetch: jest.fn(),
  }),
}));

jest.mock('../src/features/auth/AuthContext', () => ({
  useAuth: () => ({ api: {}, credentials: { baseUrl: 'https://example.test' } }),
}));

jest.mock('../src/features/offline/offlineMode', () => ({
  useOfflineState: () => ({ offline: false, manual: false, auto: true }),
}));

jest.mock('../src/features/offline/useOfflineBook', () => ({
  useOfflineRecords: () => [],
}));

jest.mock('../src/features/offline/offlineStore', () => ({
  localPageUri: () => '',
}));

jest.mock('../src/features/library/coverStore', () => ({
  seriesCoverUri: () => '',
}));

jest.mock('../src/features/people/peopleCoverStore', () => ({
  customPersonCoverUri: () => undefined,
  personCoverKey: (kind: string, name: string) => `${kind}:${name}`,
}));

jest.mock('../src/shared/api/komga', () => ({
  bookThumbnailUrl: () => '',
  getSeries: jest.fn(),
  searchBooks: jest.fn(),
  getReadLists: jest.fn(),
  getRecentBooksByCreated: jest.fn(),
  searchReadLists: jest.fn(),
  searchNotableEntities: jest.fn(),
  searchAuthors: jest.fn(),
  isNotFoundError: jest.fn(() => false),
  isUnsupportedConditionError: jest.fn(() => false),
}));

jest.mock('../src/features/search/searchHistory', () => ({
  getSearchHistory: jest.fn(() => Promise.resolve([])),
  addSearchTerm: jest.fn(),
  clearSearchHistory: jest.fn(),
}));

jest.mock('../src/shared/components', () => {
  const mockReact = require('react');
  const { View, Text: MockText } = require('react-native');
  return {
    ScreenBackground: ({ children, style }: { children: React.ReactNode; style?: object }) =>
      mockReact.createElement(View, { style }, children),
    EmptyState: ({ message }: { message: string }) => mockReact.createElement(MockText, null, message),
    ErrorState: () => null,
    CoverImage: () => null,
    TabPills: () => null,
  };
});

jest.mock('../src/shared/theme', () => {
  const { darkColors } = require('../src/shared/theme/colors');
  const { typography } = require('../src/shared/theme/typography');
  const { radii, spacing, layout } = require('../src/shared/theme/spacing');
  return {
    useTheme: () => ({ colors: darkColors, spacing, radii, layout, typography, isDark: true }),
  };
});

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

import { ExploreScreen } from '../src/features/search/ExploreScreen';

async function renderExplore() {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(<ExploreScreen />);
  });
  return tree;
}

describe('Explorar en el Stack y en la pestaña', () => {
  afterEach(() => {
    mockRouteName = 'Search';
  });

  it('en el Stack muestra «Volver» y enfoca el campo al abrirse', async () => {
    mockRouteName = 'Search';
    const tree = await renderExplore();
    expect(
      tree.root.findAllByType(Text).filter(node => node.props.children === '‹ Volver'),
    ).toHaveLength(1);
    expect(tree.root.findByType(TextInput).props.autoFocus).toBe(true);
    act(() => tree.unmount());
  });

  it('como pestaña Explorar no muestra «Volver» ni enfoca el teclado solo', async () => {
    mockRouteName = 'ExploreTab';
    const tree = await renderExplore();
    expect(
      tree.root.findAllByType(Text).filter(node => node.props.children === '‹ Volver'),
    ).toHaveLength(0);
    expect(tree.root.findByType(TextInput).props.autoFocus).toBe(false);
    act(() => tree.unmount());
  });
});
