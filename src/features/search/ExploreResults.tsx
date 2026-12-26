import React, { useCallback, useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { bookThumbnailUrl } from '@shared/api/komga';
import {
  CharacterCircle,
  CoverCard,
  CoverGrid,
  CoverGridLayout,
  CoverRow,
  CoverRowItem,
  GuideCard,
  SectionTitle,
} from '@shared/components';
import { useTheme } from '@shared/theme';
import type { Book, ReadList, Series } from '@shared/types/komga';
import {
  getBookProgressRatio,
  getComicCoverText,
  getSeriesCoverText,
  getSeriesProgressLabel,
  getSeriesProgressRatio,
  getSeriesUnreadLabel,
} from '@shared/utils/coverCardData';
import { seriesCoverUri } from '@features/library/coverStore';
import { parseGuideName } from '@features/guides/guideText';
import {
  customPersonCoverUri,
  personCoverKey,
} from '@features/people/peopleCoverStore';
import { ExploreAuthorPill } from './ExploreAuthorPill';
import type { ExploreSearchData } from './exploreApi';

interface Props {
  data: ExploreSearchData;
  baseUrl: string;
  onOpenCharacter: (name: string, kind?: string) => void;
  onOpenAuthor: (name: string) => void;
  onOpenSeries: (series: Series) => void;
  onOpenBook: (book: Book) => void;
  onOpenGuide: (guide: ReadList) => void;
  refreshing?: boolean;
  onRefresh?: () => void;
}

export function ExploreResults({
  data,
  baseUrl,
  onOpenCharacter,
  onOpenAuthor,
  onOpenSeries,
  onOpenBook,
  onOpenGuide,
  refreshing = false,
  onRefresh,
}: Props) {
  const { layout, spacing } = useTheme();

  const seriesItems = useMemo<CoverRowItem[]>(
    () =>
      data.series.map(series => {
        const text = getSeriesCoverText(series);
        return {
          id: series.id,
          ...text,
          title: text.title || series.metadata?.title || series.name,
          coverUri: baseUrl ? seriesCoverUri(baseUrl, series.id) : '',
          stacked: true,
          progress: getSeriesProgressRatio(series),
          progressLabel: getSeriesProgressLabel(series),
          highlight: getSeriesUnreadLabel(series),
          onPress: () => onOpenSeries(series),
        };
      }),
    [data.series, baseUrl, onOpenSeries],
  );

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
          onPress={() => onOpenBook(book)}
          style={styles.card}
        />
      );
    },
    [baseUrl, onOpenBook],
  );

  const hasHeaderSections =
    data.characters.length > 0 ||
    data.guides.length > 0 ||
    data.series.length > 0 ||
    data.authors.length > 0 ||
    data.books.length > 0;

  const header = hasHeaderSections ? (
    <View style={{ marginHorizontal: -layout.screenPadding }}>
      {data.characters.length > 0 && (
        <View>
          <SectionTitle title="Personajes" />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[
              styles.row,
              { paddingHorizontal: layout.screenPadding, columnGap: spacing.md },
            ]}>
            {data.characters.map(character => {
              const customCover = customPersonCoverUri(
                personCoverKey('character', character.name),
              );
              return (
                <CharacterCircle
                  key={`${character.kind}|${character.name}`}
                  name={character.name}
                  coverUri={customCover}
                  size={layout.characterSmallSize}
                  onPress={() => onOpenCharacter(character.name, character.kind)}
                />
              );
            })}
          </ScrollView>
        </View>
      )}

      {data.guides.length > 0 && (
        <View>
          <SectionTitle title="Guías" />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[
              styles.row,
              { paddingHorizontal: layout.screenPadding, columnGap: spacing.md },
            ]}>
            {data.guides.map(guide => {
              const parsed = parseGuideName(guide.name);
              const comicCoverUris = baseUrl
                ? guide.bookIds.slice(0, 3).map(bookId => bookThumbnailUrl(baseUrl, bookId))
                : [];
              return (
                <GuideCard
                  key={guide.id}
                  name={parsed.name || guide.name}
                  type={parsed.type}
                  comicCoverUris={comicCoverUris}
                  width={layout.guideWidth}
                  onPress={() => onOpenGuide(guide)}
                />
              );
            })}
          </ScrollView>
        </View>
      )}

      {seriesItems.length > 0 && <CoverRow title="Series" items={seriesItems} />}

      {data.authors.length > 0 && (
        <View>
          <SectionTitle title="Autores" />
          <View
            style={[
              styles.wrap,
              {
                paddingHorizontal: layout.screenPadding,
                columnGap: spacing.sm,
                rowGap: spacing.sm,
              },
            ]}>
            {data.authors.map(name => (
              <ExploreAuthorPill key={name} name={name} onPress={() => onOpenAuthor(name)} />
            ))}
          </View>
        </View>
      )}

      {data.books.length > 0 && <SectionTitle title="Cómics" />}
    </View>
  ) : null;

  return (
    <CoverGrid
      data={data.books}
      keyExtractor={book => book.id}
      renderItem={renderBook}
      header={header}
      refreshing={refreshing}
      onRefresh={onRefresh}
      contentContainerStyle={[styles.content, { paddingBottom: spacing.xl }]}
    />
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 0 },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  card: { marginBottom: 18 },
});
