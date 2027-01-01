const mockKeychain = {
  getGenericPassword: jest.fn(),
  setGenericPassword: jest.fn(),
  resetGenericPassword: jest.fn(),
};
const mockGetCurrentUser = jest.fn();

jest.mock('react-native-keychain', () => ({
  getGenericPassword: (...args: unknown[]) => mockKeychain.getGenericPassword(...args),
  setGenericPassword: (...args: unknown[]) => mockKeychain.setGenericPassword(...args),
  resetGenericPassword: (...args: unknown[]) => mockKeychain.resetGenericPassword(...args),
}));

jest.mock('../src/shared/api/komga', () => ({
  getCurrentUser: (...args: unknown[]) => mockGetCurrentUser(...args),
}));

import axios from 'axios';
import {
  getLoginErrorMessage,
  ServerAddressError,
} from '../src/features/auth/credentials';
import {
  prepareAlternativeUrl,
  validateServerForSave,
} from '../src/features/auth/serverValidation';
import {
  checkKomgaHealth,
  checkServerIdentity,
  chooseServerAddress,
  getServerAddresses,
  KOMGA_HEALTH_PATH,
} from '../src/features/network/serverAddress';
import type { ServerIdentityResult } from '../src/features/network/serverAddress';
import type { ServerCredentials, ServerProfile, UserInfo } from '../src/shared/types/komga';

const BASIC: ServerCredentials = {
  baseUrl: ' https://casa.example.test ',
  authType: 'basic',
  email: 'lector@example.test',
  password: 'secreta',
};

const API_KEY: ServerCredentials = {
  baseUrl: 'https://casa.example.test',
  authType: 'apiKey',
  apiKey: 'clave-secreta',
};

const ALT = 'http://192.168.1.20:25600';
const USER: UserInfo = { id: 'usuario-1', email: 'lector@example.test', roles: ['USER'] };

const PROFILE: ServerProfile = {
  id: 'srv-1',
  baseUrl: 'https://fuera.example.test',
  altBaseUrl: ALT,
  authType: 'basic',
  email: 'lector@example.test',
  password: 'secreta',
  accountUserId: 'usuario-1',
};

beforeEach(() => {
  mockKeychain.getGenericPassword.mockReset();
  mockKeychain.setGenericPassword.mockReset();
  mockKeychain.resetGenericPassword.mockReset();
  mockGetCurrentUser.mockReset();
});

describe('validación de la dirección alternativa al guardar', () => {
  it('vacía o ausente no es alternativa', () => {
    expect(prepareAlternativeUrl('https://casa.example.test', undefined)).toBeUndefined();
    expect(prepareAlternativeUrl('https://casa.example.test', '   ')).toBeUndefined();
    expect(prepareAlternativeUrl('https://casa.example.test', ` ${ALT} `)).toBe(ALT);
  });

  it('rechaza que la alternativa sea igual a la principal', () => {
    expect(() =>
      prepareAlternativeUrl('https://casa.example.test/', ' https://casa.example.test '),
    ).toThrow(ServerAddressError);
    expect(() =>
      prepareAlternativeUrl('https://casa.example.test', 'https://casa.example.test/'),
    ).toThrow('La dirección alternativa es igual a la principal.');
  });

  it('sin alternativa hace una sola comprobación y se comporta como antes', async () => {
    const fetchUser = jest.fn().mockResolvedValue(USER);
    const result = await validateServerForSave(BASIC, fetchUser);
    expect(fetchUser).toHaveBeenCalledTimes(1);
    expect(fetchUser.mock.calls[0][1]).toBe('https://casa.example.test');
    expect(result.credentials.baseUrl).toBe('https://casa.example.test');
    expect(result.credentials).not.toHaveProperty('altBaseUrl');
    expect(result.accountEmail).toBe('lector@example.test');
    expect(result.accountUserId).toBe('usuario-1');
  });

  it('propaga el error original sin alternativa para conservar su mensaje', async () => {
    const error = { response: { status: 401 } };
    const fetchUser = jest.fn().mockRejectedValue(error);
    await expect(validateServerForSave(BASIC, fetchUser)).rejects.toBe(error);
    expect(getLoginErrorMessage(error, 'basic')).toBe('Usuario o contraseña incorrectos.');
  });

  it('con alternativa comprueba las dos y exige el mismo usuario', async () => {
    const fetchUser = jest
      .fn()
      .mockResolvedValueOnce(USER)
      .mockResolvedValueOnce({ ...USER, email: 'otra@example.test' });
    const result = await validateServerForSave(
      { ...API_KEY, altBaseUrl: ` ${ALT} ` },
      fetchUser,
    );
    expect(fetchUser).toHaveBeenCalledTimes(2);
    expect(fetchUser.mock.calls[0][1]).toBe('https://casa.example.test');
    expect(fetchUser.mock.calls[1][1]).toBe(ALT);
    expect(result.credentials.altBaseUrl).toBe(ALT);
    expect(result.accountUserId).toBe('usuario-1');
    expect(result.accountEmail).toBe('lector@example.test');
  });

  it('si la alternativa no responde no guarda y dice cuál y por qué, sin credenciales', async () => {
    const fetchUser = jest
      .fn()
      .mockResolvedValueOnce(USER)
      .mockRejectedValueOnce({ message: 'Network Error' });
    await expect(
      validateServerForSave(
        { ...API_KEY, altBaseUrl: ALT, apiKey: 'clave-super-secreta' },
        fetchUser,
      ),
    ).rejects.toThrow('Dirección alternativa: No se pudo conectar con el servidor');
    try {
      const fetch = jest.fn().mockRejectedValueOnce({ message: 'Network Error' });
      await validateServerForSave({ ...BASIC, altBaseUrl: ALT }, fetch);
    } catch (error) {
      const message = (error as Error).message;
      expect(message).toContain('Dirección principal');
      expect(message).not.toContain('secreta');
    }
  });

  it('si la principal falla dice que es la principal', async () => {
    const fetchUser = jest.fn().mockRejectedValueOnce({ response: { status: 401 } });
    await expect(
      validateServerForSave({ ...BASIC, altBaseUrl: ALT }, fetchUser),
    ).rejects.toThrow('Dirección principal: Usuario o contraseña incorrectos.');
    expect(fetchUser).toHaveBeenCalledTimes(1);
  });

  it('rechaza direcciones de otro usuario o servidor y direcciones que no son Komga', async () => {
    const fetchDifferent = jest
      .fn()
      .mockResolvedValueOnce(USER)
      .mockResolvedValueOnce({ ...USER, id: 'otro-usuario' });
    await expect(
      validateServerForSave({ ...BASIC, altBaseUrl: ALT }, fetchDifferent),
    ).rejects.toThrow('no es del mismo servidor o usuario que la principal');

    const fetchNoId = jest
      .fn()
      .mockResolvedValueOnce(USER)
      .mockResolvedValueOnce({ email: 'sin-id@example.test' });
    await expect(
      validateServerForSave({ ...BASIC, altBaseUrl: ALT }, fetchNoId),
    ).rejects.toThrow('La dirección alternativa no parece un servidor Komga');

    const fetchNoPrimaryId = jest.fn().mockResolvedValueOnce({ email: 'sin-id@example.test' });
    await expect(
      validateServerForSave({ ...BASIC, altBaseUrl: ALT }, fetchNoPrimaryId),
    ).rejects.toThrow('La dirección principal no parece un servidor Komga');
  });

  it('el mensaje preparado de direcciones no lleva credenciales', () => {
    const error = new ServerAddressError('La dirección alternativa es igual a la principal.');
    expect(getLoginErrorMessage(error, 'apiKey')).toBe(
      'La dirección alternativa es igual a la principal.',
    );
  });
});

describe('elección de dirección en marcha', () => {
  it('acepta dos direcciones distintas y una sola si son iguales', () => {
    expect(getServerAddresses(PROFILE)).toEqual(['https://fuera.example.test', ALT]);
    expect(
      getServerAddresses({ ...PROFILE, altBaseUrl: 'https://fuera.example.test/' }),
    ).toEqual(['https://fuera.example.test']);
    expect(getServerAddresses({ ...PROFILE, baseUrl: ' https://fuera.example.test ' })).toEqual([
      'https://fuera.example.test',
      ALT,
    ]);
  });

  it('con las dos disponibles gana la principal', async () => {
    const health = jest.fn().mockResolvedValue(true);
    const identity = jest.fn().mockResolvedValue({ status: 'ok', userId: 'usuario-1' });
    const choice = await chooseServerAddress(PROFILE, 'https://fuera.example.test', {
      health,
      identity,
    });
    expect(choice).toEqual({ reachable: true, selectedUrl: 'https://fuera.example.test' });
    expect(health).toHaveBeenCalledTimes(2);
    expect(identity).toHaveBeenCalledTimes(1);
    expect(identity).toHaveBeenCalledWith('https://fuera.example.test');
  });

  it('si la principal no responde usa la alternativa sin mandarle credenciales antes de ver Komga', async () => {
    const health = jest
      .fn()
      .mockImplementation((url: string) => Promise.resolve(url === ALT));
    const identity = jest.fn().mockResolvedValue({ status: 'ok', userId: 'usuario-1' });
    const choice = await chooseServerAddress(PROFILE, 'https://fuera.example.test', {
      health,
      identity,
    });
    expect(choice).toEqual({ reachable: true, selectedUrl: ALT });
    expect(identity).toHaveBeenCalledTimes(1);
    expect(identity).toHaveBeenCalledWith(ALT);
  });

  it('no manda credenciales a una dirección que no tiene Komga ni si las dos caen', async () => {
    const health = jest.fn().mockResolvedValue(false);
    const identity = jest.fn().mockResolvedValue({ status: 'ok', userId: 'usuario-1' });
    const choice = await chooseServerAddress(PROFILE, 'https://fuera.example.test', {
      health,
      identity,
    });
    expect(choice).toEqual({ reachable: false, selectedUrl: null });
    expect(identity).not.toHaveBeenCalled();
  });

  it('un 401 o un usuario distinto en una dirección ajena no elige esa dirección ni la da por caducada', async () => {
    const health = jest.fn().mockResolvedValue(true);
    const identity = jest.fn((url: string): Promise<ServerIdentityResult> =>
      Promise.resolve(
        url === 'https://fuera.example.test'
          ? { status: 'unauthorized' }
          : { status: 'ok', userId: 'usuario-1' },
      ),
    );
    const choice = await chooseServerAddress(PROFILE, ALT, { health, identity });
    expect(choice).toEqual({ reachable: true, selectedUrl: ALT });

    const foreignOnly = jest.fn().mockResolvedValue({ status: 'unauthorized' });
    const healthOnlyPrimary = jest
      .fn()
      .mockImplementation((url: string) => Promise.resolve(url === 'https://fuera.example.test'));
    const deadCurrent = await chooseServerAddress(PROFILE, ALT, {
      health: healthOnlyPrimary,
      identity: foreignOnly,
    });
    expect(deadCurrent).toEqual({ reachable: false, selectedUrl: null });
    expect(foreignOnly).toHaveBeenCalledWith('https://fuera.example.test');

    const mismatch = jest
      .fn()
      .mockResolvedValueOnce({ status: 'mismatch' })
      .mockResolvedValueOnce({ status: 'ok', userId: 'usuario-1' });
    const choiceMismatch = await chooseServerAddress(PROFILE, 'https://fuera.example.test', {
      health,
      identity: mismatch,
    });
    expect(choiceMismatch).toEqual({ reachable: true, selectedUrl: ALT });
  });

  it('conserva la dirección actual si es un Komga que rechaza la sesión', async () => {
    const health = jest
      .fn()
      .mockImplementation((url: string) => Promise.resolve(url === 'https://fuera.example.test'));
    const identity = jest.fn().mockResolvedValue({ status: 'unauthorized' });
    const choice = await chooseServerAddress(PROFILE, 'https://fuera.example.test', {
      health,
      identity,
    });
    expect(choice).toEqual({ reachable: true, selectedUrl: null });
  });

  it('la salud de Komga se comprueba sin ninguna cabecera de credenciales', async () => {
    const getSpy = jest
      .spyOn(axios, 'get')
      .mockResolvedValueOnce({ status: 200, data: { status: 'UP' } });
    expect(await checkKomgaHealth('https://casa.example.test/')).toBe(true);
    expect(getSpy).toHaveBeenCalledWith(
      `https://casa.example.test${KOMGA_HEALTH_PATH}`,
      expect.any(Object),
    );
    const config = getSpy.mock.calls[0][1] as { headers?: Record<string, string> };
    expect(config.headers).toEqual({ Accept: 'application/json' });
    expect(config.headers?.Authorization).toBeUndefined();
    expect(config.headers?.['X-API-Key']).toBeUndefined();

    getSpy.mockResolvedValueOnce({ status: 200, data: { status: 'DOWN' } });
    expect(await checkKomgaHealth('https://casa.example.test')).toBe(false);
    getSpy.mockResolvedValueOnce({ status: 200, data: '<html>hola</html>' });
    expect(await checkKomgaHealth('https://casa.example.test')).toBe(false);
    getSpy.mockResolvedValueOnce({ status: 404, data: {} });
    expect(await checkKomgaHealth('https://casa.example.test')).toBe(false);
    getSpy.mockRejectedValueOnce(new Error('Network Error'));
    expect(await checkKomgaHealth('https://casa.example.test')).toBe(false);
    getSpy.mockRestore();
  });

  it('comprueba la identidad con credenciales y clasifica 401, usuario distinto y red', async () => {
    mockGetCurrentUser.mockResolvedValueOnce(USER);
    expect(await checkServerIdentity(PROFILE, ALT, 'usuario-1')).toEqual({
      status: 'ok',
      userId: 'usuario-1',
    });
    expect(mockGetCurrentUser.mock.calls[0][0].defaults.baseURL).toBe(ALT);

    mockGetCurrentUser.mockResolvedValueOnce({ ...USER, id: 'otro' });
    expect(await checkServerIdentity(PROFILE, ALT, 'usuario-1')).toEqual({
      status: 'mismatch',
    });

    mockGetCurrentUser.mockResolvedValueOnce({ email: 'sin-id@example.test' });
    expect(await checkServerIdentity(PROFILE, ALT, 'usuario-1')).toEqual({
      status: 'notKomga',
    });

    const unauthorized = Object.assign(new Error('Request failed'), {
      isAxiosError: true,
      response: { status: 401 },
    });
    mockGetCurrentUser.mockRejectedValueOnce(unauthorized);
    expect(await checkServerIdentity(PROFILE, ALT, 'usuario-1')).toEqual({
      status: 'unauthorized',
    });

    mockGetCurrentUser.mockRejectedValueOnce({ message: 'Network Error' });
    expect(await checkServerIdentity(PROFILE, ALT, 'usuario-1')).toEqual({
      status: 'unreachable',
    });
  });
});
