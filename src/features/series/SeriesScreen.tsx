import { hasCustomCover, pickCustomCover, removeCustomCover, seriesCoverUri } from '@features/library/coverStore';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  RefreshControl,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '@navigation/types';
import { useAuth } from '@features/auth/AuthContext';
import { getBookPages, getSeriesBooks, getSeriesById, updateReadProgress } from '@shared/api/komga';
import { getAuthHeader } from '@shared/api/client';
import { downloadBook, getOfflineRecords, markDownloadManual } from '@features/offline/offlineStore';
import { isSeriesAutoDownloadEnabled, setSeriesAutoDownload } from '@features/offline/autoDownloadPrefs';
import { syncSeriesAutoDownloads } from '@features/offline/autoDownload';
import { markSeriesSeen } from '@features/library/seriesSeen';
import { getSeriesNote, setSeriesNote } from './seriesNotes';
import { CustomListsModal } from '@features/library/components/CustomListsModal';
import { getFavoriteIds, toggleFavorite } from '@features/library/favorites';
import { Chip, CoverImage, EmptyState, ErrorState, ScreenBackground } from '@shared/components';
import { useTheme } from '@shared/theme';
import { BookListItem } from './components/BookListItem';

type Props = NativeStackScreenProps<RootStackParamList, 'Series'>;

const STATUS_LABELS: Record<string, string> = {
  ONGOING: 'En curso',
  ENDED: 'Terminada',
  HIATUS: 'En pausa',
  ABANDONED: 'Abandonada',
};

const STATUS_FILTERS: { value: 'all' | 'unread' | 'inProgress' | 'read'; label: string }[] = [
  { value: 'all', label: 'Todos' },
  { value: 'unread', label: 'Sin leer' },
  { value: 'inProgress', label: 'En progreso' },
  { value: 'read', label: 'Leídos' },
];

export function SeriesScreen({ route, navigation }: Props) {
  const { seriesId, title } = route.params;
  const { api, credentials } = useAuth();
  const { colors, spacing, radii, typography } = useTheme();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const [isFavorite, setIsFavorite] = useState(false);
  const [summaryExpanded, setSummaryExpanded] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | 'unread' | 'inProgress' | 'read'>('all');
  const [note, setNote] = useState('');
  const [showLists, setShowLists] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [autoDownload, setAutoDownload] = useState(false);
  const [, setCoverVersion] = useState(0);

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

  const onChangeCover = async () => {
    try {
      if (await pickCustomCover(seriesId)) {
        setCoverVersion(v => v + 1);
      }
    } catch (error) {
      Alert.alert('No se pudo cambiar la portada', error instanceof Error ? error.message : 'Error desconocido');
    }
  };

  const onRemoveCover = async () => {
    await removeCustomCover(seriesId);
    setCoverVersion(v => v + 1);
  };
  const [seriesDownload, setSeriesDownload] = useState<{ done: number; total: number } | null>(null);
  const cancelDownloadRef = useRef(false);

  useEffect(() => {
    getFavoriteIds().then(ids => setIsFavorite(ids.includes(seriesId)));
  }, [seriesId]);

  useEffect(() => () => {
    markSeriesSeen(seriesId);
  }, [seriesId]);

  const noteRef = useRef('');
  useEffect(() => {
    getSeriesNote(seriesId).then(saved => {
      noteRef.current = saved;
      setNote(saved);
    });
    return () => {
      setSeriesNote(seriesId, noteRef.current);
    };
  }, [seriesId]);

  const onShare = () => {
    const name = seriesQuery.data?.metadata.title || title;
    const summary = seriesQuery.data?.metadata.summary;
    Share.share({ title: name, message: summary ? `${name}\n\n${summary}` : name }).catch(() => undefined);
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

  const seriesQuery = useQuery({
    queryKey: ['series', seriesId],
    queryFn: () => getSeriesById(api!, seriesId),
    enabled: !!api,
  });

  const booksQueryKey = ['series', seriesId, 'books'];

  const booksQuery = useQuery({
    queryKey: booksQueryKey,
    queryFn: () => getSeriesBooks(api!, seriesId, 0, 500),
    enabled: !!api,
  });

  // Al abrir o recargar una serie activada se reintenta lo que quedara
  // pendiente (por ejemplo tras recuperar la wifi).
  useEffect(() => {
    if (!autoDownload || !api || !credentials || !booksQuery.data) {
      return;
    }
    syncSeriesAutoDownloads({ api, credentials, seriesId }).catch(() => undefined);
  }, [autoDownload, api, credentials, seriesId, booksQuery.data]);

  const continueBook =
    booksQuery.data?.content.find(book => book.readProgress && !book.readProgress.completed) ??
    booksQuery.data?.content.find(book => !book.readProgress?.completed);

  const authors = useMemo(() => {
    const names = new Set<string>();
    booksQuery.data?.content.forEach(book => book.metadata.authors?.forEach(author => names.add(author.name)));
    return [...names].sort((a, b) => a.localeCompare(b));
  }, [booksQuery.data]);

  const visibleBooks = useMemo(() => {
    const books = booksQuery.data?.content ?? [];
    return books.filter(book => {
      const progress = book.readProgress;
      switch (statusFilter) {
        case 'unread':
          return !progress;
        case 'inProgress':
          return !!progress && !progress.completed;
        case 'read':
          return !!progress?.completed;
        default:
          return true;
      }
    });
  }, [booksQuery.data, statusFilter]);

  const downloadSeries = async () => {
    if (!api || !credentials || !booksQuery.data) {
      return;
    }
    const authHeader = getAuthHeader(credentials);
    const records = await getOfflineRecords();
    const downloaded = new Set(records.map(record => record.bookId));
    for (const record of records) {
      if (record.autoDownloaded && record.seriesId === seriesId && record.serverId === credentials.id) {
        await markDownloadManual(record.bookId);
      }
    }
    const pending = booksQuery.data.content.filter(book => !downloaded.has(book.id));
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
      Alert.alert('Descarga fallida', error instanceof Error ? error.message : 'Revisa la conexión e inténtalo de nuevo.');
    } finally {
      setSeriesDownload(null);
    }
  };

  const toggleReadMutation = useMutation({
    mutationFn: ({
      bookId,
      completed,
      totalPages,
    }: {
      bookId: string;
      completed: boolean;
      totalPages: number;
    }) => updateReadProgress(api!, bookId, { page: completed ? totalPages : 0, completed }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: booksQueryKey }),
  });

  const [seriesMarking, setSeriesMarking] = useState<{ done: number; total: number } | null>(null);

  const markWholeSeries = async (completed: boolean) => {
    if (!api || !booksQuery.data) {
      return;
    }
    const books = booksQuery.data.content.filter(book => !!book.readProgress?.completed !== completed);
    setSeriesMarking({ done: 0, total: books.length });
    try {
      for (let start = 0; start < books.length; start += 5) {
        const batch = books.slice(start, start + 5);
        await Promise.all(
          batch.map(book =>
            updateReadProgress(api, book.id, { page: completed ? book.media.pagesCount : 0, completed }),
          ),
        );
        setSeriesMarking({ done: Math.min(start + 5, books.length), total: books.length });
      }
      await queryClient.invalidateQueries({ queryKey: booksQueryKey });
    } catch (error) {
      Alert.alert('No se pudo actualizar', error instanceof Error ? error.message : 'Revisa la conexión.');
      queryClient.invalidateQueries({ queryKey: booksQueryKey });
    } finally {
      setSeriesMarking(null);
    }
  };

  const confirmMarkWholeSeries = (completed: boolean) => {
    Alert.alert(
      completed ? 'Marcar serie como leída' : 'Marcar serie como no leída',
      completed ? '¿Marcar todos los números como leídos?' : '¿Quitar el progreso de todos los números?',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Aceptar', onPress: () => markWholeSeries(completed) },
      ],
    );
  };

  const metadata = seriesQuery.data?.metadata;
  const statusLabel = metadata?.status ? STATUS_LABELS[metadata.status] ?? metadata.status : null;
  const seriesReadPercent =
    seriesQuery.data && seriesQuery.data.booksCount > 0
      ? Math.min(100, Math.round((seriesQuery.data.booksReadCount / seriesQuery.data.booksCount) * 100))
      : 0;
  const nextBookIsInProgress = !!continueBook?.readProgress && !continueBook.readProgress.completed;

  const infoHeader = (
    <View style={{ paddingHorizontal: spacing.lg, marginBottom: spacing.lg }}>
      <TouchableOpacity
        accessibilityRole="button"
        onPress={() => navigation.goBack()}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        style={{ marginTop: spacing.sm, marginBottom: spacing.md }}>
        <Text style={[typography.body, { color: colors.textHighlight }]}>‹ Volver</Text>
      </TouchableOpacity>

      <View style={styles.topRow}>
        {credentials && (
          <View style={[styles.cover, { borderRadius: radii.md, backgroundColor: colors.tertiaryBackground }]}>
            <CoverImage uri={seriesCoverUri(credentials.baseUrl, seriesId)} style={styles.coverImage} />
          </View>
        )}
        <View style={[styles.infoColumn, { marginLeft: spacing.md }]}>
          <View style={styles.titleRow}>
            <Text style={[typography.title, { color: colors.label, flex: 1 }]} numberOfLines={3}>
              {metadata?.title || title}
            </Text>
            <TouchableOpacity
              onPress={onToggleFavorite}
              accessibilityRole="button"
              accessibilityLabel={isFavorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}
              accessibilityState={{ selected: isFavorite }}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={{ marginLeft: spacing.sm }}>
              <Text style={[typography.title, { color: isFavorite ? colors.progress : colors.secondaryLabel }]}>
                {isFavorite ? '★' : '☆'}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setShowMenu(true)}
              accessibilityRole="button"
              accessibilityLabel="Más opciones de la serie"
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={{ marginLeft: spacing.sm }}>
              <Text style={[typography.title, { color: colors.secondaryLabel }]}>⋯</Text>
            </TouchableOpacity>
          </View>

          {statusLabel && (
            <Text style={[typography.footnote, { color: colors.secondaryLabel, marginTop: spacing.xs }]}>
              {statusLabel}
            </Text>
          )}
          {metadata?.publisher && (
            <Text style={[typography.footnote, { color: colors.secondaryLabel, marginTop: 2 }]} numberOfLines={1}>
              {metadata.publisher}
            </Text>
          )}
          <Text style={[typography.footnote, { color: colors.secondaryLabel, marginTop: 2 }]}>
            {seriesQuery.data?.booksCount ?? 0} números
          </Text>
          {seriesReadPercent > 0 && (
            <Text style={[typography.footnote, { color: colors.progress, marginTop: 2 }]}>
              {seriesQuery.data?.booksReadCount ?? 0} leídos · {seriesReadPercent}%
            </Text>
          )}
        </View>
      </View>

      {!!metadata?.genres?.length && (
        <View style={[styles.genreWrap, { marginTop: spacing.md }]}>
          {metadata.genres.map(genre => (
            <View
              key={genre}
              style={[styles.genreChip, { backgroundColor: colors.secondaryBackground, borderRadius: radii.pill }]}>
              <Text style={[typography.caption, { color: colors.label }]}>{genre}</Text>
            </View>
          ))}
        </View>
      )}

      {authors.length > 0 && (
        <View style={[styles.genreWrap, { marginTop: spacing.md }]}>
          {authors.map(name => (
            <View
              key={name}
              style={[styles.genreChip, { backgroundColor: colors.secondaryBackground, borderRadius: radii.pill }]}>
              <Text style={[typography.caption, { color: colors.secondaryLabel }]}>{name}</Text>
            </View>
          ))}
        </View>
      )}

      {!!metadata?.summary && (
        <TouchableOpacity accessibilityRole="button" onPress={() => setSummaryExpanded(v => !v)} style={{ marginTop: spacing.md }}>
          <Text
            style={[typography.subhead, { color: colors.label, lineHeight: 20 }]}
            numberOfLines={summaryExpanded ? undefined : 4}>
            {metadata.summary}
          </Text>
          <Text style={[typography.footnote, { color: colors.textHighlight, marginTop: spacing.xs }]}>
            {summaryExpanded ? 'Leer menos' : 'Leer más'}
          </Text>
        </TouchableOpacity>
      )}

      <View style={[styles.controlRow, { marginTop: spacing.lg }]}>
        {continueBook && (
          <Chip
            label={nextBookIsInProgress ? 'Continuar' : 'Empezar'}
            onPress={() =>
              navigation.navigate('Reader', {
                bookId: continueBook.id,
                title: continueBook.metadata.title || continueBook.name,
                seriesId,
              })
            }
          />
        )}
        <Chip
          label={note.trim() ? 'Notas •' : 'Notas'}
          active={notesOpen}
          onPress={() => setNotesOpen(v => !v)}
        />
      </View>

      {notesOpen && (
        <TextInput
          multiline
          value={note}
          onChangeText={text => {
            noteRef.current = text;
            setNote(text);
          }}
          onBlur={() => setSeriesNote(seriesId, noteRef.current)}
          placeholder="Escribe una nota sobre esta serie…"
          placeholderTextColor={colors.tertiaryLabel}
          style={[
            typography.body,
            styles.noteInput,
            {
              backgroundColor: colors.secondaryBackground,
              borderRadius: radii.md,
              color: colors.label,
              marginTop: spacing.sm,
            },
          ]}
        />
      )}

      {seriesDownload && (
        <Text style={[typography.footnote, { color: colors.secondaryLabel, marginTop: spacing.sm }]}>
          Descargando {seriesDownload.done}/{seriesDownload.total}… Abre ⋯ para cancelar.
        </Text>
      )}
      {seriesMarking && (
        <Text style={[typography.footnote, { color: colors.secondaryLabel, marginTop: spacing.sm }]}>
          Marcando {seriesMarking.done}/{seriesMarking.total}…
        </Text>
      )}

      <View style={[styles.controlRow, { marginTop: spacing.md }]}>
        {STATUS_FILTERS.map(option => (
          <Chip
            key={option.value}
            label={option.label}
            active={statusFilter === option.value}
            onPress={() => setStatusFilter(option.value)}
          />
        ))}
      </View>
    </View>
  );

  const menuRows: { label: string; onPress: () => void }[] = [
    { label: 'Compartir', onPress: onShare },
    { label: 'Añadir a lista', onPress: () => setShowLists(true) },
    { label: 'Cambiar portada', onPress: onChangeCover },
    ...(hasCustomCover(seriesId) ? [{ label: 'Quitar portada', onPress: onRemoveCover }] : []),
    {
      label: autoDownload
        ? 'Descargas automáticas: activadas (quitar)'
        : 'Descargar solos los siguientes números',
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
      label: seriesMarking ? `Marcando ${seriesMarking.done}/${seriesMarking.total}…` : 'Marcar serie leída',
      onPress: () => confirmMarkWholeSeries(true),
    },
    { label: 'Marcar serie sin leer', onPress: () => confirmMarkWholeSeries(false) },
  ];

  return (
    <ScreenBackground style={{ paddingTop: insets.top }}>
      {booksQuery.isLoading ? (
        <ActivityIndicator style={styles.loader} color={colors.textHighlight} />
      ) : (
        <FlatList
          data={visibleBooks}
          keyExtractor={item => item.id}
          contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.xl, paddingTop: spacing.sm }}
          ListHeaderComponent={infoHeader}
          ListEmptyComponent={
            booksQuery.isError ? (
              <ErrorState onRetry={() => booksQuery.refetch()} />
            ) : (
              <EmptyState message="Esta serie no tiene números." />
            )
          }
          refreshControl={
            <RefreshControl
              refreshing={booksQuery.isRefetching}
              onRefresh={() => {
                booksQuery.refetch();
                seriesQuery.refetch();
              }}
              tintColor={colors.textHighlight}
            />
          }
          ItemSeparatorComponent={() => (
            <View style={{ height: 1, backgroundColor: colors.separator }} />
          )}
          renderItem={({ item }) => (
            <BookListItem
              book={item}
              isNext={item.id === continueBook?.id}
              onPress={() =>
                navigation.navigate('Reader', {
                  bookId: item.id,
                  title: item.metadata.title || item.name,
                  seriesId,
                })
              }
              onToggleRead={() =>
                toggleReadMutation.mutate({
                  bookId: item.id,
                  completed: !item.readProgress?.completed,
                  totalPages: item.media.pagesCount,
                })
              }
            />
          )}
        />
      )}
      <Modal visible={showMenu} transparent animationType="fade" onRequestClose={() => setShowMenu(false)}>
        <TouchableOpacity
          style={[styles.menuBackdrop, { backgroundColor: colors.overlay }]}
          activeOpacity={1}
          onPress={() => setShowMenu(false)}>
          <TouchableOpacity
            activeOpacity={1}
            style={[styles.menuSheet, { backgroundColor: colors.secondaryBackground, borderRadius: radii.lg }]}>
            <Text style={[typography.headline, { color: colors.label, marginBottom: spacing.sm }]}>
              Opciones de la serie
            </Text>
            {menuRows.map(row => (
              <TouchableOpacity
                key={row.label}
                accessibilityRole="button"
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
      <CustomListsModal visible={showLists} onClose={() => setShowLists(false)} seriesId={seriesId} />
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  loader: { marginTop: 40 },
  topRow: { flexDirection: 'row' },
  cover: { width: 110, aspectRatio: 2 / 3, overflow: 'hidden' },
  coverImage: { width: '100%', height: '100%' },
  infoColumn: { flex: 1, justifyContent: 'flex-start' },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start' },
  genreWrap: { flexDirection: 'row', flexWrap: 'wrap' },
  genreChip: { paddingHorizontal: 10, paddingVertical: 4, marginRight: 6, marginBottom: 6 },
  controlRow: { flexDirection: 'row', flexWrap: 'wrap' },
  groupTitle: { textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 },
  noteInput: { minHeight: 70, padding: 12, textAlignVertical: 'top' },
  controlChip: { paddingHorizontal: 12, paddingVertical: 6, marginRight: 8, marginBottom: 4 },
  menuBackdrop: { flex: 1, justifyContent: 'flex-end', padding: 16 },
  menuSheet: { padding: 16 },
  menuRow: { paddingVertical: 14, borderTopWidth: StyleSheet.hairlineWidth },
});
