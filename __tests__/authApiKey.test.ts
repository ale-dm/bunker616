const mockKeychain = {
  getGenericPassword: jest.fn(),
  setGenericPassword: jest.fn(),
  resetGenericPassword: jest.fn(),
};

jest.mock('react-native-keychain', () => ({
  getGenericPassword: (...args: unknown[]) => mockKeychain.getGenericPassword(...args),
  setGenericPassword: (...args: unknown[]) => mockKeychain.setGenericPassword(...args),
  resetGenericPassword: (...args: unknown[]) => mockKeychain.resetGenericPassword(...args),
}));

import {
  createApiClient,
  getAuthHeaders,
} from '../src/shared/api/client';
import { encodeBase64 } from '../src/shared/utils/base64';
import {
  readStoredServers,
  writeStoredServers,
} from '../src/features/auth/serverStorage';
import {
  getLoginErrorMessage,
  getServerAccountLabel,
  normalizeApiKey,
} from '../src/features/auth/credentials';
import type { ServerProfile } from '../src/shared/types/komga';

const OLD_PROFILE: ServerProfile = {
  id: 'old-1',
  baseUrl: 'https://komga.example.test',
  email: 'lector@example.test',
  password: 'secreta',
};

const API_KEY_PROFILE: ServerProfile = {
  id: 'key-1',
  baseUrl: 'https://komga.example.test',
  authType: 'apiKey',
  apiKey: 'clave-de-prueba',
};

beforeEach(() => {
  mockKeychain.getGenericPassword.mockReset();
  mockKeychain.setGenericPassword.mockReset();
  mockKeychain.resetGenericPassword.mockReset();
});

describe('perfiles guardados', () => {
  it('lee los servidores antiguos sin authType tal cual', async () => {
    mockKeychain.getGenericPassword.mockResolvedValueOnce({
      username: 'bunker616',
      password: JSON.stringify([OLD_PROFILE]),
    });
    expect(await readStoredServers()).toEqual([OLD_PROFILE]);
    expect(mockKeychain.getGenericPassword).toHaveBeenCalledWith({
      service: 'bunker616.servers',
    });
  });

  it('lee servidores con clave y tolera datos dañados o sin nada', async () => {
    mockKeychain.getGenericPassword.mockResolvedValueOnce({
      username: 'bunker616',
      password: JSON.stringify([OLD_PROFILE, API_KEY_PROFILE]),
    });
    expect(await readStoredServers()).toEqual([OLD_PROFILE, API_KEY_PROFILE]);

    mockKeychain.getGenericPassword.mockResolvedValueOnce({
      username: 'bunker616',
      password: '{roto',
    });
    expect(await readStoredServers()).toEqual([]);

    mockKeychain.getGenericPassword.mockResolvedValueOnce(false);
    expect(await readStoredServers()).toEqual([]);
  });

  it('guarda los perfiles juntos en el Keychain', async () => {
    await writeStoredServers([API_KEY_PROFILE]);
    expect(mockKeychain.setGenericPassword).toHaveBeenCalledWith(
      'bunker616',
      JSON.stringify([API_KEY_PROFILE]),
      { service: 'bunker616.servers' },
    );
  });

  it('lee y guarda la dirección alternativa sin cambiar los perfiles ya guardados', async () => {
    const WITH_ALT: ServerProfile = {
      ...API_KEY_PROFILE,
      id: 'alt-1',
      altBaseUrl: 'http://192.168.1.20:25600',
      accountEmail: 'cuenta@example.test',
      accountUserId: 'usuario-1',
    };
    mockKeychain.getGenericPassword.mockResolvedValueOnce({
      username: 'bunker616',
      password: JSON.stringify([OLD_PROFILE, WITH_ALT]),
    });
    const stored = await readStoredServers();
    expect(stored).toEqual([OLD_PROFILE, WITH_ALT]);
    expect(stored[0].altBaseUrl).toBeUndefined();
    expect(stored[0].accountUserId).toBeUndefined();

    await writeStoredServers(stored);
    expect(mockKeychain.setGenericPassword).toHaveBeenCalledWith(
      'bunker616',
      JSON.stringify([OLD_PROFILE, WITH_ALT]),
      { service: 'bunker616.servers' },
    );
  });
});

describe('cabeceras de autenticación', () => {
  it('un perfil antiguo sin authType sigue usando Authorization Basic', () => {
    const headers = getAuthHeaders(OLD_PROFILE);
    expect(headers).toEqual({
      Authorization: `Basic ${encodeBase64('lector@example.test:secreta')}`,
    });
    expect(headers['X-API-Key']).toBeUndefined();
  });

  it('un perfil con clave usa solo X-API-Key y nunca Authorization', () => {
    const headers = getAuthHeaders(API_KEY_PROFILE);
    expect(headers).toEqual({ 'X-API-Key': 'clave-de-prueba' });
    expect(headers.Authorization).toBeUndefined();
  });

  it('el cliente axios manda la cabecera correcta en cada forma de entrar', () => {
    const basic = createApiClient(OLD_PROFILE);
    expect(basic.defaults.headers.Authorization).toBe(
      `Basic ${encodeBase64('lector@example.test:secreta')}`,
    );
    expect(basic.defaults.headers['X-API-Key']).toBeUndefined();

    const apiKey = createApiClient(API_KEY_PROFILE);
    expect(apiKey.defaults.headers['X-API-Key']).toBe('clave-de-prueba');
    expect(apiKey.defaults.headers.Authorization).toBeUndefined();
  });
});

describe('clave de API en el formulario', () => {
  it('quita espacios y saltos de línea al pegar', () => {
    expect(normalizeApiKey('  abc\n123  ')).toBe('abc123');
    expect(normalizeApiKey('a b\tc\r\nd')).toBe('abcd');
    expect(normalizeApiKey('   \n ')).toBe('');
  });

  it('identifica los perfiles con correo de Komga o con «Clave de API»', () => {
    expect(getServerAccountLabel(OLD_PROFILE)).toBe('lector@example.test');
    expect(getServerAccountLabel({ ...API_KEY_PROFILE, accountEmail: 'cuenta@example.test' })).toBe(
      'cuenta@example.test · Clave de API',
    );
    expect(getServerAccountLabel(API_KEY_PROFILE)).toBe('Clave de API');
  });

  it('explica una clave rechazada sin incluir la clave ni las cabeceras', () => {
    const error = {
      response: { status: 401 },
      config: { headers: { 'X-API-Key': 'clave-super-secreta' } },
      message: 'Request failed with status code 401',
    };
    const message = getLoginErrorMessage(error, 'apiKey');
    expect(message).toContain('Clave de API rechazada');
    expect(message).toContain('1.20');
    expect(message).not.toContain('clave-super-secreta');
    expect(message).not.toContain('X-API-Key');
    expect(message).not.toContain('Authorization');
    expect(getLoginErrorMessage({ response: { status: 403 } }, 'apiKey')).toContain(
      'Clave de API rechazada',
    );
  });

  it('distingue el 401 de usuario y contraseña, la red y los errores del servidor', () => {
    expect(getLoginErrorMessage({ response: { status: 401 } }, 'basic')).toBe(
      'Usuario o contraseña incorrectos.',
    );
    expect(
      getLoginErrorMessage({ message: 'Network Error' }, 'apiKey'),
    ).toContain('No se pudo conectar');
    expect(
      getLoginErrorMessage({ response: { status: 500 }, message: 'Authorization Basic x' }, 'basic'),
    ).toBe('El servidor respondió con un error. Inténtalo de nuevo.');
  });
});
