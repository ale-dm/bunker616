import React, { useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery } from '@tanstack/react-query';
import {
  ActivityIndicator,
  Alert,
  PanResponder,
  FlatList,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '@navigation/types';
import { useAuth } from '@features/auth/AuthContext';
import { getAuthHeader } from '@shared/api/client';
import { bookPageUrl, bookThumbnailUrl, getBook, getBookPages, getLibraries, getSeriesById, getSeriesBooks } from '@shared/api/komga';
import { CoverImage } from '@shared/components';
import { BookPage } from '@shared/types/komga';
import {
  deleteOfflineBook,
  downloadBook,
  extensionFor,
  formatBytes,
  localPagePath,
  localPageUri,
} from '@features/offline/offlineStore';
import { syncSeriesAutoDownloads } from '@features/offline/autoDownload';
import { clearOpenBookId, setOpenBookId } from '@features/offline/openBook';
import { useOfflineBook } from '@features/offline/useOfflineBook';
import { savePageToGallery } from '@features/offline/gallery';
import { PagedReader, PagedReaderRef } from './components/PagedReader';
import { WebtoonReader, WebtoonReaderRef } from './components/WebtoonReader';
import { useReaderProgress } from './hooks/useReaderProgress';
import { flushPendingProgress, getPendingProgress } from '@features/sync/progressQueue';
import { ErrorState } from '@shared/components';
import {
  READER_BACKGROUND_COLORS,
  ReaderBackground,
  setReaderBackground,
} from './readerBackground';
import { PageSource } from './types';
import {
  clearSeriesPreset,
  getPresetStatus,
  ReaderPrefs,
  resolvePrefs,
  savePreset,
} from './readerPresets';
import { ReaderChip } from './components/ReaderChip';
import { getTapZones, setTapZones as saveTapZones, TapZones } from './tapZones';
import { Bookmark, getBookmarks, removeBookmark, toggleBookmark } from './bookmarks';
import { cachedPagePath, prefetchPages } from './pagePrefetch';
import {
  FitMode,
  PageLayout,
  getAutoNextEnabled,
  getNightDimmingEnabled,
  getSplitSpreads,
  getVolumePageTurnEnabled,
  setSplitSpreads,
  isNightHour,
  setFitMode,
} from './readerPrefs';
import { recordPageTurn, recordReadingSession } from '@features/history/readingLog';
import { getComicText } from '@shared/utils/comicNaming';
import {
  onVolumeKey,
  setReaderImmersive,
  setReaderKeepScreenOn,
  setReaderLandscapeLock,
  setVolumeKeysEnabled,
} from '@shared/native/appNative';

const GESTURE_HINT_KEY = 'bunker616.gestureHintSeen';

// Colores del lector: siempre sobre fondo oscuro, así que usan la variante oscura del tema.
const READER_ACCENT = '#0A84FF';
const READER_HIGHLIGHT = '#FF9F0A';

const BACKGROUND_LABELS: Record<ReaderBackground, string> = {
  black: 'Negro',
  sepia: 'Sepia',
  white: 'Blanco',
};

type Props = NativeStackScreenProps<RootStackParamList, 'Reader'>;
type ReaderMode = 'paged' | 'webtoon';

// No hay un slider real (evita añadir una nueva dependencia nativa solo
// para esto): se simula el brillo atenuando la pantalla con una capa negra.
const DIM_LEVELS = [0, 0.15, 0.35, 0.55, 0.75];

export function ReaderScreen({ route, navigation }: Props) {
  const { bookId, title, seriesId } = route.params;
  const { api, credentials } = useAuth();
  const insets = useSafeAreaInsets();
  const pagedRef = useRef<PagedReaderRef>(null);
  const webtoonRef = useRef<WebtoonReaderRef>(null);
  const [showOverlay, setShowOverlay] = useState(true);
  const [activePageIndex, setActivePageIndex] = useState<number | null>(null);
  const [dimIndex, setDimIndex] = useState(0);
  const [incognito, setIncognito] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showPageGrid, setShowPageGrid] = useState(false);
  const [rtl, setRtl] = useState(false);
  const [prefsLoaded, setPrefsLoaded] = useState(false);
  const [pendingStart, setPendingStart] = useState<number | undefined>(undefined);
  const [presetStatus, setPresetStatus] = useState({ series: false, library: false });
  const [pageLayout, setPageLayout] = useState<PageLayout>('single');
  const [tapZones, setTapZonesState] = useState<TapZones>('normal');
  const [readerMode, setReaderMode] = useState<ReaderMode>('paged');
  const [saving, setSaving] = useState(false);
  const [showGestureHints, setShowGestureHints] = useState(false);
  const [scrubIndex, setScrubIndex] = useState<number | null>(null);
  const trackWidthRef = useRef(0);
  const scrubLatest = useRef({ count: 0, goTo: (_index: number) => {} });
  const goToPageRef = useRef<(pageIndex: number) => void>(() => {});

  const indexFromX = (x: number) => {
    const { count } = scrubLatest.current;
    const width = trackWidthRef.current;
    if (count <= 1 || width <= 0) {
      return 0;
    }
    const ratio = Math.min(1, Math.max(0, x / width));
    return Math.round(ratio * (count - 1));
  };

  const scrubResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: event => setScrubIndex(indexFromX(event.nativeEvent.locationX)),
      onPanResponderMove: event => setScrubIndex(indexFromX(event.nativeEvent.locationX)),
      onPanResponderRelease: event => {
        const index = indexFromX(event.nativeEvent.locationX);
        setScrubIndex(null);
        scrubLatest.current.goTo(index);
      },
      onPanResponderTerminate: () => setScrubIndex(null),
    }),
  ).current;

  const [background, setBackground] = useState<ReaderBackground>('black');
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [fitMode, setFitModeState] = useState<FitMode>('contain');
  const [splitSpreads, setSplitSpreadsState] = useState(true);
  const [, setPrefetchTick] = useState(0);
  const sessionStartRef = useRef(Date.now());
  const sessionTurnsRef = useRef(0);
  const incognitoRef = useRef(false);
  const { record, progress } = useOfflineBook(bookId);

  const seriesQuery = useQuery({
    queryKey: ['series', seriesId],
    queryFn: () => getSeriesById(api!, seriesId),
    enabled: !!api,
    retry: false,
  });
  const libraryId = seriesQuery.data?.libraryId;
  const seriesSettled = !api || seriesQuery.isSuccess || seriesQuery.isError;

  const applyPrefs = (prefs: ReaderPrefs) => {
    setReaderMode(prefs.readerMode);
    setRtl(prefs.rtl);
    setPageLayout(prefs.pageLayout);
    setFitModeState(prefs.fitMode);
    setBackground(prefs.background);
  };

  useEffect(() => {
    if (!seriesSettled || prefsLoaded) {
      return;
    }
    Promise.all([
      resolvePrefs(libraryId, seriesId),
      getPendingProgress(bookId),
      getPresetStatus(libraryId, seriesId),
      api ? getLibraries(api) : Promise.resolve([]),
      getTapZones(),
    ]).then(([prefs, pending, presetStatus, libraries, storedTapZones]) => {
      // En la biblioteca de manga se lee en RTL salvo que haya un preset
      // explícito de serie o biblioteca.
      const isMangaLibrary = libraryId
        ? /manga/i.test(libraries.find(library => library.id === libraryId)?.name ?? '')
        : false;
      const autoRtl = isMangaLibrary && !presetStatus.series && !presetStatus.library;
      applyPrefs(autoRtl ? { ...prefs, rtl: true } : prefs);
      setTapZonesState(storedTapZones);
      setPendingStart(pending ? (pending.completed ? 0 : pending.page - 1) : undefined);
      setPrefsLoaded(true);
    });
  }, [seriesSettled, libraryId, seriesId, bookId, prefsLoaded, api]);

  useEffect(() => {
    getPresetStatus(libraryId, seriesId).then(setPresetStatus);
  }, [libraryId, seriesId, prefsLoaded]);

  const currentPrefs: ReaderPrefs = { readerMode, rtl, pageLayout, fitMode, background };

  const saveForScope = async (type: 'series' | 'library') => {
    await savePreset({ type, id: type === 'series' ? seriesId : libraryId! }, currentPrefs);
    setPresetStatus(await getPresetStatus(libraryId, seriesId));
  };

  const removeSeriesPreset = async () => {
    await clearSeriesPreset(seriesId);
    setPresetStatus(await getPresetStatus(libraryId, seriesId));
  };

  useEffect(() => {
    const startedAt = Date.now();
    return () => {
      const durationMs = Date.now() - startedAt;
      if (!incognitoRef.current && durationMs > 5000) {
        recordReadingSession({ bookId, durationMs, pagesTurned: sessionTurnsRef.current });
      }
    };
  }, [bookId]);

  useEffect(() => {
    getBookmarks(bookId).then(setBookmarks);
    getSplitSpreads().then(setSplitSpreadsState);
    AsyncStorage.getItem(GESTURE_HINT_KEY).then(seen => {
      if (!seen) {
        setShowGestureHints(true);
      }
    });
    getNightDimmingEnabled().then(enabled => {
      if (enabled && isNightHour()) {
        setDimIndex(2);
      }
    });
  }, [bookId]);

  useEffect(() => {
    setReaderKeepScreenOn(true);
    setReaderImmersive(true);
    return () => {
      setReaderKeepScreenOn(false);
      setReaderImmersive(false);
    };
  }, []);


  const selectBackground = (next: ReaderBackground) => {
    setBackground(next);
    setReaderBackground(next);
  };
  const selectTapZones = (next: TapZones) => {
    setTapZonesState(next);
    saveTapZones(next);
  };
  const backgroundColor = READER_BACKGROUND_COLORS[background];

  const bookQuery = useQuery({
    queryKey: ['book', bookId],
    queryFn: () => getBook(api!, bookId),
    enabled: !!api,
  });

  const pagesQuery = useQuery({
    queryKey: ['book', bookId, 'pages'],
    queryFn: () => getBookPages(api!, bookId),
    enabled: !!api,
  });

  const pages: BookPage[] = pagesQuery.data ?? record?.pages ?? [];
  const reportBookCompleted = () => {
    if (!api || !credentials) {
      return;
    }
    syncSeriesAutoDownloads({ api, credentials, seriesId, openBookId: bookId }).catch(() => undefined);
  };
  const { reportPage } = useReaderProgress(api, bookId, pages.length, reportBookCompleted);

  useEffect(() => {
    if (api) {
      flushPendingProgress(api);
    }
  }, [api]);

  useEffect(() => {
    setOpenBookId(bookId);
    return () => clearOpenBookId(bookId);
  }, [bookId]);

  const initialIndex = useMemo(() => {
    if (pendingStart !== undefined && pages.length > 0) {
      return Math.min(Math.max(pendingStart, 0), pages.length - 1);
    }
    const progressInfo = bookQuery.data?.readProgress;
    if (!progressInfo || progressInfo.completed || pages.length === 0) {
      return 0;
    }
    return Math.min(Math.max(progressInfo.page - 1, 0), pages.length - 1);
  }, [bookQuery.data, pages.length, pendingStart]);

  const currentIndex = activePageIndex ?? initialIndex;
  const credentialsBaseUrl = credentials?.baseUrl;
  useEffect(() => {
    if (record || !credentials || pages.length === 0) {
      return;
    }
    prefetchPages({
      baseUrl: credentials.baseUrl,
      authHeader: getAuthHeader(credentials),
      bookId,
      pages,
      fromIndex: currentIndex + 1,
      count: 3,
      onReady: () => setPrefetchTick(tick => tick + 1),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentIndex, pages.length, record, credentialsBaseUrl, bookId]);

  const isAtEnd = pages.length > 0 && (activePageIndex ?? initialIndex) === pages.length - 1;
  const seriesBooksQuery = useQuery({
    queryKey: ['series', seriesId, 'books', 'reader'],
    queryFn: () => getSeriesBooks(api!, seriesId, 0, 500),
    enabled: !!api && isAtEnd,
  });
  const currentBookIndex = seriesBooksQuery.data?.content.findIndex(b => b.id === bookId) ?? -1;
  const nextBook =
    currentBookIndex >= 0 ? seriesBooksQuery.data?.content[currentBookIndex + 1] : undefined;

  const [autoNext, setAutoNext] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [autoNextCancelled, setAutoNextCancelled] = useState(false);
  useEffect(() => {
    getAutoNextEnabled().then(setAutoNext);
  }, []);
  const [volumePageTurn, setVolumePageTurn] = useState(false);
  useEffect(() => {
    getVolumePageTurnEnabled().then(setVolumePageTurn);
  }, []);
  // Con «2 páginas» el lector se queda en horizontal; en «Automático» la
  // orientación queda libre para girar según el dispositivo. Al salir o
  // cambiar a webtoon se libera la orientación.
  useEffect(() => {
    setReaderLandscapeLock(readerMode === 'paged' && pageLayout === 'double');
    return () => setReaderLandscapeLock(false);
  }, [readerMode, pageLayout]);
  useEffect(() => {
    if (!volumePageTurn || readerMode !== 'paged') {
      return;
    }
    setVolumeKeysEnabled(true);
    const unsubscribe = onVolumeKey(direction => {
      pagedRef.current?.turnPage(direction === 'down' ? 1 : -1);
    });
    return () => {
      unsubscribe();
      setVolumeKeysEnabled(false);
    };
  }, [volumePageTurn, readerMode]);
  const shouldCountdown = autoNext && isAtEnd && !!nextBook && !autoNextCancelled;
  useEffect(() => {
    if (!shouldCountdown) {
      setCountdown(null);
      return;
    }
    setCountdown(5);
    const timer = setInterval(() => {
      setCountdown(value => (value === null || value <= 0 ? value : value - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [shouldCountdown, nextBook?.id]);
  useEffect(() => {
    if (countdown === 0 && nextBook) {
      navigation.replace('Reader', {
        bookId: nextBook.id,
        title: nextBook.metadata.title || nextBook.name,
        seriesId,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countdown]);

  // Un capítulo descargado se abre aunque no haya conexión con el servidor.
  const waitingForServer = !record && (bookQuery.isLoading || pagesQuery.isLoading);
  if (!credentials || !prefsLoaded || waitingForServer) {
    return (
      <View style={styles.loaderContainer}>
        <ActivityIndicator color="#5865f2" size="large" />
      </View>
    );
  }

  if (!record && pagesQuery.isError) {
    return (
      <View style={styles.loaderContainer}>
        <ErrorState
          message="No se pudieron cargar las páginas de este número."
          onRetry={() => pagesQuery.refetch()}
          onBack={() => navigation.goBack()}
        />
      </View>
    );
  }

  const activeIndex = activePageIndex ?? initialIndex;
  const authHeader = getAuthHeader(credentials);
  const progressRatio = pages.length > 0 ? (activeIndex + 1) / pages.length : 0;
  const bookTitle = bookQuery.data?.metadata.title || title;
  const nextBookText = nextBook ? getComicText(nextBook, { series: seriesQuery.data }) : undefined;
  const nextBookName = nextBook
    ? nextBookText?.seriesName || nextBookText?.title || nextBook.metadata.title || nextBook.name
    : '';
  const nextBookSubtitle = [nextBookText?.volumeLabel, nextBookText?.years].filter(Boolean).join(' · ');

  incognitoRef.current = incognito;

  const handlePageIndexChange = (pageIndex: number) => {
    if (!incognito && pageIndex !== activeIndex) {
      recordPageTurn();
      sessionTurnsRef.current += 1;
      reportPage(pageIndex);
    }
    setActivePageIndex(pageIndex);
  };

  const pagesLeft = pages.length - activeIndex - 1;
  const minutesElapsed = (Date.now() - sessionStartRef.current) / 60000;
  const pagesPerMinute =
    minutesElapsed >= 2 && sessionTurnsRef.current >= 3 ? sessionTurnsRef.current / minutesElapsed : null;
  const timeLeftLabel =
    pagesLeft <= 0
      ? 'Última página'
      : pagesPerMinute
        ? `~${Math.ceil(pagesLeft / pagesPerMinute)} min restantes`
        : `${pagesLeft} páginas restantes`;

  const isBookmarked = bookmarks.some(bookmark => bookmark.pageIndex === activeIndex);

  const onToggleBookmark = async () => {
    await toggleBookmark(bookId, activeIndex);
    setBookmarks(await getBookmarks(bookId));
  };

  const onRemoveBookmark = async (pageIndex: number) => {
    await removeBookmark(bookId, pageIndex);
    setBookmarks(await getBookmarks(bookId));
  };

  scrubLatest.current = {
    count: pages.length,
    goTo: (index: number) => goToPageRef.current(index),
  };

  const goToPage = (pageIndex: number) => {
    if (readerMode === 'paged') {
      pagedRef.current?.goToPage(pageIndex);
    } else {
      webtoonRef.current?.goToPage(pageIndex);
    }
  };
  goToPageRef.current = goToPage;

  const getPageSource = (page: BookPage): PageSource => {
    if (record) {
      return { uri: localPageUri(bookId, page) };
    }
    const prefetched = cachedPagePath(bookId, page);
    if (prefetched) {
      return { uri: `file://${prefetched}` };
    }
    return {
      uri: bookPageUrl(credentials.baseUrl, bookId, page.number),
      headers: { Authorization: authHeader },
    };
  };

  const savePage = async () => {
    const page = pages[activeIndex];
    if (!page || saving) {
      return;
    }
    setSaving(true);
    try {
      await savePageToGallery({
        fileName: `${bookTitle} - p${String(page.number).padStart(3, '0')}.${extensionFor(page.mediaType)}`,
        mediaType: page.mediaType,
        localPath: record ? localPagePath(bookId, page) : undefined,
        remoteUrl: record ? undefined : bookPageUrl(credentials.baseUrl, bookId, page.number),
        authHeader,
      });
      Alert.alert('Página guardada', 'Se ha guardado en la galería, en la carpeta Bunker616.');
    } catch (error) {
      Alert.alert('No se pudo guardar', error instanceof Error ? error.message : 'Error desconocido');
    } finally {
      setSaving(false);
    }
  };

  const startDownload = () => {
    if (!pagesQuery.data) {
      return;
    }
    downloadBook({
      baseUrl: credentials.baseUrl,
      authHeader,
      bookId,
      seriesId,
      serverId: credentials.id,
      title: bookTitle,
      seriesTitle: bookQuery.data?.seriesTitle || seriesQuery.data?.metadata.title,
      number: bookQuery.data?.metadata.number,
      oneshot: bookQuery.data?.oneshot === true,
      tags: bookQuery.data?.metadata.tags ?? [],
      pages: pagesQuery.data,
    }).catch(error =>
      Alert.alert(
        'Descarga fallida',
        error instanceof Error ? error.message : 'Revisa la conexión e inténtalo de nuevo.',
      ),
    );
  };

  const removeDownload = () => {
    deleteOfflineBook(bookId);
  };

  return (
    <View style={[styles.container, { backgroundColor }]}>

      {readerMode === 'paged' ? (
        <PagedReader
          ref={pagedRef}
          pages={pages}
          getPageSource={getPageSource}
          rtl={rtl}
          pageLayout={pageLayout}
          splitSpreads={splitSpreads}
          backgroundColor={backgroundColor}
          fitMode={fitMode}
          tapZones={tapZones}
          initialPageIndex={initialIndex}
          onPageIndexChange={handlePageIndexChange}
          onTapCenter={() => setShowOverlay(v => !v)}
        />
      ) : (
        <WebtoonReader
          ref={webtoonRef}
          pages={pages}
          getPageSource={getPageSource}
          backgroundColor={backgroundColor}
          initialPageIndex={initialIndex}
          onPageIndexChange={handlePageIndexChange}
          onTapCenter={() => setShowOverlay(v => !v)}
        />
      )}

      {DIM_LEVELS[dimIndex] > 0 && (
        <View
          pointerEvents="none"
          style={[styles.dimOverlay, { opacity: DIM_LEVELS[dimIndex] }]}
        />
      )}

      {isAtEnd && nextBook && (
        <View style={[styles.nextCard, { bottom: insets.bottom + 120 }]}>
          <View style={styles.nextCover}>
            <CoverImage uri={bookThumbnailUrl(credentials.baseUrl, nextBook.id)} style={styles.nextCoverImage} />
          </View>
          <View style={styles.nextInfo}>
            <Text style={styles.nextLabel}>
              {countdown !== null ? `SIGUIENTE EN ${countdown} s` : 'SIGUIENTE'}
            </Text>
            <Text style={styles.nextTitle} numberOfLines={2}>
              {nextBookName}
            </Text>
            {!!nextBookSubtitle && (
              <Text style={styles.nextSubtitle} numberOfLines={1}>
                {nextBookSubtitle}
              </Text>
            )}
            <TouchableOpacity accessibilityRole="button"
              style={styles.nextButton}
              onPress={() =>
                navigation.replace('Reader', {
                  bookId: nextBook.id,
                  title: nextBook.metadata.title || nextBook.name,
                  seriesId,
                })
              }>
              <Text style={styles.nextButtonText}>Leer ▸</Text>
            </TouchableOpacity>
            {countdown !== null && (
              <TouchableOpacity
                onPress={() => setAutoNextCancelled(true)}
                accessibilityRole="button"
                accessibilityLabel="Cancelar apertura automática del siguiente número"
                style={styles.nextCancel}>
                <Text style={styles.nextCancelText}>Cancelar</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}

      {showOverlay && (
        <>
          <View style={[styles.overlayTop, { paddingTop: insets.top + 8 }]}>
            <TouchableOpacity accessibilityRole="button" onPress={() => navigation.goBack()}>
              <Text style={styles.backButton}>‹ Volver</Text>
            </TouchableOpacity>
            <Text style={styles.overlayTitle} numberOfLines={1}>
              {title}
            </Text>
            <TouchableOpacity
              onPress={() => setShowInfo(true)}
              accessibilityRole="button"
              accessibilityLabel="Opciones del número"
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={styles.infoButton}>
              <Text style={styles.infoButtonText}>⋯</Text>
            </TouchableOpacity>
            <TouchableOpacity accessibilityRole="button" onPress={() => setShowPageGrid(true)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Text style={styles.pageCounter}>
                {activeIndex + 1} / {pages.length}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={[styles.overlayBottom, { paddingBottom: insets.bottom + 8 }]}>
            <View style={styles.bottomRow}>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={isBookmarked ? 'Quitar marcador' : 'Marcar página'}
                onPress={onToggleBookmark}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <Text style={[styles.barButton, { color: isBookmarked ? READER_HIGHLIGHT : '#FFFFFF' }]}>
                  {isBookmarked ? '★' : '☆'}
                </Text>
              </TouchableOpacity>
              <Text style={styles.timeLeft}>{timeLeftLabel}</Text>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Ajustes de lectura"
                onPress={() => setShowSettings(true)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                style={styles.settingsButton}>
                <Text style={styles.settingsButtonText}>Aa</Text>
              </TouchableOpacity>
            </View>
            {scrubIndex !== null && (
              <Text style={styles.scrubLabel}>Página {scrubIndex + 1} de {pages.length}</Text>
            )}
            <View
              style={styles.scrubArea}
              onLayout={event => {
                trackWidthRef.current = event.nativeEvent.layout.width;
              }}
              accessibilityRole="adjustable"
              accessibilityLabel={`Progreso del número, página ${activeIndex + 1} de ${pages.length}`}
              {...scrubResponder.panHandlers}>
              <View style={styles.progressTrack}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${(scrubIndex !== null ? (scrubIndex + 1) / Math.max(1, pages.length) : progressRatio) * 100}%`,
                    },
                  ]}
                />
              </View>
            </View>
          </View>
        </>
      )}

      {showGestureHints && (
        <View style={styles.hintOverlay}>
          <Text style={styles.hintTitle}>Cómo leer</Text>
          <Text style={styles.hintLine}>Toca el borde izquierdo o derecho para pasar página.</Text>
          <Text style={styles.hintLine}>Toca el centro para mostrar u ocultar los controles.</Text>
          <Text style={styles.hintLine}>Doble toque para ampliar. Pellizca para ajustar el zoom.</Text>
          <Text style={styles.hintLine}>Arrastra la barra de progreso para saltar de página.</Text>
          <TouchableOpacity
            style={styles.hintButton}
            accessibilityRole="button"
            onPress={() => {
              setShowGestureHints(false);
              AsyncStorage.setItem(GESTURE_HINT_KEY, 'true');
            }}>
            <Text style={styles.hintButtonText}>Entendido</Text>
          </TouchableOpacity>
        </View>
      )}

      <Modal visible={showInfo} transparent animationType="fade" onRequestClose={() => setShowInfo(false)}>
        <TouchableOpacity accessibilityRole="button"
          style={styles.infoBackdrop}
          activeOpacity={1}
          onPress={() => setShowInfo(false)}>
          <TouchableOpacity accessibilityRole="button" activeOpacity={1} style={styles.infoSheet}>
            <Text style={styles.infoTitle}>{bookTitle}</Text>
            {!!bookQuery.data?.metadata.number && (
              <Text style={styles.infoSubtitle}>Número {bookQuery.data.metadata.number}</Text>
            )}
            {!!bookQuery.data?.metadata.authors?.length && (
              <Text style={styles.infoAuthors} numberOfLines={2}>
                {bookQuery.data.metadata.authors.map(a => `${a.name} (${a.role})`).join(' · ')}
              </Text>
            )}
            <ScrollView style={styles.infoScroll}>
              <Text style={styles.infoSummary}>
                {bookQuery.data?.metadata.summary || 'Sin resumen disponible para este número.'}
              </Text>
            </ScrollView>
            <Text style={styles.infoPages}>{pages.length} páginas</Text>

            {bookmarks.length > 0 && (
              <ScrollView style={styles.bookmarkList}>
                {bookmarks.map(bookmark => (
                  <View key={bookmark.pageIndex} style={styles.bookmarkRow}>
                    <TouchableOpacity
                      accessibilityRole="button"
                      style={styles.bookmarkJump}
                      onPress={() => {
                        setShowInfo(false);
                        goToPage(bookmark.pageIndex);
                      }}>
                      <Text style={styles.bookmarkText}>★ Página {bookmark.pageIndex + 1}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel={`Borrar marcador de la página ${bookmark.pageIndex + 1}`}
                      onPress={() => onRemoveBookmark(bookmark.pageIndex)}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                      <Text style={styles.bookmarkRemove}>Borrar</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </ScrollView>
            )}

            {progress ? (
              <Text style={styles.offlineText}>
                Descargando {progress.done} / {progress.total}…
              </Text>
            ) : record ? (
              <TouchableOpacity accessibilityRole="button" onPress={removeDownload} style={styles.offlineButton}>
                <Text style={styles.offlineButtonText}>
                  Eliminar descarga · {formatBytes(record.bytes)}
                </Text>
              </TouchableOpacity>
            ) : pagesQuery.data ? (
              <TouchableOpacity accessibilityRole="button" onPress={startDownload} style={styles.offlineButton}>
                <Text style={styles.offlineButtonText}>Descargar para leer sin conexión</Text>
              </TouchableOpacity>
            ) : null}

            <TouchableOpacity accessibilityRole="button" onPress={savePage} style={styles.offlineButton}>
              <Text style={styles.offlineButtonText}>{saving ? 'Guardando…' : 'Guardar página en la galería'}</Text>
            </TouchableOpacity>

            <TouchableOpacity accessibilityRole="button" style={styles.infoCloseButton} onPress={() => setShowInfo(false)}>
              <Text style={styles.infoCloseText}>Cerrar</Text>
            </TouchableOpacity>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

            <Modal visible={showSettings} transparent animationType="slide" onRequestClose={() => setShowSettings(false)}>
        <TouchableOpacity
          style={styles.settingsBackdrop}
          activeOpacity={1}
          onPress={() => setShowSettings(false)}>
          <TouchableOpacity activeOpacity={1} style={styles.settingsSheet}>
            <View style={styles.settingsHeader}>
              <Text style={styles.settingsTitle}>Ajustes de lectura</Text>
              <TouchableOpacity accessibilityRole="button" onPress={() => setShowSettings(false)}>
                <Text style={styles.settingsClose}>Cerrar</Text>
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={styles.settingsGroup}>MODO</Text>
              <View style={styles.settingsChips}>
                <ReaderChip label="Paginado" active={readerMode === 'paged'} onPress={() => setReaderMode('paged')} />
                <ReaderChip label="Webtoon" active={readerMode === 'webtoon'} onPress={() => setReaderMode('webtoon')} />
              </View>

              {readerMode === 'paged' && (
                <>
                  <Text style={styles.settingsGroup}>DIRECCIÓN</Text>
                  <View style={styles.settingsChips}>
                    <ReaderChip label="Occidental" active={!rtl} onPress={() => setRtl(false)} />
                    <ReaderChip label="Manga (RTL)" active={rtl} onPress={() => setRtl(true)} />
                  </View>

                  <Text style={styles.settingsGroup}>BORDES</Text>
                  <View style={styles.settingsChips}>
                    <ReaderChip
                      label="Normal"
                      active={tapZones === 'normal'}
                      onPress={() => selectTapZones('normal')}
                    />
                    <ReaderChip
                      label="Invertida"
                      active={tapZones === 'inverted'}
                      onPress={() => selectTapZones('inverted')}
                    />
                    <ReaderChip
                      label="Ambos avanzan"
                      active={tapZones === 'bothAdvance'}
                      onPress={() => selectTapZones('bothAdvance')}
                    />
                  </View>

                  <Text style={styles.settingsGroup}>PÁGINAS</Text>
                  <View style={styles.settingsChips}>
                    <ReaderChip
                      label="1 página"
                      active={pageLayout === 'single'}
                      onPress={() => setPageLayout('single')}
                    />
                    <ReaderChip
                      label="2 páginas"
                      active={pageLayout === 'double'}
                      onPress={() => setPageLayout('double')}
                    />
                    <ReaderChip
                      label="Automático"
                      active={pageLayout === 'auto'}
                      onPress={() => setPageLayout('auto')}
                    />
                    <ReaderChip
                      label="Dividir dobles"
                      active={splitSpreads}
                      onPress={() => {
                        setSplitSpreadsState(value => !value);
                        setSplitSpreads(!splitSpreads);
                      }}
                    />
                  </View>

                  <Text style={styles.settingsGroup}>AJUSTE</Text>
                  <View style={styles.settingsChips}>
                    <ReaderChip
                      label="Completa"
                      active={fitMode === 'contain'}
                      onPress={() => {
                        setFitModeState('contain');
                        setFitMode('contain');
                      }}
                    />
                    <ReaderChip
                      label="Llenar"
                      active={fitMode === 'cover'}
                      onPress={() => {
                        setFitModeState('cover');
                        setFitMode('cover');
                      }}
                    />
                  </View>
                </>
              )}

              <Text style={styles.settingsGroup}>FONDO</Text>
              <View style={styles.settingsChips}>
                {(['black', 'sepia', 'white'] as ReaderBackground[]).map(mode => (
                  <ReaderChip
                    key={mode}
                    label={BACKGROUND_LABELS[mode]}
                    active={background === mode}
                    onPress={() => selectBackground(mode)}
                  />
                ))}
              </View>

              <Text style={styles.settingsGroup}>BRILLO</Text>
              <View style={styles.brightnessRow}>
                {DIM_LEVELS.map((level, index) => (
                  <TouchableOpacity
                    key={level}
                    onPress={() => setDimIndex(index)}
                    accessibilityRole="button"
                    accessibilityLabel={`Brillo nivel ${index + 1} de ${DIM_LEVELS.length}`}
                    accessibilityState={{ selected: dimIndex === index }}
                    hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                    style={[
                      styles.brightnessDot,
                      {
                        backgroundColor: `rgba(255,255,255,${1 - level * 0.8})`,
                        borderWidth: dimIndex === index ? 2 : 0,
                      },
                    ]}
                  />
                ))}
              </View>

              <Text style={styles.settingsGroup}>PRIVACIDAD</Text>
              <View style={styles.settingsChips}>
                <ReaderChip
                  label={incognito ? 'Incógnito activo' : 'Incógnito'}
                  active={incognito}
                  onPress={() => setIncognito(value => !value)}
                />
              </View>

              <Text style={styles.settingsGroup}>GUARDAR AJUSTES</Text>
              <TouchableOpacity accessibilityRole="button" onPress={() => saveForScope('series')} style={styles.settingsAction}>
                <Text style={styles.settingsActionText}>Para esta serie</Text>
              </TouchableOpacity>
              {!!libraryId && (
                <TouchableOpacity accessibilityRole="button" onPress={() => saveForScope('library')} style={styles.settingsAction}>
                  <Text style={styles.settingsActionText}>Para toda la biblioteca</Text>
                </TouchableOpacity>
              )}
              {presetStatus.series && (
                <TouchableOpacity accessibilityRole="button" onPress={removeSeriesPreset} style={styles.settingsAction}>
                  <Text style={[styles.settingsActionText, { color: '#FF453A' }]}>Quitar ajustes de esta serie</Text>
                </TouchableOpacity>
              )}
            </ScrollView>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

<Modal
        visible={showPageGrid}
        animationType="slide"
        onRequestClose={() => setShowPageGrid(false)}>
        <View style={[styles.gridContainer, { paddingTop: insets.top }]}>
          <View style={styles.gridHeader}>
            <Text style={styles.gridTitle}>Páginas</Text>
            <TouchableOpacity accessibilityRole="button" onPress={() => setShowPageGrid(false)}>
              <Text style={styles.gridCloseText}>Cerrar</Text>
            </TouchableOpacity>
          </View>
          <FlatList
            data={pages}
            numColumns={4}
            keyExtractor={page => String(page.number)}
            contentContainerStyle={styles.gridList}
            renderItem={({ item: page, index }) => (
              <TouchableOpacity accessibilityRole="button"
                style={[styles.gridItem, index === activeIndex && styles.gridItemActive]}
                onPress={() => {
                  setShowPageGrid(false);
                  goToPage(index);
                }}>
                <Image source={getPageSource(page)} style={styles.gridThumb} resizeMode="cover" />
                <Text style={styles.gridPageNumber}>{index + 1}</Text>
              </TouchableOpacity>
            )}
          />
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  loaderContainer: {
    flex: 1,
    backgroundColor: '#000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlayTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 10,
    backgroundColor: 'rgba(0,0,0,0.65)',
  },
  backButton: { color: '#fff', fontSize: 16, marginRight: 12 },
  overlayTitle: { color: '#fff', fontSize: 14, flex: 1 },
  pageCounter: { color: '#c7c7d1', fontSize: 13, marginLeft: 12 },
  infoButton: { paddingHorizontal: 8 },
  infoButtonText: { color: '#fff', fontSize: 18 },
  infoBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
  },
  infoSheet: {
    backgroundColor: '#1c1c1e',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: 20,
    maxHeight: '60%',
  },
  infoTitle: { color: '#fff', fontSize: 18, fontWeight: '700' },
  infoSubtitle: { color: '#9b9ba1', fontSize: 13, marginTop: 4 },
  infoAuthors: { color: '#9b9ba1', fontSize: 12, marginTop: 6 },
  infoScroll: { marginTop: 12, marginBottom: 12 },
  infoSummary: { color: '#d1d1d6', fontSize: 14, lineHeight: 20 },
  infoPages: { color: '#9b9ba1', fontSize: 12, marginBottom: 12 },
  offlineText: { color: '#9b9ba1', fontSize: 13, marginBottom: 12 },
  bookmarkList: { maxHeight: 120, marginBottom: 12 },
  bookmarkRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  bookmarkJump: { flex: 1 },
  bookmarkText: { color: READER_HIGHLIGHT, fontSize: 14, fontWeight: '600' },
  bookmarkRemove: { color: '#FF453A', fontSize: 13 },
  offlineButton: {
    borderWidth: 1,
    borderColor: READER_ACCENT,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    marginBottom: 12,
  },
  offlineButtonText: { color: READER_ACCENT, fontWeight: '600' },
  infoCloseButton: {
    backgroundColor: READER_ACCENT,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  infoCloseText: { color: '#fff', fontWeight: '600' },
  overlayBottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingTop: 10,
    backgroundColor: 'rgba(0,0,0,0.65)',
  },
  bottomRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  barButton: { fontSize: 22 },
  settingsButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  settingsButtonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  settingsBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  settingsSheet: {
    backgroundColor: '#1c1c1e',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: 20,
    maxHeight: '78%',
  },
  settingsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  settingsTitle: { color: '#fff', fontSize: 18, fontWeight: '700' },
  settingsClose: { color: READER_ACCENT, fontSize: 15, fontWeight: '600' },
  settingsGroup: { color: '#9b9ba1', fontSize: 11, fontWeight: '700', marginTop: 16, marginBottom: 6, letterSpacing: 0.5 },
  settingsChips: { flexDirection: 'row', flexWrap: 'wrap' },
  settingsAction: {
    borderWidth: 1,
    borderColor: READER_ACCENT,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    marginBottom: 8,
  },
  settingsActionText: { color: READER_ACCENT, fontWeight: '600' },
  progressTrack: {
    height: 3,
    backgroundColor: 'rgba(255,255,255,0.25)',
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: READER_ACCENT },
  scrubArea: { paddingVertical: 12, marginVertical: -12 },
  scrubLabel: { color: '#FFFFFF', fontSize: 13, fontWeight: '700', textAlign: 'center', marginBottom: 6 },
  hintOverlay: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    zIndex: 50,
  },
  hintTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '700', marginBottom: 16 },
  hintLine: { color: '#D1D1D6', fontSize: 15, lineHeight: 22, marginBottom: 10, textAlign: 'center' },
  hintButton: { marginTop: 20, backgroundColor: READER_ACCENT, borderRadius: 999, paddingHorizontal: 24, paddingVertical: 10 },
  hintButtonText: { color: '#FFFFFF', fontWeight: '700' },
  timeLeft: { color: '#c7c7d1', fontSize: 11, marginTop: 4, marginBottom: 6 },
  dimOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#000',
  },
  brightnessRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  brightnessDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderColor: READER_ACCENT,
    marginRight: 8,
  },
  gridContainer: { flex: 1, backgroundColor: '#000' },
  gridHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  gridTitle: { color: '#fff', fontSize: 18, fontWeight: '700' },
  gridCloseText: { color: READER_ACCENT, fontSize: 15, fontWeight: '600' },
  gridList: { paddingHorizontal: 8, paddingBottom: 24 },
  gridItem: { width: '25%', padding: 6 },
  gridItemActive: { opacity: 0.6 },
  gridThumb: {
    width: '100%',
    aspectRatio: 2 / 3,
    borderRadius: 6,
    backgroundColor: '#1c1c1e',
  },
  gridPageNumber: { color: '#9b9ba1', fontSize: 11, textAlign: 'center', marginTop: 4 },
  nextCard: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    backgroundColor: 'rgba(28,28,30,0.95)',
    borderRadius: 14,
    padding: 10,
  },
  nextCover: { width: 70, aspectRatio: 2 / 3, borderRadius: 6, overflow: 'hidden' },
  nextCoverImage: { width: '100%', height: '100%' },
  nextInfo: { flex: 1, marginLeft: 12, justifyContent: 'center' },
  nextLabel: { color: READER_HIGHLIGHT, fontSize: 11, fontWeight: '700' },
  nextTitle: { color: '#fff', fontSize: 15, fontWeight: '600', marginTop: 2 },
  nextSubtitle: { color: '#c7c7d1', fontSize: 13, fontWeight: '600', marginTop: 2 },
  nextButton: {
    alignSelf: 'flex-start',
    marginTop: 8,
    backgroundColor: READER_ACCENT,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  nextButtonText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  nextCancel: { alignSelf: 'flex-start', marginTop: 6, paddingVertical: 4 },
  nextCancelText: { color: '#8e8e93', fontSize: 13 },
});
