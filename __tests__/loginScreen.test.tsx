import React from 'react';
import { Text, TextInput } from 'react-native';
import renderer, { act } from 'react-test-renderer';

const mockThemeState = { dark: true };
const mockAddServer = jest.fn();
const mockUpdateServer = jest.fn();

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
    }),
  };
});

jest.mock('@shared/components', () => {
  const mockReact = require('react');
  const { View } = require('react-native');
  const { SegmentedControl } = require('../src/shared/components/SegmentedControl');
  const { PillButton } = require('../src/shared/components/PillButton');
  return {
    ScreenBackground: ({ children }: { children: unknown }) =>
      mockReact.createElement(View, null, children),
    SegmentedControl,
    PillButton,
  };
});

jest.mock('@features/auth/AuthContext', () => ({
  useAuth: () => ({
    addServer: mockAddServer,
    updateServer: mockUpdateServer,
  }),
}));

import { LoginScreen } from '../src/features/auth/LoginScreen';

function render(element: React.ReactElement) {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(element);
  });
  return tree;
}

function buttonByLabel(tree: renderer.ReactTestRenderer, label: string) {
  return tree.root
    .findAll(
      node =>
        node.props.accessibilityLabel === label && typeof node.props.onPress === 'function',
    )
    .at(-1);
}

function inputByLabel(tree: renderer.ReactTestRenderer, label: string) {
  return tree.root
    .findAllByType(TextInput)
    .find(node => node.props.accessibilityLabel === label);
}

function textValues(tree: renderer.ReactTestRenderer): string[] {
  return tree.root
    .findAllByType(Text)
    .flatMap(node =>
      Array.isArray(node.props.children) ? node.props.children : [node.props.children],
    )
    .filter((value): value is string => typeof value === 'string');
}

beforeEach(() => {
  mockThemeState.dark = true;
  mockAddServer.mockReset();
  mockUpdateServer.mockReset();
});

describe('LoginScreen con clave de API', () => {
  it('elige la forma de entrar y anuncia cuál está seleccionada', () => {
    const tree = render(<LoginScreen />);
    expect(buttonByLabel(tree, 'Usuario y contraseña')!.props.accessibilityState).toEqual({
      selected: true,
    });
    expect(buttonByLabel(tree, 'Clave de API')!.props.accessibilityState).toEqual({
      selected: false,
    });
    expect(inputByLabel(tree, 'Email')).toBeTruthy();
    expect(inputByLabel(tree, 'Contraseña')).toBeTruthy();

    act(() => {
      buttonByLabel(tree, 'Clave de API')!.props.onPress();
    });

    expect(buttonByLabel(tree, 'Usuario y contraseña')!.props.accessibilityState).toEqual({
      selected: false,
    });
    expect(buttonByLabel(tree, 'Clave de API')!.props.accessibilityState).toEqual({
      selected: true,
    });
    expect(inputByLabel(tree, 'Email')).toBeUndefined();
    expect(inputByLabel(tree, 'Contraseña')).toBeUndefined();
    expect(inputByLabel(tree, 'Clave de API')).toBeTruthy();
    act(() => tree.unmount());
  });

  it('permite añadir un servidor solo con URL y clave, limpiando espacios y saltos', async () => {
    mockAddServer.mockResolvedValueOnce(undefined);
    const onSuccess = jest.fn();
    const tree = render(<LoginScreen onSuccess={onSuccess} />);

    act(() => {
      inputByLabel(tree, 'URL del servidor')!.props.onChangeText(
        ' https://komga.example.test ',
      );
      buttonByLabel(tree, 'Clave de API')!.props.onPress();
    });
    act(() => {
      inputByLabel(tree, 'Clave de API')!.props.onChangeText('  clave\n123  ');
    });
    await act(async () => {
      await buttonByLabel(tree, 'Conectar')!.props.onPress();
    });

    expect(mockAddServer).toHaveBeenCalledWith({
      baseUrl: 'https://komga.example.test',
      authType: 'apiKey',
      apiKey: 'clave123',
    });
    expect(mockUpdateServer).not.toHaveBeenCalled();
    expect(onSuccess).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  });

  it('al cambiar de forma no conserva el secreto anterior', async () => {
    mockAddServer.mockResolvedValueOnce(undefined);
    const tree = render(<LoginScreen />);
    act(() => {
      inputByLabel(tree, 'URL del servidor')!.props.onChangeText('https://komga.example.test');
      inputByLabel(tree, 'Email')!.props.onChangeText('lector@example.test');
      inputByLabel(tree, 'Contraseña')!.props.onChangeText('secreta');
    });
    act(() => {
      buttonByLabel(tree, 'Clave de API')!.props.onPress();
    });
    act(() => {
      buttonByLabel(tree, 'Usuario y contraseña')!.props.onPress();
    });
    expect(inputByLabel(tree, 'Contraseña')!.props.value).toBe('');

    act(() => {
      buttonByLabel(tree, 'Clave de API')!.props.onPress();
    });
    act(() => {
      inputByLabel(tree, 'Clave de API')!.props.onChangeText('clave-1');
    });
    act(() => {
      buttonByLabel(tree, 'Usuario y contraseña')!.props.onPress();
    });
    act(() => {
      buttonByLabel(tree, 'Clave de API')!.props.onPress();
    });
    expect(inputByLabel(tree, 'Clave de API')!.props.value).toBe('');

    act(() => {
      inputByLabel(tree, 'Clave de API')!.props.onChangeText('clave-2');
    });
    await act(async () => {
      await buttonByLabel(tree, 'Conectar')!.props.onPress();
    });
    expect(mockAddServer).toHaveBeenCalledWith({
      baseUrl: 'https://komga.example.test',
      authType: 'apiKey',
      apiKey: 'clave-2',
    });
    expect(mockAddServer.mock.calls[0][0]).not.toHaveProperty('password');
    expect(mockAddServer.mock.calls[0][0]).not.toHaveProperty('email');
    act(() => tree.unmount());
  });

  it('edita un servidor con clave sin recibir la clave anterior y avisa del rechazo sin filtrarla', async () => {
    mockUpdateServer.mockRejectedValueOnce({
      response: { status: 401 },
      config: { headers: { 'X-API-Key': 'clave-mala-secreta' } },
    });
    const tree = render(
      <LoginScreen
        editingServer={{
          id: 'key-1',
          baseUrl: 'https://komga.example.test',
          email: 'cuenta@example.test',
          authType: 'apiKey',
        }}
      />,
    );
    expect(buttonByLabel(tree, 'Clave de API')!.props.accessibilityState).toEqual({
      selected: true,
    });
    expect(inputByLabel(tree, 'Clave de API')!.props.value).toBe('');

    act(() => {
      inputByLabel(tree, 'Clave de API')!.props.onChangeText('clave-mala-secreta');
    });
    await act(async () => {
      await buttonByLabel(tree, 'Conectar')!.props.onPress();
    });

    expect(mockUpdateServer).toHaveBeenCalledWith('key-1', {
      baseUrl: 'https://komga.example.test',
      authType: 'apiKey',
      apiKey: 'clave-mala-secreta',
    });
    const texts = textValues(tree);
    expect(texts).toContain(
      'Clave de API rechazada. Revisa la clave o actualiza Komga a la 1.20 o posterior.',
    );
    expect(texts.join(' ')).not.toContain('clave-mala-secreta');
    expect(texts.join(' ')).not.toContain('X-API-Key');
    act(() => tree.unmount());
  });

  it('permite guardar una dirección alternativa al añadir y al editar', async () => {
    mockAddServer.mockResolvedValueOnce(undefined);
    const tree = render(<LoginScreen />);
    expect(inputByLabel(tree, 'Dirección alternativa')).toBeTruthy();
    act(() => {
      inputByLabel(tree, 'URL del servidor')!.props.onChangeText(
        ' https://komga.example.test ',
      );
      inputByLabel(tree, 'Dirección alternativa')!.props.onChangeText(
        ' http://192.168.1.20:25600 ',
      );
      buttonByLabel(tree, 'Clave de API')!.props.onPress();
    });
    act(() => {
      inputByLabel(tree, 'Clave de API')!.props.onChangeText('clave-1');
    });
    await act(async () => {
      await buttonByLabel(tree, 'Conectar')!.props.onPress();
    });
    expect(mockAddServer).toHaveBeenCalledWith({
      baseUrl: 'https://komga.example.test',
      altBaseUrl: 'http://192.168.1.20:25600',
      authType: 'apiKey',
      apiKey: 'clave-1',
    });
    act(() => tree.unmount());

    mockUpdateServer.mockResolvedValueOnce(undefined);
    const editing = render(
      <LoginScreen
        editingServer={{
          id: 'srv-1',
          baseUrl: 'https://komga.example.test',
          altBaseUrl: 'http://192.168.1.20:25600',
          email: 'lector@example.test',
          authType: 'basic',
        }}
      />,
    );
    expect(inputByLabel(editing, 'Dirección alternativa')!.props.value).toBe(
      'http://192.168.1.20:25600',
    );
    act(() => {
      // Quitar la dirección alternativa al editar.
      inputByLabel(editing, 'Dirección alternativa')!.props.onChangeText('   ');
      inputByLabel(editing, 'Contraseña')!.props.onChangeText('secreta');
    });
    await act(async () => {
      await buttonByLabel(editing, 'Conectar')!.props.onPress();
    });
    expect(mockUpdateServer).toHaveBeenCalledWith('srv-1', {
      baseUrl: 'https://komga.example.test',
      authType: 'basic',
      email: 'lector@example.test',
      password: 'secreta',
    });
    expect(mockUpdateServer.mock.calls[0][1]).not.toHaveProperty('altBaseUrl');
    act(() => editing.unmount());
  });

  it('muestra el error de direcciones iguales o distintas sin filtrar credenciales', async () => {
    const { ServerAddressError } = require('../src/features/auth/credentials');
    mockAddServer.mockRejectedValueOnce(
      new ServerAddressError(
        'La dirección alternativa no es del mismo servidor o usuario que la principal.',
      ),
    );
    const tree = render(<LoginScreen />);
    act(() => {
      inputByLabel(tree, 'URL del servidor')!.props.onChangeText('https://komga.example.test');
      inputByLabel(tree, 'Dirección alternativa')!.props.onChangeText(
        'http://192.168.1.20:25600',
      );
      inputByLabel(tree, 'Email')!.props.onChangeText('lector@example.test');
      inputByLabel(tree, 'Contraseña')!.props.onChangeText('secreta');
    });
    await act(async () => {
      await buttonByLabel(tree, 'Conectar')!.props.onPress();
    });
    const texts = textValues(tree).join(' ');
    expect(texts).toContain(
      'La dirección alternativa no es del mismo servidor o usuario que la principal.',
    );
    expect(texts).not.toContain('secreta');
    act(() => tree.unmount());
  });

  it('se ve igual en claro y en oscuro', () => {
    mockThemeState.dark = false;
    const light = render(<LoginScreen />);
    expect(buttonByLabel(light, 'Clave de API')).toBeTruthy();
    act(() => light.unmount());
    mockThemeState.dark = true;
    const dark = render(<LoginScreen />);
    expect(buttonByLabel(dark, 'Clave de API')).toBeTruthy();
    act(() => dark.unmount());
  });
});
