import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@features/auth/AuthContext';
import {
  getAllReadLists,
  getAllReadListBooks,
  getReadListThumbnails,
} from '@shared/api/komga';
import { getHomeGuideReadCount, HomeGuideEntry, sortGuidesStartedFirst } from './homeData';

// Una sola consulta para las guías de Inicio: la lista y, por guía, sus
// cómics y si tiene portada propia. «Guías de lectura» y «Sigue con» leen
// de aquí, así que no se piden dos veces.
export function useHomeGuides() {
  const { api } = useAuth();

  const query = useQuery({
    queryKey: ['readlists', 'home'],
    queryFn: async (): Promise<HomeGuideEntry[]> => {
      const guides = await getAllReadLists(api!);
      return Promise.all(
        guides.map(async guide => {
          const totalFromList = Array.isArray(guide.bookIds) ? guide.bookIds.length : 0;
          const [books, posters] = await Promise.all([
            getAllReadListBooks(api!, guide.id, 500).catch(() => undefined),
            getReadListThumbnails(api!, guide.id).catch(() => []),
          ]);
          return {
            guide,
            ...(books ? { books } : {}),
            ...(books ? { readCount: getHomeGuideReadCount(books) } : {}),
            totalCount: totalFromList > 0 ? totalFromList : books?.length ?? 0,
            hasOwnCover: posters.length > 0,
          };
        }),
      );
    },
    enabled: !!api,
    retry: false,
  });

  const entries = useMemo<HomeGuideEntry[]>(
    () => (Array.isArray(query.data) ? query.data : []),
    [query.data],
  );
  const sortedEntries = useMemo(() => sortGuidesStartedFirst(entries), [entries]);

  return { query, entries, sortedEntries };
}
