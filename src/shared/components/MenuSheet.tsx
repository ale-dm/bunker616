import React from 'react';
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@shared/theme';

export interface MenuAction {
  label: string;
  onPress: () => void;
  destructive?: boolean;
}

interface Props {
  visible: boolean;
  title: string;
  actions: readonly MenuAction[];
  onClose: () => void;
}

// Menú inferior común (series, cómics y personajes): fondo opaco, respeta los
// insets y se puede desplazar entero en horizontal o con letra grande.
export function MenuSheet({ visible, title, actions, onClose }: Props) {
  const { colors, layout, radii, spacing, typography } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Cerrar menú"
        style={[styles.backdrop, { backgroundColor: colors.overlay }]}
        activeOpacity={1}
        onPress={onClose}>
        <TouchableOpacity
          accessibilityRole="none"
          activeOpacity={1}
          style={[
            styles.sheet,
            {
              backgroundColor: colors.floatingSurface,
              borderTopLeftRadius: radii.lg,
              borderTopRightRadius: radii.lg,
              paddingHorizontal: layout.screenPadding,
              paddingTop: spacing.lg,
              paddingBottom: insets.bottom + spacing.lg,
            },
          ]}>
          <Text
            accessibilityRole="header"
            style={[typography.sectionTitle, { color: colors.text, marginBottom: spacing.sm }]}>
            {title}
          </Text>
          <ScrollView showsVerticalScrollIndicator={false} style={styles.scroll}>
            {actions.map(action => (
              <TouchableOpacity
                key={action.label}
                accessibilityRole="button"
                accessibilityLabel={action.label}
                onPress={() => {
                  onClose();
                  action.onPress();
                }}
                style={[styles.row, { borderTopColor: colors.line }]}>
                <Text
                  style={[
                    typography.bodyMedium,
                    { color: action.destructive ? colors.danger : colors.text },
                  ]}>
                  {action.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: { maxHeight: '80%' },
  scroll: { flexShrink: 1 },
  row: { paddingVertical: 14, borderTopWidth: StyleSheet.hairlineWidth },
});
