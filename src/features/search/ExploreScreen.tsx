import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { CompositeNavigationProp } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@features/auth/AuthContext';
import { useOfflineState } from '@features/offline/offlineMode';
import { useOfflineRecords } from '@features/offline/useOfflineBook';
import type { OfflineBookRecord } from '@features/offline/offlineStore';
import type { RootStackParamList, TabParamList } from '@navigation/types';
import {
  EmptyState,
  ErrorState,
  ScreenBackground,
  TabPills,
} from '@shared/components';
import { useTheme } from '@shared/theme';
import type { Book, ReadList, Series } from '@shared/types/komga';
import {
  addSearchTerm,
  clearSearchHistory,
  getSearchHistory,
} from './searchHistory';
import {
  filterBooksByDownloaded,
  filterSeriesByDownloaded,
  getDownloadedIds,
  getReadStatusForFilter,
  QUICK_FILTER_OPTIONS,
  QuickFilter,
  SEARCH_RESULT_LIMIT,
  toggleQuickFilter,
} from './exploreData';
import { searchExplore, ExploreSearchData } from './exploreApi';
import { useExploreDiscovery } from './useExploreDiscovery';
import { ExploreDiscoverySections } from './ExploreDiscoverySections';
import { ExploreHistory } from './ExploreHistory';
import { ExploreOffline } from './ExploreOffline';
import { ExploreResults } from './ExploreResults';

const DEBOUNCE_MS = 300;
const SEARCH_STALE_TIME_MS = 5 * 60_000;
const DOWNLOADED_SEARCH_LIMIT = 40;

type ExploreNavigation = CompositeNavigationProp<
  BottomTabNavigationProp<TabParamList, 'ExploreTab'>,
  NativeStackNavigationProp<RootStackParamList>
>;

function SearchIcon({ color }: { color: string }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24">
      <Path
        d="M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13z"
        stroke={color}
        strokeWidth={2}
        fill="none"
      />
      <Path
        d="M15.5 15.5 21 21"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        fill="none"
      />
    </Svg>
  );
}

function getFilterHint(filter: QuickFilter): string {
  if (filter === 'unread') {
    return 'Escribe para buscar entre lo que no has empezado.';
  }
  if (filter === 'inprogress') {
    return 'Escribe para buscar lo que tienes a medias.';
  }
  return 'Escribe para buscar entre tus cómics descargados.';
}

function hasAnyResult(data: ExploreSearchData | undefined): boolean {
  if (!data) {
    return false;
  }
  return (
    data.characters.length > 0 ||
    data.guides.length > 0 ||
    data.series.length > 0 ||
    data.books.length > 0 ||
    data.authors.length > 0
  );
}

export function ExploreScreen() {
  const navigation = useNavigation<ExploreNavigation>();
  const route = useRoute();
  const isTab = route.name === 'ExploreTab';
  const { api, credentials } = useAuth();
  const { colors, layout, spacing, radii, typography } = useTheme();
  const insets = useSafeAreaInsets();
  const { offline, manual } = useOfflineState();
  const records = useOfflineRecords();
  const baseUrl = credentials?.baseUrl ?? '';

  const [input, setInput] = useState('');
  const [term, setTerm] = useState('');
  const [filter, setFilter] = useState<QuickFilter>('');
  const [history, setHistory] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    getSearchHistory()
      .then(values => {
        if (active) {
          setHistory(values);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setTerm(input.trim()), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [input]);

  const trimmed = input.trim();
  const queryReady = trimmed === term;
  const online = !!api && !offline;

  const discovery = useExploreDiscovery(
    api,
    online && trimmed.length === 0 && filter === '',
  );

  const downloadedIds = useMemo(() => getDownloadedIds(records), [records]);
  const searchEnabled =
    online &&
    term.length > 0 &&
    queryReady &&
    (filter !== 'downloaded' || records.length > 0);

  const searchQuery = useQuery({
    queryKey: ['explore', 'search', term, filter],
    queryFn: ({ signal }) =>
      searchExplore(api!, term, {
        signal,
        readStatus: getReadStatusForFilter(filter),
        includePeopleAndGuides: filter === '',
        limit:
          filter === 'downloaded' ? DOWNLOADED_SEARCH_LIMIT : SEARCH_RESULT_LIMIT,
      }),
    enabled: searchEnabled,
    staleTime: SEARCH_STALE_TIME_MS,
    retry: false,
  });

  const searchData = useMemo<ExploreSearchData | undefined>(() => {
    const data = searchQuery.data;
    if (!data) {
      return undefined;
    }
    if (filter !== 'downloaded') {
      return data;
    }
    return {
      ...data,
      series: filterSeriesByDownloaded(data.series, downloadedIds, SEARCH_RESULT_LIMIT),
      books: filterBooksByDownloaded(data.books, downloadedIds, SEARCH_RESULT_LIMIT),
      characters: [],
      guides: [],
      authors: [],
    };
  }, [searchQuery.data, filter, downloadedIds]);

  const remember = (value: string) => {
    addSearchTerm(value)
      .then(next => setHistory(next))
      .catch(() => undefined);
  };

  const onSubmit = () => {
    const value = input.trim();
    if (!value) {
      return;
    }
    setTerm(value);
    remember(value);
  };

  const selectHistory = (value: string) => {
    setInput(value);
    setTerm(value);
  };

  const clearHistory = () => {
    clearSearchHistory()
      .then(() => setHistory([]))
      .catch(() => setHistory([]));
  };

  const clearInput = () => {
    setInput('');
    setTerm('');
  };

  const openCharacter = (name: string, kind?: string) => {
    navigation.navigate('Character', { name, kind });
  };

  const openAuthor = (name: string) => {
    navigation.navigate('Author', { name });
  };

  const openSeries = (series: Series) => {
    navigation.navigate('Series', {
      seriesId: series.id,
      title: series.metadata?.title || series.name,
    });
  };

  const openBook = (book: Book) => {
    navigation.navigate('Comic', {
      bookId: book.id,
      title: book.metadata?.title || book.name,
    });
  };

  const openGuide = (guide: ReadList) => {
    navigation.navigate('Guide', { readListId: guide.id, title: guide.name });
  };

  const openOfflineBook = (record: OfflineBookRecord) => {
    navigation.navigate('Comic', { bookId: record.bookId, title: record.title });
  };

  const openGuideType = () => {
    if (isTab) {
      navigation.navigate('LibraryTab', { section: 'guias' });
    } else {
      navigation.navigate('Tabs', {
        screen: 'LibraryTab',
        params: { section: 'guias' },
      });
    }
  };

  const offlineEmptyMessage = trimmed
    ? `Sin resultados para "${trimmed}" en tus descargas.`
    : manual
      ? 'No tienes números descargados. Desactiva el modo sin conexión en Ajustes para explorar.'
      : 'No tienes números descargados. Podrás explorar cuando vuelva la conexión con el servidor.';

  let content: React.ReactNode;
  if (offline) {
    content = (
      <ExploreOffline
        records={records}
        term={trimmed}
        emptyMessage={offlineEmptyMessage}
        onOpenBook={openOfflineBook}
      />
    );
  } else if (!api) {
    content = (
      <View style={{ paddingHorizontal: layout.screenPadding }}>
        <EmptyState message="No hay ningún servidor activo." />
      </View>
    );
  } else if (trimmed.length === 0) {
    if (filter !== '') {
      content = (
        <ScrollView
          style={styles.flex}
          contentContainerStyle={{ paddingBottom: insets.bottom + spacing.xl }}>
          <ExploreHistory
            history={history}
            onSelect={selectHistory}
            onClear={clearHistory}
          />
          <View style={{ paddingHorizontal: layout.screenPadding }}>
            <EmptyState message={getFilterHint(filter)} />
          </View>
        </ScrollView>
      );
    } else {
      content = (
        <ScrollView
          style={styles.flex}
          contentContainerStyle={{ paddingBottom: insets.bottom + spacing.xl }}
          refreshControl={
            <RefreshControl
              refreshing={discovery.isRefreshing}
              onRefresh={discovery.refetchAll}
              tintColor={colors.textHighlight}
            />
          }>
          <ExploreHistory
            history={history}
            onSelect={selectHistory}
            onClear={clearHistory}
          />
          <ExploreDiscoverySections
            baseUrl={baseUrl}
            characters={discovery.characters}
            authors={discovery.authors}
            guideGroups={discovery.guideGroups}
            peopleLoading={discovery.peopleLoading}
            guidesLoading={discovery.guidesLoading}
            initialLoading={discovery.initialLoading}
            peopleError={discovery.peopleError}
            guidesError={discovery.guidesError}
            onRetryPeople={discovery.refetchPeople}
            onRetryGuides={discovery.refetchGuides}
            onOpenCharacter={person =>
              openCharacter(person.name, person.kind)
            }
            onOpenAuthor={person => openAuthor(person.name)}
            onOpenGuideType={openGuideType}
          />
        </ScrollView>
      );
    }
  } else if (
    !queryReady ||
    (searchEnabled && searchQuery.isLoading)
  ) {
    content = (
      <ActivityIndicator style={styles.loader} color={colors.textHighlight} />
    );
  } else if (filter === 'downloaded' && records.length === 0) {
    content = (
      <View style={{ paddingHorizontal: layout.screenPadding }}>
        <EmptyState message="No tienes cómics descargados." />
      </View>
    );
  } else if (searchQuery.isError && !searchQuery.data) {
    content = (
      <ErrorState
        message="No se pudo completar la búsqueda."
        onRetry={() => searchQuery.refetch()}
      />
    );
  } else if (!hasAnyResult(searchData)) {
    content = (
      <View style={{ paddingHorizontal: layout.screenPadding }}>
        <EmptyState
          message={
            filter === 'downloaded'
              ? `Sin descargas que coincidan con "${term}".`
              : `Sin resultados para "${term}".`
          }
        />
      </View>
    );
  } else {
    content = (
      <ExploreResults
        data={searchData!}
        baseUrl={baseUrl}
        onOpenCharacter={openCharacter}
        onOpenAuthor={openAuthor}
        onOpenSeries={openSeries}
        onOpenBook={openBook}
        onOpenGuide={openGuide}
        refreshing={searchQuery.isRefetching}
        onRefresh={() => searchQuery.refetch()}
      />
    );
  }

  return (
    <ScreenBackground style={{ paddingTop: insets.top }}>
      <View style={{ paddingHorizontal: layout.screenPadding, marginTop: spacing.sm }}>
        {!isTab && (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Volver"
            onPress={() => navigation.goBack()}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Text style={[typography.body, { color: colors.textHighlight }]}>‹ Volver</Text>
          </TouchableOpacity>
        )}
        <Text
          accessibilityRole="header"
          style={[typography.screenTitle, { color: colors.text }]}>
          Explorar
        </Text>
      </View>

      <View
        style={[
          styles.searchBox,
          {
            marginHorizontal: layout.screenPadding,
            marginTop: spacing.md,
            paddingHorizontal: spacing.md,
            borderRadius: radii.lg,
            backgroundColor: colors.buttonSecondary,
            minHeight: layout.buttonHeight,
          },
        ]}>
        <SearchIcon color={colors.textSecondary} />
        <TextInput
          autoFocus={!isTab}
          value={input}
          onChangeText={setInput}
          onSubmitEditing={onSubmit}
          placeholder="Personaje, serie, guía o autor"
          placeholderTextColor={colors.textTertiary}
          returnKeyType="search"
          accessibilityLabel="Buscar personajes, series, cómics, guías y autores"
          style={[
            styles.input,
            typography.body,
            { color: colors.text, marginLeft: spacing.sm },
          ]}
        />
        {input.length > 0 && (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Borrar búsqueda"
            onPress={clearInput}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Text style={[typography.body, { color: colors.textSecondary }]}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      {!offline && (
        <TabPills
          options={QUICK_FILTER_OPTIONS}
          value={filter}
          onChange={value => setFilter(current => toggleQuickFilter(current, value))}
          style={{ marginTop: spacing.md }}
        />
      )}

      {offline && (
        <Text
          style={[
            typography.meta,
            {
              color: colors.textSecondary,
              paddingHorizontal: layout.screenPadding,
              marginTop: spacing.sm,
            },
          ]}>
          {manual
            ? 'Modo sin conexión: solo puedes buscar entre tus números descargados.'
            : 'Sin conexión con el servidor: solo puedes buscar entre tus números descargados.'}
        </Text>
      )}

      <View style={styles.content}>{content}</View>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flex: 1 },
  searchBox: { flexDirection: 'row', alignItems: 'center' },
  input: { flex: 1, paddingVertical: 8 },
  loader: { marginTop: 40 },
});
