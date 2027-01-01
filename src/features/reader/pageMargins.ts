import { getPageMargins, type PageMargins } from '@shared/native/appNative';
import type { FitMode } from './readerPrefs';

export type CropRect = PageMargins;

export const FULL_PAGE_RECT: CropRect = { left: 0, top: 0, right: 1, bottom: 1 };

// Límites compartidos con el análisis nativo: evitan recortes dudosos.
export const MAX_CROP_FRACTION = 0.25;
export const MIN_CONTENT_FRACTION = 0.5;
export const MIN_TRIM_FRACTION = 0.004;

const MAX_CACHED_MARGINS = 64;

const cachedMargins = new Map<string, CropRect | null>();
const inFlight = new Map<string, Promise<CropRect | null>>();

/** Valida el rectángulo que llega del puente nativo; null si no sirve. */
export function normalizeCropRect(raw: unknown): CropRect | null {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const { left, top, right, bottom } = raw as Record<string, unknown>;
  if (
    typeof left !== 'number' ||
    typeof top !== 'number' ||
    typeof right !== 'number' ||
    typeof bottom !== 'number' ||
    !Number.isFinite(left) ||
    !Number.isFinite(top) ||
    !Number.isFinite(right) ||
    !Number.isFinite(bottom)
  ) {
    return null;
  }
  if (left < 0 || top < 0 || right > 1 || bottom > 1) {
    return null;
  }
  if (right <= left || bottom <= top) {
    return null;
  }
  const limit = MAX_CROP_FRACTION + 1e-6;
  if (left > limit || 1 - right > limit || top > limit || 1 - bottom > limit) {
    return null;
  }
  if (
    right - left < MIN_CONTENT_FRACTION ||
    bottom - top < MIN_CONTENT_FRACTION
  ) {
    return null;
  }
  return { left, top, right, bottom };
}

/** true si el rectángulo deja algo que recortar de verdad. */
export function hasEffectiveCrop(rect: CropRect): boolean {
  const margin = Math.max(
    rect.left,
    1 - rect.right,
    rect.top,
    1 - rect.bottom,
  );
  return margin >= MIN_TRIM_FRACTION;
}

export function getCroppedAspectRatio(
  imageAspect: number,
  rect: CropRect,
): number | null {
  const cropWidth = rect.right - rect.left;
  const cropHeight = rect.bottom - rect.top;
  if (
    !Number.isFinite(imageAspect) ||
    imageAspect <= 0 ||
    cropWidth <= 0 ||
    cropHeight <= 0
  ) {
    return null;
  }
  return (imageAspect * cropWidth) / cropHeight;
}

/**
 * Caja visible (`box*`, el rectángulo del contenido dentro del contenedor) y
 * colocación de la imagen completa dentro de esa caja (`left/top/size`). La
 * caja es la que lleva `overflow: hidden`: en `contain` ajusta al rectángulo
 * mostrado y deja fuera las franjas; en `cover` ocupa todo el contenedor.
 */
export interface CropLayout {
  boxLeft: number;
  boxTop: number;
  boxWidth: number;
  boxHeight: number;
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Coloca la imagen completa dentro de un contenedor recortado, con la misma
 * semántica que `contain` o `cover` sobre la página ya recortada. La caja
 * visible recorta la imagen a las fracciones del rectángulo de contenido.
 */
export function computeCropLayout(
  containerWidth: number,
  containerHeight: number,
  imageAspect: number,
  rect: CropRect,
  fitMode: FitMode,
): CropLayout | null {
  if (
    !Number.isFinite(containerWidth) ||
    !Number.isFinite(containerHeight) ||
    containerWidth <= 0 ||
    containerHeight <= 0
  ) {
    return null;
  }
  const croppedAspect = getCroppedAspectRatio(imageAspect, rect);
  if (croppedAspect === null) {
    return null;
  }
  const cropWidth = rect.right - rect.left;
  const cropHeight = rect.bottom - rect.top;
  const containerAspect = containerWidth / containerHeight;
  let displayWidth: number;
  let displayHeight: number;
  if (fitMode === 'cover') {
    if (croppedAspect > containerAspect) {
      displayHeight = containerHeight;
      displayWidth = containerHeight * croppedAspect;
    } else {
      displayWidth = containerWidth;
      displayHeight = containerWidth / croppedAspect;
    }
  } else if (croppedAspect > containerAspect) {
    displayWidth = containerWidth;
    displayHeight = containerWidth / croppedAspect;
  } else {
    displayHeight = containerHeight;
    displayWidth = containerHeight * croppedAspect;
  }
  const innerWidth = displayWidth / cropWidth;
  const innerHeight = displayHeight / cropHeight;
  const displayLeft = (containerWidth - displayWidth) / 2;
  const displayTop = (containerHeight - displayHeight) / 2;
  const boxLeft = fitMode === 'cover' ? 0 : displayLeft;
  const boxTop = fitMode === 'cover' ? 0 : displayTop;
  const boxWidth = fitMode === 'cover' ? containerWidth : displayWidth;
  const boxHeight = fitMode === 'cover' ? containerHeight : displayHeight;
  const imageLeftInContainer = displayLeft - rect.left * innerWidth;
  const imageTopInContainer = displayTop - rect.top * innerHeight;
  return {
    boxLeft,
    boxTop,
    boxWidth,
    boxHeight,
    left: imageLeftInContainer - boxLeft,
    top: imageTopInContainer - boxTop,
    width: innerWidth,
    height: innerHeight,
  };
}

/** Alto que ocupa una página recortada en webtoon, a todo el ancho. */
export function getCroppedPageHeight(
  width: number,
  imageAspect: number,
  rect: CropRect,
): number | null {
  const croppedAspect = getCroppedAspectRatio(imageAspect, rect);
  if (!Number.isFinite(width) || width <= 0 || croppedAspect === null) {
    return null;
  }
  return width / croppedAspect;
}

function rememberMargins(source: string, rect: CropRect | null): void {
  cachedMargins.delete(source);
  cachedMargins.set(source, rect);
  if (cachedMargins.size > MAX_CACHED_MARGINS) {
    const oldest = cachedMargins.keys().next().value;
    if (oldest !== undefined) {
      cachedMargins.delete(oldest);
    }
  }
}

/**
 * Márgenes de una página con caché en memoria y peticiones en curso
 * compartidas. Se guarda el «sin recorte» de un análisis correcto, pero no un
 * fallo ni un resultado inválido: así un corte de red puntual se reintenta más
 * adelante. Cualquier incidencia pinta la página entera.
 */
export function requestPageMargins(
  source: string,
  headers: Record<string, string> = {},
): Promise<CropRect | null> {
  if (!source) {
    return Promise.resolve(null);
  }
  if (cachedMargins.has(source)) {
    return Promise.resolve(cachedMargins.get(source) ?? null);
  }
  const pending = inFlight.get(source);
  if (pending) {
    return pending;
  }
  const task = getPageMargins(source, headers)
    .then(raw => {
      if (raw === null) {
        rememberMargins(source, null);
        return null;
      }
      const rect = normalizeCropRect(raw);
      if (!rect) {
        return null;
      }
      const result = hasEffectiveCrop(rect) ? rect : null;
      rememberMargins(source, result);
      return result;
    })
    .catch(() => null)
    .finally(() => {
      inFlight.delete(source);
    });
  inFlight.set(source, task);
  return task;
}

export function clearPageMarginsCache(): void {
  cachedMargins.clear();
  inFlight.clear();
}

/**
 * Páginas que conviene analizar alrededor de la actual: la anterior (pareja
 * de la vista doble o vuelta atrás) y las tres siguientes que precarga el
 * lector, para que el recorte esté listo antes de que se vean.
 */
export function preloadMarginIndices(
  currentIndex: number,
  pageCount: number,
): number[] {
  if (pageCount <= 0) {
    return [];
  }
  const center = Math.min(Math.max(currentIndex, 0), pageCount - 1);
  const first = Math.max(0, center - 1);
  const last = Math.min(pageCount - 1, center + 3);
  const indices: number[] = [];
  for (let index = first; index <= last; index++) {
    indices.push(index);
  }
  return indices;
}
