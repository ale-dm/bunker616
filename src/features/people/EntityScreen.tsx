import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@navigation/types';
import { useAuth } from '@features/auth/AuthContext';
import {
  buildAuthorCondition,
  buildNotableEntityCondition,
  buildReadStatusCondition,
  combineConditions,
  getAllReadLists,
  getAllSeriesByCondition,
  isUnsupportedConditionError,
  listBooksByCondition,
  SearchCondition,
  bookThumbnailUrl,
} from '@shared/api/komga';
import {
  CharacterCircle,
  CoverCard,
  CoverGrid,
  CoverGridLayout,
  CoverRowItem,
  EmptyState,
  ErrorState,
  ScreenBackground,
  SectionTitle,
} from '@shared/components';
import { useTheme } from '@shared/theme';
import { Book, Page, ReadList, Series } from '@shared/types/komga';
import {
  getBookProgressRatio,
  getComicCoverText,
  getSeriesCoverText,
  getSeriesProgressLabel,
  getSeriesProgressRatio,
  getSeriesUnreadLabel,
} from '@shared/utils/coverCardData';
import {
  getEntityBooksTitle,
  getEntityMetaLine,
  PersonKind,
  uniqueById,
} from '@shared/utils/entityData';
import { seriesCoverUri } from '@features/library/coverStore';
import { useOfflineState } from '@features/offline/offlineMode';
import { GuideCardItem } from '@features/guides/components/GuideCardItem';
import {
  customPersonCoverUri,
  hasCustomPersonCover,
  personCoverKey,
  pickCustomPersonCover,
  removeCustomPersonCover,
} from './peopleCoverStore';

const PAGE_SIZE = 48;
const SORT_BY_DATE = 'metadata.releaseDate,asc';
const GUIDE_CHECK_CONCURRENCY = 4;
const GUIDES_STALE_TIME_MS = 5 * 60_000;

function abortError(): Error {
  const error = new Error('Consulta cancelada');
  error.name = 'AbortError';
  return error;
}

// Hace el trabajo en tandas como mucho de `limit` a la vez y deja de lanzar
// peticiones nuevas si se cancela la consulta (#121).
async function mapWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>,
  signal?: AbortSignal,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  const workers = Math.max(1, Math.min(limit, items.length));
  let nextIndex = 0;
  let stopped = false;

  const runWorker = async () => {
    while (!stopped && !signal?.aborted) {
      const index = nextIndex;
      nextIndex += 1;
      if (index >= items.length) {
        return;
      }
      results[index] = await worker(items[index], index);
    }
  };

  try {
    await Promise.all(Array.from({ length: workers }, () => runWorker()));
  } catch (error) {
    stopped = true;
    throw error;
  }
  if (signal?.aborted) {
    throw abortError();
  }
  return results;
}

function emptyPage<T>(): Page<T> {
  return {
    content: [],
    totalPages: 0,
    totalElements: 0,
    number: 0,
    size: 0,
    first: true,
    last: true,
  };
}

async function loadOrEmpty<T>(load: () => Promise<T>, fallback: () => T): Promise<T> {
  try {
    return await load();
  } catch (error) {
    // Un Komga anterior a 1.29 no conoce la condición de notableEntity: se
    // trata como que no hay datos, sin enseñar un error (#121).
    if (isUnsupportedConditionError(error)) {
      return fallback();
    }
    throw error;
  }
}

export interface EntityScreenProps {
  kind: PersonKind;
  name: string;
  /** Tipo de notableEntity: character, team, location… (solo personajes). */
  entityKind?: string;
  navigation: NativeStackNavigationProp<RootStackParamList>;
}

function GuideGap() {
  const { spacing } = useTheme();
  return <View style={{ width: spacing.md }} />;
}

export function EntityScreen({ kind, name, entityKind, navigation }: EntityScreenProps) {
  const { api, credentials } = useAuth();
  const { colors, layout, radii, spacing, typography } = useTheme();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { offline } = useOfflineState();
  const online = !!api && !offline;
  const baseUrl = credentials?.baseUrl ?? '';
  const notableKind = (entityKind ?? 'character').trim() || 'character';
  const coverKey = personCoverKey(kind, name);
  const [showMenu, setShowMenu] = useState(false);
  const [, setCoverVersion] = useState(0);
  const firstFocus = useRef(true);

  const condition = useMemo<SearchCondition>(
    () =>
      kind === 'character'
        ? buildNotableEntityCondition(name, notableKind)
        : buildAuthorCondition(name),
    [kind, name, notableKind],
  );

  const baseKey = useMemo(
    () => (kind === 'character' ? ['character', notableKind, name] : ['author', name]),
    [kind, notableKind, name],
  );
  const baseKeyRef = useRef(baseKey);
  baseKeyRef.current = baseKey;

  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      if (!api || offline) {
        return;
      }
      const base = baseKeyRef.current;
      // Las guías no cambian al leer: solo se refrescan al tirar para recargar.
      queryClient.invalidateQueries({ queryKey: [...base, 'books'] });
      queryClient.invalidateQueries({ queryKey: [...base, 'read-count'] });
      queryClient.invalidateQueries({ queryKey: [...base, 'series'] });
    }, [api, offline, queryClient]),
  );

  const booksQuery = useInfiniteQuery({
    queryKey: [...baseKey, 'books'],
    queryFn: ({ pageParam }) =>
      loadOrEmpty(
        () =>
          listBooksByCondition(api!, condition, {
            page: pageParam,
            size: PAGE_SIZE,
            sort: SORT_BY_DATE,
          }),
        () => emptyPage<Book>(),
      ),
    enabled: online && !!name.trim(),
    initialPageParam: 0,
    getNextPageParam: lastPage =>
      lastPage.last || lastPage.content.length === 0 ? undefined : lastPage.number + 1,
    retry: false,
  });

  const readCountQuery = useQuery({
    queryKey: [...baseKey, 'read-count'],
    queryFn: () =>
      loadOrEmpty(
        async () => {
          const page = await listBooksByCondition(
            api!,
            combineConditions([condition, buildReadStatusCondition('READ')]),
            { page: 0, size: 1 },
          );
          return page.totalElements;
        },
        () => 0,
      ),
    enabled: online && !!name.trim(),
    retry: false,
  });

  const seriesQuery = useQuery({
    queryKey: [...baseKey, 'series'],
    queryFn: () =>
      loadOrEmpty(
        () =>
          getAllSeriesByCondition(api!, condition, {
            sort: 'metadata.titleSort,asc',
          }),
        () => [] as Series[],
      ),
    enabled: online && !!name.trim(),
    retry: false,
  });

  const guidesQuery = useQuery({
    queryKey: [...baseKey, 'guides'],
    queryFn: ({ signal }) =>
      loadOrEmpty(
        async () => {
          const lists = await getAllReadLists(api!, 100, signal);
          if (lists.length === 0) {
            return [];
          }
          // Se pregunta guía a guía por un único cómic, en tandas para no
          // lanzar cientos de peticiones a la vez: así no hay que cargar
          // todos los cómics del personaje solo para encontrar sus guías.
          const matches = await mapWithConcurrency(
            lists,
            GUIDE_CHECK_CONCURRENCY,
            async guide => {
              const result = await listBooksByCondition(
                api!,
                combineConditions([
                  condition,
                  { readListId: { operator: 'is', value: guide.id } },
                ]),
                { page: 0, size: 1, signal },
              );
              return result.totalElements > 0 ? guide : undefined;
            },
            signal,
          );
          return matches.filter((guide): guide is ReadList => !!guide);
        },
        () => [] as ReadList[],
      ),
    enabled: online && !!api && kind === 'character',
    staleTime: GUIDES_STALE_TIME_MS,
    retry: false,
  });

  const books = useMemo(
    () => uniqueById(booksQuery.data?.pages.flatMap(page => page.content ?? []) ?? []),
    [booksQuery.data],
  );
  const totalBooks = booksQuery.data?.pages?.[0]?.totalElements;
  const hasBooks = !!booksQuery.data && books.length > 0;

  const guides = useMemo(
    () => (kind === 'character' ? guidesQuery.data ?? [] : []),
    [kind, guidesQuery.data],
  );

  const seriesItems = useMemo<CoverRowItem[]>(() => {
    return (seriesQuery.data ?? []).map(series => {
      const text = getSeriesCoverText(series);
      const title = text.title || series.metadata?.title || series.name;
      return {
        id: series.id,
        ...text,
        title,
        coverUri: baseUrl ? seriesCoverUri(baseUrl, series.id) : '',
        stacked: true,
        progress: getSeriesProgressRatio(series),
        progressLabel: getSeriesProgressLabel(series),
        highlight: getSeriesUnreadLabel(series),
        onPress: () =>
          navigation.navigate('Series', {
            seriesId: series.id,
            title: series.metadata?.title || series.name,
          }),
      };
    });
  }, [seriesQuery.data, baseUrl, navigation]);

  const firstBook = books[0];
  const customCover = customPersonCoverUri(coverKey);
  const defaultCover =
    baseUrl && firstBook ? bookThumbnailUrl(baseUrl, firstBook.id) : '';
  const coverUri = customCover ?? defaultCover;

  const metaLine =
    totalBooks !== undefined
      ? getEntityMetaLine(kind, totalBooks, readCountQuery.data)
      : undefined;
  const guidesFailed = guidesQuery.isError && !guidesQuery.data;
  const seriesFailed = seriesQuery.isError && !seriesQuery.data;

  const retryAll = () => {
    booksQuery.refetch();
    readCountQuery.refetch();
    seriesQuery.refetch();
    if (kind === 'character') {
      guidesQuery.refetch();
    }
  };

  const onRefresh = () => {
    retryAll();
  };

  const onEndReached = () => {
    if (booksQuery.hasNextPage && !booksQuery.isFetchingNextPage) {
      booksQuery.fetchNextPage();
    }
  };

  const onChangeCover = async () => {
    try {
      if (await pickCustomPersonCover(coverKey)) {
        setCoverVersion(v => v + 1);
      }
    } catch (error) {
      Alert.alert(
        'No se pudo cambiar la imagen',
        error instanceof Error ? error.message : 'Error desconocido',
      );
    }
  };

  const onRemoveCover = async () => {
    await removeCustomPersonCover(coverKey);
    setCoverVersion(v => v + 1);
  };

  const menuRows: { label: string; onPress: () => void }[] = [
    { label: 'Cambiar imagen', onPress: onChangeCover },
    ...(hasCustomPersonCover(coverKey)
      ? [{ label: 'Quitar imagen', onPress: onRemoveCover }]
      : []),
  ];

  const renderBook = useCallback(
    (book: Book, _index: number, gridLayout: CoverGridLayout) => {
      const text = getComicCoverText(book);
      return (
        <CoverCard
          coverUri={baseUrl ? bookThumbnailUrl(baseUrl, book.id) : ''}
          title={text.title || book.metadata?.title || book.name}
          meta={text.meta}
          detail={text.detail}
          detailTone={text.detailTone}
          progress={getBookProgressRatio(book)}
          read={book.readProgress?.completed === true}
          width={gridLayout.cardWidth}
          onPress={() =>
            navigation.navigate('Comic', {
              bookId: book.id,
              title: book.metadata?.title || book.name,
            })
          }
          style={styles.card}
        />
      );
    },
    [baseUrl, navigation],
  );

  const header = (
    <View>
      <View
        style={[
          styles.topBar,
          {
            paddingHorizontal: layout.screenPadding,
            marginHorizontal: -layout.screenPadding,
            marginTop: spacing.sm,
          },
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
          <Text style={[typography.sectionTitle, { color: colors.text }]}>‹</Text>
        </TouchableOpacity>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={
            kind === 'character'
              ? 'Más opciones del personaje'
              : 'Más opciones del autor'
          }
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
          <Text style={[typography.sectionTitle, { color: colors.text }]}>⋯</Text>
        </TouchableOpacity>
      </View>

      <View style={[styles.hero, { marginTop: spacing.md }]}>
        <CharacterCircle
          name={name}
          coverUri={coverUri}
          size={layout.characterSize}
          showName={false}
          accessibilityLabel={`Imagen de ${name}`}
        />
        <Text
          accessibilityRole="header"
          style={[
            typography.seriesTitle,
            styles.title,
            { color: colors.text, marginTop: spacing.lg },
          ]}>
          {name.toUpperCase()}
        </Text>
        {!!metaLine && (
          <Text
            style={[
              typography.meta,
              styles.centered,
              { color: colors.textSecondary, marginTop: spacing.xs },
            ]}>
            {metaLine}
          </Text>
        )}
      </View>

      {hasBooks && kind === 'character' && (guides.length > 0 || guidesFailed) && (
        <View style={{ marginHorizontal: -layout.screenPadding }}>
          <SectionTitle title="Guías de lectura" />
          {guidesFailed ? (
            <ErrorState
              message="No se pudieron cargar las guías."
              onRetry={() => guidesQuery.refetch()}
            />
          ) : (
            <FlatList
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: layout.screenPadding }}
              data={guides}
              keyExtractor={item => item.id}
              ItemSeparatorComponent={GuideGap}
              renderItem={({ item }) => (
                <GuideCardItem
                  guide={item}
                  width={layout.guideWidth}
                  onPress={() =>
                    navigation.navigate('Guide', {
                      readListId: item.id,
                      title: item.name,
                    })
                  }
                />
              )}
            />
          )}
        </View>
      )}

      {hasBooks && (seriesItems.length > 0 || seriesFailed) && (
        <View
          style={{
            marginHorizontal: -layout.screenPadding,
            marginBottom: spacing.lg,
          }}>
          <SectionTitle title="Sus series" />
          {seriesFailed ? (
            <ErrorState
              message="No se pudieron cargar las series."
              onRetry={() => seriesQuery.refetch()}
            />
          ) : (
            <FlatList
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: layout.screenPadding }}
              data={seriesItems}
              keyExtractor={item => item.id}
              ItemSeparatorComponent={GuideGap}
              renderItem={({ item }) => <CoverCard {...item} width={layout.coverWidth} />}
            />
          )}
        </View>
      )}

      {hasBooks && (
        <View style={{ marginHorizontal: -layout.screenPadding }}>
          <SectionTitle title={getEntityBooksTitle(kind)} />
        </View>
      )}
    </View>
  );

  const empty = (() => {
    if (!api) {
      return <EmptyState message="No hay ningún servidor activo." />;
    }
    if (offline && !booksQuery.data) {
      return (
        <EmptyState
          message={
            kind === 'character'
              ? 'Sin conexión: no se pueden ver los cómics del personaje.'
              : 'Sin conexión: no se pueden ver los cómics del autor.'
          }
        />
      );
    }
    if (booksQuery.isLoading) {
      return <ActivityIndicator style={styles.loader} color={colors.textHighlight} />;
    }
    if (booksQuery.isError && !booksQuery.data) {
      return (
        <ErrorState
          message={
            kind === 'character'
              ? 'No se pudieron cargar los cómics del personaje.'
              : 'No se pudieron cargar los cómics del autor.'
          }
          onRetry={retryAll}
        />
      );
    }
    return (
      <EmptyState
        message={
          kind === 'character'
            ? 'No hay cómics de este personaje.'
            : 'Este autor no tiene cómics.'
        }
      />
    );
  })();

  const refreshing =
    (booksQuery.isRefetching && !booksQuery.isFetchingNextPage) ||
    readCountQuery.isRefetching ||
    seriesQuery.isRefetching ||
    guidesQuery.isRefetching;

  return (
    <ScreenBackground style={{ paddingTop: insets.top }}>
      <CoverGrid
        data={books}
        keyExtractor={item => item.id}
        renderItem={renderBook}
        header={header}
        empty={empty}
        footer={
          booksQuery.isFetchingNextPage ? (
            <ActivityIndicator color={colors.textHighlight} />
          ) : undefined
        }
        refreshing={refreshing}
        onRefresh={onRefresh}
        onEndReached={onEndReached}
      />

      <Modal
        visible={showMenu}
        transparent
        animationType="fade"
        onRequestClose={() => setShowMenu(false)}>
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
              { backgroundColor: colors.floatingSurface, borderRadius: radii.lg },
            ]}>
            <Text
              style={[typography.headline, { color: colors.label, marginBottom: spacing.sm }]}>
              {kind === 'character' ? 'Opciones del personaje' : 'Opciones del autor'}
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
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  roundButton: { alignItems: 'center', justifyContent: 'center' },
  hero: { alignItems: 'center' },
  title: { textTransform: 'uppercase', textAlign: 'center' },
  centered: { textAlign: 'center' },
  card: { marginBottom: 18 },
  loader: { marginTop: 40 },
  menuBackdrop: { flex: 1, justifyContent: 'flex-end', padding: 16 },
  menuSheet: { padding: 16 },
  menuRow: { paddingVertical: 14, borderTopWidth: StyleSheet.hairlineWidth },
});
