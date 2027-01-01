import React from 'react';
import { Text, View } from 'react-native';
import renderer, { act } from 'react-test-renderer';

jest.mock('../src/shared/components/AlertDialog', () => {
  const actual = jest.requireActual('../src/shared/components/AlertDialog');
  return { ...actual, showAlert: jest.fn() };
});

const mockThemeState = { dark: true };
const mockGoBack = jest.fn();
const mockNavigate = jest.fn();
const mockSwitchServer = jest.fn();
const mockRemoveServer = jest.fn();
const mockAuth = {
  servers: [] as Array<Record<string, unknown>>,
  activeServer: undefined as Record<string, unknown> | undefined,
};
let mockRecords: Array<{ bytes: number }> = [];

jest.mock('../src/shared/theme', () => {
  const { darkColors, lightColors } = require('../src/shared/theme/colors');
  const { typography } = require('../src/shared/theme/typography');
  const { radii, spacing, layout } = require('../src/shared/theme/spacing');
  return {
    useTheme: () => ({
      colors: mockThemeState.dark ? darkColors : lightColors,
      spacing,
      radii,
      layout,
      typography,
      isDark: mockThemeState.dark,
      preference: 'system',
    }),
  };
});

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('../src/shared/components/CoverImage', () => ({
  CoverImage: () => null,
}));

jest.mock('@features/auth/AuthContext', () => ({
  useAuth: () => ({
    ...mockAuth,
    switchServer: mockSwitchServer,
    removeServer: mockRemoveServer,
  }),
}));

jest.mock('@features/auth/appLock', () => ({
  isBiometrySupported: () => Promise.resolve(false),
  isAppLockEnabled: () => Promise.resolve(false),
}));

jest.mock('@features/reader/readingDirection', () => ({
  getDefaultReadingDirection: () => Promise.resolve('ltr'),
}));

jest.mock('@features/offline/offlineStore', () => ({
  formatBytes: (bytes: number) => `${bytes} B`,
}));

jest.mock('@features/offline/useOfflineBook', () => ({
  useOfflineRecords: () => mockRecords,
}));

import { darkColors, lightColors } from '../src/shared/theme/colors';
import { ServersScreen } from '../src/features/settings/ServersScreen';
import { SettingsScreen } from '../src/features/settings/SettingsScreen';

function textValues(tree: renderer.ReactTestRenderer): string[] {
  const join = (value: unknown): string =>
    Array.isArray(value) ? value.map(join).join('') : typeof value === 'string' ? value : '';
  return tree.root.findAllByType(Text).map(node => join(node.props.children));
}

function pressableByLabel(tree: renderer.ReactTestRenderer, label: string) {
  return tree.root
    .findAll(
      node =>
        node.props.accessibilityLabel === label && typeof node.props.onPress === 'function',
    )
    .at(-1)!;
}

function hasBackground(tree: renderer.ReactTestRenderer, color: string) {
  return tree.root
    .findAllByType(View)
    .some(node => {
      const style = node.props.style;
      const list = Array.isArray(style) ? style : [style];
      return list.some(item => item && typeof item === 'object' && item.backgroundColor === color);
    });
}

const alertSpy = require('../src/shared/components/AlertDialog').showAlert as jest.Mock;

beforeEach(() => {
  mockThemeState.dark = true;
  mockRecords = [];
  mockGoBack.mockClear();
  mockNavigate.mockClear();
  mockSwitchServer.mockClear();
  mockRemoveServer.mockClear();
  alertSpy.mockClear();
  mockAuth.servers = [];
  mockAuth.activeServer = undefined;
});

afterAll(() => {
  alertSpy.mockReset();
});

describe('Ajustes con el aspecto nuevo', () => {
  it('conserva todas las opciones y usa la paleta nueva en claro y oscuro', async () => {
    mockAuth.servers = [{ id: 's1', baseUrl: 'https://komga.example.test' }];
    mockAuth.activeServer = mockAuth.servers[0];
    mockRecords = [{ bytes: 2048 }];

    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <SettingsScreen navigation={{ navigate: mockNavigate } as never} route={{} as never} />,
      );
      await Promise.resolve();
    });

    const texts = textValues(tree);
    for (const label of [
      'Ajustes',
      'Servidores',
      'Lectura',
      'Apariencia',
      'Sin conexión y descargas',
      'Copia de seguridad y caché',
      'Acerca de',
    ]) {
      expect(texts).toContain(label);
    }
    expect(hasBackground(tree, darkColors.floatingSurface)).toBe(true);

    act(() => pressableByLabel(tree, 'Lectura, Occidental').props.onPress());
    expect(mockNavigate).toHaveBeenCalledWith('SettingsReading');
    act(() => tree.unmount());

    mockThemeState.dark = false;
    let light!: renderer.ReactTestRenderer;
    await act(async () => {
      light = renderer.create(
        <SettingsScreen navigation={{ navigate: mockNavigate } as never} route={{} as never} />,
      );
      await Promise.resolve();
    });
    expect(hasBackground(light, lightColors.floatingSurface)).toBe(true);
    const title = light.root.findAllByType(Text).find(node => node.props.children === 'Ajustes');
    expect(title).toBeDefined();
    act(() => light.unmount());
  });

  it('Servidores muestra URLs largas, alternativas y botones accesibles; cancelar no borra', async () => {
    const active = {
      id: 's1',
      baseUrl: 'https://komga.mi-servidor-principal-muy-largo.example.test:25600',
      altBaseUrl: 'http://192.168.1.20:25600',
      email: 'lector@example.test',
      authType: 'basic',
    };
    const other = {
      id: 's2',
      baseUrl: 'https://otro.example.test',
      authType: 'apiKey',
      accountEmail: 'cuenta@example.test',
    };
    mockAuth.servers = [active, other];
    mockAuth.activeServer = active;

    let tree!: renderer.ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        <ServersScreen navigation={{ goBack: mockGoBack, navigate: mockNavigate } as never} route={{} as never} />,
      );
      await Promise.resolve();
    });

    const texts = textValues(tree);
    expect(texts).toContain(active.baseUrl);
    expect(texts.join('\n')).toContain(`Alternativa: ${active.altBaseUrl}`);
    expect(texts).toContain(other.baseUrl);
    expect(texts.join('\n')).toContain('Activo');
    expect(pressableByLabel(tree, `Editar ${active.baseUrl}`)).toBeTruthy();
    expect(pressableByLabel(tree, `Quitar ${other.baseUrl}`)).toBeTruthy();
    expect(pressableByLabel(tree, 'Usar este servidor')).toBeTruthy();
    expect(pressableByLabel(tree, '+ Añadir servidor')).toBeTruthy();
    expect(pressableByLabel(tree, 'Volver')).toBeTruthy();

    act(() => pressableByLabel(tree, 'Usar este servidor').props.onPress());
    expect(mockSwitchServer).toHaveBeenCalledWith('s2');
    act(() => pressableByLabel(tree, '+ Añadir servidor').props.onPress());
    expect(mockNavigate).toHaveBeenCalledWith('AddServer');
    act(() => pressableByLabel(tree, 'Volver').props.onPress());
    expect(mockGoBack).toHaveBeenCalledTimes(1);

    act(() => pressableByLabel(tree, `Quitar ${other.baseUrl}`).props.onPress());
    const confirm = alertSpy.mock.calls.at(-1) as [
      string,
      string,
      Array<{ text: string; style?: string; onPress?: () => void }>,
    ];
    expect(confirm[0]).toBe('Quitar servidor');
    expect(confirm[2].find(button => button.text === 'Cancelar')).toBeDefined();
    act(() => confirm[2].find(button => button.text === 'Cancelar')!.onPress?.());
    expect(mockRemoveServer).not.toHaveBeenCalled();
    act(() => confirm[2].find(button => button.text === 'Quitar')!.onPress?.());
    expect(mockRemoveServer).toHaveBeenCalledWith('s2');
    act(() => tree.unmount());
  });
});
