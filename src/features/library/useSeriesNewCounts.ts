import { useCallback, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import type { AxiosInstance } from 'axios';
import { useAuth } from '@features/auth/AuthContext';
import { getRecentBooksByCreated } from '@shared/api/komga';
import { Book } from '@shared/types/komga';
import { getSeriesLastSeen } from './seriesSeen';

const PAGE_SIZE = 500;
const MAX_PAGES = 4;
const RECENT_BOOKS_STALE_TIME = 5 * 60 * 1000;

const EMPTY_COUNTS: Record<string, number> = {};
const EMPTY_ENTRIES: RecentBookEntry[] = [];

export interface RecentBookEntry {
  seriesId: string;
  created: string;
}

function parseTime(value: string | undefined): number | undefined {
  if (!value) {
    return undefined;
  }
  const time = Date.parse(value);
  return Number.isNaN(time) ? undefined : time;
}

function getBaselines(
  favoriteIds: readonly string[],
  lastSeen: Record<string, string>,
): Map<string, number> {
  const baselines = new Map<string, number>();
  for (const id of favoriteIds) {
    const baseline = parseTime(lastSeen[id]);
    if (baseline !== undefined) {
      baselines.set(id, baseline);
    }
  }
  return baselines;
}

// Pide los cómics recién creados por páginas (de más nuevo a más viejo) y
// para al pasar la fecha más antigua de las series seguidas: una o unas pocas
// peticiones, nunca una por serie. Solo guarda lo necesario para contar.
export async function fetchRecentBookEntries(
  api: AxiosInstance,
  favoriteIds: readonly string[],
  lastSeen: Record<string, string>,
): Promise<RecentBookEntry[]> {
  const baselines = getBaselines(favoriteIds, lastSeen);
  if (baselines.size === 0) {
    return [];
  }
  const oldestBaseline = Math.min(...baselines.values());
  const entries: RecentBookEntry[] = [];
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const result = await getRecentBooksByCreated(api, page, PAGE_SIZE);
    const content: readonly Book[] = Array.isArray(result?.content) ? result.content : [];
    let reachedOlder = false;
    for (const book of content) {
      const rawCreated = book.created;
      const created = parseTime(rawCreated);
      if (created === undefined || rawCreated === undefined) {
        continue;
      }
      const baseline = book.seriesId ? baselines.get(book.seriesId) : undefined;
      if (book.seriesId && baseline !== undefined && created > baseline) {
        entries.push({ seriesId: book.seriesId, created: rawCreated });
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
  return entries;
}

// Cuenta en memoria los cómics guardados después de la última visita a cada
// serie seguida, sin volver a pedirlos al servidor.
export function computeNewSeriesCounts(
  favoriteIds: readonly string[],
  entries: readonly RecentBookEntry[],
  lastSeen: Record<string, string>,
): Record<string, number> {
  if (favoriteIds.length === 0 || entries.length === 0) {
    return {};
  }
  const baselines = getBaselines(favoriteIds, lastSeen);
  if (baselines.size === 0) {
    return {};
  }
  const counts: Record<string, number> = {};
  for (const entry of entries) {
    const baseline = baselines.get(entry.seriesId);
    const created = parseTime(entry.created);
    if (baseline !== undefined && created !== undefined && created > baseline) {
      counts[entry.seriesId] = (counts[entry.seriesId] ?? 0) + 1;
    }
  }
  return counts;
}

export function useSeriesNewCounts(favoriteIds: readonly string[], enabled: boolean) {
  const { api } = useAuth();
  const favoriteKey = favoriteIds.join(',');
  const favoriteIdsRef = useRef(favoriteIds);
  favoriteIdsRef.current = favoriteIds;
  const [lastSeen, setLastSeen] = useState<Record<string, string>>({});

  const readLastSeen = useCallback(async () => {
    try {
      setLastSeen(await getSeriesLastSeen());
    } catch {
      // Si no se puede leer lo guardado, se mantienen las fechas anteriores.
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      getSeriesLastSeen()
        .then(values => {
          if (active) {
            setLastSeen(values);
          }
        })
        .catch(() => undefined);
      return () => {
        active = false;
      };
    }, []),
  );

  const recentQuery = useQuery({
    queryKey: ['library', 'recent-created-books', favoriteKey],
    queryFn: async () => {
      if (!api || favoriteIdsRef.current.length === 0) {
        return [];
      }
      const seen = await getSeriesLastSeen();
      return fetchRecentBookEntries(api, favoriteIdsRef.current, seen);
    },
    enabled: !!api && enabled && favoriteIds.length > 0,
    staleTime: RECENT_BOOKS_STALE_TIME,
    retry: false,
  });

  const entries = useMemo<readonly RecentBookEntry[]>(() => {
    const data = recentQuery.data;
    if (!Array.isArray(data)) {
      return EMPTY_ENTRIES;
    }
    return data.filter(
      (item): item is RecentBookEntry =>
        !!item &&
        typeof item === 'object' &&
        typeof item.seriesId === 'string' &&
        typeof item.created === 'string',
    );
  }, [recentQuery.data]);

  const counts = useMemo<Record<string, number>>(() => {
    if (entries.length === 0 || favoriteIds.length === 0) {
      return EMPTY_COUNTS;
    }
    return computeNewSeriesCounts(favoriteIds, entries, lastSeen);
  }, [entries, favoriteIds, lastSeen]);

  const refetch = useCallback(() => {
    readLastSeen().catch(() => undefined);
    recentQuery.refetch().catch(() => undefined);
  }, [readLastSeen, recentQuery]);

  return {
    counts,
    refetch,
  };
}
