import React, { useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery } from '@tanstack/react-query';
import {
  ActivityIndicator,
  Alert,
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
import { getAuthHeader } from '@shared/api/client';
import {
  bookPageThumbnailUrl,
  bookPageUrl,
  bookThumbnailUrl,
  getBook,
  getBookPages,
  getLibraries,
  getSeriesById,
} from '@shared/api/komga';
import { CoverImage } from '@shared/components';
import { BookPage } from '@shared/types/komga';
import {
  deleteOfflineBook,
  downloadBook,
  extensionFor,
  localPagePath,
  localPageUri,
} from '@features/offline/offlineStore';
import { syncSeriesAutoDownloads } from '@features/offline/autoDownload';
import { clearOpenBookId, setOpenBookId } from '@features/offline/openBook';
import { useOfflineBook } from '@features/offline/useOfflineBook';
import { savePageToGallery } from '@features/offline/gallery';
import { PagedReader, PagedReaderRef } from './components/PagedReader';
import { WebtoonReader, WebtoonReaderRef } from './components/WebtoonReader';
import { ReaderTopBar } from './components/ReaderTopBar';
import { ReaderBottomBar } from './components/ReaderBottomBar';
import { PageGridSheet } from './components/PageGridSheet';
import { MoreSheet } from './components/MoreSheet';
import { SettingsSheet } from './components/SettingsSheet';
import { useReaderProgress } from './hooks/useReaderProgress';
import { getNextBook, nextReaderParams } from './nextBook';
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
import { getTapZones, setTapZones as saveTapZones, TapZones } from './tapZones';
import { Bookmark, getBookmarks, removeBookmark, toggleBookmark } from './bookmarks';
import { cachedPagePath, prefetchPages } from './pagePrefetch';
import {
  buildReadingGroups,
  findSlotGroupIndex,
  getReadingGroupPageLabel,
  resolveDoublePage,
} from './pageGroups';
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

import { READER_ACCENT, READER_DIM_LEVELS, READER_HIGHLIGHT } from './readerTheme';

type Props = NativeStackScreenProps<RootStackParamList, 'Reader'>;
type ReaderMode = 'paged' | 'webtoon';

export function ReaderScreen({ route, navigation }: Props) {
  const { bookId, title, seriesId, guide } = route.params;
  const { api, credentials } = useAuth();
  const insets = useSafeAreaInsets();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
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
  const [pagedGroup, setPagedGroup] = useState<{ index: number; count: number } | null>(null);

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

  const pages: BookPage[] = useMemo(
    () => pagesQuery.data ?? record?.pages ?? [],
    [pagesQuery.data, record?.pages],
  );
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

  const doublePage = resolveDoublePage(pageLayout, screenWidth, screenHeight);
  const readingGroups = useMemo(
    () => buildReadingGroups(pages, doublePage, splitSpreads, rtl),
    [pages, doublePage, splitSpreads, rtl],
  );

  const isAtEnd = pages.length > 0 && (activePageIndex ?? initialIndex) === pages.length - 1;
  const nextBookQuery = useQuery({
    queryKey: [
      'reader',
      'next',
      bookId,
      guide ? `guide:${guide.readListId}` : `series:${seriesId}`,
    ],
    queryFn: () => getNextBook({ api: api!, bookId, seriesId, guide }),
    enabled: !!api && isAtEnd,
    retry: false,
    gcTime: 0,
    staleTime: 0,
  });
  const nextBook = isAtEnd ? nextBookQuery.data : undefined;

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
      navigation.replace('Reader', nextReaderParams(nextBook, guide));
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
  const currentGroupIndex = findSlotGroupIndex(readingGroups, activeIndex);
  const pageLabel =
    readerMode === 'paged'
      ? getReadingGroupPageLabel(readingGroups, activeIndex, pages.length)
      : pages.length > 0
        ? `${activeIndex + 1} / ${pages.length}`
        : '0 / 0';
  const activeGroupIndex =
    readerMode === 'paged' && pagedGroup && pagedGroup.count === readingGroups.length
      ? pagedGroup.index
      : currentGroupIndex;
  const canPrevious = readerMode === 'paged' ? activeGroupIndex > 0 : activeIndex > 0;
  const canNext =
    readerMode === 'paged'
      ? activeGroupIndex < readingGroups.length - 1
      : activeIndex < pages.length - 1;
  const bookTitle = bookQuery.data?.metadata.title || title;
  const nextBookText = nextBook
    ? getComicText(nextBook, {
        series: nextBook.seriesId === seriesId ? seriesQuery.data : undefined,
      })
    : undefined;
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

  const goToPage = (pageIndex: number) => {
    if (readerMode === 'paged') {
      pagedRef.current?.goToPage(pageIndex);
    } else {
      webtoonRef.current?.goToPage(pageIndex);
    }
  };

  const goToAdjacentPage = (step: 1 | -1) => {
    if (readerMode === 'paged') {
      pagedRef.current?.turnPage(step);
      return;
    }
    const target = Math.min(pages.length - 1, Math.max(0, activeIndex + step));
    if (target !== activeIndex) {
      webtoonRef.current?.goToPage(target);
    }
  };

  const toggleFitMode = () => {
    const next: FitMode = fitMode === 'contain' ? 'cover' : 'contain';
    setFitModeState(next);
    setFitMode(next);
  };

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

  const getPageThumbnailSource = (page: BookPage): PageSource => {
    if (record) {
      return { uri: localPageUri(bookId, page) };
    }
    return {
      uri: bookPageThumbnailUrl(credentials.baseUrl, bookId, page.number),
      headers: { Authorization: authHeader },
    };
  };

  const getThumbnailSourceAt = (pageIndex: number): PageSource | null => {
    const page = pages[pageIndex];
    return page ? getPageThumbnailSource(page) : null;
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
          onGroupPositionChange={(index, count) =>
            setPagedGroup(previous =>
              previous && previous.index === index && previous.count === count
                ? previous
                : { index, count },
            )
          }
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

      {READER_DIM_LEVELS[dimIndex] > 0 && (
        <View
          pointerEvents="none"
          style={[styles.dimOverlay, { opacity: READER_DIM_LEVELS[dimIndex] }]}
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
              onPress={() => navigation.replace('Reader', nextReaderParams(nextBook, guide))}>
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
          <ReaderTopBar
            title={title}
            topInset={insets.top}
            leftInset={insets.left}
            rightInset={insets.right}
            showFitMode={readerMode === 'paged'}
            fitMode={fitMode}
            onBack={() => navigation.goBack()}
            onToggleFitMode={toggleFitMode}
            onMore={() => setShowInfo(true)}
          />
          <ReaderBottomBar
            pageCount={pages.length}
            activeIndex={activeIndex}
            pageLabel={pageLabel}
            timeLeftLabel={timeLeftLabel}
            rtl={rtl}
            canPrevious={canPrevious}
            canNext={canNext}
            bottomInset={insets.bottom}
            leftInset={insets.left}
            rightInset={insets.right}
            getThumbnailSource={getThumbnailSourceAt}
            onJumpToPage={goToPage}
            onPrevious={() => goToAdjacentPage(-1)}
            onNext={() => goToAdjacentPage(1)}
            onOpenPageGrid={() => setShowPageGrid(true)}
          />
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

      <MoreSheet
        visible={showInfo}
        onClose={() => setShowInfo(false)}
        bookTitle={bookTitle}
        book={bookQuery.data}
        pageCount={pages.length}
        activeIndex={activeIndex}
        isBookmarked={isBookmarked}
        bookmarks={bookmarks}
        downloadProgress={progress}
        offlineBytes={record?.bytes}
        canDownload={!!pagesQuery.data}
        saving={saving}
        bottomInset={insets.bottom}
        leftInset={insets.left}
        rightInset={insets.right}
        onToggleBookmark={onToggleBookmark}
        onOpenSettings={() => {
          setShowInfo(false);
          setShowSettings(true);
        }}
        onJumpToPage={pageIndex => {
          setShowInfo(false);
          goToPage(pageIndex);
        }}
        onRemoveBookmark={onRemoveBookmark}
        onRemoveDownload={removeDownload}
        onDownload={startDownload}
        onSavePage={savePage}
      />

      <SettingsSheet
        visible={showSettings}
        onClose={() => setShowSettings(false)}
        readerMode={readerMode}
        onChangeReaderMode={setReaderMode}
        rtl={rtl}
        onChangeRtl={setRtl}
        tapZones={tapZones}
        onChangeTapZones={selectTapZones}
        pageLayout={pageLayout}
        onChangePageLayout={setPageLayout}
        splitSpreads={splitSpreads}
        onToggleSplitSpreads={() => {
          setSplitSpreadsState(value => !value);
          setSplitSpreads(!splitSpreads);
        }}
        fitMode={fitMode}
        onChangeFitMode={next => {
          setFitModeState(next);
          setFitMode(next);
        }}
        background={background}
        onChangeBackground={selectBackground}
        dimIndex={dimIndex}
        onChangeDimIndex={setDimIndex}
        incognito={incognito}
        onToggleIncognito={() => setIncognito(value => !value)}
        libraryId={libraryId}
        presetStatus={presetStatus}
        onSaveSeries={() => saveForScope('series')}
        onSaveLibrary={() => saveForScope('library')}
        onRemoveSeriesPreset={removeSeriesPreset}
      />

      <PageGridSheet
        visible={showPageGrid}
        onClose={() => setShowPageGrid(false)}
        pages={pages}
        activeIndex={activeIndex}
        topInset={insets.top}
        leftInset={insets.left}
        rightInset={insets.right}
        getThumbnailSource={getPageThumbnailSource}
        onSelectPage={index => {
          setShowPageGrid(false);
          goToPage(index);
        }}
      />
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
  dimOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#000',
  },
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
