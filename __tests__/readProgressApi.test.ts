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

import { updateReadProgress } from '../src/shared/api/komga';
import { flushPendingProgress } from '../src/features/sync/progressQueue';

beforeEach(() => {
  mockStore.clear();
});

describe('updateReadProgress', () => {
  it('envía PATCH para el progreso con página', async () => {
    const api = { patch: jest.fn(() => Promise.resolve()), delete: jest.fn() };
    await updateReadProgress(api as never, 'b1', { page: 12, completed: false });
    expect(api.patch).toHaveBeenCalledWith('/api/v1/books/b1/read-progress', {
      page: 12,
      completed: false,
    });
    expect(api.delete).not.toHaveBeenCalled();
  });

  it('desmarca con DELETE cuando no queda página', async () => {
    const api = { patch: jest.fn(), delete: jest.fn(() => Promise.resolve()) };
    await updateReadProgress(api as never, 'b1', { page: 0, completed: false });
    expect(api.delete).toHaveBeenCalledWith('/api/v1/books/b1/read-progress');
    expect(api.patch).not.toHaveBeenCalled();

    await updateReadProgress(api as never, 'b1', { page: -1, completed: false });
    expect(api.delete).toHaveBeenCalledTimes(2);
  });

  it('envía DELETE para un pendiente antiguo de la cola y lo descarta', async () => {
    mockStore.set(
      'bunker616.pendingProgress',
      JSON.stringify({ b1: { page: 0, completed: false } }),
    );
    const api = { patch: jest.fn(), delete: jest.fn(() => Promise.resolve()) };
    await flushPendingProgress(api as never);
    expect(api.delete).toHaveBeenCalledWith('/api/v1/books/b1/read-progress');
    expect(api.patch).not.toHaveBeenCalled();
    expect(mockStore.has('bunker616.pendingProgress')).toBe(false);
  });
});
