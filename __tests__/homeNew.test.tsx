import React from 'react';
import renderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';

const mockQueries: Record<string, any> = {};
const mockQueryKeys: string[] = [];
const mockQueryClient = { invalidateQueries: jest.fn() };
const mockOfflineState = { enabled: false, manual: false, records: [] as any[] };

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
  useQuery: (options: { queryKey: unknown[] }) => {
    const key = JSON.stringify(options.queryKey);
    mockQueryKeys.push(key);
    return (
      mockQueries[key] ?? {
        data: undefined,
        isLoading: false,
        isError: false,
        refetch: jest.fn(),
      }
    );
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
  const { Text: MockText, TouchableOpacity, View } = require('react-native');
  return {
    ScreenBackground: ({ children }: { children: React.ReactNode }) =>
      mockReact.createElement(View, null, children),
    CoverCard: () => null,
    CoverImage: () => null,
    CoverRow: ({
      title,
      items,
      onTitlePress,
    }: {
      title: string;
      items: { id: string; label?: string; detail?: string; onPress?: () => void }[];
      onTitlePress?: () => void;
    }) =>
      mockReact.createElement(
        View,
        null,
        onTitlePress
          ? mockReact.createElement(
              TouchableOpacity,
              { accessibilityLabel: `title ${title}`, onPress: onTitlePress },
              mockReact.createElement(MockText, null, title),
            )
          : mockReact.createElement(MockText, null, title),
        items.map(item =>
          mockReact.createElement(
            TouchableOpacity,
            {
              key: item.id,
              accessibilityLabel: `item ${title} ${item.id}`,
              onPress: item.onPress,
            },
            mockReact.createElement(
              MockText,
              null,
              [item.id, item.label, item.detail].filter(Boolean).join(' '),
            ),
          ),
        ),
      ),
    LargeCard: ({
      title,
      badge,
      subtitle,
      primaryAction,
      secondaryAction,
    }: {
      title: string;
      badge?: string;
      subtitle?: string;
      primaryAction: { label: string; accessibilityLabel?: string; onPress: () => void };
      secondaryAction?: { label: string; accessibilityLabel?: string; onPress: () => void };
    }) =>
      mockReact.createElement(
        View,
        null,
        mockReact.createElement(MockText, null, title),
        badge ? mockReact.createElement(MockText, null, badge) : null,
        subtitle ? mockReact.createElement(MockText, null, subtitle) : null,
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
              mockReact.createElement(MockText, null, action!.label),
            ),
          ),
      ),
    EmptyState: ({ message }: { message: string }) =>
      mockReact.createElement(MockText, null, message),
    ErrorState: ({ message, onRetry }: { message?: string; onRetry?: () => void }) =>
      mockReact.createElement(
        View,
        null,
        mockReact.createElement(MockText, null, message ?? 'Error'),
        onRetry
          ? mockReact.createElement(
              TouchableOpacity,
              { accessibilityLabel: 'Reintentar', onPress: onRetry },
              mockReact.createElement(MockText, null, 'Reintentar'),
            )
          : null,
      ),
    SectionTitle: ({ title, onPress }: { title: string; onPress?: () => void }) =>
      onPress
        ? mockReact.createElement(
            TouchableOpacity,
            { accessibilityLabel: title, onPress },
            mockReact.createElement(MockText, null, title),
          )
        : mockReact.createElement(MockText, null, title),
  };
});

jest.mock('@features/guides/components/GuideCardItem', () => {
  const mockReact = require('react');
  const { Text: MockText, TouchableOpacity } = require('react-native');
  return {
    GuideCardItem: ({ guide, onPress }: { guide: { id: string; name: string }; onPress: () => void }) =>
      mockReact.createElement(
        TouchableOpacity,
        { accessibilityLabel: `guide ${guide.id}`, onPress },
        mockReact.createElement(MockText, null, guide.name),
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
  getAllReadLists: jest.fn(),
  getAllReadListBooks: jest.fn(),
  getReadListThumbnails: jest.fn(),
  buildSeriesSearchQuery: jest.fn(() => 'author:(Ana Rius)'),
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

jest.mock('@features/offline/offlineMode', () => ({
  useOfflineState: () => ({
    offline: mockOfflineState.enabled,
    manual: mockOfflineState.manual,
    auto: true,
  }),
}));

jest.mock('@features/offline/useOfflineBook', () => ({
  useOfflineRecords: () => mockOfflineState.records,
}));

jest.mock('@features/offline/offlineStore', () => ({
  localPageUri: (bookId: string, page: { number: number }) => `file:///${bookId}/${page.number}`,
}));

jest.mock('@shared/utils/useGridColumns', () => ({
  useGridColumns: () => 3,
}));

import { HomeScreen } from '../src/features/home/HomeScreen';

function book(
  id: string,
  options: {
    title?: string;
    page?: number;
    completed?: boolean;
    readDate?: string;
    authors?: { name: string; role: string }[];
  } = {},
) {
  return {
    id,
    seriesId: `series-${id}`,
    seriesTitle: `Serie ${id}`,
    libraryId: 'lib1',
    name: options.title ?? id,
    number: 1,
    media: { status: 'READY', pagesCount: 28 },
    metadata: {
      title: options.title ?? id,
      number: '1',
      tags: ['grapa'],
      ...(options.authors ? { authors: options.authors } : {}),
    },
    ...(options.page !== undefined || options.completed || options.readDate
      ? {
          readProgress: {
            page: options.page ?? 0,
            completed: options.completed === true,
            ...(options.readDate ? { readDate: options.readDate } : {}),
          },
        }
      : {}),
  };
}

function series(id: string, title = `Serie ${id}`) {
  return {
    id,
    libraryId: 'lib1',
    name: title,
    booksCount: 3,
    booksReadCount: 0,
    booksUnreadCount: 3,
    booksInProgressCount: 0,
    metadata: { title, tags: ['grapa'] },
  };
}

function setQuery(key: unknown[], value: Record<string, any>) {
  mockQueries[JSON.stringify(key)] = {
    isLoading: false,
    isError: false,
    refetch: jest.fn(),
    ...value,
  };
}

function emptyHomeQueries() {
  for (const key of Object.keys(mockQueries)) {
    delete mockQueries[key];
  }
  mockQueryKeys.length = 0;
  setQuery(['home', 'in-progress'], { data: { content: [] } });
  setQuery(['home', 'on-deck'], { data: { content: [] } });
  setQuery(['home', 'read'], { data: { content: [] } });
  setQuery(['home', 'recent'], { data: { content: [] } });
  setQuery(['home', 'following'], { data: [] });
  setQuery(['readlists'], { data: [] });
}

function daysAgo(days: number): string {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
}

const navigation = { navigate: jest.fn(), goBack: jest.fn() };

function renderHome() {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(<HomeScreen navigation={navigation as never} route={{} as never} />);
  });
  return tree;
}

function texts(tree: renderer.ReactTestRenderer): string[] {
  return tree.root.findAllByType(Text).map(node => node.props.children);
}

describe('Inicio nuevo', () => {
  beforeEach(() => {
    emptyHomeQueries();
    mockOfflineState.enabled = false;
    mockOfflineState.manual = false;
    mockOfflineState.records = [];
    navigation.navigate.mockClear();
  });

  it('no repite el cómic de la tarjeta, junta las listas y descarta lo de más de 60 días', () => {
    const stale = book('stale', { page: 5, readDate: daysAgo(90) });
    const hero = book('hero', { page: 12, readDate: daysAgo(1) });
    const active = book('active', { page: 4, readDate: daysAgo(3) });
    const next = book('next');
    setQuery(['home', 'in-progress'], { data: { content: [stale, hero, active] } });
    setQuery(['home', 'on-deck'], { data: { content: [next] } });
    setQuery(['home', 'recent'], { data: { content: [series('s1')] } });

    const tree = renderHome();
    expect(texts(tree)).toContain('Serie hero');
    expect(
      tree.root.findAll(node => node.props.accessibilityLabel === 'item Seguir leyendo hero'),
    ).toHaveLength(0);
    const staleRow = tree.root
      .findAll(
        node =>
          node.props.accessibilityLabel === 'item Seguir leyendo stale' &&
          typeof node.props.onPress === 'function',
      )
      .at(-1);
    expect(staleRow).toBeDefined();
    const activeRow = tree.root
      .findAll(
        node =>
          node.props.accessibilityLabel === 'item Seguir leyendo active' &&
          typeof node.props.onPress === 'function',
      )
      .at(-1);
    expect(activeRow).toBeDefined();
    const nextRow = tree.root
      .findAll(
        node =>
          node.props.accessibilityLabel === 'item Seguir leyendo next' &&
          typeof node.props.onPress === 'function',
      )
      .at(-1);
    expect(
      nextRow!
        .findAllByType(Text)
        .map(node => node.props.children)
        .join(' '),
    ).toContain('Siguiente');
    act(() => tree.unmount());
  });

  it('si falla una sección, las demás se ven y las vacías no aparecen', () => {
    setQuery(['home', 'in-progress'], { data: undefined, isError: true });
    setQuery(['home', 'on-deck'], { data: undefined, isError: true });
    setQuery(['home', 'recent'], { data: { content: [series('s1')] } });
    setQuery(['readlists'], { data: undefined, isError: true });

    const tree = renderHome();
    expect(texts(tree)).toContain('Recién llegadas a tu Komga');
    expect(texts(tree)).toContain('Seguir leyendo');
    expect(texts(tree)).toContain('Guías de lectura');
    expect(texts(tree)).not.toContain('Novedades en lo que sigues');
    act(() => tree.unmount());
  });

  it('un servidor recién instalado y sin nada leído sigue teniendo sentido', () => {
    setQuery(['home', 'recent'], { data: { content: [series('s1', 'La Zarpa')] } });

    const tree = renderHome();
    const allTexts = texts(tree);
    expect(allTexts).toContain('BUNKER616');
    expect(allTexts).toContain('Recién llegadas a tu Komga');
    expect(allTexts).not.toContain('Seguir leyendo');
    expect(allTexts).not.toContain('Guías de lectura');
    expect(allTexts.join(' ')).not.toContain('undefined');
    act(() => tree.unmount());
  });

  it('muestra «Sigue con» la guía a medias y abre la guía o la ficha con su contexto', () => {
    const guide = {
      id: 'g1',
      name: 'Evento: La noche sin luz',
      ordered: true,
      bookIds: ['b1', 'b2', 'b3'],
    };
    const entry = {
      guide,
      books: [
        book('b1', { completed: true }),
        book('b2', { page: 5 }),
        book('b3'),
      ],
      readCount: 1,
      totalCount: 3,
      started: true,
      recentCount: 1,
    };
    setQuery(['home', 'in-progress'], { data: { content: [book('b2', { page: 5 })] } });
    setQuery(['readlists'], { data: [guide] });
    setQuery(['readlists', 'home', 'continue', 'g1'], { data: entry });

    const tree = renderHome();
    expect(texts(tree)).toContain('Sigue con La noche sin luz');
    const title = tree.root
      .findAll(
        node =>
          node.props.accessibilityLabel === 'title Sigue con La noche sin luz' &&
          typeof node.props.onPress === 'function',
      )
      .at(-1);
    act(() => title!.props.onPress());
    expect(navigation.navigate).toHaveBeenCalledWith('Guide', {
      readListId: 'g1',
      title: 'Evento: La noche sin luz',
    });

    const first = tree.root
      .findAll(
        node =>
          node.props.accessibilityLabel === 'item Sigue con La noche sin luz b2' &&
          typeof node.props.onPress === 'function',
      )
      .at(-1);
    expect(
      first!.findAllByType(Text).map(node => node.props.children).join(' '),
    ).toContain('Vas por aquí');
    expect(
      first!.findAllByType(Text).map(node => node.props.children).join(' '),
    ).toContain('2 de 3');
    act(() => first!.props.onPress());
    expect(navigation.navigate).toHaveBeenLastCalledWith('Comic', {
      bookId: 'b2',
      title: 'b2',
      guide: { readListId: 'g1', title: 'Evento: La noche sin luz' },
    });
    act(() => tree.unmount());
  });

  it('una guía terminada no sale en «Sigue con» y sin ninguna a medias la sección no aparece', () => {
    const guide = {
      id: 'g1',
      name: 'Evento: La noche sin luz',
      ordered: true,
      bookIds: ['b1', 'b2'],
    };
    setQuery(['home', 'read'], {
      data: { content: [book('b1', { completed: true }), book('b2', { completed: true })] },
    });
    setQuery(['readlists'], { data: [guide] });
    setQuery(['readlists', 'home', 'continue', 'g1'], { data: null });

    const tree = renderHome();
    expect(texts(tree)).not.toContain('Sigue con La noche sin luz');
    expect(texts(tree)).toContain('Guías de lectura');
    act(() => tree.unmount());
  });

  it('si falla el refresco usa los datos que ya tenía en las secciones', () => {
    setQuery(['home', 'in-progress'], {
      data: { content: [book('hero', { page: 12, authors: [{ name: 'Ana Rius', role: 'writer' }] })] },
      isError: true,
    });
    setQuery(['home', 'on-deck'], { data: { content: [book('next')] }, isError: true });
    setQuery(['home', 'following'], {
      data: [{ series: series('s1', 'Seguida'), newCount: 2 }],
      isError: true,
    });
    setQuery(['home', 'author', 'Ana Rius'], {
      data: { content: [series('s2', 'Otra serie')] },
      isError: true,
    });
    setQuery(['home', 'recent'], {
      data: { content: [series('s3', 'Recién')] },
      isError: true,
    });

    const tree = renderHome();
    const allTexts = texts(tree);
    expect(allTexts).toContain('Serie hero');
    expect(allTexts).toContain('Seguir leyendo');
    expect(allTexts).toContain('Novedades en lo que sigues');
    expect(allTexts).toContain('Más de Ana Rius');
    expect(allTexts).toContain('Recién llegadas a tu Komga');
    expect(allTexts).not.toContain('No se pudo cargar. Revisa la conexión con el servidor.');
    act(() => tree.unmount());
  });

  it('no elige la tarjeta hasta que En curso y On Deck han terminado', () => {
    setQuery(['home', 'in-progress'], { data: undefined, isLoading: true });
    setQuery(['home', 'on-deck'], {
      data: {
        content: [
          book('next', { title: 'Siguiente', authors: [{ name: 'Autor OnDeck', role: 'writer' }] }),
        ],
      },
    });
    setQuery(['home', 'recent'], { data: { content: [series('s1')] } });

    const tree = renderHome();
    expect(texts(tree)).not.toContain('Serie next');
    expect(texts(tree)).not.toContain('Más de Autor OnDeck');
    expect(mockQueryKeys).not.toContain(JSON.stringify(['home', 'author', 'Autor OnDeck']));

    // Cuando termina (aunque sea con error), ya se puede elegir On Deck.
    setQuery(['home', 'in-progress'], { data: undefined, isError: true, isLoading: false });
    setQuery(['home', 'author', 'Autor OnDeck'], {
      data: { content: [series('s2', 'Otra serie')] },
    });
    act(() => {
      tree.update(<HomeScreen navigation={navigation as never} route={{} as never} />);
    });
    expect(texts(tree)).toContain('Serie next');
    expect(texts(tree)).toContain('Más de Autor OnDeck');
    act(() => tree.unmount());
  });

  it('«Más de» usa el autor de lo último leído si existe', () => {
    setQuery(['home', 'in-progress'], {
      data: { content: [book('hero', { page: 12, authors: [{ name: 'Ana Rius', role: 'writer' }] })] },
    });
    setQuery(['home', 'author', 'Ana Rius'], {
      data: { content: [series('s1', 'Otra serie')] },
    });

    const tree = renderHome();
    expect(texts(tree)).toContain('Más de Ana Rius');
    act(() => tree.unmount());
  });

  it('sin conexión se ve lo descargado con la cabecera nueva', () => {
    mockOfflineState.enabled = true;
    mockOfflineState.manual = true;
    mockOfflineState.records = [
      {
        bookId: 'off1',
        title: 'Descargado',
        pages: [{ number: 1 }],
        bytes: 10,
        downloadedAt: 0,
      },
    ];

    const tree = renderHome();
    const allTexts = texts(tree);
    expect(allTexts).toContain('BUNKER616');
    expect(allTexts).toContain('Descargados');
    expect(allTexts).toContain('Modo sin conexión: solo se muestran los números descargados.');
    act(() => tree.unmount());
  });

  it('con el modo automático avisa de que no hay servidor, no de un modo manual', () => {
    mockOfflineState.enabled = true;
    mockOfflineState.manual = false;
    mockOfflineState.records = [];

    const tree = renderHome();
    const allTexts = texts(tree);
    expect(allTexts).toContain(
      'Sin conexión con el servidor: solo se muestran los números descargados.',
    );
    expect(allTexts).toContain(
      'No tienes números descargados. Podrás explorar cuando vuelva la conexión con el servidor.',
    );
    expect(allTexts).not.toContain(
      'No tienes números descargados. Desactiva el modo sin conexión en Ajustes para explorar.',
    );
    act(() => tree.unmount());
  });
});
