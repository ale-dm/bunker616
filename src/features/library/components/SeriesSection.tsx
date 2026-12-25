import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useAuth } from '@features/auth/AuthContext';
import { flushPendingProgress } from '@features/sync/progressQueue';
import { getLibraries, getSeries, getSeriesById, SeriesSort } from '@shared/api/komga';
import {
  Chip,
  CoverCard,
  CoverGrid,
  CoverGridLayout,
  EmptyState,
  ErrorState,
} from '@shared/components';
import { useTheme } from '@shared/theme';
import { Series } from '@shared/types/komga';
import {
  getSeriesCoverText,
  getSeriesProgressLabel,
  getSeriesProgressRatio,
  getSeriesReadLabel,
} from '@shared/utils/coverCardData';
import { seriesCoverUri } from '../coverStore';
import { getFavoriteIds } from '../favorites';
import { LIBRARY_SORT_OPTIONS } from '../sortOptions';
import { SeriesListItem } from './SeriesListItem';
import { useSeriesNewCounts } from '../useSeriesNewCounts';

const PAGE_SIZE = 24;
const VIEW_MODE_KEY = 'bunker616.libraryViewMode';

type ViewMode = 'grid' | 'list';
type ReadFilter = 'all' | 'UNREAD' | 'IN_PROGRESS' | 'READ';

const READ_FILTERS: { value: ReadFilter; label: string }[] = [
  { value: 'all', label: 'Todas' },
  { value: 'UNREAD', label: 'Sin empezar' },
  { value: 'IN_PROGRESS', label: 'En curso' },
  { value: 'READ', label: 'Leídas' },
];

interface Props {
  onOpenSeries: (seriesId: string, title: string) => void;
  offline: boolean;
  offlineMessage?: string;
}

export function SeriesSection({ onOpenSeries, offline, offlineMessage }: Props) {
  const { api, credentials } = useAuth();
  const { colors, layout, radii, spacing, typography } = useTheme();
  const queryClient = useQueryClient();
  const [libraryId, setLibraryId] = useState<string | undefined>(undefined);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SeriesSort>('title');
  const [readFilter, setReadFilter] = useState<ReadFilter>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);

  const seriesQueryKey = useMemo(
    () => ['series', libraryId, search.trim(), sort, readFilter],
    [libraryId, search, sort, readFilter],
  );
  const seriesQueryKeyRef = useRef(seriesQueryKey);
  seriesQueryKeyRef.current = seriesQueryKey;

  useFocusEffect(
    useCallback(() => {
      let active = true;
      getFavoriteIds()
        .then(ids => {
          if (active) {
            setFavoriteIds(ids);
          }
        })
        .catch(() => undefined);
      const refreshLibrary = async () => {
        if (api) {
          await flushPendingProgress(api).catch(() => undefined);
        }
        if (active) {
          queryClient.invalidateQueries({ queryKey: ['readlists'] });
          queryClient.invalidateQueries({ queryKey: ['readlist'] });
          queryClient.invalidateQueries({ queryKey: ['collections'] });
          queryClient.invalidateQueries({ queryKey: ['reader', 'next'] });
          queryClient.invalidateQueries({ queryKey: ['series', 'new-counts'] });
          // La fecha de última lectura cambia al leer: solo refresca la lista
          // actual cuando ese es el orden elegido, y no todas las series.
          const key = seriesQueryKeyRef.current;
          if (key[3] === 'readDate') {
            queryClient.invalidateQueries({ queryKey: key });
          }
        }
      };
      refreshLibrary().catch(() => undefined);
      return () => {
        active = false;
      };
    }, [api, queryClient]),
  );

  useEffect(() => {
    AsyncStorage.getItem(VIEW_MODE_KEY).then(stored => {
      if (stored === 'grid' || stored === 'list') {
        setViewMode(stored);
      }
    });
  }, []);

  const toggleViewMode = () => {
    const next = viewMode === 'grid' ? 'list' : 'grid';
    setViewMode(next);
    AsyncStorage.setItem(VIEW_MODE_KEY, next);
  };

  const librariesQuery = useQuery({
    queryKey: ['libraries'],
    queryFn: () => getLibraries(api!),
    enabled: !!api && !offline,
  });

  const seriesQuery = useInfiniteQuery({
    queryKey: seriesQueryKey,
    queryFn: ({ pageParam = 0 }) =>
      getSeries(api!, {
        libraryId,
        search: search.trim(),
        sort,
        readStatus: readFilter === 'all' ? undefined : readFilter,
        page: pageParam,
        size: PAGE_SIZE,
      }),
    enabled: !!api && !offline && !favoritesOnly,
    initialPageParam: 0,
    getNextPageParam: lastPage => (lastPage.last ? undefined : lastPage.number + 1),
  });

  const favoritesQuery = useQuery({
    queryKey: ['favorites', favoriteIds],
    queryFn: () => Promise.all(favoriteIds.map(id => getSeriesById(api!, id))),
    enabled: !!api && !offline && favoritesOnly && favoriteIds.length > 0,
  });

  const { counts: newCounts, refetch: refetchNewCounts } = useSeriesNewCounts(
    favoriteIds,
    !offline,
  );

  const series: Series[] = useMemo(() => {
    if (favoritesOnly) {
      return favoriteIds.length > 0 ? (favoritesQuery.data ?? []) : [];
    }
    return seriesQuery.data?.pages.flatMap(page => page.content ?? []) ?? [];
  }, [favoritesOnly, favoriteIds, favoritesQuery.data, seriesQuery.data]);

  const isLoadingSeries = favoritesOnly
    ? favoriteIds.length > 0 && favoritesQuery.isLoading
    : seriesQuery.isLoading;
  const isErrorSeries = favoritesOnly ? favoritesQuery.isError : seriesQuery.isError;
  const isRefreshingSeries = favoritesOnly
    ? favoritesQuery.isRefetching
    : seriesQuery.isRefetching && !seriesQuery.isFetchingNextPage;

  const { sortLabel, nextSort } = useMemo(() => {
    const index = LIBRARY_SORT_OPTIONS.findIndex(option => option.value === sort);
    const current = LIBRARY_SORT_OPTIONS[index >= 0 ? index : 0];
    const next = LIBRARY_SORT_OPTIONS[(index + 1) % LIBRARY_SORT_OPTIONS.length];
    return { sortLabel: current.label, nextSort: next.value };
  }, [sort]);

  const totalCount = useMemo(() => {
    if (favoritesOnly) {
      return favoriteIds.length > 0
        ? (favoritesQuery.data?.length ?? favoriteIds.length)
        : 0;
    }
    const firstPage = seriesQuery.data?.pages?.[0];
    if (typeof firstPage?.totalElements === 'number') {
      return firstPage.totalElements;
    }
    return seriesQuery.data ? series.length : undefined;
  }, [favoritesOnly, favoriteIds, favoritesQuery.data, seriesQuery.data, series.length]);
  const countLabel =
    totalCount === undefined
      ? ''
      : `${totalCount} ${totalCount === 1 ? 'serie' : 'series'}`;

  const handleRefresh = () => {
    librariesQuery.refetch();
    refetchNewCounts();
    if (favoritesOnly) {
      if (favoriteIds.length > 0) {
        favoritesQuery.refetch();
      }
    } else {
      seriesQuery.refetch();
    }
  };

  const handleEndReached = () => {
    if (!favoritesOnly && seriesQuery.hasNextPage && !seriesQuery.isFetchingNextPage) {
      seriesQuery.fetchNextPage();
    }
  };

  const renderSeriesItem = useCallback(
    (item: Series, _index: number, gridLayout: CoverGridLayout) => {
      const text = getSeriesCoverText(item);
      const title = text.title || item.metadata.title || item.name;
      const onPress = () => onOpenSeries(item.id, title);
      if (gridLayout.viewMode === 'list') {
        return <SeriesListItem series={item} onPress={onPress} />;
      }
      const newCount = newCounts[item.id] ?? 0;
      const newLabel =
        newCount > 0 ? `${newCount} ${newCount === 1 ? 'nuevo' : 'nuevos'}` : undefined;
      return (
        <CoverCard
          coverUri={credentials ? seriesCoverUri(credentials.baseUrl, item.id) : ''}
          title={title}
          detail={getSeriesReadLabel(item) ?? text.detail}
          progress={getSeriesProgressRatio(item)}
          progressLabel={getSeriesProgressLabel(item)}
          label={newLabel}
          stacked
          width={gridLayout.cardWidth}
          onPress={onPress}
          style={styles.gridCard}
        />
      );
    },
    [credentials, newCounts, onOpenSeries],
  );

  const emptyComponent = useMemo<React.ReactElement>(() => {
    if (isLoadingSeries) {
      return <ActivityIndicator style={styles.loader} color={colors.textHighlight} />;
    }
    if (isErrorSeries) {
      return (
        <ErrorState
          message={
            favoritesOnly
              ? 'No se pudieron cargar las series favoritas.'
              : 'No se pudieron cargar las series.'
          }
          onRetry={() => {
            if (favoritesOnly) {
              favoritesQuery.refetch();
            } else {
              seriesQuery.refetch();
            }
          }}
        />
      );
    }
    return (
      <EmptyState
        message={
          favoritesOnly
            ? 'Todavía no tienes series favoritas.'
            : 'No se encontraron series.'
        }
      />
    );
  }, [colors.textHighlight, favoritesOnly, favoritesQuery, isErrorSeries, isLoadingSeries, seriesQuery]);

  if (offline) {
    return (
      <View
        style={[
          styles.offlineContainer,
          { paddingHorizontal: layout.screenPadding },
        ]}>
        <Text
          accessibilityRole="alert"
          style={[typography.body, styles.offlineText, { color: colors.textSecondary }]}>
          {offlineMessage ??
            'Sin conexión: solo se muestran los números descargados. Ábrelos en Descargas.'}
        </Text>
      </View>
    );
  }

  const header = (
    <View>
      <View style={[styles.summaryRow, { marginTop: spacing.xs }]}>
        <Text style={[typography.meta, { color: colors.textSecondary }]}>{countLabel}</Text>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={`Orden: ${sortLabel}`}
          accessibilityHint="Cambia el orden de las series"
          onPress={() => setSort(nextSort)}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={styles.sortButton}>
          <Text style={[typography.bodyStrong, { color: colors.text }]}>{sortLabel}</Text>
        </TouchableOpacity>
      </View>

      <View style={[styles.searchRow, { marginTop: spacing.md }]}>
        <TextInput
          accessibilityLabel="Filtrar series por nombre"
          style={[
            styles.search,
            typography.body,
            {
              minHeight: layout.roundButtonSize,
              backgroundColor: colors.buttonSecondary,
              borderRadius: radii.pill,
              color: colors.text,
              paddingHorizontal: spacing.lg,
            },
          ]}
          placeholder="Filtrar por nombre"
          placeholderTextColor={colors.textSecondary}
          value={search}
          onChangeText={setSearch}
        />
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={
            favoritesOnly ? 'Mostrar todas las series' : 'Mostrar solo favoritas'
          }
          accessibilityState={{ selected: favoritesOnly }}
          onPress={() => setFavoritesOnly(value => !value)}
          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          style={[
            styles.iconButton,
            {
              width: layout.roundButtonSize,
              height: layout.roundButtonSize,
              borderRadius: radii.pill,
              marginLeft: spacing.sm,
              backgroundColor: favoritesOnly
                ? colors.buttonContrast
                : colors.buttonSecondary,
            },
          ]}>
          <Text
            style={[
              typography.bodyStrong,
              { color: favoritesOnly ? colors.buttonContrastText : colors.text },
            ]}>
            {favoritesOnly ? '★' : '☆'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={viewMode === 'grid' ? 'Ver en lista' : 'Ver en cuadrícula'}
          onPress={toggleViewMode}
          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          style={[
            styles.iconButton,
            {
              width: layout.roundButtonSize,
              height: layout.roundButtonSize,
              borderRadius: radii.pill,
              marginLeft: spacing.sm,
              backgroundColor: colors.buttonSecondary,
            },
          ]}>
          <Text style={[typography.bodyStrong, { color: colors.textHighlight }]}>
            {viewMode === 'grid' ? '☰' : '▦'}
          </Text>
        </TouchableOpacity>
      </View>

      {Array.isArray(librariesQuery.data) && librariesQuery.data.length > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginTop: spacing.sm }}
          contentContainerStyle={{ paddingRight: spacing.sm }}>
          {[{ id: undefined, name: 'Todas' }, ...librariesQuery.data].map(item => (
            <Chip
              key={item.id ?? 'all'}
              label={item.name}
              active={libraryId === item.id}
              onPress={() => setLibraryId(item.id)}
            />
          ))}
        </ScrollView>
      )}

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={{ marginTop: spacing.xs }}
        contentContainerStyle={{ paddingRight: spacing.sm }}>
        {READ_FILTERS.map(option => (
          <Chip
            key={option.value}
            label={option.label}
            active={readFilter === option.value}
            onPress={() => setReadFilter(option.value)}
          />
        ))}
      </ScrollView>
    </View>
  );

  return (
    <CoverGrid
      data={series}
      keyExtractor={item => item.id}
      renderItem={renderSeriesItem}
      viewMode={viewMode}
      header={header}
      empty={emptyComponent}
      footer={
        !favoritesOnly && seriesQuery.isFetchingNextPage ? (
          <ActivityIndicator color={colors.textHighlight} />
        ) : undefined
      }
      refreshing={isRefreshingSeries}
      onRefresh={handleRefresh}
      onEndReached={handleEndReached}
    />
  );
}

const styles = StyleSheet.create({
  offlineContainer: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  offlineText: { textAlign: 'center' },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 32,
  },
  sortButton: { paddingVertical: 4 },
  searchRow: { flexDirection: 'row', alignItems: 'center' },
  search: { flex: 1, paddingVertical: 8 },
  iconButton: { alignItems: 'center', justifyContent: 'center' },
  gridCard: { marginBottom: 18 },
  loader: { marginTop: 40 },
});
