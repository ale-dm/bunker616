import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LibraryScreenProps, LibraryTabSection } from '@navigation/types';
import { useAuth } from '@features/auth/AuthContext';
import { flushPendingProgress } from '@features/sync/progressQueue';
import {
  getLibraries,
  getSeries,
  getSeriesById,
  SeriesSort,
} from '@shared/api/komga';
import { getFavoriteIds } from './favorites';
import { seriesCoverUri } from './coverStore';
import { useGridColumns } from '@shared/utils/useGridColumns';
import { Chip, CoverCard, EmptyState, ErrorState, ScreenBackground, SegmentedControl } from '@shared/components';
import { DownloadsSection } from './components/DownloadsSection';
import { GuidesSection } from './components/GuidesSection';
import { CollectionsSection, useCollectionsQuery } from './components/CollectionsSection';
import { useTheme } from '@shared/theme';
import { Series } from '@shared/types/komga';
import {
  getSeriesCoverText,
  getSeriesProgressLabel,
  getSeriesProgressRatio,
  getSeriesUnreadLabel,
} from '@shared/utils/coverCardData';
import { SeriesListItem } from './components/SeriesListItem';
import { LIBRARY_SORT_OPTIONS } from './sortOptions';

const PAGE_SIZE = 24;
const VIEW_MODE_KEY = 'bunker616.libraryViewMode';

type ViewMode = 'grid' | 'list';

type LibrarySection = LibraryTabSection;

const SECTION_OPTIONS: { value: LibrarySection; label: string }[] = [
  { value: 'biblioteca', label: 'Series' },
  { value: 'guias', label: 'Guías' },
  { value: 'colecciones', label: 'Colecciones' },
  { value: 'descargas', label: 'Descargas' },
];

type ReadFilter = 'all' | 'UNREAD' | 'IN_PROGRESS' | 'READ';

const READ_FILTERS: { value: ReadFilter; label: string }[] = [
  { value: 'all', label: 'Todas' },
  { value: 'UNREAD', label: 'Sin empezar' },
  { value: 'IN_PROGRESS', label: 'En curso' },
  { value: 'READ', label: 'Leídas' },
];

export function LibraryScreen({ navigation, route }: LibraryScreenProps) {
  const { api, credentials } = useAuth();
  const { colors, layout, spacing, radii, typography } = useTheme();
  const insets = useSafeAreaInsets();
  const columns = useGridColumns();
  const { width: windowWidth } = useWindowDimensions();
  const gridWidth = Math.max(
    1,
    (windowWidth - layout.screenPadding * 2 - layout.coverGap * (columns - 1)) / columns,
  );
  const [libraryId, setLibraryId] = useState<string | undefined>(undefined);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SeriesSort>('title');
  const [readFilter, setReadFilter] = useState<ReadFilter>('all');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [section, setSection] = useState<LibrarySection>('biblioteca');
  const queryClient = useQueryClient();
  const seriesQueryKey = useMemo(
    () => ['series', libraryId, search.trim(), sort, readFilter],
    [libraryId, search, sort, readFilter],
  );
  const seriesQueryKeyRef = useRef(seriesQueryKey);
  seriesQueryKeyRef.current = seriesQueryKey;

  useEffect(() => {
    const requested = route.params?.section;
    if (requested) {
      setSection(requested);
      navigation.setParams({ section: undefined });
    }
  }, [route.params?.section, navigation]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      getFavoriteIds().then(setFavoriteIds);
      const refreshLibrary = async () => {
        if (api) {
          await flushPendingProgress(api).catch(() => undefined);
        }
        if (active) {
          queryClient.invalidateQueries({ queryKey: ['readlists'] });
          queryClient.invalidateQueries({ queryKey: ['readlist'] });
          queryClient.invalidateQueries({ queryKey: ['collections'] });
          queryClient.invalidateQueries({ queryKey: ['reader', 'next'] });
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
    enabled: !!api,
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
    enabled: !!api,
    initialPageParam: 0,
    getNextPageParam: lastPage => (lastPage.last ? undefined : lastPage.number + 1),
  });

  const favoritesQuery = useQuery({
    queryKey: ['favorites', favoriteIds],
    queryFn: () => Promise.all(favoriteIds.map(id => getSeriesById(api!, id))),
    enabled: !!api && favoritesOnly && favoriteIds.length > 0,
  });

  const collectionsQuery = useCollectionsQuery();
  const collections = useMemo(
    () => collectionsQuery.data?.pages.flatMap(page => page.content) ?? [],
    [collectionsQuery.data],
  );
  const hideCollections = collectionsQuery.isSuccess && collections.length === 0;
  const sectionOptions = useMemo(
    () =>
      hideCollections
        ? SECTION_OPTIONS.filter(option => option.value !== 'colecciones')
        : SECTION_OPTIONS,
    [hideCollections],
  );
  const activeSection: LibrarySection =
    section === 'colecciones' && hideCollections ? 'biblioteca' : section;

  useEffect(() => {
    if (section === 'colecciones' && hideCollections) {
      setSection('biblioteca');
    }
  }, [section, hideCollections]);

  const handleRefresh = () => {
    librariesQuery.refetch();
    if (favoritesOnly) {
      favoritesQuery.refetch();
    } else {
      seriesQuery.refetch();
    }
  };

  const series: Series[] = useMemo(() => {
    if (favoritesOnly) {
      return favoriteIds.length > 0 ? favoritesQuery.data ?? [] : [];
    }
    return seriesQuery.data?.pages.flatMap(p => p.content) ?? [];
  }, [favoritesOnly, favoriteIds, favoritesQuery.data, seriesQuery.data]);

  const isLoadingSeries = favoritesOnly ? favoritesQuery.isLoading && favoriteIds.length > 0 : seriesQuery.isLoading;
  const isRefetchingSeries = favoritesOnly ? favoritesQuery.isRefetching : seriesQuery.isRefetching && !seriesQuery.isFetchingNextPage;

  const openSeriesFromList = (seriesId: string, seriesTitle: string) =>
    navigation.navigate('Series', { seriesId, title: seriesTitle });

  if (activeSection !== 'biblioteca') {
    return (
      <ScreenBackground style={{ paddingTop: insets.top }}>
        <View style={{ paddingHorizontal: layout.screenPadding }}>
          <Text style={[typography.largeTitle, { color: colors.label, marginTop: spacing.sm }]}>Biblioteca</Text>
          <SegmentedControl options={sectionOptions} value={activeSection} onChange={setSection} />
        </View>
        {activeSection === 'guias' ? (
          <GuidesSection
            onOpenSeries={openSeriesFromList}
            onOpenGuide={guide =>
              navigation.navigate('Guide', { readListId: guide.id, title: guide.name })
            }
          />
        ) : activeSection === 'colecciones' ? (
          <CollectionsSection
            query={collectionsQuery}
            onOpenCollection={collection =>
              navigation.navigate('Collection', {
                collectionId: collection.id,
                title: collection.name,
              })
            }
          />
        ) : (
          <DownloadsSection />
        )}
      </ScreenBackground>
    );
  }

  return (
    <ScreenBackground style={{ paddingTop: insets.top }}>
      <View style={{ paddingHorizontal: layout.screenPadding }}>
        <Text style={[typography.largeTitle, { color: colors.label, marginTop: spacing.sm }]}>
          Biblioteca
        </Text>
        <SegmentedControl options={sectionOptions} value={activeSection} onChange={setSection} />

        <View style={[styles.searchRow, { marginTop: spacing.md }]}>
          <TextInput
            style={[
              styles.search,
              typography.body,
              {
                flex: 1,
                backgroundColor: colors.secondaryBackground,
                borderRadius: radii.md,
                color: colors.label,
              },
            ]}
            placeholder="Buscar series"
            placeholderTextColor={colors.tertiaryLabel}
            value={search}
            onChangeText={setSearch}
          />
        </View>
      </View>


      {librariesQuery.data && librariesQuery.data.length > 0 && (
        <View style={[styles.libraryChips, { paddingHorizontal: layout.screenPadding, marginTop: spacing.md }]}>
          {[{ id: undefined, name: 'Todas' }, ...librariesQuery.data].map(item => (
            <Chip
              key={item.id ?? 'all'}
              label={item.name}
              active={libraryId === item.id}
              onPress={() => setLibraryId(item.id)}
            />
          ))}
        </View>
      )}

      <View style={[styles.libraryChips, { paddingHorizontal: layout.screenPadding, marginTop: spacing.xs }]}>
        {READ_FILTERS.map(option => (
          <Chip
            key={option.value}
            label={option.label}
            active={readFilter === option.value}
            onPress={() => setReadFilter(option.value)}
          />
        ))}
      </View>


      <View
        style={[
          styles.sortRow,
          { paddingHorizontal: layout.screenPadding, marginTop: spacing.sm, justifyContent: 'space-between' },
        ]}>
        <View style={styles.sortOptions}>
          <Text style={[typography.footnote, { color: colors.secondaryLabel, marginRight: spacing.sm }]}>
            Ordenar:
          </Text>
          {LIBRARY_SORT_OPTIONS.map(option => {
            const active = sort === option.value;
            return (
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={option.label}
                accessibilityState={{ selected: active }}
                key={option.value}
                onPress={() => setSort(option.value)}
                style={{ marginRight: spacing.md, marginBottom: spacing.xs }}>
                <Text
                  style={[
                    active ? typography.metaStrong : typography.footnote,
                    { color: active ? colors.textHighlight : colors.secondaryLabel },
                  ]}>
                  {option.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
        <View style={[styles.sortActions, { marginLeft: spacing.sm }]}>
          <TouchableOpacity
            onPress={() => setFavoritesOnly(v => !v)}
            accessibilityRole="button"
            accessibilityLabel={favoritesOnly ? 'Mostrar todas las series' : 'Mostrar solo favoritas'}
            accessibilityState={{ selected: favoritesOnly }}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={{ marginRight: spacing.md }}>
            <Text style={[typography.body, { color: favoritesOnly ? colors.progress : colors.secondaryLabel }]}>
              {favoritesOnly ? '★' : '☆'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={toggleViewMode}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel={viewMode === 'grid' ? 'Ver en lista' : 'Ver en cuadrícula'}>
            <Text style={[typography.metaStrong, { color: colors.textHighlight }]}>
              {viewMode === 'grid' ? 'Ver en lista' : 'Ver en grid'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {isLoadingSeries ? (
        <ActivityIndicator style={styles.loader} color={colors.textHighlight} />
      ) : (
        <FlatList
          key={viewMode === 'grid' ? `grid-${columns}` : 'list'}
          data={series}
          keyExtractor={item => item.id}
          numColumns={viewMode === 'grid' ? columns : 1}
          columnWrapperStyle={viewMode === 'grid' ? styles.row : undefined}
          contentContainerStyle={{ paddingHorizontal: layout.screenPadding, paddingTop: spacing.lg, paddingBottom: spacing.xl }}
          ItemSeparatorComponent={
            viewMode === 'list'
              ? () => <View style={{ height: 1, backgroundColor: colors.separator }} />
              : undefined
          }
          refreshControl={
            <RefreshControl refreshing={isRefetchingSeries} onRefresh={handleRefresh} tintColor={colors.textHighlight} />
          }
          onEndReachedThreshold={0.5}
          onEndReached={() => {
            if (!favoritesOnly && seriesQuery.hasNextPage && !seriesQuery.isFetchingNextPage) {
              seriesQuery.fetchNextPage();
            }
          }}
          renderItem={({ item }) => {
            const text = getSeriesCoverText(item);
            const title = text.title || item.metadata.title || item.name;
            const onPress = () =>
              navigation.navigate('Series', {
                seriesId: item.id,
                title,
              });
            return viewMode === 'grid' ? (
              <CoverCard
                coverUri={credentials ? seriesCoverUri(credentials.baseUrl, item.id) : ''}
                title={title}
                meta={text.meta}
                detail={text.detail}
                detailTone={text.detailTone}
                progress={getSeriesProgressRatio(item)}
                progressLabel={getSeriesProgressLabel(item)}
                highlight={getSeriesUnreadLabel(item)}
                stacked
                width={gridWidth}
                onPress={onPress}
                style={styles.gridCard}
              />
            ) : (
              <SeriesListItem series={item} onPress={onPress} />
            );
          }}
          ListEmptyComponent={
            !favoritesOnly && seriesQuery.isError ? (
              <ErrorState onRetry={() => seriesQuery.refetch()} />
            ) : (
              <EmptyState
                message={favoritesOnly ? 'Todavía no tienes series favoritas.' : 'No se encontraron series.'}
              />
            )
          }
          ListFooterComponent={
            !favoritesOnly && seriesQuery.isFetchingNextPage ? <ActivityIndicator color={colors.textHighlight} /> : undefined
          }
        />
      )}
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  searchRow: { flexDirection: 'row', alignItems: 'center' },
  search: { paddingHorizontal: 14, paddingVertical: 10 },
  sortRow: { flexDirection: 'row', alignItems: 'center' },
  sortOptions: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  sortActions: { flexDirection: 'row', alignItems: 'center', flexShrink: 0 },
  libraryChips: { flexDirection: 'row', flexWrap: 'wrap' },
  row: { justifyContent: 'space-between' },
  gridCard: { marginBottom: 18 },
  loader: { marginTop: 40 },
});
