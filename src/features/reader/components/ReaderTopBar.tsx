import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

interface Props {
  title: string;
  activeIndex: number;
  pageCount: number;
  topInset: number;
  onBack: () => void;
  onMore: () => void;
  onOpenPageGrid: () => void;
}

export function ReaderTopBar({
  title,
  activeIndex,
  pageCount,
  topInset,
  onBack,
  onMore,
  onOpenPageGrid,
}: Props) {
  return (
    <View style={[styles.overlayTop, { paddingTop: topInset + 8 }]}>
      <TouchableOpacity accessibilityRole="button" accessibilityLabel="Volver" onPress={onBack}>
        <Text style={styles.backButton}>‹ Volver</Text>
      </TouchableOpacity>
      <Text style={styles.overlayTitle} numberOfLines={1}>
        {title}
      </Text>
      <TouchableOpacity
        onPress={onMore}
        accessibilityRole="button"
        accessibilityLabel="Opciones del número"
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        style={styles.infoButton}>
        <Text style={styles.infoButtonText}>⋯</Text>
      </TouchableOpacity>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Abrir cuadrícula de páginas"
        onPress={onOpenPageGrid}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
        <Text style={styles.pageCounter}>
          {activeIndex + 1} / {pageCount}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  overlayTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 10,
    backgroundColor: 'rgba(0,0,0,0.65)',
  },
  backButton: { color: '#fff', fontSize: 16, marginRight: 12 },
  overlayTitle: { color: '#fff', fontSize: 14, flex: 1 },
  pageCounter: { color: '#c7c7d1', fontSize: 13, marginLeft: 12 },
  infoButton: { paddingHorizontal: 8 },
  infoButtonText: { color: '#fff', fontSize: 18 },
});
