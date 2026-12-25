import React from 'react';
import {
  ScrollView,
  StyleProp,
  StyleSheet,
  Text,
  TouchableOpacity,
  ViewStyle,
} from 'react-native';
import { useTheme } from '@shared/theme';

export interface TabPillOption<T extends string = string> {
  value: T;
  label: string;
}

interface Props<T extends string> {
  options: readonly TabPillOption<T>[];
  value: T;
  onChange: (value: T) => void;
  style?: StyleProp<ViewStyle>;
}

// Apartados en pastillas desplazables en horizontal (Biblioteca nueva; #121 y
// #122 pueden reutilizarlas). La activa es opaca y la inactiva translúcida.
export function TabPills<T extends string>({ options, value, onChange, style }: Props<T>) {
  const { colors, layout, radii, spacing, typography } = useTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={[style, styles.scroll]}
      contentContainerStyle={{
        paddingHorizontal: layout.screenPadding,
        columnGap: spacing.sm,
        paddingVertical: spacing.xs,
      }}>
      {options.map(option => {
        const active = option.value === value;
        return (
          <TouchableOpacity
            key={option.value}
            accessibilityRole="button"
            accessibilityLabel={option.label}
            accessibilityState={{ selected: active }}
            activeOpacity={0.75}
            onPress={() => onChange(option.value)}
            style={[
              styles.pill,
              {
                minHeight: layout.buttonHeight,
                paddingHorizontal: spacing.lg,
                borderRadius: radii.pill,
                backgroundColor: active ? colors.buttonContrast : colors.buttonSecondary,
              },
            ]}>
            <Text
              style={[
                typography.bodyStrong,
                { color: active ? colors.buttonContrastText : colors.text },
              ]}>
              {option.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  // Sin flexGrow ni flexShrink: dentro de una columna con sitio libre (como la
  // Biblioteca) el ScrollView crecía en vertical y estiraba las pastillas.
  scroll: { flexGrow: 0, flexShrink: 0 },
  pill: { alignItems: 'center', justifyContent: 'center' },
});
