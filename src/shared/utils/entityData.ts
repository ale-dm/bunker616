import { Book, NotableEntity } from '@shared/types/komga';

export type PersonKind = 'character' | 'author';

// Línea bajo el nombre en la página de un personaje o de un autor (#121).
export function getEntityMetaLine(kind: PersonKind, total: number, read?: number): string {
  const safeTotal = Math.max(0, Math.round(total));
  const comicWord = safeTotal === 1 ? 'cómic' : 'cómics';
  const verb = kind === 'character' ? 'Sale en' : 'Ha hecho';
  if (typeof read !== 'number' || !Number.isFinite(read)) {
    return `${verb} ${safeTotal} ${comicWord}`;
  }
  const safeRead = Math.max(0, Math.round(read));
  const readWord = safeRead === 1 ? 'leído' : 'leídos';
  return `${verb} ${safeTotal} ${comicWord} · ${safeRead} ${readWord}`;
}

// Personajes, equipos y lugares distintos que salen en los cómics de una
// serie (#121). Se compara sin distinguir mayúsculas para no repetirlos.
export function collectNotableCharacters(books: readonly Book[]): NotableEntity[] {
  const seen = new Set<string>();
  const characters: NotableEntity[] = [];
  for (const book of books) {
    for (const entity of book.metadata?.notableEntities ?? []) {
      if (!entity || typeof entity.name !== 'string' || !entity.name.trim()) {
        continue;
      }
      const kind = (entity.kind ?? '').trim().toLowerCase();
      if (kind !== 'character' && kind !== 'team' && kind !== 'location') {
        continue;
      }
      const name = entity.name.trim();
      const key = `${kind}|${name.toLocaleLowerCase()}`;
      if (!seen.has(key)) {
        seen.add(key);
        characters.push({ kind, name });
      }
    }
  }
  return characters.sort(
    (a, b) => a.name.localeCompare(b.name) || a.kind.localeCompare(b.kind),
  );
}

// Quita repetidos entre páginas (por si el servidor cambia entre una y otra),
// conservando el orden de llegada.
export function uniqueById<T extends { id: string }>(items: readonly T[]): T[] {
  const seen = new Set<string>();
  const result: T[] = [];
  for (const item of items) {
    if (!item?.id || seen.has(item.id)) {
      continue;
    }
    seen.add(item.id);
    result.push(item);
  }
  return result;
}

export function getEntityBooksTitle(kind: PersonKind): string {
  return kind === 'character' ? 'También sale en' : 'Sus cómics';
}
