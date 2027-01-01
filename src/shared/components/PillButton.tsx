import React from 'react';
import {
  ActivityIndicator,
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  TouchableOpacity,
  ViewStyle,
} from 'react-native';
import { useTheme } from '@shared/theme';

export type PillButtonVariant = 'primary' | 'contrast' | 'secondary' | 'danger';

interface Props {
  label: string;
  onPress: () => void;
  variant?: PillButtonVariant;
  disabled?: boolean;
  loading?: boolean;
  accessibilityLabel?: string;
  accessibilityState?: { disabled?: boolean; selected?: boolean };
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}

// Botón pastilla del rediseño (48 de alto): principal, blanco/contraste o
// secundario. Es la base de los botones de Ajustes, login y avisos.
export function PillButton({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  accessibilityLabel,
  accessibilityState,
  style,
  textStyle,
}: Props) {
  const { colors, layout, radii, typography } = useTheme();
  const backgroundColor =
    variant === 'primary'
      ? colors.buttonPrimary
      : variant === 'contrast'
        ? colors.buttonContrast
        : variant === 'danger'
          ? colors.danger
          : colors.buttonSecondary;
  const textColor =
    variant === 'primary' || variant === 'danger'
      ? colors.buttonPrimaryText
      : variant === 'contrast'
        ? colors.buttonContrastText
        : colors.text;

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: disabled || loading, ...accessibilityState }}
      disabled={disabled || loading}
      onPress={onPress}
      activeOpacity={0.8}
      style={[
        styles.button,
        {
          height: layout.buttonHeight,
          borderRadius: radii.pill,
          backgroundColor,
        },
        (disabled || loading) && styles.disabled,
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={textColor} />
      ) : (
        <Text numberOfLines={1} style={[typography.button, { color: textColor }, textStyle]}>
          {label}
        </Text>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  disabled: { opacity: 0.5 },
});
