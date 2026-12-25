import React from 'react';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';
import { useTheme } from '@shared/theme';

interface Props {
  name: string;
  count?: number;
  onPress: () => void;
}

// Pastilla de autor para Explorar: en el descubrimiento lleva su número de
// cómics y en los resultados solo el nombre.
export function ExploreAuthorPill({ name, count, onPress }: Props) {
  const { colors, layout, radii, spacing, typography } = useTheme();
  const showCount = typeof count === 'number' && Number.isFinite(count) && count > 0;
  const label = showCount
    ? `${name}, ${Math.round(count)} ${Math.round(count) === 1 ? 'cómic' : 'cómics'}`
    : name;
  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={label}
      activeOpacity={0.75}
      onPress={onPress}
      style={[
        styles.pill,
        {
          minHeight: layout.roundButtonSize,
          paddingHorizontal: spacing.lg,
          borderRadius: radii.pill,
          backgroundColor: colors.buttonSecondary,
        },
      ]}>
      <Text style={[typography.bodyStrong, { color: colors.text }]}>
        {showCount ? `${name} · ${Math.round(count)}` : name}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  pill: { alignItems: 'center', justifyContent: 'center' },
});
