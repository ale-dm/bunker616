import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTheme } from '@shared/theme';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

interface Props<T extends string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
}

export function SegmentedControl<T extends string>({ options, value, onChange }: Props<T>) {
  const { colors, radii, typography, spacing } = useTheme();
  return (
    <View
      style={[
        styles.track,
        {
          backgroundColor: colors.buttonSecondary,
          borderRadius: radii.pill,
          marginTop: spacing.md,
        },
      ]}>
      {options.map(option => {
        const active = option.value === value;
        return (
          <TouchableOpacity
            key={option.value}
            onPress={() => onChange(option.value)}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={option.label}
            accessibilityState={{ selected: active }}
            style={[
              styles.segment,
              {
                borderRadius: radii.pill,
                backgroundColor: active ? colors.buttonContrast : 'transparent',
              },
            ]}>
            <Text
              numberOfLines={1}
              style={[
                active ? typography.metaStrong : typography.meta,
                { color: active ? colors.buttonContrastText : colors.textSecondary },
              ]}>
              {option.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { flexDirection: 'row', padding: 4, minHeight: 48 },
  segment: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 9, paddingHorizontal: 8 },
});
