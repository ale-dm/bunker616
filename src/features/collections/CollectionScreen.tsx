import React, { useMemo } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '@navigation/types';
import { useAuth } from '@features/auth/AuthContext';
import { getCollectionSeries } from '@shared/api/komga';
import { seriesCoverUri } from '@features/library/coverStore';
import { CoverCard, EmptyState, ErrorState, ScreenBackground } from '@shared/components';
import { useTheme } from '@shared/theme';
import { Series } from '@shared/types/komga';
import { useGridColumns } from '@shared/utils/useGridColumns';
import {
  getSeriesCoverText,
  getSeriesProgressLabel,
  getSeriesProgressRatio,
  getSeriesUnreadLabel,
} from '@shared/utils/coverCardData';

type Props = NativeStackScreenProps<RootStackParamList, 'Collection'>;

const PAGE_SIZE = 24;

export function CollectionScreen({ route, navigation }: Props) {
  const { collectionId, title } = route.params;
  const { api, credentials } = useAuth();
  const { colors, layout, spacing, typography } = useTheme();
  const insets = useSafeAreaInsets();
  const columns = useGridColumns();
  const { width: windowWidth } = useWindowDimensions();
  const gridWidth = Math.max(
    1,
    (windowWidth - layout.screenPadding * 2 - layout.coverGap * (columns - 1)) / columns,
  );

  const seriesQuery = useInfiniteQuery({
    queryKey: ['collection', collectionId, 'series'],
    queryFn: ({ pageParam = 0 }) => getCollectionSeries(api!, collectionId, pageParam, PAGE_SIZE),
    enabled: !!api,
    initialPageParam: 0,
    getNextPageParam: lastPage => (lastPage.last ? undefined : lastPage.number + 1),
  });

  const series: Series[] = useMemo(
    () => seriesQuery.data?.pages.flatMap(page => page.content) ?? [],
    [seriesQuery.data],
  );

  const baseUrl = credentials?.baseUrl ?? '';

  return (
    <ScreenBackground style={{ paddingTop: insets.top }}>
      <View style={[styles.header, { paddingHorizontal: layout.screenPadding }]}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Volver"
          onPress={() => navigation.goBack()}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={{ marginTop: spacing.sm }}>
          <Text style={[typography.body, { color: colors.textHighlight }]}>‹ Volver</Text>
        </TouchableOpacity>
        <Text
          accessibilityRole="header"
          numberOfLines={2}
          style={[typography.screenTitle, { color: colors.text, marginTop: spacing.sm }]}>
          {title}
        </Text>
      </View>

      {!api ? (
        <ErrorState message="No hay ningún servidor activo." onBack={() => navigation.goBack()} />
      ) : seriesQuery.isLoading ? (
        <ActivityIndicator style={styles.loader} color={colors.textHighlight} />
      ) : seriesQuery.isError && series.length === 0 ? (
        <ErrorState onRetry={() => seriesQuery.refetch()} />
      ) : (
        <FlatList
          key={`grid-${columns}`}
          data={series}
          keyExtractor={item => item.id}
          numColumns={columns}
          columnWrapperStyle={styles.row}
          contentContainerStyle={{
            paddingHorizontal: layout.screenPadding,
            paddingTop: spacing.lg,
            paddingBottom: insets.bottom + spacing.xl,
          }}
          refreshControl={
            <RefreshControl
              refreshing={seriesQuery.isRefetching && !seriesQuery.isFetchingNextPage}
              onRefresh={() => {
                seriesQuery.refetch();
              }}
              tintColor={colors.textHighlight}
            />
          }
          onEndReachedThreshold={0.5}
          onEndReached={() => {
            if (seriesQuery.hasNextPage && !seriesQuery.isFetchingNextPage) {
              seriesQuery.fetchNextPage();
            }
          }}
          renderItem={({ item }) => {
            const text = getSeriesCoverText(item);
            const name = text.title || item.metadata.title || item.name;
            return (
              <CoverCard
                coverUri={baseUrl ? seriesCoverUri(baseUrl, item.id) : ''}
                title={name}
                meta={text.meta}
                detail={text.detail}
                detailTone={text.detailTone}
                progress={getSeriesProgressRatio(item)}
                progressLabel={getSeriesProgressLabel(item)}
                highlight={getSeriesUnreadLabel(item)}
                stacked
                width={gridWidth}
                style={styles.gridCard}
                onPress={() =>
                  navigation.navigate('Series', { seriesId: item.id, title: name })
                }
              />
            );
          }}
          ListEmptyComponent={<EmptyState message="Esta colección no tiene series." />}
          ListFooterComponent={
            seriesQuery.isFetchingNextPage ? (
              <ActivityIndicator color={colors.textHighlight} />
            ) : undefined
          }
        />
      )}
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  header: { paddingBottom: 12 },
  row: { justifyContent: 'space-between' },
  gridCard: { marginBottom: 18 },
  loader: { marginTop: 40 },
});
