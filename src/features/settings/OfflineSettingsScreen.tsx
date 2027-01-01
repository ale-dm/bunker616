import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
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
import {
  clearImageCache,
  getImageCacheBytes,
  isImageCacheAvailable,
} from '@shared/native/appNative';
import { showAlert } from '@shared/components';
import { useTheme } from '@shared/theme';
import { SettingsCard, SettingsPage, SettingsRow, SectionLabel, SwitchRow } from './components/SettingsUI';

type Props = NativeStackScreenProps<RootStackParamList, 'SettingsOffline'>;

type ImageCacheState = 'unavailable' | 'loading' | 'ready' | 'error';

export function OfflineSettingsScreen({ navigation }: Props) {
  const { colors, spacing, typography } = useTheme();
  const [offlineMode, setOfflineModeState] = useState(false);
  const [autoOffline, setAutoOfflineState] = useState(true);
  const [autoCount, setAutoCount] = useState(3);
  const [wifiOnly, setWifiOnly] = useState(true);
  const [imageCacheState, setImageCacheState] = useState<ImageCacheState>(() =>
    isImageCacheAvailable() ? 'loading' : 'unavailable',
  );
  const [imageCacheBytes, setImageCacheBytes] = useState(0);
  const [clearingImageCache, setClearingImageCache] = useState(false);
  const mountedRef = useRef(true);
  const confirmingCacheClearRef = useRef(false);
  const clearingCacheRef = useRef(false);
  const records = useOfflineRecords();
  const bytes = records.reduce((sum, record) => sum + record.bytes, 0);

  useEffect(() => {
    getOfflineMode().then(setOfflineModeState);
    getAutoOfflineMode().then(setAutoOfflineState);
    getAutoDownloadCount().then(setAutoCount);
    getAutoDownloadWifiOnly().then(setWifiOnly);
  }, []);

  const refreshImageCache = useCallback(() => {
    if (!isImageCacheAvailable()) {
      setImageCacheState('unavailable');
      return;
    }
    setImageCacheState('loading');
    getImageCacheBytes()
      .then(next => {
        if (!mountedRef.current) {
          return;
        }
        if (next === null) {
          setImageCacheState('unavailable');
          return;
        }
        setImageCacheBytes(next);
        setImageCacheState('ready');
      })
      .catch(() => {
        if (mountedRef.current) {
          setImageCacheState('error');
        }
      });
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    refreshImageCache();
    return () => {
      mountedRef.current = false;
    };
  }, [refreshImageCache]);

  const runClearImageCache = async () => {
    if (clearingCacheRef.current) {
      return;
    }
    clearingCacheRef.current = true;
    confirmingCacheClearRef.current = false;
    setClearingImageCache(true);
    try {
      const remaining = await clearImageCache();
      if (!mountedRef.current) {
        return;
      }
      if (remaining === null) {
        setImageCacheState('unavailable');
      } else {
        setImageCacheBytes(remaining);
        setImageCacheState('ready');
      }
    } catch {
      if (mountedRef.current) {
        showAlert(
          'No se pudo borrar',
          'No se pudo borrar la caché de imágenes. Inténtalo de nuevo.',
        );
      }
    } finally {
      clearingCacheRef.current = false;
      if (mountedRef.current) {
        setClearingImageCache(false);
      }
    }
  };

  const confirmClearImageCache = () => {
    if (
      confirmingCacheClearRef.current ||
      clearingCacheRef.current ||
      imageCacheState !== 'ready' ||
      imageCacheBytes <= 0
    ) {
      return;
    }
    confirmingCacheClearRef.current = true;
    showAlert(
      'Borrar caché de imágenes',
      'Se borrarán las portadas y miniaturas guardadas. Sin conexión no volverán a verse hasta tener conexión. Las descargas para leer sin conexión no se tocan.',
      [
        {
          text: 'Cancelar',
          style: 'cancel',
          onPress: () => {
            confirmingCacheClearRef.current = false;
          },
        },
        {
          text: 'Borrar',
          style: 'destructive',
          onPress: () => {
            runClearImageCache();
          },
        },
      ],
      {
        cancelable: true,
        onDismiss: () => {
          confirmingCacheClearRef.current = false;
        },
      },
    );
  };

  const canClearImageCache =
    imageCacheState === 'ready' && imageCacheBytes > 0 && !clearingImageCache;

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
    showAlert('Borrar descarga', `¿Quitar "${title}" del almacenamiento del móvil?`, [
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
      <Text style={[typography.meta, { color: colors.textSecondary, marginBottom: spacing.sm }]}>
        Si el servidor no responde, muestra solo lo descargado y vuelve al recuperarse. El modo
        activado a mano no se desactiva solo.
      </Text>

      <SectionLabel>DESCARGA AUTOMÁTICA</SectionLabel>
      <SettingsCard>
        <SettingsRow>
          <Text style={[typography.body, styles.autoLabel, { color: colors.text }]}>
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
                typography.sectionTitle,
                { color: autoCount <= MIN_AUTO_DOWNLOAD_COUNT ? colors.textTertiary : colors.textHighlight },
              ]}>
              −
            </Text>
          </TouchableOpacity>
          <Text accessibilityLabel={`${autoCount} números`} style={[typography.body, styles.autoCount, { color: colors.text }]}>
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
                typography.sectionTitle,
                { color: autoCount >= MAX_AUTO_DOWNLOAD_COUNT ? colors.textTertiary : colors.textHighlight },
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
      <Text style={[typography.meta, { color: colors.textSecondary, marginBottom: spacing.sm }]}>
        Se activa serie por serie desde sus opciones. Las descargas manuales no se ven afectadas.
      </Text>

      <SectionLabel>{`DESCARGAS · ${formatBytes(bytes)}`}</SectionLabel>
      <SettingsCard>
        {records.length === 0 ? (
          <Text style={[typography.meta, { color: colors.textSecondary }]}>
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
                <Text style={[typography.body, { color: colors.text }]} numberOfLines={1}>
                  {record.title}
                </Text>
                <Text style={[typography.meta, { color: colors.textSecondary }]}>
                  {formatBytes(record.bytes)} · {record.pages.length} páginas
                </Text>
              </View>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel={`Borrar ${record.title}`}
                onPress={() => confirmDelete(record.bookId, record.title)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Text style={[typography.metaStrong, { color: colors.danger }]}>Borrar</Text>
              </TouchableOpacity>
            </View>
          ))
        )}
      </SettingsCard>

      {imageCacheState !== 'unavailable' && (
        <>
          <SectionLabel>CACHÉ DE IMÁGENES</SectionLabel>
          <SettingsCard>
            <SettingsRow>
              {imageCacheState === 'error' ? (
                <>
                  <Text style={[typography.body, styles.cacheLabel, { color: colors.text }]}>
                    No se pudo calcular el tamaño de la caché de imágenes.
                  </Text>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Reintentar cálculo de la caché de imágenes"
                    onPress={refreshImageCache}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <Text style={[typography.bodyStrong, { color: colors.textHighlight }]}>Reintentar</Text>
                  </TouchableOpacity>
                </>
              ) : (
                <>
                  <Text style={[typography.body, styles.cacheLabel, { color: colors.text }]}>
                    {imageCacheState === 'loading'
                      ? 'Imágenes en caché · Calculando…'
                      : `Imágenes en caché · ${
                          clearingImageCache ? 'Borrando…' : formatBytes(imageCacheBytes)
                        }`}
                  </Text>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Borrar caché de imágenes"
                    accessibilityState={{ disabled: !canClearImageCache }}
                    disabled={!canClearImageCache}
                    onPress={confirmClearImageCache}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <Text
                      style={[
                        typography.bodyStrong,
                        { color: canClearImageCache ? colors.danger : colors.textTertiary },
                      ]}>
                      Borrar
                    </Text>
                  </TouchableOpacity>
                </>
              )}
            </SettingsRow>
          </SettingsCard>
          <Text style={[typography.meta, { color: colors.textSecondary, marginBottom: spacing.sm }]}>
            Se volverán a descargar al usarlas; sin conexión no se verán hasta recuperar la conexión.
            Las descargas para leer sin conexión no se tocan.
          </Text>
        </>
      )}
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  autoLabel: { flex: 1, marginRight: 8 },
  autoCount: { minWidth: 20, textAlign: 'center' },
  cacheLabel: { flex: 1, marginRight: 8 },
});
