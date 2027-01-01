import React from 'react';
import renderer, { act } from 'react-test-renderer';

import { AppState } from 'react-native';

const mockAppState = {
  currentState: 'active',
  listeners: [] as ((state: string) => void)[],
};

const mockAuth: { api: any; activeServer?: any; probeServer?: any } = { api: null };
jest.mock('@features/auth/AuthContext', () => ({
  useAuth: () => mockAuth,
}));

const mockFlush = jest.fn((..._args: unknown[]) => Promise.resolve());
jest.mock('@features/sync/progressQueue', () => ({
  flushPendingProgress: (...args: unknown[]) => mockFlush(...args),
}));

const mockQueryClient = { invalidateQueries: jest.fn() };
jest.mock('@tanstack/react-query', () => ({
  useQueryClient: () => mockQueryClient,
}));

import { ServerStatusWatcher } from '../src/features/network/ServerStatusWatcher';
import {
  SERVER_RECHECK_INTERVAL_MS,
  reportQueryResult,
  setActiveServer,
  useServerDown,
} from '../src/features/network/serverStatus';

const networkError = { isAxiosError: true };

let down = false;

function DownProbe() {
  down = useServerDown();
  return null;
}

async function flush() {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(0);
  });
}

async function renderWatcher(api: any) {
  mockAuth.api = api;
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <>
        <ServerStatusWatcher />
        <DownProbe />
      </>,
    );
  });
  return tree;
}

let appStateListenerSpy: jest.SpyInstance;

beforeEach(() => {
  jest.useFakeTimers();
  mockAppState.currentState = 'active';
  mockAppState.listeners = [];
  Object.defineProperty(AppState, 'currentState', {
    configurable: true,
    get: () => mockAppState.currentState,
  });
  appStateListenerSpy = jest
    .spyOn(AppState, 'addEventListener')
    .mockImplementation((_event, listener) => {
      mockAppState.listeners.push(listener as (state: string) => void);
      return {
        remove: () => {
          const index = mockAppState.listeners.indexOf(listener as (state: string) => void);
          if (index >= 0) {
            mockAppState.listeners.splice(index, 1);
          }
        },
      } as never;
    });
  mockAuth.api = null;
  delete mockAuth.activeServer;
  delete mockAuth.probeServer;
  down = false;
  mockFlush.mockClear();
  mockQueryClient.invalidateQueries.mockClear();
  setActiveServer(null);
});

afterEach(() => {
  appStateListenerSpy.mockRestore();
  jest.useRealTimers();
});

describe('ServerStatusWatcher', () => {
  it('comprueba el servidor caído y al volver envía el progreso y refresca', async () => {
    let reachable = false;
    const api = {
      get: jest.fn(() =>
        reachable ? Promise.resolve({ status: 200 }) : Promise.reject(networkError),
      ),
    };
    const tree = await renderWatcher(api);

    await act(async () => {
      reportQueryResult(networkError);
    });
    await flush();
    expect(down).toBe(true);
    const callsAfterDown = api.get.mock.calls.length;

    await act(async () => {
      await jest.advanceTimersByTimeAsync(SERVER_RECHECK_INTERVAL_MS);
    });
    expect(api.get.mock.calls.length).toBeGreaterThan(callsAfterDown);
    expect(down).toBe(true);

    reachable = true;
    await act(async () => {
      await jest.advanceTimersByTimeAsync(SERVER_RECHECK_INTERVAL_MS);
    });
    await flush();
    expect(down).toBe(false);
    expect(mockFlush).toHaveBeenCalledWith(api);
    expect(mockQueryClient.invalidateQueries).toHaveBeenCalled();
    act(() => tree.unmount());
  });

  it('no comprueba en segundo plano y sí al volver a primer plano', async () => {
    let reachable = false;
    const api = {
      get: jest.fn(() =>
        reachable ? Promise.resolve({ status: 200 }) : Promise.reject(networkError),
      ),
    };
    const tree = await renderWatcher(api);

    await act(async () => {
      reportQueryResult(networkError);
    });
    await flush();
    expect(down).toBe(true);
    const callsAfterDown = api.get.mock.calls.length;

    mockAppState.currentState = 'background';
    act(() => {
      [...mockAppState.listeners].forEach(listener => listener('background'));
    });
    reachable = true;
    await act(async () => {
      await jest.advanceTimersByTimeAsync(SERVER_RECHECK_INTERVAL_MS * 3);
    });
    expect(api.get.mock.calls.length).toBe(callsAfterDown);
    expect(down).toBe(true);

    mockAppState.currentState = 'active';
    await act(async () => {
      [...mockAppState.listeners].forEach(listener => listener('active'));
    });
    await flush();
    expect(api.get.mock.calls.length).toBeGreaterThan(callsAfterDown);
    expect(down).toBe(false);
    act(() => tree.unmount());
  });

  it('con dirección alternativa vuelve a sondear al pasar a primer plano aunque el servidor no esté caído', async () => {
    const api = { get: jest.fn(() => Promise.resolve({ status: 200 })) };
    const probeServer = jest.fn(() => Promise.resolve(true));
    mockAuth.activeServer = { id: 'srv-1', altBaseUrl: 'http://192.168.1.20:25600' };
    mockAuth.probeServer = probeServer;
    const tree = await renderWatcher(api);
    await flush();
    expect(probeServer).toHaveBeenCalledTimes(1);

    mockAppState.currentState = 'background';
    act(() => {
      [...mockAppState.listeners].forEach(listener => listener('background'));
    });
    mockAppState.currentState = 'active';
    await act(async () => {
      [...mockAppState.listeners].forEach(listener => listener('active'));
    });
    await flush();
    expect(probeServer.mock.calls.length).toBeGreaterThan(1);
    act(() => tree.unmount());
  });

  it('al cambiar de dirección del mismo servidor envía el progreso y refresca con la nueva', async () => {
    const apiA = { get: jest.fn(() => Promise.resolve({ status: 200 })) };
    mockAuth.activeServer = { id: 'srv-1', baseUrl: 'https://a.example.test' };
    const tree = await renderWatcher(apiA);
    mockFlush.mockClear();
    mockQueryClient.invalidateQueries.mockClear();

    const apiB = { get: jest.fn(() => Promise.resolve({ status: 200 })) };
    mockAuth.api = apiB;
    mockAuth.activeServer = { id: 'srv-1', baseUrl: 'http://192.168.1.20:25600' };
    await act(async () => {
      tree.update(
        <>
          <ServerStatusWatcher />
          <DownProbe />
        </>,
      );
    });
    await flush();
    expect(mockFlush).toHaveBeenCalledWith(apiB);
    expect(mockQueryClient.invalidateQueries).toHaveBeenCalled();
    act(() => tree.unmount());
  });

  it('al cambiar de servidor no arrastra el estado caído del anterior', async () => {
    const apiA = { get: jest.fn(() => Promise.reject(networkError)) };
    const tree = await renderWatcher(apiA);

    await act(async () => {
      reportQueryResult(networkError);
    });
    await flush();
    expect(down).toBe(true);

    const apiB = { get: jest.fn(() => Promise.resolve({ status: 200 })) };
    mockAuth.api = apiB;
    await act(async () => {
      tree.update(
        <>
          <ServerStatusWatcher />
          <DownProbe />
        </>,
      );
    });
    await flush();
    expect(down).toBe(false);
    expect(mockFlush).not.toHaveBeenCalled();
    act(() => tree.unmount());
  });
});
