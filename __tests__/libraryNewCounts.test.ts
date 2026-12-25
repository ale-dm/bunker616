import { getRecentBooksByCreated } from '../src/shared/api/komga';
import {
  computeNewSeriesCounts,
  fetchRecentBookEntries,
} from '../src/features/library/useSeriesNewCounts';
import { Book } from '../src/shared/types/komga';

jest.mock('../src/shared/api/komga', () => ({
  getRecentBooksByCreated: jest.fn(),
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
}));

jest.mock('@features/auth/AuthContext', () => ({
  useAuth: () => ({ api: null }),
}));

jest.mock('@react-navigation/native', () => ({
  useFocusEffect: jest.fn(),
}));

jest.mock('@tanstack/react-query', () => ({
  useQuery: jest.fn(),
}));

const mockGetRecentBooksByCreated = getRecentBooksByCreated as jest.Mock;

function book(id: string, seriesId: string, created: string): Book {
  return {
    id,
    seriesId,
    libraryId: 'lib',
    name: id,
    number: 1,
    media: { status: 'READY', pagesCount: 24 },
    metadata: { title: id, number: '1' },
    created,
  };
}

function page(content: Book[], last = false) {
  return {
    content,
    totalPages: last ? 1 : 2,
    totalElements: content.length,
    number: 0,
    size: 500,
    first: true,
    last,
  };
}

describe('cómics nuevos de las series seguidas', () => {
  beforeEach(() => {
    mockGetRecentBooksByCreated.mockReset();
  });

  it('cuenta solo los creados después de la última visita de cada serie seguida', async () => {
    mockGetRecentBooksByCreated.mockResolvedValue(
      page(
        [
          book('b1', 's1', '2026-01-12T10:00:00Z'),
          book('b2', 's2', '2026-01-11T10:00:00Z'),
          book('b3', 's1', '2026-01-11T09:00:00Z'),
          book('b4', 's2', '2026-01-04T09:00:00Z'),
          book('b5', 's1', '2026-01-01T09:00:00Z'),
          book('b6', 'no-seguida', '2026-01-15T09:00:00Z'),
        ],
        false,
      ),
    );
    const lastSeen = {
      s1: '2026-01-10T00:00:00Z',
      s2: '2026-01-05T00:00:00Z',
    };

    const entries = await fetchRecentBookEntries({} as never, ['s1', 's2', 's3'], lastSeen);

    // Solo se guarda lo necesario y de las series seguidas.
    expect(entries).toEqual([
      { seriesId: 's1', created: '2026-01-12T10:00:00Z' },
      { seriesId: 's2', created: '2026-01-11T10:00:00Z' },
      { seriesId: 's1', created: '2026-01-11T09:00:00Z' },
    ]);
    expect(computeNewSeriesCounts(['s1', 's2', 's3'], entries, lastSeen)).toEqual({
      s1: 2,
      s2: 1,
    });
    // Una sola petición aunque haya varias series seguidas.
    expect(mockGetRecentBooksByCreated).toHaveBeenCalledTimes(1);
    expect(mockGetRecentBooksByCreated).toHaveBeenCalledWith(expect.anything(), 0, 500);
  });

  it('sin series seguidas o sin última visita no pide nada y no inventa nuevos', async () => {
    expect(await fetchRecentBookEntries({} as never, [], { s1: '2026-01-10T00:00:00Z' })).toEqual([]);
    expect(await fetchRecentBookEntries({} as never, ['s1'], {})).toEqual([]);
    expect(
      computeNewSeriesCounts([], [{ seriesId: 's1', created: '2026-01-12T10:00:00Z' }], {
        s1: '2026-01-10T00:00:00Z',
      }),
    ).toEqual({});
    expect(mockGetRecentBooksByCreated).not.toHaveBeenCalled();
  });

  it('tolera cómics sin fecha, series desconocidas y páginas vacías', async () => {
    mockGetRecentBooksByCreated.mockResolvedValue(
      page(
        [
          { ...book('b1', 's1', '2026-01-12T10:00:00Z'), created: undefined },
          book('b2', 'otra', '2026-01-12T10:00:00Z'),
        ],
        true,
      ),
    );
    const lastSeen = { s1: '2026-01-10T00:00:00Z' };
    const entries = await fetchRecentBookEntries({} as never, ['s1'], lastSeen);
    expect(entries).toEqual([]);
    expect(computeNewSeriesCounts(['s1'], entries, lastSeen)).toEqual({});
  });

  it('recalcula en memoria cuando una serie acaba de verse', () => {
    const entries = [
      { seriesId: 's1', created: '2026-01-12T10:00:00Z' },
      { seriesId: 's1', created: '2026-01-11T09:00:00Z' },
      { seriesId: 's2', created: '2026-01-11T10:00:00Z' },
    ];
    expect(
      computeNewSeriesCounts(['s1', 's2'], entries, {
        s1: '2026-01-10T00:00:00Z',
        s2: '2026-01-05T00:00:00Z',
      }),
    ).toEqual({ s1: 2, s2: 1 });
    expect(
      computeNewSeriesCounts(['s1', 's2'], entries, {
        s1: '2026-01-13T00:00:00Z',
        s2: '2026-01-05T00:00:00Z',
      }),
    ).toEqual({ s2: 1 });
  });

  it('no pasa de cuatro páginas aunque no llegue a la fecha más antigua', async () => {
    let call = 0;
    mockGetRecentBooksByCreated.mockImplementation(async () => {
      call += 1;
      const content = Array.from({ length: 500 }, (_, index) =>
        book(`b${call}-${index}`, 's1', '2026-01-20T10:00:00Z'),
      );
      return page(content, false);
    });
    const entries = await fetchRecentBookEntries({} as never, ['s1'], {
      s1: '2025-01-01T00:00:00Z',
    });
    expect(mockGetRecentBooksByCreated).toHaveBeenCalledTimes(4);
    expect(entries).toHaveLength(2000);
  });
});
