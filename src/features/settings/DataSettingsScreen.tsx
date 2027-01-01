import React, { useEffect, useState } from 'react';
import { Text, TouchableOpacity } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '@navigation/types';
import { clearPrefetchCache, prefetchCacheBytes } from '@features/reader/pagePrefetch';
import { formatBytes } from '@features/offline/offlineStore';
import { showAlert } from '@shared/components';
import { useTheme } from '@shared/theme';
import { exportBackup } from './backup';
import { restoreBackupFromFile } from './restoreBackup';
import { ActionRow, SettingsCard, SettingsPage, SettingsRow, SectionLabel } from './components/SettingsUI';

type Props = NativeStackScreenProps<RootStackParamList, 'SettingsData'>;

export function DataSettingsScreen({ navigation }: Props) {
  const { colors, spacing, typography } = useTheme();
  const [prefetchBytes, setPrefetchBytes] = useState(0);

  const refreshPrefetchBytes = () => {
    prefetchCacheBytes()
      .then(setPrefetchBytes)
      .catch(() => setPrefetchBytes(0));
  };

  useEffect(() => {
    refreshPrefetchBytes();
  }, []);

  const onExport = async () => {
    try {
      const fileName = await exportBackup();
      showAlert('Copia guardada', `Se ha guardado ${fileName} en la carpeta Descargas.`);
    } catch (error) {
      showAlert('No se pudo exportar', error instanceof Error ? error.message : 'Error desconocido');
    }
  };

  const onImport = () => {
    showAlert(
      'Importar copia',
      'Los datos de la copia reemplazarán los ajustes, marcadores, favoritos, listas y notas actuales. ¿Continuar?',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Importar',
          style: 'destructive',
          onPress: async () => {
            try {
              const result = await restoreBackupFromFile();
              if (result) {
                showAlert(
                  'Copia importada',
                  `Se han restaurado ${result.restored} apartados. Cierra y vuelve a abrir la app para aplicar los cambios.`,
                );
              }
            } catch (error) {
              showAlert('No se pudo importar', error instanceof Error ? error.message : 'Error desconocido');
            }
          },
        },
      ],
    );
  };

  return (
    <SettingsPage title="Datos" onBack={() => navigation.goBack()}>
      <SectionLabel>COPIA DE SEGURIDAD</SectionLabel>
      <ActionRow label="Exportar copia a Descargas" onPress={onExport} />
      <ActionRow label="Importar copia desde archivo" onPress={onImport} />

      <SectionLabel>CACHÉ</SectionLabel>
      <SettingsCard>
        <SettingsRow>
          <Text style={[typography.body, { color: colors.text, flex: 1, marginRight: spacing.sm }]}>
            Páginas precargadas · {formatBytes(prefetchBytes)}
          </Text>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Borrar páginas precargadas"
            onPress={async () => {
              await clearPrefetchCache();
              refreshPrefetchBytes();
            }}>
            <Text style={[typography.bodyStrong, { color: colors.danger }]}>Borrar</Text>
          </TouchableOpacity>
        </SettingsRow>
      </SettingsCard>
    </SettingsPage>
  );
}
