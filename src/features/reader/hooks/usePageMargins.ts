import { useEffect, useMemo, useRef, useState } from 'react';
import { CropRect, requestPageMargins } from '../pageMargins';

export interface PageMarginSource {
  pageNumber: number;
  uri: string;
  headers?: Record<string, string>;
}

interface Options {
  enabled: boolean;
  bookId: string;
  sources: PageMarginSource[];
}

function sameRect(a: CropRect, b: CropRect): boolean {
  return (
    a.left === b.left &&
    a.top === b.top &&
    a.right === b.right &&
    a.bottom === b.bottom
  );
}

/**
 * Rectángulos de contenido por número de página. Descarta respuestas que
 * llegan tarde (otra ventana de páginas, otro cómic o ajuste apagado); una
 * página sin recorte se queda sin entrada y se pinta entera.
 */
export function usePageMargins({
  enabled,
  bookId,
  sources,
}: Options): Record<number, CropRect> {
  const [margins, setMargins] = useState<Record<number, CropRect>>({});
  const requestIdRef = useRef(0);
  const resolvedRef = useRef<Record<number, CropRect>>({});
  const sourcesRef = useRef(sources);
  sourcesRef.current = sources;
  const sourceKey = useMemo(
    () => sources.map(source => `${source.pageNumber}:${source.uri}`).join('\n'),
    [sources],
  );

  useEffect(() => {
    resolvedRef.current = {};
    setMargins({});
  }, [bookId]);

  useEffect(() => {
    if (!enabled) {
      requestIdRef.current += 1;
      return;
    }
    const currentSources = sourcesRef.current;
    if (currentSources.length === 0) {
      return;
    }
    const requestId = ++requestIdRef.current;
    let cancelled = false;
    for (const source of currentSources) {
      if (resolvedRef.current[source.pageNumber]) {
        continue;
      }
      requestPageMargins(source.uri, source.headers)
        .then(rect => {
          if (cancelled || requestId !== requestIdRef.current) {
            return;
          }
          if (rect) {
            resolvedRef.current[source.pageNumber] = rect;
          }
          setMargins(previous => {
            if (rect) {
              const existing = previous[source.pageNumber];
              if (existing && sameRect(existing, rect)) {
                return previous;
              }
              return { ...previous, [source.pageNumber]: rect };
            }
            if (!(source.pageNumber in previous)) {
              return previous;
            }
            const next = { ...previous };
            delete next[source.pageNumber];
            return next;
          });
        })
        .catch(() => undefined);
    }
    return () => {
      cancelled = true;
      if (requestId === requestIdRef.current) {
        requestIdRef.current += 1;
      }
    };
  }, [enabled, bookId, sourceKey]);

  return margins;
}
