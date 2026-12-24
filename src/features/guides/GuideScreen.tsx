import React, { useCallback, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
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
  bookThumbnailUrl,
  getAllReadListBooks,
  getBookPages,
} from '@shared/api/komga';
import { CoverImage, EmptyState, ErrorState, ScreenBackground } from '@shared/components';
import { useTheme } from '@shared/theme';
import { Book } from '@shared/types/komga';
import {
  downloadBook,
  getOfflineRecords,
  markDownloadManual,
} from '@features/offline/offlineStore';
import { useOfflineRecords } from '@features/offline/useOfflineBook';
import { flushPendingProgress } from '@features/sync/progressQueue';
import {
  buildGuideRows,
  getFirstUnreadPosition,
  getGuideBookSubtitle,
  getGuideHeroCoverLayout,
  getGuideProgressRatio,
  getGuideReadCount,
  GuideBookRow,
  parseGuideName,
} from './guideText';

type Props = NativeStackScreenProps<RootStackParamList, 'Guide'>;

const MAX_HERO_COVERS = 3;

interface BookRowProps {
  row: GuideBookRow;
  baseUrl: string;
  downloaded: boolean;
  downloading: boolean;
  onPress: () => void;
  onDownload: () => void;
}

function GuideBookRowItem({
  row,
  baseUrl,
  downloaded,
  downloading,
  onPress,
  onDownload,
}: BookRowProps) {
  const { colors, layout, spacing, typography } = useTheme();
  const title = row.book.metadata.title || row.book.name;
  const subtitle = getGuideBookSubtitle(row.book);
  const accessibilityLabel = [String(row.position), title, subtitle].filter(Boolean).join(', ');

  return (
    <View
      style={[
        styles.bookRow,
        { paddingHorizontal: layout.screenPadding, borderBottomColor: colors.line },
      ]}>
      <Text style={[typography.metaStrong, styles.position, { color: colors.textSecondary }]}>
        {row.position}
      </Text>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        activeOpacity={0.75}
        onPress={onPress}
        style={styles.bookMain}>
        <View
          style={[
            styles.bookCover,
            { borderRadius: layout.coverRadius, backgroundColor: colors.tertiaryBackground },
          ]}>
          <CoverImage
            uri={bookThumbnailUrl(baseUrl, row.book.id)}
            style={styles.coverFill}
          />
        </View>
        <View style={[styles.bookInfo, { marginLeft: spacing.md }]}>
          <Text numberOfLines={2} style={[typography.bodyStrong, { color: colors.text }]}>
            {title}
          </Text>
          {!!subtitle && (
            <Text
              numberOfLines={1}
              style={[typography.meta, styles.secondaryLine, { color: colors.textSecondary }]}>
              {subtitle}
            </Text>
          )}
        </View>
      </TouchableOpacity>
      {downloaded ? (
        <View accessibilityLabel={`${title} ya descargado`} style={styles.downloadState}>
          <Text style={[typography.bodyStrong, { color: colors.success }]}>✓</Text>
        </View>
      ) : (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={`Descargar ${title}`}
          disabled={downloading}
          onPress={onDownload}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          style={styles.downloadState}>
          <Text style={[typography.bodyStrong, { color: colors.textSecondary }]}>
            {downloading ? '…' : '↓'}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

export function GuideScreen({ route, navigation }: Props) {
  const { readListId, title } = route.params;
  const { api, credentials } = useAuth();
  const { colors, layout, spacing, radii, typography } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const queryClient = useQueryClient();
  const records = useOfflineRecords();
  const [readExpanded, setReadExpanded] = useState(false);
  const [downloadState, setDownloadState] = useState<{ done: number; total: number } | null>(null);
  const [activeDownloadIds, setActiveDownloadIds] = useState<string[]>([]);
  const activeDownloadsRef = useRef(new Set<string>());
  const downloadGuideBusyRef = useRef(false);
  const firstFocus = useRef(true);
  const baseUrl = credentials?.baseUrl ?? '';

  const markActiveDownloads = (ids: string[], active: boolean) => {
    for (const id of ids) {
      if (active) {
        activeDownloadsRef.current.add(id);
      } else {
        activeDownloadsRef.current.delete(id);
      }
    }
    setActiveDownloadIds([...activeDownloadsRef.current]);
  };

  const booksQuery = useQuery({
    queryKey: ['readlist', readListId, 'books'],
    queryFn: () => getAllReadListBooks(api!, readListId),
    enabled: !!api,
    retry: false,
  });

  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      let active = true;
      const refresh = async () => {
        if (api) {
          await flushPendingProgress(api);
        }
        if (active) {
          queryClient.invalidateQueries({ queryKey: ['readlist', readListId] });
          queryClient.invalidateQueries({ queryKey: ['readlists'] });
          queryClient.invalidateQueries({ queryKey: ['reader', 'next'] });
        }
      };
      refresh().catch(() => undefined);
      return () => {
        active = false;
      };
    }, [api, queryClient, readListId]),
  );

  const books = useMemo(() => booksQuery.data ?? [], [booksQuery.data]);
  const parsed = parseGuideName(title);
  const readCount = getGuideReadCount(books);
  const totalCount = books.length;
  const firstUnreadPosition = getFirstUnreadPosition(books);
  const progressRatio = getGuideProgressRatio(books);
  const rows = useMemo(() => buildGuideRows(books, readExpanded), [books, readExpanded]);
  const downloadedIds = useMemo(() => new Set(records.map(record => record.bookId)), [records]);

  const openBook = (book: Book) => {
    navigation.navigate('Reader', {
      bookId: book.id,
      title: book.metadata.title || book.name,
      seriesId: book.seriesId,
      guide: { readListId, title },
    });
  };

  const openComic = (book: Book) => {
    navigation.navigate('Comic', {
      bookId: book.id,
      title: book.metadata.title || book.name,
      guide: { readListId, title },
    });
  };

  const downloadOne = async (book: Book) => {
    if (!api || !credentials || activeDownloadsRef.current.has(book.id)) {
      return;
    }
    markActiveDownloads([book.id], true);
    try {
      const pages = await getBookPages(api, book.id);
      await downloadBook({
        baseUrl: credentials.baseUrl,
        authHeader: getAuthHeader(credentials),
        bookId: book.id,
        seriesId: book.seriesId,
        serverId: credentials.id,
        title: book.metadata.title || book.name,
        seriesTitle: book.seriesTitle,
        number: book.metadata.number,
        oneshot: book.oneshot === true,
        tags: book.metadata.tags ?? [],
        pages,
      });
    } catch (error) {
      Alert.alert(
        'No se pudo descargar',
        error instanceof Error ? error.message : 'Revisa la conexión e inténtalo de nuevo.',
      );
    } finally {
      markActiveDownloads([book.id], false);
    }
  };

  const downloadGuide = async (pending: Book[]) => {
    if (!api || !credentials) {
      downloadGuideBusyRef.current = false;
      return;
    }
    const ids = pending.map(book => book.id);
    downloadGuideBusyRef.current = true;
    markActiveDownloads(ids, true);
    const authHeader = getAuthHeader(credentials);
    setDownloadState({ done: 0, total: pending.length });
    try {
      const existing = await getOfflineRecords();
      for (const record of existing) {
        if (
          record.autoDownloaded &&
          record.serverId === credentials.id &&
          books.some(book => book.id === record.bookId)
        ) {
          await markDownloadManual(record.bookId).catch(() => undefined);
        }
      }
      for (let index = 0; index < pending.length; index++) {
        const book = pending[index];
        const pages = await getBookPages(api, book.id);
        await downloadBook({
          baseUrl: credentials.baseUrl,
          authHeader,
          bookId: book.id,
          seriesId: book.seriesId,
          serverId: credentials.id,
          title: book.metadata.title || book.name,
          seriesTitle: book.seriesTitle,
          number: book.metadata.number,
          oneshot: book.oneshot === true,
          tags: book.metadata.tags ?? [],
          pages,
        });
        markActiveDownloads([book.id], false);
        setDownloadState({ done: index + 1, total: pending.length });
      }
    } catch (error) {
      Alert.alert(
        'Descarga interrumpida',
        error instanceof Error ? error.message : 'Revisa la conexión e inténtalo de nuevo.',
      );
    } finally {
      markActiveDownloads(ids, false);
      setDownloadState(null);
      downloadGuideBusyRef.current = false;
    }
  };

  const onDownloadGuidePress = () => {
    if (downloadGuideBusyRef.current || downloadState || totalCount === 0) {
      return;
    }
    downloadGuideBusyRef.current = true;
    const downloaded = new Set(records.map(record => record.bookId));
    const pending = books.filter(
      book => !downloaded.has(book.id) && !activeDownloadsRef.current.has(book.id),
    );
    if (pending.length === 0) {
      downloadGuideBusyRef.current = false;
      Alert.alert(
        'Guía descargada',
        'Todos los cómics de esta guía ya están descargados o en cola.',
      );
      return;
    }
    const missing = totalCount - pending.length;
    const detail =
      missing > 0
        ? `La guía tiene ${totalCount} cómics: ${missing} ya están descargados o en cola y se descargarán ${pending.length}.`
        : `Se van a descargar ${totalCount} ${totalCount === 1 ? 'cómic' : 'cómics'} de esta guía.`;
    Alert.alert(
      'Descargar guía',
      `${detail} Se guardarán en el móvil para leer sin conexión.`,
      [
        {
          text: 'Cancelar',
          style: 'cancel',
          onPress: () => {
            downloadGuideBusyRef.current = false;
          },
        },
        { text: 'Descargar', onPress: () => downloadGuide(pending) },
      ],
      {
        cancelable: true,
        onDismiss: () => {
          downloadGuideBusyRef.current = false;
        },
      },
    );
  };

  const backButton = (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel="Volver"
      onPress={() => navigation.goBack()}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      style={[
        styles.backFloating,
        {
          width: layout.roundButtonSize,
          height: layout.roundButtonSize,
          borderRadius: layout.roundButtonSize / 2,
          backgroundColor: colors.buttonSecondary,
        },
      ]}>
      <Text style={[typography.headline, { color: colors.text }]}>‹</Text>
    </TouchableOpacity>
  );

  if (!api) {
    return (
      <ScreenBackground style={{ paddingTop: insets.top }}>
        <View style={[styles.simpleHeader, { paddingHorizontal: layout.screenPadding }]}>
          {backButton}
        </View>
        <ErrorState
          message="No hay ningún servidor activo."
          onBack={() => navigation.goBack()}
        />
      </ScreenBackground>
    );
  }

  if (booksQuery.isLoading && !booksQuery.data) {
    return (
      <ScreenBackground style={{ paddingTop: insets.top }}>
        <View style={[styles.simpleHeader, { paddingHorizontal: layout.screenPadding }]}>
          {backButton}
        </View>
        <ActivityIndicator style={styles.loader} color={colors.textHighlight} />
      </ScreenBackground>
    );
  }

  if (booksQuery.isError && !booksQuery.data) {
    return (
      <ScreenBackground style={{ paddingTop: insets.top }}>
        <View style={[styles.simpleHeader, { paddingHorizontal: layout.screenPadding }]}>
          {backButton}
        </View>
        <ErrorState
          message="No se pudo cargar la guía. Revisa la conexión con el servidor."
          onRetry={() => booksQuery.refetch()}
          onBack={() => navigation.goBack()}
        />
      </ScreenBackground>
    );
  }

  const heroCovers = books.slice(0, MAX_HERO_COVERS);
  const heroLayout = getGuideHeroCoverLayout(heroCovers.length);
  const heroCoverWidth = Math.min(180, windowWidth * 0.42);
  const heroCoverHeight = heroCoverWidth / (2 / 3);
  const heroHeight = Math.min(210, heroCoverHeight * 0.82);

  const header = (
    <View>
      {heroCovers.length > 0 && (
        <View style={[styles.hero, { height: heroHeight }]}>
          {heroCovers.map((book, index) => {
            const slot = heroLayout[index] ?? { position: 0, tilt: '0deg' };
            return (
              <View
                key={book.id}
                style={[
                  styles.heroCover,
                  {
                    width: heroCoverWidth,
                    height: heroCoverHeight,
                    left:
                      windowWidth / 2 - heroCoverWidth / 2 + slot.position * heroCoverWidth,
                    transform: [{ rotate: slot.tilt }],
                    borderRadius: layout.guideRadius,
                    backgroundColor: colors.tertiaryBackground,
                  },
                ]}>
                <CoverImage
                  uri={bookThumbnailUrl(baseUrl, book.id)}
                  style={styles.coverFill}
                />
              </View>
            );
          })}
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              {
                backgroundImage: `linear-gradient(180deg, transparent 38%, ${colors.background} 100%)`,
              },
            ]}
          />
          <View style={styles.backOverlay}>{backButton}</View>
        </View>
      )}
      {heroCovers.length === 0 && (
        <View style={[styles.simpleHeader, { paddingHorizontal: layout.screenPadding }]}>
          {backButton}
        </View>
      )}

      <Text
        accessibilityRole="header"
        numberOfLines={3}
        style={[
          typography.title,
          styles.title,
          {
            color: colors.text,
            paddingHorizontal: layout.screenPadding,
            marginTop: heroCovers.length > 0 ? spacing.xs : spacing.lg,
          },
        ]}>
        {parsed.name || title}
      </Text>
      <Text
        style={[
          typography.body,
          styles.subtitle,
          { color: colors.textSecondary, paddingHorizontal: layout.screenPadding, marginTop: spacing.xs },
        ]}>
        {[parsed.type, `${readCount} de ${totalCount} leídos`].filter(Boolean).join(' · ')}
      </Text>

      <View
        style={[
          styles.actions,
          { paddingHorizontal: layout.screenPadding, marginTop: spacing.lg },
        ]}>
        {firstUnreadPosition !== undefined && (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={`Seguir por el ${firstUnreadPosition}`}
            onPress={() => openBook(books[firstUnreadPosition - 1])}
            activeOpacity={0.8}
            style={[
              styles.actionButton,
              {
                height: layout.buttonHeight,
                borderRadius: radii.pill,
                backgroundColor: colors.buttonContrast,
                marginRight: spacing.sm,
              },
            ]}>
            <Text style={[typography.button, { color: colors.buttonContrastText }]}>
              {`▶ Seguir por el ${firstUnreadPosition}`}
            </Text>
          </TouchableOpacity>
        )}
        {totalCount > 0 && (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Descargar guía"
            disabled={!!downloadState}
            onPress={onDownloadGuidePress}
            activeOpacity={0.8}
            style={[
              styles.actionButton,
              {
                height: layout.buttonHeight,
                borderRadius: radii.pill,
                backgroundColor: colors.buttonSecondary,
              },
              downloadState && styles.actionDisabled,
            ]}>
            <Text style={[typography.button, { color: colors.text }]}>↓ Descargar</Text>
          </TouchableOpacity>
        )}
      </View>
      {!!downloadState && (
        <Text
          style={[
            typography.footnote,
            { color: colors.textSecondary, paddingHorizontal: layout.screenPadding, marginTop: spacing.sm },
          ]}>
          Descargando {downloadState.done}/{downloadState.total}…
        </Text>
      )}

      {totalCount > 0 && (
        <View
          style={[
            styles.progressTrack,
            {
              backgroundColor: colors.surfaceMuted,
              marginHorizontal: layout.screenPadding,
              marginTop: spacing.lg,
              borderRadius: radii.sm,
            },
          ]}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${Math.round((progressRatio ?? 0) * 100)}%`,
                backgroundColor: colors.buttonContrast,
              },
            ]}
          />
        </View>
      )}
    </View>
  );

  return (
    <ScreenBackground style={{ paddingTop: insets.top }}>
      <FlatList
        data={rows}
        keyExtractor={item => (item.type === 'readGroup' ? 'read-group' : `book-${item.book.id}`)}
        contentContainerStyle={{ paddingBottom: insets.bottom + spacing.xxl }}
        ListHeaderComponent={header}
        refreshControl={
          <RefreshControl
            refreshing={booksQuery.isRefetching && !booksQuery.isLoading}
            onRefresh={() => {
                booksQuery.refetch();
              }}
            tintColor={colors.textHighlight}
          />
        }
        ListEmptyComponent={
          <View style={{ paddingHorizontal: layout.screenPadding }}>
            <EmptyState message="Esta guía no tiene cómics." />
          </View>
        }
        renderItem={({ item }) => {
          if (item.type === 'readGroup') {
            const count = item.readCount;
            return (
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={`${item.expanded ? 'Ocultar' : 'Mostrar'} ${count} ${count === 1 ? 'leído' : 'leídos'}`}
                onPress={() => setReadExpanded(value => !value)}
                style={[
                  styles.readGroupRow,
                  {
                    paddingHorizontal: layout.screenPadding,
                    borderBottomColor: colors.line,
                  },
                ]}>
                <Text style={[typography.bodyStrong, { color: colors.text, marginRight: spacing.sm }]}>
                  ✓
                </Text>
                <Text style={[typography.body, styles.flex, { color: colors.text }]}>
                  {`${count} ${count === 1 ? 'leído' : 'leídos'}`}
                </Text>
                <Text style={[typography.headline, { color: colors.textSecondary }]}>
                  {item.expanded ? '⌄' : '›'}
                </Text>
              </TouchableOpacity>
            );
          }
          return (
            <GuideBookRowItem
              row={item}
              baseUrl={baseUrl}
              downloaded={downloadedIds.has(item.book.id)}
              downloading={activeDownloadIds.includes(item.book.id)}
              onPress={() => openComic(item.book)}
              onDownload={() => downloadOne(item.book)}
            />
          );
        }}
      />
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  simpleHeader: { paddingTop: 8, paddingBottom: 8, flexDirection: 'row', alignItems: 'center' },
  backFloating: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  backOverlay: { position: 'absolute', left: 20, top: 10, zIndex: 2 },
  hero: { overflow: 'hidden', position: 'relative' },
  heroCover: { position: 'absolute', top: -10, overflow: 'hidden' },
  coverFill: { width: '100%', height: '100%' },
  title: { textAlign: 'center', textTransform: 'uppercase' },
  subtitle: { textAlign: 'center' },
  actions: { flexDirection: 'row' },
  actionButton: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  actionDisabled: { opacity: 0.6 },
  flex: { flex: 1 },
  secondaryLine: { marginTop: 2 },
  progressTrack: { height: 5, overflow: 'hidden' },
  progressFill: { height: '100%' },
  readGroupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  bookRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  position: { width: 26 },
  bookMain: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  bookCover: { width: 48, aspectRatio: 2 / 3, overflow: 'hidden' },
  bookInfo: { flex: 1 },
  downloadState: { width: 36, alignItems: 'flex-end', justifyContent: 'center' },
  loader: { marginTop: 60 },
});
