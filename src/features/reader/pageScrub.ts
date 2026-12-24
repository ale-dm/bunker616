// Tiempo que se espera con el dedo quieto antes de pedir la miniatura de la página.
export const SCRUB_PREVIEW_DELAY_MS = 160;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

// Convierte una posición horizontal (en píxeles, desde el borde izquierdo de
// la barra) en un índice de página. En manga RTL el final de la barra está a
// la izquierda, así que la posición se invierte.
export function pageIndexFromScrubPosition(
  position: number,
  width: number,
  count: number,
  rtl: boolean,
): number {
  if (count <= 1 || width <= 0) {
    return 0;
  }
  const ratio = clamp(rtl ? (width - position) / width : position / width, 0, 1);
  return Math.round(ratio * (count - 1));
}

// Posición del punto dentro de la barra (0 = primera página, 1 = última).
export function scrubRatioForPage(pageIndex: number, count: number): number {
  if (count <= 1) {
    return 1;
  }
  return clamp(pageIndex / (count - 1), 0, 1);
}
