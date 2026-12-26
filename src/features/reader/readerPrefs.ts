import AsyncStorage from '@react-native-async-storage/async-storage';

export type FitMode = 'contain' | 'cover';
export type PageLayout = 'single' | 'double' | 'auto';

const FIT_KEY = 'bunker616.readerFit';
const CROP_MARGINS_KEY = 'bunker616.cropMargins';
const NIGHT_KEY = 'bunker616.nightDimming';
const SPLIT_KEY = 'bunker616.splitSpreads';

// Ventana fija para el modo nocturno automático: de 22:00 a 07:00.
const NIGHT_START_HOUR = 22;
const NIGHT_END_HOUR = 7;

export async function getFitMode(): Promise<FitMode> {
  return (await AsyncStorage.getItem(FIT_KEY)) === 'cover' ? 'cover' : 'contain';
}

export async function setFitMode(mode: FitMode): Promise<void> {
  await AsyncStorage.setItem(FIT_KEY, mode);
}

export async function getCropMargins(): Promise<boolean> {
  return (await AsyncStorage.getItem(CROP_MARGINS_KEY)) === 'true';
}

export async function setCropMargins(enabled: boolean): Promise<void> {
  await AsyncStorage.setItem(CROP_MARGINS_KEY, enabled ? 'true' : 'false');
}

export async function getNightDimmingEnabled(): Promise<boolean> {
  return (await AsyncStorage.getItem(NIGHT_KEY)) === 'true';
}

export async function setNightDimmingEnabled(enabled: boolean): Promise<void> {
  await AsyncStorage.setItem(NIGHT_KEY, enabled ? 'true' : 'false');
}

export function isNightHour(date: Date = new Date()): boolean {
  const hour = date.getHours();
  return hour >= NIGHT_START_HOUR || hour < NIGHT_END_HOUR;
}

export async function getSplitSpreads(): Promise<boolean> {
  return (await AsyncStorage.getItem(SPLIT_KEY)) !== 'false';
}

export async function setSplitSpreads(enabled: boolean): Promise<void> {
  await AsyncStorage.setItem(SPLIT_KEY, enabled ? 'true' : 'false');
}

const AUTO_NEXT_KEY = 'bunker616.autoNextNumber';

export async function getAutoNextEnabled(): Promise<boolean> {
  return (await AsyncStorage.getItem(AUTO_NEXT_KEY)) === 'true';
}

export async function setAutoNextEnabled(enabled: boolean): Promise<void> {
  await AsyncStorage.setItem(AUTO_NEXT_KEY, enabled ? 'true' : 'false');
}

const VOLUME_PAGES_KEY = 'bunker616.volumeKeys';

export async function getVolumePageTurnEnabled(): Promise<boolean> {
  return (await AsyncStorage.getItem(VOLUME_PAGES_KEY)) === 'true';
}

export async function setVolumePageTurnEnabled(enabled: boolean): Promise<void> {
  await AsyncStorage.setItem(VOLUME_PAGES_KEY, enabled ? 'true' : 'false');
}
