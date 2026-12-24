import React from 'react';
import { ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ScreenBackground } from '@shared/components';
import { useTheme } from '@shared/theme';

interface PageProps {
  title: string;
  onBack: () => void;
  children: React.ReactNode;
}

export function SettingsPage({ title, onBack, children }: PageProps) {
  const { colors, spacing, typography } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <ScreenBackground style={{ paddingTop: insets.top }}>
      <View style={{ paddingHorizontal: spacing.lg }}>
        <TouchableOpacity
          accessibilityRole="button"
          onPress={onBack}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
          <Text style={[typography.body, { color: colors.textHighlight }]}>‹ Volver</Text>
        </TouchableOpacity>
        <Text style={[typography.largeTitle, { color: colors.label, marginTop: spacing.sm }]}>{title}</Text>
      </View>
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: spacing.lg,
          paddingTop: spacing.lg,
          paddingBottom: insets.bottom + spacing.xl,
        }}>
        {children}
      </ScrollView>
    </ScreenBackground>
  );
}

export function SectionLabel({ children }: { children: React.ReactNode }) {
  const { colors, typography } = useTheme();
  return <Text style={[styles.sectionLabel, typography.metaStrong, { color: colors.secondaryLabel }]}>{children}</Text>;
}

export function SettingsCard({ children }: { children: React.ReactNode }) {
  const { colors, radii } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.secondaryBackground, borderRadius: radii.md }]}>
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
        <Text style={[typography.body, { color: colors.label, flex: 1, marginRight: spacing.sm }]}>{label}</Text>
        <Switch value={value} onValueChange={onValueChange} accessibilityLabel={accessibilityLabel ?? label} />
      </SettingsRow>
    </SettingsCard>
  );
}

interface ActionRowProps {
  label: string;
  onPress: () => void;
  danger?: boolean;
  first?: boolean;
}

export function ActionRow({ label, onPress, danger, first }: ActionRowProps) {
  const { colors, spacing, typography } = useTheme();
  return (
    <TouchableOpacity
      accessibilityRole="button"
      onPress={onPress}
      style={[
        styles.card,
        {
          backgroundColor: colors.secondaryBackground,
          borderRadius: 12,
          marginTop: first ? 0 : spacing.xs,
        },
      ]}>
      <Text style={[typography.bodyStrong, { color: danger ? colors.danger : colors.textHighlight }]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  sectionLabel: {
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginTop: 20,
    marginBottom: 6,
  },
  card: { padding: 14, marginBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
