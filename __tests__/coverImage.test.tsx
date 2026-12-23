import React from 'react';
import { Image, StyleSheet } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import { CoverImage } from '../src/shared/components';
import {
  isCoverCached,
  markCoverCached,
  resetCoverCacheForTests,
  shouldFadeCover,
} from '../src/shared/components/coverLoadCache';

const mockReanimated = {
  reducedMotion: false,
  animations: [] as { to: number; duration?: number }[],
  sharedValues: [] as { value: number }[],
};

jest.mock('react-native-reanimated', () => {
  const mockReact = jest.requireActual('react');
  const { Image: MockImage } = jest.requireActual('react-native');
  const AnimatedImage = (props: object) => mockReact.createElement(MockImage, props);
  return {
    __esModule: true,
    default: { Image: AnimatedImage },
    ReduceMotion: { System: 'system' },
    useReducedMotion: () => mockReanimated.reducedMotion,
    useSharedValue: (initial: number) => {
      const value = { value: initial };
      mockReanimated.sharedValues.push(value);
      return value;
    },
    useAnimatedStyle: (factory: () => object) => factory(),
    withTiming: (toValue: number, config?: { duration?: number }) => {
      mockReanimated.animations.push({ to: toValue, duration: config?.duration });
      return toValue;
    },
  };
});

jest.mock('../src/features/auth/AuthContext', () => ({
  useAuth: () => ({
    credentials: {
      id: 'server-1',
      baseUrl: 'https://example.test',
      email: 'user',
      password: 'secret',
    },
  }),
}));

jest.mock('../src/shared/theme', () => ({
  useTheme: () => ({ colors: { tertiaryBackground: '#E5E5EA' } }),
}));

const STYLE = { width: 100, height: 150 };

let now = 1_000;

beforeEach(() => {
  resetCoverCacheForTests();
  mockReanimated.reducedMotion = false;
  mockReanimated.animations = [];
  mockReanimated.sharedValues = [];
  now = 1_000;
  jest.spyOn(Date, 'now').mockImplementation(() => now);
});

afterEach(() => {
  jest.restoreAllMocks();
});

function renderCover(uri: string) {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(<CoverImage uri={uri} style={STYLE} />);
  });
  return tree;
}

describe('shouldFadeCover', () => {
  it('funde una portada nueva que tarda en cargar', () => {
    expect(shouldFadeCover('https://example.test/a.jpg', 500, false)).toBe(true);
  });

  it('no funde si ya estaba en caché, si tarda casi nada o si hay animaciones reducidas', () => {
    markCoverCached('https://example.test/a.jpg');
    expect(shouldFadeCover('https://example.test/a.jpg', 500, false)).toBe(false);
    expect(shouldFadeCover('https://example.test/b.jpg', 50, false)).toBe(false);
    expect(shouldFadeCover('https://example.test/b.jpg', 500, true)).toBe(false);
  });
});

describe('CoverImage', () => {
  it('reserva el hueco con el color del tema y desactiva el fundido nativo', () => {
    const tree = renderCover('https://example.test/a.jpg');
    const placeholder = tree.root.children[0] as renderer.ReactTestInstance;
    expect(StyleSheet.flatten(placeholder.props.style)).toMatchObject({
      width: 100,
      height: 150,
      backgroundColor: '#E5E5EA',
    });
    const image = tree.root.findByType(Image);
    expect(image.props.fadeDuration).toBe(0);
  });

  it('funde una portada nueva una sola vez y la marca en caché', () => {
    const uri = 'https://example.test/a.jpg';
    const tree = renderCover(uri);
    expect(mockReanimated.sharedValues[0].value).toBe(0);

    now += 500;
    act(() => {
      tree.root.findByType(Image).props.onLoad();
    });

    expect(mockReanimated.animations).toEqual([{ to: 1, duration: 180 }]);
    expect(mockReanimated.sharedValues[0].value).toBe(1);
    expect(isCoverCached(uri)).toBe(true);
  });

  it('muestra al momento y sin fundido una portada que ya estaba en caché', () => {
    const uri = 'https://example.test/a.jpg';
    markCoverCached(uri);
    const tree = renderCover(uri);

    expect(mockReanimated.sharedValues[0].value).toBe(1);
    now += 500;
    act(() => {
      tree.root.findByType(Image).props.onLoad();
    });
    expect(mockReanimated.animations).toEqual([]);
  });

  it('al cambiar la portada de una celda reciclada no conserva opacidad ni funde la anterior', () => {
    const cachedUri = 'https://example.test/cached.jpg';
    const newUri = 'https://example.test/new.jpg';
    markCoverCached(cachedUri);

    const tree = renderCover(cachedUri);
    expect(mockReanimated.sharedValues[0].value).toBe(1);

    act(() => {
      tree.update(<CoverImage uri={newUri} style={STYLE} />);
    });
    // La portada nueva arranca oculta sobre el hueco liso, sin heredar el 1
    // de la anterior.
    expect(mockReanimated.sharedValues[1].value).toBe(0);
    expect(mockReanimated.animations).toEqual([]);

    now += 500;
    act(() => {
      tree.root.findByType(Image).props.onLoad();
    });
    expect(mockReanimated.animations).toEqual([{ to: 1, duration: 180 }]);
    expect(isCoverCached(newUri)).toBe(true);

    act(() => {
      tree.update(<CoverImage uri={cachedUri} style={STYLE} />);
    });
    expect(mockReanimated.sharedValues[2].value).toBe(1);
    act(() => {
      tree.root.findByType(Image).props.onLoad();
    });
    expect(mockReanimated.animations).toHaveLength(1);
  });

  it('con animaciones reducidas no funde aunque la portada sea nueva', () => {
    mockReanimated.reducedMotion = true;
    const tree = renderCover('https://example.test/a.jpg');
    expect(mockReanimated.sharedValues[0].value).toBe(1);
    now += 500;
    act(() => {
      tree.root.findByType(Image).props.onLoad();
    });
    expect(mockReanimated.animations).toEqual([]);
  });

  it('con la portada vacía mantiene el hueco y no pinta imagen', () => {
    const tree = renderCover('');
    expect(tree.root.findAllByType(Image)).toHaveLength(0);
    expect(tree.root.children).toHaveLength(1);
  });
});
