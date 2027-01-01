import { bookPageThumbnailUrl } from '@shared/api/komga';
import type { BookPage } from '@shared/types/komga';
import { localPagePath } from '@features/offline/offlineStore';
import { cachedPagePath } from './pagePrefetch';

export interface PageAnalysisSource {
  uri: string;
  headers?: Record<string, string>;
}

interface Params {
  bookId: string;
  page: BookPage;
  downloaded: boolean;
  baseUrl?: string;
  headers?: Record<string, string>;
}

/**
 * Fuente para analizar una página sin volver a bajar la imagen completa:
 * fichero local si está descargada, prefetch en caché si existe y, si no, la
 * miniatura de Komga (misma proporción que la página) con las cabeceras de
 * autenticación. Sin fichero ni servidor no hay fuente.
 */
export function resolvePageAnalysisSource({
  bookId,
  page,
  downloaded,
  baseUrl,
  headers,
}: Params): PageAnalysisSource | undefined {
  if (downloaded) {
    return { uri: localPagePath(bookId, page) };
  }
  const prefetched = cachedPagePath(bookId, page);
  if (prefetched) {
    return { uri: prefetched };
  }
  if (!baseUrl) {
    return undefined;
  }
  return {
    uri: bookPageThumbnailUrl(baseUrl, bookId, page.number),
    headers,
  };
}
