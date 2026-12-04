import React, { useEffect, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '@navigation/types';
import {
  getDefaultReadingDirection,
  ReadingDirection,
  setDefaultReadingDirection,
} from '@features/reader/readingDirection';
import {
  getAutoNextEnabled,
  getNightDimmingEnabled,
  getVolumePageTurnEnabled,
  setAutoNextEnabled,
  setNightDimmingEnabled,
  setVolumePageTurnEnabled,
} from '@features/reader/readerPrefs';
import { getNewIssueAlertsEnabled, setNewIssueAlertsEnabled } from '@features/notifications/newIssueAlerts';
import { getReadStats, getSessionStats, ReadStats, SessionStats } from '@features/history/readingLog';
import { requestNotificationPermission } from '@shared/native/appNative';
import { SegmentedControl } from '@shared/components';
import { useTheme } from '@shared/theme';
import { SettingsCard, SettingsPage, SettingsRow, SectionLabel, SwitchRow } from './components/SettingsUI';

type Props = NativeStackScreenProps<RootStackParamList, 'SettingsReading'>;

const DIRECTION_OPTIONS: { value: ReadingDirection; label: string }[] = [
  { value: 'ltr', label: 'Occidental' },
  { value: 'rtl', label: 'Manga (RTL)' },
];

export function ReadingSettingsScreen({ navigation }: Props) {
  const { colors, spacing, typography } = useTheme();
  const [readingDirection, setReadingDirection] = useState<ReadingDirection>('ltr');
  const [autoNext, setAutoNextState] = useState(false);
  const [volumePageTurn, setVolumePageTurnState] = useState(false);
  const [nightDimming, setNightDimming] = useState(false);
  const [newIssueAlerts, setNewIssueAlertsState] = useState(false);
  const [readStats, setReadStats] = useState<ReadStats | null>(null);
  const [sessionStats, setSessionStats] = useState<SessionStats | null>(null);

  useEffect(() => {
    getDefaultReadingDirection().then(setReadingDirection);
    getAutoNextEnabled().then(setAutoNextState);
    getVolumePageTurnEnabled().then(setVolumePageTurnState);
    getNightDimmingEnabled().then(setNightDimming);
    getNewIssueAlertsEnabled().then(setNewIssueAlertsState);
    getReadStats().then(setReadStats);
    getSessionStats().then(setSessionStats);
  }, []);

  const onChangeDirection = (direction: ReadingDirection) => {
    setReadingDirection(direction);
    setDefaultReadingDirection(direction);
  };

  const onToggleNightDimming = (value: boolean) => {
    setNightDimming(value);
    setNightDimmingEnabled(value);
  };

  return (
    <SettingsPage title="Lectura" onBack={() => navigation.goBack()}>
      <SectionLabel>DIRECCIÓN</SectionLabel>
      <SegmentedControl options={DIRECTION_OPTIONS} value={readingDirection} onChange={onChangeDirection} />

      <SectionLabel>COMPORTAMIENTO</SectionLabel>
      <SwitchRow
        label="Abrir el siguiente número al terminar"
        value={autoNext}
        onValueChange={value => {
          setAutoNextState(value);
          setAutoNextEnabled(value);
        }}
      />
      <SwitchRow
        label="Pasar páginas con el volumen"
        value={volumePageTurn}
        onValueChange={value => {
          setVolumePageTurnState(value);
          setVolumePageTurnEnabled(value);
        }}
      />
      <SwitchRow label="Atenuar la pantalla de noche" value={nightDimming} onValueChange={onToggleNightDimming} />
      <SwitchRow
        label="Avisar de números nuevos de tus favoritos"
        value={newIssueAlerts}
        onValueChange={async value => {
          if (value && !(await requestNotificationPermission())) {
            Alert.alert(
              'Sin permiso',
              'Activa las notificaciones de Bunker616 en los ajustes de Android para recibir avisos.',
            );
            return;
          }
          setNewIssueAlertsState(value);
          await setNewIssueAlertsEnabled(value);
        }}
      />

      {readStats && (
        <>
          <SectionLabel>ESTADÍSTICAS</SectionLabel>
          <SettingsCard>
            <SettingsRow>
              <Text style={[typography.body, { color: colors.label }]}>Páginas hoy</Text>
              <Text style={[typography.body, { color: colors.label, fontWeight: '600' }]}>{readStats.today}</Text>
            </SettingsRow>
            <SettingsRow>
              <Text style={[typography.body, { color: colors.label, marginTop: spacing.xs }]}>Racha</Text>
              <Text style={[typography.body, { color: colors.label, fontWeight: '600', marginTop: spacing.xs }]}>
                {readStats.streak} {readStats.streak === 1 ? 'día' : 'días'}
              </Text>
            </SettingsRow>
            <Text style={[typography.footnote, { color: colors.secondaryLabel, marginTop: spacing.xs }]}>
              Últimos 7 días: {readStats.last7Days.join(' · ')} páginas
            </Text>
            {sessionStats && (
              <Text style={[typography.footnote, { color: colors.secondaryLabel, marginTop: spacing.xs }]}>
                {sessionStats.sessions} {sessionStats.sessions === 1 ? 'sesión' : 'sesiones'} ·{' '}
                {sessionStats.totalMinutes} min · {sessionStats.rereadBooks}{' '}
                {sessionStats.rereadBooks === 1 ? 'número releído' : 'números releídos'}
              </Text>
            )}
          </SettingsCard>
        </>
      )}

      <View style={{ height: spacing.xl }} />
    </SettingsPage>
  );
}
