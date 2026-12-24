import React from 'react';
import { FlatList, ListRenderItemInfo, View } from 'react-native';
import { useTheme } from '@shared/theme';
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

function renderItem({ item }: ListRenderItemInfo<CoverRowItem>) {
  return <CoverCard {...item} />;
}

function RowGap() {
  const { layout } = useTheme();
  return <View style={{ width: layout.coverGap }} />;
}

// Fila horizontal de portadas con su título de sección (sustituye a
// MediaRail y SectionHeader).
export function CoverRow({ title, subtitle, items, onTitlePress }: Props) {
  const { layout } = useTheme();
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
