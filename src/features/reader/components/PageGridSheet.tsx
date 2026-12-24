import React from 'react';
import { FlatList, Image, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { BookPage } from '@shared/types/komga';
import { PageSource } from '../types';

interface Props {
  visible: boolean;
  onClose: () => void;
  pages: BookPage[];
  activeIndex: number;
  topInset: number;
  getPageSource: (page: BookPage) => PageSource;
  onSelectPage: (pageIndex: number) => void;
}

export function PageGridSheet({
  visible,
  onClose,
  pages,
  activeIndex,
  topInset,
  getPageSource,
  onSelectPage,
}: Props) {
  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[styles.gridContainer, { paddingTop: topInset }]}>
        <View style={styles.gridHeader}>
          <Text style={styles.gridTitle}>Páginas</Text>
          <TouchableOpacity accessibilityRole="button" accessibilityLabel="Cerrar" onPress={onClose}>
            <Text style={styles.gridCloseText}>Cerrar</Text>
          </TouchableOpacity>
        </View>
        <FlatList
          data={pages}
          numColumns={4}
          keyExtractor={page => String(page.number)}
          contentContainerStyle={styles.gridList}
          renderItem={({ item: page, index }) => (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={`Página ${index + 1}`}
              style={[styles.gridItem, index === activeIndex && styles.gridItemActive]}
              onPress={() => onSelectPage(index)}>
              <Image source={getPageSource(page)} style={styles.gridThumb} resizeMode="cover" />
              <Text style={styles.gridPageNumber}>{index + 1}</Text>
            </TouchableOpacity>
          )}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  gridContainer: { flex: 1, backgroundColor: '#000' },
  gridHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  gridTitle: { color: '#fff', fontSize: 18, fontWeight: '700' },
  gridCloseText: { color: '#0A84FF', fontSize: 15, fontWeight: '600' },
  gridList: { paddingHorizontal: 8, paddingBottom: 24 },
  gridItem: { width: '25%', padding: 6 },
  gridItemActive: { opacity: 0.6 },
  gridThumb: {
    width: '100%',
    aspectRatio: 2 / 3,
    borderRadius: 6,
    backgroundColor: '#1c1c1e',
  },
  gridPageNumber: { color: '#9b9ba1', fontSize: 11, textAlign: 'center', marginTop: 4 },
});
