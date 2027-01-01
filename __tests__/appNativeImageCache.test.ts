const mockNativeGetImageCacheBytes = jest.fn();
const mockNativeClearImageCache = jest.fn();

jest.mock('react-native', () => ({
  Platform: { OS: 'android', Version: 33 },
  NativeModules: {
    AppNative: {
      getImageCacheBytes: (...args: unknown[]) => mockNativeGetImageCacheBytes(...args),
      clearImageCache: (...args: unknown[]) => mockNativeClearImageCache(...args),
    },
  },
  DeviceEventEmitter: { addListener: jest.fn(() => ({ remove: jest.fn() })) },
  PermissionsAndroid: {
    PERMISSIONS: { POST_NOTIFICATIONS: 'POST_NOTIFICATIONS' },
    RESULTS: { GRANTED: 'granted' },
    request: jest.fn(),
  },
}));

import {
  clearImageCache,
  getImageCacheBytes,
  isImageCacheAvailable,
} from '../src/shared/native/appNative';

beforeEach(() => {
  mockNativeGetImageCacheBytes.mockReset();
  mockNativeClearImageCache.mockReset();
});

describe('puente de la caché de imágenes', () => {
  it('mide y borra con el módulo nativo', async () => {
    mockNativeGetImageCacheBytes.mockResolvedValueOnce(2048);
    mockNativeClearImageCache.mockResolvedValueOnce(0);

    expect(isImageCacheAvailable()).toBe(true);
    expect(await getImageCacheBytes()).toBe(2048);
    expect(await clearImageCache()).toBe(0);
    expect(mockNativeGetImageCacheBytes).toHaveBeenCalledTimes(1);
    expect(mockNativeClearImageCache).toHaveBeenCalledTimes(1);
  });

  it('propaga los fallos del módulo nativo', async () => {
    mockNativeGetImageCacheBytes.mockRejectedValueOnce(new Error('fallo al medir'));
    mockNativeClearImageCache.mockRejectedValueOnce(new Error('fallo al borrar'));

    await expect(getImageCacheBytes()).rejects.toThrow('fallo al medir');
    await expect(clearImageCache()).rejects.toThrow('fallo al borrar');
  });

  it('rechaza cifras inválidas para no enseñar un tamaño falso', async () => {
    mockNativeGetImageCacheBytes.mockResolvedValueOnce(-1);
    await expect(getImageCacheBytes()).rejects.toThrow('invalid image cache size');

    mockNativeGetImageCacheBytes.mockResolvedValueOnce(NaN);
    await expect(getImageCacheBytes()).rejects.toThrow('invalid image cache size');

    mockNativeGetImageCacheBytes.mockResolvedValueOnce('2048');
    await expect(getImageCacheBytes()).rejects.toThrow('invalid image cache size');

    mockNativeClearImageCache.mockResolvedValueOnce(Infinity);
    await expect(clearImageCache()).rejects.toThrow('invalid image cache size');
  });

  it('en iOS no está disponible y devuelve null sin fallar', async () => {
    jest.resetModules();
    jest.doMock('react-native', () => ({
      Platform: { OS: 'ios', Version: 17 },
      NativeModules: {},
      DeviceEventEmitter: { addListener: jest.fn(() => ({ remove: jest.fn() })) },
      PermissionsAndroid: {
        PERMISSIONS: {},
        RESULTS: {},
        request: jest.fn(),
      },
    }));
    let bridge!: typeof import('../src/shared/native/appNative');
    jest.isolateModules(() => {
      bridge = require('../src/shared/native/appNative') as typeof import('../src/shared/native/appNative');
    });
    expect(bridge.isImageCacheAvailable()).toBe(false);
    expect(await bridge.getImageCacheBytes()).toBeNull();
    expect(await bridge.clearImageCache()).toBeNull();
  });

  it('sin el módulo AppNative en Android tampoco falla', async () => {
    jest.resetModules();
    jest.doMock('react-native', () => ({
      Platform: { OS: 'android', Version: 33 },
      NativeModules: {},
      DeviceEventEmitter: { addListener: jest.fn(() => ({ remove: jest.fn() })) },
      PermissionsAndroid: {
        PERMISSIONS: {},
        RESULTS: {},
        request: jest.fn(),
      },
    }));
    let bridge!: typeof import('../src/shared/native/appNative');
    jest.isolateModules(() => {
      bridge = require('../src/shared/native/appNative') as typeof import('../src/shared/native/appNative');
    });
    expect(bridge.isImageCacheAvailable()).toBe(false);
    expect(await bridge.getImageCacheBytes()).toBeNull();
    expect(await bridge.clearImageCache()).toBeNull();
  });
});
