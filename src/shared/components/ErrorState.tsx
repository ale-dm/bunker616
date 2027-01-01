import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTheme } from '@shared/theme';
import { PillButton } from './PillButton';

interface Props {
  message?: string;
  onRetry?: () => void;
  onBack?: () => void;
}

export function ErrorState({
  message = 'No se pudo cargar. Revisa la conexión con el servidor.',
  onRetry,
  onBack,
}: Props) {
  const { colors, layout, spacing, typography } = useTheme();
  return (
    <View
      style={[styles.container, { paddingHorizontal: layout.screenPadding, paddingVertical: spacing.xl }]}
      accessibilityRole="alert">
      <Text style={[typography.body, styles.message, { color: colors.textSecondary }]}>
        {message}
      </Text>
      {onRetry && (
        <PillButton
          label="Reintentar"
          onPress={onRetry}
          accessibilityLabel="Reintentar"
          style={[styles.button, { marginTop: spacing.lg }]}
        />
      )}
      {onBack && (
        <TouchableOpacity
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Volver"
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={{ marginTop: spacing.sm, padding: spacing.sm }}>
          <Text style={[typography.bodyStrong, { color: colors.textHighlight }]}>Volver</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', justifyContent: 'center', flex: 1 },
  message: { textAlign: 'center' },
  button: { minWidth: 180 },
});
