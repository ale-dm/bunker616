import React from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';
import renderer, { act } from 'react-test-renderer';

const mockThemeState = { dark: true };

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

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 24, left: 0, right: 0 }),
}));

import { darkColors, lightColors } from '../src/shared/theme/colors';
import { EmptyState } from '../src/shared/components/EmptyState';
import { ErrorState } from '../src/shared/components/ErrorState';
import { MenuSheet } from '../src/shared/components/MenuSheet';
import { PillButton } from '../src/shared/components/PillButton';

function render(element: React.ReactElement) {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(element);
  });
  return tree;
}

function pressableByLabel(tree: renderer.ReactTestRenderer, label: string) {
  return tree.root
    .findAll(
      node =>
        node.props.accessibilityLabel === label && typeof node.props.onPress === 'function',
    )
    .at(-1)!;
}

function textValues(tree: renderer.ReactTestRenderer): string[] {
  return tree.root
    .findAllByType(Text)
    .map(node => node.props.children)
    .filter((value): value is string => typeof value === 'string');
}

beforeEach(() => {
  mockThemeState.dark = true;
});

describe('piezas comunes del rediseño', () => {
  it('MenuSheet usa superficie opaca, respeta insets y se puede desplazar', () => {
    const onClose = jest.fn();
    const onShare = jest.fn();
    const tree = render(
      <MenuSheet
        visible
        title="Opciones de la serie"
        actions={[
          { label: 'Compartir', onPress: onShare },
          { label: 'Quitar portada', onPress: jest.fn(), destructive: true },
        ]}
        onClose={onClose}
      />,
    );

    expect(textValues(tree)).toContain('Opciones de la serie');
    expect(tree.root.findAllByType(ScrollView).length).toBeGreaterThan(0);
    const sheet = tree.root
      .findAllByType(View)
      .map(node => StyleSheet.flatten(node.props.style))
      .find(style => style?.backgroundColor === darkColors.floatingSurface);
    expect(sheet).toBeDefined();
    expect(sheet?.paddingBottom).toBeGreaterThanOrEqual(24);

    act(() => pressableByLabel(tree, 'Compartir').props.onPress());
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onShare).toHaveBeenCalledTimes(1);

    act(() => pressableByLabel(tree, 'Cerrar menú').props.onPress());
    expect(onClose).toHaveBeenCalledTimes(2);
    act(() => tree.unmount());
  });

  it('MenuSheet y los estados cambian de color con el tema claro', () => {
    mockThemeState.dark = false;
    const tree = render(
      <MenuSheet visible title="Opciones" actions={[{ label: 'Ver', onPress: jest.fn() }]} onClose={jest.fn()} />,
    );
    const sheet = tree.root
      .findAllByType(View)
      .map(node => StyleSheet.flatten(node.props.style))
      .find(style => style?.backgroundColor === lightColors.floatingSurface);
    expect(sheet).toBeDefined();
    act(() => tree.unmount());

    const empty = render(<EmptyState message="No hay nada." />);
    const emptyText = empty.root.findByType(Text);
    expect(StyleSheet.flatten(emptyText.props.style).color).toBe(lightColors.textSecondary);
    act(() => empty.unmount());

    const onRetry = jest.fn();
    const error = render(<ErrorState message="No se pudo cargar." onRetry={onRetry} />);
    const alert = error.root.find(node => node.props.accessibilityRole === 'alert');
    expect(alert).toBeDefined();
    const retry = pressableByLabel(error, 'Reintentar');
    expect(StyleSheet.flatten(retry.props.style).backgroundColor).toBe(lightColors.buttonPrimary);
    act(() => retry.props.onPress());
    expect(onRetry).toHaveBeenCalledTimes(1);
    act(() => error.unmount());
  });

  it('PillButton anuncia su etiqueta, se desactiva y muestra carga', () => {
    const onPress = jest.fn();
    const tree = render(<PillButton label="Guardar" onPress={onPress} accessibilityLabel="Guardar cambios" />);
    const button = pressableByLabel(tree, 'Guardar cambios');
    expect(button.props.accessibilityRole).toBe('button');
    expect(StyleSheet.flatten(button.props.style).height).toBe(48);
    act(() => button.props.onPress());
    expect(onPress).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());

    const loading = render(<PillButton label="Conectar" loading onPress={onPress} accessibilityLabel="Conectando" />);
    const loadingButton = pressableByLabel(loading, 'Conectando');
    expect(loadingButton.props.disabled).toBe(true);
    expect(loading.root.findAllByType(ActivityIndicator).length).toBe(1);
    act(() => loading.unmount());
  });
});
