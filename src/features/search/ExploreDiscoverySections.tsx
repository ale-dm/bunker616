import React from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { bookThumbnailUrl } from '@shared/api/komga';
import {
  CharacterCircle,
  EmptyState,
  ErrorState,
  SectionTitle,
} from '@shared/components';
import { useTheme } from '@shared/theme';
import {
  customPersonCoverUri,
  personCoverKey,
} from '@features/people/peopleCoverStore';
import { ExploreAuthorPill } from './ExploreAuthorPill';
import { ExploreGuideTypeCard } from './ExploreGuideTypeCard';
import type { ExplorePerson, GuideTypeGroup } from './exploreData';

interface Props {
  baseUrl: string;
  characters: readonly ExplorePerson[];
  authors: readonly ExplorePerson[];
  peopleTruncated: boolean;
  guideGroups: readonly GuideTypeGroup[];
  peopleLoading: boolean;
  guidesLoading: boolean;
  initialLoading: boolean;
  peopleError: boolean;
  guidesError: boolean;
  onRetryPeople: () => void;
  onRetryGuides: () => void;
  onOpenCharacter: (person: ExplorePerson) => void;
  onOpenAuthor: (person: ExplorePerson) => void;
  onOpenGuideType: () => void;
}

export function ExploreDiscoverySections({
  baseUrl,
  characters,
  authors,
  peopleTruncated,
  guideGroups,
  peopleLoading,
  guidesLoading,
  initialLoading,
  peopleError,
  guidesError,
  onRetryPeople,
  onRetryGuides,
  onOpenCharacter,
  onOpenAuthor,
  onOpenGuideType,
}: Props) {
  const { colors, layout, spacing } = useTheme();
  const { width: windowWidth } = useWindowDimensions();

  if (initialLoading) {
    return (
      <ActivityIndicator
        style={[styles.loader, { marginTop: spacing.xxl }]}
        color={colors.textHighlight}
      />
    );
  }

  const hasPeople = characters.length > 0 || authors.length > 0;
  const hasGuides = guideGroups.length > 0;
  const guideColumns = windowWidth >= 700 ? 4 : 2;
  const guideWidth = Math.max(
    120,
    Math.min(
      layout.guideWidth,
      Math.floor(
        (windowWidth - layout.screenPadding * 2 - spacing.md * (guideColumns - 1)) /
          guideColumns,
      ),
    ),
  );
  const settledEmpty =
    !peopleLoading &&
    !guidesLoading &&
    !peopleError &&
    !guidesError &&
    !hasPeople &&
    !hasGuides;

  if (settledEmpty) {
    return (
      <View style={{ paddingHorizontal: layout.screenPadding }}>
        <EmptyState message="Escribe para buscar en tu servidor." />
      </View>
    );
  }

  return (
    <View>
      {peopleError ? (
        <ErrorState
          message="No se pudieron cargar los personajes y autores."
          onRetry={onRetryPeople}
        />
      ) : characters.length > 0 ? (
        <View>
          <SectionTitle title="Personajes" />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[
              styles.row,
              { paddingHorizontal: layout.screenPadding, columnGap: spacing.md },
            ]}>
            {characters.map(person => {
              const customCover = customPersonCoverUri(personCoverKey('character', person.name));
              const coverUri =
                customCover ??
                (baseUrl && person.coverBookId
                  ? bookThumbnailUrl(baseUrl, person.coverBookId)
                  : undefined);
              const comicWord = person.count === 1 ? 'cómic' : 'cómics';
              return (
                <CharacterCircle
                  key={person.key}
                  name={person.name}
                  coverUri={coverUri}
                  size={layout.characterSize}
                  onPress={() => onOpenCharacter(person)}
                  accessibilityLabel={
                    peopleTruncated
                      ? person.name
                      : `${person.name}, ${person.count} ${comicWord}`
                  }
                />
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {guidesError ? (
        <ErrorState
          message="No se pudieron cargar las guías."
          onRetry={onRetryGuides}
        />
      ) : guideGroups.length > 0 ? (
        <View>
          <SectionTitle title="Guías de lectura" />
          <View
            style={[
              styles.guideGrid,
              {
                paddingHorizontal: layout.screenPadding,
                columnGap: spacing.md,
                rowGap: spacing.md,
              },
            ]}>
            {guideGroups.map(group => (
              <ExploreGuideTypeCard
                key={group.type}
                group={group}
                baseUrl={baseUrl}
                width={guideWidth}
                onPress={onOpenGuideType}
              />
            ))}
          </View>
        </View>
      ) : null}

      {!peopleError && authors.length > 0 ? (
        <View>
          <SectionTitle title="Autores" />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[
              styles.row,
              { paddingHorizontal: layout.screenPadding, columnGap: spacing.sm },
            ]}>
            {authors.map(person => (
              <ExploreAuthorPill
                key={person.key}
                name={person.name}
                count={peopleTruncated ? undefined : person.count}
                onPress={() => onOpenAuthor(person)}
              />
            ))}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  loader: {},
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  guideGrid: { flexDirection: 'row', flexWrap: 'wrap' },
});
