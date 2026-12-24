import React, { useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { FlatList, ListRenderItemInfo, View } from 'react-native';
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
}

function ItemGap() {
  const { spacing } = useTheme();
  return <View style={{ width: spacing.md }} />;
}

// Sección de Guías de Biblioteca (#103): las guías de Komga y, debajo y bien
// separadas, «Mis listas», que viven solo en el móvil.
export function GuidesSection({ onOpenSeries, onOpenGuide }: Props) {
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

  let header: React.ReactElement | null = null;
  if (guidesQuery.isError) {
    header = (
      <View>
        <SectionTitle title="Guías de Komga" />
        <ErrorState
          message="No se pudieron cargar las guías."
          onRetry={() => guidesQuery.refetch()}
        />
      </View>
    );
  } else if (Array.isArray(guidesQuery.data) && guidesQuery.data.length > 0) {
    header = (
      <View>
        <SectionTitle title="Guías de Komga" subtitle="Listas de lectura del servidor" />
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: layout.screenPadding }}
          data={guidesQuery.data}
          keyExtractor={guide => guide.id}
          ItemSeparatorComponent={ItemGap}
          renderItem={renderItem}
        />
      </View>
    );
  }

  return <ListsSection onOpenSeries={onOpenSeries} header={header} />;
}
