import React from 'react';
import { Text } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  getAllReadListBooks,
  getAllReadLists,
  getBooksInProgress,
  getBooksRead,
  getOnDeck,
} from '../src/shared/api/komga';
import { Book, Page, ReadList } from '../src/shared/types/komga';
import { getContinueGuideItems, MAX_CONTINUE_GUIDE_ATTEMPTS } from '../src/features/home/homeData';
import { useHomeGuides } from '../src/features/home/useHomeGuides';

jest.mock('@features/auth/AuthContext', () => ({
  useAuth: () => ({ api: {} }),
}));

jest.mock('@shared/api/komga', () => ({
  getAllReadLists: jest.fn(),
  getAllReadListBooks: jest.fn(),
  getBooksInProgress: jest.fn(),
  getBooksRead: jest.fn(),
  getOnDeck: jest.fn(),
}));

const mockGetAllReadLists = getAllReadLists as jest.Mock;
const mockGetAllReadListBooks = getAllReadListBooks as jest.Mock;
const mockGetBooksInProgress = getBooksInProgress as jest.Mock;
const mockGetBooksRead = getBooksRead as jest.Mock;
const mockGetOnDeck = getOnDeck as jest.Mock;

function book(
  id: string,
  options: { page?: number; completed?: boolean; readDate?: string } = {},
): Book {
  return {
    id,
    seriesId: `series-${id}`,
    libraryId: 'lib',
    name: id,
    number: 1,
    media: { status: 'READY', pagesCount: 24 },
    metadata: { title: id, number: '1' },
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

function guide(id: string, bookIds: string[]): ReadList {
  return { id, name: `Guía ${id}`, ordered: true, bookIds };
}

function page<T>(content: T[]) {
  return {
    content,
    totalPages: content.length > 0 ? 1 : 0,
    totalElements: content.length,
    number: 0,
    size: content.length,
    first: true,
    last: true,
  };
}

function Probe() {
  const { query, sortedEntries, continueQuery, continueEntry } = useHomeGuides();
  const items = continueEntry
    ? getContinueGuideItems(continueEntry).map(
        item => `${item.book.id}@${item.position}/${item.total}${item.current ? '*' : ''}`,
      )
    : [];
  const continueText = continueEntry ? `${continueEntry.guide.id}:${items.join(',')}` : 'none';
  const errors = [
    query.isError ? 'guides-error' : '',
    continueQuery.isError ? 'continue-error' : '',
  ]
    .filter(Boolean)
    .join(',');
  return (
    <Text testID="probe">
      {`guides=${sortedEntries.map(entry => entry.guide.id).join(',')}|continue=${continueText}|errors=${errors}`}
    </Text>
  );
}

function renderProbe() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      <QueryClientProvider client={queryClient}>
        <Probe />
      </QueryClientProvider>,
    );
  });
  return { tree, queryClient };
}

function probeText(tree: renderer.ReactTestRenderer): string {
  const node = tree.root.findAllByType(Text)[0];
  return String(node.props.children);
}

async function flush() {
  await act(async () => {
    await new Promise<void>(resolve => setTimeout(resolve, 0));
  });
}

async function waitForText(
  tree: renderer.ReactTestRenderer,
  check: (text: string) => boolean,
): Promise<string> {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    await flush();
    const text = probeText(tree);
    if (check(text)) {
      return text;
    }
  }
  return probeText(tree);
}

async function waitFor(check: () => boolean) {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    await flush();
    if (check()) {
      return;
    }
  }
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

beforeEach(() => {
  jest.clearAllMocks();
  mockGetOnDeck.mockResolvedValue(page([]));
  mockGetBooksInProgress.mockResolvedValue(page([]));
  mockGetBooksRead.mockResolvedValue(page([]));
  mockGetAllReadListBooks.mockImplementation(async (_api: unknown, readListId: string) => {
    return [book(`${readListId}-book`, { page: 3 })];
  });
});

describe('guías de Inicio sin pedir todas', () => {
  async function runWithGuideCount(count: number) {
    jest.clearAllMocks();
    const guides = Array.from({ length: count }, (_, index) =>
      guide(`g${index + 1}`, [`b${index + 1}`]),
    );
    const latestId = `b${count}`;
    const latest = book(latestId, { page: 5, readDate: '2026-12-24T10:00:00.000Z' });
    mockGetAllReadLists.mockResolvedValue(guides);
    mockGetBooksInProgress.mockResolvedValue(page([latest]));
    mockGetAllReadListBooks.mockImplementation(async (_api: unknown, readListId: string) => {
      if (readListId === `g${count}`) {
        return [book(latestId, { page: 5, readDate: '2026-12-24T10:00:00.000Z' })];
      }
      return [];
    });

    const { tree } = renderProbe();
    const text = await waitForText(tree, value => value.includes(`continue=g${count}:`));
    expect(text).toContain(`continue=g${count}:${latestId}@1/1*`);
    expect(mockGetBooksRead).toHaveBeenCalledWith(expect.anything(), 50);
    const counts = {
      total:
        mockGetAllReadLists.mock.calls.length +
        mockGetAllReadListBooks.mock.calls.length +
        mockGetBooksInProgress.mock.calls.length +
        mockGetBooksRead.mock.calls.length +
        mockGetOnDeck.mock.calls.length,
      books: mockGetAllReadListBooks.mock.calls.length,
      booksGuideIds: mockGetAllReadListBooks.mock.calls.map(call => call[1]),
    };
    act(() => tree.unmount());
    return counts;
  }

  it('con 100 guías solo pide los cómics de una y las peticiones no crecen con las guías', async () => {
    const withFive = await runWithGuideCount(5);
    const withHundred = await runWithGuideCount(100);

    expect(withFive.books).toBe(1);
    expect(withHundred.books).toBe(1);
    expect(withHundred.booksGuideIds).toEqual(['g100']);
    expect(withHundred.total).toBe(withFive.total);
    expect(withHundred.total).toBe(5);
  });

  it('«Sigue con» elige la guía de lo último leído aunque vaya después en la lista', async () => {
    mockGetAllReadLists.mockResolvedValue([
      guide('g1', ['b1']),
      guide('g2', ['b2']),
      guide('g3', ['b3']),
    ]);
    mockGetBooksInProgress.mockResolvedValue(
      page([
        book('b3', { page: 4, readDate: '2026-12-24T10:00:00.000Z' }),
        book('b1', { page: 2, readDate: '2026-12-20T10:00:00.000Z' }),
      ]),
    );
    mockGetAllReadListBooks.mockImplementation(async (_api: unknown, readListId: string) => {
      if (readListId === 'g3') {
        return [book('b3', { page: 4 }), book('b3-next')];
      }
      return [book('b1', { page: 2 })];
    });

    const { tree } = renderProbe();
    const text = await waitForText(tree, value => value.includes('continue=g3:'));
    expect(text).toContain('guides=g3,g1,g2');
    expect(text).toContain('continue=g3:b3@1/2*');
    expect(mockGetAllReadListBooks).toHaveBeenCalledTimes(1);
    expect(mockGetAllReadListBooks.mock.calls[0][1]).toBe('g3');
    act(() => tree.unmount());
  });

  it('espera a los leídos antes de pedir los cómics de la guía más reciente', async () => {
    mockGetAllReadLists.mockResolvedValue([
      guide('g1', ['b1']),
      guide('g2', ['b2', 'b3']),
    ]);
    mockGetBooksInProgress.mockResolvedValue(
      page([book('b1', { page: 3, readDate: '2026-12-20T10:00:00.000Z' })]),
    );
    const read = deferred<Page<Book>>();
    mockGetBooksRead.mockReturnValue(read.promise);
    mockGetAllReadListBooks.mockImplementation(async (_api: unknown, readListId: string) => {
      if (readListId === 'g2') {
        return [book('b2', { completed: true }), book('b3')];
      }
      return [book('b1', { page: 3 })];
    });

    const { tree } = renderProbe();
    await waitForText(tree, value => value.includes('guides=g1,g2'));
    expect(probeText(tree)).toContain('continue=none');
    expect(mockGetAllReadListBooks).not.toHaveBeenCalled();

    await act(async () => {
      read.resolve(page([book('b2', { completed: true, readDate: '2026-12-24T10:00:00.000Z' })]));
    });
    const text = await waitForText(tree, value => value.includes('continue=g2:'));
    expect(text).toContain('guides=g2,g1');
    expect(text).toContain('continue=g2:b3@2/2*');
    expect(mockGetAllReadListBooks.mock.calls.map(call => call[1])).toEqual(['g2']);
    act(() => tree.unmount());
  });

  it('si falla lo que está en curso sigue con los leídos', async () => {
    mockGetAllReadLists.mockResolvedValue([
      guide('g1', ['b1']),
      guide('g2', ['b2', 'b3']),
    ]);
    mockGetBooksInProgress.mockRejectedValue(new Error('sin conexión'));
    mockGetBooksRead.mockResolvedValue(
      page([book('b2', { completed: true, readDate: '2026-12-24T10:00:00.000Z' })]),
    );
    mockGetAllReadListBooks.mockImplementation(async (_api: unknown, readListId: string) => {
      if (readListId === 'g2') {
        return [book('b2', { completed: true }), book('b3')];
      }
      return [book('b1')];
    });

    const { tree } = renderProbe();
    const text = await waitForText(tree, value => value.includes('continue=g2:'));
    expect(text).toContain('guides=g2,g1');
    expect(text).toContain('continue=g2:b3@2/2*');
    expect(mockGetAllReadListBooks.mock.calls.map(call => call[1])).toEqual(['g2']);
    act(() => tree.unmount());
  });

  it('si la primera candidata está terminada prueba la siguiente', async () => {
    mockGetAllReadLists.mockResolvedValue([
      guide('g1', ['b1']),
      guide('g2', ['b2']),
      guide('g3', ['b3']),
    ]);
    mockGetBooksInProgress.mockResolvedValue(
      page([book('b3', { page: 3, readDate: '2026-12-20T10:00:00.000Z' })]),
    );
    mockGetBooksRead.mockResolvedValue(
      page([book('b1', { completed: true, readDate: '2026-12-24T10:00:00.000Z' })]),
    );
    mockGetAllReadListBooks.mockImplementation(async (_api: unknown, readListId: string) => {
      if (readListId === 'g1') {
        return [book('b1', { completed: true })];
      }
      if (readListId === 'g3') {
        return [book('b3', { page: 3 }), book('b3-next')];
      }
      return [];
    });

    const { tree } = renderProbe();
    const text = await waitForText(tree, value => value.includes('continue=g3:'));
    expect(text).toContain('continue=g3:b3@1/2*');
    expect(mockGetAllReadListBooks.mock.calls.map(call => call[1])).toEqual(['g1', 'g3']);
    act(() => tree.unmount());
  });

  it('una guía terminada no sale y sin ninguna a medias no aparece; los intentos no crecen con las guías', async () => {
    const guides = Array.from({ length: 10 }, (_, index) => guide(`g${index + 1}`, [`b${index + 1}`]));
    const readBooks = Array.from({ length: 10 }, (_, index) =>
      book(`b${index + 1}`, {
        completed: true,
        readDate: new Date(Date.parse('2026-12-24T10:00:00.000Z') - index * 60_000).toISOString(),
      }),
    );
    mockGetAllReadLists.mockResolvedValue(guides);
    mockGetBooksRead.mockResolvedValue(page(readBooks));
    mockGetAllReadListBooks.mockImplementation(async (_api: unknown, readListId: string) => [
      book(`${readListId}-b`, { completed: true }),
    ]);

    const { tree } = renderProbe();
    await waitFor(
      () => mockGetAllReadListBooks.mock.calls.length >= MAX_CONTINUE_GUIDE_ATTEMPTS,
    );
    await flush();
    const text = probeText(tree);
    expect(text).toContain('continue=none');
    expect(text).toContain('guides=g1,g2,g3,g4,g5,g6,g7,g8,g9,g10');
    expect(mockGetAllReadListBooks).toHaveBeenCalledTimes(MAX_CONTINUE_GUIDE_ATTEMPTS);
    act(() => tree.unmount());
  });

  it('si falla la carga de una guía el resto de Inicio sigue igual', async () => {
    mockGetAllReadLists.mockResolvedValue([guide('g1', ['b1']), guide('g2', ['b2'])]);
    mockGetBooksInProgress.mockResolvedValue(
      page([book('b2', { page: 3, readDate: '2026-12-24T10:00:00.000Z' })]),
    );
    mockGetAllReadListBooks.mockRejectedValue(new Error('sin conexión'));

    const { tree } = renderProbe();
    const text = await waitForText(tree, value => value.includes('continue-error'));
    expect(text).toContain('guides=g2,g1');
    expect(text).toContain('continue=none');
    expect(text).not.toContain('guides-error');
    act(() => tree.unmount());
  });

  it('si falla lo último leído sigue usando lo demás y no rompe las guías', async () => {
    mockGetAllReadLists.mockResolvedValue([guide('g1', ['b1']), guide('g2', ['b2'])]);
    mockGetBooksInProgress.mockResolvedValue(
      page([book('b2', { page: 3, readDate: '2026-12-24T10:00:00.000Z' })]),
    );
    mockGetBooksRead.mockRejectedValue(new Error('sin conexión'));
    mockGetAllReadListBooks.mockImplementation(async () => [book('b2', { page: 3 })]);

    const { tree } = renderProbe();
    const text = await waitForText(tree, value => value.includes('continue=g2:'));
    expect(text).toContain('guides=g2,g1');
    expect(text).toContain('continue=g2:b2@1/1*');
    act(() => tree.unmount());
  });

  it('sin guías o con respuestas vacías no se rompe nada', async () => {
    mockGetAllReadLists.mockResolvedValue([]);
    const empty = renderProbe();
    await flush();
    expect(probeText(empty.tree)).toBe('guides=|continue=none|errors=');
    expect(mockGetAllReadListBooks).not.toHaveBeenCalled();
    act(() => empty.tree.unmount());

    jest.clearAllMocks();
    mockGetOnDeck.mockResolvedValue(page([]));
    mockGetBooksInProgress.mockResolvedValue(page([]));
    mockGetBooksRead.mockResolvedValue(page([]));
    mockGetAllReadLists.mockResolvedValue(null as never);
    const emptyResponse = renderProbe();
    await flush();
    expect(probeText(emptyResponse.tree)).toBe('guides=|continue=none|errors=');
    act(() => emptyResponse.tree.unmount());
  });

  it('al volver de leer actualiza «Vas por aquí» y «N de M» sin desaparecer', async () => {
    mockGetAllReadLists.mockResolvedValue([guide('g1', ['b1', 'b2'])]);
    mockGetBooksInProgress.mockResolvedValue(
      page([book('b1', { page: 5, readDate: '2026-12-24T10:00:00.000Z' })]),
    );
    mockGetAllReadListBooks.mockResolvedValueOnce([
      book('b1', { page: 5, readDate: '2026-12-24T10:00:00.000Z' }),
      book('b2'),
    ]);

    const { tree, queryClient } = renderProbe();
    await waitForText(tree, value => value.includes('continue=g1:b1@1/2*'));

    const nextBooks = deferred<Book[]>();
    mockGetBooksInProgress.mockResolvedValue(
      page([book('b2', { page: 3, readDate: '2026-12-24T11:00:00.000Z' })]),
    );
    mockGetBooksRead.mockResolvedValue(
      page([book('b1', { completed: true, readDate: '2026-12-24T10:30:00.000Z' })]),
    );
    mockGetAllReadListBooks.mockReturnValueOnce(nextBooks.promise);

    act(() => {
      queryClient.invalidateQueries({ queryKey: ['home', 'in-progress'] });
      queryClient.invalidateQueries({ queryKey: ['home', 'read'] });
      queryClient.invalidateQueries({ queryKey: ['readlists'] });
    });
    await flush();
    await flush();
    expect(probeText(tree)).toContain('continue=g1:b1@1/2*');

    await act(async () => {
      nextBooks.resolve([
        book('b1', { completed: true, readDate: '2026-12-24T10:30:00.000Z' }),
        book('b2', { page: 3, readDate: '2026-12-24T11:00:00.000Z' }),
      ]);
    });
    const updated = await waitForText(tree, value => value.includes('continue=g1:b2@2/2*'));
    expect(updated).toContain('continue=g1:b2@2/2*');
    act(() => tree.unmount());
  });

  it('al cambiar de guía no desaparece la sección mientras carga la nueva', async () => {
    mockGetAllReadLists.mockResolvedValue([
      guide('g1', ['b1', 'b1b']),
      guide('g2', ['b2']),
    ]);
    mockGetBooksInProgress.mockResolvedValue(
      page([book('b1', { page: 5, readDate: '2026-12-24T10:00:00.000Z' })]),
    );
    mockGetAllReadListBooks.mockResolvedValueOnce([
      book('b1', { page: 5, readDate: '2026-12-24T10:00:00.000Z' }),
      book('b1b'),
    ]);

    const { tree, queryClient } = renderProbe();
    await waitForText(tree, value => value.includes('continue=g1:b1@1/2*'));

    const nextGuide = deferred<Book[]>();
    mockGetBooksInProgress.mockResolvedValue(
      page([book('b2', { page: 2, readDate: '2026-12-24T11:00:00.000Z' })]),
    );
    mockGetBooksRead.mockResolvedValue(
      page([book('b1', { completed: true, readDate: '2026-12-24T10:30:00.000Z' })]),
    );
    mockGetAllReadListBooks.mockImplementation((_api: unknown, readListId: string) => {
      if (readListId === 'g2') {
        return nextGuide.promise;
      }
      return Promise.resolve([
        book('b1', { completed: true }),
        book('b1b'),
      ]);
    });

    act(() => {
      queryClient.invalidateQueries({ queryKey: ['home', 'in-progress'] });
      queryClient.invalidateQueries({ queryKey: ['home', 'read'] });
      queryClient.invalidateQueries({ queryKey: ['readlists'] });
    });
    await flush();
    await flush();
    const whileLoading = probeText(tree);
    expect(whileLoading).toContain('continue=g1:');
    expect(whileLoading).not.toContain('continue=none');

    await act(async () => {
      nextGuide.resolve([book('b2', { page: 2, readDate: '2026-12-24T11:00:00.000Z' })]);
    });
    const changed = await waitForText(tree, value => value.includes('continue=g2:b2@1/1*'));
    expect(changed).toContain('continue=g2:b2@1/1*');
    act(() => tree.unmount());
  });
});
