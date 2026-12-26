import { useQuery } from '@tanstack/react-query';
import type { AxiosInstance } from 'axios';
import { fetchExplorePeople, fetchGuideTypeGroups } from './exploreApi';
import {
  DISCOVERY_PEOPLE_LIMIT,
  ExplorePeople,
  GuideTypeGroup,
} from './exploreData';

const DISCOVERY_STALE_TIME_MS = 5 * 60_000;

const EMPTY_PEOPLE: ExplorePeople = { characters: [], authors: [] };
const EMPTY_GUIDES: GuideTypeGroup[] = [];

export function useExploreDiscovery(api: AxiosInstance | null, enabled: boolean) {
  const peopleQuery = useQuery({
    queryKey: ['explore', 'people'],
    queryFn: ({ signal }) => fetchExplorePeople(api!, { signal }),
    enabled: !!api && enabled,
    staleTime: DISCOVERY_STALE_TIME_MS,
    retry: false,
  });

  const guidesQuery = useQuery({
    queryKey: ['explore', 'guides'],
    queryFn: ({ signal }) => fetchGuideTypeGroups(api!, { signal }),
    enabled: !!api && enabled,
    staleTime: DISCOVERY_STALE_TIME_MS,
    retry: false,
  });

  const people = peopleQuery.data ?? EMPTY_PEOPLE;
  const characters = Array.isArray(people.characters)
    ? people.characters.slice(0, DISCOVERY_PEOPLE_LIMIT)
    : [];
  const authors = Array.isArray(people.authors)
    ? people.authors.slice(0, DISCOVERY_PEOPLE_LIMIT)
    : [];
  const peopleTruncated = peopleQuery.data?.truncated === true;
  const guideGroups = Array.isArray(guidesQuery.data) ? guidesQuery.data : EMPTY_GUIDES;

  const peopleLoading = !!peopleQuery.isLoading && !peopleQuery.data;
  const guidesLoading = !!guidesQuery.isLoading && !guidesQuery.data;

  return {
    characters,
    authors,
    peopleTruncated,
    guideGroups,
    peopleLoading,
    guidesLoading,
    initialLoading:
      (peopleLoading || guidesLoading) && characters.length === 0 && authors.length === 0 && guideGroups.length === 0,
    peopleError: peopleQuery.isError && !peopleQuery.data,
    guidesError: guidesQuery.isError && !guidesQuery.data,
    isRefreshing: !!peopleQuery.isRefetching || !!guidesQuery.isRefetching,
    refetchPeople: () => {
      peopleQuery.refetch();
    },
    refetchGuides: () => {
      guidesQuery.refetch();
    },
    refetchAll: () => {
      peopleQuery.refetch();
      guidesQuery.refetch();
    },
  };
}
