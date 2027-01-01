import React from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '@navigation/types';
import { deleteOfflineBook, formatBytes, OfflineBookRecord } from '@features/offline/offlineStore';
import { useOfflineRecords } from '@features/offline/useOfflineBook';
import { EmptyState, showAlert } from '@shared/components';
import { useTheme } from '@shared/theme';

export function DownloadsSection() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { colors, layout, spacing, radii, typography } = useTheme();
  const records = useOfflineRecords();
  const totalBytes = records.reduce((sum, record) => sum + record.bytes, 0);

  const openBook = (record: OfflineBookRecord) => {
    navigation.navigate('Comic', {
      bookId: record.bookId,
      title: record.title,
    });
  };

  const confirmDelete = (bookId: string, title: string) => {
    showAlert('Borrar descarga', `¿Quitar "${title}" del móvil?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Borrar', style: 'destructive', onPress: () => deleteOfflineBook(bookId) },
    ]);
  };

  return (
    <View style={{ flex: 1, paddingHorizontal: layout.screenPadding }}>
      <Text style={[typography.meta, { color: colors.textSecondary, marginTop: spacing.md }]}>
        {records.length} {records.length === 1 ? 'número' : 'números'} · {formatBytes(totalBytes)}
      </Text>
      <FlatList
        data={records}
        keyExtractor={record => record.bookId}
        contentContainerStyle={{ paddingTop: spacing.sm, paddingBottom: spacing.xl }}
        ListEmptyComponent={<EmptyState message="No tienes números descargados. Puedes descargarlos desde el lector." />}
        renderItem={({ item }) => (
          <View style={[styles.row, { backgroundColor: colors.floatingSurface, borderRadius: radii.lg }]}>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => openBook(item)}
              onLongPress={() => confirmDelete(item.bookId, item.title)}
              style={styles.openArea}>
              <Text style={[typography.bodyStrong, { color: colors.text }]} numberOfLines={1}>
                {item.title}
              </Text>
              <Text style={[typography.meta, { color: colors.textSecondary, marginTop: 2 }]}>
                {formatBytes(item.bytes)} · {item.pages.length} páginas
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={`Borrar ${item.title}`}
              onPress={() => confirmDelete(item.bookId, item.title)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Text style={[typography.metaStrong, { color: colors.danger }]}>Borrar</Text>
            </TouchableOpacity>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', padding: 16, marginBottom: 8 },
  openArea: { flex: 1, marginRight: 12 },
});
