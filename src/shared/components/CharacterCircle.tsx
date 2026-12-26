import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTheme } from '@shared/theme';
import { CoverImage } from './CoverImage';

export interface CharacterCircleProps {
  name: string;
  coverUri?: string;
  /** 84 por defecto; 68 dentro de una ficha. */
  size?: number;
  showName?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
}

// Círculo de personaje (#121): 84 de alto (68 dentro de una ficha) con el
// nombre debajo.
export function CharacterCircle({
  name,
  coverUri,
  size,
  showName = true,
  onPress,
  accessibilityLabel,
}: CharacterCircleProps) {
  const { colors, layout, radii, spacing, typography } = useTheme();
  const diameter = size ?? layout.characterSize;
  const initial = name.trim().charAt(0).toUpperCase();
  const label = accessibilityLabel ?? name;

  const content = (
    <>
      <View
        style={[
          styles.circle,
          {
            width: diameter,
            height: diameter,
            borderRadius: diameter / 2,
            backgroundColor: colors.surfaceMuted,
          },
        ]}>
        {coverUri ? (
          <CoverImage uri={coverUri} style={styles.image} />
        ) : (
          <Text style={[typography.sectionTitle, { color: colors.textSecondary }]}>{initial}</Text>
        )}
      </View>
      {showName && (
        <Text
          numberOfLines={2}
          style={[
            typography.metaMedium,
            styles.name,
            {
              color: colors.text,
              marginTop: spacing.xs * 1.5,
              width: Math.max(diameter + 24, radii.lg * 6),
            },
          ]}>
          {name}
        </Text>
      )}
    </>
  );

  if (onPress) {
    return (
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={label}
        activeOpacity={0.8}
        onPress={onPress}
        style={styles.container}>
        {content}
      </TouchableOpacity>
    );
  }

  return (
    <View accessible accessibilityLabel={label} style={styles.container}>
      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center' },
  name: { textAlign: 'center' },
  circle: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  image: { width: '100%', height: '100%' },
});
