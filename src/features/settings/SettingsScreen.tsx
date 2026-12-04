import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import pkg from '../../../package.json';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SettingsScreenProps } from '@navigation/types';
import { useAuth } from '@features/auth/AuthContext';
import { isBiometrySupported } from '@features/auth/appLock';
import { getDefaultReadingDirection, ReadingDirection } from '@features/reader/readingDirection';
import { formatBytes } from '@features/offline/offlineStore';
import { useOfflineRecords } from '@features/offline/useOfflineBook';
import { useTheme } from '@shared/theme';
import { SectionLabel } from './components/SettingsUI';

const DIRECTION_LABELS: Record<ReadingDirection, string> = {
  ltr: 'Occidental',
  rtl: 'Manga (RTL)',
};

const THEME_LABELS = { system: 'Sistema', light: 'Claro', dark: 'Oscuro' } as const;

interface MenuRowProps {
  label: string;
  subtitle?: string;
  onPress: () => void;
  first?: boolean;
}

function MenuRow({ label, subtitle, onPress, first }: MenuRowProps) {
  const { colors, typography } = useTheme();
  return (
    <TouchableOpacity
      accessibilityRole="button"
      onPress={onPress}
      style={[
        styles.row,
        !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.separator },
      ]}>
      <View style={styles.rowText}>
        <Text style={[typography.body, { color: colors.label, fontWeight: '500' }]}>{label}</Text>
        {!!subtitle && (
          <Text style={[typography.footnote, { color: colors.secondaryLabel, marginTop: 1 }]} numberOfLines={1}>
            {subtitle}
          </Text>
        )}
      </View>
      <Text style={[typography.title, { color: colors.tertiaryLabel, fontWeight: '400' }]}>›</Text>
    </TouchableOpacity>
  );
}

export function SettingsScreen({ navigation }: SettingsScreenProps) {
  const { servers, activeServer } = useAuth();
  const { colors, spacing, radii, typography, preference } = useTheme();
  const insets = useSafeAreaInsets();
  const [biometrySupported, setBiometrySupported] = useState(false);
  const [readingDirection, setReadingDirection] = useState<ReadingDirection>('ltr');
  const offlineRecords = useOfflineRecords();
  const offlineBytes = offlineRecords.reduce((sum, record) => sum + record.bytes, 0);

  useEffect(() => {
    isBiometrySupported().then(setBiometrySupported);
    getDefaultReadingDirection().then(setReadingDirection);
  }, []);

  return (
    <View style={[styles.container, { backgroundColor: colors.background, paddingTop: insets.top }]}>
      <Text style={[typography.largeTitle, { color: colors.label, paddingHorizontal: spacing.lg, marginTop: spacing.sm }]}>
        Ajustes
      </Text>

      <View style={{ paddingHorizontal: spacing.lg, marginTop: spacing.xl }}>
        <SectionLabel>CUENTA</SectionLabel>
        <View style={[styles.card, { backgroundColor: colors.secondaryBackground, borderRadius: radii.md }]}>
          <MenuRow
            first
            label="Servidores"
            subtitle={
              activeServer
                ? `${activeServer.baseUrl} · ${servers.length} ${servers.length === 1 ? 'servidor' : 'servidores'}`
                : 'Sin servidor'
            }
            onPress={() => navigation.navigate('SettingsServers')}
          />
        </View>

        <SectionLabel>PREFERENCIAS</SectionLabel>
        <View style={[styles.card, { backgroundColor: colors.secondaryBackground, borderRadius: radii.md }]}>
          <MenuRow
            first
            label="Lectura"
            subtitle={DIRECTION_LABELS[readingDirection]}
            onPress={() => navigation.navigate('SettingsReading')}
          />
          <MenuRow
            label="Apariencia"
            subtitle={THEME_LABELS[preference]}
            onPress={() => navigation.navigate('SettingsAppearance')}
          />
          <MenuRow
            label="Sin conexión y descargas"
            subtitle={`${offlineRecords.length} ${offlineRecords.length === 1 ? 'descarga' : 'descargas'} · ${formatBytes(
              offlineBytes,
            )}`}
            onPress={() => navigation.navigate('SettingsOffline')}
          />
        </View>

        <SectionLabel>DATOS</SectionLabel>
        <View style={[styles.card, { backgroundColor: colors.secondaryBackground, borderRadius: radii.md }]}>
          <MenuRow first label="Copia de seguridad y caché" onPress={() => navigation.navigate('SettingsData')} />
          {biometrySupported && (
            <MenuRow label="Seguridad" onPress={() => navigation.navigate('SettingsSecurity')} />
          )}
          <MenuRow label="Acerca de" subtitle={`v${pkg.version}`} onPress={() => navigation.navigate('SettingsAbout')} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  card: { paddingHorizontal: 14 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
  },
  rowText: { flex: 1, marginRight: 12 },
});
