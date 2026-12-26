import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  RefreshControl,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@navigation/types';
import { useAuth } from '@features/auth/AuthContext';
import {
  getAllReadLists,
  getAllSeriesBooks,
  getBookPages,
  getSeriesById,
  updateReadProgress,
} from '@shared/api/komga';
import { getAuthHeader } from '@shared/api/client';
import {
  downloadBook,
  getOfflineRecords,
  localPageUri,
  markDownloadManual,
} from '@features/offline/offlineStore';
import { isSeriesAutoDownloadEnabled, setSeriesAutoDownload } from '@features/offline/autoDownloadPrefs';
import { syncSeriesAutoDownloads } from '@features/offline/autoDownload';
import { useOfflineState } from '@features/offline/offlineMode';
import { useOfflineRecords } from '@features/offline/useOfflineBook';
import { markSeriesSeen } from '@features/library/seriesSeen';
import {
  hasCustomCover,
  pickCustomCover,
  removeCustomCover,
  seriesCoverUri,
} from '@features/library/coverStore';
import { CustomListsModal } from '@features/library/components/CustomListsModal';
import { getFavoriteIds, toggleFavorite } from '@features/library/favorites';
import {
  CharacterCircle,
  Chip,
  EmptyState,
  ErrorState,
  FichaTabOption,
  FichaTabs,
  ScreenBackground,
} from '@shared/components';
import { useTheme } from '@shared/theme';
import { Book, ReadList } from '@shared/types/komga';
import { getSeriesTabLabel, getSeriesText } from '@shared/utils/comicNaming';
import { splitSummary } from '@shared/utils/comicDetail';
import { collectNotableCharacters } from '@shared/utils/entityData';
import { useGridColumns } from '@shared/utils/useGridColumns';
import { GuideCardItem } from '@features/guides/components/GuideCardItem';
import { getSeriesNote, setSeriesNote } from './seriesNotes';
import {
  filterAndSortSeriesBooks,
  getScrollTargetRowIndex,
  getSeriesCurrentBook,
  getSeriesGuides,
  getSeriesMetaLine,
  hasSeriesReadingProgress,
  SERIES_SORT_OPTIONS,
  SERIES_STATUS_FILTERS,
  SeriesSortMode,
  SeriesStatusFilter,
} from './seriesData';
import { SeriesHeader } from './components/SeriesHeader';
import { SeriesDetails } from './components/SeriesDetails';
import { SeriesComicCard, SeriesOfflineComicCard } from './components/SeriesComicCard';
import { BookListItem, SeriesOfflineBookListItem } from './components/BookListItem';

type Props = NativeStackScreenProps<RootStackParamList, 'Series'>;

type SeriesTabKey = 'comics' | 'characters' | 'guides' | 'details';
type ViewMode = 'grid' | 'list';

const SERIES_VIEW_MODE_KEY = 'bunker616.seriesViewMode';
const STATUS_LABELS: Record<string, string> = {
  ONGOING: 'En curso',
  ENDED: 'Terminada',
  HIATUS: 'En pausa',
  ABANDONED: 'Abandonada',
};

function ListSeparator() {
  const { colors, layout } = useTheme();
  return (
    <View
      style={[
        styles.separator,
        {
          backgroundColor: colors.separator,
          marginHorizontal: layout.screenPadding,
        },
      ]}
    />
  );
}

export function SeriesScreen({ route, navigation }: Props) {
  const { seriesId, title } = route.params;
  const { api, credentials } = useAuth();
  const { colors, layout, spacing, radii, typography } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const columns = useGridColumns();
  const queryClient = useQueryClient();
  const { offline: offlineMode, manual: manualOffline } = useOfflineState();
  const offlineRecords = useOfflineRecords();
  const online = !!api && !offlineMode;
  const offlineView = api ? offlineMode : true;
  const baseUrl = credentials?.baseUrl ?? '';

  const [isFavorite, setIsFavorite] = useState(false);
  const [summaryExpanded, setSummaryExpanded] = useState(false);
  const [sortMode, setSortMode] = useState<SeriesSortMode>('number');
  const [statusFilter, setStatusFilter] = useState<SeriesStatusFilter>('all');
  const [selectedTab, setSelectedTab] = useState<SeriesTabKey | undefined>(undefined);
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [note, setNote] = useState('');
  const [showLists, setShowLists] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [autoDownload, setAutoDownload] = useState(false);
  const [seriesDownload, setSeriesDownload] = useState<{ done: number; total: number } | null>(null);
  const [seriesMarking, setSeriesMarking] = useState<{ done: number; total: number } | null>(null);
  const [, setCoverVersion] = useState(0);
  const cancelDownloadRef = useRef(false);
  const noteRef = useRef('');
  const listRef = useRef<FlatList<Book>>(null);
  const lastScrollKey = useRef('');
  const headerHeightRef = useRef(0);
  const retryScrollTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    AsyncStorage.getItem(SERIES_VIEW_MODE_KEY).then(stored => {
      if (stored === 'grid' || stored === 'list') {
        setViewMode(stored);
      }
    });
  }, []);

  const toggleViewMode = () => {
    const next = viewMode === 'grid' ? 'list' : 'grid';
    setViewMode(next);
    AsyncStorage.setItem(SERIES_VIEW_MODE_KEY, next);
  };

  useEffect(() => {
    if (!credentials) {
      setAutoDownload(false);
      return;
    }
    let active = true;
    isSeriesAutoDownloadEnabled(credentials.id, seriesId).then(enabled => {
      if (active) {
        setAutoDownload(enabled);
      }
    });
    return () => {
      active = false;
    };
  }, [credentials, seriesId]);

  useEffect(() => {
    let active = true;
    getFavoriteIds().then(ids => {
      if (active) {
        setIsFavorite(ids.includes(seriesId));
      }
    });
    return () => {
      active = false;
    };
  }, [seriesId]);

  useEffect(
    () => () => {
      markSeriesSeen(seriesId);
    },
    [seriesId],
  );

  useEffect(() => {
    let active = true;
    getSeriesNote(seriesId).then(saved => {
      if (active) {
        noteRef.current = saved;
        setNote(saved);
      }
    });
    return () => {
      active = false;
      setSeriesNote(seriesId, noteRef.current);
    };
  }, [seriesId]);

  useEffect(
    () => () => {
      if (retryScrollTimer.current) {
        clearTimeout(retryScrollTimer.current);
      }
    },
    [],
  );

  const seriesQuery = useQuery({
    queryKey: ['series', seriesId],
    queryFn: () => getSeriesById(api!, seriesId),
    enabled: online,
  });

  const booksQueryKey = ['series', seriesId, 'books', 'all'];

  const booksQuery = useQuery({
    queryKey: booksQueryKey,
    queryFn: async () => {
      const all = await getAllSeriesBooks(api!, seriesId);
      return {
        content: all,
        totalPages: 1,
        totalElements: all.length,
        number: 0,
        size: all.length,
        first: true,
        last: true,
      };
    },
    enabled: online,
  });

  const guidesQuery = useQuery({
    queryKey: ['readlists'],
    queryFn: () => getAllReadLists(api!),
    enabled: online,
    retry: false,
  });

  const allBooks = useMemo<Book[]>(() => booksQuery.data?.content ?? [], [booksQuery.data]);
  const seriesOfflineRecords = useMemo(
    () => offlineRecords.filter(record => record.seriesId === seriesId),
    [offlineRecords, seriesId],
  );

  useEffect(() => {
    if (!autoDownload || !api || !credentials || !booksQuery.data) {
      return;
    }
    syncSeriesAutoDownloads({ api, credentials, seriesId }).catch(() => undefined);
  }, [autoDownload, api, credentials, seriesId, booksQuery.data]);

  const continueBook = getSeriesCurrentBook(allBooks);
  const hasReadingProgress = hasSeriesReadingProgress(allBooks);
  const primaryLabel = hasReadingProgress ? 'Seguir leyendo' : 'Empezar';

  const visibleBooks = useMemo(
    () => filterAndSortSeriesBooks(allBooks, statusFilter, sortMode),
    [allBooks, statusFilter, sortMode],
  );

  const visibleBooksRef = useRef<Book[]>([]);
  const currentBookIdRef = useRef<string | undefined>(undefined);
  const hasReadingProgressRef = useRef(false);
  visibleBooksRef.current = visibleBooks;
  currentBookIdRef.current = continueBook?.id;
  hasReadingProgressRef.current = hasReadingProgress;
  const bookCount = allBooks.length;

  const seriesBookIds = useMemo(() => new Set(allBooks.map(book => book.id)), [allBooks]);
  const guides = useMemo<ReadList[]>(
    () => (offlineView ? [] : getSeriesGuides(guidesQuery.data, seriesBookIds)),
    [offlineView, guidesQuery.data, seriesBookIds],
  );

  const authors = useMemo(() => {
    const names = new Set<string>();
    allBooks.forEach(book =>
      book.metadata.authors?.forEach(author => {
        if (author.name?.trim()) {
          names.add(author.name.trim());
        }
      }),
    );
    return [...names].sort((a, b) => a.localeCompare(b));
  }, [allBooks]);
  const characters = useMemo(() => collectNotableCharacters(allBooks), [allBooks]);

  const fallbackSeries = useMemo(
    () => ({ name: title, metadata: { title } }),
    [title],
  );
  const seriesForText = seriesQuery.data ?? fallbackSeries;
  const seriesText = getSeriesText(seriesForText, allBooks);
  const summary = splitSummary(seriesQuery.data?.metadata.summary);
  const metadata = seriesQuery.data?.metadata;
  const statusLabel = metadata?.status
    ? STATUS_LABELS[metadata.status] ?? metadata.status
    : null;

  const tabLabel = getSeriesTabLabel(seriesForText, allBooks);
  const tabs: FichaTabOption<SeriesTabKey>[] = [
    { key: 'comics', label: tabLabel },
    ...(characters.length > 0
      ? [{ key: 'characters' as const, label: 'Personajes' }]
      : []),
    ...(guides.length > 0 ? [{ key: 'guides' as const, label: 'Guías' }] : []),
    { key: 'details', label: 'Detalles' },
  ];
  const activeTab = tabs.find(tab => tab.key === selectedTab)?.key ?? tabs[0].key;

  const gridWidth = Math.max(
    1,
    (windowWidth - layout.screenPadding * 2 - layout.coverGap * (columns - 1)) / columns,
  );
  const guideColumns = Math.max(
    2,
    Math.min(
      4,
      Math.floor(
        (windowWidth - layout.screenPadding * 2 + layout.coverGap) /
          (layout.guideWidth + layout.coverGap),
      ),
    ),
  );
  const guideWidth = Math.min(
    layout.guideWidth,
    Math.floor(
      (windowWidth - layout.screenPadding * 2 - layout.coverGap * (guideColumns - 1)) /
        guideColumns,
    ),
  );
  const characterCell = layout.characterSize + spacing.xl;
  const characterColumns = Math.max(
    2,
    Math.floor(
      (windowWidth - layout.screenPadding * 2 + spacing.md) / (characterCell + spacing.md),
    ),
  );
  const characterCellWidth = Math.floor(
    (windowWidth - layout.screenPadding * 2 - spacing.md * (characterColumns - 1)) /
      characterColumns,
  );

  const offlineCoverRecord = seriesOfflineRecords.find(record => record.pages.length > 0);
  const coverUri = hasCustomCover(seriesId)
    ? seriesCoverUri(baseUrl, seriesId)
    : offlineView && offlineCoverRecord
      ? localPageUri(offlineCoverRecord.bookId, offlineCoverRecord.pages[0])
      : credentials
        ? seriesCoverUri(baseUrl, seriesId)
        : '';
  const metaLine = offlineView
    ? seriesOfflineRecords.length > 0
      ? `${seriesOfflineRecords.length} ${
          seriesOfflineRecords.length === 1 ? 'descargado' : 'descargados'
        }`
      : undefined
    : getSeriesMetaLine(seriesForText, allBooks);

  const statusLines: string[] = [];
  if (seriesDownload) {
    statusLines.push(
      `Descargando ${seriesDownload.done}/${seriesDownload.total}… Abre ⋯ para cancelar.`,
    );
  }
  if (seriesMarking) {
    statusLines.push(`Marcando ${seriesMarking.done}/${seriesMarking.total}…`);
  }

  useEffect(() => {
    if (activeTab !== 'comics' || offlineView) {
      lastScrollKey.current = '';
      return;
    }
    const scrollKey = `${seriesId}:${viewMode}:${viewMode === 'grid' ? columns : 1}`;
    if (lastScrollKey.current === scrollKey) {
      return;
    }
    if (!hasReadingProgressRef.current) {
      return;
    }
    const rowIndex = getScrollTargetRowIndex(
      visibleBooksRef.current,
      currentBookIdRef.current,
      viewMode === 'grid' ? columns : 1,
    );
    if (rowIndex < 0) {
      return;
    }
    const atStart = viewMode === 'grid' ? rowIndex === 0 : rowIndex < 3;
    if (atStart || !listRef.current) {
      return;
    }
    lastScrollKey.current = scrollKey;
    listRef.current.scrollToIndex({ index: rowIndex, animated: false, viewPosition: 0.3 });
  }, [activeTab, offlineView, seriesId, viewMode, columns, bookCount]);

  const onChangeCover = async () => {
    try {
      if (await pickCustomCover(seriesId)) {
        setCoverVersion(v => v + 1);
      }
    } catch (error) {
      Alert.alert(
        'No se pudo cambiar la portada',
        error instanceof Error ? error.message : 'Error desconocido',
      );
    }
  };

  const onRemoveCover = async () => {
    await removeCustomCover(seriesId);
    setCoverVersion(v => v + 1);
  };

  const onShare = () => {
    const name = seriesQuery.data?.metadata.title || title;
    const summaryText = seriesQuery.data?.metadata.summary;
    Share.share({
      title: name,
      message: summaryText ? `${name}\n\n${summaryText}` : name,
    }).catch(() => undefined);
  };

  const onToggleFavorite = async () => {
    const ids = await toggleFavorite(seriesId);
    setIsFavorite(ids.includes(seriesId));
  };

  const onToggleAutoDownload = async () => {
    if (!credentials) {
      return;
    }
    const next = !autoDownload;
    setAutoDownload(next);
    await setSeriesAutoDownload(credentials.id, seriesId, next);
    if (next && api) {
      syncSeriesAutoDownloads({ api, credentials, seriesId }).catch(() => undefined);
    }
  };

  const toggleRead = async (book: Book, completed: boolean) => {
    if (!api) {
      return;
    }
    try {
      await updateReadProgress(api, book.id, {
        page: completed ? book.media.pagesCount : 0,
        completed,
      });
    } catch (error) {
      Alert.alert(
        'No se pudo actualizar',
        error instanceof Error ? error.message : 'Revisa la conexión.',
      );
    }
    queryClient.invalidateQueries({ queryKey: booksQueryKey });
    queryClient.invalidateQueries({ queryKey: ['series', seriesId] });
  };

  const downloadSeries = async () => {
    if (!api || !credentials || allBooks.length === 0) {
      return;
    }
    const authHeader = getAuthHeader(credentials);
    const records = await getOfflineRecords();
    const downloaded = new Set(records.map(record => record.bookId));
    for (const record of records) {
      if (
        record.autoDownloaded &&
        record.seriesId === seriesId &&
        record.serverId === credentials.id
      ) {
        await markDownloadManual(record.bookId);
      }
    }
    const pending = allBooks.filter(book => !downloaded.has(book.id));
    cancelDownloadRef.current = false;
    setSeriesDownload({ done: 0, total: pending.length });
    try {
      for (let index = 0; index < pending.length; index++) {
        if (cancelDownloadRef.current) {
          break;
        }
        const book = pending[index];
        const pages = await getBookPages(api, book.id);
        await downloadBook({
          baseUrl: credentials.baseUrl,
          authHeader,
          bookId: book.id,
          seriesId,
          serverId: credentials.id,
          title: book.metadata.title || book.name,
          seriesTitle: book.seriesTitle || seriesQuery.data?.metadata.title || title,
          number: book.metadata.number,
          oneshot: book.oneshot === true,
          tags: book.metadata.tags ?? [],
          pages,
        });
        setSeriesDownload({ done: index + 1, total: pending.length });
      }
    } catch (error) {
      Alert.alert(
        'Descarga fallida',
        error instanceof Error
          ? error.message
          : 'Revisa la conexión e inténtalo de nuevo.',
      );
    } finally {
      setSeriesDownload(null);
    }
  };

  const markWholeSeries = async (completed: boolean) => {
    if (!api || allBooks.length === 0) {
      return;
    }
    const books = allBooks.filter(book => !!book.readProgress?.completed !== completed);
    setSeriesMarking({ done: 0, total: books.length });
    try {
      for (let start = 0; start < books.length; start += 5) {
        const batch = books.slice(start, start + 5);
        await Promise.all(
          batch.map(book =>
            updateReadProgress(api, book.id, {
              page: completed ? book.media.pagesCount : 0,
              completed,
            }),
          ),
        );
        setSeriesMarking({ done: Math.min(start + 5, books.length), total: books.length });
      }
      await queryClient.invalidateQueries({ queryKey: booksQueryKey });
      await queryClient.invalidateQueries({ queryKey: ['series', seriesId] });
    } catch (error) {
      Alert.alert(
        'No se pudo actualizar',
        error instanceof Error ? error.message : 'Revisa la conexión.',
      );
      queryClient.invalidateQueries({ queryKey: booksQueryKey });
    } finally {
      setSeriesMarking(null);
    }
  };

  const confirmMarkWholeSeries = (completed: boolean) => {
    Alert.alert(
      completed ? 'Marcar serie como leída' : 'Marcar serie como no leída',
      completed ? '¿Marcar todos los cómics como leídos?' : '¿Quitar el progreso de todos los cómics?',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Aceptar', onPress: () => markWholeSeries(completed) },
      ],
    );
  };

  const menuRows: { label: string; onPress: () => void }[] = [
    { label: 'Compartir', onPress: onShare },
    { label: 'Añadir a lista', onPress: () => setShowLists(true) },
    { label: 'Cambiar portada', onPress: onChangeCover },
    ...(hasCustomCover(seriesId)
      ? [{ label: 'Quitar portada', onPress: onRemoveCover }]
      : []),
    {
      label: autoDownload
        ? 'Descargas automáticas: activadas (quitar)'
        : 'Descargar solos los siguientes cómics',
      onPress: onToggleAutoDownload,
    },
    seriesDownload
      ? {
          label: `Descargando ${seriesDownload.done}/${seriesDownload.total} · Cancelar`,
          onPress: () => {
            cancelDownloadRef.current = true;
          },
        }
      : { label: 'Descargar serie', onPress: downloadSeries },
    {
      label: seriesMarking
        ? `Marcando ${seriesMarking.done}/${seriesMarking.total}…`
        : 'Marcar serie leída',
      onPress: () => confirmMarkWholeSeries(true),
    },
    { label: 'Marcar serie sin leer', onPress: () => confirmMarkWholeSeries(false) },
  ];

  const gridToggle = (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={viewMode === 'grid' ? 'Ver en lista' : 'Ver en cuadrícula'}
      onPress={toggleViewMode}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
      <Text style={[typography.sectionTitle, { color: colors.text }]}>
        {viewMode === 'grid' ? '☰' : '▦'}
      </Text>
    </TouchableOpacity>
  );

  const header = (
    <View onLayout={event => (headerHeightRef.current = event.nativeEvent.layout.height)}>
      <SeriesHeader
        coverUri={coverUri}
        title={seriesText.name || title}
        metaLine={metaLine}
        summary={summary.story}
        summaryExpanded={summaryExpanded}
        onToggleSummary={() => setSummaryExpanded(v => !v)}
        isFavorite={isFavorite}
        onToggleFavorite={onToggleFavorite}
        continueTitle={
          continueBook?.metadata.title || continueBook?.name
        }
        continueLabel={primaryLabel}
        onContinue={
          continueBook
            ? () =>
                navigation.navigate('Reader', {
                  bookId: continueBook.id,
                  title: continueBook.metadata.title || continueBook.name,
                  seriesId,
                })
            : undefined
        }
        onBack={() => navigation.goBack()}
        onMore={() => setShowMenu(true)}
        statusLines={statusLines}
      />
      {offlineView && (
        <Text
          style={[
            typography.footnote,
            {
              color: colors.secondaryLabel,
              paddingHorizontal: layout.screenPadding,
              marginTop: spacing.md,
            },
          ]}>
          {manualOffline
            ? 'Modo sin conexión: solo se muestran los cómics descargados.'
            : offlineMode
              ? 'Sin conexión con el servidor: solo se muestran los cómics descargados.'
              : 'No hay ningún servidor activo: solo se muestran los cómics descargados.'}
        </Text>
      )}
      <FichaTabs
        tabs={tabs}
        active={activeTab}
        onChange={setSelectedTab}
        trailing={activeTab === 'comics' ? gridToggle : undefined}
      />
      {activeTab === 'comics' && !offlineView && allBooks.length > 0 && (
        <View style={{ paddingHorizontal: layout.screenPadding, marginTop: spacing.md }}>
          <View style={styles.controlRow}>
            {SERIES_SORT_OPTIONS.map(option => (
              <Chip
                key={option.value}
                label={option.label}
                active={sortMode === option.value}
                onPress={() => setSortMode(option.value)}
              />
            ))}
          </View>
          <View style={[styles.controlRow, { marginTop: spacing.xs }]}>
            {SERIES_STATUS_FILTERS.map(option => (
              <Chip
                key={option.value}
                label={option.label}
                active={statusFilter === option.value}
                onPress={() => setStatusFilter(option.value)}
              />
            ))}
          </View>
        </View>
      )}
    </View>
  );

  const detailsHeader = (
    <>
      {header}
      <SeriesDetails
        statusLabel={statusLabel ?? undefined}
        publisher={metadata?.publisher}
        genres={metadata?.genres}
        authors={authors}
        onAuthorPress={name => navigation.navigate('Author', { name })}
        edition={summary.edition}
        note={note}
        onChangeNote={text => {
          noteRef.current = text;
          setNote(text);
        }}
        onBlurNote={() => setSeriesNote(seriesId, noteRef.current)}
      />
    </>
  );

  const refreshControl = online ? (
    <RefreshControl
      refreshing={booksQuery.isRefetching || seriesQuery.isRefetching}
      onRefresh={() => {
        booksQuery.refetch();
        seriesQuery.refetch();
        guidesQuery.refetch();
      }}
      tintColor={colors.textHighlight}
    />
  ) : undefined;

  if (online && booksQuery.isLoading) {
    return (
      <ScreenBackground style={{ paddingTop: insets.top }}>
        <ActivityIndicator style={styles.loader} color={colors.textHighlight} />
      </ScreenBackground>
    );
  }

  const listKey = `series-${activeTab}-${
    activeTab === 'comics'
      ? `${viewMode}-${viewMode === 'grid' ? columns : 1}-${offlineView ? 'offline' : 'online'}`
      : activeTab === 'characters'
        ? `characters-${characterColumns}`
        : activeTab === 'guides'
          ? `guides-${guideColumns}`
          : 'single'
  }`;

  return (
    <ScreenBackground style={{ paddingTop: insets.top }}>
      {activeTab === 'comics' && offlineView ? (
        <FlatList
          key={listKey}
          data={seriesOfflineRecords}
          keyExtractor={item => item.bookId}
          numColumns={viewMode === 'grid' ? columns : 1}
          columnWrapperStyle={
            viewMode === 'grid'
              ? [styles.gridRow, { paddingHorizontal: layout.screenPadding }]
              : undefined
          }
          contentContainerStyle={{ paddingBottom: spacing.xl }}
          ListHeaderComponent={header}
          ListEmptyComponent={
            <EmptyState
              message={
                api
                  ? 'No tienes cómics descargados de esta serie.'
                  : 'No hay ningún servidor activo.'
              }
            />
          }
          ItemSeparatorComponent={viewMode === 'list' ? ListSeparator : undefined}
          renderItem={({ item }) =>
            viewMode === 'grid' ? (
              <SeriesOfflineComicCard
                record={item}
                width={gridWidth}
                onPress={() =>
                  navigation.navigate('Comic', {
                    bookId: item.bookId,
                    title: item.title,
                  })
                }
              />
            ) : (
              <View style={{ paddingHorizontal: layout.screenPadding }}>
                <SeriesOfflineBookListItem
                  record={item}
                  onPress={() =>
                    navigation.navigate('Comic', {
                      bookId: item.bookId,
                      title: item.title,
                    })
                  }
                />
              </View>
            )
          }
        />
      ) : activeTab === 'characters' ? (
        <FlatList
          key={listKey}
          data={characters}
          keyExtractor={item => `${item.kind}:${item.name}`}
          numColumns={characterColumns}
          columnWrapperStyle={
            characterColumns > 1
              ? [styles.characterRow, { columnGap: spacing.md, paddingHorizontal: layout.screenPadding }]
              : undefined
          }
          contentContainerStyle={{ paddingBottom: spacing.xl }}
          ListHeaderComponent={header}
          renderItem={({ item }) => (
            <View
              style={[
                styles.characterCell,
                { width: characterCellWidth, marginBottom: spacing.lg },
              ]}>
              <CharacterCircle
                name={item.name}
                size={layout.characterSize}
                onPress={() =>
                  navigation.navigate('Character', {
                    name: item.name,
                    kind: item.kind,
                  })
                }
                accessibilityLabel={`Ver personaje ${item.name}`}
              />
            </View>
          )}
        />
      ) : activeTab === 'guides' ? (
        <FlatList
          key={listKey}
          data={guides}
          keyExtractor={item => item.id}
          numColumns={guideColumns}
          columnWrapperStyle={[
            styles.gridRow,
            { paddingHorizontal: layout.screenPadding },
          ]}
          contentContainerStyle={{ paddingBottom: spacing.xl }}
          ListHeaderComponent={header}
          renderItem={({ item }) => (
            <View style={{ marginBottom: spacing.md }}>
              <GuideCardItem
                guide={item}
                width={guideWidth}
                onPress={() =>
                  navigation.navigate('Guide', { readListId: item.id, title: item.name })
                }
              />
            </View>
          )}
        />
      ) : activeTab === 'details' ? (
        <FlatList
          key={listKey}
          data={[] as Book[]}
          renderItem={() => null}
          contentContainerStyle={{ paddingBottom: spacing.xl }}
          ListHeaderComponent={detailsHeader}
        />
      ) : (
        <FlatList
          ref={listRef}
          key={listKey}
          data={visibleBooks}
          keyExtractor={item => item.id}
          numColumns={viewMode === 'grid' ? columns : 1}
          columnWrapperStyle={
            viewMode === 'grid'
              ? [styles.gridRow, { paddingHorizontal: layout.screenPadding }]
              : undefined
          }
          contentContainerStyle={{ paddingBottom: spacing.xl }}
          ListHeaderComponent={header}
          ListEmptyComponent={
            booksQuery.isError ? (
              <ErrorState onRetry={() => booksQuery.refetch()} />
            ) : allBooks.length > 0 ? (
              <EmptyState message="No hay cómics con este filtro." />
            ) : (
              <EmptyState message="Esta serie no tiene cómics." />
            )
          }
          refreshControl={refreshControl}
          ItemSeparatorComponent={viewMode === 'list' ? ListSeparator : undefined}
          onScrollToIndexFailed={info => {
            const list = listRef.current;
            if (!list) {
              return;
            }
            list.scrollToOffset({
              offset: headerHeightRef.current + info.averageItemLength * info.index,
              animated: false,
            });
            if (retryScrollTimer.current) {
              clearTimeout(retryScrollTimer.current);
            }
            retryScrollTimer.current = setTimeout(() => {
              listRef.current?.scrollToIndex({
                index: info.index,
                animated: false,
                viewPosition: 0.3,
              });
            }, 120);
          }}
          renderItem={({ item }) =>
            viewMode === 'grid' ? (
              <SeriesComicCard
                book={item}
                baseUrl={baseUrl}
                width={gridWidth}
                isCurrent={item.id === continueBook?.id}
                onPress={() =>
                  navigation.navigate('Comic', {
                    bookId: item.id,
                    title: item.metadata.title || item.name,
                  })
                }
              />
            ) : (
              <View style={{ paddingHorizontal: layout.screenPadding }}>
                <BookListItem
                  book={item}
                  isCurrent={item.id === continueBook?.id}
                  onPress={() =>
                    navigation.navigate('Comic', {
                      bookId: item.id,
                      title: item.metadata.title || item.name,
                    })
                  }
                  onToggleRead={() => toggleRead(item, !item.readProgress?.completed)}
                />
              </View>
            )
          }
        />
      )}

      <Modal
        visible={showMenu}
        transparent
        animationType="fade"
        onRequestClose={() => setShowMenu(false)}>
        <TouchableOpacity
          accessibilityRole="button"
          style={[styles.menuBackdrop, { backgroundColor: colors.overlay }]}
          activeOpacity={1}
          onPress={() => setShowMenu(false)}>
          <TouchableOpacity
            accessibilityRole="button"
            activeOpacity={1}
            style={[
              styles.menuSheet,
              { backgroundColor: colors.floatingSurface, borderRadius: radii.lg },
            ]}>
            <Text style={[typography.headline, { color: colors.label, marginBottom: spacing.sm }]}>
              Opciones de la serie
            </Text>
            {menuRows.map(row => (
              <TouchableOpacity
                key={row.label}
                accessibilityRole="button"
                accessibilityLabel={row.label}
                style={[styles.menuRow, { borderTopColor: colors.separator }]}
                onPress={() => {
                  setShowMenu(false);
                  row.onPress();
                }}>
                <Text style={[typography.body, { color: colors.label }]}>{row.label}</Text>
              </TouchableOpacity>
            ))}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
      <CustomListsModal
        visible={showLists}
        onClose={() => setShowLists(false)}
        seriesId={seriesId}
      />
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  loader: { marginTop: 40 },
  controlRow: { flexDirection: 'row', flexWrap: 'wrap' },
  gridRow: { justifyContent: 'space-between' },
  characterRow: { justifyContent: 'flex-start' },
  characterCell: { alignItems: 'center' },
  separator: { height: StyleSheet.hairlineWidth },
  menuBackdrop: { flex: 1, justifyContent: 'flex-end', padding: 16 },
  menuSheet: { padding: 16 },
  menuRow: { paddingVertical: 14, borderTopWidth: StyleSheet.hairlineWidth },
});
