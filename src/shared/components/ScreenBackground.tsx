import React from 'react';
import { StyleSheet, View, StyleProp, ViewStyle } from 'react-native';
import { useTheme } from '@shared/theme';

interface Props {
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

// Fondo común a las pantallas: degradado fijo en oscuro y blanco liso en
// claro. Va en la raíz de cada pantalla para que el contenido se desplace
// por encima y para que las transiciones no dejen ver dos pantallas.
export function ScreenBackground({ children, style }: Props) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.background, backgroundImage: colors.backgroundGradient },
        style,
      ]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
});
