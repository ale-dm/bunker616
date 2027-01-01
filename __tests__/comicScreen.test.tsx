import React from 'react';
import { Share, Text } from 'react-native';
import renderer, { act } from 'react-test-renderer';

jest.mock('../src/shared/components/AlertDialog', () => {
  const actual = jest.requireActual('../src/shared/components/AlertDialog');
  return { ...actual, showAlert: jest.fn() };
});

const mockThemeState = { dark: true };
const mockQueries: Record<string, any> = {};
const mockQueryClient = { invalidateQueries: jest.fn() };
const mockAuth: any = {
  api: {},
  credentials: { id: 'server-1', baseUrl: 'https://example.test', email: 'u', password: 'p' },
};
let mockOfflineBook: any = { record: undefined, progress: undefined };
let mockPendingProgress: any;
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
      mockReact.createElement(View, { testID: 'cover-image', style: props.style }),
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

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (callback: () => void | (() => void)) => {
    mockFocusCallback = callback;
  },
}));

jest.mock('@features/auth/AuthContext', () => ({
  useAuth: () => mockAuth,
}));

jest.mock('@shared/api/komga', () => ({
  getBook: jest.fn(),
  getBookPages: jest.fn(() => Promise.resolve([])),
  getReadListsByBookId: jest.fn(() => Promise.resolve([])),
  getSeriesBooks: jest.fn(),
  getSeriesById: jest.fn(),
  searchBooks: jest.fn(),
  updateReadProgress: jest.fn(() => Promise.resolve()),
  bookThumbnailUrl: (baseUrl: string, bookId: string) => `${baseUrl}/books/${bookId}.jpg`,
}));

jest.mock('@shared/api/client', () => ({
  getAuthHeaders: () => ({ Authorization: 'Basic mock' }),
}));

jest.mock('@features/library/coverStore', () => ({
  seriesCoverUri: (baseUrl: string, seriesId: string) => `${baseUrl}/series/${seriesId}.jpg`,
}));

jest.mock('@features/offline/offlineStore', () => ({
  deleteOfflineBook: jest.fn(() => Promise.resolve()),
  downloadBook: jest.fn(() => Promise.resolve()),
  formatBytes: (bytes: number) => `${Math.round(bytes / 1024)} KB`,
  localPageUri: (bookId: string, page: { number: number }) =>
    `file:///${bookId}/${page.number}`,
}));

jest.mock('@features/offline/useOfflineBook', () => ({
  useOfflineBook: () => mockOfflineBook,
}));

jest.mock('@features/sync/progressQueue', () => ({
  getPendingProgress: jest.fn(() => Promise.resolve(mockPendingProgress)),
  enqueueProgress: jest.fn(() => Promise.resolve()),
  discardPendingProgress: jest.fn(() => Promise.resolve()),
  waitForProgressSaves: jest.fn(() => Promise.resolve()),
}));

import { ComicScreen } from '../src/features/comic/ComicScreen';
import { downloadBook, deleteOfflineBook } from '../src/features/offline/offlineStore';
import {
  enqueueProgress,
  discardPendingProgress,
  waitForProgressSaves,
} from '../src/features/sync/progressQueue';
import { getBookPages, searchBooks, updateReadProgress } from '../src/shared/api/komga';
import { Book } from '../src/shared/types/komga';

function makeBook(overrides: Partial<Book> = {}): Book {
  return {
    id: 'b1',
    seriesId: 's1',
    seriesTitle: 'La Zarpa',
    libraryId: 'lib1',
    name: 'Imperio roto',
    number: 4,
    media: { status: 'READY', pagesCount: 28 },
    metadata: {
      title: 'Imperio roto',
      number: '4',
      releaseDate: '2012-03-08',
      tags: ['grapa'],
      authors: [{ name: 'Ana Rius', role: 'writer' }],
      summary: 'Edición original: EE.UU. 2012.\n\nLa farera baja al muelle.',
    },
    ...overrides,
  };
}

function makePages(count: number) {
  return Array.from({ length: count }, (_, index) => ({
    number: index + 1,
    fileName: `${index + 1}.jpg`,
    mediaType: 'image/jpeg',
  }));
}

function queryResult(data: unknown) {
  return { data, isLoading: false, isError: false, refetch: jest.fn() };
}

function findPressable(tree: renderer.ReactTestRenderer, label: string) {
  return tree.root
    .findAll(node => node.props.accessibilityLabel === label && typeof node.props.onPress === 'function')
    .at(-1) as renderer.ReactTestInstance | undefined;
}

function texts(tree: renderer.ReactTestRenderer): string[] {
  return tree.root
    .findAllByType(Text)
    .map(node => (Array.isArray(node.props.children) ? node.props.children.join('') : String(node.props.children)));
}

async function renderComic(params: { bookId: string; title?: string; guide?: { readListId: string; title?: string } } = { bookId: 'b1' }) {
  const navigation = {
    navigate: jest.fn(),
    replace: jest.fn(),
    push: jest.fn(),
    goBack: jest.fn(),
  };
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <ComicScreen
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

describe('ComicScreen', () => {
  const alertSpy = require('../src/shared/components/AlertDialog').showAlert as jest.Mock;

  beforeEach(() => {
    mockThemeState.dark = true;
    mockAuth.api = {};
    mockAuth.credentials = {
      id: 'server-1',
      baseUrl: 'https://example.test',
      email: 'u',
      password: 'p',
    };
    mockOfflineBook = { record: undefined, progress: undefined };
    mockPendingProgress = undefined;
    mockFocusCallback = undefined;
    for (const key of Object.keys(mockQueries)) {
      delete mockQueries[key];
    }
    mockQueryClient.invalidateQueries.mockReset();
    mockQueryClient.invalidateQueries.mockResolvedValue(undefined);
    alertSpy.mockClear();
    (downloadBook as jest.Mock).mockClear();
    (deleteOfflineBook as jest.Mock).mockClear();
    (getBookPages as jest.Mock).mockClear();
    (getBookPages as jest.Mock).mockResolvedValue(makePages(28));
    (searchBooks as jest.Mock).mockClear();
    (updateReadProgress as jest.Mock).mockClear();
    (enqueueProgress as jest.Mock).mockClear();
    (discardPendingProgress as jest.Mock).mockClear();
    (waitForProgressSaves as jest.Mock).mockReset();
    (waitForProgressSaves as jest.Mock).mockResolvedValue(undefined);
  });

  afterAll(() => {
    alertSpy.mockReset();
  });

  it('muestra cabecera, historia antes que la edición, sinopsis desplegable y abre el lector con la guía', async () => {
    const book = makeBook({
      readProgress: { page: 12, completed: false },
      metadata: { ...makeBook().metadata, summary: 'Edición original: EE.UU. 2012.\n\nLa farera baja al muelle.' },
    });
    mockQueries[JSON.stringify(['book', 'b1'])] = queryResult(book);
    mockQueries[JSON.stringify(['series', 's1'])] = queryResult({
      id: 's1',
      libraryId: 'lib1',
      name: 'La Zarpa',
      booksCount: 12,
      booksReadCount: 4,
      booksUnreadCount: 8,
      booksInProgressCount: 0,
      metadata: { title: 'La Zarpa (2012-2019)' },
    });
    const { tree, navigation } = await renderComic({
      bookId: 'b1',
      guide: { readListId: 'g1', title: 'Evento: La noche sin luz' },
    });

    const content = texts(tree);
    expect(content).toContain('LA ZARPA Nº 4');
    expect(content).toContain('Imperio roto');
    expect(content).toContain('8 mar 2012 · 28 páginas');
    expect(content).toContain('La farera baja al muelle.');
    const storyIndex = content.indexOf('La farera baja al muelle.');
    const editionIndex = content.indexOf('Edición original: EE.UU. 2012.');
    expect(storyIndex).toBeGreaterThan(-1);
    expect(editionIndex).toBeGreaterThan(storyIndex);

    const storyNode = tree.root
      .findAllByType(Text)
      .find(node => node.props.children === 'La farera baja al muelle.');
    expect(storyNode?.props.numberOfLines).toBe(3);
    act(() => findPressable(tree, 'Leer toda la sinopsis')!.props.onPress());
    expect(
      tree.root
        .findAllByType(Text)
        .find(node => node.props.children === 'La farera baja al muelle.')?.props.numberOfLines,
    ).toBeUndefined();

    act(() => findPressable(tree, 'Seguir por la página 12')?.props.onPress());
    expect(navigation.navigate).toHaveBeenCalledWith('Reader', {
      bookId: 'b1',
      title: 'Imperio roto',
      seriesId: 's1',
      guide: { readListId: 'g1', title: 'Evento: La noche sin luz' },
    });
    act(() => tree.unmount());
  });

  it('marca leído y no leído sin dejar un valor local que tape al servidor', async () => {
    const book = makeBook({
      readProgress: { page: 12, completed: false },
      metadata: { ...makeBook().metadata, summary: undefined, notableEntities: [] },
    });
    mockQueries[JSON.stringify(['book', 'b1'])] = queryResult(book);
    const { tree, navigation } = await renderComic();
    const rerender = () =>
      tree.update(
        <ComicScreen
          navigation={navigation as never}
          route={{ params: { bookId: 'b1' } } as never}
        />,
      );

    await act(async () => {
      await findPressable(tree, 'Marcar como leído')!.props.onPress();
    });
    expect(updateReadProgress).toHaveBeenCalledWith({}, 'b1', { page: 28, completed: true });
    expect(discardPendingProgress).toHaveBeenCalledWith('b1');

    // Tras enviar con éxito manda el servidor, no un valor local viejo.
    mockQueries[JSON.stringify(['book', 'b1'])] = queryResult({
      ...book,
      readProgress: { page: 4, completed: false },
    });
    await act(async () => {
      rerender();
    });
    expect(findPressable(tree, 'Seguir por la página 4')).toBeDefined();
    expect(findPressable(tree, 'Marcar como leído')).toBeDefined();

    mockQueries[JSON.stringify(['book', 'b1'])] = queryResult({
      ...book,
      readProgress: { page: 28, completed: true },
    });
    await act(async () => {
      rerender();
    });
    expect(findPressable(tree, 'Marcar como no leído')).toBeDefined();
    await act(async () => {
      await findPressable(tree, 'Marcar como no leído')!.props.onPress();
    });
    expect(updateReadProgress).toHaveBeenLastCalledWith({}, 'b1', {
      page: 0,
      completed: false,
    });

    mockQueries[JSON.stringify(['book', 'b1'])] = queryResult({
      ...book,
      readProgress: { page: 0, completed: false },
    });
    await act(async () => {
      rerender();
    });
    expect(findPressable(tree, 'Marcar como leído')).toBeDefined();
    act(() => tree.unmount());
  });

  it('descarga o borra la descarga', async () => {
    const book = makeBook({
      metadata: { ...makeBook().metadata, summary: undefined, notableEntities: [] },
    });
    mockQueries[JSON.stringify(['book', 'b1'])] = queryResult(book);
    const { tree, navigation } = await renderComic();

    await act(async () => {
      await findPressable(tree, 'Descargar')!.props.onPress();
    });
    expect(getBookPages).toHaveBeenCalledWith({}, 'b1');
    expect(downloadBook).toHaveBeenCalledWith(
      expect.objectContaining({
        bookId: 'b1',
        seriesId: 's1',
        title: 'Imperio roto',
        seriesTitle: 'La Zarpa',
        number: '4',
        oneshot: false,
        tags: ['grapa'],
      }),
    );

    mockOfflineBook = {
      record: {
        bookId: 'b1',
        title: 'Imperio roto',
        pages: makePages(28),
        bytes: 2048,
        downloadedAt: 1,
      },
      progress: undefined,
    };
    await act(async () => {
      tree.update(
        <ComicScreen
          navigation={navigation as never}
          route={{ params: { bookId: 'b1' } } as never}
        />,
      );
    });
    expect(texts(tree)).toContain('Descargado · 2 KB');
    await act(async () => {
      findPressable(tree, 'Borrar descarga')!.props.onPress();
    });
    const [, , buttons] = alertSpy.mock.calls.at(-1) as [string, string, Array<{ text: string; onPress?: () => Promise<void> }>];
    const confirm = buttons.find(button => button.text === 'Borrar');
    await act(async () => {
      await confirm!.onPress?.();
    });
    expect(deleteOfflineBook).toHaveBeenCalledWith('b1');
    expect(navigation.goBack).not.toHaveBeenCalled();
    act(() => tree.unmount());
  });

  it('al recuperar el foco relee los pendientes y refresca el cómic', async () => {
    mockQueries[JSON.stringify(['book', 'b1'])] = queryResult(
      makeBook({
        readProgress: { page: 12, completed: false },
        metadata: { ...makeBook().metadata, summary: undefined },
      }),
    );
    const { tree } = await renderComic();
    expect(findPressable(tree, 'Seguir por la página 12')).toBeDefined();

    mockPendingProgress = { page: 20, completed: false };
    mockQueryClient.invalidateQueries.mockClear();
    await act(async () => {
      mockFocusCallback?.();
      await new Promise<void>(resolve => setTimeout(() => resolve(), 0));
    });
    expect(waitForProgressSaves).toHaveBeenCalledWith('b1');
    expect(mockQueryClient.invalidateQueries).toHaveBeenCalledWith({
      queryKey: ['book', 'b1'],
    });
    expect(findPressable(tree, 'Seguir por la página 20')).toBeDefined();
    act(() => tree.unmount());
  });

  it('no pisa la página recién leída con la respuesta anterior mientras el lector guarda', async () => {
    mockQueries[JSON.stringify(['book', 'b1'])] = queryResult(
      makeBook({
        readProgress: { page: 12, completed: false },
        metadata: { ...makeBook().metadata, summary: undefined },
      }),
    );
    const { tree, navigation } = await renderComic();
    let resolveSave!: () => void;
    (waitForProgressSaves as jest.Mock).mockImplementationOnce(
      () =>
        new Promise<void>(resolve => {
          resolveSave = () => resolve();
        }),
    );
    mockPendingProgress = undefined;
    mockQueryClient.invalidateQueries.mockClear();

    act(() => {
      mockFocusCallback?.();
    });
    await act(async () => {
      await Promise.resolve();
    });
    expect(mockQueryClient.invalidateQueries).not.toHaveBeenCalledWith({
      queryKey: ['book', 'b1'],
    });
    expect(findPressable(tree, 'Seguir por la página 12')).toBeDefined();

    mockQueries[JSON.stringify(['book', 'b1'])] = queryResult(
      makeBook({
        readProgress: { page: 20, completed: false },
        metadata: { ...makeBook().metadata, summary: undefined },
      }),
    );
    await act(async () => {
      resolveSave();
      await new Promise<void>(resolve => setTimeout(() => resolve(), 0));
    });
    expect(mockQueryClient.invalidateQueries).toHaveBeenCalledWith({
      queryKey: ['book', 'b1'],
    });
    await act(async () => {
      tree.update(
        <ComicScreen
          navigation={navigation as never}
          route={{ params: { bookId: 'b1' } } as never}
        />,
      );
    });
    expect(findPressable(tree, 'Seguir por la página 20')).toBeDefined();
    expect(findPressable(tree, 'Seguir por la página 12')).toBeUndefined();
    act(() => tree.unmount());
  });

  it('pinta la cabecera de pestañas aunque solo haya una', async () => {
    mockQueries[JSON.stringify(['book', 'b1'])] = queryResult(
      makeBook({ metadata: { ...makeBook().metadata, summary: undefined, authors: [] } }),
    );
    mockQueries[JSON.stringify(['book', 'b1', 'readlists'])] = queryResult([
      {
        id: 'g1',
        name: 'Evento: La noche sin luz',
        ordered: true,
        bookIds: ['b1'],
      },
    ]);
    const { tree } = await renderComic();
    const tab = findPressable(tree, 'Guías');
    expect(tab).toBeDefined();
    expect(tab!.props.accessibilityState).toEqual({ selected: true });
    expect(texts(tree)).toContain('La noche sin luz');
    act(() => tree.unmount());
  });

  it('oculta las pestañas sin datos y muestra y usa las que sí tienen', async () => {
    mockQueries[JSON.stringify(['book', 'b1'])] = queryResult(
      makeBook({ metadata: { ...makeBook().metadata, summary: undefined, authors: [] } }),
    );
    const empty = await renderComic();
    expect(texts(empty.tree)).not.toContain('Dentro');
    expect(texts(empty.tree)).not.toContain('Guías');
    expect(texts(empty.tree)).not.toContain('Más así');
    act(() => empty.tree.unmount());

    const fullBook = makeBook({
      metadata: {
        ...makeBook().metadata,
        summary: undefined,
        notableEntities: [
          { kind: 'character', name: 'La Zarpa' },
          { kind: 'issue', name: '#7 El precio' },
        ],
      },
    });
    mockQueries[JSON.stringify(['book', 'b1'])] = queryResult(fullBook);
    mockQueries[JSON.stringify(['series', 's1'])] = queryResult({
      id: 's1',
      libraryId: 'lib1',
      name: 'La Zarpa',
      booksCount: 12,
      booksReadCount: 4,
      booksUnreadCount: 8,
      booksInProgressCount: 0,
      metadata: { title: 'La Zarpa (2012-2019)' },
    });
    mockQueries[JSON.stringify(['book', 'b1', 'readlists'])] = queryResult([
      {
        id: 'g1',
        name: 'Evento: La noche sin luz',
        ordered: true,
        bookIds: ['b0', 'b1', 'b9'],
      },
    ]);
    mockQueries[JSON.stringify(['book', 'b1', 'author', 'Ana Rius'])] = queryResult({
      content: [
        makeBook({ id: 'b1' }),
        makeBook({
          id: 'b2',
          seriesTitle: 'Otro',
          metadata: { title: 'Otra historia', number: '1', tags: ['grapa'] },
        }),
      ],
      totalPages: 1,
      totalElements: 2,
      number: 0,
      size: 12,
      first: true,
      last: true,
    });
    const { tree, navigation } = await renderComic();

    const content = texts(tree);
    expect(content).toEqual(expect.arrayContaining(['Dentro', 'Detalles', 'Guías', 'Más así']));
    expect(content).toContain('Salen');
    expect(content).toContain('La Zarpa');
    expect(content).toContain('Números americanos');
    expect(content).toContain('#7 El precio');

    act(() => findPressable(tree, 'Ver personaje La Zarpa')!.props.onPress());
    expect(navigation.navigate).toHaveBeenCalledWith('Character', {
      name: 'La Zarpa',
      kind: 'character',
    });

    act(() => findPressable(tree, 'Guías')!.props.onPress());
    expect(texts(tree)).toContain('La noche sin luz');
    expect(texts(tree)).toContain('Evento · 2 de 3');
    act(() => findPressable(tree, 'La noche sin luz, Evento · 2 de 3')!.props.onPress());
    expect(navigation.navigate).toHaveBeenCalledWith('Guide', {
      readListId: 'g1',
      title: 'Evento: La noche sin luz',
    });

    act(() => findPressable(tree, 'Más así')!.props.onPress());
    expect(texts(tree)).toContain('Otro');
    act(() => findPressable(tree, 'Otro, Nº 1 · Sin leer')!.props.onPress());
    expect(navigation.push).toHaveBeenCalledWith('Comic', {
      bookId: 'b2',
      title: 'Otra historia',
    });

    act(() => findPressable(tree, 'Detalles')!.props.onPress());
    act(() => findPressable(tree, 'Ver serie La Zarpa')!.props.onPress());
    expect(navigation.navigate).toHaveBeenCalledWith('Series', {
      seriesId: 's1',
      title: 'La Zarpa',
    });
    act(() => findPressable(tree, 'Ver autor Ana Rius')!.props.onPress());
    expect(navigation.navigate).toHaveBeenCalledWith('Author', { name: 'Ana Rius' });
    act(() => tree.unmount());
  });

  it('no repite la serie en el título ni al compartir y anuncia serie y número', async () => {
    const shareSpy = jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.sharedAction } as never);
    mockQueries[JSON.stringify(['book', 'b1'])] = queryResult(
      makeBook({
        name: 'Vengadores: Armagedón nº 1',
        number: 1,
        seriesTitle: 'VENGADORES: ARMAGEDÓN',
        media: { status: 'READY', pagesCount: 28 },
        metadata: {
          title: 'Vengadores: Armagedón nº 1',
          number: '1',
          tags: ['grapa'],
          summary: 'Un resumen.',
          authors: [],
        },
      }),
    );
    const { tree } = await renderComic();

    const content = texts(tree);
    expect(content).toContain('VENGADORES: ARMAGEDÓN Nº 1');
    expect(content).not.toContain('Vengadores: Armagedón nº 1');
    expect(content).not.toContain('');
    const headingNode = tree.root
      .findAllByType(Text)
      .find(node => node.props.children === 'VENGADORES: ARMAGEDÓN Nº 1');
    expect(headingNode?.props.accessibilityRole).toBe('header');

    act(() => findPressable(tree, 'Más opciones del cómic')!.props.onPress());
    let shareButton = tree.root
      .findAllByType(Text)
      .find(node => node.props.children === 'Compartir')?.parent;
    while (shareButton && typeof shareButton.props.onPress !== 'function') {
      shareButton = shareButton.parent;
    }
    expect(shareButton).toBeTruthy();
    act(() => shareButton!.props.onPress());
    expect(shareSpy).toHaveBeenCalledTimes(1);
    const shared = shareSpy.mock.calls[0][0] as { title: string; message: string };
    expect(shared.title).toBe('VENGADORES: ARMAGEDÓN Nº 1');
    expect(shared.message).toBe('VENGADORES: ARMAGEDÓN Nº 1\n\nUn resumen.');
    expect(shared.message.toLowerCase().split('vengadores').length - 1).toBe(1);
    shareSpy.mockRestore();
    act(() => tree.unmount());
  });

  it('en un tomo que se llama como la serie deja solo «Tomo N» debajo', async () => {
    mockQueries[JSON.stringify(['book', 'b1'])] = queryResult(
      makeBook({
        name: 'La sombra de Batman',
        number: 1,
        seriesTitle: 'LA SOMBRA DE BATMAN',
        media: { status: 'READY', pagesCount: 120 },
        metadata: {
          title: 'La sombra de Batman',
          number: '1',
          tags: ['tomo'],
          summary: undefined,
          authors: [],
        },
      }),
    );
    const { tree } = await renderComic();
    const content = texts(tree);
    expect(content).toContain('LA SOMBRA DE BATMAN');
    expect(content).toContain('Tomo 1');
    expect(content).not.toContain('Tomo 1 · La sombra de Batman');
    expect(content).not.toContain('');
    act(() => tree.unmount());
  });

  it('sin conexión usa el cómic descargado, deja leer, marcar y borrar', async () => {
    mockAuth.api = null;
    mockPendingProgress = { page: 12, completed: false };
    const record = {
      bookId: 'b1',
      seriesId: 's1',
      title: 'Imperio roto',
      seriesTitle: 'La Zarpa',
      number: '4',
      pages: makePages(28),
      bytes: 2048,
      downloadedAt: 1,
    };
    mockOfflineBook = { record, progress: undefined };
    const { tree, navigation } = await renderComic();

    expect(texts(tree)).toContain('LA ZARPA Nº 4');
    expect(texts(tree)).toContain('Imperio roto');
    expect(texts(tree)).toContain('28 páginas');
    expect(findPressable(tree, 'Seguir por la página 12')).toBeDefined();

    act(() => findPressable(tree, 'Seguir por la página 12')!.props.onPress());
    expect(navigation.navigate).toHaveBeenCalledWith('Reader', {
      bookId: 'b1',
      title: 'Imperio roto',
      seriesId: 's1',
    });

    await act(async () => {
      findPressable(tree, 'Marcar como leído')!.props.onPress();
    });
    expect(updateReadProgress).not.toHaveBeenCalled();
    expect(enqueueProgress).toHaveBeenCalledWith('b1', { page: 28, completed: true });

    await act(async () => {
      findPressable(tree, 'Borrar descarga')!.props.onPress();
    });
    const [, , buttons] = alertSpy.mock.calls.at(-1) as [string, string, Array<{ text: string; onPress?: () => Promise<void> }>];
    await act(async () => {
      await buttons.find(button => button.text === 'Borrar')!.onPress?.();
    });
    expect(deleteOfflineBook).toHaveBeenCalledWith('b1');
    expect(navigation.goBack).toHaveBeenCalled();
    act(() => tree.unmount());
  });

  it('pasa a la anterior y a la siguiente conservando la guía solo si el destino está en ella', async () => {
    mockQueries[JSON.stringify(['book', 'b1'])] = queryResult(
      makeBook({ metadata: { ...makeBook().metadata, summary: undefined } }),
    );
    mockQueries[JSON.stringify(['book', 'b1', 'readlists'])] = queryResult([
      {
        id: 'g1',
        name: 'Guía',
        ordered: true,
        bookIds: ['b1', 'b2'],
      },
    ]);
    mockQueries[JSON.stringify(['series', 's1', 'books'])] = queryResult({
      content: [
        makeBook({ id: 'b0', metadata: { title: 'Anterior', number: '3', tags: ['grapa'] } }),
        makeBook({ id: 'b1' }),
        makeBook({ id: 'b2', metadata: { title: 'Siguiente', number: '5', tags: ['grapa'] } }),
      ],
      totalPages: 1,
      totalElements: 3,
      number: 0,
      size: 500,
      first: true,
      last: true,
    });
    const { tree, navigation } = await renderComic({
      bookId: 'b1',
      guide: { readListId: 'g1', title: 'Guía' },
    });

    act(() => findPressable(tree, 'Siguiente: Siguiente')!.props.onPress());
    expect(navigation.replace).toHaveBeenCalledWith('Comic', {
      bookId: 'b2',
      title: 'Siguiente',
      guide: { readListId: 'g1', title: 'Guía' },
    });
    act(() => findPressable(tree, 'Anterior: Anterior')!.props.onPress());
    expect(navigation.replace).toHaveBeenLastCalledWith('Comic', {
      bookId: 'b0',
      title: 'Anterior',
    });
    act(() => tree.unmount());
  });
});
