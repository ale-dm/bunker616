import React from 'react';
import { Alert, FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList } from '@navigation/types';
import { deleteOfflineBook, formatBytes, OfflineBookRecord } from '@features/offline/offlineStore';
import { useOfflineRecords } from '@features/offline/useOfflineBook';
import { EmptyState } from '@shared/components';
import { useTheme } from '@shared/theme';

export function DownloadsSection() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { colors, spacing, radii, typography } = useTheme();
  const records = useOfflineRecords();
  const totalBytes = records.reduce((sum, record) => sum + record.bytes, 0);

  const openBook = (record: OfflineBookRecord) => {
    navigation.navigate('Reader', {
      bookId: record.bookId,
      title: record.title,
      seriesId: record.seriesId ?? '',
    });
  };

  const confirmDelete = (bookId: string, title: string) => {
    Alert.alert('Borrar descarga', `¿Quitar "${title}" del móvil?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Borrar', style: 'destructive', onPress: () => deleteOfflineBook(bookId) },
    ]);
  };

  return (
    <View style={{ flex: 1, paddingHorizontal: spacing.lg }}>
      <Text style={[typography.footnote, { color: colors.secondaryLabel, marginTop: spacing.md }]}>
        {records.length} {records.length === 1 ? 'número' : 'números'} · {formatBytes(totalBytes)}
      </Text>
      <FlatList
        data={records}
        keyExtractor={record => record.bookId}
        contentContainerStyle={{ paddingTop: spacing.sm, paddingBottom: spacing.xl }}
        ListEmptyComponent={<EmptyState message="No tienes números descargados. Puedes descargarlos desde el lector." />}
        renderItem={({ item }) => (
          <View style={[styles.row, { backgroundColor: colors.secondaryBackground, borderRadius: radii.md }]}>
            <TouchableOpacity
              accessibilityRole="button"
              onPress={() => openBook(item)}
              onLongPress={() => confirmDelete(item.bookId, item.title)}
              style={styles.openArea}>
              <Text style={[typography.body, { color: colors.label, fontWeight: '600' }]} numberOfLines={1}>
                {item.title}
              </Text>
              <Text style={[typography.footnote, { color: colors.secondaryLabel, marginTop: 2 }]}>
                {formatBytes(item.bytes)} · {item.pages.length} páginas
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={`Borrar ${item.title}`}
              onPress={() => confirmDelete(item.bookId, item.title)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Text style={[typography.footnote, { color: colors.danger }]}>Borrar</Text>
            </TouchableOpacity>
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', padding: 14, marginBottom: 8 },
  openArea: { flex: 1, marginRight: 12 },
});
