import React from 'react';
import { FlatList, Image, StyleSheet, Text } from 'react-native';
import renderer, { act } from 'react-test-renderer';

const mockStore = new Map<string, string>();

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: async (key: string) => (mockStore.has(key) ? mockStore.get(key)! : null),
    setItem: async (key: string, value: string) => {
      mockStore.set(key, value);
    },
    removeItem: async (key: string) => {
      mockStore.delete(key);
    },
  },
}));

const mockGetPageMargins = jest.fn<Promise<unknown>, [string, Record<string, string>?]>();

jest.mock('../src/shared/native/appNative', () => ({
  getPageMargins: (source: string, headers?: Record<string, string>) =>
    mockGetPageMargins(source, headers),
  getPageEdgeColor: jest.fn(),
}));

jest.mock('react-native-blob-util', () => ({
  __esModule: true,
  default: { fs: { dirs: { DocumentDir: '/doc', CacheDir: '/cache' } } },
}));

import {
  clearPageMarginsCache,
  computeCropLayout,
  getCroppedAspectRatio,
  getCroppedPageHeight,
  hasEffectiveCrop,
  normalizeCropRect,
  preloadMarginIndices,
  requestPageMargins,
} from '../src/features/reader/pageMargins';
import {
  PageMarginSource,
  usePageMargins,
} from '../src/features/reader/hooks/usePageMargins';
import { getCropMargins, setCropMargins } from '../src/features/reader/readerPrefs';
import { WebtoonReader } from '../src/features/reader/components/WebtoonReader';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function MarginsProbe({
  enabled = true,
  bookId = 'book-1',
  pageNumber = 1,
  sources,
}: {
  enabled?: boolean;
  bookId?: string;
  pageNumber?: number;
  sources: PageMarginSource[];
}) {
  const margins = usePageMargins({ enabled, bookId, sources });
  const rect = margins[pageNumber];
  return (
    <Text>
      {rect ? `${rect.left},${rect.top},${rect.right},${rect.bottom}` : 'none'}
    </Text>
  );
}

function probeText(tree: renderer.ReactTestRenderer): string {
  return String(tree.root.findByType(Text).props.children);
}

function renderProbe(props: React.ComponentProps<typeof MarginsProbe>) {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(<MarginsProbe {...props} />);
  });
  return tree;
}

function unmount(tree: renderer.ReactTestRenderer) {
  act(() => tree.unmount());
}

async function settle() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

beforeEach(() => {
  mockStore.clear();
  mockGetPageMargins.mockReset();
  clearPageMarginsCache();
});

describe('ajuste Recortar márgenes', () => {
  it('arranca apagado, guarda el valor y viaja en la copia de seguridad', async () => {
    expect(await getCropMargins()).toBe(false);
    await setCropMargins(true);
    expect(await getCropMargins()).toBe(true);
    expect(mockStore.get('bunker616.cropMargins')).toBe('true');
    await setCropMargins(false);
    expect(await getCropMargins()).toBe(false);
    expect(mockStore.get('bunker616.cropMargins')).toBe('false');

    const { BACKUP_KEYS } = require('../src/features/settings/backup');
    expect(BACKUP_KEYS).toContain('bunker616.cropMargins');
  });

  it('sigue el patrón de los presets y lee los antiguos sin el campo', async () => {
    const { resolvePrefs, savePreset } = require('../src/features/reader/readerPresets');
    const base = await resolvePrefs('lib-1', 'series-1');
    expect(base.cropMargins).toBe(false);

    await setCropMargins(true);
    mockStore.set(
      'bunker616.readerPresets',
      JSON.stringify({ libraries: {}, series: { 'series-old': { rtl: true } } }),
    );
    const oldSeries = await resolvePrefs(undefined, 'series-old');
    expect(oldSeries.cropMargins).toBe(true);

    await savePreset(
      { type: 'series', id: 'series-crop' },
      { ...base, cropMargins: false },
    );
    expect((await resolvePrefs(undefined, 'series-crop')).cropMargins).toBe(false);
  });
});

describe('geometría del recorte', () => {
  const crop = { left: 0.1, top: 0.1, right: 0.9, bottom: 0.9 };

  it('coloca la imagen completa para que se vea solo el contenido con contain', () => {
    const layout = computeCropLayout(600, 900, 2 / 3, crop, 'contain');
    expect(layout).not.toBeNull();
    expect(layout!.boxLeft).toBeCloseTo(0);
    expect(layout!.boxTop).toBeCloseTo(0);
    expect(layout!.boxWidth).toBeCloseTo(600);
    expect(layout!.boxHeight).toBeCloseTo(900);
    expect(layout!.width).toBeCloseTo(750);
    expect(layout!.height).toBeCloseTo(1125);
    expect(layout!.left).toBeCloseTo(-75);
    expect(layout!.top).toBeCloseTo(-112.5);
  });

  it('recorta con contain y cover respetando la proporción de la página recortada', () => {
    const narrowCrop = { left: 0.2, top: 0, right: 0.8, bottom: 1 };
    const contain = computeCropLayout(1000, 1000, 1, narrowCrop, 'contain');
    expect(contain).not.toBeNull();
    expect(contain!.boxLeft).toBeCloseTo(200);
    expect(contain!.boxTop).toBeCloseTo(0);
    expect(contain!.boxWidth).toBeCloseTo(600);
    expect(contain!.boxHeight).toBeCloseTo(1000);
    expect(contain!.left).toBeCloseTo(-200);
    expect(contain!.top).toBeCloseTo(0);
    expect(contain!.width).toBeCloseTo(1000);
    expect(contain!.height).toBeCloseTo(1000);

    const cover = computeCropLayout(1000, 1000, 1, narrowCrop, 'cover');
    expect(cover).not.toBeNull();
    expect(cover!.boxLeft).toBeCloseTo(0);
    expect(cover!.boxTop).toBeCloseTo(0);
    expect(cover!.boxWidth).toBeCloseTo(1000);
    expect(cover!.boxHeight).toBeCloseTo(1000);
    expect(cover!.left).toBeCloseTo(-333.3333, 3);
    expect(cover!.top).toBeCloseTo(-333.3333, 3);
    expect(cover!.width).toBeCloseTo(1666.6667, 3);
    expect(cover!.height).toBeCloseTo(1666.6667, 3);
  });

  it('con contain la caja visible no deja ver ningún píxel fuera del contenido', () => {
    const verticalCrop = { left: 0.1, top: 0.15, right: 0.9, bottom: 0.85 };
    const layout = computeCropLayout(400, 800, 2 / 3, verticalCrop, 'contain');
    expect(layout).not.toBeNull();
    expect(layout!.boxWidth).toBeCloseTo(400);
    expect(layout!.boxHeight).toBeCloseTo(525);
    expect(layout!.boxTop).toBeCloseTo(137.5);
    expect(layout!.boxHeight).toBeLessThan(800);

    const visibleLeft = -layout!.left / layout!.width;
    const visibleRight = (layout!.boxWidth - layout!.left) / layout!.width;
    const visibleTop = -layout!.top / layout!.height;
    const visibleBottom = (layout!.boxHeight - layout!.top) / layout!.height;
    expect(visibleLeft).toBeCloseTo(verticalCrop.left);
    expect(visibleRight).toBeCloseTo(verticalCrop.right);
    expect(visibleTop).toBeCloseTo(verticalCrop.top);
    expect(visibleBottom).toBeCloseTo(verticalCrop.bottom);
  });

  it('calcula la proporción y la altura en webtoon', () => {
    expect(getCroppedAspectRatio(1, { left: 0.1, top: 0.2, right: 0.9, bottom: 0.8 })).toBeCloseTo(
      4 / 3,
    );
    expect(
      getCroppedPageHeight(300, 1, { left: 0.1, top: 0.2, right: 0.9, bottom: 0.8 }),
    ).toBeCloseTo(225);
    expect(computeCropLayout(0, 100, 1, crop, 'contain')).toBeNull();
    expect(computeCropLayout(100, 100, 0, crop, 'contain')).toBeNull();
  });

  it('rechaza fracciones inválidas o fuera de los límites', () => {
    expect(normalizeCropRect(crop)).toEqual(crop);
    expect(normalizeCropRect({ left: 0, top: 0, right: 1, bottom: 1 })).toEqual({
      left: 0,
      top: 0,
      right: 1,
      bottom: 1,
    });
    expect(hasEffectiveCrop({ left: 0, top: 0, right: 1, bottom: 1 })).toBe(false);
    expect(hasEffectiveCrop(crop)).toBe(true);

    expect(normalizeCropRect(null)).toBeNull();
    expect(normalizeCropRect('0,0,1,1')).toBeNull();
    expect(normalizeCropRect({ left: NaN, top: 0, right: 1, bottom: 1 })).toBeNull();
    expect(normalizeCropRect({ left: -0.1, top: 0, right: 1, bottom: 1 })).toBeNull();
    expect(normalizeCropRect({ left: 0, top: 0, right: 1.1, bottom: 1 })).toBeNull();
    expect(normalizeCropRect({ left: 0.6, top: 0, right: 0.4, bottom: 1 })).toBeNull();
    expect(normalizeCropRect({ left: 0, top: 0.6, right: 1, bottom: 0.4 })).toBeNull();
    expect(normalizeCropRect({ left: 0.3, top: 0, right: 1, bottom: 1 })).toBeNull();
    expect(normalizeCropRect({ left: 0, top: 0, right: 0.4, bottom: 1 })).toBeNull();
  });

  it('elige la ventana de páginas a analizar alrededor de la actual', () => {
    expect(preloadMarginIndices(0, 10)).toEqual([0, 1, 2, 3]);
    expect(preloadMarginIndices(5, 10)).toEqual([4, 5, 6, 7, 8]);
    expect(preloadMarginIndices(9, 10)).toEqual([8, 9]);
    expect(preloadMarginIndices(0, 0)).toEqual([]);
  });
});

describe('análisis de márgenes con caché', () => {
  const rect = { left: 0.1, top: 0.1, right: 0.9, bottom: 0.9 };

  it('no cachea un fallo ni un resultado inválido, pero sí el análisis sin recorte', async () => {
    mockGetPageMargins
      .mockResolvedValueOnce({ left: NaN, top: 0, right: 1, bottom: 1 })
      .mockResolvedValueOnce(rect)
      .mockResolvedValueOnce({ left: 0, top: 0, right: 1, bottom: 1 })
      .mockRejectedValueOnce(new Error('corte de red'))
      .mockResolvedValueOnce(rect)
      .mockResolvedValueOnce(null);
    expect(await requestPageMargins('/invalida')).toBeNull();
    expect(await requestPageMargins('/invalida')).toEqual(rect);
    expect(await requestPageMargins('/entera')).toBeNull();
    expect(await requestPageMargins('/entera')).toBeNull();
    expect(await requestPageMargins('/falla')).toBeNull();
    expect(await requestPageMargins('/falla')).toEqual(rect);
    expect(await requestPageMargins('/sincorte')).toBeNull();
    expect(await requestPageMargins('/sincorte')).toBeNull();
    expect(mockGetPageMargins).toHaveBeenCalledTimes(6);
  });

  it('cachea el resultado y comparte peticiones en curso', async () => {
    const pending = deferred<unknown>();
    mockGetPageMargins.mockReturnValueOnce(pending.promise);
    const first = requestPageMargins('/misma', { Authorization: 'Bearer secreto' });
    const second = requestPageMargins('/misma', { Authorization: 'Bearer secreto' });
    expect(mockGetPageMargins).toHaveBeenCalledTimes(1);
    expect(mockGetPageMargins).toHaveBeenCalledWith('/misma', { Authorization: 'Bearer secreto' });
    pending.resolve(rect);
    expect(await first).toEqual(rect);
    expect(await second).toEqual(rect);
    expect(await requestPageMargins('/misma')).toEqual(rect);
    expect(mockGetPageMargins).toHaveBeenCalledTimes(1);
  });
});

describe('hook de márgenes por página', () => {
  it('apagado no pide nada y deja las páginas enteras', async () => {
    const tree = renderProbe({
      enabled: false,
      sources: [{ pageNumber: 1, uri: '/pagina-1' }],
    });
    await settle();
    expect(probeText(tree)).toBe('none');
    expect(mockGetPageMargins).not.toHaveBeenCalled();
    unmount(tree);
  });

  it('actualiza cada página y descarta respuestas tardías', async () => {
    const first = deferred<unknown>();
    const second = deferred<unknown>();
    mockGetPageMargins.mockImplementation(source => {
      if (source === '/a') {
        return first.promise;
      }
      return second.promise;
    });
    const tree = renderProbe({
      sources: [{ pageNumber: 1, uri: '/a' }],
    });
    act(() => {
      tree.update(
        <MarginsProbe sources={[{ pageNumber: 1, uri: '/b' }]} />,
      );
    });
    await act(async () => {
      second.resolve({ left: 0.1, top: 0.2, right: 0.9, bottom: 0.8 });
      await second.promise;
    });
    await settle();
    expect(probeText(tree)).toBe('0.1,0.2,0.9,0.8');

    await act(async () => {
      first.resolve({ left: 0.2, top: 0.2, right: 0.8, bottom: 0.8 });
      await first.promise;
    });
    await settle();
    expect(probeText(tree)).toBe('0.1,0.2,0.9,0.8');
    unmount(tree);
  });

  it('sin recorte no aplica nada y al cambiar de cómic vuelve a empezar', async () => {
    mockGetPageMargins.mockResolvedValueOnce(null);
    const tree = renderProbe({
      bookId: 'book-1',
      sources: [{ pageNumber: 1, uri: '/sin-recorte' }],
    });
    await settle();
    expect(probeText(tree)).toBe('none');

    mockGetPageMargins.mockResolvedValueOnce({
      left: 0.1,
      top: 0.1,
      right: 0.9,
      bottom: 0.9,
    });
    act(() => {
      tree.update(
        <MarginsProbe
          bookId="book-2"
          sources={[{ pageNumber: 1, uri: '/con-recorte' }]}
        />,
      );
    });
    await settle();
    expect(probeText(tree)).toBe('0.1,0.1,0.9,0.9');
    unmount(tree);
  });
});

describe('webtoon al llegar el recorte', () => {
  const pages = [
    { number: 1, fileName: '1.jpg', mediaType: 'image/jpeg', width: 1000, height: 1500 },
  ];
  const crop = { left: 0.1, top: 0.2, right: 0.9, bottom: 0.8 };
  const baseProps = {
    pages,
    getPageSource: () => ({ uri: '/pagina-1' }),
    backgroundColor: '#000000',
    initialPageIndex: 0,
    onPageIndexChange: jest.fn(),
    onTapCenter: jest.fn(),
  };

  it('mantiene la posición de lectura solo con el ajuste activo', () => {
    let off!: renderer.ReactTestRenderer;
    act(() => {
      off = renderer.create(<WebtoonReader {...baseProps} cropEnabled={false} />);
    });
    expect(
      off.root.findByType(FlatList).props.maintainVisibleContentPosition,
    ).toBeUndefined();
    act(() => off.unmount());

    let on!: renderer.ReactTestRenderer;
    act(() => {
      on = renderer.create(
        <WebtoonReader
          {...baseProps}
          cropEnabled
          getPageCrop={() => crop}
        />,
      );
    });
    expect(
      on.root.findByType(FlatList).props.maintainVisibleContentPosition,
    ).toEqual({ minIndexForVisible: 0 });
    act(() => on.unmount());
  });

  it('no remonta la imagen cuando llega el recorte y cambia la altura', () => {
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        <WebtoonReader {...baseProps} cropEnabled getPageCrop={() => null} />,
      );
    });
    const before = tree.root.findByType(Image);
    const beforeHeight = StyleSheet.flatten(before.parent!.props.style).height;
    act(() => {
      tree.update(
        <WebtoonReader {...baseProps} cropEnabled getPageCrop={() => crop} />,
      );
    });
    const after = tree.root.findByType(Image);
    const afterHeight = StyleSheet.flatten(after.parent!.props.style).height;
    expect(after).toBe(before);
    expect(afterHeight).toBeLessThan(beforeHeight);
    act(() => tree.unmount());
  });
});
