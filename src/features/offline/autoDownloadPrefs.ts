import AsyncStorage from '@react-native-async-storage/async-storage';

export const AUTO_DOWNLOAD_COUNT_KEY = 'bunker616.autoDownloadCount';
export const AUTO_DOWNLOAD_WIFI_ONLY_KEY = 'bunker616.autoDownloadWifiOnly';
export const AUTO_DOWNLOAD_SERIES_KEY = 'bunker616.autoDownloadSeries';

export const DEFAULT_AUTO_DOWNLOAD_COUNT = 3;
export const MIN_AUTO_DOWNLOAD_COUNT = 1;
export const MAX_AUTO_DOWNLOAD_COUNT = 10;

function clampCount(value: number): number {
  if (!Number.isFinite(value)) {
    return DEFAULT_AUTO_DOWNLOAD_COUNT;
  }
  return Math.min(MAX_AUTO_DOWNLOAD_COUNT, Math.max(MIN_AUTO_DOWNLOAD_COUNT, Math.round(value)));
}

export async function getAutoDownloadCount(): Promise<number> {
  const raw = await AsyncStorage.getItem(AUTO_DOWNLOAD_COUNT_KEY);
  if (raw === null) {
    return DEFAULT_AUTO_DOWNLOAD_COUNT;
  }
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? clampCount(parsed) : DEFAULT_AUTO_DOWNLOAD_COUNT;
}

export async function setAutoDownloadCount(count: number): Promise<void> {
  await AsyncStorage.setItem(AUTO_DOWNLOAD_COUNT_KEY, JSON.stringify(clampCount(count)));
}

// Por defecto solo por wifi (red no medida).
export async function getAutoDownloadWifiOnly(): Promise<boolean> {
  return (await AsyncStorage.getItem(AUTO_DOWNLOAD_WIFI_ONLY_KEY)) !== 'false';
}

export async function setAutoDownloadWifiOnly(enabled: boolean): Promise<void> {
  await AsyncStorage.setItem(AUTO_DOWNLOAD_WIFI_ONLY_KEY, enabled ? 'true' : 'false');
}

type SeriesMap = Record<string, string[]>;

async function readSeriesMap(): Promise<SeriesMap> {
  const raw = await AsyncStorage.getItem(AUTO_DOWNLOAD_SERIES_KEY);
  if (!raw) {
    return {};
  }
  try {
    const parsed = JSON.parse(raw);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return {};
    }
    const result: SeriesMap = {};
    for (const [serverId, seriesIds] of Object.entries(parsed)) {
      if (Array.isArray(seriesIds)) {
        result[serverId] = seriesIds.filter((id): id is string => typeof id === 'string');
      }
    }
    return result;
  } catch {
    return {};
  }
}

async function writeSeriesMap(map: SeriesMap): Promise<void> {
  const cleaned = Object.fromEntries(Object.entries(map).filter(([, ids]) => ids.length > 0));
  if (Object.keys(cleaned).length === 0) {
    await AsyncStorage.removeItem(AUTO_DOWNLOAD_SERIES_KEY);
    return;
  }
  await AsyncStorage.setItem(AUTO_DOWNLOAD_SERIES_KEY, JSON.stringify(cleaned));
}

export async function getEnabledSeriesForServer(serverId: string): Promise<string[]> {
  const map = await readSeriesMap();
  return map[serverId] ?? [];
}

export async function isSeriesAutoDownloadEnabled(serverId: string, seriesId: string): Promise<boolean> {
  return (await getEnabledSeriesForServer(serverId)).includes(seriesId);
}

export async function setSeriesAutoDownload(
  serverId: string,
  seriesId: string,
  enabled: boolean,
): Promise<void> {
  const map = await readSeriesMap();
  const current = new Set(map[serverId] ?? []);
  if (enabled) {
    current.add(seriesId);
  } else {
    current.delete(seriesId);
  }
  map[serverId] = [...current];
  await writeSeriesMap(map);
}
