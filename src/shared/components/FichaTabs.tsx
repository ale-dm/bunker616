import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { useTheme } from '@shared/theme';

export interface FichaTabOption<T extends string = string> {
  key: T;
  label: string;
}

interface Props<T extends string> {
  tabs: readonly FichaTabOption<T>[];
  active: T;
  onChange: (key: T) => void;
}

// Pestañas de una ficha (cómic, serie o personaje): fila desplazable con
// subrayado en la activa. Si una sección no tiene datos, no se pasa aquí.
export function FichaTabs<T extends string>({ tabs, active, onChange }: Props<T>) {
  const { colors, layout, spacing, typography } = useTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{
        paddingHorizontal: layout.screenPadding,
        marginTop: spacing.lg,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: colors.line,
      }}>
      {tabs.map(tab => {
        const selected = tab.key === active;
        return (
          <TouchableOpacity
            key={tab.key}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected }}
            onPress={() => onChange(tab.key)}
            activeOpacity={0.75}
            style={[
              styles.tab,
              {
                marginRight: spacing.lg,
                paddingBottom: spacing.sm,
                borderBottomColor: selected ? colors.text : colors.background,
              },
            ]}>
            <Text
              style={[
                typography.bodyMedium,
                { color: selected ? colors.text : colors.textSecondary },
              ]}>
              {tab.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  tab: { borderBottomWidth: 2 },
});
