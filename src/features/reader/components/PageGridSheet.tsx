import React, { useMemo } from 'react';
import {
  FlatList,
  Image,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { useTheme } from '@shared/theme';
import { BookPage } from '@shared/types/komga';
import { PageSource } from '../types';
import {
  READER_BAR_BACKGROUND,
  READER_LINK,
  READER_SHEET_BACKGROUND,
  READER_TEXT,
  READER_TEXT_SECONDARY,
} from '../readerTheme';

interface Props {
  visible: boolean;
  onClose: () => void;
  pages: BookPage[];
  activeIndex: number;
  topInset: number;
  leftInset: number;
  rightInset: number;
  getThumbnailSource: (page: BookPage) => PageSource;
  onSelectPage: (pageIndex: number) => void;
}

export function PageGridSheet({
  visible,
  onClose,
  pages,
  activeIndex,
  topInset,
  leftInset,
  rightInset,
  getThumbnailSource,
  onSelectPage,
}: Props) {
  const { typography, layout, spacing } = useTheme();
  const { width } = useWindowDimensions();
  const columns = width >= 600 ? 6 : 4;
  const itemStyle = useMemo(
    () => ({ width: `${100 / columns}%` as `${number}%` }),
    [columns],
  );

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.gridContainer, { paddingTop: topInset }]}>
        <View
          style={[
            styles.gridHeader,
            {
              paddingLeft: Math.max(layout.screenPadding, leftInset + spacing.md),
              paddingRight: Math.max(layout.screenPadding, rightInset + spacing.md),
            },
          ]}>
          <Text accessibilityRole="header" style={[typography.sectionTitle, styles.gridTitle]}>
            Páginas
          </Text>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Cerrar cuadrícula de páginas"
            onPress={onClose}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Text style={[typography.bodyStrong, styles.gridCloseText]}>Cerrar</Text>
          </TouchableOpacity>
        </View>
        <FlatList
          key={`pages-${columns}`}
          data={pages}
          numColumns={columns}
          keyExtractor={page => String(page.number)}
          contentContainerStyle={styles.gridList}
          initialNumToRender={16}
          maxToRenderPerBatch={16}
          windowSize={7}
          removeClippedSubviews
          renderItem={({ item: page, index }) => (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={`Página ${index + 1}`}
              accessibilityState={{ selected: index === activeIndex }}
              style={[styles.gridItem, itemStyle, index === activeIndex && styles.gridItemActive]}
              onPress={() => onSelectPage(index)}>
              <Image
                source={getThumbnailSource(page)}
                style={styles.gridThumb}
                resizeMode="cover"
              />
              <Text style={[typography.caption, styles.gridPageNumber]}>{index + 1}</Text>
            </TouchableOpacity>
          )}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  gridContainer: { flex: 1, backgroundColor: READER_BAR_BACKGROUND },
  gridHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 12,
  },
  gridTitle: { color: READER_TEXT },
  gridCloseText: { color: READER_LINK },
  gridList: { paddingHorizontal: 8, paddingBottom: 24 },
  gridItem: { padding: 6 },
  gridItemActive: { opacity: 0.55 },
  gridThumb: {
    width: '100%',
    aspectRatio: 2 / 3,
    borderRadius: 6,
    backgroundColor: READER_SHEET_BACKGROUND,
  },
  gridPageNumber: { color: READER_TEXT_SECONDARY, textAlign: 'center', marginTop: 4 },
});
