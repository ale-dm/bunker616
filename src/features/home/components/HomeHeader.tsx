import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@shared/theme';

// Cabecera de Inicio con el logotipo BUNKER616. Sin botón «Buscar»: el
// buscador vive en la pestaña Explorar (#114).
export function HomeHeader() {
  const { colors, layout, spacing, typography } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        paddingTop: insets.top + spacing.sm,
        paddingHorizontal: layout.screenPadding,
        paddingBottom: spacing.xs,
      }}>
      <Text
        accessibilityRole="header"
        numberOfLines={1}
        style={[typography.logo, styles.logo, { color: colors.text }]}>
        BUNKER616
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  logo: { letterSpacing: 0.5 },
});
