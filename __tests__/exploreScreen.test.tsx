import React from 'react';
import { ActivityIndicator, Dimensions, Text, TextInput } from 'react-native';
import renderer, { act } from 'react-test-renderer';

const mockThemeState = { dark: true };
const mockNavigation = { navigate: jest.fn(), goBack: jest.fn() };
let mockRouteName = 'ExploreTab';
const mockAuth: any = {
  api: {},
  credentials: { id: 'server-1', baseUrl: 'https://example.test', email: 'u', password: 'p' },
};
let mockOfflineState = { offline: false, manual: false, auto: true };
let mockRecords: any[] = [];
let mockHistory: string[] = [];
const mockPersonCovers: Record<string, string> = {};
const mockQueries: Record<string, any> = {};
const mockQueryOptions: Record<string, any> = {};
const mockQueryCalls: Array<{ key: unknown[]; enabled: unknown; options: any }> = [];

function defaultQueryState() {
  return {
    data: undefined,
    isLoading: false,
    isError: false,
    isFetching: false,
    isRefetching: false,
    refetch: jest.fn(),
  };
}

function queryState(overrides: Record<string, unknown> = {}) {
  return { ...defaultQueryState(), ...overrides };
}

function setQuery(key: unknown[], state: Record<string, unknown>) {
  mockQueries[JSON.stringify(key)] = queryState(state);
}

jest.mock('react-native-svg', () => {
  const { View: MockView } = require('react-native');
  return { __esModule: true, default: MockView, Path: MockView, Rect: MockView };
});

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
  const { View: MockView } = require('react-native');
  return {
    CoverImage: (props: { uri: string; style?: unknown }) =>
      mockReact.createElement(MockView, { testID: 'cover-image', uri: props.uri, style: props.style }),
  };
});

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => mockNavigation,
  useRoute: () => ({ name: mockRouteName }),
}));

jest.mock('@tanstack/react-query', () => ({
  useQuery: (options: { queryKey?: unknown[]; enabled?: unknown }) => {
    const key = JSON.stringify(options.queryKey ?? []);
    mockQueryOptions[key] = options;
    mockQueryCalls.push({ key: options.queryKey ?? [], enabled: options.enabled, options });
    return (
      mockQueries[key] ?? {
        data: undefined,
        isLoading: false,
        isError: false,
        isFetching: false,
        isRefetching: false,
        refetch: jest.fn(),
      }
    );
  },
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('../src/features/auth/AuthContext', () => ({
  useAuth: () => mockAuth,
}));

jest.mock('../src/features/offline/offlineMode', () => ({
  useOfflineState: () => mockOfflineState,
}));

jest.mock('../src/features/offline/useOfflineBook', () => ({
  useOfflineRecords: () => mockRecords,
}));

jest.mock('../src/features/offline/offlineStore', () => ({
  localPageUri: (bookId: string, page: { number: number }) =>
    `file:///offline/${bookId}/${page.number}.jpg`,
}));

jest.mock('../src/features/library/coverStore', () => ({
  seriesCoverUri: (baseUrl: string, seriesId: string) =>
    `${baseUrl}/series/${seriesId}.jpg`,
}));

jest.mock('../src/features/people/peopleCoverStore', () => ({
  personCoverKey: (kind: string, name: string) =>
    `${kind}:${name.trim().toLocaleLowerCase()}`,
  customPersonCoverUri: (key: string) => mockPersonCovers[key],
}));

jest.mock('../src/features/search/searchHistory', () => ({
  getSearchHistory: jest.fn(() => Promise.resolve([...mockHistory])),
  addSearchTerm: jest.fn((term: string) => {
    const cleaned = term.trim();
    mockHistory = [cleaned, ...mockHistory.filter(item => item.toLowerCase() !== cleaned.toLowerCase())];
    return Promise.resolve([...mockHistory]);
  }),
  clearSearchHistory: jest.fn(() => {
    mockHistory = [];
    return Promise.resolve();
  }),
}));

jest.mock('../src/features/search/exploreApi', () => ({
  fetchExplorePeople: jest.fn(),
  fetchGuideTypeGroups: jest.fn(),
  searchExplore: jest.fn(),
}));

import { darkColors, lightColors } from '../src/shared/theme/colors';
import { CoverCard, GuideCard } from '../src/shared/components';
import { ExploreScreen } from '../src/features/search/ExploreScreen';
import { searchExplore } from '../src/features/search/exploreApi';
import {
  addSearchTerm,
  clearSearchHistory,
} from '../src/features/search/searchHistory';

const trees: renderer.ReactTestRenderer[] = [];

async function renderExplore() {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(<ExploreScreen />);
  });
  await act(async () => {
    await Promise.resolve();
  });
  trees.push(tree);
  return tree;
}

async function rerender(tree: renderer.ReactTestRenderer) {
  await act(async () => {
    tree.update(<ExploreScreen />);
  });
}

function texts(tree: renderer.ReactTestRenderer): string[] {
  return tree.root
    .findAllByType(Text)
    .map(node => node.props.children)
    .flat(Infinity)
    .filter((value): value is string => typeof value === 'string');
}

function pressableByLabel(tree: renderer.ReactTestRenderer, label: string) {
  const nodes = tree.root.findAll(
    node =>
      node.props.accessibilityLabel === label && typeof node.props.onPress === 'function',
  );
  if (nodes.length === 0) {
    throw new Error(`No se encontró el botón ${label}`);
  }
  return nodes[nodes.length - 1];
}

async function pressByLabel(tree: renderer.ReactTestRenderer, label: string) {
  await act(async () => {
    pressableByLabel(tree, label).props.onPress();
  });
}

function setupSearchTerm(tree: renderer.ReactTestRenderer, term: string) {
  const input = tree.root.findByType(TextInput);
  act(() => input.props.onChangeText(term));
  act(() => tree.root.findByType(TextInput).props.onSubmitEditing());
}

beforeEach(() => {
  mockThemeState.dark = true;
  mockRouteName = 'ExploreTab';
  mockNavigation.navigate.mockReset();
  mockNavigation.goBack.mockReset();
  mockOfflineState = { offline: false, manual: false, auto: true };
  mockRecords = [];
  mockHistory = [];
  Object.keys(mockQueries).forEach(key => delete mockQueries[key]);
  Object.keys(mockQueryOptions).forEach(key => delete mockQueryOptions[key]);
  mockQueryCalls.length = 0;
  (searchExplore as jest.Mock).mockReset();
  (searchExplore as jest.Mock).mockResolvedValue({
    characters: [],
    series: [],
    books: [],
    guides: [],
    authors: [],
  });
});

afterEach(() => {
  while (trees.length > 0) {
    const tree = trees.pop()!;
    act(() => tree.unmount());
  }
  jest.useRealTimers();
});

describe('Explorar sin escribir: descubrimiento', () => {
  it('muestra personajes, guías por tipo y autores, y cada uno lleva a su página', async () => {
    setQuery(['explore', 'people'], {
      data: {
        characters: [
          { key: 'character|la zarpa', name: 'La Zarpa', kind: 'character', count: 12, coverBookId: 'b1' },
          { key: 'character|niebla 9', name: 'Niebla 9', kind: 'character', count: 4, coverBookId: 'b2' },
        ],
        authors: [
          { key: 'ana rius', name: 'Ana Rius', count: 21, coverBookId: 'b1' },
          { key: 'leo sanz', name: 'Leo Sanz', count: 19, coverBookId: 'b2' },
        ],
      },
    });
    setQuery(['explore', 'guides'], {
      data: [
        { type: 'Evento', label: 'Eventos', count: 9, countLabel: '9 guías', coverBookIds: ['b1', 'b2'] },
        { type: 'Época', label: 'Épocas', count: 4, countLabel: '4 guías', coverBookIds: ['b3'] },
      ],
    });

    const tree = await renderExplore();
    const content = texts(tree);
    expect(content).toContain('Explorar');
    expect(content).toContain('Personajes');
    expect(content).toContain('La Zarpa');
    expect(content).toContain('Guías de lectura');
    expect(content).toContain('Eventos');
    expect(content).toContain('9 guías');
    expect(content).toContain('Autores');
    expect(content).toContain('Ana Rius · 21');

    const covers = tree.root
      .findAll(node => node.props.testID === 'cover-image')
      .map(node => node.props.uri);
    expect(covers).toContain('https://example.test/api/v1/books/b1/thumbnail');

    await pressByLabel(tree, 'La Zarpa, 12 cómics');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Character', {
      name: 'La Zarpa',
      kind: 'character',
    });
    await pressByLabel(tree, 'Ana Rius, 21 cómics');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Author', { name: 'Ana Rius' });
    await pressByLabel(tree, 'Eventos, 9 guías');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('LibraryTab', { section: 'guias' });
  });

  it('sin personajes o sin guías esos bloques no aparecen y sin nada invita a buscar', async () => {
    setQuery(['explore', 'people'], {
      data: {
        characters: [],
        authors: [{ key: 'ana', name: 'Ana Rius', count: 2 }],
      },
    });
    setQuery(['explore', 'guides'], { data: [] });

    const tree = await renderExplore();
    let content = texts(tree);
    expect(content).not.toContain('Personajes');
    expect(content).not.toContain('Guías de lectura');
    expect(content).toContain('Autores');
    expect(content).toContain('Ana Rius · 2');
    expect(content).not.toContain('Escribe para buscar en tu servidor.');

    setQuery(['explore', 'people'], { data: { characters: [], authors: [] } });
    await rerender(tree);
    content = texts(tree);
    expect(content).toContain('Escribe para buscar en tu servidor.');
    expect(content).not.toContain('Personajes');
    expect(content).not.toContain('Guías de lectura');
    expect(content).not.toContain('Autores');
  });

  it('primera carga lenta enseña carga; un fallo de red no se enseña como vacío y deja reintentar', async () => {
    const refetchPeople = jest.fn();
    setQuery(['explore', 'people'], { isLoading: true, refetch: refetchPeople });
    setQuery(['explore', 'guides'], { isLoading: true });
    const tree = await renderExplore();
    expect(tree.root.findAllByType(ActivityIndicator).length).toBeGreaterThan(0);
    expect(texts(tree)).not.toContain('Escribe para buscar en tu servidor.');

    setQuery(['explore', 'people'], {
      isError: true,
      data: undefined,
      refetch: refetchPeople,
    });
    setQuery(['explore', 'guides'], { data: [] });
    await rerender(tree);
    expect(texts(tree)).toContain('No se pudieron cargar los personajes y autores.');
    expect(texts(tree)).not.toContain('Escribe para buscar en tu servidor.');
    expect(texts(tree)).not.toContain('Sin resultados');
    await pressByLabel(tree, 'Reintentar');
    expect(refetchPeople).toHaveBeenCalled();

    const refetchGuides = jest.fn();
    setQuery(['explore', 'people'], { data: { characters: [], authors: [] } });
    setQuery(['explore', 'guides'], {
      isError: true,
      data: undefined,
      refetch: refetchGuides,
    });
    await rerender(tree);
    expect(texts(tree)).toContain('No se pudieron cargar las guías.');
    const retryButtons = tree.root.findAll(
      node => node.props.accessibilityLabel === 'Reintentar' && typeof node.props.onPress === 'function',
    );
    await act(async () => {
      retryButtons[retryButtons.length - 1].props.onPress();
    });
    expect(refetchGuides).toHaveBeenCalled();
  });

  it('si falla al refrescar conserva lo que ya había', async () => {
    setQuery(['explore', 'people'], {
      isError: true,
      isRefetching: true,
      data: {
        characters: [{ key: 'character|la zarpa', name: 'La Zarpa', kind: 'character', count: 3 }],
        authors: [],
      },
    });
    setQuery(['explore', 'guides'], {
      isError: true,
      data: [
        { type: 'Evento', label: 'Eventos', count: 2, countLabel: '2 guías', coverBookIds: [] },
      ],
    });
    const tree = await renderExplore();
    const content = texts(tree);
    expect(content).toContain('La Zarpa');
    expect(content).toContain('Eventos');
    expect(content).not.toContain('No se pudieron cargar');
  });

  it('un solo elemento y nombres muy largos se pintan sin romper', async () => {
    const longName =
      'Un nombre de personaje larguísimo que ocupa dos líneas enteras y un poco más';
    setQuery(['explore', 'people'], {
      data: {
        characters: [
          { key: 'character|largo', name: longName, kind: 'character', count: 1, coverBookId: 'b1' },
        ],
        authors: [{ key: 'largo', name: longName, count: 1 }],
      },
    });
    setQuery(['explore', 'guides'], {
      data: [
        { type: 'Etapa', label: 'Etapas', count: 1, countLabel: '1 guía', coverBookIds: [] },
      ],
    });
    const tree = await renderExplore();
    const content = texts(tree);
    expect(content.filter(text => text === longName).length).toBeGreaterThanOrEqual(1);
    expect(content).toContain('1 guía');
  });

  it('con la muestra truncada conserva el orden pero no inventa recuentos', async () => {
    setQuery(['explore', 'people'], {
      data: {
        truncated: true,
        characters: [
          { key: 'character|la zarpa', name: 'La Zarpa', kind: 'character', count: 12 },
          { key: 'character|niebla 9', name: 'Niebla 9', kind: 'character', count: 4 },
        ],
        authors: [
          { key: 'ana', name: 'Ana Rius', count: 21 },
          { key: 'leo', name: 'Leo Sanz', count: 19 },
        ],
      },
    });
    setQuery(['explore', 'guides'], { data: [] });

    const tree = await renderExplore();
    const content = texts(tree);
    expect(content).toContain('La Zarpa');
    expect(content).toContain('Ana Rius');
    expect(content).toContain('Leo Sanz');
    expect(content.indexOf('Ana Rius')).toBeLessThan(content.indexOf('Leo Sanz'));
    expect(content).not.toContain('Ana Rius · 21');
    expect(content).not.toContain('Leo Sanz · 19');
    await pressByLabel(tree, 'La Zarpa');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Character', {
      name: 'La Zarpa',
      kind: 'character',
    });
    await pressByLabel(tree, 'Ana Rius');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Author', { name: 'Ana Rius' });
    expect(
      tree.root.findAll(
        node =>
          node.props.accessibilityLabel === 'La Zarpa, 12 cómics' ||
          node.props.accessibilityLabel === 'Ana Rius, 21 cómics',
      ),
    ).toHaveLength(0);
  });

  it('se adapta a móvil estrecho, horizontal y tableta', async () => {
    const original = Dimensions.get('window');
    const setWindow = (width: number, height: number) => {
      const window = { width, height, scale: 1, fontScale: 1 };
      act(() => {
        Dimensions.set({ window, screen: window });
      });
    };
    try {
      setQuery(['explore', 'people'], {
        data: {
          characters: [{ key: 'character|la zarpa', name: 'La Zarpa', kind: 'character', count: 2 }],
          authors: [{ key: 'ana', name: 'Ana Rius', count: 2 }],
        },
      });
      setQuery(['explore', 'guides'], {
        data: [
          { type: 'Evento', label: 'Eventos', count: 9, countLabel: '9 guías', coverBookIds: [] },
          { type: 'Etapa', label: 'Etapas', count: 2, countLabel: '2 guías', coverBookIds: [] },
        ],
      });

      setWindow(900, 420);
      const tree = await renderExplore();
      expect(texts(tree)).toContain('Eventos');
      expect(texts(tree)).toContain('La Zarpa');

      setWindow(320, 640);
      await rerender(tree);
      expect(texts(tree)).toContain('Eventos');
      expect(texts(tree)).toContain('Ana Rius · 2');
    } finally {
      act(() => {
        Dimensions.set({ window: original, screen: original });
      });
    }
  });

  it('se ve bien en claro y en oscuro', async () => {
    mockThemeState.dark = true;
    setQuery(['explore', 'people'], { data: { characters: [], authors: [] } });
    setQuery(['explore', 'guides'], { data: [] });
    const tree = await renderExplore();
    const darkTitle = tree.root
      .findAllByType(Text)
      .find(node => node.props.children === 'Explorar')!;
    expect(darkTitle.props.style).toEqual(
      expect.arrayContaining([expect.objectContaining({ color: darkColors.text })]),
    );

    mockThemeState.dark = false;
    await rerender(tree);
    const lightTitle = tree.root
      .findAllByType(Text)
      .find(node => node.props.children === 'Explorar')!;
    expect(lightTitle.props.style).toEqual(
      expect.arrayContaining([expect.objectContaining({ color: lightColors.text })]),
    );
  });
});

describe('Explorar: búsqueda', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('espera al debounce, no pide por letra y no enseña resultados de la búsqueda anterior', async () => {
    jest.useFakeTimers();
    const tree = await renderExplore();
    const input = tree.root.findByType(TextInput);
    act(() => input.props.onChangeText('a'));
    act(() => tree.root.findByType(TextInput).props.onChangeText('ab'));
    act(() => tree.root.findByType(TextInput).props.onChangeText('abc'));
    await act(async () => {
      jest.advanceTimersByTime(299);
    });
    const enabledBefore = mockQueryCalls
      .filter(call => call.key[1] === 'search' && call.enabled)
      .map(call => call.key[2]);
    expect(enabledBefore).toEqual([]);

    await act(async () => {
      jest.advanceTimersByTime(1);
    });
    const enabledTerms = Array.from(
      new Set(
        mockQueryCalls
          .filter(call => call.key[1] === 'search' && call.enabled)
          .map(call => call.key[2]),
      ),
    );
    expect(enabledTerms).toEqual(['abc']);

    setQuery(['explore', 'search', 'abc', ''], {
      data: {
        characters: [],
        guides: [],
        series: [
          {
            id: 's1',
            libraryId: 'lib',
            name: 'Serie Antigua',
            booksCount: 1,
            metadata: { title: 'Serie Antigua' },
          },
        ],
        books: [],
        authors: [],
      },
    });
    await rerender(tree);
    expect(texts(tree)).toContain('Serie Antigua');

    act(() => tree.root.findByType(TextInput).props.onChangeText('otra'));
    expect(texts(tree)).not.toContain('Serie Antigua');
    expect(tree.root.findAllByType(ActivityIndicator).length).toBeGreaterThan(0);

    await act(async () => {
      jest.advanceTimersByTime(300);
    });
    setQuery(['explore', 'search', 'otra', ''], {
      data: {
        characters: [],
        guides: [],
        series: [
          {
            id: 's2',
            libraryId: 'lib',
            name: 'Serie Nueva',
            booksCount: 1,
            metadata: { title: 'Serie Nueva' },
          },
        ],
        books: [],
        authors: [],
      },
    });
    await rerender(tree);
    expect(texts(tree)).toContain('Serie Nueva');
    expect(texts(tree)).not.toContain('Serie Antigua');
  });

  it('agrupa los resultados por tipo y cada uno lleva a su página', async () => {
    const tree = await renderExplore();
    setupSearchTerm(tree, 'zarpa');
    setQuery(['explore', 'search', 'zarpa', ''], {
      data: {
        characters: [{ name: 'La Zarpa', kind: 'character' }],
        guides: [{ id: 'g1', name: 'Evento: La noche sin luz', ordered: false, bookIds: ['b1'] }],
        series: [
          {
            id: 's1',
            libraryId: 'lib',
            name: 'Serie Uno',
            booksCount: 2,
            booksReadCount: 1,
            booksUnreadCount: 1,
            metadata: { title: 'Serie Uno' },
          },
        ],
        books: [
          {
            id: 'b1',
            seriesId: 's1',
            seriesTitle: 'Cómic Dos',
            libraryId: 'lib',
            name: 'Cómic Dos',
            number: 2,
            media: { status: 'READY', pagesCount: 24 },
            metadata: { title: 'Cómic Dos', number: '2', tags: ['grapa'] },
          },
        ],
        authors: ['Ana Rius'],
      },
    });
    await rerender(tree);
    const content = texts(tree);
    expect(content).toContain('Personajes');
    expect(content).toContain('Guías');
    expect(content).toContain('Series');
    expect(content).toContain('Autores');
    expect(content).toContain('Cómics');
    expect(content).toContain('La Zarpa');
    expect(content).toContain('La noche sin luz');
    expect(content).toContain('Serie Uno');
    expect(content).toContain('Cómic Dos');
    expect(content).toContain('Ana Rius');

    await pressByLabel(tree, 'La Zarpa');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Character', {
      name: 'La Zarpa',
      kind: 'character',
    });
    await pressByLabel(tree, 'Ana Rius');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Author', { name: 'Ana Rius' });

    const guideCard = tree.root
      .findAllByType(GuideCard)
      .find(node => node.props.name === 'La noche sin luz')!;
    await act(async () => {
      guideCard.props.onPress();
    });
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Guide', {
      readListId: 'g1',
      title: 'Evento: La noche sin luz',
    });

    const coverCards = tree.root.findAllByType(CoverCard);
    const seriesCard = coverCards.find(node => node.props.title === 'Serie Uno')!;
    await act(async () => {
      seriesCard.props.onPress();
    });
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Series', {
      seriesId: 's1',
      title: 'Serie Uno',
    });
    const bookCard = coverCards.find(node => node.props.title === 'Cómic Dos')!;
    await act(async () => {
      bookCard.props.onPress();
    });
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Comic', {
      bookId: 'b1',
      title: 'Cómic Dos',
    });
  });

  it('un fallo de búsqueda no se enseña como «sin resultados» y deja reintentar', async () => {
    const refetch = jest.fn();
    const tree = await renderExplore();
    setupSearchTerm(tree, 'faro');
    setQuery(['explore', 'search', 'faro', ''], {
      isError: true,
      data: undefined,
      refetch,
    });
    await rerender(tree);
    expect(texts(tree)).toContain('No se pudo completar la búsqueda.');
    expect(texts(tree)).not.toContain('Sin resultados para "faro".');
    await pressByLabel(tree, 'Reintentar');
    expect(refetch).toHaveBeenCalled();

    setQuery(['explore', 'search', 'faro', ''], {
      data: { characters: [], guides: [], series: [], books: [], authors: [] },
    });
    await rerender(tree);
    expect(texts(tree)).toContain('Sin resultados para "faro".');
  });

  it('los filtros rápidos piden el estado de lectura y «Descargado» filtra por descargas', async () => {
    const tree = await renderExplore();
    setupSearchTerm(tree, 'faro');
    setQuery(['explore', 'search', 'faro', ''], {
      data: { characters: [], guides: [], series: [], books: [], authors: [] },
    });
    await rerender(tree);

    await pressByLabel(tree, 'Sin empezar');
    const unreadOptions = mockQueryOptions[JSON.stringify(['explore', 'search', 'faro', 'unread'])];
    expect(unreadOptions.enabled).toBe(true);
    (searchExplore as jest.Mock).mockResolvedValueOnce({
      characters: [],
      guides: [],
      series: [],
      books: [],
      authors: [],
    });
    await unreadOptions.queryFn({ signal: new AbortController().signal });
    expect(searchExplore).toHaveBeenLastCalledWith(
      expect.anything(),
      'faro',
      expect.objectContaining({ readStatus: 'UNREAD', includePeopleAndGuides: false }),
    );

    await pressByLabel(tree, 'Sin empezar');
    expect(
      mockQueryOptions[JSON.stringify(['explore', 'search', 'faro', ''])].enabled,
    ).toBe(true);

    await pressByLabel(tree, 'A medias');
    const progressOptions = mockQueryOptions[JSON.stringify(['explore', 'search', 'faro', 'inprogress'])];
    (searchExplore as jest.Mock).mockResolvedValueOnce({
      characters: [],
      guides: [],
      series: [],
      books: [],
      authors: [],
    });
    await progressOptions.queryFn({ signal: new AbortController().signal });
    expect(searchExplore).toHaveBeenLastCalledWith(
      expect.anything(),
      'faro',
      expect.objectContaining({ readStatus: 'IN_PROGRESS', includePeopleAndGuides: false }),
    );

    await pressByLabel(tree, 'A medias');
    mockRecords = [
      {
        bookId: 'b1',
        title: 'Faro descargado',
        pages: [],
        bytes: 10,
        downloadedAt: 1,
      },
      {
        bookId: 'b2',
        title: 'Otra descarga',
        pages: [],
        bytes: 10,
        downloadedAt: 1,
      },
    ];
    await rerender(tree);
    const beforeCalls = (searchExplore as jest.Mock).mock.calls.length;
    await pressByLabel(tree, 'Descargado');
    const downloadedOptions = mockQueryOptions[
      JSON.stringify(['explore', 'search', 'faro', 'downloaded'])
    ];
    expect(downloadedOptions.enabled).toBe(false);
    expect(texts(tree)).toContain('Faro descargado');
    expect(texts(tree)).not.toContain('Otra descarga');
    expect((searchExplore as jest.Mock).mock.calls.length).toBe(beforeCalls);
  });

  it('«Descargado» busca solo en el móvil aunque el servidor no devuelva ese cómic', async () => {
    setQuery(['explore', 'people'], { data: { characters: [], authors: [] } });
    setQuery(['explore', 'guides'], { data: [] });
    mockRecords = [
      {
        bookId: 'b1',
        title: 'Faro descargado',
        pages: [],
        bytes: 10,
        downloadedAt: 1,
      },
    ];
    (searchExplore as jest.Mock).mockResolvedValue({
      characters: [],
      guides: [],
      series: [],
      books: [],
      authors: [],
    });
    const tree = await renderExplore();
    setupSearchTerm(tree, 'faro');
    await rerender(tree);
    const beforeCalls = (searchExplore as jest.Mock).mock.calls.length;
    await pressByLabel(tree, 'Descargado');
    await rerender(tree);
    expect(texts(tree)).toContain('Faro descargado');
    expect((searchExplore as jest.Mock).mock.calls.length).toBe(beforeCalls);
    expect(
      mockQueryOptions[JSON.stringify(['explore', 'search', 'faro', 'downloaded'])].enabled,
    ).toBe(false);
  });

  it('con el filtro «Descargado» y el campo vacío enseña todos los descargados sin pedir al servidor', async () => {
    setQuery(['explore', 'people'], { data: { characters: [], authors: [] } });
    setQuery(['explore', 'guides'], { data: [] });
    mockRecords = [
      { bookId: 'b1', title: 'Faro descargado', pages: [], bytes: 10, downloadedAt: 1 },
      { bookId: 'b2', title: 'Otra descarga', pages: [], bytes: 10, downloadedAt: 1 },
    ];
    const tree = await renderExplore();
    await pressByLabel(tree, 'Descargado');
    await rerender(tree);
    expect(texts(tree)).toContain('Faro descargado');
    expect(texts(tree)).toContain('Otra descarga');
    expect(
      mockQueryOptions[JSON.stringify(['explore', 'search', '', 'downloaded'])].enabled,
    ).toBe(false);
  });

  it('con el filtro «Descargado» sin descargas lo dice y no lanza la búsqueda', async () => {
    const tree = await renderExplore();
    setupSearchTerm(tree, 'faro');
    await rerender(tree);
    await pressByLabel(tree, 'Descargado');
    await rerender(tree);
    expect(texts(tree)).toContain('No tienes cómics descargados.');
    expect(
      mockQueryOptions[JSON.stringify(['explore', 'search', 'faro', 'downloaded'])].enabled,
    ).toBe(false);
  });
});

describe('Explorar: historial y sin conexión', () => {
  it('lee el historial guardado, permite repetir una búsqueda, guarda y borra', async () => {
    mockHistory = ['BATMAN', 'Akira'];
    setQuery(['explore', 'people'], { data: { characters: [], authors: [] } });
    setQuery(['explore', 'guides'], { data: [] });
    const tree = await renderExplore();
    expect(texts(tree)).toContain('Búsquedas recientes');
    expect(texts(tree)).toContain('BATMAN');
    expect(texts(tree)).toContain('Akira');

    await pressByLabel(tree, 'Buscar Akira');
    expect(tree.root.findByType(TextInput).props.value).toBe('Akira');
    expect(
      mockQueryOptions[JSON.stringify(['explore', 'search', 'Akira', ''])].enabled,
    ).toBe(true);

    await pressByLabel(tree, 'Borrar búsqueda');
    const input = tree.root.findByType(TextInput);
    act(() => input.props.onChangeText('  Nuevo  '));
    act(() => tree.root.findByType(TextInput).props.onSubmitEditing());
    expect(addSearchTerm).toHaveBeenCalledWith('Nuevo');
    await act(async () => {
      await Promise.resolve();
    });

    await pressByLabel(tree, 'Borrar búsqueda');
    await act(async () => {
      await Promise.resolve();
    });
    expect(texts(tree)).toContain('Búsquedas recientes');

    await pressByLabel(tree, 'Borrar búsquedas recientes');
    await act(async () => {
      await Promise.resolve();
    });
    expect(clearSearchHistory).toHaveBeenCalled();
    expect(texts(tree)).not.toContain('Búsquedas recientes');
    expect(
      tree.root.findAll(
        node =>
          node.props.accessibilityLabel === 'Buscar Akira' &&
          typeof node.props.onPress === 'function',
      ),
    ).toHaveLength(0);
  });

  it('sin conexión busca solo en las descargas y no enseña error', async () => {
    mockOfflineState = { offline: true, manual: true, auto: true };
    mockRecords = [
      {
        bookId: 'b1',
        title: 'La Zarpa',
        pages: [{ number: 1, fileName: '1.jpg', mediaType: 'image/jpeg' }],
        bytes: 100,
        downloadedAt: 1,
      },
      {
        bookId: 'b2',
        title: 'Faro Negro',
        pages: [{ number: 1, fileName: '1.jpg', mediaType: 'image/jpeg' }],
        bytes: 100,
        downloadedAt: 1,
      },
    ];
    const tree = await renderExplore();
    let content = texts(tree);
    expect(content).toContain(
      'Modo sin conexión: solo puedes buscar entre tus números descargados.',
    );
    expect(content).toContain('Descargados');
    expect(content).toContain('La Zarpa');
    expect(content).not.toContain('No se pudo');
    expect(mockQueryOptions[JSON.stringify(['explore', 'people'])].enabled).toBe(false);
    expect(mockQueryOptions[JSON.stringify(['explore', 'guides'])].enabled).toBe(false);

    const input = tree.root.findByType(TextInput);
    act(() => input.props.onChangeText('zarpa'));
    content = texts(tree);
    expect(content).toContain('La Zarpa');
    expect(content).not.toContain('Faro Negro');

    const card = tree.root.findAllByType(CoverCard)[0];
    await act(async () => {
      card.props.onPress();
    });
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Comic', {
      bookId: 'b1',
      title: 'La Zarpa',
    });

    act(() => tree.root.findByType(TextInput).props.onChangeText('inexistente'));
    expect(texts(tree)).toContain('Sin resultados para "inexistente" en tus descargas.');
    expect(texts(tree)).not.toContain('No se pudo');
  });
});
