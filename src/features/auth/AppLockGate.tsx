import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text } from 'react-native';
import { PillButton, ScreenBackground } from '@shared/components';
import { useTheme } from '@shared/theme';
import { isAppLockEnabled, unlockWithBiometrics } from './appLock';

export function AppLockGate({ children }: { children: React.ReactNode }) {
  const { colors, layout, spacing, typography } = useTheme();
  const [checking, setChecking] = useState(true);
  const [locked, setLocked] = useState(false);
  const [error, setError] = useState(false);

  const attemptUnlock = async () => {
    setError(false);
    const unlocked = await unlockWithBiometrics();
    if (unlocked) {
      setLocked(false);
    } else {
      setError(true);
    }
  };

  useEffect(() => {
    (async () => {
      const enabled = await isAppLockEnabled();
      setLocked(enabled);
      setChecking(false);
      if (enabled) {
        attemptUnlock();
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (checking) {
    return (
      <ScreenBackground style={styles.container}>
        <ActivityIndicator color={colors.textHighlight} />
      </ScreenBackground>
    );
  }

  if (locked) {
    return (
      <ScreenBackground style={[styles.container, { paddingHorizontal: layout.screenPadding }]}>
        <Text
          accessibilityRole="header"
          style={[typography.screenTitle, styles.centered, { color: colors.text, marginBottom: spacing.sm }]}>
          Bunker616 está bloqueado
        </Text>
        {error && (
          <Text
            style={[
              typography.meta,
              styles.centered,
              { color: colors.danger, marginBottom: spacing.lg },
            ]}>
            No se pudo verificar tu identidad. Inténtalo de nuevo.
          </Text>
        )}
        <PillButton
          label="Desbloquear"
          accessibilityLabel="Desbloquear"
          onPress={attemptUnlock}
          style={[styles.button, { marginTop: spacing.sm }]}
        />
      </ScreenBackground>
    );
  }

  return <>{children}</>;
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  centered: { textAlign: 'center' },
  button: { minWidth: 180 },
});
