import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTheme } from '@shared/theme';

interface Props {
  history: readonly string[];
  onSelect: (term: string) => void;
  onClear: () => void;
}

export function ExploreHistory({ history, onSelect, onClear }: Props) {
  const { colors, layout, radii, spacing, typography } = useTheme();
  if (history.length === 0) {
    return null;
  }
  return (
    <View style={{ marginBottom: spacing.md }}>
      <View
        style={[
          styles.header,
          {
            paddingHorizontal: layout.screenPadding,
            marginTop: layout.sectionGap,
            marginBottom: spacing.sm,
          },
        ]}>
        <Text
          accessibilityRole="header"
          style={[typography.sectionTitle, styles.headerTitle, { color: colors.text }]}>
          Búsquedas recientes
        </Text>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Borrar búsquedas recientes"
          onPress={onClear}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={[typography.meta, { color: colors.textHighlight }]}>Borrar</Text>
        </TouchableOpacity>
      </View>
      <View
        style={[
          styles.list,
          { paddingHorizontal: layout.screenPadding, columnGap: spacing.sm, rowGap: spacing.sm },
        ]}>
        {history.map(item => (
          <TouchableOpacity
            key={item}
            accessibilityRole="button"
            accessibilityLabel={`Buscar ${item}`}
            activeOpacity={0.75}
            onPress={() => onSelect(item)}
            style={[
              styles.chip,
              {
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.sm,
                borderRadius: radii.pill,
                backgroundColor: colors.buttonSecondary,
              },
            ]}>
            <Text numberOfLines={1} style={[typography.meta, { color: colors.text }]}>
              {item}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center' },
  headerTitle: { flex: 1 },
  list: { flexDirection: 'row', flexWrap: 'wrap' },
  chip: { maxWidth: '100%' },
});
