import React, { useCallback, useMemo } from 'react';
import { FlatList, ListRenderItemInfo, StyleSheet, View } from 'react-native';
import { ErrorState, SectionTitle } from '@shared/components';
import { GuideCardItem } from '@features/guides/components/GuideCardItem';
import { useTheme } from '@shared/theme';
import { ReadList } from '@shared/types/komga';
import type { HomeGuideEntry } from '../homeData';
import type { HomeSectionProps } from '../homeSections';
import { HOME_GUIDES_LIMIT, useHomeGuides } from '../useHomeGuides';

interface Props extends HomeSectionProps {
  onOpenGuide?: (guide: ReadList) => void;
  onSeeAll?: () => void;
}

function ItemGap() {
  const { spacing } = useTheme();
  return <View style={{ width: spacing.md }} />;
}

// Sección de Guías de lectura de Inicio (#116). Primero las empezadas; si no
// hay guías no se pinta y, si falla la carga, el resto de Inicio sigue igual.
export function GuidesSection({ navigation, onOpenGuide, onSeeAll }: Props) {
  const { layout } = useTheme();
  const { query, sortedEntries } = useHomeGuides();
  const visibleEntries = useMemo(
    () => sortedEntries.slice(0, HOME_GUIDES_LIMIT),
    [sortedEntries],
  );

  const openGuide = useCallback(
    (guide: ReadList) => {
      if (onOpenGuide) {
        onOpenGuide(guide);
      } else {
        navigation.navigate('Guide', { readListId: guide.id, title: guide.name });
      }
    },
    [navigation, onOpenGuide],
  );
  const seeAll = useCallback(() => {
    if (onSeeAll) {
      onSeeAll();
    } else {
      navigation.navigate('LibraryTab', { section: 'guias' });
    }
  }, [navigation, onSeeAll]);

  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<HomeGuideEntry>) => (
      <GuideCardItem guide={item.guide} onPress={() => openGuide(item.guide)} />
    ),
    [openGuide],
  );

  if (query.isLoading && !query.data) {
    return null;
  }

  if (query.isError && sortedEntries.length === 0) {
    return (
      <View>
        <SectionTitle title="Guías de lectura" />
        <ErrorState
          message="No se pudieron cargar las guías."
          onRetry={() => query.refetch()}
        />
      </View>
    );
  }

  if (sortedEntries.length === 0) {
    return null;
  }

  return (
    <View style={styles.container}>
      <SectionTitle
        title="Guías de lectura"
        onPress={seeAll}
        accessibilityLabel="Ver todas las guías"
      />
      <FlatList
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: layout.screenPadding }}
        data={visibleEntries}
        keyExtractor={item => item.guide.id}
        ItemSeparatorComponent={ItemGap}
        renderItem={renderItem}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: 8 },
});
