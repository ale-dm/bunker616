import React from 'react';
import { StyleSheet, Text } from 'react-native';
import renderer, { act } from 'react-test-renderer';

const mockReanimated = {
  sharedValues: [] as { value: string }[],
  animations: [] as { to: string; duration?: number }[],
};

jest.mock('react-native-reanimated', () => {
  const mockReact = require('react');
  const { View } = require('react-native');
  const AnimatedView = (props: { style?: unknown; children?: unknown }) =>
    mockReact.createElement(View, props);
  return {
    __esModule: true,
    default: { View: AnimatedView },
    useSharedValue: (initial: string) => {
      const ref = mockReact.useRef(null) as { current: { value: string } | null };
      if (!ref.current) {
        ref.current = { value: initial };
        mockReanimated.sharedValues.push(ref.current);
      }
      return ref.current;
    },
    useAnimatedStyle: (factory: () => object) => {
      const initial = factory();
      const live: Record<string, unknown> = {};
      for (const key of Object.keys(initial)) {
        Object.defineProperty(live, key, {
          enumerable: true,
          get: () => (factory() as Record<string, unknown>)[key],
        });
      }
      return live;
    },
    withTiming: (toValue: string, config?: { duration?: number }) => {
      mockReanimated.animations.push({ to: toValue, duration: config?.duration });
      return toValue;
    },
  };
});

import { ReaderSurface } from '../src/features/reader/components/ReaderSurface';

function renderSurface(background: 'black' | 'sepia' | 'white' | 'dynamic', color: string) {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(
      <ReaderSurface background={background} color={color}>
        <Text>Página</Text>
      </ReaderSurface>,
    );
  });
  return tree;
}

function rootStyle(tree: renderer.ReactTestRenderer) {
  return tree.root.findAll(node => node.props.style && node.props.children).at(0)!.props.style;
}

beforeEach(() => {
  mockReanimated.sharedValues = [];
  mockReanimated.animations = [];
});

describe('ReaderSurface', () => {
  it('anima solo en Dinámico y deja de usarlo al pasar a un fondo fijo sin quitar el estilo animado', () => {
    const tree = renderSurface('dynamic', '#123456');
    expect(mockReanimated.sharedValues).toHaveLength(1);
    expect(mockReanimated.animations).toEqual([{ to: '#123456', duration: 350 }]);
    expect(mockReanimated.sharedValues[0].value).toBe('#123456');

    const animatedStyle = StyleSheet.flatten(rootStyle(tree)[1]);
    expect(animatedStyle.backgroundColor).toBe('#123456');

    act(() => {
      tree.update(
        <ReaderSurface background="black" color="#000000">
          <Text>Página</Text>
        </ReaderSurface>,
      );
    });

    expect(mockReanimated.sharedValues[0].value).toBe('#000000');
    expect(mockReanimated.animations).toHaveLength(1);
    const fixedStyle = StyleSheet.flatten(rootStyle(tree)[1]);
    expect(fixedStyle.backgroundColor).toBe('#000000');

    act(() => {
      tree.update(
        <ReaderSurface background="sepia" color="#F4ECD8">
          <Text>Página</Text>
        </ReaderSurface>,
      );
    });
    expect(mockReanimated.sharedValues[0].value).toBe('#F4ECD8');
    expect(mockReanimated.animations).toHaveLength(1);
    act(() => tree.unmount());
  });
});
