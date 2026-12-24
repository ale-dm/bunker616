import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { View } from 'react-native';
import { useAuth } from '@features/auth/AuthContext';
import { getPrimaryAuthor } from '@features/comic/comicDetail';
import { buildSeriesSearchQuery, getSeries } from '@shared/api/komga';
import { CoverRow, ErrorState, SectionTitle } from '@shared/components';
import { makeSeriesCoverItem } from '../homeCoverItems';
import { selectHeroBook } from '../homeData';
import type { HomeSectionProps } from '../homeSections';
import { useHomeReading } from '../useHomeReading';

// «Más de <autor>»: otras series del autor principal de lo último leído.
// Si Komga no trae autores, la sección no aparece.
export function AuthorSection({ navigation }: HomeSectionProps) {
  const { api, credentials } = useAuth();
  const { inProgress, onDeck, ready } = useHomeReading();
  const hero = ready ? selectHeroBook(inProgress, onDeck) : undefined;
  const author = getPrimaryAuthor(hero?.book);

  const authorQuery = useQuery({
    queryKey: ['home', 'author', author],
    queryFn: () =>
      getSeries(api!, {
        search: buildSeriesSearchQuery({ author: author! }),
        size: 10,
      }),
    enabled: !!api && !!author,
    retry: false,
  });

  if (!ready || !author) {
    return null;
  }

  const baseUrl = credentials?.baseUrl ?? '';
  const seriesList = (authorQuery.data?.content ?? []).filter(
    series => series.id !== hero?.book.seriesId,
  );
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

  if (items.length === 0) {
    if (authorQuery.isError) {
      return (
        <View>
          <SectionTitle title={`Más de ${author}`} />
          <ErrorState onRetry={() => authorQuery.refetch()} />
        </View>
      );
    }
    return null;
  }

  return <CoverRow title={`Más de ${author}`} items={items} />;
}
