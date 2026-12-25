import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  PanResponder,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '@navigation/types';
import { useAuth } from '@features/auth/AuthContext';
import { getAuthHeader } from '@shared/api/client';
import {
  bookThumbnailUrl,
  getBook,
  getBookPages,
  getReadListsByBookId,
  getSeriesBooks,
  getSeriesById,
  searchBooks,
  updateReadProgress,
} from '@shared/api/komga';
import {
  CharacterCircle,
  CoverImage,
  ErrorState,
  FichaTabOption,
  FichaTabs,
  ScreenBackground,
} from '@shared/components';
import { useTheme } from '@shared/theme';
import { Book, ReadList } from '@shared/types/komga';
import { getComicCoverText } from '@shared/utils/coverCardData';
import { getSeriesText } from '@shared/utils/comicNaming';
import { seriesCoverUri } from '@features/library/coverStore';
import {
  deleteOfflineBook,
  downloadBook,
  formatBytes,
  localPageUri,
} from '@features/offline/offlineStore';
import { useOfflineBook } from '@features/offline/useOfflineBook';
import {
  discardPendingProgress,
  enqueueProgress,
  getPendingProgress,
  PendingProgress,
  waitForProgressSaves,
} from '@features/sync/progressQueue';
import { parseGuideName } from '@features/guides/guideText';
import {
  buildAuthorSearchQuery,
  getFichaHeaderText,
  getGuidePosition,
  getNotableGroups,
  getPrimaryAuthor,
  groupAuthors,
  resolveSwipeBook,
  splitSummary,
} from '@shared/utils/comicDetail';
import { offlineRecordToBook } from './offlineRecord';

type Props = NativeStackScreenProps<RootStackParamList, 'Comic'>;

type ComicTabKey = 'inside' | 'details' | 'guides' | 'similar';

function formatBytesLabel(bytes: number): string {
  return ` · ${formatBytes(bytes)}`;
}

export function ComicScreen({ route, navigation }: Props) {
  const { bookId, guide } = route.params;
  const { api, credentials } = useAuth();
  const { colors, layout, radii, spacing, typography } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const queryClient = useQueryClient();
  const { record, progress: downloadProgress } = useOfflineBook(bookId);
  const [showMenu, setShowMenu] = useState(false);
  const [summaryExpanded, setSummaryExpanded] = useState(false);
  const [selectedTab, setSelectedTab] = useState<ComicTabKey | undefined>(undefined);
  const [localProgress, setLocalProgress] = useState<PendingProgress | undefined>(undefined);
  const [downloading, setDownloading] = useState(false);
  const firstFocus = useRef(true);
  const baseUrl = credentials?.baseUrl ?? '';

  useEffect(() => {
    let active = true;
    setLocalProgress(undefined);
    getPendingProgress(bookId).then(pending => {
      if (active) {
        setLocalProgress(pending);
      }
    });
    return () => {
      active = false;
    };
  }, [bookId]);

  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      let active = true;
      const refresh = async () => {
        await waitForProgressSaves(bookId);
        if (!active) {
          return;
        }
        const pending = await getPendingProgress(bookId);
        if (!active) {
          return;
        }
        setLocalProgress(pending);
        if (api) {
          await queryClient.invalidateQueries({ queryKey: ['book', bookId] });
        }
      };
      refresh().catch(() => undefined);
      return () => {
        active = false;
      };
    }, [api, bookId, queryClient]),
  );

  useEffect(() => {
    setSummaryExpanded(false);
    setSelectedTab(undefined);
  }, [bookId]);

  const bookQuery = useQuery({
    queryKey: ['book', bookId],
    queryFn: () => getBook(api!, bookId),
    enabled: !!api,
    retry: false,
  });

  const effectiveBook: Book | undefined =
    bookQuery.data ?? (record ? offlineRecordToBook(record) : undefined);
  const seriesId = effectiveBook?.seriesId ?? '';

  const seriesQuery = useQuery({
    queryKey: ['series', seriesId],
    queryFn: () => getSeriesById(api!, seriesId),
    enabled: !!api && !!seriesId,
    retry: false,
  });

  const seriesBooksQuery = useQuery({
    queryKey: ['series', seriesId, 'books'],
    queryFn: () => getSeriesBooks(api!, seriesId, 0, 500),
    enabled: !!api && !!seriesId,
    retry: false,
  });

  const guidesQuery = useQuery({
    queryKey: ['book', bookId, 'readlists'],
    queryFn: () => getReadListsByBookId(api!, bookId),
    enabled: !!api,
    retry: false,
  });

  const primaryAuthor = getPrimaryAuthor(effectiveBook);
  const similarQuery = useQuery({
    queryKey: ['book', bookId, 'author', primaryAuthor],
    queryFn: () => searchBooks(api!, buildAuthorSearchQuery(primaryAuthor!), 12),
    enabled: !!api && !!primaryAuthor,
    retry: false,
  });

  const similarBooks = useMemo(
    () => (similarQuery.data?.content ?? []).filter(item => item.id !== bookId),
    [similarQuery.data, bookId],
  );

  const groups = useMemo(() => getNotableGroups(effectiveBook), [effectiveBook]);
  const summary = useMemo(
    () => splitSummary(effectiveBook?.metadata.summary),
    [effectiveBook?.metadata.summary],
  );
  const authors = groupAuthors(effectiveBook);
  const title = effectiveBook?.metadata.title || effectiveBook?.name || route.params.title || '';
  const series = seriesQuery.data;
  const seriesText = series ? getSeriesText(series) : undefined;
  const totalPages =
    effectiveBook?.media?.pagesCount ?? record?.pages.length ?? 0;
  const completed = localProgress
    ? localProgress.completed
    : effectiveBook?.readProgress?.completed === true;
  const currentPage = completed
    ? totalPages
    : localProgress && !localProgress.completed
      ? localProgress.page
      : effectiveBook?.readProgress?.page ?? 0;
  const progressRatio = totalPages > 0 ? Math.min(1, Math.max(0, currentPage / totalPages)) : 0;

  const guides: ReadList[] = guidesQuery.isError ? [] : guidesQuery.data ?? [];
  const currentGuide = guide
    ? guides.find(item => item.id === guide.readListId)
    : undefined;
  const hasInside = groups.characters.length > 0 || groups.issues.length > 0;
  const hasDetails =
    authors.length > 0 ||
    !!summary.edition ||
    !!effectiveBook?.metadata.publisher ||
    !!series;
  const hasGuides = guides.length > 0;
  const hasSimilar = similarBooks.length > 0;

  const tabs: FichaTabOption<ComicTabKey>[] = [
    ...(hasInside ? [{ key: 'inside' as const, label: 'Dentro' }] : []),
    ...(hasDetails ? [{ key: 'details' as const, label: 'Detalles' }] : []),
    ...(hasGuides ? [{ key: 'guides' as const, label: 'Guías' }] : []),
    ...(hasSimilar ? [{ key: 'similar' as const, label: 'Más así' }] : []),
  ];
  const activeTab = tabs.find(tab => tab.key === selectedTab)?.key ?? tabs[0]?.key;

  const seriesBooks = seriesBooksQuery.isError
    ? []
    : seriesBooksQuery.data?.content ?? [];
  const currentSeriesIndex = seriesBooks.findIndex(item => item.id === bookId);
  const previousBook = currentSeriesIndex > 0 ? seriesBooks[currentSeriesIndex - 1] : undefined;
  const nextBook =
    currentSeriesIndex >= 0 && currentSeriesIndex < seriesBooks.length - 1
      ? seriesBooks[currentSeriesIndex + 1]
      : undefined;

  const openSibling = (target: Book | undefined) => {
    if (!target) {
      return;
    }
    const keepGuide = !!guide && !!currentGuide?.bookIds?.includes(target.id);
    navigation.replace('Comic', {
      bookId: target.id,
      title: target.metadata.title || target.name,
      ...(keepGuide ? { guide } : {}),
    });
  };
  const siblingsRef = useRef({ previous: previousBook, next: nextBook, open: openSibling });
  siblingsRef.current = { previous: previousBook, next: nextBook, open: openSibling };
  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_event, gesture) =>
        Math.abs(gesture.dx) > 12 && Math.abs(gesture.dx) > Math.abs(gesture.dy),
      onMoveShouldSetPanResponderCapture: (_event, gesture) =>
        Math.abs(gesture.dx) > 12 && Math.abs(gesture.dx) > Math.abs(gesture.dy),
      onPanResponderRelease: (_event, gesture) => {
        const target = resolveSwipeBook(
          gesture.dx,
          siblingsRef.current.previous,
          siblingsRef.current.next,
        );
        if (target) {
          siblingsRef.current.open(target);
        }
      },
    }),
  ).current;

  const openReader = () => {
    if (!effectiveBook) {
      return;
    }
    navigation.navigate('Reader', {
      bookId: effectiveBook.id,
      title: title || effectiveBook.name,
      seriesId: effectiveBook.seriesId || '',
      ...(guide ? { guide } : {}),
    });
  };

  const toggleRead = async () => {
    if (!effectiveBook) {
      return;
    }
    const nextCompleted = !completed;
    const progress: PendingProgress = {
      page: nextCompleted ? totalPages : 0,
      completed: nextCompleted,
    };
    setLocalProgress(progress);
    let sent = false;
    if (api) {
      try {
        await updateReadProgress(api, bookId, progress);
        await discardPendingProgress(bookId);
        sent = true;
      } catch {
        await enqueueProgress(bookId, progress);
      }
    } else {
      await enqueueProgress(bookId, progress);
    }
    if (sent) {
      await queryClient.invalidateQueries({ queryKey: ['book', bookId] });
      setLocalProgress(undefined);
    }
    if (effectiveBook.seriesId) {
      queryClient.invalidateQueries({ queryKey: ['series', effectiveBook.seriesId] });
      queryClient.invalidateQueries({ queryKey: ['series', effectiveBook.seriesId, 'books'] });
    }
    queryClient.invalidateQueries({ queryKey: ['home'] });
    queryClient.invalidateQueries({ queryKey: ['readlist'] });
    queryClient.invalidateQueries({ queryKey: ['reader', 'next'] });
  };

  const download = async () => {
    if (!api || !credentials || !effectiveBook || downloading) {
      return;
    }
    setDownloading(true);
    try {
      const pages = await getBookPages(api, bookId);
      await downloadBook({
        baseUrl: credentials.baseUrl,
        authHeader: getAuthHeader(credentials),
        bookId,
        seriesId: effectiveBook.seriesId || record?.seriesId || '',
        serverId: credentials.id,
        title: effectiveBook.metadata.title || effectiveBook.name || title,
        seriesTitle:
          effectiveBook.seriesTitle || series?.metadata?.title || record?.seriesTitle,
        number: effectiveBook.metadata.number,
        oneshot: effectiveBook.oneshot === true,
        tags: effectiveBook.metadata.tags ?? [],
        pages,
      });
    } catch (error) {
      Alert.alert(
        'No se pudo descargar',
        error instanceof Error ? error.message : 'Revisa la conexión e inténtalo de nuevo.',
      );
    } finally {
      setDownloading(false);
    }
  };

  const removeDownload = () => {
    Alert.alert('Borrar descarga', `¿Quitar "${title}" del móvil?`, [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Borrar',
        style: 'destructive',
        onPress: async () => {
          await deleteOfflineBook(bookId).catch(error => {
            Alert.alert(
              'No se pudo borrar',
              error instanceof Error ? error.message : 'Inténtalo de nuevo.',
            );
          });
          if (!bookQuery.data) {
            navigation.goBack();
          }
        },
      },
    ]);
  };

  const openSeries = () => {
    if (!series) {
      return;
    }
    navigation.navigate('Series', {
      seriesId: series.id,
      title: seriesText?.name || series.metadata?.title || series.name,
    });
  };

  const shareComic = () => {
    if (!effectiveBook) {
      return;
    }
    const header = getFichaHeaderText(effectiveBook, {
      issueCount: groups.issues.length,
    });
    const message = [header.heading, header.title, summary.story]
      .filter(Boolean)
      .join('\n\n');
    Share.share({ title: header.heading || header.title || title, message }).catch(() => undefined);
  };

  const headerButtons = (
    <View
      style={[
        styles.topBar,
        { paddingHorizontal: layout.screenPadding, paddingTop: insets.top + spacing.sm },
      ]}>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Volver"
        onPress={() => navigation.goBack()}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        style={[
          styles.roundButton,
          {
            width: layout.roundButtonSize,
            height: layout.roundButtonSize,
            borderRadius: layout.roundButtonSize / 2,
            backgroundColor: colors.buttonSecondary,
          },
        ]}>
        <Text style={[typography.headline, { color: colors.text }]}>‹</Text>
      </TouchableOpacity>
      {!!effectiveBook && (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Más opciones del cómic"
          onPress={() => setShowMenu(true)}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={[
            styles.roundButton,
            {
              width: layout.roundButtonSize,
              height: layout.roundButtonSize,
              borderRadius: layout.roundButtonSize / 2,
              backgroundColor: colors.buttonSecondary,
            },
          ]}>
          <Text style={[typography.headline, { color: colors.text }]}>⋯</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  if (!effectiveBook) {
    if (bookQuery.isLoading && api) {
      return (
        <ScreenBackground style={{ paddingTop: insets.top }}>
          {headerButtons}
          <ActivityIndicator style={styles.loader} color={colors.textHighlight} />
        </ScreenBackground>
      );
    }
    if (!api) {
      return (
        <ScreenBackground style={{ paddingTop: insets.top }}>
          {headerButtons}
          <ErrorState
            message="No hay ningún servidor activo."
            onBack={() => navigation.goBack()}
          />
        </ScreenBackground>
      );
    }
    return (
      <ScreenBackground style={{ paddingTop: insets.top }}>
        {headerButtons}
        <ErrorState
          message="No se pudo cargar el cómic. Revisa la conexión con el servidor."
          onRetry={() => bookQuery.refetch()}
          onBack={() => navigation.goBack()}
        />
      </ScreenBackground>
    );
  }

  const headerText = getFichaHeaderText(effectiveBook, {
    issueCount: groups.issues.length,
  });
  const coverUri =
    record && (!api || bookQuery.isError) && record.pages[0]
      ? localPageUri(bookId, record.pages[0])
      : baseUrl
        ? bookThumbnailUrl(baseUrl, bookId)
        : record?.pages[0]
          ? localPageUri(bookId, record.pages[0])
          : '';
  const coverWidth = Math.min(250, Math.max(180, windowWidth * 0.62));
  const coverHeight = coverWidth / (2 / 3);
  const sideWidth = coverWidth * 0.72;
  const sideHeight = sideWidth / (2 / 3);
  const centerLeft = (windowWidth - coverWidth) / 2;
  const primaryLabel = completed
    ? '▶ Leer de nuevo'
    : currentPage > 0
      ? `▶ Seguir por la página ${Math.round(currentPage)}`
      : '▶ Leer';

  const actionDownloadLabel = record
    ? 'Borrar descarga'
    : downloading || downloadProgress
      ? 'Descargando…'
      : 'Descargar';

  return (
    <ScreenBackground>
      {headerButtons}
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + spacing.xxl }}>
        <View
          {...panResponder.panHandlers}
          style={[styles.carousel, { height: coverHeight + spacing.sm }]}>
          {previousBook && (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={`Anterior: ${previousBook.metadata.title || previousBook.name}`}
              onPress={() => openSibling(previousBook)}
              activeOpacity={0.8}
              style={[
                styles.sideCover,
                {
                  left: centerLeft - sideWidth * 0.72,
                  top: (coverHeight - sideHeight) / 2,
                  width: sideWidth,
                  height: sideHeight,
                  borderRadius: layout.coverRadius,
                },
              ]}>
              <CoverImage
                uri={baseUrl ? bookThumbnailUrl(baseUrl, previousBook.id) : ''}
                style={styles.fill}
              />
            </TouchableOpacity>
          )}
          {nextBook && (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={`Siguiente: ${nextBook.metadata.title || nextBook.name}`}
              onPress={() => openSibling(nextBook)}
              activeOpacity={0.8}
              style={[
                styles.sideCover,
                {
                  left: centerLeft + coverWidth - sideWidth * 0.28,
                  top: (coverHeight - sideHeight) / 2,
                  width: sideWidth,
                  height: sideHeight,
                  borderRadius: layout.coverRadius,
                },
              ]}>
              <CoverImage
                uri={baseUrl ? bookThumbnailUrl(baseUrl, nextBook.id) : ''}
                style={styles.fill}
              />
            </TouchableOpacity>
          )}
          <View
            style={[
              styles.centerCover,
              {
                left: centerLeft,
                width: coverWidth,
                height: coverHeight,
                borderRadius: layout.coverRadius,
                backgroundColor: colors.tertiaryBackground,
              },
            ]}>
            <CoverImage uri={coverUri} style={styles.fill} />
            {progressRatio > 0 && (
              <View
                style={[
                  styles.progressTrack,
                  { backgroundColor: colors.coverProgressTrack },
                ]}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${Math.round(progressRatio * 100)}%`,
                      backgroundColor: colors.coverLabelText,
                    },
                  ]}
                />
              </View>
            )}
          </View>
        </View>

        <Text
          accessibilityRole="header"
          style={[
            typography.seriesTitle,
            styles.heading,
            { color: colors.text, marginTop: spacing.lg, paddingHorizontal: layout.screenPadding },
          ]}>
          {headerText.heading}
        </Text>
        {!!headerText.title && (
          <Text
            style={[
              typography.bodyMedium,
              styles.centered,
              { color: colors.text, marginTop: spacing.xs, paddingHorizontal: layout.screenPadding },
            ]}>
            {headerText.title}
          </Text>
        )}
        {!!headerText.meta && (
          <Text
            style={[
              typography.meta,
              styles.centered,
              { color: colors.textSecondary, marginTop: spacing.xs, paddingHorizontal: layout.screenPadding },
            ]}>
            {headerText.meta}
          </Text>
        )}

        {!!summary.story && (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={summaryExpanded ? 'Ocultar parte de la sinopsis' : 'Leer toda la sinopsis'}
            onPress={() => setSummaryExpanded(value => !value)}
            activeOpacity={0.85}
            style={{ paddingHorizontal: layout.screenPadding, marginTop: spacing.md }}>
            <Text
              numberOfLines={summaryExpanded ? undefined : 3}
              style={[typography.body, styles.storyText, { color: colors.text }]}>
              {summary.story}
            </Text>
            <Text
              style={[typography.meta, { color: colors.textHighlight, marginTop: spacing.xs }]}>
              {summaryExpanded ? 'Leer menos' : 'Leer más'}
            </Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={primaryLabel.replace('▶ ', '')}
          onPress={openReader}
          activeOpacity={0.85}
          style={[
            styles.primaryButton,
            {
              marginHorizontal: layout.screenPadding,
              marginTop: spacing.lg,
              height: layout.buttonHeight,
              borderRadius: radii.pill,
              backgroundColor: colors.buttonPrimary,
            },
          ]}>
          <Text style={[typography.button, { color: colors.buttonPrimaryText }]}>
            {primaryLabel}
          </Text>
        </TouchableOpacity>

        <View
          style={[
            styles.actionsRow,
            { paddingHorizontal: layout.screenPadding, marginTop: spacing.lg },
          ]}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={completed ? 'Marcar como no leído' : 'Marcar como leído'}
            onPress={toggleRead}
            activeOpacity={0.8}
            style={styles.actionItem}>
            <Text style={[typography.headline, { color: colors.text }]}>
              {completed ? '↺' : '✓'}
            </Text>
            <Text style={[typography.meta, styles.actionLabel, { color: colors.textSecondary }]}>
              {completed ? 'Marcar no leído' : 'Marcar leído'}
            </Text>
          </TouchableOpacity>
          {(record || api) && (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={record ? 'Borrar descarga' : 'Descargar'}
              disabled={downloading || !!downloadProgress}
              onPress={record ? removeDownload : download}
              activeOpacity={0.8}
              style={styles.actionItem}>
              <Text style={[typography.headline, { color: colors.text }]}>
                {record ? '✓' : '↓'}
              </Text>
              <Text style={[typography.meta, styles.actionLabel, { color: colors.textSecondary }]}>
                {actionDownloadLabel}
              </Text>
            </TouchableOpacity>
          )}
        </View>
        {!!record && (
          <Text
            style={[
              typography.meta,
              styles.centered,
              { color: colors.textSecondary, marginTop: spacing.xs },
            ]}>
            {`Descargado${formatBytesLabel(record.bytes)}`}
          </Text>
        )}

        {tabs.length > 0 && (
          <FichaTabs tabs={tabs} active={activeTab as ComicTabKey} onChange={setSelectedTab} />
        )}

        <View style={{ paddingHorizontal: layout.screenPadding }}>
          {activeTab === 'details' && (
            <View>
              {!!series && (
                <View style={{ marginTop: spacing.lg }}>
                  <Text style={[typography.metaMedium, { color: colors.textSecondary }]}>
                    Serie completa
                  </Text>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={`Ver serie ${seriesText?.name || series.metadata?.title || series.name}`}
                    onPress={openSeries}
                    activeOpacity={0.8}
                    style={[
                      styles.seriesCard,
                      {
                        backgroundColor: colors.floatingSurface,
                        borderRadius: radii.md,
                        marginTop: spacing.sm,
                        padding: spacing.sm,
                      },
                    ]}>
                    <View
                      style={[
                        styles.seriesCover,
                        { borderRadius: layout.coverRadius, backgroundColor: colors.tertiaryBackground },
                      ]}>
                      <CoverImage
                        uri={baseUrl ? seriesCoverUri(baseUrl, series.id) : ''}
                        style={styles.fill}
                      />
                    </View>
                    <View style={[styles.flex, { marginLeft: spacing.md }]}>
                      <Text
                        numberOfLines={2}
                        style={[typography.bodyMedium, { color: colors.text }]}>
                        {seriesText?.name || series.metadata?.title || series.name}
                      </Text>
                      {!!seriesText?.years && (
                        <Text
                          numberOfLines={1}
                          style={[typography.meta, styles.subLine, { color: colors.textSecondary }]}>
                          {seriesText.years}
                        </Text>
                      )}
                      {!!seriesText?.count && (
                        <Text
                          numberOfLines={1}
                          style={[typography.meta, styles.subLine, { color: colors.textSecondary }]}>
                          {seriesText.count}
                        </Text>
                      )}
                    </View>
                    <Text style={[typography.headline, { color: colors.textSecondary }]}>›</Text>
                  </TouchableOpacity>
                </View>
              )}
              {authors.length > 0 && (
                <View style={{ marginTop: spacing.lg }}>
                  <Text style={[typography.metaMedium, { color: colors.textSecondary }]}>
                    Autores
                  </Text>
                  {authors.map(group => (
                    <View
                      key={group.role}
                      style={[styles.authorLine, { marginTop: spacing.xs }]}>
                      {!!group.role && (
                        <Text style={[typography.body, { color: colors.text }]}>
                          {`${group.role}: `}
                        </Text>
                      )}
                      {group.names.map((name, index) => (
                        <React.Fragment key={name}>
                          {index > 0 && (
                            <Text style={[typography.body, { color: colors.text }]}>, </Text>
                          )}
                          <TouchableOpacity
                            accessibilityRole="button"
                            accessibilityLabel={`Ver autor ${name}`}
                            onPress={() => navigation.navigate('Author', { name })}
                            hitSlop={{ top: 6, bottom: 6, left: 2, right: 2 }}>
                            <Text style={[typography.body, { color: colors.text }]}>{name}</Text>
                          </TouchableOpacity>
                        </React.Fragment>
                      ))}
                    </View>
                  ))}
                </View>
              )}
              {(!!summary.edition || !!effectiveBook.metadata.publisher) && (
                <View style={{ marginTop: spacing.lg }}>
                  <Text style={[typography.metaMedium, { color: colors.textSecondary }]}>
                    Edición
                  </Text>
                  {!!effectiveBook.metadata.publisher && (
                    <Text
                      style={[typography.body, { color: colors.text, marginTop: spacing.xs }]}>
                      {effectiveBook.metadata.publisher}
                    </Text>
                  )}
                  {!!summary.edition && (
                    <Text
                      style={[typography.body, { color: colors.text, marginTop: spacing.xs }]}>
                      {summary.edition}
                    </Text>
                  )}
                </View>
              )}
            </View>
          )}

          {activeTab === 'guides' && (
            <View style={{ marginTop: spacing.sm }}>
              {guides.map((item, index) => {
                const parsed = parseGuideName(item.name);
                const position = getGuidePosition(item, bookId);
                const subtitle = [
                  parsed.type,
                  position ? `${position.position} de ${position.total}` : undefined,
                ]
                  .filter(Boolean)
                  .join(' · ');
                const cover = baseUrl
                  ? bookThumbnailUrl(baseUrl, item.bookIds?.[0] ?? bookId)
                  : '';
                return (
                  <TouchableOpacity
                    key={item.id ?? `${item.name}-${index}`}
                    accessibilityRole="button"
                    accessibilityLabel={[parsed.name || item.name, subtitle].filter(Boolean).join(', ')}
                    onPress={() =>
                      navigation.navigate('Guide', { readListId: item.id, title: item.name })
                    }
                    activeOpacity={0.8}
                    style={[
                      styles.guideRow,
                      {
                        paddingVertical: spacing.sm,
                        borderBottomColor: colors.line,
                      },
                    ]}>
                    <View
                      style={[
                        styles.rowCover,
                        { borderRadius: layout.coverRadius, backgroundColor: colors.tertiaryBackground },
                      ]}>
                      <CoverImage uri={cover} style={styles.fill} />
                    </View>
                    <View style={[styles.flex, { marginLeft: spacing.md }]}>
                      <Text
                        numberOfLines={1}
                        style={[
                          typography.bodyMedium,
                          styles.uppercase,
                          { color: colors.text },
                        ]}>
                        {parsed.name || item.name}
                      </Text>
                      {!!subtitle && (
                        <Text
                          numberOfLines={1}
                          style={[typography.meta, styles.subLine, { color: colors.textSecondary }]}>
                          {subtitle}
                        </Text>
                      )}
                    </View>
                    <Text style={[typography.headline, { color: colors.textSecondary }]}>›</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {activeTab === 'similar' && (
            <View style={{ marginTop: spacing.sm }}>
              {similarBooks.map(item => {
                const text = getComicCoverText(item);
                const rowTitle = text.title || item.metadata?.title || item.name;
                const subtitle = [text.meta, text.detail].filter(Boolean).join(' · ');
                return (
                  <TouchableOpacity
                    key={item.id}
                    accessibilityRole="button"
                    accessibilityLabel={[rowTitle, subtitle].filter(Boolean).join(', ')}
                    onPress={() =>
                      navigation.push('Comic', {
                        bookId: item.id,
                        title: item.metadata?.title || item.name,
                      })
                    }
                    activeOpacity={0.8}
                    style={[
                      styles.guideRow,
                      {
                        paddingVertical: spacing.sm,
                        borderBottomColor: colors.line,
                      },
                    ]}>
                    <View
                      style={[
                        styles.rowCover,
                        { borderRadius: layout.coverRadius, backgroundColor: colors.tertiaryBackground },
                      ]}>
                      <CoverImage
                        uri={baseUrl ? bookThumbnailUrl(baseUrl, item.id) : ''}
                        style={styles.fill}
                      />
                    </View>
                    <View style={[styles.flex, { marginLeft: spacing.md }]}>
                      <Text
                        numberOfLines={1}
                        style={[typography.bodyMedium, { color: colors.text }]}>
                        {rowTitle}
                      </Text>
                      {!!subtitle && (
                        <Text
                          numberOfLines={1}
                          style={[typography.meta, styles.subLine, { color: colors.textSecondary }]}>
                          {subtitle}
                        </Text>
                      )}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {activeTab === 'inside' && (
            <View>
              {groups.characters.length > 0 && (
                <View style={{ marginTop: spacing.lg }}>
                  <Text style={[typography.metaMedium, { color: colors.textSecondary }]}>
                    Salen
                  </Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ paddingTop: spacing.sm }}>
                    {groups.characters.map((entity, index) => (
                      <View
                        key={`${entity.kind}-${entity.name}-${index}`}
                        style={{ marginRight: spacing.lg }}>
                        <CharacterCircle
                          name={entity.name}
                          size={layout.characterSmallSize}
                          showName
                          onPress={() =>
                            navigation.navigate('Character', {
                              name: entity.name,
                              kind: entity.kind,
                            })
                          }
                          accessibilityLabel={`Ver personaje ${entity.name}`}
                        />
                      </View>
                    ))}
                  </ScrollView>
                </View>
              )}
              {groups.issues.length > 0 && (
                <View style={{ marginTop: spacing.lg }}>
                  <Text style={[typography.metaMedium, { color: colors.textSecondary }]}>
                    Números americanos
                  </Text>
                  {groups.issues.map((entity, index) => (
                    <View
                      key={`${entity.name}-${index}`}
                      style={[
                        styles.issueRow,
                        { paddingVertical: spacing.sm, borderBottomColor: colors.line },
                      ]}>
                      <Text style={[typography.body, { color: colors.text }]}>{entity.name}</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          )}
        </View>
      </ScrollView>

      <Modal visible={showMenu} transparent animationType="fade" onRequestClose={() => setShowMenu(false)}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Cerrar menú"
          style={[styles.menuBackdrop, { backgroundColor: colors.overlay }]}
          activeOpacity={1}
          onPress={() => setShowMenu(false)}>
          <TouchableOpacity
            accessibilityRole="button"
            activeOpacity={1}
            style={[
              styles.menuSheet,
              { backgroundColor: colors.floatingSurface, borderRadius: radii.lg, padding: spacing.lg },
            ]}>
            <Text style={[typography.headline, { color: colors.text, marginBottom: spacing.sm }]}>
              Opciones del cómic
            </Text>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => {
                setShowMenu(false);
                shareComic();
              }}
              style={[styles.menuRow, { borderTopColor: colors.line }]}>
              <Text style={[typography.body, { color: colors.text }]}>Compartir</Text>
            </TouchableOpacity>
            {!!series && (
              <TouchableOpacity
                accessibilityRole="button"
                onPress={() => {
                  setShowMenu(false);
                  openSeries();
                }}
                style={[styles.menuRow, { borderTopColor: colors.line }]}>
                <Text style={[typography.body, { color: colors.text }]}>Ver serie</Text>
              </TouchableOpacity>
            )}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  loader: { marginTop: 60 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 8,
  },
  roundButton: { alignItems: 'center', justifyContent: 'center' },
  fill: { width: '100%', height: '100%' },
  carousel: { width: '100%', position: 'relative' },
  sideCover: { position: 'absolute', opacity: 0.42, overflow: 'hidden' },
  centerCover: { position: 'absolute', top: 0, overflow: 'hidden' },
  storyText: { lineHeight: 20 },
  subLine: { marginTop: 2 },
  progressTrack: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 5 },
  progressFill: { height: '100%' },
  heading: { textAlign: 'center', textTransform: 'uppercase' },
  centered: { textAlign: 'center' },
  primaryButton: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  actionsRow: { flexDirection: 'row', justifyContent: 'center' },
  actionItem: { alignItems: 'center', justifyContent: 'center', marginHorizontal: 18 },
  actionLabel: { marginTop: 4, textAlign: 'center' },
  flex: { flex: 1 },
  authorLine: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  seriesCard: { flexDirection: 'row', alignItems: 'center' },
  seriesCover: { width: 56, aspectRatio: 2 / 3, overflow: 'hidden' },
  guideRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowCover: { width: 52, aspectRatio: 2 / 3, overflow: 'hidden' },
  uppercase: { textTransform: 'uppercase' },
  issueRow: { borderBottomWidth: StyleSheet.hairlineWidth },
  menuBackdrop: { flex: 1, justifyContent: 'flex-end', padding: 16 },
  menuSheet: {},
  menuRow: { paddingVertical: 14, borderTopWidth: StyleSheet.hairlineWidth },
});
