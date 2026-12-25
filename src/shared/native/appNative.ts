import { DeviceEventEmitter, NativeModules, PermissionsAndroid, Platform } from 'react-native';

export interface PageMargins {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

interface AppNativeModule {
  setOrientationLock(landscapeOnly: boolean): void;
  setVolumeKeysEnabled(enabled: boolean): void;
  setKeepScreenOn(enabled: boolean): void;
  setImmersive(enabled: boolean): void;
  showNotification(id: number, title: string, body: string): void;
  isUnmeteredNetwork(): Promise<boolean>;
  getPageEdgeColor(source: string, authorization: string): Promise<string>;
  getPageMargins(source: string, authorization: string): Promise<PageMargins | null>;
}

// Solo existe en Android; en otras plataformas (o si el módulo no se ha
// registrado) las llamadas son no-ops.
const native: AppNativeModule | undefined =
  Platform.OS === 'android' ? NativeModules.AppNative : undefined;

export function setReaderLandscapeLock(landscapeOnly: boolean): void {
  native?.setOrientationLock(landscapeOnly);
}

export function setVolumeKeysEnabled(enabled: boolean): void {
  native?.setVolumeKeysEnabled(enabled);
}

export function setReaderKeepScreenOn(enabled: boolean): void {
  native?.setKeepScreenOn(enabled);
}

export function setReaderImmersive(enabled: boolean): void {
  native?.setImmersive(enabled);
}

/** Se suscribe a las teclas de volumen mientras el lector las tiene capturadas. */
export function onVolumeKey(handler: (direction: 'up' | 'down') => void): () => void {
  const subscription = DeviceEventEmitter.addListener('VolumeKey', (event: { direction: 'up' | 'down' }) =>
    handler(event.direction),
  );
  return () => subscription.remove();
}

export function showLocalNotification(id: number, title: string, body: string): void {
  native?.showNotification(id, title, body);
}

/**
 * true solo si hay conexión por una red no medida (wifi, ethernet…). Devuelve
 * null si no se puede saber (iOS, módulo ausente o error): con «solo wifi» no
 * se descargará nada en ese caso.
 */
export async function isUnmeteredNetwork(): Promise<boolean | null> {
  if (!native?.isUnmeteredNetwork) {
    return null;
  }
  try {
    return await native.isUnmeteredNetwork();
  } catch {
    return null;
  }
}

/**
 * Color (#RRGGBB) medio de los bordes de una página: URL con Authorization o
 * ruta local reducida en Kotlin. Devuelve null si no hay módulo, falla o la
 * imagen no se puede leer; nunca registra la cabecera ni la dirección.
 */
export async function getPageEdgeColor(
  source: string,
  authorization = '',
): Promise<string | null> {
  if (!native?.getPageEdgeColor) {
    return null;
  }
  try {
    const color = await native.getPageEdgeColor(source, authorization);
    return typeof color === 'string' && /^#[0-9A-Fa-f]{6}$/.test(color) ? color : null;
  } catch {
    return null;
  }
}

/**
 * Rectángulo de contenido de una página en fracciones (0 a 1, de izquierda
 * arriba a derecha abajo): URL con Authorization o ruta local reducida en
 * Kotlin. Devuelve null si no hay módulo, falla o no encuentra márgenes
 * uniformes; nunca registra la cabecera ni la dirección.
 */
export async function getPageMargins(
  source: string,
  authorization = '',
): Promise<PageMargins | null> {
  if (!native?.getPageMargins) {
    return null;
  }
  try {
    const rect = await native.getPageMargins(source, authorization);
    if (!rect || typeof rect !== 'object') {
      return null;
    }
    const { left, top, right, bottom } = rect;
    const values = [left, top, right, bottom];
    if (values.some(value => typeof value !== 'number' || !Number.isFinite(value))) {
      return null;
    }
    return { left, top, right, bottom };
  } catch {
    return null;
  }
}

/**
 * Pide permiso de notificaciones. Desde Android 13 hace falta preguntar; antes
 * el permiso viene concedido por defecto.
 */
export async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') {
    return false;
  }
  if (Number(Platform.Version) < 33) {
    return true;
  }
  const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
  return result === PermissionsAndroid.RESULTS.GRANTED;
}
