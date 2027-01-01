import React from 'react';
import { AccessibilityInfo, ScrollView, StyleSheet, Text, View } from 'react-native';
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
import {
  AlertDialogHost,
  resetAlertDialogForTests,
  showAlert,
} from '../src/shared/components/AlertDialog';

function renderHost() {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(<AlertDialogHost />);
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
  const join = (value: unknown): string =>
    Array.isArray(value) ? value.map(join).join('') : typeof value === 'string' ? value : '';
  return tree.root.findAllByType(Text).map(node => join(node.props.children));
}

let focusSpy: jest.SpyInstance | undefined;

beforeEach(() => {
  mockThemeState.dark = true;
  resetAlertDialogForTests();
  focusSpy = jest
    .spyOn(AccessibilityInfo, 'setAccessibilityFocus')
    .mockImplementation(() => undefined);
});

afterEach(() => {
  focusSpy?.mockRestore();
  resetAlertDialogForTests();
});

describe('panel de avisos', () => {
  it('pinta título, texto y botones; destructivo en danger, cancelar secundario y acción principal', () => {
    const onDelete = jest.fn();
    const onCancel = jest.fn();
    const host = renderHost();
    act(() => {
      showAlert('Borrar descarga', '¿Quitar «La Zarpa» del móvil?', [
        { text: 'Cancelar', style: 'cancel', onPress: onCancel },
        { text: 'Borrar', style: 'destructive', onPress: onDelete },
      ]);
    });

    const texts = textValues(host);
    expect(texts).toContain('Borrar descarga');
    expect(texts).toContain('¿Quitar «La Zarpa» del móvil?');

    const deleteButton = pressableByLabel(host, 'Borrar');
    expect(StyleSheet.flatten(deleteButton.props.style).backgroundColor).toBe(darkColors.danger);
    const cancelButton = pressableByLabel(host, 'Cancelar');
    expect(StyleSheet.flatten(cancelButton.props.style).backgroundColor).toBe(
      darkColors.buttonSecondary,
    );

    const panel = host.root.find(node => node.props.accessibilityRole === 'alert');
    expect(panel.props.accessibilityViewIsModal).toBe(true);
    const sheetStyle = StyleSheet.flatten(
      host.root
        .findAllByType(View)
        .map(node => StyleSheet.flatten(node.props.style))
        .find(style => style?.backgroundColor === darkColors.floatingSurface),
    );
    expect(sheetStyle?.paddingBottom).toBeGreaterThanOrEqual(24);
    expect(host.root.findAllByType(ScrollView).length).toBeGreaterThan(0);
    expect(focusSpy).toHaveBeenCalled();

    act(() => deleteButton.props.onPress());
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
    expect(texts.length).toBeGreaterThan(0);
    act(() => host.unmount());
  });

  it('en claro usa la superficie clara y un botón secundario visible', () => {
    mockThemeState.dark = false;
    const host = renderHost();
    act(() => {
      showAlert('Aviso', 'Texto del aviso', [{ text: 'Cancelar', style: 'cancel' }]);
    });
    const sheet = host.root
      .findAllByType(View)
      .map(node => StyleSheet.flatten(node.props.style))
      .find(style => style?.backgroundColor === lightColors.floatingSurface);
    expect(sheet).toBeDefined();
    const cancel = pressableByLabel(host, 'Cancelar');
    expect(StyleSheet.flatten(cancel.props.style).backgroundColor).toBe(lightColors.background);
    act(() => host.unmount());
  });

  it('una pulsación doble no ejecuta dos veces la acción y encadena la cola sin perder avisos', () => {
    const first = jest.fn();
    const second = jest.fn();
    const host = renderHost();
    act(() => {
      showAlert('Primero', 'Uno', [{ text: 'Aceptar', onPress: first }]);
      showAlert('Segundo', 'Dos', [{ text: 'Vale', onPress: second }]);
    });
    expect(textValues(host)).toContain('Primero');
    expect(textValues(host)).not.toContain('Segundo');

    const accept = pressableByLabel(host, 'Aceptar');
    act(() => {
      accept.props.onPress();
      accept.props.onPress();
    });
    expect(first).toHaveBeenCalledTimes(1);
    expect(textValues(host)).toContain('Segundo');

    act(() => pressableByLabel(host, 'Vale').props.onPress());
    expect(second).toHaveBeenCalledTimes(1);
    expect(textValues(host)).not.toContain('Segundo');
    act(() => host.unmount());
  });

  it('se muestra aunque se lance antes de montar el host y caben tres o más botones', () => {
    const actions = [jest.fn(), jest.fn(), jest.fn(), jest.fn()];
    showAlert('Elige', 'Con cuatro opciones', [
      { text: 'Uno', onPress: actions[0] },
      { text: 'Dos', onPress: actions[1] },
      { text: 'Tres', onPress: actions[2] },
      { text: 'Cancelar', style: 'cancel', onPress: actions[3] },
    ]);
    const host = renderHost();
    expect(textValues(host)).toContain('Elige');
    for (const label of ['Uno', 'Dos', 'Tres', 'Cancelar']) {
      expect(pressableByLabel(host, label)).toBeTruthy();
    }
    // El último es el de cancelar, aunque en el array viniera en otra posición.
    const buttons = host.root
      .findAll(node => typeof node.props.onPress === 'function' && ['Uno', 'Dos', 'Tres', 'Cancelar'].includes(node.props.accessibilityLabel))
      .map(node => node.props.accessibilityLabel);
    expect(buttons.slice(-1)).toEqual(['Cancelar']);
    act(() => host.unmount());
  });

  it('atrás y tocar fuera cancelan solo si el aviso se puede descartar', () => {
    const onCancel = jest.fn();
    const onDismiss = jest.fn();
    const host = renderHost();
    act(() => {
      showAlert(
        'Descartable',
        'Se puede cerrar',
        [{ text: 'Cancelar', style: 'cancel', onPress: onCancel }, { text: 'Sí', onPress: jest.fn() }],
        { cancelable: true, onDismiss },
      );
    });
    const backdrop = pressableByLabel(host, 'Cerrar aviso');
    act(() => backdrop.props.onPress());
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(textValues(host)).not.toContain('Descartable');

    const mandatory = renderHost();
    act(() => {
      showAlert('Obligatorio', 'Hay que pulsar', [{ text: 'Entendido', onPress: jest.fn() }]);
    });
    const mandatoryBackdrop = mandatory.root.findAll(
      node =>
        node.props.accessibilityLabel === 'Cerrar aviso' && typeof node.props.onPress === 'function',
    );
    expect(mandatoryBackdrop).toHaveLength(0);
    const modal = mandatory.root.find(node => typeof node.props.onRequestClose === 'function');
    act(() => modal.props.onRequestClose());
    expect(textValues(mandatory)).toContain('Obligatorio');
    const mandatoryOverlay = mandatory.root.find(
      node =>
        node.props.testID === 'alert-dialog-backdrop' &&
        typeof node.props.onPress === 'function',
    );
    act(() => mandatoryOverlay.props.onPress());
    expect(textValues(mandatory)).toContain('Obligatorio');
    act(() => mandatory.unmount());
    act(() => host.unmount());
  });

  it('los botones anuncian su etiqueta y el panel recibe el foco', () => {
    const host = renderHost();
    act(() => {
      showAlert('Título', 'Mensaje', [{ text: 'Aceptar' }]);
    });
    const title = host.root
      .findAllByType(Text)
      .find(node => node.props.children === 'Título');
    expect(title?.props.accessibilityRole).toBe('header');
    const button = pressableByLabel(host, 'Aceptar');
    expect(button.props.accessibilityRole).toBe('button');
    expect(focusSpy).toHaveBeenCalled();
    act(() => host.unmount());
  });
});
