import React, { useCallback, useMemo } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import {
  ActivityIndicator,
  FlatList,
  ListRenderItemInfo,
  RefreshControl,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { useAuth } from '@features/auth/AuthContext';
import { collectionThumbnailUrl, getCollections } from '@shared/api/komga';
import { CoverCard, EmptyState, ErrorState } from '@shared/components';
import { useTheme } from '@shared/theme';
import { Collection } from '@shared/types/komga';
import { useGridColumns } from '@shared/utils/useGridColumns';

interface Props {
  onOpenCollection: (collection: Collection) => void;
  query: CollectionsQuery;
}

const PAGE_SIZE = 24;

export function useCollectionsQuery() {
  const { api } = useAuth();
  return useInfiniteQuery({
    queryKey: ['collections'],
    queryFn: ({ pageParam = 0 }) => getCollections(api!, pageParam, PAGE_SIZE),
    enabled: !!api,
    initialPageParam: 0,
    getNextPageParam: lastPage => (lastPage.last ? undefined : lastPage.number + 1),
    retry: false,
  });
}

export type CollectionsQuery = ReturnType<typeof useCollectionsQuery>;

export function CollectionsSection({ onOpenCollection, query: collectionsQuery }: Props) {
  const { api, credentials } = useAuth();
  const { colors, layout, spacing } = useTheme();
  const columns = useGridColumns();
  const { width: windowWidth } = useWindowDimensions();
  const gridWidth = Math.max(
    1,
    (windowWidth - layout.screenPadding * 2 - layout.coverGap * (columns - 1)) / columns,
  );

  const collections = useMemo(
    () => collectionsQuery.data?.pages.flatMap(page => page.content) ?? [],
    [collectionsQuery.data],
  );

  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<Collection>) => {
      const count = item.seriesIds.length;
      return (
        <CoverCard
          coverUri={
            credentials ? collectionThumbnailUrl(credentials.baseUrl, item.id) : ''
          }
          title={item.name}
          detail={`${count} ${count === 1 ? 'serie' : 'series'}`}
          width={gridWidth}
          style={styles.gridCard}
          onPress={() => onOpenCollection(item)}
        />
      );
    },
    [credentials, gridWidth, onOpenCollection],
  );

  if (!api) {
    return <ErrorState message="No hay ningún servidor activo." />;
  }

  if (collectionsQuery.isLoading) {
    return <ActivityIndicator style={styles.loader} color={colors.textHighlight} />;
  }

  if (collectionsQuery.isError && collections.length === 0) {
    return <ErrorState onRetry={() => collectionsQuery.refetch()} />;
  }

  return (
    <FlatList
      key={`collections-${columns}`}
      data={collections}
      keyExtractor={item => item.id}
      numColumns={columns}
      columnWrapperStyle={styles.row}
      contentContainerStyle={[
        styles.listContent,
        {
          paddingHorizontal: layout.screenPadding,
          paddingTop: spacing.lg,
          paddingBottom: spacing.xl,
        },
      ]}
      refreshControl={
        <RefreshControl
          refreshing={collectionsQuery.isRefetching && !collectionsQuery.isFetchingNextPage}
          onRefresh={() => {
            collectionsQuery.refetch();
          }}
          tintColor={colors.textHighlight}
        />
      }
      onEndReachedThreshold={0.5}
      onEndReached={() => {
        if (collectionsQuery.hasNextPage && !collectionsQuery.isFetchingNextPage) {
          collectionsQuery.fetchNextPage();
        }
      }}
      renderItem={renderItem}
      ListEmptyComponent={<EmptyState message="No hay colecciones en el servidor." />}
      ListFooterComponent={
        collectionsQuery.isFetchingNextPage ? (
          <ActivityIndicator color={colors.textHighlight} />
        ) : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  listContent: { flexGrow: 1 },
  row: { justifyContent: 'space-between' },
  gridCard: { marginBottom: 18 },
  loader: { marginTop: 40 },
});
