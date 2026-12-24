// Portadas que ya se han cargado en esta sesión. Sirven para mostrarlas sin
// fundido al volver a una pantalla o al reciclar una celda.
const MAX_CACHED_COVERS = 500;
const cachedCovers = new Set<string>();

// Si la imagen avisa de que ha cargado casi al instante, ya estaba en la
// caché nativa (memoria o disco), aunque no la hayamos visto aún en esta
// sesión. Entonces tampoco se funde.
export const INSTANT_COVER_LOAD_MS = 100;

export function isCoverCached(uri: string): boolean {
  return cachedCovers.has(uri);
}

export function markCoverCached(uri: string): void {
  cachedCovers.delete(uri);
  cachedCovers.add(uri);
  if (cachedCovers.size > MAX_CACHED_COVERS) {
    const oldest = cachedCovers.values().next().value;
    if (oldest !== undefined) {
      cachedCovers.delete(oldest);
    }
  }
}

export function shouldFadeCover(uri: string, loadElapsedMs: number, reducedMotion: boolean): boolean {
  if (reducedMotion || isCoverCached(uri)) {
    return false;
  }
  return loadElapsedMs > INSTANT_COVER_LOAD_MS;
}

export function resetCoverCacheForTests(): void {
  cachedCovers.clear();
}
