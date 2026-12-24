import { seriesCoverUri } from '@features/library/coverStore';
import React, { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FlatList, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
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
import { CoverCard, CoverImage, CoverRow, CoverRowItem, EmptyState, ErrorState, ScreenBackground, SectionTitle } from '@shared/components';
import { useTheme } from '@shared/theme';
import { getFavoriteIds } from '@features/library/favorites';
import { getSeriesLastSeen } from '@features/library/seriesSeen';
import { checkNewIssueAlerts } from '@features/notifications/newIssueAlerts';
import { refreshHomeOnFocus } from './homeRefresh';
import { GuidesSection } from './components/GuidesSection';
import { useOfflineMode } from '@features/offline/offlineMode';
import { useOfflineRecords } from '@features/offline/useOfflineBook';
import { localPageUri } from '@features/offline/offlineStore';
import { getOfflineRecordText } from '@features/offline/offlineNaming';
import { useGridColumns } from '@shared/utils/useGridColumns';
import { getComicText } from '@shared/utils/comicNaming';
import {
  getBookProgressRatio,
  getComicCoverText,
  getSeriesCoverText,
  getSeriesProgressLabel,
  getSeriesProgressRatio,
  getSeriesUnreadLabel,
} from '@shared/utils/coverCardData';

function joinLabels(...parts: Array<string | undefined>): string | undefined {
  const joined = parts.filter(Boolean).join(' · ');
  return joined || undefined;
}

function OnlineHome({ navigation }: HomeScreenProps) {
  const { api, credentials } = useAuth();
  const { colors, layout, spacing, radii, typography } = useTheme();
  const insets = useSafeAreaInsets();
  const columns = useGridColumns();
  const { width: windowWidth } = useWindowDimensions();
  const gridWidth = Math.max(
    1,
    (windowWidth - layout.screenPadding * 2 - layout.coverGap * (columns - 1)) / columns,
  );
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

  const openComic = (book: { id: string; metadata?: { title?: string }; name: string }) =>
    navigation.navigate('Comic', {
      bookId: book.id,
      title: book.metadata?.title || book.name,
    });

  const continueItems: CoverRowItem[] = inProgressItems.slice(1).map(book => {
    const text = getComicCoverText(book);
    return {
      id: book.id,
      ...text,
      title: text.title || book.metadata.title || book.name,
      coverUri: bookThumbnailUrl(baseUrl, book.id),
      progress: getBookProgressRatio(book),
      read: book.readProgress?.completed === true,
      onPress: () => openComic(book),
    };
  });

  const onDeckItems: CoverRowItem[] = (onDeckQuery.isError ? [] : onDeckQuery.data?.content ?? []).map(
    book => {
      const text = getComicCoverText(book);
      return {
        id: book.id,
        ...text,
        title: text.title || book.metadata.title || book.name,
        coverUri: bookThumbnailUrl(baseUrl, book.id),
        progress: getBookProgressRatio(book),
        read: book.readProgress?.completed === true,
        onPress: () => openComic(book),
      };
    },
  );

  const finishedItems: CoverRowItem[] = (finishedQuery.data?.content ?? []).map(book => {
    const text = getComicCoverText(book);
    const title = text.title || book.metadata.title || book.name;
    return {
      id: book.id,
      ...text,
      title,
      coverUri: bookThumbnailUrl(baseUrl, book.id),
      progress: getBookProgressRatio(book),
      read: true,
      onPress: () => openComic(book),
    };
  });

  const followingItems: CoverRowItem[] = (followedQuery.data ?? []).map(({ series, newCount }) => {
    const text = getSeriesCoverText(series);
    const title = text.title || series.metadata.title || series.name;
    return {
      id: series.id,
      ...text,
      title,
      coverUri: seriesCoverUri(baseUrl, series.id),
      stacked: true,
      progress: getSeriesProgressRatio(series),
      progressLabel: getSeriesProgressLabel(series),
      highlight: getSeriesUnreadLabel(series),
      label: `${newCount} ${newCount === 1 ? 'nuevo' : 'nuevos'}`,
      onPress: () => openSeries(series.id, title),
    };
  });

  return (
    <ScreenBackground>
      <View style={[styles.headerBanner, { paddingTop: insets.top + spacing.sm }]}>
        <View style={[styles.headerStripe, { backgroundColor: colors.progress }]} />
        <View style={[styles.headerRow, { paddingHorizontal: layout.screenPadding }]}>
          <Text style={[typography.largeTitle, styles.headerTitle, { color: colors.label }]}>Inicio</Text>
          <TouchableOpacity accessibilityRole="button"
            onPress={() => navigation.navigate('Search')}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={[styles.searchButton, { backgroundColor: colors.secondaryBackground, borderRadius: radii.pill }]}>
            <Text style={[typography.bodyStrong, { color: colors.textHighlight }]}>Buscar</Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + spacing.xl }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={colors.textHighlight}
            onRefresh={async () => {
              setRefreshing(true);
              await queryClient.invalidateQueries({ queryKey: ['home'] });
              setRefreshing(false);
            }}
          />
        }>
        {heroItem && (
          <View style={{ paddingHorizontal: layout.screenPadding, marginTop: spacing.lg }}>
            <Text style={[typography.headline, { color: colors.label, marginBottom: spacing.sm }]}>Sigue leyendo</Text>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={[
                heroHeading,
                heroText?.volumeLabel ?? heroText?.years,
                `Página ${heroPage} de ${heroTotal}`,
              ]
                .filter(Boolean)
                .join(', ')}
              style={[
                styles.heroCard,
                { backgroundColor: colors.card, borderRadius: radii.lg, borderLeftColor: colors.progress },
              ]}
              onPress={() => openReader(heroItem)}>
              <View style={[styles.heroCover, { borderRadius: radii.md, backgroundColor: colors.tertiaryBackground }]}>
                <CoverImage uri={bookThumbnailUrl(baseUrl, heroItem.id)} style={styles.heroCoverImage} />
              </View>
              <View style={styles.heroInfo}>
                <Text style={[typography.captionStrong, { color: colors.progress, letterSpacing: 0.5 }]}>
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
                    { backgroundColor: colors.buttonPrimary, borderRadius: radii.pill, marginTop: spacing.sm },
                  ]}>
                  <Text style={[typography.button, { color: colors.buttonPrimaryText }]}>Reanudar ▸</Text>
                </View>
              </View>
            </TouchableOpacity>
          </View>
        )}

        {continueItems.length > 0 && <CoverRow title="En curso" items={continueItems} />}

        {onDeckItems.length > 0 && <CoverRow title="A continuación" items={onDeckItems} />}

        <GuidesSection
          onOpenGuide={guide =>
            navigation.navigate('Guide', { readListId: guide.id, title: guide.name })
          }
          onSeeAll={() => navigation.navigate('LibraryTab', { section: 'guias' })}
        />

        <SectionTitle title="Añadidas recientemente" />
        {hasRecent ? (
          <FlatList
            key={`grid-${columns}`}
            data={recentQuery.data?.content ?? []}
            keyExtractor={item => item.id}
            numColumns={columns}
            scrollEnabled={false}
            columnWrapperStyle={styles.row}
            contentContainerStyle={{ paddingHorizontal: layout.screenPadding }}
            renderItem={({ item }) => {
              const text = getSeriesCoverText(item);
              const title = text.title || item.metadata.title || item.name;
              return (
                <CoverCard
                  coverUri={seriesCoverUri(baseUrl, item.id)}
                  title={title}
                  meta={text.meta}
                  detail={text.detail}
                  detailTone={text.detailTone}
                  progress={getSeriesProgressRatio(item)}
                  progressLabel={getSeriesProgressLabel(item)}
                  highlight={getSeriesUnreadLabel(item)}
                  stacked
                  width={gridWidth}
                  onPress={() => openSeries(item.id, title)}
                  style={styles.gridCard}
                />
              );
            }}
          />
        ) : (
          recentQuery.isError ? (
            <ErrorState onRetry={() => recentQuery.refetch()} />
          ) : (
            <EmptyState message="Todavía no hay series en la biblioteca." />
          )
        )}

        {followingItems.length > 0 && <CoverRow title="Siguiendo" subtitle="Series con números nuevos" items={followingItems} />}
        {finishedItems.length > 0 && <CoverRow title="Terminadas recientemente" items={finishedItems} />}
      </ScrollView>
    </ScreenBackground>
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
  gridCard: { marginBottom: 18 },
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
  const { colors, layout, spacing, typography } = useTheme();
  const insets = useSafeAreaInsets();
  const records = useOfflineRecords();

  const items: CoverRowItem[] = records.map(record => {
    const text = getOfflineRecordText(record);
    return {
      id: record.bookId,
      title: text.title,
      meta: text.subtitle,
      coverUri: record.pages[0] ? localPageUri(record.bookId, record.pages[0]) : '',
      onPress: () =>
        navigation.navigate('Comic', {
          bookId: record.bookId,
          title: record.title,
        }),
    };
  });

  return (
    <ScreenBackground>
      <View
        style={[
          styles.headerRow,
          { paddingTop: insets.top + spacing.sm, paddingHorizontal: layout.screenPadding },
        ]}>
        <Text style={[typography.largeTitle, styles.headerTitle, { color: colors.label }]}>Inicio</Text>
      </View>
      <Text
        style={[
          typography.footnote,
          { color: colors.secondaryLabel, paddingHorizontal: layout.screenPadding },
        ]}>
        Modo sin conexión: solo se muestran los números descargados.
      </Text>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + spacing.xl }}>
        {items.length > 0 ? (
          <CoverRow title="Descargados" items={items} />
        ) : (
          <EmptyState message="No tienes números descargados. Desactiva el modo sin conexión en Ajustes para explorar." />
        )}
      </ScrollView>
    </ScreenBackground>
  );
}

