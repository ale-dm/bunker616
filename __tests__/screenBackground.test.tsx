import React from 'react';
import { StyleSheet, View } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import { ScreenBackground } from '../src/shared/components/ScreenBackground';
import { darkColors, lightColors } from '../src/shared/theme/colors';

let mockColors = darkColors;

jest.mock('../src/shared/theme', () => ({
  useTheme: () => ({ colors: mockColors }),
}));

function renderBackground() {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      <ScreenBackground>
        <></>
      </ScreenBackground>,
    );
  });
  return tree;
}

describe('ScreenBackground', () => {
  afterEach(() => {
    mockColors = darkColors;
  });

  it('en oscuro pinta el degradado fijo sobre el negro de base', () => {
    mockColors = darkColors;
    const tree = renderBackground();
    const style = StyleSheet.flatten(tree.root.findByType(View).props.style);
    expect(style.backgroundColor).toBe('#000000');
    expect(style.backgroundImage).toBe(darkColors.backgroundGradient);
    act(() => tree.unmount());
  });

  it('en claro pinta blanco liso sin degradado', () => {
    mockColors = lightColors;
    const tree = renderBackground();
    const style = StyleSheet.flatten(tree.root.findByType(View).props.style);
    expect(style.backgroundColor).toBe('#FFFFFF');
    expect(style.backgroundImage).toBeUndefined();
    act(() => tree.unmount());
  });
});
