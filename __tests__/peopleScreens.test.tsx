import React from 'react';
import { ActivityIndicator, FlatList, RefreshControl, Text } from 'react-native';
import renderer, { act } from 'react-test-renderer';

const mockThemeState = { dark: true };
const mockAuth: any = {
  api: {},
  credentials: { id: 'server-1', baseUrl: 'https://example.test', email: 'u', password: 'p' },
};
const mockOffline = { offline: false };
const mockPeopleCover = { custom: false };
const mockQueries: Record<string, any> = {};
const mockInfiniteQueries: Record<string, any> = {};
const mockQueryOptions: Record<string, any> = {};
const mockInfiniteOptions: Record<string, any> = {};
const mockQueryClient = { invalidateQueries: jest.fn() };
let mockFocusCallback: (() => void | (() => void)) | undefined;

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
      mockReact.createElement(View, {
        testID: 'cover-image',
        uri: props.uri,
        style: props.style,
      }),
  };
});

jest.mock('@tanstack/react-query', () => ({
  useQuery: (options: { queryKey: unknown[] }) => {
    const cacheKey = JSON.stringify(options.queryKey);
    mockQueryOptions[cacheKey] = options;
    return (
      mockQueries[cacheKey] ?? {
        data: undefined,
        isLoading: false,
        isError: false,
        isRefetching: false,
        refetch: jest.fn(),
      }
    );
  },
  useInfiniteQuery: (options: { queryKey: unknown[] }) => {
    const cacheKey = JSON.stringify(options.queryKey);
    mockInfiniteOptions[cacheKey] = options;
    return (
      mockInfiniteQueries[cacheKey] ?? {
        data: undefined,
        isLoading: false,
        isError: false,
        isRefetching: false,
        isFetchingNextPage: false,
        hasNextPage: false,
        fetchNextPage: jest.fn(),
        refetch: jest.fn(),
      }
    );
  },
  useQueryClient: () => mockQueryClient,
}));

jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (callback: () => void | (() => void)) => {
    mockFocusCallback = callback;
  },
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('@features/auth/AuthContext', () => ({
  useAuth: () => mockAuth,
}));

jest.mock('../src/features/offline/offlineMode', () => ({
  useOfflineState: () => mockOffline,
}));

jest.mock('../src/features/library/coverStore', () => ({
  seriesCoverUri: (baseUrl: string, seriesId: string) => `${baseUrl}/series/${seriesId}.jpg`,
}));

jest.mock('../src/features/guides/components/GuideCardItem', () => {
  const mockReact = require('react');
  const { TouchableOpacity: MockTouchable, Text: MockText } = require('react-native');
  return {
    GuideCardItem: ({
      guide,
      onPress,
    }: {
      guide: { id: string; name: string };
      onPress: () => void;
    }) =>
      mockReact.createElement(
        MockTouchable,
        { accessibilityLabel: `abrir ${guide.id}`, onPress },
        mockReact.createElement(MockText, null, guide.name),
      ),
  };
});

jest.mock('../src/features/people/peopleCoverStore', () => ({
  personCoverKey: (kind: string, name: string) => `${kind}:${name.trim().toLowerCase()}`,
  customPersonCoverUri: () => (mockPeopleCover.custom ? 'file:///custom.jpg' : undefined),
  hasCustomPersonCover: () => mockPeopleCover.custom,
  pickCustomPersonCover: jest.fn(async () => {
    mockPeopleCover.custom = true;
    return true;
  }),
  removeCustomPersonCover: jest.fn(async () => {
    mockPeopleCover.custom = false;
  }),
}));

jest.mock('@shared/api/komga', () => {
  const actual = jest.requireActual('../src/shared/api/komga');
  return {
    ...actual,
    __esModule: true,
    listBooksByCondition: jest.fn(),
    getAllBooksByCondition: jest.fn(),
    getAllSeriesByCondition: jest.fn(),
    getAllReadLists: jest.fn(),
    bookThumbnailUrl: (baseUrl: string, bookId: string) => `${baseUrl}/books/${bookId}.jpg`,
    isUnsupportedConditionError: actual.isUnsupportedConditionError,
  };
});

import { CharacterScreen } from '../src/features/people/CharacterScreen';
import { AuthorScreen } from '../src/features/people/AuthorScreen';
import {
  getAllReadLists,
  getAllSeriesByCondition,
  listBooksByCondition,
} from '../src/shared/api/komga';
import {
  pickCustomPersonCover,
  removeCustomPersonCover,
} from '../src/features/people/peopleCoverStore';
import type { Book, Page, ReadList, Series } from '../src/shared/types/komga';

function makeBook(id: string, number = 1, overrides: Partial<Book> = {}): Book {
  return {
    id,
    seriesId: 's1',
    seriesTitle: 'La Zarpa',
    libraryId: 'lib1',
    name: `Historia ${number}`,
    number,
    media: { status: 'READY', pagesCount: 28 },
    metadata: {
      title: `Historia ${number}`,
      number: String(number),
      releaseDate: `2012-0${Math.min(9, number)}-01`,
      tags: ['grapa'],
      authors: [{ name: 'Ana Rius', role: 'writer' }],
    },
    ...overrides,
  };
}

function makeSeries(id: string, title: string): Series {
  return {
    id,
    libraryId: 'lib1',
    name: title,
    booksCount: 12,
    booksReadCount: 4,
    booksUnreadCount: 8,
    booksInProgressCount: 0,
    metadata: { title },
  };
}

function makeGuide(id: string, name: string, bookIds: string[]): ReadList {
  return { id, name, ordered: true, bookIds };
}

function page<T>(content: T[], extra: Partial<Page<T>> = {}): Page<T> {
  return {
    content,
    totalPages: 1,
    totalElements: content.length,
    number: 0,
    size: content.length,
    first: true,
    last: true,
    ...extra,
  };
}

function queryState(overrides: Record<string, unknown> = {}) {
  return {
    data: undefined,
    isLoading: false,
    isError: false,
    isRefetching: false,
    refetch: jest.fn(),
    ...overrides,
  };
}

function infiniteState(overrides: Record<string, unknown> = {}) {
  return {
    data: undefined,
    isLoading: false,
    isError: false,
    isRefetching: false,
    isFetchingNextPage: false,
    hasNextPage: false,
    fetchNextPage: jest.fn(),
    refetch: jest.fn(),
    ...overrides,
  };
}

function key(...parts: unknown[]) {
  return JSON.stringify(parts);
}

const CHAR_BASE = ['character', 'character', 'La Zarpa'];
const AUTHOR_BASE = ['author', 'Ana Rius'];

function setCharacterBooks(books: Book[], overrides: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) {
  mockInfiniteQueries[key(...CHAR_BASE, 'books')] = infiniteState({
    data: { pages: [page(books, extra)] },
    ...overrides,
  });
}

function setCharacterRest(overrides: {
  readCount?: unknown;
  series?: Series[];
  guides?: ReadList[];
} = {}) {
  mockQueries[key(...CHAR_BASE, 'read-count')] = queryState({
    data: overrides.readCount ?? 32,
  });
  mockQueries[key(...CHAR_BASE, 'series')] = queryState({
    data: overrides.series ?? [makeSeries('s1', 'La Zarpa')],
  });
  mockQueries[key(...CHAR_BASE, 'guides')] = queryState({
    data: overrides.guides ?? [makeGuide('g1', 'La Zarpa: orden de lectura', ['b1'])],
  });
}

async function renderCharacter(params: { name: string; kind?: string } = { name: 'La Zarpa', kind: 'character' }) {
  const navigation = { navigate: jest.fn(), goBack: jest.fn() };
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <CharacterScreen
        navigation={navigation as never}
        route={{ params } as never}
      />,
    );
  });
  act(() => {
    mockFocusCallback?.();
  });
  return { tree, navigation };
}

async function renderAuthor(params: { name: string } = { name: 'Ana Rius' }) {
  const navigation = { navigate: jest.fn(), goBack: jest.fn() };
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <AuthorScreen
        navigation={navigation as never}
        route={{ params } as never}
      />,
    );
  });
  act(() => {
    mockFocusCallback?.();
  });
  return { tree, navigation };
}

function texts(tree: renderer.ReactTestRenderer): string[] {
  return tree.root
    .findAllByType(Text)
    .map(node =>
      Array.isArray(node.props.children) ? node.props.children.join('') : String(node.props.children),
    );
}

function findPressable(tree: renderer.ReactTestRenderer, label: string) {
  return tree.root
    .findAll(
      node => node.props.accessibilityLabel === label && typeof node.props.onPress === 'function',
    )
    .at(-1) as renderer.ReactTestInstance | undefined;
}

function resetMocks() {
  mockThemeState.dark = true;
  mockAuth.api = {};
  mockAuth.credentials = {
    id: 'server-1',
    baseUrl: 'https://example.test',
    email: 'u',
    password: 'p',
  };
  mockOffline.offline = false;
  mockPeopleCover.custom = false;
  mockFocusCallback = undefined;
  for (const store of [mockQueries, mockInfiniteQueries, mockQueryOptions, mockInfiniteOptions]) {
    for (const k of Object.keys(store)) {
      delete store[k];
    }
  }
  mockQueryClient.invalidateQueries.mockReset();
  mockQueryClient.invalidateQueries.mockResolvedValue(undefined);
  (listBooksByCondition as jest.Mock).mockReset();
  (getAllSeriesByCondition as jest.Mock).mockReset();
  (getAllReadLists as jest.Mock).mockReset();
  (pickCustomPersonCover as jest.Mock).mockClear();
  (removeCustomPersonCover as jest.Mock).mockClear();
}

describe('página de personaje y de autor', () => {
  beforeEach(resetMocks);

  it('pinta personaje con guías, series, cómics por partes y abre su imagen', async () => {
    const books = [makeBook('b1', 1), makeBook('b2', 4)];
    setCharacterBooks(books, { hasNextPage: true }, { totalElements: 214, last: false });
    setCharacterRest();

    const { tree, navigation } = await renderCharacter();
    const content = texts(tree);
    expect(content).toContain('LA ZARPA');
    expect(content).toContain('Sale en 214 cómics · 32 leídos');
    expect(content).toContain('Guías de lectura');
    expect(content).toContain('La Zarpa: orden de lectura');
    expect(content).toContain('Sus series');
    expect(content).toContain('También sale en');
    expect(content).toContain('Nº 4');

    // Carga por partes: al llegar al final pide la siguiente página.
    const grid = tree.root
      .findAllByType(FlatList)
      .find(node => Array.isArray(node.props.data) && node.props.data.some((b: Book) => b.id === 'b1'));
    expect(grid).toBeDefined();
    act(() => grid!.props.onEndReached());
    expect(mockInfiniteQueries[key(...CHAR_BASE, 'books')].fetchNextPage).toHaveBeenCalledTimes(1);

    // Guías, series y cómics navegan a su pantalla.
    act(() => findPressable(tree, 'abrir g1')!.props.onPress());
    expect(navigation.navigate).toHaveBeenCalledWith('Guide', {
      readListId: 'g1',
      title: 'La Zarpa: orden de lectura',
    });
    const seriesPress = tree.root
      .findAll(
        node =>
          typeof node.props.accessibilityLabel === 'string' &&
          node.props.accessibilityLabel.includes('4 de 12 leídos') &&
          typeof node.props.onPress === 'function',
      )
      .at(-1);
    expect(seriesPress).toBeDefined();
    act(() => seriesPress!.props.onPress());
    expect(navigation.navigate).toHaveBeenCalledWith('Series', {
      seriesId: 's1',
      title: 'La Zarpa',
    });
    const bookPress = tree.root
      .findAll(node => typeof node.props.accessibilityLabel === 'string' && node.props.accessibilityLabel.includes('Nº 4') && typeof node.props.onPress === 'function')
      .at(-1);
    expect(bookPress).toBeDefined();
    act(() => bookPress!.props.onPress());
    expect(navigation.navigate).toHaveBeenCalledWith('Comic', {
      bookId: 'b2',
      title: 'Historia 4',
    });

    // Cambiar y quitar la imagen usa la clave nueva del personaje.
    act(() => findPressable(tree, 'Más opciones del personaje')!.props.onPress());
    expect(texts(tree)).toContain('Opciones del personaje');
    await act(async () => {
      findPressable(tree, 'Cambiar imagen')!.props.onPress();
      await Promise.resolve();
    });
    expect(pickCustomPersonCover).toHaveBeenCalledWith('character:la zarpa');
    act(() => findPressable(tree, 'Más opciones del personaje')!.props.onPress());
    expect(texts(tree)).toContain('Quitar imagen');
    await act(async () => {
      findPressable(tree, 'Quitar imagen')!.props.onPress();
      await Promise.resolve();
    });
    expect(removeCustomPersonCover).toHaveBeenCalledWith('character:la zarpa');
    act(() => tree.unmount());
  });

  it('un Komga sin personajes o una respuesta vacía no da error', async () => {
    mockInfiniteQueries[key(...CHAR_BASE, 'books')] = infiniteState({
      data: { pages: [page([])] },
    });
    setCharacterRest({ readCount: 0, series: [], guides: [] });
    const { tree } = await renderCharacter();
    expect(texts(tree)).toContain('Sale en 0 cómics · 0 leídos');
    expect(texts(tree)).toContain('No hay cómics de este personaje.');
    expect(texts(tree)).not.toContain('Reintentar');
    expect(texts(tree)).not.toContain('Guías de lectura');
    expect(texts(tree)).not.toContain('También sale en');
    act(() => tree.unmount());

    // Un 400 por condición no soportada se trata como vacío.
    setCharacterBooks([]);
    setCharacterRest();
    (listBooksByCondition as jest.Mock).mockRejectedValue(
      Object.assign(new Error('Bad Request'), { isAxiosError: true, response: { status: 400 } }),
    );
    (getAllSeriesByCondition as jest.Mock).mockRejectedValue(
      Object.assign(new Error('Bad Request'), { isAxiosError: true, response: { status: 400 } }),
    );
    const second = await renderCharacter();
    await expect(
      mockInfiniteOptions[key(...CHAR_BASE, 'books')].queryFn({ pageParam: 0 }),
    ).resolves.toEqual(expect.objectContaining({ content: [], totalElements: 0, last: true }));
    await expect(
      mockQueryOptions[key(...CHAR_BASE, 'read-count')].queryFn(),
    ).resolves.toBe(0);
    await expect(
      mockQueryOptions[key(...CHAR_BASE, 'series')].queryFn(),
    ).resolves.toEqual([]);
    // Un fallo de red sí se propaga para que la pantalla enseñe error.
    (listBooksByCondition as jest.Mock).mockRejectedValueOnce(new Error('sin conexión'));
    await expect(
      mockInfiniteOptions[key(...CHAR_BASE, 'books')].queryFn({ pageParam: 0 }),
    ).rejects.toThrow('sin conexión');
    act(() => second.tree.unmount());
  });

  it('muestra carga, error con reintento y conserva los datos si falla al refrescar', async () => {
    const books = [makeBook('b1', 1)];
    setCharacterRest();
    mockInfiniteQueries[key(...CHAR_BASE, 'books')] = infiniteState({ isLoading: true });
    const loading = await renderCharacter();
    expect(loading.tree.root.findAllByType(ActivityIndicator).length).toBeGreaterThan(0);
    expect(texts(loading.tree)).not.toContain('No hay cómics de este personaje.');
    act(() => loading.tree.unmount());

    const failingBooks = infiniteState({ isError: true });
    mockInfiniteQueries[key(...CHAR_BASE, 'books')] = failingBooks;
    const failed = await renderCharacter();
    expect(texts(failed.tree)).toContain('No se pudieron cargar los cómics del personaje.');
    act(() => findPressable(failed.tree, 'Reintentar')!.props.onPress());
    expect(failingBooks.refetch).toHaveBeenCalled();
    act(() => failed.tree.unmount());

    setCharacterBooks(books);
    setCharacterRest();
    mockInfiniteQueries[key(...CHAR_BASE, 'books')].isError = true;
    mockQueries[key(...CHAR_BASE, 'series')].isError = true;
    mockQueries[key(...CHAR_BASE, 'guides')].isError = true;
    const refreshed = await renderCharacter();
    expect(texts(refreshed.tree)).toContain('Nº 1');
    expect(texts(refreshed.tree)).toContain('Sus series');
    expect(texts(refreshed.tree)).toContain('La Zarpa: orden de lectura');
    expect(texts(refreshed.tree)).not.toContain('No se pudieron cargar los cómics del personaje.');
    expect(texts(refreshed.tree)).not.toContain('No se pudieron cargar las guías.');
    expect(texts(refreshed.tree)).not.toContain('Reintentar');
    act(() => refreshed.tree.unmount());
  });

  it('sin conexión no enseña un error y al volver refresca los datos', async () => {
    mockOffline.offline = true;
    const offline = await renderCharacter();
    expect(texts(offline.tree)).toContain('Sin conexión: no se pueden ver los cómics del personaje.');
    expect(texts(offline.tree)).not.toContain('Reintentar');
    act(() => offline.tree.unmount());

    mockOffline.offline = false;
    setCharacterBooks([makeBook('b1', 1)]);
    setCharacterRest();
    const { tree } = await renderCharacter();
    mockQueryClient.invalidateQueries.mockClear();
    act(() => {
      mockFocusCallback?.();
    });
    expect(mockQueryClient.invalidateQueries).toHaveBeenCalledWith({
      queryKey: [...CHAR_BASE, 'books'],
    });
    expect(mockQueryClient.invalidateQueries).toHaveBeenCalledWith({
      queryKey: [...CHAR_BASE, 'read-count'],
    });
    expect(mockQueryClient.invalidateQueries).toHaveBeenCalledWith({
      queryKey: [...CHAR_BASE, 'series'],
    });
    expect(mockQueryClient.invalidateQueries).not.toHaveBeenCalledWith({
      queryKey: CHAR_BASE,
    });
    expect(mockQueryClient.invalidateQueries).not.toHaveBeenCalledWith({
      queryKey: [...CHAR_BASE, 'guides'],
    });
    act(() => tree.unmount());
  });

  it('al volver a la pantalla no repite la comprobación de guías', async () => {
    setCharacterBooks([makeBook('b1', 1)]);
    setCharacterRest();
    const { tree } = await renderCharacter();
    const guidesKey = key(...CHAR_BASE, 'guides');
    const guidesOptions = mockQueryOptions[guidesKey];
    const guidesState = mockQueries[guidesKey];
    expect(guidesOptions.staleTime).toBeGreaterThanOrEqual(5 * 60_000);

    mockQueryClient.invalidateQueries.mockClear();
    act(() => {
      mockFocusCallback?.();
    });
    const invalidatedKeys = mockQueryClient.invalidateQueries.mock.calls.map(
      call => call[0].queryKey,
    );
    expect(invalidatedKeys).toEqual([
      [...CHAR_BASE, 'books'],
      [...CHAR_BASE, 'read-count'],
      [...CHAR_BASE, 'series'],
    ]);
    expect(invalidatedKeys).not.toContainEqual([...CHAR_BASE, 'guides']);
    expect(guidesState.refetch).not.toHaveBeenCalled();

    // Tirar para recargar sí vuelve a pedir las guías.
    const refresh = tree.root.findAllByType(RefreshControl)[0];
    expect(refresh).toBeDefined();
    act(() => refresh.props.onRefresh());
    expect(guidesState.refetch).toHaveBeenCalled();
    act(() => tree.unmount());
  });

  it('encuentra las guías del personaje sin traer todos sus cómics', async () => {
    setCharacterBooks([makeBook('b1', 1)]);
    setCharacterRest();
    const { tree } = await renderCharacter();
    (getAllReadLists as jest.Mock).mockResolvedValueOnce([
      makeGuide('g1', 'La Zarpa: orden de lectura', ['b1']),
      makeGuide('g2', 'Otra guía', ['z']),
    ]);
    (listBooksByCondition as jest.Mock)
      .mockResolvedValueOnce(page([], { totalElements: 1 }))
      .mockResolvedValueOnce(page([], { totalElements: 0 }));
    const signal = new AbortController().signal;

    const guides = await mockQueryOptions[key(...CHAR_BASE, 'guides')].queryFn({ signal });
    expect(guides.map((guide: ReadList) => guide.id)).toEqual(['g1']);
    expect(getAllReadLists).toHaveBeenCalledWith({}, 100, signal);
    expect(listBooksByCondition).toHaveBeenCalledTimes(2);
    expect(listBooksByCondition).toHaveBeenNthCalledWith(
      1,
      {},
      {
        allOf: [
          { notableEntity: { operator: 'is', value: { kind: 'character', name: 'La Zarpa' } } },
          { readListId: { operator: 'is', value: 'g1' } },
        ],
      },
      { page: 0, size: 1, signal },
    );
    act(() => tree.unmount());
  });

  it('limita las comprobaciones de guías a cuatro en vuelo y para al cancelar', async () => {
    setCharacterBooks([makeBook('b1', 1)]);
    setCharacterRest();
    const { tree } = await renderCharacter();
    const guides = Array.from({ length: 10 }, (_, index) =>
      makeGuide(`g${index}`, `Guía ${index}`, ['b1']),
    );
    const flush = async () => {
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    };

    (getAllReadLists as jest.Mock).mockResolvedValueOnce(guides);
    let inFlight = 0;
    let maxInFlight = 0;
    const pending: Array<() => void> = [];
    (listBooksByCondition as jest.Mock).mockImplementation(() => {
      inFlight += 1;
      maxInFlight = Math.max(maxInFlight, inFlight);
      return new Promise(resolve => {
        pending.push(() => {
          inFlight -= 1;
          resolve(page([], { totalElements: 1 }));
        });
      });
    });

    const query = mockQueryOptions[key(...CHAR_BASE, 'guides')];
    const controller = new AbortController();
    const promise = query.queryFn({ signal: controller.signal });
    await flush();
    expect(inFlight).toBe(4);
    expect(maxInFlight).toBe(4);

    while (pending.length > 0) {
      pending.shift()!();
      await flush();
      expect(inFlight).toBeLessThanOrEqual(4);
    }
    await expect(promise).resolves.toHaveLength(10);
    expect(maxInFlight).toBe(4);
    expect(listBooksByCondition).toHaveBeenCalledTimes(10);

    // Al cancelar no se lanzan más comprobaciones.
    (listBooksByCondition as jest.Mock).mockClear();
    pending.length = 0;
    inFlight = 0;
    maxInFlight = 0;
    (getAllReadLists as jest.Mock).mockResolvedValueOnce(guides);
    const cancelController = new AbortController();
    const cancelled = query
      .queryFn({ signal: cancelController.signal })
      .then(() => 'resuelta', (error: Error) => error);
    await flush();
    expect(inFlight).toBe(4);
    cancelController.abort();
    for (const resolveOne of pending.splice(0)) {
      resolveOne();
    }
    await flush();
    const outcome = await cancelled;
    expect(outcome).toMatchObject({ name: 'AbortError' });
    expect(listBooksByCondition).toHaveBeenCalledTimes(4);
    act(() => tree.unmount());
  });

  it('autor con varios papeles: busca sin filtrar por rol, sin guías, con sus series y cómics', async () => {
    const book = makeBook('b1', 1, {
      metadata: {
        ...makeBook('b1', 1).metadata,
        authors: [
          { name: 'Ana Rius', role: 'writer' },
          { name: 'Ana Rius', role: 'penciller' },
        ],
      },
    });
    mockInfiniteQueries[key(...AUTHOR_BASE, 'books')] = infiniteState({
      data: { pages: [page([book], { totalElements: 1 })] },
    });
    mockQueries[key(...AUTHOR_BASE, 'read-count')] = queryState({ data: 1 });
    mockQueries[key(...AUTHOR_BASE, 'series')] = queryState({
      data: [makeSeries('s1', 'La Zarpa')],
    });

    const { tree } = await renderAuthor();
    const content = texts(tree);
    expect(content).toContain('ANA RIUS');
    expect(content).toContain('Ha hecho 1 cómic · 1 leído');
    expect(content).toContain('Sus series');
    expect(content).toContain('Sus cómics');
    expect(content).not.toContain('Sale en');
    expect(content).not.toContain('Guías de lectura');
    expect(content).not.toContain('También sale en');
    expect(content).not.toContain('Reintentar');

    // La condición del autor no lleva rol: incluye guion, dibujo y demás.
    (listBooksByCondition as jest.Mock).mockResolvedValueOnce(page([book]));
    await mockInfiniteOptions[key(...AUTHOR_BASE, 'books')].queryFn({ pageParam: 0 });
    expect(listBooksByCondition).toHaveBeenCalledWith(
      {},
      { author: { operator: 'is', value: { name: 'Ana Rius' } } },
      { page: 0, size: 48, sort: 'metadata.releaseDate,asc' },
    );
    act(() => tree.unmount());
  });

  it('la página de autor también funciona sin conexión y con error', async () => {
    mockOffline.offline = true;
    const offline = await renderAuthor();
    expect(texts(offline.tree)).toContain('Sin conexión: no se pueden ver los cómics del autor.');
    expect(texts(offline.tree)).not.toContain('Reintentar');
    act(() => offline.tree.unmount());

    mockOffline.offline = false;
    mockQueries[key(...AUTHOR_BASE, 'read-count')] = queryState();
    mockQueries[key(...AUTHOR_BASE, 'series')] = queryState();
    mockInfiniteQueries[key(...AUTHOR_BASE, 'books')] = infiniteState({ isError: true });
    const failed = await renderAuthor();
    expect(texts(failed.tree)).toContain('No se pudieron cargar los cómics del autor.');
    act(() => findPressable(failed.tree, 'Reintentar')!.props.onPress());
    act(() => failed.tree.unmount());
  });
});
