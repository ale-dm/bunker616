import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { useTheme } from '@shared/theme';

interface Props {
  message: string;
}

export function EmptyState({ message }: Props) {
  const { colors, layout, spacing, typography } = useTheme();
  return (
    <Text
      style={[
        styles.text,
        typography.body,
        {
          color: colors.textSecondary,
          paddingHorizontal: layout.screenPadding,
          marginTop: spacing.xxl,
        },
      ]}>
      {message}
    </Text>
  );
}

const styles = StyleSheet.create({
  text: { textAlign: 'center' },
});
