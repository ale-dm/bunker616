import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTheme } from '@shared/theme';
import { CoverImage } from './CoverImage';

export interface LargeCardAction {
  label: string;
  onPress: () => void;
  accessibilityLabel?: string;
}

export interface LargeCardProps {
  coverUri: string;
  title: string;
  /** Etiqueta pequeña junto al título, como «Nº 4». */
  badge?: string;
  /** Línea bajo el título, como «Página 12 de 28». */
  subtitle?: string;
  primaryAction: LargeCardAction;
  secondaryAction?: LargeCardAction;
  /** 0 a 1: barra de progreso opcional abajo del todo. */
  progress?: number;
  accessibilityLabel?: string;
}

function clampProgress(value: number | undefined): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return undefined;
  }
  return Math.min(1, Math.max(0, value));
}

// Tarjeta grande de la cabecera de Inicio (#116): portada llena la tarjeta con
// degradado oscuro donde van el texto y los dos botones. De momento no la usa
// ninguna pantalla.
export function LargeCard({
  coverUri,
  title,
  badge,
  subtitle,
  primaryAction,
  secondaryAction,
  progress,
  accessibilityLabel,
}: LargeCardProps) {
  const { colors, layout, radii, spacing, typography } = useTheme();
  const ratio = clampProgress(progress);
  const actions = [
    { ...primaryAction, variant: 'primary' as const },
    ...(secondaryAction ? [{ ...secondaryAction, variant: 'secondary' as const }] : []),
  ];

  return (
    <View
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.card,
        {
          height: layout.largeCardHeight,
          borderRadius: layout.largeCardRadius,
          backgroundColor: colors.floatingSurface,
        },
      ]}>
      <CoverImage uri={coverUri} style={StyleSheet.absoluteFill} />
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { backgroundImage: `linear-gradient(180deg, transparent 30%, ${colors.overlay} 100%)` },
        ]}
      />
      <View
        style={[
          styles.content,
          { padding: layout.screenPadding, paddingTop: spacing.xl },
        ]}>
        <View style={styles.textBlock}>
          {!!badge && (
            <View
              style={[
                styles.badge,
                {
                  borderColor: colors.line,
                  backgroundColor: colors.buttonSecondary,
                  borderRadius: radii.pill,
                  paddingHorizontal: spacing.sm,
                },
              ]}>
              <Text style={[typography.captionStrong, { color: colors.text }]}>{badge}</Text>
            </View>
          )}
          <Text
            accessibilityRole="header"
            style={[
              typography.seriesTitle,
              styles.title,
              badge ? styles.titleWithBadge : styles.titleOnly,
              { color: colors.text },
            ]}>
            {title}
          </Text>
          {!!subtitle && (
            <Text
              style={[
                typography.meta,
                styles.subtitle,
                { color: colors.textSecondary, marginTop: spacing.xs },
              ]}>
              {subtitle}
            </Text>
          )}
        </View>
        <View style={[styles.actions, { marginTop: spacing.lg }]}>
          {actions.map(action => {
            const isPrimary = action.variant === 'primary';
            return (
              <TouchableOpacity
                key={action.label}
                accessibilityRole="button"
                accessibilityLabel={action.accessibilityLabel ?? action.label}
                onPress={action.onPress}
                activeOpacity={0.8}
                style={[
                  styles.action,
                  {
                    height: layout.buttonHeight,
                    borderRadius: radii.pill,
                    backgroundColor: isPrimary ? colors.buttonContrast : colors.buttonSecondary,
                  },
                  !isPrimary && { marginLeft: spacing.sm },
                ]}>
                <Text
                  style={[
                    typography.button,
                    { color: isPrimary ? colors.buttonContrastText : colors.text },
                  ]}>
                  {action.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
      {ratio !== undefined && ratio > 0 && (
        <View style={[styles.progressTrack, { backgroundColor: colors.coverProgressTrack }]}>
          <View
            style={[
              styles.progressFill,
              { width: `${Math.round(ratio * 100)}%`, backgroundColor: colors.coverLabelText },
            ]}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { overflow: 'hidden' },
  badge: {
    alignSelf: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 3,
  },
  title: { textTransform: 'uppercase', textAlign: 'center' },
  titleWithBadge: { marginTop: 8 },
  titleOnly: { marginTop: 0 },
  subtitle: { textAlign: 'center' },
  content: { flex: 1, justifyContent: 'flex-end' },
  textBlock: { alignItems: 'center' },
  actions: { flexDirection: 'row' },
  action: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  progressTrack: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 5 },
  progressFill: { height: '100%' },
});
