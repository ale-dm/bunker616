import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTheme } from '@shared/theme';
import { CoverImage } from './CoverImage';

export interface GuideCardProps {
  name: string;
  /** Tipo de guía: evento, personaje, época o etapa. */
  type?: string;
  readCount?: number;
  totalCount?: number;
  /** Portada propia de la lista, si la tiene. */
  coverUri?: string;
  /** Si no hay portada propia, hasta tres portadas de sus cómics. */
  comicCoverUris?: string[];
  onPress?: () => void;
  width?: number;
  accessibilityLabel?: string;
}

const TILTS = ['-12deg', '0deg', '12deg'] as const;
const COVER_POSITIONS = [0, 0.28, 0.56] as const;

// Tarjeta de guía de lectura (#103): 188 × 106, con la portada propia o tres
// portadas inclinadas de sus cómics, y debajo nombre, tipo y leídos.
export function GuideCard({
  name,
  type,
  readCount,
  totalCount,
  coverUri,
  comicCoverUris,
  onPress,
  width,
  accessibilityLabel,
}: GuideCardProps) {
  const { colors, layout, radii, spacing, typography } = useTheme();
  const cardWidth = width ?? layout.guideWidth;
  const covers = (comicCoverUris ?? []).filter(uri => !!uri).slice(0, 3);
  const progressText =
    typeof readCount === 'number' && typeof totalCount === 'number'
      ? `${Math.max(0, readCount)} de ${Math.max(0, totalCount)} leídos`
      : undefined;
  const label =
    accessibilityLabel ??
    [name, type, progressText]
      .filter((part): part is string => !!part && part.trim().length > 0)
      .join(', ');

  const content = (
    <>
      <View
        style={[
          styles.coverArea,
          {
            width: cardWidth,
            height: layout.guideHeight,
            borderRadius: layout.guideRadius,
            backgroundColor: colors.tertiaryBackground,
          },
        ]}>
        {coverUri ? (
          <CoverImage uri={coverUri} style={styles.fullCover} />
        ) : (
          covers.map((uri, index) => (
            <View
              key={`${uri}-${index}`}
              style={[
                styles.smallCover,
                {
                  left: cardWidth * COVER_POSITIONS[index],
                  width: cardWidth * 0.42,
                  transform: [{ rotate: TILTS[index] }],
                },
              ]}>
              <CoverImage uri={uri} style={styles.fullCover} />
            </View>
          ))
        )}
      </View>
      <Text
        numberOfLines={2}
        style={[typography.bodyMedium, { color: colors.text, marginTop: spacing.xs * 1.5 }]}>
        {name}
      </Text>
      {!!type && (
        <Text
          numberOfLines={1}
          style={[typography.meta, styles.line, { color: colors.textSecondary }]}>
          {type}
        </Text>
      )}
      {!!progressText && (
        <Text
          numberOfLines={1}
          style={[typography.meta, styles.line, { color: colors.textSecondary }]}>
          {progressText}
        </Text>
      )}
    </>
  );

  if (onPress) {
    return (
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={label}
        activeOpacity={0.8}
        onPress={onPress}
        style={{ width: cardWidth }}>
        {content}
      </TouchableOpacity>
    );
  }

  return (
    <View accessible accessibilityLabel={label} style={{ width: cardWidth, borderRadius: radii.md }}>
      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { marginTop: 2 },
  coverArea: { overflow: 'hidden' },
  fullCover: { width: '100%', height: '100%' },
  smallCover: { position: 'absolute', top: 2, aspectRatio: 2 / 3, overflow: 'hidden' },
});
