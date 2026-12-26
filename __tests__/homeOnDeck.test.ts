const mockStore = new Map<string, string>();

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: async (key: string) => (mockStore.has(key) ? mockStore.get(key)! : null),
    setItem: async (key: string, value: string) => {
      mockStore.set(key, value);
    },
    removeItem: async (key: string) => {
      mockStore.delete(key);
    },
  },
}));

import { QueryClient } from '@tanstack/react-query';
import { getOnDeck } from '../src/shared/api/komga';
import { refreshHomeOnFocus } from '../src/features/home/homeRefresh';

beforeEach(() => {
  mockStore.clear();
});

describe('getOnDeck', () => {
  it('pide el On Deck paginado y normaliza una respuesta vacía', async () => {
    const get = jest.fn().mockResolvedValue({ data: { content: [{ id: 'book-2' }], totalElements: 1 } });
    const page = await getOnDeck({ get } as never, 10);
    expect(get).toHaveBeenCalledWith('/api/v1/books/ondeck', { params: { page: 0, size: 10 } });
    expect(page.content.map(book => book.id)).toEqual(['book-2']);

    get.mockResolvedValue({ data: null });
    const empty = await getOnDeck({ get } as never);
    expect(get).toHaveBeenLastCalledWith('/api/v1/books/ondeck', { params: { page: 0, size: 10 } });
    expect(empty.content).toEqual([]);
  });
});

describe('refreshHomeOnFocus', () => {
  it('envía el progreso pendiente antes de refrescar Inicio', async () => {
    mockStore.set('bunker616.pendingProgress', JSON.stringify({ 'book-1': { page: 24, completed: true } }));
    let finishPatch!: () => void;
    const patch = jest.fn(
      () =>
        new Promise<void>(resolve => {
          finishPatch = resolve;
        }),
    );
    const queryClient = new QueryClient();
    const invalidate = jest.spyOn(queryClient, 'invalidateQueries');

    const pending = refreshHomeOnFocus({ patch } as never, queryClient);
    await new Promise<void>(resolve => {
      setImmediate(() => resolve());
    });
    expect(patch).toHaveBeenCalledWith('/api/v1/books/book-1/read-progress', { page: 24, completed: true });
    expect(invalidate).not.toHaveBeenCalled();

    finishPatch();
    await pending;
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['home', 'in-progress'] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['home', 'on-deck'] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['home', 'following'] });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['home', 'read'] });
    expect(mockStore.has('bunker616.pendingProgress')).toBe(false);
  });

  it('refresca aunque el servidor no acepte el progreso pendiente', async () => {
    mockStore.set('bunker616.pendingProgress', JSON.stringify({ 'book-1': { page: 24, completed: true } }));
    const patch = jest.fn().mockRejectedValue(new Error('sin conexión'));
    const queryClient = new QueryClient();
    const invalidate = jest.spyOn(queryClient, 'invalidateQueries');

    await refreshHomeOnFocus({ patch } as never, queryClient);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['home', 'on-deck'] });
    expect(mockStore.has('bunker616.pendingProgress')).toBe(true);
  });
});
