import React, { useEffect, useState } from 'react';
import { Text } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '@navigation/types';
import { disableAppLock, enableAppLock, isAppLockEnabled, isBiometrySupported } from '@features/auth/appLock';
import { useTheme } from '@shared/theme';
import { SettingsPage, SectionLabel, SwitchRow } from './components/SettingsUI';

type Props = NativeStackScreenProps<RootStackParamList, 'SettingsSecurity'>;

export function SecuritySettingsScreen({ navigation }: Props) {
  const { colors, typography } = useTheme();
  const [supported, setSupported] = useState(false);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    isBiometrySupported().then(setSupported);
    isAppLockEnabled().then(setEnabled);
  }, []);

  const onToggle = async (value: boolean) => {
    if (value) {
      await enableAppLock();
    } else {
      await disableAppLock();
    }
    setEnabled(value);
  };

  return (
    <SettingsPage title="Seguridad" onBack={() => navigation.goBack()}>
      <SectionLabel>BLOQUEO</SectionLabel>
      {supported ? (
        <SwitchRow label="Pedir biometría al abrir la app" value={enabled} onValueChange={onToggle} />
      ) : (
        <Text style={[typography.footnote, { color: colors.secondaryLabel }]}>
          Este dispositivo no tiene biometría configurada.
        </Text>
      )}
    </SettingsPage>
  );
}
