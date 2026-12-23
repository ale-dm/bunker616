import AsyncStorage from '@react-native-async-storage/async-storage';

export type TapZones = 'normal' | 'inverted' | 'bothAdvance';
export type EdgeTapAction = 'previous' | 'next' | 'center';

export const TAP_ZONES_KEY = 'bunker616.readerTapZones';

function isTapZones(value: unknown): value is TapZones {
  return value === 'normal' || value === 'inverted' || value === 'bothAdvance';
}

export async function getTapZones(): Promise<TapZones> {
  const raw = await AsyncStorage.getItem(TAP_ZONES_KEY);
  if (!raw) {
    return 'normal';
  }
  let value: unknown = raw;
  try {
    value = JSON.parse(raw);
  } catch {
    // También aceptamos valores guardados como texto plano.
  }
  return isTapZones(value) ? value : 'normal';
}

export async function setTapZones(tapZones: TapZones): Promise<void> {
  await AsyncStorage.setItem(TAP_ZONES_KEY, JSON.stringify(tapZones));
}

// El centro (0.3..0.7) siempre muestra u oculta los controles; los bordes
// cambian de página según la dirección de lectura y la disposición elegida.
export function resolveEdgeTap(xRatio: number, rtl: boolean, tapZones: TapZones): EdgeTapAction {
  if (xRatio >= 0.3 && xRatio <= 0.7) {
    return 'center';
  }
  if (tapZones === 'bothAdvance') {
    return 'next';
  }
  const isLeftEdge = xRatio < 0.3;
  const goesForward = rtl ? isLeftEdge : !isLeftEdge;
  const inverted = tapZones === 'inverted';
  return goesForward !== inverted ? 'next' : 'previous';
}
