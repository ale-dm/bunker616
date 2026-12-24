import React, { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { ReaderBackground } from '../readerBackground';

interface Props {
  background: ReaderBackground;
  color: string;
  children: React.ReactNode;
}

/**
 * Contenedor del lector con el fondo siempre animado: al pasar de «Dinámico»
 * a un fondo fijo el efecto fija el color sin animación sobre la misma capa,
 * sin quitar el estilo animado (en Reanimated quitarlo no restaura el valor).
 */
export function ReaderSurface({ background, color, children }: Props) {
  const animatedBackground = useSharedValue(color);
  const backgroundStyle = useAnimatedStyle(() => ({ backgroundColor: animatedBackground.value }));

  useEffect(() => {
    if (background === 'dynamic') {
      animatedBackground.value = withTiming(color, { duration: 350 });
    } else {
      animatedBackground.value = color;
    }
  }, [animatedBackground, color, background]);

  return <Animated.View style={[styles.container, backgroundStyle]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  container: { flex: 1 },
});
