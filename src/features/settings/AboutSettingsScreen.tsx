import React from 'react';
import { Linking, Text } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import pkg from '../../../package.json';
import { RootStackParamList } from '@navigation/types';
import { useTheme } from '@shared/theme';
import { ActionRow, SettingsCard, SettingsPage, SettingsRow, SectionLabel } from './components/SettingsUI';

type Props = NativeStackScreenProps<RootStackParamList, 'SettingsAbout'>;

export function AboutSettingsScreen({ navigation }: Props) {
  const { colors, typography } = useTheme();
  return (
    <SettingsPage title="Acerca de" onBack={() => navigation.goBack()}>
      <SectionLabel>VERSIÓN</SectionLabel>
      <SettingsCard>
        <SettingsRow>
          <Text style={[typography.body, { color: colors.label }]}>Bunker616</Text>
          <Text style={[typography.body, { color: colors.secondaryLabel }]}>v{pkg.version}</Text>
        </SettingsRow>
      </SettingsCard>

      <SectionLabel>PROYECTO</SectionLabel>
      <ActionRow
        label="Código y licencias en GitHub"
        onPress={() => Linking.openURL('https://github.com/ale-dm/bunker616')}
      />
    </SettingsPage>
  );
}
