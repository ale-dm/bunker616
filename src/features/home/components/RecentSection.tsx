import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { View } from 'react-native';
import { useAuth } from '@features/auth/AuthContext';
import { getSeries } from '@shared/api/komga';
import { CoverRow, EmptyState, ErrorState, SectionTitle } from '@shared/components';
import { makeSeriesCoverItem } from '../homeCoverItems';
import type { HomeSectionProps } from '../homeSections';

// «Recién llegadas a tu Komga», por series y en fila horizontal.
export function RecentSection({ navigation }: HomeSectionProps) {
  const { api, credentials } = useAuth();
  const recentQuery = useQuery({
    queryKey: ['home', 'recent'],
    queryFn: () => getSeries(api!, { sort: 'recent', size: 10 }),
    enabled: !!api,
  });

  const baseUrl = credentials?.baseUrl ?? '';
  const seriesList = recentQuery.isError ? [] : recentQuery.data?.content ?? [];

  if (seriesList.length === 0) {
    if (recentQuery.isError) {
      return (
        <View>
          <SectionTitle title="Recién llegadas a tu Komga" />
          <ErrorState onRetry={() => recentQuery.refetch()} />
        </View>
      );
    }
    if (recentQuery.data) {
      return <EmptyState message="Todavía no hay series en la biblioteca." />;
    }
    return null;
  }

  const items = seriesList.map(series =>
    makeSeriesCoverItem({
      series,
      baseUrl,
      onPress: () =>
        navigation.navigate('Series', {
          seriesId: series.id,
          title: series.metadata.title || series.name,
        }),
    }),
  );

  return <CoverRow title="Recién llegadas a tu Komga" items={items} />;
}
