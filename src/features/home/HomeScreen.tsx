import { seriesCoverUri } from '@features/library/coverStore';
import React, { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FlatList, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HomeScreenProps } from '@navigation/types';
import { useAuth } from '@features/auth/AuthContext';
import {
  bookThumbnailUrl,
  getBooksInProgress,
  getBooksRead,
  getOnDeck,
  getSeries,
  getSeriesById,
  getSeriesBooks,
} from '@shared/api/komga';
import { CoverImage, EmptyState, ErrorState, MediaRail, SectionHeader } from '@shared/components';
import { useTheme } from '@shared/theme';
import { getFavoriteIds } from '@features/library/favorites';
import { getSeriesLastSeen } from '@features/library/seriesSeen';
import { checkNewIssueAlerts } from '@features/notifications/newIssueAlerts';
import { refreshHomeOnFocus } from './homeRefresh';
import { useOfflineMode } from '@features/offline/offlineMode';
import { useOfflineRecords } from '@features/offline/useOfflineBook';
import { localPageUri } from '@features/offline/offlineStore';
import { getOfflineRecordText } from '@features/offline/offlineNaming';
import { SeriesGridItem } from '@features/library/components/SeriesGridItem';
import { useGridColumns } from '@shared/utils/useGridColumns';
import { getComicText, getSeriesText } from '@shared/utils/comicNaming';

function joinLabels(...parts: Array<string | undefined>): string | undefined {
  const joined = parts.filter(Boolean).join(' · ');
  return joined || undefined;
}

function OnlineHome({ navigation }: HomeScreenProps) {
  const { api, credentials } = useAuth();
  const { colors, spacing, radii, typography } = useTheme();
  const insets = useSafeAreaInsets();
  const columns = useGridColumns();
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);

  const inProgressQuery = useQuery({
    queryKey: ['home', 'in-progress'],
    queryFn: () => getBooksInProgress(api!, 10),
    enabled: !!api,
    retry: false,
  });

  const onDeckQuery = useQuery({
    queryKey: ['home', 'on-deck'],
    queryFn: () => getOnDeck(api!, 10),
    enabled: !!api,
    retry: false,
  });

  const recentQuery = useQuery({
    queryKey: ['home', 'recent'],
    queryFn: () => getSeries(api!, { sort: 'recent', size: 10 }),
    enabled: !!api,
  });

  const finishedQuery = useQuery({
    queryKey: ['home', 'finished'],
    queryFn: () => getBooksRead(api!, 10),
    enabled: !!api,
    retry: false,
  });

  const followedQuery = useQuery({
    queryKey: ['home', 'following'],
    queryFn: async () => {
      const ids = await getFavoriteIds();
      const lastSeen = await getSeriesLastSeen();
      const entries = await Promise.all(
        ids.map(async id => {
          const [series, books] = await Promise.all([getSeriesById(api!, id), getSeriesBooks(api!, id, 0, 500)]);
          const since = lastSeen[id] ? Date.parse(lastSeen[id]) : undefined;
          const newCount =
            since === undefined
              ? 0
              : (books.content ?? []).filter(b => b.created && Date.parse(b.created) > since).length;
          return { series, newCount };
        }),
      );
      return entries.filter(entry => entry.newCount > 0);
    },
    enabled: !!api,
  });

  useFocusEffect(
    useCallback(() => {
      refreshHomeOnFocus(api, queryClient);
      if (api) {
        checkNewIssueAlerts(api).catch(() => undefined);
      }
    }, [queryClient, api]),
  );

  const inProgressItems = inProgressQuery.isError ? [] : inProgressQuery.data?.content ?? [];
  const heroItem = inProgressItems[0];
  const heroTotal = heroItem?.media.pagesCount ?? 0;
  const heroPage = heroItem?.readProgress?.page ?? 0;
  const heroRatio = heroTotal > 0 ? Math.min(1, heroPage / heroTotal) : 0;
  const hasRecent = (recentQuery.data?.content?.length ?? 0) > 0;
  const baseUrl = credentials?.baseUrl ?? '';
  const heroText = heroItem ? getComicText(heroItem) : undefined;
  const heroHeading =
    heroText?.seriesName || heroText?.title || heroItem?.metadata.title || heroItem?.name || '';

  const openReader = (book: { id: string; seriesId: string; metadata: { title?: string }; name: string }) =>
    navigation.navigate('Reader', {
      bookId: book.id,
      title: book.metadata.title || book.name,
      seriesId: book.seriesId,
    });

  const openSeries = (seriesId: string, title: string) => navigation.navigate('Series', { seriesId, title });

  const continueItems = inProgressItems.slice(1).map(book => {
    const text = getComicText(book);
    return {
      id: book.id,
      title: text.seriesName || text.title || book.metadata.title || book.name,
      subtitle: joinLabels(text.volumeLabel, text.years),
      coverUri: bookThumbnailUrl(baseUrl, book.id),
      stack: { seriesId: book.seriesId, fromBookId: book.id },
      onPress: () => openReader(book),
    };
  });

  const onDeckItems = (onDeckQuery.isError ? [] : onDeckQuery.data?.content ?? []).map(book => {
    const text = getComicText(book);
    return {
      id: book.id,
      title: text.seriesName || text.title || book.metadata.title || book.name,
      subtitle: joinLabels(text.volumeLabel, text.years),
      coverUri: bookThumbnailUrl(baseUrl, book.id),
      stack: { seriesId: book.seriesId, fromBookId: book.id },
      onPress: () => openReader(book),
    };
  });

  const finishedItems = (finishedQuery.data?.content ?? []).map(book => {
    const text = getComicText(book);
    const title = text.seriesName || text.title || book.metadata.title || book.name;
    return {
      id: book.id,
      title,
      subtitle: joinLabels(text.volumeLabel, text.years),
      coverUri: bookThumbnailUrl(baseUrl, book.id),
      onPress: () => openSeries(book.seriesId, title),
    };
  });

  const followingItems = (followedQuery.data ?? []).map(({ series, newCount }) => {
    const text = getSeriesText(series);
    const newLabel = `${newCount} ${newCount === 1 ? 'nuevo' : 'nuevos'}`;
    return {
      id: series.id,
      title: text.name || series.metadata.title || series.name,
      coverUri: seriesCoverUri(baseUrl, series.id),
      subtitle: joinLabels(text.years, newLabel),
      subtitleTone: 'progress' as const,
      stack: { seriesId: series.id },
      onPress: () => openSeries(series.id, text.name || series.metadata.title || series.name),
    };
  });

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.headerBanner, { paddingTop: insets.top + spacing.sm }]}>
        <View style={[styles.headerStripe, { backgroundColor: colors.progress }]} />
        <View style={[styles.headerRow, { paddingHorizontal: spacing.lg }]}>
          <Text style={[typography.largeTitle, styles.headerTitle, { color: colors.label }]}>Inicio</Text>
          <TouchableOpacity accessibilityRole="button"
            onPress={() => navigation.navigate('Search')}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={[styles.searchButton, { backgroundColor: colors.secondaryBackground, borderRadius: radii.pill }]}>
            <Text style={[typography.body, { color: colors.accent, fontWeight: '600' }]}>Buscar</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + spacing.xl }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={colors.accent}
            onRefresh={async () => {
              setRefreshing(true);
              await queryClient.invalidateQueries({ queryKey: ['home'] });
              setRefreshing(false);
            }}
          />
        }>
        {heroItem && (
          <View style={{ paddingHorizontal: spacing.lg, marginTop: spacing.lg }}>
            <Text style={[typography.headline, { color: colors.label, marginBottom: spacing.sm }]}>Sigue leyendo</Text>
            <TouchableOpacity accessibilityRole="button"
              style={[
                styles.heroCard,
                { backgroundColor: colors.card, borderRadius: radii.lg, borderLeftColor: colors.progress },
              ]}
              onPress={() => openReader(heroItem)}>
              <View style={[styles.heroCover, { borderRadius: radii.md, backgroundColor: colors.tertiaryBackground }]}>
                <CoverImage uri={bookThumbnailUrl(baseUrl, heroItem.id)} style={styles.heroCoverImage} />
              </View>
              <View style={styles.heroInfo}>
                <Text style={[typography.caption, { color: colors.progress, fontWeight: '700', letterSpacing: 0.5 }]}>
                  CONTINUAR
                </Text>
                <Text style={[typography.headline, { color: colors.label, marginTop: spacing.xs }]} numberOfLines={2}>
                  {heroHeading}
                </Text>
                <View style={[styles.heroTrack, { backgroundColor: colors.tertiaryBackground, marginTop: spacing.sm }]}>
                  <View style={[styles.heroFill, { width: `${heroRatio * 100}%`, backgroundColor: colors.progress }]} />
                </View>
                <Text style={[typography.caption, { color: colors.secondaryLabel, marginTop: spacing.xs }]}>
                  {joinLabels(heroText?.volumeLabel, heroText?.years, `Página ${heroPage} de ${heroTotal}`)}
                </Text>
                <View
                  style={[
                    styles.heroButton,
                    { backgroundColor: colors.accent, borderRadius: radii.pill, marginTop: spacing.sm },
                  ]}>
                  <Text style={[typography.footnote, { color: '#FFFFFF', fontWeight: '700' }]}>Reanudar ▸</Text>
                </View>
              </View>
            </TouchableOpacity>
          </View>
        )}

        {continueItems.length > 0 && <MediaRail title="En curso" items={continueItems} />}

        {onDeckItems.length > 0 && <MediaRail title="A continuación" items={onDeckItems} />}

        <SectionHeader title="Añadidas recientemente" />
        {hasRecent ? (
          <FlatList
            key={`grid-${columns}`}
            data={recentQuery.data?.content ?? []}
            keyExtractor={item => item.id}
            numColumns={columns}
            scrollEnabled={false}
            columnWrapperStyle={styles.row}
            contentContainerStyle={{ paddingHorizontal: spacing.lg }}
            renderItem={({ item }) => (
              <SeriesGridItem
                series={item}
                columns={columns}
                onPress={() => openSeries(item.id, item.metadata.title || item.name)}
              />
            )}
          />
        ) : (
          recentQuery.isError ? (
            <ErrorState onRetry={() => recentQuery.refetch()} />
          ) : (
            <EmptyState message="Todavía no hay series en la biblioteca." />
          )
        )}

        {followingItems.length > 0 && <MediaRail title="Siguiendo" subtitle="Series con números nuevos" items={followingItems} />}
        {finishedItems.length > 0 && <MediaRail title="Terminadas recientemente" items={finishedItems} />}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  headerBanner: { overflow: 'hidden' },
  headerStripe: {
    position: 'absolute',
    top: -40,
    right: -60,
    width: 160,
    height: 160,
    borderRadius: 24,
    opacity: 0.16,
    transform: [{ rotate: '-18deg' }],
  },
  headerTitle: { paddingBottom: 4 },
  headerRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  searchButton: { paddingHorizontal: 14, paddingVertical: 6, marginBottom: 6 },
  row: { justifyContent: 'space-between' },
  heroCard: { flexDirection: 'row', overflow: 'hidden', borderLeftWidth: 4 },
  heroCover: { width: 80, aspectRatio: 2 / 3, overflow: 'hidden' },
  heroCoverImage: { width: '100%', height: '100%' },
  heroInfo: { flex: 1, padding: 12, justifyContent: 'center' },
  heroButton: { alignSelf: 'flex-start', paddingHorizontal: 14, paddingVertical: 6 },
  heroTrack: { height: 4, borderRadius: 2, overflow: 'hidden' },
  heroFill: { height: '100%' },
});

export function HomeScreen(props: HomeScreenProps) {
  const offline = useOfflineMode();
  return offline ? <OfflineHome {...props} /> : <OnlineHome {...props} />;
}

function OfflineHome({ navigation }: HomeScreenProps) {
  const { colors, spacing, typography } = useTheme();
  const insets = useSafeAreaInsets();
  const records = useOfflineRecords();

  const items = records.map(record => {
    const text = getOfflineRecordText(record);
    return {
      id: record.bookId,
      title: text.title,
      subtitle: text.subtitle,
      coverUri: record.pages[0] ? localPageUri(record.bookId, record.pages[0]) : '',
      onPress: () =>
        navigation.navigate('Reader', {
          bookId: record.bookId,
          title: record.title,
          seriesId: record.seriesId ?? '',
        }),
    };
  });

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.headerRow, { paddingTop: insets.top + spacing.sm, paddingHorizontal: spacing.lg }]}>
        <Text style={[typography.largeTitle, styles.headerTitle, { color: colors.label }]}>Inicio</Text>
      </View>
      <Text style={[typography.footnote, { color: colors.secondaryLabel, paddingHorizontal: spacing.lg }]}>
        Modo sin conexión: solo se muestran los números descargados.
      </Text>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + spacing.xl }}>
        {items.length > 0 ? (
          <MediaRail title="Descargados" items={items} />
        ) : (
          <EmptyState message="No tienes números descargados. Desactiva el modo sin conexión en Ajustes para explorar." />
        )}
      </ScrollView>
    </View>
  );
}

