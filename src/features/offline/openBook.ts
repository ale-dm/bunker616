// Número que el lector tiene abierto ahora mismo. Vive en memoria: solo hay
// un lector a la vez y, si la app muere, tampoco queda lector abierto.
let openBookId: string | null = null;

export function setOpenBookId(bookId: string): void {
  openBookId = bookId;
}

export function clearOpenBookId(bookId: string): void {
  if (openBookId === bookId) {
    openBookId = null;
  }
}

export function getOpenBookId(): string | null {
  return openBookId;
}
