import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { View } from 'react-native';
import { useAuth } from '@features/auth/AuthContext';
import { getFavoriteIds } from '@features/library/favorites';
import { getSeriesLastSeen } from '@features/library/seriesSeen';
import { getSeriesBooks, getSeriesById } from '@shared/api/komga';
import { CoverRow, ErrorState, SectionTitle } from '@shared/components';
import { makeSeriesCoverItem } from '../homeCoverItems';
import type { HomeSectionProps } from '../homeSections';

// «Novedades en lo que sigues»: series favoritas con cómics creados después
// de la última vez que se abrieron.
export function FollowingUpdatesSection({ navigation }: HomeSectionProps) {
  const { api, credentials } = useAuth();

  const followedQuery = useQuery({
    queryKey: ['home', 'following'],
    queryFn: async () => {
      const ids = await getFavoriteIds();
      const lastSeen = await getSeriesLastSeen();
      const entries = await Promise.all(
        ids.map(async id => {
          const [series, books] = await Promise.all([
            getSeriesById(api!, id),
            getSeriesBooks(api!, id, 0, 500),
          ]);
          const since = lastSeen[id] ? Date.parse(lastSeen[id]) : undefined;
          const newCount =
            since === undefined
              ? 0
              : (books.content ?? []).filter(book => book.created && Date.parse(book.created) > since)
                  .length;
          return { series, newCount };
        }),
      );
      return entries.filter(entry => entry.newCount > 0);
    },
    enabled: !!api,
  });

  const baseUrl = credentials?.baseUrl ?? '';
  const items = (followedQuery.isError ? [] : followedQuery.data ?? []).map(({ series, newCount }) =>
    makeSeriesCoverItem({
      series,
      baseUrl,
      label: `${newCount} ${newCount === 1 ? 'nuevo' : 'nuevos'}`,
      onPress: () =>
        navigation.navigate('Series', {
          seriesId: series.id,
          title: series.metadata.title || series.name,
        }),
    }),
  );

  if (items.length === 0) {
    if (followedQuery.isError) {
      return (
        <View>
          <SectionTitle title="Novedades en lo que sigues" />
          <ErrorState onRetry={() => followedQuery.refetch()} />
        </View>
      );
    }
    return null;
  }

  return <CoverRow title="Novedades en lo que sigues" items={items} />;
}
