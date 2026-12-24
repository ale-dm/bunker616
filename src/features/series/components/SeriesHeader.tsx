import React from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { CoverImage } from '@shared/components';
import { useTheme } from '@shared/theme';

interface Props {
  coverUri: string;
  title: string;
  metaLine?: string;
  summary?: string;
  summaryExpanded: boolean;
  onToggleSummary: () => void;
  isFavorite: boolean;
  onToggleFavorite: () => void;
  continueTitle?: string;
  continueLabel?: string;
  onContinue?: () => void;
  onBack: () => void;
  onMore: () => void;
  statusLines?: readonly string[];
}

const STACK_BACK_OFFSET = 7;
const STACK_INNER_OFFSET = 3;

export function SeriesHeader({
  coverUri,
  title,
  metaLine,
  summary,
  summaryExpanded,
  onToggleSummary,
  isFavorite,
  onToggleFavorite,
  continueTitle,
  continueLabel = 'Seguir leyendo',
  onContinue,
  onBack,
  onMore,
  statusLines,
}: Props) {
  const { colors, layout, radii, spacing, typography } = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const coverWidth = Math.min(196, Math.max(132, Math.round(windowWidth * 0.44)));
  const coverHeight = coverWidth / (2 / 3);

  return (
    <View>
      <View
        style={[
          styles.topBar,
          { paddingHorizontal: layout.screenPadding, marginTop: spacing.sm },
        ]}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Volver"
          onPress={onBack}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={[
            styles.roundButton,
            {
              width: layout.roundButtonSize,
              height: layout.roundButtonSize,
              borderRadius: layout.roundButtonSize / 2,
              backgroundColor: colors.buttonSecondary,
            },
          ]}>
          <Text style={[typography.sectionTitle, { color: colors.text }]}>‹</Text>
        </TouchableOpacity>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Más opciones de la serie"
          onPress={onMore}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={[
            styles.roundButton,
            {
              width: layout.roundButtonSize,
              height: layout.roundButtonSize,
              borderRadius: layout.roundButtonSize / 2,
              backgroundColor: colors.buttonSecondary,
            },
          ]}>
          <Text style={[typography.sectionTitle, { color: colors.text }]}>⋯</Text>
        </TouchableOpacity>
      </View>

      <View style={[styles.coverBlock, { marginTop: spacing.md }]}>
        <View style={[styles.stacked, { width: coverWidth }]}>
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
          <View
            style={[
              styles.cover,
              {
                width: coverWidth,
                height: coverHeight,
                borderRadius: layout.coverRadius,
                backgroundColor: colors.tertiaryBackground,
              },
            ]}>
            <CoverImage uri={coverUri} style={styles.fill} />
          </View>
        </View>
      </View>

      <Text
        accessibilityRole="header"
        style={[
          typography.seriesTitle,
          styles.title,
          {
            color: colors.text,
            paddingHorizontal: layout.screenPadding,
            marginTop: spacing.lg,
          },
        ]}>
        {title.toUpperCase()}
      </Text>
      {!!metaLine && (
        <Text
          style={[
            typography.meta,
            styles.centered,
            {
              color: colors.textSecondary,
              paddingHorizontal: layout.screenPadding,
              marginTop: spacing.xs,
            },
          ]}>
          {metaLine}
        </Text>
      )}

      <View
        style={[
          styles.actions,
          {
            paddingHorizontal: layout.screenPadding,
            marginTop: spacing.md,
            gap: spacing.sm,
          },
        ]}>
        {!!onContinue && (
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={continueTitle ? `${continueLabel} ${continueTitle}` : continueLabel}
            onPress={onContinue}
            activeOpacity={0.8}
            style={[
              styles.actionButton,
              {
                height: layout.buttonHeight,
                borderRadius: radii.pill,
                backgroundColor: colors.buttonContrast,
              },
            ]}>
            <Text style={[typography.bodyStrong, { color: colors.buttonContrastText }]}>▶</Text>
            <Text
              numberOfLines={1}
              style={[
                typography.button,
                styles.actionText,
                { color: colors.buttonContrastText },
              ]}>
              {continueLabel}
            </Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={isFavorite ? 'Siguiendo, quitar de favoritos' : 'Seguir, añadir a favoritos'}
          accessibilityState={{ selected: isFavorite }}
          onPress={onToggleFavorite}
          activeOpacity={0.8}
          style={[
            styles.actionButton,
            {
              height: layout.buttonHeight,
              borderRadius: radii.pill,
              backgroundColor: colors.buttonSecondary,
            },
          ]}>
          <Text style={[typography.bodyStrong, { color: colors.text }]}>
            {isFavorite ? '★' : '☆'}
          </Text>
          <Text
            numberOfLines={1}
            style={[typography.button, styles.actionText, { color: colors.text }]}>
            {isFavorite ? 'Siguiendo' : 'Seguir'}
          </Text>
        </TouchableOpacity>
      </View>

      {!!summary && (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={summaryExpanded ? 'Leer menos' : 'Leer más'}
          activeOpacity={0.8}
          onPress={onToggleSummary}
          style={{
            paddingHorizontal: layout.screenPadding,
            marginTop: spacing.lg,
          }}>
          <Text
            numberOfLines={summaryExpanded ? undefined : 3}
            style={[typography.body, styles.summaryText, { color: colors.textSecondary }]}>
            {summary}
          </Text>
          <Text
            style={[
              typography.meta,
              { color: colors.textHighlight, marginTop: spacing.xs },
            ]}>
            {summaryExpanded ? 'Leer menos' : 'Leer más'}
          </Text>
        </TouchableOpacity>
      )}

      {(statusLines ?? []).map((line, index) => (
        <Text
          key={`${line}-${index}`}
          style={[
            typography.meta,
            styles.centered,
            {
              color: colors.textSecondary,
              paddingHorizontal: layout.screenPadding,
              marginTop: spacing.sm,
            },
          ]}>
          {line}
        </Text>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  roundButton: { alignItems: 'center', justifyContent: 'center' },
  coverBlock: { alignItems: 'center' },
  stacked: { paddingTop: STACK_BACK_OFFSET },
  cover: { overflow: 'hidden' },
  fill: { width: '100%', height: '100%' },
  band: { position: 'absolute' },
  bandOuter: { top: 0, left: 8, right: 8 },
  bandInner: { top: STACK_INNER_OFFSET, left: 4, right: 4 },
  title: { textTransform: 'uppercase', textAlign: 'center' },
  centered: { textAlign: 'center' },
  summaryText: { lineHeight: 21 },
  actions: { flexDirection: 'row', alignItems: 'center' },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  actionText: { marginLeft: 6 },
});
