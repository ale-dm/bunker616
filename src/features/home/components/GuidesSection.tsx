import React, { useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FlatList, ListRenderItemInfo, StyleSheet, View } from 'react-native';
import { useAuth } from '@features/auth/AuthContext';
import { getAllReadLists } from '@shared/api/komga';
import { ErrorState, SectionTitle } from '@shared/components';
import { GuideCardItem } from '@features/guides/components/GuideCardItem';
import { useTheme } from '@shared/theme';
import { ReadList } from '@shared/types/komga';

interface Props {
  onOpenGuide: (guide: ReadList) => void;
  onSeeAll: () => void;
}

function ItemGap() {
  const { spacing } = useTheme();
  return <View style={{ width: spacing.md }} />;
}

// Sección de Guías de lectura de Inicio (#103). Si no hay guías no se pinta;
// si falla la carga se dice y el resto de Inicio sigue igual.
export function GuidesSection({ onOpenGuide, onSeeAll }: Props) {
  const { api } = useAuth();
  const { layout } = useTheme();
  const guidesQuery = useQuery({
    queryKey: ['readlists'],
    queryFn: () => getAllReadLists(api!),
    enabled: !!api,
    retry: false,
  });

  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<ReadList>) => (
      <GuideCardItem guide={item} onPress={() => onOpenGuide(item)} />
    ),
    [onOpenGuide],
  );

  if (!api || guidesQuery.isLoading) {
    return null;
  }

  if (guidesQuery.isError) {
    return (
      <View>
        <SectionTitle title="Guías de lectura" />
        <ErrorState
          message="No se pudieron cargar las guías."
          onRetry={() => guidesQuery.refetch()}
        />
      </View>
    );
  }

  const guides = Array.isArray(guidesQuery.data) ? guidesQuery.data : [];
  if (guides.length === 0) {
    return null;
  }

  return (
    <View style={styles.container}>
      <SectionTitle title="Guías de lectura" onPress={onSeeAll} accessibilityLabel="Ver todas las guías" />
      <FlatList
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: layout.screenPadding }}
        data={guides}
        keyExtractor={guide => guide.id}
        ItemSeparatorComponent={ItemGap}
        renderItem={renderItem}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: 8 },
});
