import React from 'react';
import { ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PillButton, ScreenBackground } from '@shared/components';
import { useTheme } from '@shared/theme';

interface PageProps {
  title: string;
  onBack: () => void;
  children: React.ReactNode;
}

export function SettingsPage({ title, onBack, children }: PageProps) {
  const { colors, layout, radii, spacing, typography } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <ScreenBackground style={{ paddingTop: insets.top }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          paddingHorizontal: layout.screenPadding,
          paddingTop: spacing.sm,
          paddingBottom: insets.bottom + layout.sectionGap,
        }}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Volver"
          onPress={onBack}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={[
            styles.backButton,
            {
              width: layout.roundButtonSize,
              height: layout.roundButtonSize,
              borderRadius: radii.pill,
              backgroundColor: colors.buttonSecondary,
            },
          ]}>
          <Text style={[typography.sectionTitle, { color: colors.text }]}>‹</Text>
        </TouchableOpacity>
        <Text
          accessibilityRole="header"
          numberOfLines={2}
          style={[typography.screenTitle, { color: colors.text, marginTop: spacing.md }]}>
          {title}
        </Text>
        {children}
      </ScrollView>
    </ScreenBackground>
  );
}

export function SectionLabel({ children }: { children: React.ReactNode }) {
  const { colors, layout, typography } = useTheme();
  return (
    <Text
      accessibilityRole="header"
      style={[
        styles.sectionLabel,
        typography.metaStrong,
        {
          color: colors.textSecondary,
          marginTop: layout.sectionGap,
          marginBottom: layout.sectionTitleGap,
        },
      ]}>
      {children}
    </Text>
  );
}

export function SettingsCard({ children }: { children: React.ReactNode }) {
  const { colors, radii, spacing } = useTheme();
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.floatingSurface,
          borderRadius: radii.lg,
          paddingHorizontal: spacing.lg,
          paddingVertical: spacing.sm,
        },
      ]}>
      {children}
    </View>
  );
}

export function SettingsRow({ children }: { children: React.ReactNode }) {
  return <View style={styles.row}>{children}</View>;
}

interface SwitchRowProps {
  label: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  accessibilityLabel?: string;
}

export function SwitchRow({ label, value, onValueChange, accessibilityLabel }: SwitchRowProps) {
  const { colors, spacing, typography } = useTheme();
  return (
    <SettingsCard>
      <SettingsRow>
        <Text style={[typography.body, { color: colors.text, flex: 1, marginRight: spacing.sm }]}>
          {label}
        </Text>
        <Switch
          value={value}
          onValueChange={onValueChange}
          accessibilityLabel={accessibilityLabel ?? label}
          trackColor={{ false: colors.surfaceMuted, true: colors.buttonPrimary }}
          thumbColor={value ? colors.buttonPrimaryText : colors.textSecondary}
          ios_backgroundColor={colors.surfaceMuted}
        />
      </SettingsRow>
    </SettingsCard>
  );
}

interface ActionRowProps {
  label: string;
  onPress: () => void;
  danger?: boolean;
  primary?: boolean;
  first?: boolean;
}

export function ActionRow({ label, onPress, danger, primary, first }: ActionRowProps) {
  const { colors, spacing } = useTheme();
  return (
    <PillButton
      label={label}
      onPress={onPress}
      variant={primary && !danger ? 'primary' : 'secondary'}
      accessibilityLabel={label}
      textStyle={danger ? { color: colors.danger } : undefined}
      style={{
        marginTop: first ? 0 : spacing.sm,
        marginBottom: spacing.sm,
      }}
    />
  );
}

const styles = StyleSheet.create({
  backButton: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionLabel: {
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  card: { marginBottom: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
});
