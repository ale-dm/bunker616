import React from 'react';
import renderer, { act } from 'react-test-renderer';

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

import {
  checkServerReachable,
  isServerDownError,
  reportQueryResult,
  setActiveServer,
  useServerDown,
} from '../src/features/network/serverStatus';
import {
  getAutoOfflineMode,
  getOfflineMode,
  setAutoOfflineMode,
  setOfflineMode,
  useOfflineState,
} from '../src/features/offline/offlineMode';

const networkError = { isAxiosError: true };

function makeApi(reachable: boolean) {
  return {
    get: jest.fn(() =>
      reachable ? Promise.resolve({ status: 200 }) : Promise.reject(networkError),
    ),
  };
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

let state: { offline: boolean; manual: boolean; auto: boolean } = {
  offline: false,
  manual: false,
  auto: true,
};

function Probe() {
  state = useOfflineState();
  return null;
}

async function flush() {
  await act(async () => {
    await new Promise<void>(resolve => setTimeout(resolve, 0));
  });
}

async function renderOffline() {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(<Probe />);
  });
  await flush();
  return tree;
}

async function makeServerDown(api: ReturnType<typeof makeApi>) {
  await act(async () => {
    setActiveServer(api as never);
    reportQueryResult(networkError);
  });
  await flush();
}

beforeEach(() => {
  mockStore.clear();
  setActiveServer(null);
  state = { offline: false, manual: false, auto: true };
});

describe('estado del servidor', () => {
  it('cualquier respuesta HTTP salvo 502/503/504 significa que el servidor responde', async () => {
    for (const status of [200, 401, 403, 404, 500]) {
      const api = { get: jest.fn(() => Promise.resolve({ status })) };
      expect(await checkServerReachable(api as never)).toBe(true);
    }
    for (const status of [502, 503, 504]) {
      const api = { get: jest.fn(() => Promise.resolve({ status })) };
      expect(await checkServerReachable(api as never)).toBe(false);
    }
    const offline = { get: jest.fn(() => Promise.reject(networkError)) };
    expect(await checkServerReachable(offline as never)).toBe(false);
    const proxyError = {
      get: jest.fn(() => Promise.reject({ isAxiosError: true, response: { status: 503 } })),
    };
    expect(await checkServerReachable(proxyError as never)).toBe(false);
  });

  it('distingue fallo de red o proxy de error de la API', () => {
    expect(isServerDownError(networkError)).toBe(true);
    expect(isServerDownError({ isAxiosError: true, response: { status: 502 } })).toBe(true);
    expect(isServerDownError({ isAxiosError: true, response: { status: 401 } })).toBe(false);
    expect(isServerDownError({ isAxiosError: true, response: { status: 500 } })).toBe(false);
    expect(isServerDownError(new Error('otra cosa'))).toBe(false);
  });

  it('confirma un fallo de red suelto antes de dar el servidor por caído', async () => {
    const api = makeApi(true);
    let down = false;
    function ProbeDown() {
      down = useServerDown();
      return null;
    }
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(<ProbeDown />);
    });
    await act(async () => {
      setActiveServer(api as never);
    });
    await flush();
    expect(api.get).toHaveBeenCalledTimes(1);
    expect(down).toBe(false);

    await act(async () => {
      reportQueryResult(networkError);
    });
    await flush();
    expect(api.get).toHaveBeenCalledTimes(2);
    expect(down).toBe(false);

    api.get.mockImplementation(() => Promise.reject(networkError));
    await act(async () => {
      reportQueryResult(networkError);
    });
    await flush();
    expect(api.get).toHaveBeenCalledTimes(3);
    expect(down).toBe(true);
    act(() => tree.unmount());
  });

  it('al abrir la app con un servidor que no contesta lo marca caído sin esperar a una consulta', async () => {
    const pending = deferred<{ status: number }>();
    const api = { get: jest.fn(() => pending.promise) };
    let down = false;
    function ProbeDown() {
      down = useServerDown();
      return null;
    }
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(<ProbeDown />);
    });

    await act(async () => {
      setActiveServer(api as never);
    });
    expect(api.get).toHaveBeenCalledTimes(1);
    await flush();
    expect(down).toBe(false);

    await act(async () => {
      pending.reject(networkError);
    });
    await flush();
    expect(down).toBe(true);
    act(() => tree.unmount());
  });

  it('si una consulta va bien mientras se comprueba, descarta la comprobación', async () => {
    const pending = deferred<{ status: number }>();
    const api = { get: jest.fn(() => pending.promise) };
    let down = false;
    function ProbeDown() {
      down = useServerDown();
      return null;
    }
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(<ProbeDown />);
    });
    await act(async () => {
      setActiveServer(api as never);
    });
    expect(api.get).toHaveBeenCalledTimes(1);

    await act(async () => {
      reportQueryResult(null);
    });
    await act(async () => {
      pending.reject(networkError);
    });
    await flush();
    expect(down).toBe(false);
    act(() => tree.unmount());
  });

  it('un 401 u otro error de API marca el servidor como disponible', async () => {
    const api = makeApi(false);
    const tree = await renderOffline();
    await makeServerDown(api);
    expect(state.offline).toBe(true);

    await act(async () => {
      reportQueryResult({ isAxiosError: true, response: { status: 401 } } as never);
    });
    expect(state.offline).toBe(false);

    await act(async () => {
      reportQueryResult({ isAxiosError: true, response: { status: 502 } } as never);
    });
    await flush();
    expect(state.offline).toBe(true);
    act(() => tree.unmount());
  });

  it('al cambiar de servidor descarta el estado caído del anterior', async () => {
    const apiA = makeApi(false);
    const tree = await renderOffline();
    await makeServerDown(apiA);
    expect(state.offline).toBe(true);
    const apiB = makeApi(true);
    await act(async () => {
      setActiveServer(apiB as never);
    });
    expect(state.offline).toBe(false);
    act(() => tree.unmount());
  });

  it('con dos direcciones solo da el servidor por caído si el sondeo no encuentra ninguna', async () => {
    const api = makeApi(false);
    const probe = jest.fn(() => Promise.resolve(true));
    const tree = await renderOffline();
    await act(async () => {
      setActiveServer(api as never, probe);
    });
    await flush();
    expect(probe).toHaveBeenCalledTimes(1);
    // La dirección activa falla, pero la alternativa responde: no hay modo
    // sin conexión ni parpadeo.
    expect(state.offline).toBe(false);

    await act(async () => {
      reportQueryResult(networkError);
    });
    await flush();
    expect(probe).toHaveBeenCalledTimes(2);
    expect(state.offline).toBe(false);

    probe.mockImplementation(() => Promise.resolve(false));
    await act(async () => {
      reportQueryResult(networkError);
    });
    await flush();
    expect(state.offline).toBe(true);
    act(() => tree.unmount());
  });

  it('una respuesta tardía de un sondeo no pisa el servidor activo', async () => {
    const pending = deferred<boolean>();
    const apiA = makeApi(false);
    const probeA = jest.fn(() => pending.promise);
    let down = false;
    function ProbeDown() {
      down = useServerDown();
      return null;
    }
    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(<ProbeDown />);
    });
    await act(async () => {
      setActiveServer(apiA as never, probeA);
    });
    const apiB = makeApi(true);
    const probeB = jest.fn(() => Promise.resolve(true));
    await act(async () => {
      setActiveServer(apiB as never, probeB);
    });
    await act(async () => {
      pending.reject(networkError);
    });
    await flush();
    expect(down).toBe(false);
    act(() => tree.unmount());
  });
});

describe('modo sin conexión', () => {
  it('el ajuste automático está activado por defecto y no toca el modo manual', async () => {
    expect(await getAutoOfflineMode()).toBe(true);
    expect(await getOfflineMode()).toBe(false);
    await setAutoOfflineMode(false);
    expect(await getAutoOfflineMode()).toBe(false);
    expect(mockStore.has('bunker616.offlineMode')).toBe(false);
    expect(mockStore.get('bunker616.autoOfflineMode')).toBe('false');
    await setOfflineMode(true);
    expect(mockStore.get('bunker616.autoOfflineMode')).toBe('false');
  });

  it('sin red y con el ajuste activado pasa sola al modo sin conexión', async () => {
    const api = makeApi(false);
    const tree = await renderOffline();
    expect(state).toEqual({ offline: false, manual: false, auto: true });

    await makeServerDown(api);
    expect(state).toEqual({ offline: true, manual: false, auto: true });
    // El modo automático no escribe el modo manual.
    expect(mockStore.has('bunker616.offlineMode')).toBe(false);
    act(() => tree.unmount());
  });

  it('el modo manual manda y no se desactiva solo al volver el servidor', async () => {
    mockStore.set('bunker616.offlineMode', 'true');
    const api = makeApi(false);
    const tree = await renderOffline();
    expect(state).toEqual({ offline: true, manual: true, auto: true });

    await makeServerDown(api);
    await act(async () => {
      reportQueryResult(null);
    });
    expect(state).toEqual({ offline: true, manual: true, auto: true });
    expect(mockStore.get('bunker616.offlineMode')).toBe('true');
    act(() => tree.unmount());
  });

  it('al volver el servidor sale del modo automático; si el manual sigue activo, no', async () => {
    const api = makeApi(false);
    const tree = await renderOffline();
    await makeServerDown(api);
    expect(state.offline).toBe(true);

    await act(async () => {
      reportQueryResult(null);
    });
    expect(state).toEqual({ offline: false, manual: false, auto: true });

    await makeServerDown(api);
    await act(async () => {
      await setOfflineMode(true);
    });
    expect(state).toEqual({ offline: true, manual: true, auto: true });
    await act(async () => {
      await setOfflineMode(false);
    });
    expect(state).toEqual({ offline: true, manual: false, auto: true });
    act(() => tree.unmount());
  });

  it('con el ajuste automático apagado se comporta como antes', async () => {
    mockStore.set('bunker616.autoOfflineMode', 'false');
    const api = makeApi(false);
    const tree = await renderOffline();
    expect(state).toEqual({ offline: false, manual: false, auto: false });

    await makeServerDown(api);
    expect(state).toEqual({ offline: false, manual: false, auto: false });

    await act(async () => {
      await setOfflineMode(true);
    });
    expect(state).toEqual({ offline: true, manual: true, auto: false });
    await act(async () => {
      await setOfflineMode(false);
    });
    expect(state).toEqual({ offline: false, manual: false, auto: false });
    act(() => tree.unmount());
  });
});
