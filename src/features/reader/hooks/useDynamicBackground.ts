import { useEffect, useMemo, useRef, useState } from 'react';
import { blendPageColors, requestPageColor } from '../dynamicBackground';

export interface DynamicColorSource {
  uri: string;
  headers?: Record<string, string>;
}

interface Options {
  enabled: boolean;
  bookId: string;
  sources: DynamicColorSource[];
}

/**
 * Color de fondo para una o varias páginas visibles. Descarta respuestas que
 * llegan tarde (otra página, otro cómic o modo apagado), mantiene el último
 * color bueno si falla una página y no cambia nada mientras no haya resultado.
 */
export function useDynamicBackground({ enabled, bookId, sources }: Options): string | null {
  const [color, setColor] = useState<string | null>(null);
  const requestIdRef = useRef(0);
  const sourcesRef = useRef(sources);
  sourcesRef.current = sources;
  const sourceKey = useMemo(() => sources.map(source => source.uri).join('\n'), [sources]);

  useEffect(() => {
    setColor(null);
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
    Promise.all(
      currentSources.map(source => requestPageColor(source.uri, source.headers)),
    )
      .then(colors => {
        if (requestId !== requestIdRef.current) {
          return;
        }
        const blended = blendPageColors(colors);
        if (blended) {
          setColor(blended);
        }
      })
      .catch(() => undefined);
    return () => {
      if (requestId === requestIdRef.current) {
        requestIdRef.current += 1;
      }
    };
  }, [enabled, sourceKey]);

  return color;
}
