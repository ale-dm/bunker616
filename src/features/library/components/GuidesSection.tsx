import React, { useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ActivityIndicator, FlatList, ListRenderItemInfo, Text, View } from 'react-native';
import { useAuth } from '@features/auth/AuthContext';
import { getAllReadLists } from '@shared/api/komga';
import { ErrorState, SectionTitle } from '@shared/components';
import { GuideCardItem } from '@features/guides/components/GuideCardItem';
import { useTheme } from '@shared/theme';
import { ReadList } from '@shared/types/komga';
import { ListsSection } from './ListsSection';

interface Props {
  onOpenSeries: (seriesId: string, title: string) => void;
  onOpenGuide: (guide: ReadList) => void;
  /** Solo se piden las guías cuando el apartado está a la vista. */
  active?: boolean;
  offline?: boolean;
}

function ItemGap() {
  const { spacing } = useTheme();
  return <View style={{ width: spacing.md }} />;
}

// Sección de Guías de Biblioteca (#103): las guías de Komga y, debajo y bien
// separadas, «Mis listas», que viven solo en el móvil.
export function GuidesSection({
  onOpenSeries,
  onOpenGuide,
  active = true,
  offline = false,
}: Props) {
  const { api } = useAuth();
  const { colors, layout, spacing, typography } = useTheme();
  const guidesQuery = useQuery({
    queryKey: ['readlists'],
    queryFn: () => getAllReadLists(api!),
    enabled: !!api && !offline && active,
    retry: false,
  });
  const guides = Array.isArray(guidesQuery.data) ? guidesQuery.data : [];

  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<ReadList>) => (
      <GuideCardItem guide={item} onPress={() => onOpenGuide(item)} />
    ),
    [onOpenGuide],
  );

  let header: React.ReactElement | null = null;
  if (offline) {
    header = (
      <View>
        <SectionTitle title="Guías de Komga" />
        <Text
          style={[
            typography.meta,
            {
              color: colors.textSecondary,
              paddingHorizontal: layout.screenPadding,
            },
          ]}>
          Sin conexión: las guías de Komga no están disponibles.
        </Text>
      </View>
    );
  } else if (guidesQuery.isError && guides.length === 0) {
    header = (
      <View>
        <SectionTitle title="Guías de Komga" />
        <ErrorState
          message="No se pudieron cargar las guías."
          onRetry={() => guidesQuery.refetch()}
        />
      </View>
    );
  } else if (guidesQuery.isLoading && guides.length === 0) {
    header = (
      <View>
        <SectionTitle title="Guías de Komga" />
        <ActivityIndicator
          style={{ marginTop: spacing.md }}
          color={colors.textHighlight}
        />
      </View>
    );
  } else if (guides.length > 0) {
    header = (
      <View>
        <SectionTitle title="Guías de Komga" subtitle="Listas de lectura del servidor" />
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

  return <ListsSection onOpenSeries={onOpenSeries} header={header} />;
}
