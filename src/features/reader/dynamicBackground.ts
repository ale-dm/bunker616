import { getPageEdgeColor } from '@shared/native/appNative';
import type { PageSlot } from './pageGroups';

const MAX_CACHED_COLORS = 64;
const HEX_COLOR = /^#([0-9A-Fa-f]{2})([0-9A-Fa-f]{2})([0-9A-Fa-f]{2})$/;

const cachedColors = new Map<string, string>();
const inFlight = new Map<string, Promise<string | null>>();

export const DYNAMIC_FALLBACK_COLOR = '#000000';

export function isHexColor(value: unknown): value is string {
  return typeof value === 'string' && HEX_COLOR.test(value);
}

function parseColor(color: string): [number, number, number] | null {
  const match = HEX_COLOR.exec(color);
  if (!match) {
    return null;
  }
  return [parseInt(match[1], 16), parseInt(match[2], 16), parseInt(match[3], 16)];
}

function toHex(value: number): string {
  return Math.round(Math.max(0, Math.min(255, value)))
    .toString(16)
    .padStart(2, '0')
    .toUpperCase();
}

/** Media de los colores disponibles (página suelta o las dos de una vista doble). */
export function blendPageColors(colors: (string | null | undefined)[]): string | null {
  const parsed = colors
    .map(color => (isHexColor(color) ? parseColor(color) : null))
    .filter((rgb): rgb is [number, number, number] => rgb !== null);
  if (parsed.length === 0) {
    return null;
  }
  const total = parsed.reduce(
    (sum, [r, g, b]) => [sum[0] + r, sum[1] + g, sum[2] + b],
    [0, 0, 0],
  );
  return `#${toHex(total[0] / parsed.length)}${toHex(total[1] / parsed.length)}${toHex(
    total[2] / parsed.length,
  )}`;
}

/**
 * Páginas visibles para sacar el color: una en paginado normal o mitad de
 * apaisada, las dos del grupo en doble página, la de arriba en webtoon y
 * ninguna en la página de fin.
 */
export function visiblePageIndices(
  mode: 'paged' | 'webtoon',
  groups: PageSlot[][],
  groupIndex: number,
  activeIndex: number,
  pageCount: number,
): number[] {
  if (mode === 'webtoon') {
    return activeIndex >= 0 && activeIndex < pageCount ? [activeIndex] : [];
  }
  const group = groups[groupIndex];
  if (!group) {
    return [];
  }
  const indices: number[] = [];
  for (const slot of group) {
    if (!slot.end && slot.pageIndex >= 0 && slot.pageIndex < pageCount && !indices.includes(slot.pageIndex)) {
      indices.push(slot.pageIndex);
    }
  }
  return indices;
}

/**
 * Color de una página con caché en memoria y peticiones en curso compartidas:
 * repetir la misma página no vuelve a analizar la imagen.
 */
export function requestPageColor(
  source: string,
  headers: Record<string, string> = {},
): Promise<string | null> {
  const cached = cachedColors.get(source);
  if (cached) {
    return Promise.resolve(cached);
  }
  const pending = inFlight.get(source);
  if (pending) {
    return pending;
  }
  const task = getPageEdgeColor(source, headers)
    .then(color => {
      if (color && isHexColor(color)) {
        cachedColors.set(source, color);
        if (cachedColors.size > MAX_CACHED_COLORS) {
          const oldest = cachedColors.keys().next().value;
          if (oldest !== undefined) {
            cachedColors.delete(oldest);
          }
        }
        return color;
      }
      return null;
    })
    .catch(() => null)
    .finally(() => {
      inFlight.delete(source);
    });
  inFlight.set(source, task);
  return task;
}

export function clearPageColorCache(): void {
  cachedColors.clear();
  inFlight.clear();
}
