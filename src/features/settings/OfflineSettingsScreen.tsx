import React, { useEffect, useState } from 'react';
import { Alert, Text, TouchableOpacity, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '@navigation/types';
import { deleteOfflineBook, formatBytes } from '@features/offline/offlineStore';
import { getOfflineMode, setOfflineMode } from '@features/offline/offlineMode';
import { useOfflineRecords } from '@features/offline/useOfflineBook';
import { useTheme } from '@shared/theme';
import { SettingsCard, SettingsPage, SectionLabel, SwitchRow } from './components/SettingsUI';

type Props = NativeStackScreenProps<RootStackParamList, 'SettingsOffline'>;

export function OfflineSettingsScreen({ navigation }: Props) {
  const { colors, spacing, typography } = useTheme();
  const [offlineMode, setOfflineModeState] = useState(false);
  const records = useOfflineRecords();
  const bytes = records.reduce((sum, record) => sum + record.bytes, 0);

  useEffect(() => {
    getOfflineMode().then(setOfflineModeState);
  }, []);

  const onToggleOfflineMode = (value: boolean) => {
    setOfflineModeState(value);
    setOfflineMode(value);
  };

  const confirmDelete = (bookId: string, title: string) => {
    Alert.alert('Borrar descarga', `¿Quitar "${title}" del almacenamiento del móvil?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Borrar', style: 'destructive', onPress: () => deleteOfflineBook(bookId) },
    ]);
  };

  return (
    <SettingsPage title="Sin conexión" onBack={() => navigation.goBack()}>
      <SectionLabel>MODO</SectionLabel>
      <SwitchRow
        label="Inicio solo con los números descargados"
        value={offlineMode}
        onValueChange={onToggleOfflineMode}
      />

      <SectionLabel>{`DESCARGAS · ${formatBytes(bytes)}`}</SectionLabel>
      <SettingsCard>
        {records.length === 0 ? (
          <Text style={[typography.footnote, { color: colors.secondaryLabel }]}>
            No hay números descargados. Puedes descargarlos desde el lector.
          </Text>
        ) : (
          records.map(record => (
            <View
              key={record.bookId}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingVertical: spacing.xs,
              }}>
              <View style={{ flex: 1, marginRight: spacing.md }}>
                <Text style={[typography.body, { color: colors.label }]} numberOfLines={1}>
                  {record.title}
                </Text>
                <Text style={[typography.footnote, { color: colors.secondaryLabel }]}>
                  {formatBytes(record.bytes)} · {record.pages.length} páginas
                </Text>
              </View>
              <TouchableOpacity accessibilityRole="button" onPress={() => confirmDelete(record.bookId, record.title)}>
                <Text style={[typography.footnote, { color: colors.danger }]}>Borrar</Text>
              </TouchableOpacity>
            </View>
          ))
        )}
      </SettingsCard>
    </SettingsPage>
  );
}
