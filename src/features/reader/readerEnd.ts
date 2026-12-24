// La pantalla de fin es una página más tras la última: su índice es
// pages.length y nunca cuenta como página real en barra, miniaturas,
// marcadores ni progreso.

export function isReaderEndIndex(index: number, pageCount: number): boolean {
  return pageCount > 0 && index === pageCount;
}

export function clampRealPageIndex(index: number, pageCount: number): number {
  if (pageCount <= 0) {
    return 0;
  }
  return Math.min(Math.max(index, 0), pageCount - 1);
}

export interface ReaderMoveInput {
  previousIndex: number;
  nextIndex: number;
  pageCount: number;
  lastReportedIndex: number | null;
  incognito: boolean;
}

export interface ReaderMove {
  countTurn: boolean;
  reportPageIndex?: number;
}

// Decide qué progreso guardar al cambiar de página. Al llegar a la página
// final se guarda la última página real como terminada, nunca el índice de
// la pantalla de fin; si ya se había enviado, no se repite.
export function resolveReaderMove({
  previousIndex,
  nextIndex,
  pageCount,
  lastReportedIndex,
  incognito,
}: ReaderMoveInput): ReaderMove {
  if (pageCount <= 0 || incognito) {
    return { countTurn: false };
  }
  if (isReaderEndIndex(nextIndex, pageCount)) {
    if (lastReportedIndex === pageCount - 1) {
      return { countTurn: false };
    }
    return { countTurn: false, reportPageIndex: pageCount - 1 };
  }
  if (nextIndex === previousIndex) {
    return { countTurn: false };
  }
  return { countTurn: true, reportPageIndex: nextIndex };
}
