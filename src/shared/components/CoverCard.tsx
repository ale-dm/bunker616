import React from 'react';
import {
  StyleProp,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { useTheme } from '@shared/theme';
import { CoverImage } from './CoverImage';

const COVER_ASPECT = 2 / 3;
const STACK_BACK_OFFSET = 7;
const STACK_INNER_OFFSET = 3;

export interface CoverCardProps {
  coverUri: string;
  /** Nombre de la serie (o del cómic si no tiene serie). */
  title: string;
  /** Segunda línea: «Tomo 2», «Nº 4» o los años de una serie. */
  meta?: string;
  /** Tercera línea: progreso, «Sin leer» o cuántos tiene. */
  detail?: string;
  detailTone?: 'secondary' | 'highlight';
  /** Cuarta línea en color de texto destacado, como «2 sin leer». */
  highlight?: string;
  /** Texto para el lector de pantalla del progreso de la barra, como «4 de 9 leídos». */
  progressLabel?: string;
  /** 0 a 1: barra blanca abajo dentro de la portada. */
  progress?: number;
  /** Portada oscurecida con la marca de visto. */
  read?: boolean;
  /** Una sola etiqueta sobre la portada; si llegan varias, solo se pinta la primera. */
  label?: string | readonly string[];
  /** Dos bandas lisas detrás, para las series. */
  stacked?: boolean;
  width?: number;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

function firstLabel(label: string | readonly string[] | undefined): string | undefined {
  const candidates = Array.isArray(label) ? label : [label];
  return candidates.find(
    (candidate): candidate is string => typeof candidate === 'string' && candidate.trim().length > 0,
  );
}

function clampProgress(value: number | undefined): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return undefined;
  }
  return Math.min(1, Math.max(0, value));
}

function getAccessibilityLabel(props: CoverCardProps): string {
  if (props.accessibilityLabel) {
    return props.accessibilityLabel;
  }
  return [
    props.title,
    props.meta,
    props.detail,
    props.progressLabel,
    props.highlight,
    firstLabel(props.label),
    props.read ? 'Leído' : undefined,
  ]
    .filter((part): part is string => !!part && part.trim().length > 0)
    .join(', ');
}

export function CoverCard(props: CoverCardProps) {
  const {
    coverUri,
    title,
    meta,
    detail,
    detailTone = 'secondary',
    highlight,
    progress,
    read = false,
    label,
    stacked = false,
    width,
    onPress,
    style,
  } = props;
  const { colors, layout, spacing, typography } = useTheme();
  const cardWidth = width ?? layout.coverWidth;
  const coverHeight = cardWidth / COVER_ASPECT;
  const ratio = clampProgress(progress);
  const visibleLabel = firstLabel(label);
  const labelText = getAccessibilityLabel(props);
  const showProgress = !read && ratio !== undefined && ratio > 0;

  const content = (
    <>
      <View
        style={[
          styles.cover,
          {
            width: cardWidth,
            height: coverHeight,
            borderRadius: layout.coverRadius,
            backgroundColor: colors.tertiaryBackground,
          },
        ]}>
        <CoverImage uri={coverUri} style={styles.coverImage} />
        {read && (
          <View style={[styles.readOverlay, { backgroundColor: colors.overlay }]}>
            <Text style={[typography.sectionTitle, { color: colors.coverLabelText }]}>✓</Text>
          </View>
        )}
        {showProgress && (
          <View style={[styles.progressTrack, { backgroundColor: colors.coverProgressTrack }]}>
            <View
              style={[
                styles.progressFill,
                { width: `${Math.round(ratio * 100)}%`, backgroundColor: colors.coverLabelText },
              ]}
            />
          </View>
        )}
        {visibleLabel && (
          <View
            style={[
              styles.label,
              {
                backgroundColor: colors.buttonPrimary,
                backgroundImage: colors.coverLabelGradient,
                borderTopRightRadius: layout.coverRadius,
                borderBottomLeftRadius: layout.coverRadius,
              },
              showProgress && styles.labelWithProgress,
            ]}>
            <Text
              numberOfLines={1}
              style={[typography.captionStrong, { color: colors.coverLabelText }]}>
              {visibleLabel}
            </Text>
          </View>
        )}
      </View>
      <Text
        numberOfLines={2}
        style={[typography.cardTitle, styles.title, { color: colors.text, marginTop: spacing.xs * 1.5 }]}>
        {title}
      </Text>
      {!!meta && (
        <Text
          numberOfLines={1}
          style={[typography.meta, styles.line, { color: colors.textSecondary }]}>
          {meta}
        </Text>
      )}
      {!!detail && (
        <Text
          numberOfLines={2}
          style={[
            typography.meta,
            styles.line,
            {
              color: detailTone === 'highlight' ? colors.textHighlight : colors.textSecondary,
            },
          ]}>
          {detail}
        </Text>
      )}
      {!!highlight && (
        <Text
          numberOfLines={2}
          style={[typography.meta, styles.line, { color: colors.textHighlight }]}>
          {highlight}
        </Text>
      )}
    </>
  );

  return (
    <View
      style={[
        styles.container,
        { width: cardWidth },
        stacked && styles.stacked,
        style,
      ]}>
      {stacked && (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <View
            style={[
              styles.band,
              styles.bandOuter,
              {
                height: coverHeight,
                borderRadius: layout.coverRadius,
                backgroundColor: colors.buttonSecondary,
              },
            ]}
          />
          <View
            style={[
              styles.band,
              styles.bandInner,
              {
                height: coverHeight,
                borderRadius: layout.coverRadius,
                backgroundColor: colors.surfaceMuted,
              },
            ]}
          />
        </View>
      )}
      {onPress ? (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={labelText}
          onPress={onPress}
          activeOpacity={0.8}>
          {content}
        </TouchableOpacity>
      ) : (
        <View accessible accessibilityLabel={labelText}>
          {content}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {},
  stacked: { paddingTop: STACK_BACK_OFFSET },
  title: {},
  line: { marginTop: 2 },
  cover: { overflow: 'hidden' },
  coverImage: { width: '100%', height: '100%' },
  readOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressTrack: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 5 },
  progressFill: { height: '100%' },
  label: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    maxWidth: '100%',
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  labelWithProgress: { bottom: 5 },
  band: { position: 'absolute' },
  bandOuter: { top: 0, left: 8, right: 8 },
  bandInner: { top: STACK_INNER_OFFSET, left: 4, right: 4 },
});
