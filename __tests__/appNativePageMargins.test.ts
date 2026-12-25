const mockNativeGetPageMargins = jest.fn();

jest.mock('react-native', () => ({
  Platform: { OS: 'android', Version: 33 },
  NativeModules: {
    AppNative: {
      getPageMargins: (...args: unknown[]) => mockNativeGetPageMargins(...args),
    },
  },
  DeviceEventEmitter: { addListener: jest.fn(() => ({ remove: jest.fn() })) },
  PermissionsAndroid: {
    PERMISSIONS: { POST_NOTIFICATIONS: 'POST_NOTIFICATIONS' },
    RESULTS: { GRANTED: 'granted' },
    request: jest.fn(),
  },
}));

import { getPageMargins } from '../src/shared/native/appNative';

beforeEach(() => {
  mockNativeGetPageMargins.mockReset();
});

describe('puente getPageMargins', () => {
  it('propaga los fallos del módulo nativo para no cachearlos como «sin recorte»', async () => {
    mockNativeGetPageMargins.mockRejectedValueOnce(new Error('red'));
    await expect(getPageMargins('/pagina', 'Bearer secreto')).rejects.toThrow('red');
  });

  it('devuelve null si el análisis nativo no encuentra márgenes', async () => {
    mockNativeGetPageMargins.mockResolvedValueOnce(null);
    expect(await getPageMargins('/pagina')).toBeNull();
  });

  it('devuelve el rectángulo válido y rechaza uno inválido', async () => {
    const rect = { left: 0.1, top: 0.1, right: 0.9, bottom: 0.9 };
    mockNativeGetPageMargins.mockResolvedValueOnce(rect);
    expect(await getPageMargins('/pagina', 'Bearer secreto')).toEqual(rect);
    expect(mockNativeGetPageMargins).toHaveBeenCalledWith('/pagina', 'Bearer secreto');

    mockNativeGetPageMargins.mockResolvedValueOnce({ left: NaN, top: 0, right: 1, bottom: 1 });
    await expect(getPageMargins('/mala')).rejects.toThrow('invalid page margins');
  });
});
