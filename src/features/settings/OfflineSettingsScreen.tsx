import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '@navigation/types';
import { deleteOfflineBook, formatBytes } from '@features/offline/offlineStore';
import {
  getAutoOfflineMode,
  getOfflineMode,
  setAutoOfflineMode,
  setOfflineMode,
} from '@features/offline/offlineMode';
import {
  getAutoDownloadCount,
  getAutoDownloadWifiOnly,
  MAX_AUTO_DOWNLOAD_COUNT,
  MIN_AUTO_DOWNLOAD_COUNT,
  setAutoDownloadCount,
  setAutoDownloadWifiOnly,
} from '@features/offline/autoDownloadPrefs';
import { useOfflineRecords } from '@features/offline/useOfflineBook';
import { useTheme } from '@shared/theme';
import { SettingsCard, SettingsPage, SettingsRow, SectionLabel, SwitchRow } from './components/SettingsUI';

type Props = NativeStackScreenProps<RootStackParamList, 'SettingsOffline'>;

export function OfflineSettingsScreen({ navigation }: Props) {
  const { colors, spacing, typography } = useTheme();
  const [offlineMode, setOfflineModeState] = useState(false);
  const [autoOffline, setAutoOfflineState] = useState(true);
  const [autoCount, setAutoCount] = useState(3);
  const [wifiOnly, setWifiOnly] = useState(true);
  const records = useOfflineRecords();
  const bytes = records.reduce((sum, record) => sum + record.bytes, 0);

  useEffect(() => {
    getOfflineMode().then(setOfflineModeState);
    getAutoOfflineMode().then(setAutoOfflineState);
    getAutoDownloadCount().then(setAutoCount);
    getAutoDownloadWifiOnly().then(setWifiOnly);
  }, []);

  const changeAutoCount = (delta: number) => {
    const next = Math.min(MAX_AUTO_DOWNLOAD_COUNT, Math.max(MIN_AUTO_DOWNLOAD_COUNT, autoCount + delta));
    setAutoCount(next);
    setAutoDownloadCount(next);
  };

  const onToggleWifiOnly = (value: boolean) => {
    setWifiOnly(value);
    setAutoDownloadWifiOnly(value);
  };

  const onToggleOfflineMode = (value: boolean) => {
    setOfflineModeState(value);
    setOfflineMode(value);
  };

  const onToggleAutoOffline = (value: boolean) => {
    setAutoOfflineState(value);
    setAutoOfflineMode(value);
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
      <SwitchRow
        label="Pasar sola a lo descargado si no hay servidor"
        accessibilityLabel="Pasar automáticamente al modo sin conexión si el servidor no responde"
        value={autoOffline}
        onValueChange={onToggleAutoOffline}
      />
      <Text style={[typography.footnote, { color: colors.secondaryLabel, marginBottom: spacing.sm }]}>
        Si el servidor no responde, muestra solo lo descargado y vuelve al recuperarse. El modo
        activado a mano no se desactiva solo.
      </Text>

      <SectionLabel>DESCARGA AUTOMÁTICA</SectionLabel>
      <SettingsCard>
        <SettingsRow>
          <Text style={[typography.body, styles.autoLabel, { color: colors.label }]}>
            Números sin leer por delante
          </Text>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Quitar un número"
            disabled={autoCount <= MIN_AUTO_DOWNLOAD_COUNT}
            onPress={() => changeAutoCount(-1)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={{ paddingHorizontal: spacing.sm }}>
            <Text
              style={[
                typography.title,
                { color: autoCount <= MIN_AUTO_DOWNLOAD_COUNT ? colors.tertiaryLabel : colors.textHighlight },
              ]}>
              −
            </Text>
          </TouchableOpacity>
          <Text accessibilityLabel={`${autoCount} números`} style={[typography.body, styles.autoCount, { color: colors.label }]}>
            {autoCount}
          </Text>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Añadir un número"
            disabled={autoCount >= MAX_AUTO_DOWNLOAD_COUNT}
            onPress={() => changeAutoCount(1)}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            style={{ paddingHorizontal: spacing.sm }}>
            <Text
              style={[
                typography.title,
                { color: autoCount >= MAX_AUTO_DOWNLOAD_COUNT ? colors.tertiaryLabel : colors.textHighlight },
              ]}>
              +
            </Text>
          </TouchableOpacity>
        </SettingsRow>
      </SettingsCard>
      <SwitchRow
        label="Descargar solo con wifi"
        accessibilityLabel="Descargar automáticamente solo con wifi"
        value={wifiOnly}
        onValueChange={onToggleWifiOnly}
      />
      <Text style={[typography.footnote, { color: colors.secondaryLabel, marginBottom: spacing.sm }]}>
        Se activa serie por serie desde sus opciones. Las descargas manuales no se ven afectadas.
      </Text>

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

const styles = StyleSheet.create({
  autoLabel: { flex: 1, marginRight: 8 },
  autoCount: { minWidth: 20, textAlign: 'center' },
});
