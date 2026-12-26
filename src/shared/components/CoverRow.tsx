import React, { useCallback } from 'react';
import {
  FlatList,
  ListRenderItemInfo,
  useWindowDimensions,
  View,
} from 'react-native';
import { useTheme } from '@shared/theme';
import { useGridColumns } from '@shared/utils/useGridColumns';
import { CoverCard, CoverCardProps } from './CoverCard';
import { SectionTitle } from './SectionTitle';

export type CoverRowItem = CoverCardProps & { id: string };

interface Props {
  title: string;
  subtitle?: string;
  items: CoverRowItem[];
  onTitlePress?: () => void;
}

function keyExtractor(item: CoverRowItem): string {
  return item.id;
}

export function getCoverRowWidth(
  windowWidth: number,
  columns: number,
  values: { screenPadding: number; coverGap: number; coverWidth: number },
): number {
  // En móvil las columnas no deben estirar la portada más allá de 112; solo
  // en tableta (cuando useGridColumns ya da más de 3 columnas) crece.
  if (columns <= 3) {
    return values.coverWidth;
  }
  const available =
    (windowWidth - values.screenPadding * 2 - values.coverGap * (columns - 1)) / columns;
  return Math.max(values.coverWidth, Math.floor(available));
}

function RowGap() {
  const { layout } = useTheme();
  return <View style={{ width: layout.coverGap }} />;
}

// Fila horizontal de portadas con su título de sección (sustituye a
// MediaRail y SectionHeader). En móvil cada portada mide 112; en tabletas
// crece con las columnas de useGridColumns como las rejillas.
export function CoverRow({ title, subtitle, items, onTitlePress }: Props) {
  const { layout } = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const columns = useGridColumns();
  const coverWidth = getCoverRowWidth(windowWidth, columns, layout);
  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<CoverRowItem>) => <CoverCard {...item} width={coverWidth} />,
    [coverWidth],
  );

  return (
    <>
      <SectionTitle title={title} subtitle={subtitle} onPress={onTitlePress} />
      <FlatList
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: layout.screenPadding }}
        data={items}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        ItemSeparatorComponent={RowGap}
      />
    </>
  );
}
