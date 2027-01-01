import React from 'react';
import renderer, { act } from 'react-test-renderer';

const mockStore = new Map<string, string>();
let storedProfiles: unknown[] = [];

const mockKeychain = {
  getGenericPassword: jest.fn(async () =>
    storedProfiles.length
      ? { username: 'bunker616', password: JSON.stringify(storedProfiles) }
      : false,
  ),
  setGenericPassword: jest.fn(async (_user: string, password: string) => {
    storedProfiles = JSON.parse(password);
  }),
  resetGenericPassword: jest.fn(async () => {
    storedProfiles = [];
  }),
};

jest.mock('react-native-keychain', () => ({
  getGenericPassword: (...args: unknown[]) => mockKeychain.getGenericPassword(...(args as [])),
  setGenericPassword: (...args: unknown[]) =>
    mockKeychain.setGenericPassword(...(args as [string, string])),
  resetGenericPassword: (...args: unknown[]) =>
    mockKeychain.resetGenericPassword(...(args as [])),
}));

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

jest.mock('../src/shared/api/client', () => ({
  createApiClient: jest.fn((creds: { baseUrl: string }) => ({
    defaults: { baseURL: creds.baseUrl },
    credentials: creds,
  })),
  normalizeBaseUrl: (url: string) => url.trim().replace(/\/+$/, ''),
}));

const mockChooseServerAddress = jest.fn();
const mockCheckKomgaHealth = jest.fn((..._args: unknown[]) => Promise.resolve(true));

jest.mock('../src/features/network/serverAddress', () => ({
  chooseServerAddress: (...args: unknown[]) => mockChooseServerAddress(...args),
  checkKomgaHealth: (...args: unknown[]) => mockCheckKomgaHealth(...args),
  sameBaseUrl: (a: string, b: string) =>
    a.trim().replace(/\/+$/, '') === b.trim().replace(/\/+$/, ''),
}));

const mockReportServerUnreachable = jest.fn();
jest.mock('../src/features/network/serverStatus', () => ({
  checkServerReachable: jest.fn(() => Promise.resolve(true)),
  reportServerUnreachable: (...args: unknown[]) => mockReportServerUnreachable(...args),
}));

const mockGetCurrentUser = jest.fn();
jest.mock('../src/shared/api/komga', () => ({
  getCurrentUser: (...args: unknown[]) => mockGetCurrentUser(...args),
}));

import { AuthProvider, useAuth } from '../src/features/auth/AuthContext';
import type { ServerProfile, UserInfo } from '../src/shared/types/komga';

const PROFILE_A: ServerProfile = {
  id: 'srv-a',
  baseUrl: 'https://a.example.test',
  altBaseUrl: 'http://192.168.1.20:25600',
  authType: 'basic',
  email: 'lector@example.test',
  password: 'secreta',
  accountUserId: 'usuario-1',
};

const PROFILE_B: ServerProfile = {
  id: 'srv-b',
  baseUrl: 'https://b.example.test',
  authType: 'apiKey',
  apiKey: 'clave-b',
  accountUserId: 'usuario-2',
};

const PROFILE_B_ALT: ServerProfile = {
  ...PROFILE_B,
  altBaseUrl: 'http://192.168.1.21:25600',
};

const USER: UserInfo = { id: 'usuario-1', email: 'lector@example.test', roles: ['USER'] };

let auth: ReturnType<typeof useAuth>;

function Probe() {
  auth = useAuth();
  return null;
}

async function flush() {
  await act(async () => {
    await new Promise<void>(resolve => setTimeout(resolve, 0));
  });
}

async function renderAuth() {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <AuthProvider>
        <Probe />
      </AuthProvider>,
    );
  });
  await flush();
  return tree;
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
  mockStore.clear();
  storedProfiles = [];
  mockKeychain.getGenericPassword.mockClear();
  mockKeychain.setGenericPassword.mockClear();
  mockKeychain.resetGenericPassword.mockClear();
  mockChooseServerAddress.mockReset().mockResolvedValue({ reachable: true, selectedUrl: null });
  mockCheckKomgaHealth.mockReset().mockResolvedValue(true);
  mockReportServerUnreachable.mockClear();
  mockGetCurrentUser.mockReset();
  auth = undefined as unknown as ReturnType<typeof useAuth>;
});

describe('AuthProvider con dirección alternativa', () => {
  it('al arrancar usa la dirección que responde pero el perfil guardado conserva las dos originales', async () => {
    storedProfiles = [PROFILE_A];
    mockStore.set('bunker616.activeServerId', PROFILE_A.id);
    mockChooseServerAddress.mockResolvedValueOnce({
      reachable: true,
      selectedUrl: PROFILE_A.altBaseUrl,
    });
    const tree = await renderAuth();

    expect(auth.activeServer?.baseUrl).toBe(PROFILE_A.altBaseUrl);
    expect(auth.credentials?.baseUrl).toBe(PROFILE_A.altBaseUrl);
    expect(auth.servers[0].baseUrl).toBe(PROFILE_A.baseUrl);
    expect(auth.servers[0].altBaseUrl).toBe(PROFILE_A.altBaseUrl);
    const { createApiClient } = require('../src/shared/api/client');
    const lastCreds = createApiClient.mock.calls[createApiClient.mock.calls.length - 1][0];
    expect(lastCreds.baseUrl).toBe(PROFILE_A.altBaseUrl);
    act(() => tree.unmount());
  });

  it('una respuesta tardía del sondeo no pisa el servidor que se acaba de elegir', async () => {
    storedProfiles = [PROFILE_A, PROFILE_B];
    mockStore.set('bunker616.activeServerId', PROFILE_A.id);
    const tree = await renderAuth();
    expect(auth.status).toBe('signedIn');
    expect(auth.activeServer?.baseUrl).toBe(PROFILE_A.baseUrl);

    const pending = deferred<{ reachable: boolean; selectedUrl: string | null }>();
    mockChooseServerAddress.mockReturnValueOnce(pending.promise);
    const probing = auth.probeServer();

    await act(async () => {
      await auth.switchServer(PROFILE_B.id);
    });
    expect(auth.activeServer?.id).toBe(PROFILE_B.id);

    await act(async () => {
      pending.resolve({ reachable: true, selectedUrl: PROFILE_A.altBaseUrl! });
      await probing;
    });

    expect(auth.activeServer?.id).toBe(PROFILE_B.id);
    expect(auth.activeServer?.baseUrl).toBe(PROFILE_B.baseUrl);
    act(() => tree.unmount());
  });

  it('al quitar el activo elige la dirección del servidor de reserva con initialUrlFor', async () => {
    storedProfiles = [PROFILE_A, PROFILE_B_ALT];
    mockStore.set('bunker616.activeServerId', PROFILE_A.id);
    const tree = await renderAuth();
    mockChooseServerAddress.mockResolvedValueOnce({
      reachable: true,
      selectedUrl: PROFILE_B_ALT.altBaseUrl,
    });

    await act(async () => {
      await auth.removeServer(PROFILE_A.id);
    });

    expect(mockChooseServerAddress).toHaveBeenLastCalledWith(
      PROFILE_B_ALT,
      PROFILE_B_ALT.baseUrl,
    );
    expect(storedProfiles).toEqual([PROFILE_B_ALT]);
    expect(auth.activeServer?.id).toBe(PROFILE_B_ALT.id);
    expect(auth.activeServer?.baseUrl).toBe(PROFILE_B_ALT.altBaseUrl);
    expect(auth.activeServer?.altBaseUrl).toBe(PROFILE_B_ALT.altBaseUrl);
    expect(mockStore.get('bunker616.activeServerId')).toBe(PROFILE_B_ALT.id);
    act(() => tree.unmount());
  });

  it('una respuesta tardía al elegir la dirección de reserva no pisa el servidor activo', async () => {
    storedProfiles = [PROFILE_A, PROFILE_B_ALT];
    mockStore.set('bunker616.activeServerId', PROFILE_A.id);
    const tree = await renderAuth();

    const pending = deferred<{ reachable: boolean; selectedUrl: string | null }>();
    mockChooseServerAddress.mockReturnValueOnce(pending.promise);
    let removal!: Promise<void>;
    await act(async () => {
      removal = auth.removeServer(PROFILE_A.id);
    });
    await flush();
    expect(mockChooseServerAddress).toHaveBeenCalledWith(PROFILE_B_ALT, PROFILE_B_ALT.baseUrl);

    mockChooseServerAddress.mockResolvedValueOnce({
      reachable: true,
      selectedUrl: PROFILE_B_ALT.baseUrl,
    });
    await act(async () => {
      await auth.switchServer(PROFILE_B_ALT.id);
    });
    expect(auth.activeServer?.id).toBe(PROFILE_B_ALT.id);
    expect(auth.activeServer?.baseUrl).toBe(PROFILE_B_ALT.baseUrl);

    await act(async () => {
      pending.resolve({ reachable: true, selectedUrl: PROFILE_B_ALT.altBaseUrl! });
      await removal;
    });
    expect(auth.activeServer?.id).toBe(PROFILE_B_ALT.id);
    expect(auth.activeServer?.baseUrl).toBe(PROFILE_B_ALT.baseUrl);
    act(() => tree.unmount());
  });

  it('una respuesta tardía no revive el servidor después de quitarlo', async () => {
    storedProfiles = [PROFILE_A];
    mockStore.set('bunker616.activeServerId', PROFILE_A.id);
    const tree = await renderAuth();

    const pending = deferred<{ reachable: boolean; selectedUrl: string | null }>();
    mockChooseServerAddress.mockReturnValueOnce(pending.promise);
    const probing = auth.probeServer();

    await act(async () => {
      await auth.removeServer(PROFILE_A.id);
    });
    expect(auth.status).toBe('signedOut');
    expect(auth.activeServer).toBeNull();

    await act(async () => {
      pending.resolve({ reachable: true, selectedUrl: PROFILE_A.altBaseUrl! });
      await probing;
    });

    expect(auth.status).toBe('signedOut');
    expect(auth.activeServer).toBeNull();
    act(() => tree.unmount());
  });

  it('al añadir con alternativa guarda las dos direcciones y el usuario comprobado', async () => {
    mockGetCurrentUser.mockResolvedValue(USER);
    const tree = await renderAuth();
    expect(auth.status).toBe('signedOut');

    await act(async () => {
      await auth.addServer({
        baseUrl: ' https://a.example.test ',
        altBaseUrl: ' http://192.168.1.20:25600 ',
        authType: 'basic',
        email: 'lector@example.test',
        password: 'secreta',
      });
    });

    expect(auth.status).toBe('signedIn');
    expect(mockGetCurrentUser).toHaveBeenCalledTimes(2);
    const saved = storedProfiles[0] as ServerProfile;
    expect(saved.baseUrl).toBe('https://a.example.test');
    expect(saved.altBaseUrl).toBe('http://192.168.1.20:25600');
    expect(saved.accountUserId).toBe('usuario-1');
    expect(auth.activeServer?.baseUrl).toBe('https://a.example.test');
    expect(auth.activeServer?.altBaseUrl).toBe('http://192.168.1.20:25600');
    expect(mockStore.get('bunker616.activeServerId')).toBe(saved.id);
    act(() => tree.unmount());
  });

  it('al añadir con alternativa comprueba la salud de las dos antes de pedir usuario y no guarda si falla', async () => {
    mockCheckKomgaHealth
      .mockResolvedValueOnce(true)
      .mockResolvedValueOnce(false);
    const tree = await renderAuth();

    await act(async () => {
      await expect(
        auth.addServer({
          baseUrl: 'https://a.example.test',
          altBaseUrl: 'http://192.168.1.20:25600',
          authType: 'basic',
          email: 'lector@example.test',
          password: 'secreta',
        }),
      ).rejects.toThrow('La dirección alternativa no responde o no parece un servidor Komga');
    });

    expect(mockCheckKomgaHealth).toHaveBeenCalledTimes(2);
    expect(mockGetCurrentUser).not.toHaveBeenCalled();
    expect(storedProfiles).toEqual([]);
    expect(auth.servers).toEqual([]);
    act(() => tree.unmount());
  });

  it('si la alternativa es de otro usuario no guarda ni activa nada', async () => {
    mockGetCurrentUser
      .mockResolvedValueOnce(USER)
      .mockResolvedValueOnce({ ...USER, id: 'otro-usuario' });
    const tree = await renderAuth();

    await act(async () => {
      await expect(
        auth.addServer({
          baseUrl: 'https://a.example.test',
          altBaseUrl: 'http://192.168.1.20:25600',
          authType: 'apiKey',
          apiKey: 'clave-secreta',
        }),
      ).rejects.toThrow('no es del mismo servidor o usuario que la principal');
    });

    expect(storedProfiles).toEqual([]);
    expect(auth.servers).toEqual([]);
    expect(auth.status).toBe('signedOut');
    expect(mockStore.has('bunker616.activeServerId')).toBe(false);
    act(() => tree.unmount());
  });

  it('al editar una dirección alternativa se guarda sin cambiar el id y el activo vuelve a la principal', async () => {
    storedProfiles = [PROFILE_A];
    mockStore.set('bunker616.activeServerId', PROFILE_A.id);
    const tree = await renderAuth();
    mockGetCurrentUser.mockResolvedValue(USER);

    await act(async () => {
      await auth.updateServer(PROFILE_A.id, {
        baseUrl: 'https://a.example.test',
        altBaseUrl: 'http://192.168.1.30:25600',
        authType: 'basic',
        email: 'lector@example.test',
        password: 'nueva',
      });
    });

    expect(mockGetCurrentUser).toHaveBeenCalledTimes(2);
    const saved = storedProfiles[0] as ServerProfile;
    expect(saved.id).toBe(PROFILE_A.id);
    expect(saved.baseUrl).toBe('https://a.example.test');
    expect(saved.altBaseUrl).toBe('http://192.168.1.30:25600');
    expect(auth.servers).toHaveLength(1);
    expect(auth.activeServer?.id).toBe(PROFILE_A.id);

    mockGetCurrentUser.mockResolvedValueOnce(USER);
    await act(async () => {
      await auth.updateServer(PROFILE_A.id, {
        baseUrl: 'https://a.example.test',
        authType: 'basic',
        email: 'lector@example.test',
        password: 'nueva',
      });
    });
    const withoutAlt = storedProfiles[0] as ServerProfile;
    expect(withoutAlt.altBaseUrl).toBeUndefined();
    act(() => tree.unmount());
  });

  it('un 401 de un aparato que no es Komga no caduca la sesión y lanza el sondeo', async () => {
    storedProfiles = [PROFILE_A];
    mockStore.set('bunker616.activeServerId', PROFILE_A.id);
    const tree = await renderAuth();
    mockCheckKomgaHealth.mockResolvedValueOnce(false);
    const choose = deferred<{ reachable: boolean; selectedUrl: string | null }>();
    mockChooseServerAddress.mockReturnValueOnce(choose.promise);

    // El interceptor de 401 lo llama el cliente real; aquí se comprueba el
    // manejador que AuthContext le pasa al crear la API.
    const { createApiClient } = require('../src/shared/api/client');
    const lastCall = createApiClient.mock.calls[createApiClient.mock.calls.length - 1];
    const onUnauthorized = lastCall[1] as () => void;
    await act(async () => {
      onUnauthorized();
      await Promise.resolve();
    });
    await flush();
    expect(mockCheckKomgaHealth).toHaveBeenCalledWith(PROFILE_A.baseUrl);
    expect(mockChooseServerAddress).toHaveBeenCalled();
    expect(auth.sessionExpired).toBe(false);
    act(() => {
      choose.resolve({ reachable: true, selectedUrl: PROFILE_A.altBaseUrl! });
    });
    await flush();
    expect(mockReportServerUnreachable).not.toHaveBeenCalled();
    act(() => tree.unmount());
  });

  it('si el 401 viene de un aparato ajeno y no responde ninguna dirección, marca el servidor caído', async () => {
    storedProfiles = [PROFILE_A];
    mockStore.set('bunker616.activeServerId', PROFILE_A.id);
    const tree = await renderAuth();
    mockCheckKomgaHealth.mockResolvedValueOnce(false);
    mockChooseServerAddress.mockResolvedValueOnce({ reachable: false, selectedUrl: null });

    const { createApiClient } = require('../src/shared/api/client');
    const lastCall = createApiClient.mock.calls[createApiClient.mock.calls.length - 1];
    const onUnauthorized = lastCall[1] as () => void;
    await act(async () => {
      onUnauthorized();
      await Promise.resolve();
    });
    await flush();
    expect(auth.sessionExpired).toBe(false);
    expect(mockReportServerUnreachable).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  });
});
