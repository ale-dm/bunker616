import React from 'react';
import { Text } from 'react-native';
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

const mockGetPageMargins = jest.fn<Promise<unknown>, [string, string?]>();

jest.mock('../src/shared/native/appNative', () => ({
  getPageMargins: (source: string, authorization?: string) =>
    mockGetPageMargins(source, authorization),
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
    expect(layout!.width).toBeCloseTo(750);
    expect(layout!.height).toBeCloseTo(1125);
    expect(layout!.left).toBeCloseTo(-75);
    expect(layout!.top).toBeCloseTo(-112.5);
  });

  it('recorta con contain y cover respetando la proporción de la página recortada', () => {
    const narrowCrop = { left: 0.2, top: 0, right: 0.8, bottom: 1 };
    const contain = computeCropLayout(1000, 1000, 1, narrowCrop, 'contain');
    expect(contain).not.toBeNull();
    expect(contain!.left).toBeCloseTo(0);
    expect(contain!.top).toBeCloseTo(0);
    expect(contain!.width).toBeCloseTo(1000);
    expect(contain!.height).toBeCloseTo(1000);

    const cover = computeCropLayout(1000, 1000, 1, narrowCrop, 'cover');
    expect(cover).not.toBeNull();
    expect(cover!.left).toBeCloseTo(-333.3333, 3);
    expect(cover!.top).toBeCloseTo(-333.3333, 3);
    expect(cover!.width).toBeCloseTo(1666.6667, 3);
    expect(cover!.height).toBeCloseTo(1666.6667, 3);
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
  it('descarta fracciones inválidas, página entera y fallos', async () => {
    mockGetPageMargins
      .mockResolvedValueOnce({ left: NaN, top: 0, right: 1, bottom: 1 })
      .mockResolvedValueOnce({ left: 0, top: 0, right: 1, bottom: 1 })
      .mockRejectedValueOnce(new Error('fallo'));
    expect(await requestPageMargins('/invalida')).toBeNull();
    expect(await requestPageMargins('/entera')).toBeNull();
    expect(await requestPageMargins('/falla')).toBeNull();
    expect(mockGetPageMargins).toHaveBeenCalledTimes(3);
  });

  it('cachea el resultado, también el «sin recorte», y comparte peticiones en curso', async () => {
    const pending = deferred<unknown>();
    mockGetPageMargins.mockReturnValueOnce(pending.promise);
    const first = requestPageMargins('/misma', 'Bearer secreto');
    const second = requestPageMargins('/misma', 'Bearer secreto');
    expect(mockGetPageMargins).toHaveBeenCalledTimes(1);
    expect(mockGetPageMargins).toHaveBeenCalledWith('/misma', 'Bearer secreto');
    const rect = { left: 0.1, top: 0.1, right: 0.9, bottom: 0.9 };
    pending.resolve(rect);
    expect(await first).toEqual(rect);
    expect(await second).toEqual(rect);
    expect(await requestPageMargins('/misma')).toEqual(rect);
    expect(mockGetPageMargins).toHaveBeenCalledTimes(1);

    mockGetPageMargins.mockResolvedValueOnce(null);
    expect(await requestPageMargins('/sincorte')).toBeNull();
    expect(await requestPageMargins('/sincorte')).toBeNull();
    expect(mockGetPageMargins).toHaveBeenCalledTimes(2);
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
