import type { PageLayout } from './readerPrefs';

// «Automático» decide por las dimensiones de la ventana (no del sensor) para
// que valga igual en móvil, tableta y pantalla dividida: horizontal = dos páginas.
export function resolveDoublePage(layout: PageLayout, width: number, height: number): boolean {
  if (layout === 'double') {
    return true;
  }
  if (layout === 'single') {
    return false;
  }
  return width > height;
}

// Agrupa índices de página (en orden de lectura) para el modo doble
// página: la portada (página 0) va sola, el resto se empareja de dos en
// dos. En modo simple, cada grupo tiene una sola página.
export function buildPageGroups(pageCount: number, doublePage: boolean): number[][] {
  if (pageCount === 0) {
    return [];
  }
  if (!doublePage) {
    return Array.from({ length: pageCount }, (_, i) => [i]);
  }
  const groups: number[][] = [[0]];
  for (let i = 1; i < pageCount; i += 2) {
    groups.push(i + 1 < pageCount ? [i, i + 1] : [i]);
  }
  return groups;
}

export function findGroupIndex(groups: number[][], pageIndex: number): number {
  const found = groups.findIndex(group => group.includes(pageIndex));
  return found === -1 ? 0 : found;
}

export interface PageSlot {
  pageIndex: number;
  half?: 'first' | 'second';
  // Página final del cómic (resumen y siguiente), siempre sola y después de
  // la última página real. Su pageIndex es pages.length.
  end?: boolean;
}

interface PageSize {
  width?: number;
  height?: number;
}

// Grupos en orden de lectura. Con splitSpreads, cada página apaisada en modo
// de una página se convierte en dos grupos (sus mitades), en el orden que marca
// la dirección de lectura.
export function buildReadingGroups(
  pages: PageSize[],
  doublePage: boolean,
  splitSpreads: boolean,
  rtl: boolean,
  hasEndPage = false,
): PageSlot[][] {
  const groups: PageSlot[][] = buildPageGroups(pages.length, doublePage).flatMap<PageSlot[]>(group => {
    const pageIndex = group[0];
    const size = pages[pageIndex];
    const isSpread = !!size?.width && !!size?.height && size.width > size.height;
    if (!doublePage && splitSpreads && group.length === 1 && isSpread) {
      const halves: ('first' | 'second')[] = rtl ? ['second', 'first'] : ['first', 'second'];
      return halves.map(half => [{ pageIndex, half }]);
    }
    return [group.map(index => ({ pageIndex: index }))];
  });
  if (hasEndPage && pages.length > 0) {
    groups.push([{ pageIndex: pages.length, end: true }]);
  }
  return groups;
}

export function findSlotGroupIndex(groups: PageSlot[][], pageIndex: number): number {
  const found = groups.findIndex(group => group.some(slot => slot.pageIndex === pageIndex));
  return found === -1 ? 0 : found;
}

// Texto del contador del lector: una página suelta («12 / 28») o el par de
// una vista de dos páginas («12–13 / 28»). Las mitades de una página apaisada
// comparten el mismo número de página.
export function getReadingGroupPageLabel(
  groups: PageSlot[][],
  pageIndex: number,
  pageCount: number,
): string {
  if (pageCount <= 0) {
    return '0 / 0';
  }
  const group = groups[findSlotGroupIndex(groups, pageIndex)] ?? [{ pageIndex }];
  const numbers = group.map(slot => slot.pageIndex + 1);
  const first = Math.min(...numbers);
  const last = Math.max(...numbers);
  return first === last ? `${first} / ${pageCount}` : `${first}–${last} / ${pageCount}`;
}

// Busca el grupo del ancla que se estaba leyendo, conservando también la mitad
// cuando la página apaisada está dividida. Si el nuevo diseño no tiene mitades
// (o el ancla no la tenía), cae al grupo de la misma página.
export function findAnchorGroupIndex(groups: PageSlot[][], anchor: PageSlot): number {
  const exact = groups.findIndex(group =>
    group.some(slot => slot.pageIndex === anchor.pageIndex && slot.half === anchor.half),
  );
  return exact === -1 ? findSlotGroupIndex(groups, anchor.pageIndex) : exact;
}
