import React from 'react';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';
import { useTheme } from '@shared/theme';

interface Props {
  label: string;
  active?: boolean;
  onPress: () => void;
}

export function Chip({ label, active = false, onPress }: Props) {
  const { colors, radii, typography } = useTheme();
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      style={[
        styles.chip,
        { borderRadius: radii.pill, backgroundColor: active ? colors.buttonContrast : colors.buttonSecondary },
      ]}>
      <Text
        style={[
          active ? typography.metaStrong : typography.meta,
          { color: active ? colors.buttonContrastText : colors.text },
        ]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  chip: { paddingHorizontal: 14, paddingVertical: 7, marginRight: 8, marginBottom: 4 },
});
