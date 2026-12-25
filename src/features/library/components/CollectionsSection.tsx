import React, { useCallback, useMemo } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '@features/auth/AuthContext';
import { collectionThumbnailUrl, getCollections } from '@shared/api/komga';
import { CoverCard, CoverGrid, CoverGridLayout, EmptyState, ErrorState } from '@shared/components';
import { useTheme } from '@shared/theme';
import { Collection } from '@shared/types/komga';

interface Props {
  onOpenCollection: (collection: Collection) => void;
  query: CollectionsQuery;
  offline?: boolean;
}

const PAGE_SIZE = 24;

export function useCollectionsQuery(enabled = true) {
  const { api } = useAuth();
  return useInfiniteQuery({
    queryKey: ['collections'],
    queryFn: ({ pageParam = 0 }) => getCollections(api!, pageParam, PAGE_SIZE),
    enabled: !!api && enabled,
    initialPageParam: 0,
    getNextPageParam: lastPage => (lastPage.last ? undefined : lastPage.number + 1),
    retry: false,
  });
}

export type CollectionsQuery = ReturnType<typeof useCollectionsQuery>;

export function CollectionsSection({ onOpenCollection, query: collectionsQuery, offline = false }: Props) {
  const { api, credentials } = useAuth();
  const { colors, layout, spacing, typography } = useTheme();

  const collections = useMemo(
    () => collectionsQuery.data?.pages.flatMap(page => page.content ?? []) ?? [],
    [collectionsQuery.data],
  );

  const renderItem = useCallback(
    (item: Collection, _index: number, gridLayout: CoverGridLayout) => {
      const count = Array.isArray(item.seriesIds) ? item.seriesIds.length : 0;
      return (
        <CoverCard
          coverUri={
            credentials ? collectionThumbnailUrl(credentials.baseUrl, item.id) : ''
          }
          title={item.name}
          detail={`${count} ${count === 1 ? 'serie' : 'series'}`}
          width={gridLayout.cardWidth}
          style={styles.gridCard}
          onPress={() => onOpenCollection(item)}
        />
      );
    },
    [credentials, onOpenCollection],
  );

  if (offline) {
    return (
      <View
        style={[
          styles.messageContainer,
          { paddingHorizontal: layout.screenPadding },
        ]}>
        <Text style={[typography.body, styles.message, { color: colors.textSecondary }]}>
          Sin conexión: las colecciones no están disponibles.
        </Text>
      </View>
    );
  }

  if (!api) {
    return <ErrorState message="No hay ningún servidor activo." />;
  }

  if (collectionsQuery.isLoading) {
    return <ActivityIndicator style={styles.loader} color={colors.textHighlight} />;
  }

  if (collectionsQuery.isError && collections.length === 0) {
    return (
      <ErrorState
        message="No se pudieron cargar las colecciones."
        onRetry={() => collectionsQuery.refetch()}
      />
    );
  }

  return (
    <CoverGrid
      data={collections}
      keyExtractor={item => item.id}
      renderItem={renderItem}
      viewMode="grid"
      refreshing={collectionsQuery.isRefetching && !collectionsQuery.isFetchingNextPage}
      onRefresh={() => collectionsQuery.refetch()}
      onEndReached={() => {
        if (collectionsQuery.hasNextPage && !collectionsQuery.isFetchingNextPage) {
          collectionsQuery.fetchNextPage();
        }
      }}
      empty={<EmptyState message="No hay colecciones en el servidor." />}
      footer={
        collectionsQuery.isFetchingNextPage ? (
          <ActivityIndicator color={colors.textHighlight} />
        ) : undefined
      }
      contentContainerStyle={{ paddingTop: spacing.lg }}
    />
  );
}

const styles = StyleSheet.create({
  messageContainer: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  message: { textAlign: 'center' },
  gridCard: { marginBottom: 18 },
  loader: { marginTop: 40 },
});
