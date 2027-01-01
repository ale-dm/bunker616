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
  getPageEdgeColor(source: string, headerName: string, headerValue: string): Promise<string>;
  getPageMargins(
    source: string,
    headerName: string,
    headerValue: string,
  ): Promise<PageMargins | null>;
  getImageCacheBytes(): Promise<number>;
  clearImageCache(): Promise<number>;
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

function firstHeader(headers: Record<string, string> | undefined): [string, string] {
  const entry = headers ? Object.entries(headers)[0] : undefined;
  return entry ? [entry[0], entry[1]] : ['', ''];
}

/**
 * Color (#RRGGBB) medio de los bordes de una página: URL con la cabecera de
 * autenticación o ruta local reducida en Kotlin. Devuelve null si no hay
 * módulo, falla o la imagen no se puede leer; nunca registra la cabecera ni
 * la dirección.
 */
export async function getPageEdgeColor(
  source: string,
  headers: Record<string, string> = {},
): Promise<string | null> {
  if (!native?.getPageEdgeColor) {
    return null;
  }
  try {
    const [headerName, headerValue] = firstHeader(headers);
    const color = await native.getPageEdgeColor(source, headerName, headerValue);
    return typeof color === 'string' && /^#[0-9A-Fa-f]{6}$/.test(color) ? color : null;
  } catch {
    return null;
  }
}

/**
 * Rectángulo de contenido de una página en fracciones (0 a 1, de izquierda
 * arriba a derecha abajo): URL con la cabecera de autenticación o ruta local
 * reducida en Kotlin. Devuelve null si no hay módulo nativo o el análisis no
 * encuentra márgenes uniformes; si falla, propaga el error para que no se
 * confunda con un «sin recorte». Nunca registra la cabecera ni la dirección.
 */
export async function getPageMargins(
  source: string,
  headers: Record<string, string> = {},
): Promise<PageMargins | null> {
  if (!native?.getPageMargins) {
    return null;
  }
  const [headerName, headerValue] = firstHeader(headers);
  const rect = await native.getPageMargins(source, headerName, headerValue);
  if (rect == null) {
    return null;
  }
  if (typeof rect !== 'object') {
    throw new Error('invalid page margins');
  }
  const { left, top, right, bottom } = rect;
  const values = [left, top, right, bottom];
  if (values.some(value => typeof value !== 'number' || !Number.isFinite(value))) {
    throw new Error('invalid page margins');
  }
  return { left, top, right, bottom };
}

// La caché de imágenes solo se puede gestionar con el módulo nativo de Android.
export function isImageCacheAvailable(): boolean {
  return !!(native?.getImageCacheBytes && native?.clearImageCache);
}

function parseImageCacheBytes(bytes: unknown): number {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes < 0) {
    throw new Error('invalid image cache size');
  }
  return bytes;
}

/**
 * Bytes que ocupan las imágenes en la caché de disco del móvil. Devuelve null
 * si no hay módulo nativo (iOS o módulo ausente); si falla, propaga el error.
 */
export async function getImageCacheBytes(): Promise<number | null> {
  if (!native?.getImageCacheBytes) {
    return null;
  }
  return parseImageCacheBytes(await native.getImageCacheBytes());
}

/**
 * Borra la caché de imágenes y devuelve los bytes que quedan. Devuelve null
 * si no hay módulo nativo; si falla, propaga el error. No toca las descargas.
 */
export async function clearImageCache(): Promise<number | null> {
  if (!native?.clearImageCache) {
    return null;
  }
  return parseImageCacheBytes(await native.clearImageCache());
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
