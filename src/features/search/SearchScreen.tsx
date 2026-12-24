import { seriesCoverUri } from '@features/library/coverStore';
import React, { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigation, useRoute } from '@react-navigation/native';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { addSearchTerm, clearSearchHistory, getSearchHistory } from './searchHistory';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '@navigation/types';
import { useAuth } from '@features/auth/AuthContext';
import { bookThumbnailUrl, getSeries, searchBooks } from '@shared/api/komga';
import { CoverImage, EmptyState, ErrorState, ScreenBackground } from '@shared/components';
import { useTheme } from '@shared/theme';

const DEBOUNCE_MS = 300;
const RESULT_LIMIT = 12;

export function SearchScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute();
  const isTab = route.name === 'ExploreTab';
  const { api, credentials } = useAuth();
  const { colors, spacing, radii, typography } = useTheme();
  const insets = useSafeAreaInsets();
  const [input, setInput] = useState('');
  const [history, setHistory] = useState<string[]>([]);

  useEffect(() => {
    getSearchHistory().then(setHistory);
  }, []);

  const remember = (term: string) => {
    addSearchTerm(term).then(setHistory);
  };
  const [term, setTerm] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setTerm(input.trim()), DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [input]);

  const enabled = !!api && term.length > 0;

  const seriesQuery = useQuery({
    queryKey: ['search', 'series', term],
    queryFn: () => getSeries(api!, { search: term, size: RESULT_LIMIT }),
    enabled,
  });

  const booksQuery = useQuery({
    queryKey: ['search', 'books', term],
    queryFn: () => searchBooks(api!, term, RESULT_LIMIT),
    enabled,
  });

  const isLoading = enabled && (seriesQuery.isLoading || booksQuery.isLoading);
  const searchFailed = enabled && seriesQuery.isError && booksQuery.isError;
  const noResults =
    enabled &&
    !isLoading &&
    !searchFailed &&
    !seriesQuery.data?.content.length &&
    !booksQuery.data?.content.length;

  const sectionTitle = (label: string) => (
    <Text
      style={[
        typography.footnote,
        { color: colors.secondaryLabel, marginTop: spacing.lg, marginBottom: spacing.xs, textTransform: 'uppercase' },
      ]}>
      {label}
    </Text>
  );

  return (
    <ScreenBackground style={{ paddingTop: insets.top }}>
      <View style={[styles.header, { paddingHorizontal: spacing.lg }]}>
        {!isTab && (
          <TouchableOpacity accessibilityRole="button" onPress={() => navigation.goBack()} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Text style={[typography.body, { color: colors.textHighlight }]}>‹ Volver</Text>
          </TouchableOpacity>
        )}
        <TextInput
          autoFocus={!isTab}
          value={input}
          onChangeText={setInput}
          onSubmitEditing={() => remember(input)}
          placeholder="Series o números"
          placeholderTextColor={colors.tertiaryLabel}
          returnKeyType="search"
          style={[
            styles.input,
            typography.body,
            { backgroundColor: colors.secondaryBackground, borderRadius: radii.md, color: colors.label, marginTop: spacing.sm },
          ]}
        />
      </View>

      {!enabled ? (
        history.length > 0 ? (
          <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingTop: spacing.md }}>
            <View style={styles.historyHeader}>
              <Text style={[typography.footnote, { color: colors.secondaryLabel }]}>BÚSQUEDAS RECIENTES</Text>
              <TouchableOpacity
                onPress={() => {
                  clearSearchHistory();
                  setHistory([]);
                }}
                accessibilityRole="button"
                accessibilityLabel="Borrar búsquedas recientes">
                <Text style={[typography.footnote, { color: colors.textHighlight }]}>Borrar</Text>
              </TouchableOpacity>
            </View>
            {history.map(item => (
              <TouchableOpacity
                key={item}
                onPress={() => setInput(item)}
                accessibilityRole="button"
                accessibilityLabel={`Buscar ${item}`}
                style={styles.historyRow}>
                <Text style={[typography.body, { color: colors.label }]}>{item}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        ) : (
          <EmptyState message="Escribe para buscar en tu servidor." />
        )
      ) : isLoading ? (
        <ActivityIndicator style={styles.loader} color={colors.textHighlight} />
      ) : searchFailed ? (
        <ErrorState
          onRetry={() => {
            seriesQuery.refetch();
            booksQuery.refetch();
          }}
        />
      ) : noResults ? (
        <EmptyState message={`Sin resultados para "${term}".`} />
      ) : (
        <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: insets.bottom + spacing.xl }}>
          {!!seriesQuery.data?.content.length && (
            <>
              {sectionTitle('Series')}
              {seriesQuery.data.content.map(series => (
                <TouchableOpacity accessibilityRole="button"
                  key={series.id}
                  style={styles.row}
                  onPress={() =>
                    navigation.navigate('Series', { seriesId: series.id, title: series.metadata.title || series.name })
                  }>
                  <View style={[styles.thumb, { borderRadius: radii.sm, backgroundColor: colors.tertiaryBackground }]}>
                    <CoverImage uri={seriesCoverUri(credentials!.baseUrl, series.id)} style={styles.thumbImage} />
                  </View>
                  <Text style={[typography.body, { color: colors.label, flex: 1 }]} numberOfLines={2}>
                    {series.metadata.title || series.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </>
          )}

          {!!booksQuery.data?.content.length && (
            <>
              {sectionTitle('Números')}
              {booksQuery.data.content.map(book => (
                <TouchableOpacity accessibilityRole="button"
                  key={book.id}
                  style={styles.row}
                  onPress={() =>
                    navigation.navigate('Reader', {
                      bookId: book.id,
                      title: book.metadata.title || book.name,
                      seriesId: book.seriesId,
                    })
                  }>
                  <View style={[styles.thumb, { borderRadius: radii.sm, backgroundColor: colors.tertiaryBackground }]}>
                    <CoverImage uri={bookThumbnailUrl(credentials!.baseUrl, book.id)} style={styles.thumbImage} />
                  </View>
                  <Text style={[typography.body, { color: colors.label, flex: 1 }]} numberOfLines={2}>
                    {book.metadata.title || book.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </>
          )}
        </ScrollView>
      )}
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { paddingBottom: 8 },
  input: { paddingHorizontal: 14, paddingVertical: 10 },
  loader: { marginTop: 40 },
  historyHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  historyRow: { paddingVertical: 10 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  thumb: { width: 44, aspectRatio: 2 / 3, overflow: 'hidden', marginRight: 12 },
  thumbImage: { width: '100%', height: '100%' },
});
