import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { AxiosInstance } from 'axios';
import { useAuth } from '@features/auth/AuthContext';
import { getRecentBooksByCreated } from '@shared/api/komga';
import { Book } from '@shared/types/komga';
import { getSeriesLastSeen } from './seriesSeen';

const PAGE_SIZE = 500;
const MAX_PAGES = 10;

const EMPTY_COUNTS: Record<string, number> = {};

function parseTime(value: string | undefined): number | undefined {
  if (!value) {
    return undefined;
  }
  const time = Date.parse(value);
  return Number.isNaN(time) ? undefined : time;
}

// Cuenta los cómics creados después de la última visita a cada serie seguida.
// Se piden los cómics recién creados por páginas (de más nuevo a más viejo) y
// se para al pasar la fecha más antigua de las series seguidas: una o unas
// pocas peticiones, nunca una por serie.
export async function fetchNewSeriesCounts(
  api: AxiosInstance,
  favoriteIds: readonly string[],
  lastSeen: Record<string, string>,
): Promise<Record<string, number>> {
  const baselines = new Map<string, number>();
  for (const id of favoriteIds) {
    const baseline = parseTime(lastSeen[id]);
    if (baseline !== undefined) {
      baselines.set(id, baseline);
    }
  }
  if (baselines.size === 0) {
    return {};
  }
  const oldestBaseline = Math.min(...baselines.values());
  const counts: Record<string, number> = {};
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const result = await getRecentBooksByCreated(api, page, PAGE_SIZE);
    const content: readonly Book[] = Array.isArray(result?.content) ? result.content : [];
    let reachedOlder = false;
    for (const book of content) {
      const created = parseTime(book.created);
      if (created === undefined) {
        continue;
      }
      const baseline = baselines.get(book.seriesId);
      if (baseline !== undefined && created > baseline) {
        counts[book.seriesId] = (counts[book.seriesId] ?? 0) + 1;
      }
      if (created <= oldestBaseline) {
        reachedOlder = true;
      }
    }
    if (
      reachedOlder ||
      content.length === 0 ||
      result?.last === true ||
      content.length < PAGE_SIZE
    ) {
      break;
    }
  }
  return counts;
}

export function useSeriesNewCounts(favoriteIds: readonly string[], enabled: boolean) {
  const { api } = useAuth();
  const favoriteKey = favoriteIds.join(',');
  const query = useQuery({
    queryKey: ['series', 'new-counts', favoriteKey],
    queryFn: async () => {
      if (!api || favoriteIds.length === 0) {
        return {};
      }
      const lastSeen = await getSeriesLastSeen();
      return fetchNewSeriesCounts(api, favoriteIds, lastSeen);
    },
    enabled: !!api && enabled && favoriteIds.length > 0,
    retry: false,
  });

  const counts = useMemo<Record<string, number>>(() => {
    const data = query.data;
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      return EMPTY_COUNTS;
    }
    return data;
  }, [query.data]);

  return {
    counts,
    refetch: () => {
      query.refetch().catch(() => undefined);
    },
  };
}
