import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockApi = {};
const mockCredentials = {
  id: 'server-1',
  baseUrl: 'https://example.test',
  email: 'u',
  password: 'p',
};
const mockStorage: Record<string, string | null> = {};
const mockFocusCallbacks: Array<() => void> = [];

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
];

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
    useFocusEffect: (callback: () => void | (() => void)) => {
      mockReact.useEffect(() => {
        mockFocusCallbacks.push(callback);
        return callback();
      }, [callback]);
    },
  };
});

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

jest.mock('../src/features/library/favorites', () => ({
  getFavoriteIds: jest.fn(() => Promise.resolve(['s1', 's2'])),
}));

jest.mock('../src/features/library/coverStore', () => ({
  seriesCoverUri: (baseUrl: string, seriesId: string) =>
    `${baseUrl}/series/${seriesId}.jpg`,
}));

jest.mock('@shared/api/komga', () => ({
  getLibraries: jest.fn(() => Promise.resolve([])),
  getSeries: jest.fn(() =>
    Promise.resolve({
      content: mockSeries,
      totalPages: 1,
      totalElements: mockSeries.length,
      number: 0,
      size: 24,
      first: true,
      last: true,
    }),
  ),
  getSeriesById: jest.fn(),
  getRecentBooksByCreated: jest.fn(() =>
    Promise.resolve({
      content: [
        { id: 'b1', seriesId: 's1', created: '2026-01-12T10:00:00Z' },
        { id: 'b2', seriesId: 's1', created: '2026-01-11T09:00:00Z' },
        { id: 'b3', seriesId: 's2', created: '2026-01-11T10:00:00Z' },
      ],
      totalPages: 1,
      totalElements: 3,
      number: 0,
      size: 500,
      first: true,
      last: true,
    }),
  ),
}));

import { getRecentBooksByCreated } from '@shared/api/komga';
import { CoverCard, CoverGrid } from '@shared/components';
import { SeriesSection } from '../src/features/library/components/SeriesSection';

const mockGetRecentBooksByCreated = getRecentBooksByCreated as jest.Mock;

async function flush() {
  await act(async () => {
    await Promise.resolve();
    await new Promise<void>(resolve => setTimeout(resolve, 0));
  });
}

async function renderSection() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <QueryClientProvider client={queryClient}>
        <SeriesSection onOpenSeries={jest.fn()} offline={false} />
      </QueryClientProvider>,
    );
  });
  await flush();
  return tree;
}

function labelFor(tree: renderer.ReactTestRenderer, title: string) {
  const card = tree.root.findAllByType(CoverCard).find(node => node.props.title === title);
  expect(card).toBeDefined();
  return card!.props.label;
}

async function refocus() {
  await act(async () => {
    mockFocusCallbacks.forEach(callback => callback());
  });
  await flush();
}

describe('novedades de Biblioteca al volver a la pantalla', () => {
  beforeEach(() => {
    for (const key of Object.keys(mockStorage)) {
      delete mockStorage[key];
    }
    mockStorage['bunker616.seriesLastSeen'] = JSON.stringify({
      s1: '2026-01-10T00:00:00Z',
      s2: '2026-01-05T00:00:00Z',
    });
    mockFocusCallbacks.length = 0;
    mockGetRecentBooksByCreated.mockClear();
  });

  it('volver a la pantalla no repite la petición y quita la etiqueta de la serie recién vista', async () => {
    const tree = await renderSection();
    expect(mockGetRecentBooksByCreated).toHaveBeenCalledTimes(1);
    expect(labelFor(tree, 'La Zarpa')).toBe('2 nuevos');
    expect(labelFor(tree, 'Faro Negro')).toBe('1 nuevo');

    mockStorage['bunker616.seriesLastSeen'] = JSON.stringify({
      s1: '2026-01-13T00:00:00Z',
      s2: '2026-01-05T00:00:00Z',
    });
    await refocus();

    expect(mockGetRecentBooksByCreated).toHaveBeenCalledTimes(1);
    expect(labelFor(tree, 'La Zarpa')).toBeUndefined();
    expect(labelFor(tree, 'Faro Negro')).toBe('1 nuevo');

    act(() => tree.unmount());
  });

  it('tirar para recargar sí vuelve a pedir los cómics recientes', async () => {
    const tree = await renderSection();
    expect(mockGetRecentBooksByCreated).toHaveBeenCalledTimes(1);

    await act(async () => {
      tree.root.findByType(CoverGrid).props.onRefresh();
    });
    await flush();

    expect(mockGetRecentBooksByCreated).toHaveBeenCalledTimes(2);
    act(() => tree.unmount());
  });
});
