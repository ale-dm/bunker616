import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { ScreenBackground } from '@shared/components';
import { useTheme } from '@shared/theme';
import { isAppLockEnabled, unlockWithBiometrics } from './appLock';

export function AppLockGate({ children }: { children: React.ReactNode }) {
  const { colors, spacing, radii, typography } = useTheme();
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
      <ScreenBackground style={styles.container}>
        <Text style={[typography.title, { color: colors.label, marginBottom: spacing.sm }]}>
          Bunker616 está bloqueado
        </Text>
        {error && (
          <Text style={[typography.footnote, { color: colors.danger, marginBottom: spacing.lg }]}>
            No se pudo verificar tu identidad. Inténtalo de nuevo.
          </Text>
        )}
        <TouchableOpacity accessibilityRole="button"
          style={[styles.button, { backgroundColor: colors.buttonPrimary, borderRadius: radii.md }]}
          onPress={attemptUnlock}>
          <Text style={[typography.button, { color: colors.buttonPrimaryText }]}>Desbloquear</Text>
        </TouchableOpacity>
      </ScreenBackground>
    );
  }

  return <>{children}</>;
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  button: { paddingHorizontal: 24, paddingVertical: 12, marginTop: 8 },
});
