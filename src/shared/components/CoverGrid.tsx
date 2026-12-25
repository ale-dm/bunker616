import React, { useCallback } from 'react';
import {
  FlatList,
  ListRenderItemInfo,
  RefreshControl,
  StyleProp,
  StyleSheet,
  useWindowDimensions,
  View,
  ViewStyle,
} from 'react-native';
import { useTheme } from '@shared/theme';
import { getGridCardWidth, useGridColumns } from '@shared/utils/useGridColumns';

export type CoverGridViewMode = 'grid' | 'list';

export interface CoverGridLayout {
  cardWidth: number;
  columns: number;
  viewMode: CoverGridViewMode;
}

interface Props<T> {
  data: readonly T[];
  keyExtractor: (item: T, index: number) => string;
  renderItem: (item: T, index: number, layout: CoverGridLayout) => React.ReactElement;
  viewMode?: CoverGridViewMode;
  header?: React.ReactElement | null;
  empty?: React.ReactElement | null;
  footer?: React.ReactElement | null;
  refreshing?: boolean;
  onRefresh?: () => void;
  onEndReached?: () => void;
  contentContainerStyle?: StyleProp<ViewStyle>;
}

function ListSeparator() {
  const { colors } = useTheme();
  return <View style={[styles.separator, { backgroundColor: colors.separator }]} />;
}

// Cuadrícula o lista virtualizada de portadas con los márgenes del rediseño.
// Se vuelve a montar al girar o cambiar el número de columnas (igual que las
// demás rejillas) y entrega a cada celda su ancho ya calculado (#120, #121).
export function CoverGrid<T>({
  data,
  keyExtractor,
  renderItem,
  viewMode = 'grid',
  header,
  empty,
  footer,
  refreshing = false,
  onRefresh,
  onEndReached,
  contentContainerStyle,
}: Props<T>) {
  const { colors, layout, spacing } = useTheme();
  const columns = useGridColumns();
  const { width: windowWidth } = useWindowDimensions();
  const cardWidth = getGridCardWidth(
    windowWidth,
    columns,
    layout.screenPadding,
    layout.coverGap,
  );
  const numColumns = viewMode === 'grid' ? columns : 1;

  const renderFlatItem = useCallback(
    ({ item, index }: ListRenderItemInfo<T>) =>
      renderItem(item, index, { cardWidth, columns, viewMode }),
    [renderItem, cardWidth, columns, viewMode],
  );

  return (
    <FlatList
      key={viewMode === 'grid' ? `grid-${columns}` : 'list'}
      data={data}
      keyExtractor={keyExtractor}
      numColumns={numColumns}
      columnWrapperStyle={viewMode === 'grid' ? { columnGap: layout.coverGap } : undefined}
      renderItem={renderFlatItem}
      ListHeaderComponent={header ?? undefined}
      ListEmptyComponent={empty ?? undefined}
      ListFooterComponent={footer ?? undefined}
      ItemSeparatorComponent={viewMode === 'list' ? ListSeparator : undefined}
      contentContainerStyle={[
        styles.contentContainer,
        {
          paddingHorizontal: layout.screenPadding,
          paddingTop: spacing.lg,
          paddingBottom: spacing.xl,
        },
        contentContainerStyle,
      ]}
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.textHighlight}
          />
        ) : undefined
      }
      onEndReached={onEndReached ? () => onEndReached() : undefined}
      onEndReachedThreshold={0.5}
    />
  );
}

const styles = StyleSheet.create({
  separator: { height: 1 },
  contentContainer: { flexGrow: 1 },
});
