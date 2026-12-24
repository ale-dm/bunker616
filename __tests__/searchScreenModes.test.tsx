import React from 'react';
import { Text, TextInput } from 'react-native';
import renderer, { act } from 'react-test-renderer';

let mockRouteName = 'Search';

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn() }),
  useRoute: () => ({ name: mockRouteName }),
}));

jest.mock('@tanstack/react-query', () => ({
  useQuery: () => ({ data: undefined, isLoading: false, isError: false, refetch: jest.fn() }),
}));

jest.mock('../src/features/auth/AuthContext', () => ({
  useAuth: () => ({ api: null, credentials: null }),
}));

jest.mock('../src/features/library/coverStore', () => ({
  seriesCoverUri: () => '',
}));

jest.mock('../src/shared/api/komga', () => ({
  bookThumbnailUrl: () => '',
  getSeries: jest.fn(),
  searchBooks: jest.fn(),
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
  };
});

jest.mock('../src/shared/theme', () => {
  const { darkColors } = require('../src/shared/theme/colors');
  const { typography } = require('../src/shared/theme/typography');
  const { radii, spacing } = require('../src/shared/theme/spacing');
  return {
    useTheme: () => ({ colors: darkColors, spacing, radii, typography, isDark: true }),
  };
});

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

import { SearchScreen } from '../src/features/search/SearchScreen';

async function renderSearch() {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(<SearchScreen />);
  });
  return tree;
}

describe('buscador en el Stack y en la pestaña Explorar', () => {
  afterEach(() => {
    mockRouteName = 'Search';
  });

  it('en el Stack muestra «Volver» y enfoca el campo al abrirse', async () => {
    mockRouteName = 'Search';
    const tree = await renderSearch();
    expect(tree.root.findAllByType(Text).filter(node => node.props.children === '‹ Volver')).toHaveLength(1);
    expect(tree.root.findByType(TextInput).props.autoFocus).toBe(true);
    act(() => tree.unmount());
  });

  it('como pestaña Explorar no muestra «Volver» ni enfoca el teclado solo', async () => {
    mockRouteName = 'ExploreTab';
    const tree = await renderSearch();
    expect(tree.root.findAllByType(Text).filter(node => node.props.children === '‹ Volver')).toHaveLength(0);
    expect(tree.root.findByType(TextInput).props.autoFocus).toBe(false);
    act(() => tree.unmount());
  });
});
