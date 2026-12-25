import AsyncStorage from '@react-native-async-storage/async-storage';
import { getDefaultReadingDirection } from './readingDirection';
import { getReaderBackground, ReaderBackground } from './readerBackground';
import { FitMode, getCropMargins, getFitMode, PageLayout } from './readerPrefs';

export interface ReaderPrefs {
  readerMode: 'paged' | 'webtoon';
  rtl: boolean;
  pageLayout: PageLayout;
  fitMode: FitMode;
  background: ReaderBackground;
  cropMargins: boolean;
}

type Overrides = Partial<ReaderPrefs>;

interface PresetStore {
  libraries: Record<string, Overrides>;
  series: Record<string, Overrides>;
}

const KEY = 'bunker616.readerPresets';

function normalizePageLayout(value: unknown): PageLayout | undefined {
  return value === 'single' || value === 'double' || value === 'auto' ? value : undefined;
}

// Los presets antiguos guardaban doublePage como booleano. Se leen igual:
// true = 2 páginas y false = 1 página.
function normalizeOverrides(raw: unknown): Overrides {
  if (!raw || typeof raw !== 'object') {
    return {};
  }
  const { doublePage, ...rest } = raw as Record<string, unknown>;
  const override = { ...rest } as Overrides;
  const layout = normalizePageLayout(rest.pageLayout);
  if (layout) {
    override.pageLayout = layout;
  } else if (typeof doublePage === 'boolean') {
    override.pageLayout = doublePage ? 'double' : 'single';
  } else {
    delete override.pageLayout;
  }
  return override;
}

function normalizeRecord(raw: unknown): Record<string, Overrides> {
  if (!raw || typeof raw !== 'object') {
    return {};
  }
  return Object.fromEntries(
    Object.entries(raw).map(([id, overrides]) => [id, normalizeOverrides(overrides)]),
  );
}

async function readStore(): Promise<PresetStore> {
  const raw = await AsyncStorage.getItem(KEY);
  if (!raw) {
    return { libraries: {}, series: {} };
  }
  const parsed = JSON.parse(raw);
  return {
    libraries: normalizeRecord(parsed?.libraries),
    series: normalizeRecord(parsed?.series),
  };
}

async function writeStore(store: PresetStore) {
  await AsyncStorage.setItem(KEY, JSON.stringify(store));
}

export async function getGlobalPrefs(): Promise<ReaderPrefs> {
  const [direction, background, fitMode, cropMargins] = await Promise.all([
    getDefaultReadingDirection(),
    getReaderBackground(),
    getFitMode(),
    getCropMargins(),
  ]);
  return {
    readerMode: 'paged',
    rtl: direction === 'rtl',
    pageLayout: 'single',
    fitMode,
    background,
    cropMargins,
  };
}

// Orden de prioridad: serie > biblioteca > ajustes globales.
export async function resolvePrefs(libraryId: string | undefined, seriesId: string): Promise<ReaderPrefs> {
  const [base, store] = await Promise.all([getGlobalPrefs(), readStore()]);
  return {
    ...base,
    ...(libraryId ? store.libraries[libraryId] : undefined),
    ...store.series[seriesId],
  };
}

export async function getPresetStatus(
  libraryId: string | undefined,
  seriesId: string,
): Promise<{ series: boolean; library: boolean }> {
  const store = await readStore();
  return {
    series: !!store.series[seriesId],
    library: !!libraryId && !!store.libraries[libraryId],
  };
}

export async function savePreset(scope: { type: 'series' | 'library'; id: string }, prefs: ReaderPrefs) {
  const store = await readStore();
  if (scope.type === 'series') {
    store.series[scope.id] = prefs;
  } else {
    store.libraries[scope.id] = prefs;
  }
  await writeStore(store);
}

export async function clearSeriesPreset(seriesId: string) {
  const store = await readStore();
  delete store.series[seriesId];
  await writeStore(store);
}
