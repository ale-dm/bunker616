import React from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '@navigation/types';
import { SegmentedControl } from '@shared/components';
import { ThemePreference, useTheme } from '@shared/theme';
import { SettingsPage, SectionLabel } from './components/SettingsUI';

type Props = NativeStackScreenProps<RootStackParamList, 'SettingsAppearance'>;

const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'Sistema' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Oscuro' },
];

export function AppearanceSettingsScreen({ navigation }: Props) {
  const { preference, setPreference } = useTheme();
  return (
    <SettingsPage title="Apariencia" onBack={() => navigation.goBack()}>
      <SectionLabel>TEMA</SectionLabel>
      <SegmentedControl options={THEME_OPTIONS} value={preference} onChange={setPreference} />
    </SettingsPage>
  );
}
