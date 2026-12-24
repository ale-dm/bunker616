import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@shared/theme';

interface Props {
  count: number;
  tone?: 'accent' | 'progress';
}

export function Badge({ count, tone = 'accent' }: Props) {
  const { colors, radii, typography } = useTheme();
  if (count <= 0) {
    return null;
  }
  const backgroundColor = tone === 'progress' ? colors.progress : colors.buttonPrimary;
  const textColor = tone === 'progress' ? colors.buttonContrastText : colors.buttonPrimaryText;
  return (
    <View style={[styles.badge, { backgroundColor, borderRadius: radii.pill }]}>
      <Text style={[typography.captionStrong, { color: textColor }]}>{count > 99 ? '99+' : count}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    position: 'absolute',
    top: 6,
    right: 6,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
