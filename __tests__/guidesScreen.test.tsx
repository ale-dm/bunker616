import React from 'react';
import { ActivityIndicator, FlatList, Text } from 'react-native';
import renderer, { act } from 'react-test-renderer';

jest.mock('../src/shared/components/AlertDialog', () => {
  const actual = jest.requireActual('../src/shared/components/AlertDialog');
  return { ...actual, showAlert: jest.fn() };
});

const mockThemeState = { dark: true };
const mockGuidesState: any = {
  data: [] as any[],
  isLoading: false,
  isError: false,
  refetch: jest.fn(),
};
let mockQueryState: any = null;
let mockApi: any = {};
let mockOfflineRecords: any[] = [];
const mockBooksState: any = {
  data: [] as any[],
  isLoading: false,
  isError: false,
  isRefetching: false,
  refetch: jest.fn(),
};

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
      mockReact.createElement(View, { testID: 'cover-image', style: props.style }),
  };
});

jest.mock('@tanstack/react-query', () => ({
  useQuery: () => mockQueryState,
  useQueryClient: () => ({ invalidateQueries: jest.fn() }),
}));

jest.mock('@react-navigation/native', () => ({
  useFocusEffect: () => undefined,
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('@features/auth/AuthContext', () => ({
  useAuth: () => ({
    api: mockApi,
    credentials: { id: 'server-1', baseUrl: 'https://example.test', email: 'u', password: 'p' },
  }),
}));

jest.mock('@shared/api/komga', () => ({
  getAllReadLists: jest.fn(),
  getAllReadListBooks: jest.fn(),
  getBookPages: jest.fn(() => Promise.resolve([])),
  bookThumbnailUrl: (baseUrl: string, bookId: string) => `${baseUrl}/books/${bookId}.jpg`,
}));

jest.mock('@shared/api/client', () => ({
  getAuthHeaders: () => ({ Authorization: 'Basic mock' }),
}));

jest.mock('../src/features/offline/offlineStore', () => ({
  downloadBook: jest.fn(() => Promise.resolve()),
  getOfflineRecords: jest.fn(() => Promise.resolve(mockOfflineRecords)),
  markDownloadManual: jest.fn(() => Promise.resolve()),
}));

jest.mock('../src/features/offline/useOfflineBook', () => ({
  useOfflineRecords: () => mockOfflineRecords,
}));

jest.mock('../src/features/sync/progressQueue', () => ({
  flushPendingProgress: jest.fn(() => Promise.resolve()),
}));

jest.mock('../src/features/guides/components/GuideCardItem', () => {
  const mockReact = require('react');
  const { TouchableOpacity: MockTouchable, Text: MockText } = require('react-native');
  return {
    GuideCardItem: ({ guide, onPress }: { guide: { id: string; name: string }; onPress: () => void }) =>
      mockReact.createElement(
        MockTouchable,
        { accessibilityLabel: `abrir ${guide.id}`, onPress },
        mockReact.createElement(MockText, null, guide.name),
      ),
  };
});

import { GuidesSection as HomeGuidesSection } from '../src/features/home/components/GuidesSection';
import { GuideScreen } from '../src/features/guides/GuideScreen';
import { downloadBook, markDownloadManual } from '../src/features/offline/offlineStore';

function render(element: React.ReactElement) {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(element);
  });
  return tree;
}

describe('GuidesSection de Inicio', () => {
  const navigation = { navigate: jest.fn() } as never;
  const onOpenGuide = jest.fn();
  const onSeeAll = jest.fn();

  beforeEach(() => {
    mockThemeState.dark = true;
    mockApi = {};
    mockOfflineRecords = [];
    mockQueryState = mockGuidesState;
    mockGuidesState.data = [];
    mockGuidesState.isLoading = false;
    mockGuidesState.isError = false;
    mockGuidesState.refetch = jest.fn();
    onOpenGuide.mockClear();
    onSeeAll.mockClear();
  });

  it('sin guías no pinta ningún apartado vacío', () => {
    const tree = render(
      <HomeGuidesSection navigation={navigation} onOpenGuide={onOpenGuide} onSeeAll={onSeeAll} />,
    );
    expect(tree.toJSON()).toBeNull();
    act(() => tree.unmount());
  });

  it('si falla la carga lo dice y deja reintentar', () => {
    mockGuidesState.isError = true;
    const tree = render(
      <HomeGuidesSection navigation={navigation} onOpenGuide={onOpenGuide} onSeeAll={onSeeAll} />,
    );
    const texts = tree.root.findAllByType(Text).map(node => node.props.children);
    expect(texts).toContain('Guías de lectura');
    expect(texts).toContain('No se pudieron cargar las guías.');
    const retry = tree.root
      .findAll(node => node.props.accessibilityLabel === 'Reintentar' && typeof node.props.onPress === 'function')
      .at(-1);
    act(() => retry!.props.onPress());
    expect(mockGuidesState.refetch).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  });

  it('pinta las guías, abre una y lleva a todas', () => {
    const guide1 = { id: 'g1', name: 'Evento: La noche sin luz', bookIds: ['b1'] };
    const guide2 = { id: 'g2', name: 'La Zarpa', bookIds: ['b2'] };
    mockGuidesState.data = [guide1, guide2];
    const tree = render(
      <HomeGuidesSection navigation={navigation} onOpenGuide={onOpenGuide} onSeeAll={onSeeAll} />,
    );
    const texts = tree.root.findAllByType(Text).map(node => node.props.children);
    expect(texts).toContain('Evento: La noche sin luz');
    const first = tree.root
      .findAll(node => node.props.accessibilityLabel === 'abrir g1' && typeof node.props.onPress === 'function')
      .at(-1);
    act(() => first!.props.onPress());
    expect(onOpenGuide).toHaveBeenCalledWith(guide1);
    const seeAll = tree.root
      .findAll(node => node.props.accessibilityLabel === 'Ver todas las guías' && typeof node.props.onPress === 'function')
      .at(-1);
    act(() => seeAll!.props.onPress());
    expect(onSeeAll).toHaveBeenCalledTimes(1);
    // Sin lecturas recientes se conserva el orden de Komga.
    const items = tree.root.findAll(node => typeof node.props.accessibilityLabel === 'string' && node.props.accessibilityLabel.startsWith('abrir '));
    expect(items[0].props.accessibilityLabel).toBe('abrir g1');
    act(() => tree.unmount());
  });

  it('en Inicio enseña como mucho diez guías', () => {
    mockGuidesState.data = Array.from({ length: 15 }, (_, index) => ({
      id: `g${index}`,
      name: `Guía ${index}`,
      bookIds: [`b${index}`],
    }));
    const tree = render(
      <HomeGuidesSection navigation={navigation} onOpenGuide={onOpenGuide} onSeeAll={onSeeAll} />,
    );
    const list = tree.root.findByType(FlatList);
    expect(list.props.data).toHaveLength(10);
    expect(list.props.data.map((entry: { guide: { id: string } }) => entry.guide.id)).toEqual(
      Array.from({ length: 10 }, (_, index) => `g${index}`),
    );
    act(() => tree.unmount());
  });
});

describe('GuideScreen', () => {
  const navigate = jest.fn();
  const goBack = jest.fn();
  const refetch = jest.fn();
  const alertSpy = require('../src/shared/components/AlertDialog').showAlert as jest.Mock;

  const book = (
    id: string,
    options: { completed?: boolean; page?: number } = {},
  ) => ({
    id,
    seriesId: 'series-1',
    libraryId: 'library-1',
    name: id,
    number: 1,
    media: { status: 'READY', pagesCount: 24 },
    metadata: { title: id, number: '1', tags: [] },
    readProgress:
      options.completed || options.page
        ? { completed: options.completed === true, page: options.page ?? 0 }
        : undefined,
  });

  function renderGuide(title = 'Evento: La noche sin luz') {
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <GuideScreen
          navigation={{ navigate, goBack, replace: jest.fn() } as never}
          route={{ params: { readListId: 'g1', title } } as never}
        />,
      );
    });
    return tree;
  }

  function findPressable(tree: renderer.ReactTestRenderer, label: string) {
    return tree.root
      .findAll(node => node.props.accessibilityLabel === label && typeof node.props.onPress === 'function')
      .at(-1) as renderer.ReactTestInstance | undefined;
  }

  beforeEach(() => {
    mockApi = {};
    mockOfflineRecords = [];
    mockQueryState = mockBooksState;
    mockBooksState.data = [book('b1', { completed: true }), book('b2', { page: 12 }), book('b3')];
    mockBooksState.isLoading = false;
    mockBooksState.isError = false;
    mockBooksState.isRefetching = false;
    mockBooksState.refetch = refetch;
    navigate.mockClear();
    goBack.mockClear();
    refetch.mockClear();
    alertSpy.mockClear();
    (downloadBook as jest.Mock).mockClear();
    (markDownloadManual as jest.Mock).mockClear();
  });

  afterAll(() => {
    alertSpy.mockReset();
  });

  it('muestra cabecera, progreso, primer sin leer y los leídos recogidos arriba', () => {
    const tree = renderGuide();
    const texts = tree.root.findAllByType(Text).map(node => node.props.children);
    expect(texts).toContain('La noche sin luz');
    expect(texts).toContain('Evento · 1 de 3 leídos');
    expect(texts).toContain('1 leído');
    expect(texts.join(' ')).toContain('Seguir por el 2');

    act(() => findPressable(tree, 'Seguir por el 2')!.props.onPress());
    expect(navigate).toHaveBeenCalledWith('Reader', {
      bookId: 'b2',
      title: 'b2',
      seriesId: 'series-1',
      guide: { readListId: 'g1', title: 'Evento: La noche sin luz' },
    });

    expect(findPressable(tree, '1, b1, Leído')).toBeUndefined();
    act(() => findPressable(tree, 'Mostrar 1 leído')!.props.onPress());
    expect(findPressable(tree, '1, b1, Leído')).toBeDefined();

    act(() => findPressable(tree, '3, b3, 24 páginas')!.props.onPress());
    expect(navigate).toHaveBeenLastCalledWith('Comic', {
      bookId: 'b3',
      title: 'b3',
      guide: { readListId: 'g1', title: 'Evento: La noche sin luz' },
    });
    act(() => tree.unmount());
  });

  it('«Descargar» avisa de cuántos cómics son antes de empezar', async () => {
    const tree = renderGuide();
    const button = findPressable(tree, 'Descargar guía')!;
    await act(async () => {
      await button.props.onPress();
    });
    expect(alertSpy).toHaveBeenCalledTimes(1);
    const [title, message, buttons] = alertSpy.mock.calls[0];
    expect(title).toBe('Descargar guía');
    expect(message).toContain('3 cómics');
    expect(Array.isArray(buttons)).toBe(true);
    expect((buttons as Array<{ text: string }>).map(b => b.text)).toEqual(['Cancelar', 'Descargar']);
    act(() => tree.unmount());
  });

  it('tocar dos veces «Descargar» no duplica el aviso', async () => {
    const tree = renderGuide();
    const button = findPressable(tree, 'Descargar guía')!;
    await act(async () => {
      await Promise.all([button.props.onPress(), button.props.onPress()]);
    });
    expect(alertSpy).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  });

  it('el aviso de descarga no cuenta los cómics ya descargados o en cola', async () => {
    mockOfflineRecords = [
      { bookId: 'b1', pages: [], bytes: 0, title: 'b1', downloadedAt: 0 },
    ];
    const tree = renderGuide();
    const button = findPressable(tree, 'Descargar guía')!;
    await act(async () => {
      await button.props.onPress();
    });
    expect(alertSpy).toHaveBeenCalledTimes(1);
    const [, message] = alertSpy.mock.calls[0];
    expect(message).toContain('1 ya están descargados o en cola');
    expect(message).toContain('se descargarán 2');
    act(() => tree.unmount());
  });

  it('sin servidor activo no se queda cargando', () => {
    mockApi = null;
    const tree = renderGuide();
    const texts = tree.root.findAllByType(Text).map(node => node.props.children);
    expect(texts).toContain('No hay ningún servidor activo.');
    expect(tree.root.findAllByType(ActivityIndicator)).toHaveLength(0);
    act(() => tree.unmount());
  });

  it('«Cancelar» no convierte las descargas automáticas en manuales; confirmar sí', async () => {
    mockOfflineRecords = [
      {
        bookId: 'b1',
        autoDownloaded: true,
        serverId: 'server-1',
        pages: [],
        bytes: 0,
        title: 'b1',
        downloadedAt: 0,
      },
    ];
    const tree = renderGuide();
    const button = findPressable(tree, 'Descargar guía')!;
    await act(async () => {
      await button.props.onPress();
    });
    expect(alertSpy).toHaveBeenCalledTimes(1);
    const cancelButton = (alertSpy.mock.calls[0][2] as Array<{ text: string; onPress?: () => void }>).find(
      item => item.text === 'Cancelar',
    );
    act(() => cancelButton!.onPress?.());
    expect(markDownloadManual).not.toHaveBeenCalled();

    await act(async () => {
      await button.props.onPress();
    });
    const confirmButton = (
      alertSpy.mock.calls[1][2] as Array<{ text: string; onPress?: () => Promise<void> }>
    ).find(item => item.text === 'Descargar');
    expect(confirmButton).toBeDefined();
    await act(async () => {
      await confirmButton!.onPress?.();
    });
    expect(markDownloadManual).toHaveBeenCalledWith('b1');
    expect(downloadBook).toHaveBeenCalledTimes(2);
    act(() => tree.unmount());
  });

  it('si no queda nada por descargar no toca las descargas automáticas', async () => {
    mockOfflineRecords = ['b1', 'b2', 'b3'].map(bookId => ({
      bookId,
      autoDownloaded: true,
      serverId: 'server-1',
      pages: [],
      bytes: 0,
      title: bookId,
      downloadedAt: 0,
    }));
    const tree = renderGuide();
    const button = findPressable(tree, 'Descargar guía')!;
    await act(async () => {
      await button.props.onPress();
    });
    expect(alertSpy).toHaveBeenCalledTimes(1);
    expect(alertSpy.mock.calls[0][0]).toBe('Guía descargada');
    expect(markDownloadManual).not.toHaveBeenCalled();
    act(() => tree.unmount());
  });

  it('una guía vacía lo dice y no ofrece descargar', () => {
    mockBooksState.data = [];
    const tree = renderGuide('La Zarpa');
    expect(tree.root.findAllByType(Text).map(node => node.props.children)).toContain('Esta guía no tiene cómics.');
    expect(findPressable(tree, 'Descargar guía')).toBeUndefined();
    act(() => tree.unmount());
  });

  it('si falla la carga lo dice y deja reintentar', () => {
    mockBooksState.data = undefined;
    mockBooksState.isError = true;
    const tree = renderGuide();
    expect(tree.root.findAllByType(Text).map(node => node.props.children)).toContain(
      'No se pudo cargar la guía. Revisa la conexión con el servidor.',
    );
    const retry = findPressable(tree, 'Reintentar')!;
    act(() => retry.props.onPress());
    expect(refetch).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  });
});
