import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTheme } from '@shared/theme';

interface Props {
  title: string;
  subtitle?: string;
  onPress?: () => void;
  accessibilityLabel?: string;
}

// Título de una sección o de una fila de portadas. Si se toca (onPress), lleva
// el chevrón y se anuncia como botón.
export function SectionTitle({ title, subtitle, onPress, accessibilityLabel }: Props) {
  const { colors, layout, typography } = useTheme();
  const content = (
    <>
      <View style={styles.titleRow}>
        <Text
          accessibilityRole={onPress ? undefined : 'header'}
          style={[typography.sectionTitle, styles.title, { color: colors.text }]}>
          {title}
        </Text>
        {!!onPress && (
          <Text style={[typography.sectionTitle, { color: colors.textSecondary }]}>›</Text>
        )}
      </View>
      {!!subtitle && (
        <Text style={[typography.meta, styles.subtitle, { color: colors.textSecondary }]}>
          {subtitle}
        </Text>
      )}
    </>
  );

  const containerStyle = [
    styles.container,
    {
      paddingHorizontal: layout.screenPadding,
      marginTop: layout.sectionGap,
      marginBottom: layout.sectionTitleGap,
    },
  ];

  if (onPress) {
    return (
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? title}
        onPress={onPress}
        style={containerStyle}>
        {content}
      </TouchableOpacity>
    );
  }

  return <View style={containerStyle}>{content}</View>;
}

const styles = StyleSheet.create({
  container: {},
  titleRow: { flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1 },
  subtitle: { marginTop: 2 },
});
