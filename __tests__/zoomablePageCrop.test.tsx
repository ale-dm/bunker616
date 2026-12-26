import React from 'react';
import { Image, StyleSheet } from 'react-native';
import renderer, { act } from 'react-test-renderer';

jest.mock('../src/shared/native/appNative', () => ({
  getPageMargins: jest.fn(),
  getPageEdgeColor: jest.fn(),
}));

jest.mock('react-native-gesture-handler', () => {
  const makeGesture = () => {
    const gesture: Record<string, unknown> = {};
    for (const method of ['onUpdate', 'onEnd', 'enabled', 'numberOfTaps']) {
      gesture[method] = () => gesture;
    }
    return gesture;
  };
  return {
    Gesture: {
      Pinch: makeGesture,
      Pan: makeGesture,
      Tap: makeGesture,
      Exclusive: (...gestures: unknown[]) => gestures[0],
      Simultaneous: (...gestures: unknown[]) => gestures[0],
    },
    GestureDetector: ({ children }: { children: React.ReactNode }) => children,
  };
});

jest.mock('react-native-reanimated', () => {
  const { View, Image: MockImage } = require('react-native');
  return {
    __esModule: true,
    default: { View, Image: MockImage },
    runOnJS: (fn: unknown) => fn,
    useAnimatedStyle: (factory: () => unknown) => factory(),
    useSharedValue: (value: unknown) => ({ value }),
    withTiming: (value: unknown) => value,
  };
});

import { ZoomablePage } from '../src/features/reader/components/ZoomablePage';
import { computeCropLayout } from '../src/features/reader/pageMargins';

const crop = { left: 0.1, top: 0.15, right: 0.9, bottom: 0.85 };

describe('ZoomablePage con márgenes', () => {
  it('recorta la caja visible con contain y no remonta la imagen al llegar el recorte', () => {
    const baseProps = {
      source: { uri: '/pagina' },
      onTap: jest.fn(),
      width: 400,
      height: 800,
      fitMode: 'contain' as const,
      imageAspect: 2 / 3,
      cropEnabled: true,
    };
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(<ZoomablePage {...baseProps} crop={null} />);
    });
    const before = tree.root.findByType(Image);
    const beforeBox = StyleSheet.flatten(before.parent!.props.style);
    expect(beforeBox.width).toBeCloseTo(400);
    expect(beforeBox.height).toBeCloseTo(600);
    expect(beforeBox.top).toBeCloseTo(100);

    act(() => {
      tree.update(<ZoomablePage {...baseProps} crop={crop} />);
    });
    const after = tree.root.findByType(Image);
    const afterBox = StyleSheet.flatten(after.parent!.props.style);
    const expected = computeCropLayout(400, 800, 2 / 3, crop, 'contain')!;
    expect(after).toBe(before);
    expect(afterBox.width).toBeCloseTo(expected.boxWidth);
    expect(afterBox.height).toBeCloseTo(expected.boxHeight);
    expect(afterBox.top).toBeCloseTo(expected.boxTop);
    expect(afterBox.left).toBeCloseTo(expected.boxLeft);
  });

  it('con el ajuste apagado deja la imagen como antes aunque haya un recorte', () => {
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <ZoomablePage
          source={{ uri: '/pagina' }}
          onTap={jest.fn()}
          width={400}
          height={800}
          fitMode="cover"
          imageAspect={2 / 3}
          cropEnabled={false}
          crop={crop}
        />,
      );
    });
    const image = tree.root.findByType(Image);
    const style = StyleSheet.flatten(image.props.style);
    expect(style.width).toBe(400);
    expect(style.height).toBe(800);
    expect(image.props.resizeMode).toBe('cover');
  });
});
