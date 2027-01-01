import React from 'react';
import { StyleSheet, Text } from 'react-native';
import renderer, { act } from 'react-test-renderer';

jest.mock('../src/shared/components/AlertDialog', () => {
  const actual = jest.requireActual('../src/shared/components/AlertDialog');
  return { ...actual, showAlert: jest.fn() };
});

const mockGetImageCacheBytes = jest.fn();
const mockClearImageCache = jest.fn();
const mockDeleteOfflineBook = jest.fn((_bookId: string) => Promise.resolve());
const mockGoBack = jest.fn();
let mockImageCacheAvailable = true;
let mockThemeDark = true;
let mockRecords: Array<Record<string, unknown>> = [];

jest.mock('../src/shared/theme', () => {
  const { darkColors, lightColors } = require('../src/shared/theme/colors');
  const { typography } = require('../src/shared/theme/typography');
  const { radii, spacing, layout } = require('../src/shared/theme/spacing');
  return {
    useTheme: () => ({
      colors: mockThemeDark ? darkColors : lightColors,
      spacing,
      radii,
      layout,
      typography,
      isDark: mockThemeDark,
    }),
  };
});

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('../src/shared/components', () => {
  const mockReact = require('react');
  const { View } = require('react-native');
  const { PillButton } = require('../src/shared/components/PillButton');
  const { showAlert } = require('../src/shared/components/AlertDialog');
  return {
    ScreenBackground: ({ children }: { children?: React.ReactNode }) =>
      mockReact.createElement(View, null, children),
    PillButton,
    showAlert,
  };
});

jest.mock('../src/shared/native/appNative', () => ({
  isImageCacheAvailable: () => mockImageCacheAvailable,
  getImageCacheBytes: (...args: unknown[]) => mockGetImageCacheBytes(...args),
  clearImageCache: (...args: unknown[]) => mockClearImageCache(...args),
}));

jest.mock('../src/features/offline/offlineStore', () => ({
  deleteOfflineBook: mockDeleteOfflineBook,
  formatBytes: (bytes: number) => {
    if (bytes <= 0) {
      return '0 KB';
    }
    if (bytes < 1024 * 1024) {
      return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  },
}));

jest.mock('../src/features/offline/useOfflineBook', () => ({
  useOfflineRecords: () => mockRecords,
}));

jest.mock('../src/features/offline/offlineMode', () => ({
  getOfflineMode: jest.fn(() => Promise.resolve(false)),
  setOfflineMode: jest.fn(() => Promise.resolve()),
  getAutoOfflineMode: jest.fn(() => Promise.resolve(true)),
  setAutoOfflineMode: jest.fn(() => Promise.resolve()),
}));

jest.mock('../src/features/offline/autoDownloadPrefs', () => ({
  MAX_AUTO_DOWNLOAD_COUNT: 5,
  MIN_AUTO_DOWNLOAD_COUNT: 1,
  getAutoDownloadCount: jest.fn(() => Promise.resolve(3)),
  getAutoDownloadWifiOnly: jest.fn(() => Promise.resolve(true)),
  setAutoDownloadCount: jest.fn(),
  setAutoDownloadWifiOnly: jest.fn(),
}));

import { darkColors, lightColors } from '../src/shared/theme/colors';
import { OfflineSettingsScreen } from '../src/features/settings/OfflineSettingsScreen';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

async function renderScreen() {
  let tree!: renderer.ReactTestRenderer;
  await act(async () => {
    tree = renderer.create(
      <OfflineSettingsScreen navigation={{ goBack: mockGoBack } as never} route={{} as never} />,
    );
    await Promise.resolve();
    await Promise.resolve();
  });
  return tree;
}

function screenText(tree: renderer.ReactTestRenderer): string {
  return tree.root
    .findAllByType(Text)
    .map(node => {
      const children = node.props.children;
      return Array.isArray(children) ? children.join('') : String(children ?? '');
    })
    .join('\n');
}

function cacheButton(tree: renderer.ReactTestRenderer) {
  return tree.root.find(
    node =>
      node.props.accessibilityLabel === 'Borrar caché de imágenes' &&
      typeof node.props.onPress === 'function',
  );
}

function confirmButtons(index = -1) {
  const call = alertSpy.mock.calls.at(index) as [
    string,
    string,
    Array<{ text: string; onPress?: () => void }>,
  ];
  return { title: call[0], message: call[1], buttons: call[2] };
}

const alertSpy = require('../src/shared/components/AlertDialog').showAlert as jest.Mock;

beforeEach(() => {
  mockImageCacheAvailable = true;
  mockThemeDark = true;
  mockRecords = [];
  mockGoBack.mockClear();
  mockGetImageCacheBytes.mockReset();
  mockClearImageCache.mockReset();
  mockDeleteOfflineBook.mockClear();
  alertSpy.mockClear();
});

afterAll(() => {
  alertSpy.mockReset();
});

describe('caché de imágenes en Ajustes', () => {
  it('enseña la cifra al calcularla, la borra con confirmación y no toca las descargas', async () => {
    mockRecords = [
      {
        bookId: 'b1',
        title: 'La Zarpa nº 1',
        pages: [{ number: 1 }, { number: 2 }, { number: 3 }],
        bytes: 2 * 1024 * 1024,
      },
    ];
    const size = deferred<number>();
    mockGetImageCacheBytes.mockReturnValueOnce(size.promise);
    const tree = await renderScreen();

    expect(screenText(tree)).toContain('Imágenes en caché · Calculando…');

    await act(async () => {
      size.resolve(3 * 1024 * 1024);
      await Promise.resolve();
    });

    expect(screenText(tree)).toContain('Imágenes en caché · 3.0 MB');
    expect(screenText(tree)).toContain('La Zarpa nº 1');
    expect(cacheButton(tree).props.disabled).toBe(false);

    act(() => {
      cacheButton(tree).props.onPress();
    });

    const confirm = confirmButtons();
    expect(confirm.title).toBe('Borrar caché de imágenes');
    expect(confirm.message).toContain('Sin conexión');
    expect(confirm.message).toContain('descargas');
    expect(mockClearImageCache).not.toHaveBeenCalled();

    const clear = deferred<number>();
    mockClearImageCache.mockReturnValueOnce(clear.promise);
    await act(async () => {
      confirm.buttons.find(button => button.text === 'Borrar')?.onPress?.();
      await Promise.resolve();
    });

    expect(screenText(tree)).toContain('Imágenes en caché · Borrando…');
    expect(cacheButton(tree).props.disabled).toBe(true);

    await act(async () => {
      clear.resolve(0);
      await Promise.resolve();
    });

    expect(screenText(tree)).toContain('Imágenes en caché · 0 KB');
    expect(cacheButton(tree).props.disabled).toBe(true);
    expect(screenText(tree)).toContain('La Zarpa nº 1');
    expect(mockDeleteOfflineBook).not.toHaveBeenCalled();
    expect(mockClearImageCache).toHaveBeenCalledTimes(1);
  });

  it('con la caché vacía muestra 0 KB y no deja borrar', async () => {
    mockGetImageCacheBytes.mockResolvedValueOnce(0);
    const tree = await renderScreen();

    expect(screenText(tree)).toContain('Imágenes en caché · 0 KB');
    expect(cacheButton(tree).props.disabled).toBe(true);
    expect(cacheButton(tree).props.accessibilityState).toEqual({ disabled: true });

    act(() => {
      cacheButton(tree).props.onPress();
    });

    expect(alertSpy).not.toHaveBeenCalled();
    expect(mockClearImageCache).not.toHaveBeenCalled();
  });

  it('si falla el cálculo lo dice sin datos sensibles y deja reintentar', async () => {
    mockGetImageCacheBytes.mockRejectedValueOnce(new Error('EACCES /data/privado'));
    const tree = await renderScreen();

    expect(screenText(tree)).toContain('No se pudo calcular el tamaño de la caché de imágenes.');
    expect(screenText(tree)).not.toContain('EACCES');
    expect(screenText(tree)).not.toContain('/data/privado');

    mockGetImageCacheBytes.mockResolvedValueOnce(2 * 1024 * 1024);
    const retry = tree.root.find(
      node =>
        node.props.accessibilityLabel === 'Reintentar cálculo de la caché de imágenes' &&
        typeof node.props.onPress === 'function',
    );
    await act(async () => {
      retry.props.onPress();
      await Promise.resolve();
    });

    expect(screenText(tree)).toContain('Imágenes en caché · 2.0 MB');
    expect(mockGetImageCacheBytes).toHaveBeenCalledTimes(2);
  });

  it('si falla el borrado lo dice sin datos sensibles y conserva la cifra', async () => {
    mockGetImageCacheBytes.mockResolvedValueOnce(2 * 1024 * 1024);
    mockClearImageCache.mockRejectedValueOnce(new Error('EACCES /data/user/0/secreto'));
    const tree = await renderScreen();

    act(() => {
      cacheButton(tree).props.onPress();
    });
    const confirm = confirmButtons();
    await act(async () => {
      confirm.buttons.find(button => button.text === 'Borrar')?.onPress?.();
      await Promise.resolve();
    });

    const { title, message } = confirmButtons();
    expect(title).toBe('No se pudo borrar');
    expect(message).toContain('No se pudo borrar la caché de imágenes');
    expect(message).not.toContain('EACCES');
    expect(message).not.toContain('secreto');
    expect(screenText(tree)).toContain('Imágenes en caché · 2.0 MB');
    expect(cacheButton(tree).props.disabled).toBe(false);
  });

  it('cancelar no borra y dos toques seguidos abren un solo aviso y un solo borrado', async () => {
    mockGetImageCacheBytes.mockResolvedValueOnce(2 * 1024 * 1024);
    const tree = await renderScreen();

    act(() => {
      cacheButton(tree).props.onPress();
    });
    const first = confirmButtons();
    act(() => {
      first.buttons.find(button => button.text === 'Cancelar')?.onPress?.();
    });
    expect(mockClearImageCache).not.toHaveBeenCalled();
    expect(screenText(tree)).toContain('Imágenes en caché · 2.0 MB');

    act(() => {
      cacheButton(tree).props.onPress();
      cacheButton(tree).props.onPress();
    });
    expect(alertSpy).toHaveBeenCalledTimes(2);

    const clear = deferred<number>();
    mockClearImageCache.mockReturnValueOnce(clear.promise);
    const confirm = confirmButtons();
    await act(async () => {
      confirm.buttons.find(button => button.text === 'Borrar')?.onPress?.();
      await Promise.resolve();
    });

    expect(alertSpy).toHaveBeenCalledTimes(2);
    act(() => {
      cacheButton(tree).props.onPress();
    });
    expect(alertSpy).toHaveBeenCalledTimes(2);
    expect(mockClearImageCache).toHaveBeenCalledTimes(1);

    await act(async () => {
      clear.resolve(0);
      await Promise.resolve();
    });

    act(() => {
      cacheButton(tree).props.onPress();
    });
    expect(alertSpy).toHaveBeenCalledTimes(2);
  });

  it('salir mientras borra no falla y al volver mide de nuevo', async () => {
    mockGetImageCacheBytes.mockResolvedValueOnce(2 * 1024 * 1024);
    const tree = await renderScreen();

    act(() => {
      cacheButton(tree).props.onPress();
    });
    const confirm = confirmButtons();
    const clear = deferred<number>();
    mockClearImageCache.mockReturnValueOnce(clear.promise);
    await act(async () => {
      confirm.buttons.find(button => button.text === 'Borrar')?.onPress?.();
      await Promise.resolve();
    });

    act(() => {
      tree.unmount();
    });
    await act(async () => {
      clear.resolve(0);
      await Promise.resolve();
    });
    expect(alertSpy).toHaveBeenCalledTimes(1);

    mockGetImageCacheBytes.mockResolvedValueOnce(0);
    const revisited = await renderScreen();
    expect(screenText(revisited)).toContain('Imágenes en caché · 0 KB');
    expect(mockClearImageCache).toHaveBeenCalledTimes(1);
  });

  it('si falla el borrado tras salir de la pantalla no muestra aviso', async () => {
    mockGetImageCacheBytes.mockResolvedValueOnce(2 * 1024 * 1024);
    const tree = await renderScreen();

    act(() => {
      cacheButton(tree).props.onPress();
    });
    const confirm = confirmButtons();
    const clear = deferred<number>();
    mockClearImageCache.mockReturnValueOnce(clear.promise);
    await act(async () => {
      confirm.buttons.find(button => button.text === 'Borrar')?.onPress?.();
      await Promise.resolve();
    });

    act(() => {
      tree.unmount();
    });
    await act(async () => {
      clear.reject(new Error('fallo interno'));
      await Promise.resolve();
    });
    expect(alertSpy).toHaveBeenCalledTimes(1);
  });

  it('sin módulo nativo no enseña la sección ni falla', async () => {
    mockImageCacheAvailable = false;
    const tree = await renderScreen();

    expect(screenText(tree)).not.toContain('CACHÉ DE IMÁGENES');
    expect(screenText(tree)).not.toContain('Imágenes en caché');
    expect(mockGetImageCacheBytes).not.toHaveBeenCalled();
    expect(mockClearImageCache).not.toHaveBeenCalled();
  });

  it('se ve en claro y en oscuro con los colores del tema', async () => {
    mockGetImageCacheBytes.mockResolvedValueOnce(1024 * 1024);
    const tree = await renderScreen();

    const darkButtonText = cacheButton(tree).findByType(Text);
    expect(StyleSheet.flatten(darkButtonText.props.style).color).toBe(darkColors.danger);

    mockThemeDark = false;
    await act(async () => {
      tree.update(
        <OfflineSettingsScreen navigation={{ goBack: mockGoBack } as never} route={{} as never} />,
      );
    });

    expect(screenText(tree)).toContain('Imágenes en caché · 1.0 MB');
    const lightButtonText = cacheButton(tree).findByType(Text);
    expect(StyleSheet.flatten(lightButtonText.props.style).color).toBe(lightColors.danger);
  });
});
