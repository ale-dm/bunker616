import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@features/auth/AuthContext';
import { getAllReadListBooks, getAllReadLists } from '@shared/api/komga';
import {
  buildHomeGuideEntries,
  getContinueGuideCandidates,
  getHomeGuideReadCount,
  HomeGuideEntry,
  isGuideInProgress,
  MAX_CONTINUE_GUIDE_ATTEMPTS,
  sortGuidesRecentFirst,
} from './homeData';
import { useHomeReading } from './useHomeReading';

export const HOME_GUIDES_LIMIT = 10;

function keepPreviousGuide(
  previousData: HomeGuideEntry | null | undefined,
): HomeGuideEntry | null {
  return previousData ?? null;
}

// La lista de guías solo se pide una vez y se cruza con lo último leído para
// ordenarlas y saber cuál es la candidata de «Sigue con». Los cómics solo se
// piden de la guía elegida (o de la siguiente si la primera ya está terminada),
// con un máximo de intentos fijo.
export function useHomeGuides() {
  const { api } = useAuth();
  const { inProgress, readBooks, inProgressQuery, readQuery } = useHomeReading();

  const query = useQuery({
    queryKey: ['readlists'],
    queryFn: () => getAllReadLists(api!),
    enabled: !!api,
    retry: false,
  });

  const entries = useMemo<HomeGuideEntry[]>(() => {
    const guides = Array.isArray(query.data) ? query.data : [];
    return buildHomeGuideEntries(guides, [...inProgress, ...readBooks]);
  }, [query.data, inProgress, readBooks]);
  const sortedEntries = useMemo(() => sortGuidesRecentFirst(entries), [entries]);
  const attempts = useMemo(
    () => getContinueGuideCandidates(entries).slice(0, MAX_CONTINUE_GUIDE_ATTEMPTS),
    [entries],
  );
  const attemptIds = attempts.map(entry => entry.guide.id);
  // No se piden los cómics hasta que la lista y lo último leído (en curso y
  // terminados) han terminado, bien o mal: si no, se elegiría una guía y
  // saltaría a otra en cuanto llegara la otra consulta.
  const ready = !query.isLoading && !inProgressQuery.isLoading && !readQuery.isLoading;

  const continueQuery = useQuery({
    queryKey: ['readlists', 'home', 'continue', ...attemptIds],
    queryFn: async (): Promise<HomeGuideEntry | null> => {
      for (const candidate of attempts) {
        const books = await getAllReadListBooks(api!, candidate.guide.id, 500);
        const entry: HomeGuideEntry = {
          ...candidate,
          books,
          readCount: getHomeGuideReadCount(books),
        };
        if (isGuideInProgress(entry)) {
          return entry;
        }
      }
      return null;
    },
    enabled: !!api && attempts.length > 0 && ready,
    retry: false,
    placeholderData: attempts.length > 0 && ready ? keepPreviousGuide : undefined,
  });

  return {
    query,
    entries,
    sortedEntries,
    continueQuery,
    continueEntry: continueQuery.data ?? undefined,
  };
}
