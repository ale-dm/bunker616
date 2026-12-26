import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { darkColors } from '@shared/theme/colors';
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

// La tarjeta va siempre sobre la portada oscurecida hasta negro opaco, también
// en tema claro: por eso texto y botones usan la paleta oscura en los dos temas.
const CARD_FADE = `linear-gradient(180deg, transparent 18%, ${darkColors.overlay} 45%, ${darkColors.background} 68%, ${darkColors.background} 100%)`;

// Tarjeta grande de la cabecera de Inicio (#116): portada alineada arriba con
// degradado a negro donde van el texto y los dos botones. De momento no la usa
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
  const { layout, radii, spacing, typography } = useTheme();
  const color = darkColors;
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
          backgroundColor: color.background,
        },
      ]}>
      <CoverImage uri={coverUri} style={styles.cover} />
      <View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { backgroundImage: CARD_FADE }]}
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
                  borderColor: color.line,
                  backgroundColor: color.buttonSecondary,
                  borderRadius: radii.pill,
                  paddingHorizontal: spacing.sm,
                },
              ]}>
              <Text style={[typography.captionStrong, { color: color.text }]}>{badge}</Text>
            </View>
          )}
          <Text
            accessibilityRole="header"
            style={[
              typography.seriesTitle,
              styles.title,
              badge ? styles.titleWithBadge : styles.titleOnly,
              { color: color.text },
            ]}>
            {title}
          </Text>
          {!!subtitle && (
            <Text
              style={[
                typography.meta,
                styles.subtitle,
                { color: color.textSecondary, marginTop: spacing.xs },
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
                    backgroundColor: isPrimary ? color.buttonContrast : color.buttonSecondary,
                  },
                  !isPrimary && { marginLeft: spacing.sm },
                ]}>
                <Text
                  style={[
                    typography.button,
                    { color: isPrimary ? color.buttonContrastText : color.text },
                  ]}>
                  {action.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
      {ratio !== undefined && ratio > 0 && (
        <View style={[styles.progressTrack, { backgroundColor: color.coverProgressTrack }]}>
          <View
            style={[
              styles.progressFill,
              { width: `${Math.round(ratio * 100)}%`, backgroundColor: color.coverLabelText },
            ]}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { overflow: 'hidden' },
  cover: { position: 'absolute', top: 0, left: 0, right: 0, aspectRatio: 2 / 3 },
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
