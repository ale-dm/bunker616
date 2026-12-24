import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTheme } from '@shared/theme';

export interface FichaTabOption<T extends string = string> {
  key: T;
  label: string;
}

interface Props<T extends string> {
  tabs: readonly FichaTabOption<T>[];
  active: T;
  onChange: (key: T) => void;
  /** Accesorio a la derecha de las pestañas (por ejemplo, cambiar cuadrícula/lista). */
  trailing?: React.ReactNode;
}

// Pestañas de una ficha (cómic, serie o personaje): fila desplazable con
// subrayado en la activa. Si una sección no tiene datos, no se pasa aquí.
export function FichaTabs<T extends string>({ tabs, active, onChange, trailing }: Props<T>) {
  const { colors, layout, spacing, typography } = useTheme();
  return (
    <View
      style={[
        styles.row,
        {
          marginTop: spacing.lg,
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderBottomColor: colors.line,
        },
      ]}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.scroll}
        contentContainerStyle={{ paddingHorizontal: layout.screenPadding }}>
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
      {!!trailing && (
        <View style={{ paddingRight: layout.screenPadding, paddingBottom: spacing.sm }}>
          {trailing}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  scroll: { flex: 1 },
  tab: { borderBottomWidth: 2 },
});
