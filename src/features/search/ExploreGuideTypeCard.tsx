import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { bookThumbnailUrl } from '@shared/api/komga';
import { CoverImage } from '@shared/components';
import { useTheme } from '@shared/theme';
import type { GuideTypeGroup } from './exploreData';

interface Props {
  group: GuideTypeGroup;
  baseUrl: string;
  width: number;
  onPress: () => void;
}

const TILTS = ['-12deg', '0deg', '12deg'] as const;
const COVER_POSITIONS = [0, 0.28, 0.56] as const;

// Tarjeta de un tipo de guía (Eventos, Personajes, Épocas, Etapas) con la
// portada en collage y el nombre y cuántas guías encima, como en la referencia.
export function ExploreGuideTypeCard({ group, baseUrl, width, onPress }: Props) {
  const { colors, layout, spacing, typography } = useTheme();
  const covers = group.coverBookIds
    .slice(0, 3)
    .map(bookId => (baseUrl ? bookThumbnailUrl(baseUrl, bookId) : ''))
    .filter(uri => !!uri);

  return (
    <TouchableOpacity
      accessibilityRole="button"
      accessibilityLabel={`${group.label}, ${group.countLabel}`}
      activeOpacity={0.85}
      onPress={onPress}
      style={[
        styles.card,
        {
          width,
          height: layout.guideHeight,
          borderRadius: layout.guideRadius,
          backgroundColor: colors.surfaceMuted,
        },
      ]}>
      {covers.map((uri, index) => (
        <View
          key={`${uri}-${index}`}
          style={[
            styles.smallCover,
            {
              left: width * COVER_POSITIONS[index],
              width: width * 0.42,
              transform: [{ rotate: TILTS[index] }],
            },
          ]}>
          <CoverImage uri={uri} style={styles.fullCover} />
        </View>
      ))}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]} />
      <View style={{ padding: spacing.md }}>
        <Text numberOfLines={1} style={[typography.bodyStrong, { color: colors.coverLabelText }]}>
          {group.label}
        </Text>
        <Text
          numberOfLines={1}
          style={[typography.meta, styles.count, { color: colors.coverLabelText }]}>
          {group.countLabel}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: { overflow: 'hidden', justifyContent: 'flex-end' },
  fullCover: { width: '100%', height: '100%' },
  smallCover: { position: 'absolute', top: 2, aspectRatio: 2 / 3, overflow: 'hidden' },
  count: { marginTop: 2 },
});
