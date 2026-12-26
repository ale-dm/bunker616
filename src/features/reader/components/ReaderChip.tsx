import React from 'react';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';
import { useTheme } from '@shared/theme';
import { READER_ACCENT, READER_LINK, READER_TEXT_SECONDARY } from '../readerTheme';

interface Props {
  label: string;
  active?: boolean;
  onPress: () => void;
}

export function ReaderChip({ label, active = false, onPress }: Props) {
  const { typography } = useTheme();
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      style={[styles.chip, active && styles.chipActive]}>
      <Text style={[typography.metaStrong, active ? styles.textActive : styles.textInactive]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.10)',
    borderWidth: 1,
    borderColor: 'transparent',
    marginRight: 8,
    marginBottom: 8,
  },
  chipActive: {
    backgroundColor: 'rgba(58,83,255,0.35)',
    borderColor: READER_ACCENT,
  },
  textActive: { color: READER_LINK },
  textInactive: { color: READER_TEXT_SECONDARY },
});
