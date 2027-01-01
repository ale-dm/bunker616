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

const mockGetPageEdgeColor = jest.fn<Promise<string | null>, [string, Record<string, string>?]>();

jest.mock('../src/shared/native/appNative', () => ({
  getPageEdgeColor: (source: string, headers?: Record<string, string>) =>
    mockGetPageEdgeColor(source, headers),
}));

jest.mock('react-native-blob-util', () => ({
  __esModule: true,
  default: { fs: { dirs: { DocumentDir: '/doc', CacheDir: '/cache' } } },
}));

import {
  getReaderBackground,
  nextReaderBackground,
  setReaderBackground,
} from '../src/features/reader/readerBackground';
import {
  blendPageColors,
  clearPageColorCache,
  requestPageColor,
  visiblePageIndices,
} from '../src/features/reader/dynamicBackground';
import {
  DynamicColorSource,
  useDynamicBackground,
} from '../src/features/reader/hooks/useDynamicBackground';
import { buildReadingGroups } from '../src/features/reader/pageGroups';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function ColorProbe({
  enabled = true,
  bookId = 'book-1',
  sources,
}: {
  enabled?: boolean;
  bookId?: string;
  sources: DynamicColorSource[];
}) {
  const color = useDynamicBackground({ enabled, bookId, sources });
  return <Text>{color ?? 'none'}</Text>;
}

function probeColor(tree: renderer.ReactTestRenderer): string {
  return String(tree.root.findByType(Text).props.children);
}

function renderProbe(props: React.ComponentProps<typeof ColorProbe>) {
  let tree!: renderer.ReactTestRenderer;
  act(() => {
    tree = renderer.create(<ColorProbe {...props} />);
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
  mockGetPageEdgeColor.mockReset();
  clearPageColorCache();
});

describe('fondo del lector guardado', () => {
  it('lee el valor nuevo y los publicados, y guarda Dinámico', async () => {
    expect(await getReaderBackground()).toBe('black');
    mockStore.set('bunker616.readerBackground', 'sepia');
    expect(await getReaderBackground()).toBe('sepia');
    mockStore.set('bunker616.readerBackground', 'white');
    expect(await getReaderBackground()).toBe('white');
    mockStore.set('bunker616.readerBackground', 'otro');
    expect(await getReaderBackground()).toBe('black');

    await setReaderBackground('dynamic');
    expect(mockStore.get('bunker616.readerBackground')).toBe('dynamic');
    expect(await getReaderBackground()).toBe('dynamic');
    expect(nextReaderBackground('white')).toBe('dynamic');
    expect(nextReaderBackground('dynamic')).toBe('black');
  });

  it('funciona en los presets y sigue leyendo los antiguos', async () => {
    const { resolvePrefs, savePreset } = require('../src/features/reader/readerPresets');
    await setReaderBackground('dynamic');
    const global = await resolvePrefs(undefined, 'series-1');
    expect(global.background).toBe('dynamic');

    mockStore.set(
      'bunker616.readerPresets',
      JSON.stringify({ libraries: {}, series: { 'series-old': { background: 'sepia' } } }),
    );
    expect((await resolvePrefs(undefined, 'series-old')).background).toBe('sepia');

    await savePreset({ type: 'series', id: 'series-dynamic' }, { ...global, background: 'dynamic' });
    expect((await resolvePrefs(undefined, 'series-dynamic')).background).toBe('dynamic');
  });

  it('la copia de seguridad incluye la clave del fondo', () => {
    const { BACKUP_KEYS } = require('../src/features/settings/backup');
    expect(BACKUP_KEYS).toContain('bunker616.readerBackground');
  });
});

describe('páginas visibles para el color', () => {
  it('elige una, las dos de la vista doble o la de webtoon y ninguna en el fin', () => {
    const portrait = { width: 800, height: 1200 };
    const spread = { width: 1600, height: 1200 };
    const pages = [portrait, spread, portrait, portrait];
    const single = buildReadingGroups(pages, false, true, false, true);
    expect(visiblePageIndices('paged', single, 1, 1, pages.length)).toEqual([1]);
    expect(visiblePageIndices('paged', single, 1, 1, pages.length)).toEqual([1]);

    const split = buildReadingGroups(pages, false, true, true, true);
    expect(visiblePageIndices('paged', split, 2, 2, pages.length)).toEqual([1]);
    expect(visiblePageIndices('paged', split, 3, 2, pages.length)).toEqual([2]);

    const double = buildReadingGroups(pages, true, true, false, true);
    expect(visiblePageIndices('paged', double, 1, 1, pages.length)).toEqual([1, 2]);
    expect(visiblePageIndices('paged', double, double.length - 1, pages.length, pages.length)).toEqual(
      [],
    );

    expect(visiblePageIndices('webtoon', single, 0, 2, pages.length)).toEqual([2]);
    expect(visiblePageIndices('webtoon', single, 0, pages.length, pages.length)).toEqual([]);
  });

  it('mezcla el color de las dos páginas y usa el que haya si falta una', () => {
    expect(blendPageColors(['#000000', '#FFFFFF'])).toBe('#808080');
    expect(blendPageColors(['#123456', null])).toBe('#123456');
    expect(blendPageColors([null, undefined])).toBeNull();
  });
});

describe('color dinámico de la página', () => {
  it('pide el color una vez por página y lo mezcla en doble página', async () => {
    mockGetPageEdgeColor.mockImplementation(async source => {
      if (source.endsWith('1')) {
        return '#000000';
      }
      return '#FFFFFF';
    });

    const tree = renderProbe({
      sources: [
        { uri: 'https://example.test/page-1', headers: { Authorization: 'Bearer secreto' } },
        { uri: 'https://example.test/page-2', headers: { Authorization: 'Bearer secreto' } },
      ],
    });
    await settle();
    expect(probeColor(tree)).toBe('#808080');
    expect(mockGetPageEdgeColor).toHaveBeenCalledTimes(2);
    expect(mockGetPageEdgeColor).toHaveBeenCalledWith(
      'https://example.test/page-1',
      { Authorization: 'Bearer secreto' },
    );

    act(() => {
      tree.update(<ColorProbe sources={[{ uri: 'https://example.test/page-1' }]} />);
    });
    await settle();
    expect(probeColor(tree)).toBe('#000000');
    expect(mockGetPageEdgeColor).toHaveBeenCalledTimes(2);
    unmount(tree);
  });

  it('descarta las respuestas que llegan tarde', async () => {
    const pageA = deferred<string | null>();
    const pageB = deferred<string | null>();
    const pageC = deferred<string | null>();
    mockGetPageEdgeColor.mockImplementation(source => {
      if (source.endsWith('/a')) {
        return pageA.promise;
      }
      if (source.endsWith('/b')) {
        return pageB.promise;
      }
      return pageC.promise;
    });

    const tree = renderProbe({ sources: [{ uri: '/a' }] });
    act(() => {
      tree.update(<ColorProbe sources={[{ uri: '/b' }]} />);
    });
    act(() => {
      tree.update(<ColorProbe sources={[{ uri: '/c' }]} />);
    });
    expect(mockGetPageEdgeColor).toHaveBeenCalledTimes(3);
    await act(async () => {
      pageC.resolve('#445566');
      await pageC.promise;
    });
    await settle();
    expect(probeColor(tree)).toBe('#445566');

    await act(async () => {
      pageB.resolve('#AABBCC');
      await pageB.promise;
    });
    await act(async () => {
      pageA.resolve('#112233');
      await pageA.promise;
    });
    await settle();
    expect(probeColor(tree)).toBe('#445566');
    unmount(tree);
  });

  it('mantiene el color anterior si la página falla o no da color', async () => {
    mockGetPageEdgeColor.mockResolvedValueOnce('#112233').mockRejectedValueOnce(new Error('fallo'));

    const tree = renderProbe({ sources: [{ uri: '/ok' }] });
    await settle();
    expect(probeColor(tree)).toBe('#112233');

    act(() => {
      tree.update(<ColorProbe sources={[{ uri: '/falla' }]} />);
    });
    await settle();
    expect(probeColor(tree)).toBe('#112233');

    mockGetPageEdgeColor.mockResolvedValueOnce('');
    act(() => {
      tree.update(<ColorProbe sources={[{ uri: '/vacia' }]} />);
    });
    await settle();
    expect(probeColor(tree)).toBe('#112233');
    unmount(tree);
  });

  it('vuelve a negro al cambiar de cómic y no pide nada si está apagado', async () => {
    mockGetPageEdgeColor.mockResolvedValue('#334455');
    const tree = renderProbe({ bookId: 'book-1', sources: [{ uri: '/uno' }] });
    await settle();
    expect(probeColor(tree)).toBe('#334455');

    act(() => {
      tree.update(<ColorProbe bookId="book-2" sources={[{ uri: '/dos' }]} enabled={false} />);
    });
    await settle();
    expect(probeColor(tree)).toBe('none');
    expect(mockGetPageEdgeColor).toHaveBeenCalledTimes(1);
    unmount(tree);
  });

  it('comparte peticiones en curso y no repite la caché', async () => {
    const pending = deferred<string | null>();
    mockGetPageEdgeColor.mockReturnValue(pending.promise);
    const first = requestPageColor('/misma', { Authorization: 'Bearer x' });
    const second = requestPageColor('/misma', { Authorization: 'Bearer x' });
    expect(mockGetPageEdgeColor).toHaveBeenCalledTimes(1);
    pending.resolve('#ABCDEF');
    expect(await first).toBe('#ABCDEF');
    expect(await second).toBe('#ABCDEF');
    expect(await requestPageColor('/misma')).toBe('#ABCDEF');
    expect(mockGetPageEdgeColor).toHaveBeenCalledTimes(1);
  });
});
