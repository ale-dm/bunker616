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

import { saveBookProgress } from '../src/features/reader/hooks/useReaderProgress';
import {
  getPendingProgress,
  waitForProgressSaves,
} from '../src/features/sync/progressQueue';

beforeEach(() => {
  mockStore.clear();
});

describe('progreso del lector', () => {
  it('espera al envío en curso antes de considerar guardado el número', async () => {
    let resolvePatch!: () => void;
    const api = {
      patch: jest.fn(
        () =>
          new Promise<void>(resolve => {
            resolvePatch = resolve;
          }),
      ),
      delete: jest.fn(),
    };
    const saved = saveBookProgress(api as never, 'b1', { page: 12, completed: false });
    let waited = false;
    const waiting = waitForProgressSaves('b1').then(() => {
      waited = true;
    });
    await Promise.resolve();
    expect(waited).toBe(false);
    resolvePatch();
    await Promise.all([saved, waiting]);
    expect(waited).toBe(true);
    expect(await getPendingProgress('b1')).toBeUndefined();
  });

  it('guarda en la cola antes de terminar la espera si el envío falla', async () => {
    const api = {
      patch: jest.fn(() => Promise.reject(new Error('sin conexión'))),
      delete: jest.fn(),
    };
    const saved = saveBookProgress(api as never, 'b1', { page: 7, completed: false });
    await waitForProgressSaves('b1');
    await saved;
    expect(await getPendingProgress('b1')).toEqual({ page: 7, completed: false });
  });
});
